// Озвучка серии (series-feed tools/voice.ts и speech.ts, перенесено): каждая реплика — свой файл и рядом JSON с
// временем каждого знака, по нему таймлайн Remotion ставит субтитры и склейки.
//
// - Любой голос — одним письмом шлюзу (`system/voice` → `synth`): компьютер (Piper, Silero), ElevenLabs, облако —
//   поставщики шлюза, их ключи — в его сейфе; «Лента» ни одного поставщика сама не зовёт. Время знаков — от
//   поставщика, если он его знает, иначе от слуха шлюза (`system/hearing` → `recognize`, решение 12 плана), а нет
//   слуха — по паузам в файле (их находит ffmpeg).
// - Своя запись (окно «Записать своим голосом») — WAV в папке приложения; время — так же, слухом или по паузам.
// - Немой черновик (голосов нет совсем): тишина длиной в реплику, время знаков — по длине текста; серия собирается с
//   фоном и субтитрами, «Озвучить» потом даст ей голос.
//
// A line may have two voices: what stands in quotes is read by its speaker, the rest of it by the narrator. Then each
// piece is voiced on its own, made another person's when the voice is tuned (timbre.mjs), as loud as the narrator, and
// the pieces are put together. What was voiced stays beside, by each voice it was asked of: another voice for one person
// asks the gateway only for the words of that person, the same voice tuned otherwise or a voice that comes back for nothing.

import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, relative } from 'node:path';

import { oneVoice, sameKey, speaks, voiceForLine, voiceKey } from './cast.mjs';
import { L } from './i18n.mjs';
import { decodeToWav, duration, silences } from './ffmpeg.mjs';
import { letter, log } from './host.mjs';
import { loudnessOf, master } from './master.mjs';
import { voiceName } from './skill.mjs';
import { folder } from './state.mjs';
import { RATE, decodeWav, encodeWav, treated } from './sound.mjs';
import { measure, tuned } from './timbre.mjs';

/**
 * After a line was refused: the computer has no voices at all, so the episode goes on with a cloud voice or as a silent
 * draft. The gateway says it in the home's language, one of fourteen, so its words are not read: it is asked who can voice.
 */
export async function voiceless(error) {
    if (!error?.refused) return false;
    const providers = await voiceProviders().catch(() => null);
    return !!providers && !providers.some((one) => one.id === 'computer' && one.ready);
}

/** Голос шлюза — голос «Ленты»: компьютера или облачный (ElevenLabs), с лицензией и «можно публиковать». */
export function feedVoice(card) {
    const provider = card?.provider ?? 'computer';
    const voice = {
        id: card.id,
        kind: provider === 'computer' ? 'computer' : provider,
        title: provider === 'computer' ? voiceName(card) : card.title ?? card.id,
        license: card.license,
        publish: !!card.publish,
        cloud: !!card.cloud,
        paid: !!card.paid,
    };
    // Whose voice it is, when the gateway knows it (roles.mjs).
    for (const key of ['lang', 'sex', 'age']) if (card[key]) voice[key] = card[key];
    return voice;
}

/** Все голоса шлюза, компьютера и облачные (`system/voice` → `voices`); голосов нет совсем — ошибка (voiceless). */
export async function gatewayVoices() {
    const cards = await letter('system/voice', 'voices');
    return (Array.isArray(cards) ? cards : []).map(feedVoice);
}

/** Голоса компьютера нет — первый облачный голос шлюза (ElevenLabs по ключу в пульте), если он есть. */
export async function cloudFallback() {
    const voices = await gatewayVoices().catch((error) => (log('info', `голоса шлюза: ${error.message}`), []));
    return voices.find((voice) => voice.kind !== 'computer') ?? null;
}

/** Поставщики голосов шлюза (`system/voice` → `providers`): готов ли, с `balance` — что осталось на тарифе. */
export async function voiceProviders({ balance = false } = {}) {
    const cards = await letter('system/voice', 'providers', { balance });
    return Array.isArray(cards) ? cards : [];
}

/** A few signs that stand for these very words, for the name of a file. */
const mark = (words) => createHash('sha1').update(words).digest('hex').slice(0, 8);

/** What the voice is given: a space that does not break is for the eye, some voices read it as an unknown sign. */
const aloud = (line) => (line.speak ?? line.text).replace(/[\u00a0\u202f]/g, ' ');

/** Сколько «весит» знак при раскладке по времени: буквы — полностью, пробел и знаки — меньше. */
function weight(char) {
    if (/\p{L}|\p{N}/u.test(char)) return 1;
    if (char === ' ') return 0.6;
    return 0.35;
}

/** Время каждого знака по звучащим кускам реплики (без пауз в начале, внутри и в конце). */
export function estimateAlignment(text, bounds) {
    const characters = [...text];
    const pieces = [];
    let at = bounds.start;
    for (const [gapStart, gapEnd] of bounds.gaps) {
        if (gapStart > at) pieces.push([at, gapStart]);
        at = Math.max(at, gapEnd);
    }
    if (bounds.end > at) pieces.push([at, bounds.end]);
    if (!pieces.length) pieces.push([bounds.start, Math.max(bounds.start + 0.2, bounds.end)]);
    const spoken = pieces.reduce((sum, [a, b]) => sum + (b - a), 0);
    const total = characters.reduce((sum, char) => sum + weight(char), 0) || 1;
    const timeAt = (share) => {
        let left = share * spoken;
        for (const [a, b] of pieces) {
            if (left <= b - a) return a + left;
            left -= b - a;
        }
        return pieces.at(-1)[1];
    };
    const starts = [];
    const ends = [];
    let done = 0;
    for (const char of characters) {
        starts.push(Math.round(timeAt(done / total) * 1000) / 1000);
        done += weight(char);
        ends.push(Math.round(timeAt(done / total) * 1000) / 1000);
    }
    return { characters, character_start_times_seconds: starts, character_end_times_seconds: ends };
}

/** The words of a text as spans of its signs, `[from, to)`: vowel signs of Indian scripts and an apostrophe inside belong to a word. */
function spansOf(characters) {
    const spans = [];
    let at = null;
    characters.forEach((char, i) => {
        const inside = /\p{L}|\p{M}|\p{N}/u.test(char) || (at !== null && /['’]/.test(char) && /\p{L}/u.test(characters[i + 1] ?? ''));
        if (inside && at === null) at = i;
        if (!inside && at !== null) {
            spans.push([at, i]);
            at = null;
        }
    });
    if (at !== null) spans.push([at, characters.length]);
    return spans;
}

const bare = (word) => String(word ?? '').normalize('NFC').toLowerCase().replace(/ё/g, 'е').replace(/[^\p{L}\p{M}\p{N}]/gu, '');

/**
 * When each word of a text is said, by the words that were heard. The same words in the same order hold everything; what
 * is between them goes one to one, and when it was heard otherwise (two words as one, a number in words), its time is
 * shared out by length.
 */
function timesOfWords(names, heard) {
    const ears = heard.map((one) => bare(one.word));
    const [n, m] = [names.length, ears.length];
    const alike = (i, k) => names[i] !== '' && names[i] === ears[k];
    const run = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let k = m - 1; k >= 0; k--) run[i][k] = alike(i, k) ? run[i + 1][k + 1] + 1 : Math.max(run[i + 1][k], run[i][k + 1]);
    const same = [];
    for (let i = 0, k = 0; i < n && k < m; ) {
        if (alike(i, k)) same.push([i++, k++]);
        else if (run[i + 1][k] >= run[i][k + 1]) i++;
        else k++;
    }
    const times = [];
    let k = 0;
    for (const [i, at] of [...same, [n, m]]) {
        const between = names.slice(times.length, i);
        if (between.length === at - k) for (const one of heard.slice(k, at)) times.push([one.start, one.end]);
        else {
            const from = at > k ? heard[k].start : (heard[k - 1]?.end ?? heard[0].start);
            const to = Math.max(from, at > k ? heard[at - 1].end : (heard[at]?.start ?? heard.at(-1).end));
            const total = between.reduce((sum, name) => sum + name.length, 0) || 1;
            let done = 0;
            for (const name of between) times.push([from + ((to - from) * done) / total, from + ((to - from) * (done += name.length)) / total]);
        }
        if (i < n) times.push([heard[at].start, heard[at].end]);
        k = at + 1;
    }
    return times;
}

/** The time of every sign of a text by the words that were heard, `[{ word?, start, end }]`. Nothing was heard: null (then by the pauses, `estimateAlignment`). */
export function alignmentFromWords(text, heard) {
    const words = (heard ?? []).filter((one) => Number.isFinite(one?.start) && Number.isFinite(one?.end) && one.end >= one.start);
    const characters = [...text];
    const spans = spansOf(characters);
    if (!words.length || !spans.length) return null;
    const times = timesOfWords(spans.map(([a, b]) => bare(characters.slice(a, b).join(''))), words);
    const starts = new Array(characters.length);
    const ends = new Array(characters.length);
    spans.forEach(([a, b], index) => {
        const [start, end] = times[index];
        const step = (end - start) / (b - a);
        for (let i = a; i < b; i += 1) {
            starts[i] = start + step * (i - a);
            ends[i] = start + step * (i - a + 1);
        }
    });
    fillTimes(starts, ends);
    const round = (value) => Math.round(value * 1000) / 1000;
    return { characters, character_start_times_seconds: starts.map(round), character_end_times_seconds: ends.map(round) };
}

/** Пробелы и знаки между словами — в паузе между ними; до первого и после последнего — у их краёв. */
function fillTimes(starts, ends) {
    for (let i = 0; i < starts.length; i += 1) {
        if (starts[i] !== undefined) continue;
        const before = i ? ends[i - 1] : undefined;
        const after = starts.slice(i + 1).find((value) => value !== undefined);
        const start = before ?? after ?? 0;
        starts[i] = start;
        ends[i] = after ?? start;
    }
}

/** Где в файле речь: длина, начало, конец, паузы внутри (как speech.json series-feed). */
export async function speechBounds(file) {
    const length = Math.round(duration(file) * 1000) / 1000;
    const gaps = await silences(file);
    const start = gaps.length && gaps[0][0] <= 0.01 ? gaps[0][1] : 0;
    const end = gaps.length && gaps.at(-1)[1] >= length - 0.01 ? gaps.at(-1)[0] : length;
    return { duration: length, start, end, gaps: gaps.filter(([s, e]) => s > 0.01 && e < length - 0.01) };
}

// ——— What a voice sounds like ———

/** A sentence to hear a voice by, a file for each voice, tune, language and sentence; the window plays it too. */
export async function sampleOf(voice, text, lang) {
    // Other words are another file: the window keeps a sound by its name for an hour.
    const at = `samples/${voiceKey(voice).replace(/[^a-z0-9.@]+/gi, '-')}-${lang}-${mark(text)}`;
    const name = `${at}.wav`;
    if (existsSync(join(folder(), name))) return name;
    mkdirSync(join(folder(), 'samples'), { recursive: true });
    // Under its name there is always a whole sound, whenever the work was cut.
    let part = `${at}.part.wav`;
    if (voice.tune) {
        const { samples, rate } = decodeWav(await decodeToWav(join(folder(), await sampleOf({ ...voice, tune: null }, text, lang)), RATE));
        writeFileSync(join(folder(), part), encodeWav(tuned(samples, rate, voice.tune), rate));
    } else part = (await letter('system/voice', 'synth', { text, voice: voice.id, to: part, lang }))?.file ?? part;
    try {
        renameSync(join(folder(), part), join(folder(), name));
    } catch (error) {
        // Two asked for the same at once, and the other one was first.
        if (!existsSync(join(folder(), name))) throw error;
    }
    sweepSamples();
    return name;
}

/** Samples are for one listening: the last ones stay. */
const SAMPLES_KEPT = 60;
function sweepSamples() {
    try {
        const all = readdirSync(join(folder(), 'samples')).map((name) => join(folder(), 'samples', name));
        const at = new Map(all.map((file) => [file, statSync(file).mtimeMs]));
        for (const file of all.sort((a, b) => at.get(b) - at.get(a)).slice(SAMPLES_KEPT)) rmSync(file, { force: true });
    } catch (error) {
        log('info', `old samples: ${error.message}`);
    }
}

const heardFile = () => join(folder(), 'voices.json');

/** What is known of the voices by ear: `{ "<id>": { f0, swing } }`; a voice nothing could be heard of is `{}`. */
export const heardVoices = () => read(heardFile()) ?? {};

/** At once no more than this many new voices are listened to: a sentence of each takes a second. */
const LISTEN_MOST = 8;

/**
 * Listens to the voices of the computer that were not heard before, once and for good. A voice of a cloud costs, so
 * nobody asks it for a sample: the skill knows the common ones.
 */
export async function listenTo(voices, text, lang) {
    const heard = heardVoices();
    const fresh = voices.filter((voice) => voice.kind === 'computer' && !heard[voice.id] && speaks(voice, lang)).slice(0, LISTEN_MOST);
    for (const voice of fresh) {
        try {
            const { samples, rate } = decodeWav(await decodeToWav(join(folder(), await sampleOf(voice, text, lang)), 24000));
            heard[voice.id] = measure(samples, rate) ?? {};
        } catch (error) {
            log('info', `voice ${voice.id} was not heard: ${String(error.message ?? error).slice(0, 200)}`);
        }
    }
    if (fresh.length) {
        const file = heardFile();
        writeFileSync(`${file}.${process.pid}.tmp`, `${JSON.stringify(heard, null, 1)}\n`);
        renameSync(`${file}.${process.pid}.tmp`, file);
    }
    return heard;
}

// ——— Who says what of a line ———

/** Quotes of the languages the Feed speaks, each with its pair: what is between them somebody says. */
const QUOTED = /«[^«»]*»|“[^“”]*”|„[^„“”]*[“”]|”[^“”]*“|‹[^‹›]*›|"[^"]*"/gu;
const quotedIn = (text) => [...text.matchAll(QUOTED)].filter((one) => /[\p{L}\p{N}]/u.test(one[0]));

/**
 * The pieces of a line: `[{ own, from, to, spoken }]`, `from` and `to` are places in its text, `own` says that it is read by
 * the one whose words they are and not by the narrator. `kind` is a line heard over a radio, a phone or as a threat. A
 * line of somebody without quotes is all theirs.
 */
export function piecesOf(line, kind) {
    const whole = (own) => [{ own, from: 0, to: line.text.length, spoken: aloud(line) }];
    if (!line.speaker && !kind) return whole(false);
    const shown = quotedIn(line.text);
    if (!shown.length) return whole(true);
    const apart = (text, quotes) => {
        const out = [];
        let at = 0;
        const add = (own, from, to) => /[\p{L}\p{N}]/u.test(text.slice(from, to)) && out.push({ own, from, to });
        for (const one of quotes) {
            add(false, at, one.index);
            add(true, one.index + 1, one.index + one[0].length - 1);
            at = one.index + one[0].length;
        }
        add(false, at, text.length);
        return out;
    };
    const pieces = apart(line.text, shown);
    const read = aloud(line);
    // What is read aloud is written otherwise (numbers in words): it falls into the same pieces, or the line stays whole.
    const said = apart(read, quotedIn(read));
    if (said.length !== pieces.length || said.some((one, i) => one.own !== pieces[i].own)) {
        const theirs = pieces.filter((one) => one.own).reduce((sum, one) => sum + one.to - one.from, 0);
        return whole(theirs * 2 > line.text.length);
    }
    return pieces.map((piece, i) => {
        // A comma or a dash left at the beginning after a quote is not read.
        const spoken = read.slice(said[i].from, said[i].to).replace(/^[^\p{L}\p{N}]+/u, '').trim();
        // Many languages put the full stop after the quotes: the words in them end with it all the same, or the voice
        // stays hanging in the air.
        const stop = piece.own && /[\p{L}\p{M}\p{N}]$/u.test(spoken) && /^.([.!?…।۔])/u.exec(read.slice(said[i].to))?.[1];
        return { ...piece, spoken: spoken + (stop || '') };
    });
}

/**
 * Who reads each piece of a line, and what it is called: a line voiced by the same ones is not voiced again. All of it by
 * one voice is one piece, it is said better in one breath. `told`: the narrator alone reads it, as they are.
 */
function readersOf(cast, line, kind) {
    const pieces = piecesOf(line, kind).map((piece) => ({ ...piece, voice: piece.own ? voiceForLine(cast, line, kind) : cast.narrator, kind: piece.own ? kind : undefined }));
    const [first] = pieces;
    const one = pieces.every((piece) => piece.kind === first.kind && voiceKey(piece.voice) === voiceKey(first.voice));
    const read = one ? [{ ...first, from: 0, to: line.text.length, spoken: aloud(line) }] : pieces;
    return { pieces: read, key: read.map((piece) => voiceKey(piece.voice)).join(' + '), told: one && !first.kind && voiceKey(first.voice) === voiceKey(cast.narrator) };
}

/** Words with their times out of the times of every sign, as a provider of voices gives them. */
const wordsFrom = ({ characters, character_start_times_seconds: starts, character_end_times_seconds: ends }) => spansOf(characters).map(([a, b]) => ({ word: characters.slice(a, b).join(''), start: starts[a], end: ends[b - 1] }));

/**
 * All a line was ever voiced with, the newest first: `[{ voice, spoken, file, alignment, timing, bounds }]`, its pieces or the
 * whole of it by one voice. `kept` is what is not heard now.
 */
function takesOf(line, meta) {
    if (!meta || meta.silent) return [];
    const others = [...(meta.takes ?? []), ...(meta.kept ?? [])];
    const spoken = meta.spoken ?? (meta.text === line.text ? aloud(line) : null);
    return meta.takes || meta.voice === 'own' || !meta.file || !spoken ? others : [{ voice: meta.voice, spoken, file: meta.file, alignment: meta.alignment, timing: meta.timing, bounds: meta.bounds }, ...others];
}
const takeOf = (takes, voice, spoken) => takes.find((one) => one.voice === voice.id && one.spoken === spoken);
/** The times of the signs of a text by a take: its own, when it was for this very text. */
const timesBy = (text, take) => (take.alignment?.characters.join('') === text ? take.alignment : (alignmentFromWords(text, take.words ?? (take.alignment && wordsFrom(take.alignment))) ?? estimateAlignment(text, take.bounds)));

/** How loud a piece is against the narrator, in decibels: over a radio quieter, a threat a little. */
const QUIETER = { radio: 4, deep: 2 };
/** As loud as the voices usually are, when the narrator has not said a line of their own. */
const USUAL = -19;

/**
 * Озвучить реплики серии: что уже озвучено — не трогается (кредиты второй раз не тратятся). `progress(доля, слова)`.
 * Ответ — сколько знаков ушло платному голосу (ElevenLabs).
 */
export async function voiceEpisode(dir, info, voiceOrCast, { progress = () => {}, only, silent = false } = {}) {
    // Состав голосов сериала (cast.mjs): рассказчик, второй голос, персонажи; один голос — состав из него.
    const cast = voiceOrCast?.narrator ? voiceOrCast : oneVoice(voiceOrCast);
    const lang = info.lang ?? 'ru';
    const lines = JSON.parse(readFileSync(join(dir, `voice.${lang}.json`), 'utf8')).lines;
    const audio = join(dir, 'audio', lang);
    mkdirSync(audio, { recursive: true });
    const kinds = kindsOf(info);
    const mine = cast.narrator?.kind === 'recording';
    let credits = 0;

    /** Соседние реплики — для интонации от реплики к реплике (ElevenLabs их берёт, компьютер — нет). */
    const around = (line, by) => {
        const next = lines[lines.indexOf(line) + by];
        return next ? aloud(next) : undefined;
    };
    /** One letter to the gateway: `{ file, words, timing }`, the words with their times where they are known. */
    const synth = async (voice, text, name, line) => {
        // Любой голос — одним письмом шлюзу: какой поставщик озвучит (компьютер, ElevenLabs, облако), решает шлюз по
        // голосу; ключи поставщиков — у шлюза. Расширение файла — поставщика (WAV или MP3); время слов — от
        // поставщика, а нет у него — от слуха шлюза (`words: true`).
        const to = relative(folder(), join(audio, name)).split('\\').join('/');
        const answer = await letter('system/voice', 'synth', { text, voice: voice.id, to, lang, previous: around(line, -1), next: around(line, 1), words: true });
        if (answer?.paid) credits += text.length;
        const words = answer?.alignment ? wordsFrom(answer.alignment) : answer?.words;
        if (!words?.length && answer?.timingProblem) log('info', `слух шлюза: ${answer.timingProblem} — время слов по паузам`);
        return { file: String(answer?.file ?? `${to}.wav`).split('/').pop(), alignment: answer?.alignment, words, timing: words?.length ? (answer.timing === 'hearing' ? 'hearing' : 'voice') : 'pauses' };
    };

    /** What a line was voiced with before and is still here. The line's own name is for what is heard now, so a file of that name gets another. */
    const voicedBefore = (line, meta) =>
        takesOf(line, meta)
            .filter((one) => existsSync(join(audio, one.file)))
            .map((one) => {
                if (one.file.includes('.take.')) return one;
                const file = `${nameOfTake(line, one.voice, one.spoken)}${extname(one.file)}`;
                copyFileSync(join(audio, one.file), join(audio, file));
                return { ...one, file };
            });
    /** What is not heard now stays with the line, a few of them. */
    const kept = (before, used = []) => {
        const others = before.filter((one) => !used.some((take) => take.file === one.file)).slice(0, KEPT_MOST);
        return others.length ? { kept: others } : {};
    };

    /** The narrator alone, or a recording of one's own: the file goes into the episode as it is. */
    const plain = async (line, meta) => {
        const before = voicedBefore(line, read(meta));
        const have = !mine && takeOf(before, cast.narrator, aloud(line));
        const put = ({ file, alignment, timing, bounds, ...rest }) => write(meta, { text: line.text, spoken: aloud(line), voice: cast.narrator.id, file, durationSec: Math.max(alignment.character_end_times_seconds.at(-1) ?? 0, bounds.duration), alignment, timing, estimated: timing === 'pauses', bounds, ...rest });
        if (have) {
            const file = `${line.id}${extname(have.file)}`;
            copyFileSync(join(audio, have.file), join(audio, file));
            put({ file, alignment: timesBy(line.text, have), timing: have.timing, bounds: have.bounds, ...kept(before, [have]) });
            return;
        }
        let file;
        let alignment = null;
        /** Откуда время знаков: от поставщика голоса, от слуха шлюза или по паузам (оценка). */
        let timing = 'pauses';
        if (mine) {
            // Своя запись: файл из окна записи уже в папке — копируем на место реплики.
            const recorded = cast.narrator.files?.[line.id];
            if (!recorded) throw new Error(L('для реплики {id} нет записи своим голосом', 'line {id} has no recording in your own voice', { id: line.id }));
            file = `${line.id}.wav`;
            copyFileSync(join(folder(), recorded), join(audio, file));
            // Время слов — у слуха шлюза (`system/hearing` → `recognize`): по распознанным словам точнее, чем по паузам.
            try {
                const rel = relative(folder(), join(audio, file)).split('\\').join('/');
                alignment = alignmentFromWords(line.text, (await letter('system/hearing', 'recognize', { file: rel, lang }))?.words);
                if (alignment) timing = 'hearing';
            } catch (error) {
                log('info', `слух шлюза: ${error.message} — время слов по паузам`);
            }
        } else {
            const spoken = aloud(line);
            const said = await synth(cast.narrator, spoken, line.id, line);
            file = said.file;
            // Время знаков от поставщика — только если он озвучивал тот же текст, что в субтитрах; иначе — по словам.
            alignment = spoken === line.text && said.alignment ? said.alignment : alignmentFromWords(line.text, said.words);
            if (alignment) timing = said.timing;
        }
        const bounds = await speechBounds(join(audio, file));
        alignment ??= estimateAlignment(line.text, bounds);
        // A recording over a radio is still over a radio.
        if (mine && kinds.has(line.id)) {
            const { samples, rate } = decodeWav(await decodeToWav(join(audio, file), RATE));
            writeFileSync(join(audio, file), encodeWav(level(treated(kinds.get(line.id), samples, rate), USUAL - QUIETER[kinds.get(line.id)]), rate));
        }
        put({ file, alignment, timing, bounds, ...kept(before) });
    };

    const all = lines.map((line) => ({ line, meta: join(audio, `${line.id}.json`), ...readersOf(cast, line, kinds.get(line.id)) }));

    /** How loud the narrator is in this episode: by the lines that are the narrator's alone, they are voiced first. */
    let narratorIs = null;
    const loudness = async () => {
        if (narratorIs !== null) return narratorIs;
        const heard = [];
        for (const { meta, told } of all) {
            const file = told && heard.length < 3 && read(meta)?.file;
            if (file && existsSync(join(audio, file))) heard.push(decodeWav(await decodeToWav(join(audio, file), RATE)).samples);
        }
        const level = heard.length ? loudnessOf([Float32Array.from(heard.flatMap((one) => [...one]))], RATE) : USUAL;
        return (narratorIs = Number.isFinite(level) ? Math.min(-14, Math.max(-26, level)) : USUAL);
    };

    /** A line of several voices, of a tuned one, or heard over a radio. */
    const composed = async (line, pieces, key, meta) => {
        const before = voicedBefore(line, read(meta));
        const takes = [];
        const parts = [];
        for (const piece of pieces) {
            let take = takeOf([...before, ...takes], piece.voice, piece.spoken);
            if (!take) {
                const said = await synth(piece.voice, piece.spoken, nameOfTake(line, piece.voice.id, piece.spoken), line);
                take = { voice: piece.voice.id, spoken: piece.spoken, file: said.file, words: said.words, timing: said.timing, bounds: await speechBounds(join(audio, said.file)) };
            }
            const shown = line.text.slice(piece.from, piece.to);
            const alignment = timesBy(shown, take);
            takes.push({ voice: take.voice, spoken: take.spoken, file: take.file, alignment, timing: take.timing, bounds: take.bounds });
            const { samples, rate } = decodeWav(await decodeToWav(join(audio, take.file), RATE));
            const said = tuned(samples, rate, piece.voice.tune ?? {});
            const sound = piece.kind ? treated(piece.kind, said, rate) : said;
            parts.push({
                ...piece,
                bounds: take.bounds,
                alignment,
                // The narrator's own words stay as loud as in the other lines.
                samples: voiceKey(piece.voice) === voiceKey(cast.narrator) && !piece.kind ? sound : level(sound, (await loudness()) - (QUIETER[piece.kind] ?? 0)),
            });
        }
        const { samples, alignment, bounds } = together(line.text, parts);
        const file = `${line.id}.wav`;
        writeFileSync(join(audio, file), encodeWav(samples, RATE));
        const timing = takes.every((one) => one.timing !== 'pauses') ? takes[0].timing : 'pauses';
        write(meta, { text: line.text, voice: key, file, durationSec: Math.max(alignment.character_end_times_seconds.at(-1) ?? 0, bounds.duration), alignment, timing, estimated: timing === 'pauses', bounds, takes, ...kept(before, takes) });
    };

    const simple = ({ told }) => mine || (told && !cast.narrator?.tune);
    let index = 0;
    // The narrator's own lines first: how loud they are says how loud the others are.
    for (const one of [...all.filter(({ told }) => told), ...all.filter(({ told }) => !told)]) {
        const { line, meta } = one;
        index += 1;
        const by = silent ? 'silent' : simple(one) ? cast.narrator.id : one.key;
        // Озвучено тем же голосом (вторая попытка после срыва) — не заново; другим голосом или тишиной — заново.
        if (existsSync(meta) && !only?.includes(line.id) && voiceOf(meta) === by) continue;
        progress(index / lines.length, silent ? L('Немой черновик: реплика {index} из {length}', 'Silent draft: line {index} of {length}', { index, length: lines.length }) : L('Озвучиваю реплику {index} из {length}', 'Voicing line {index} of {length}', { index, length: lines.length }));
        if (silent) silentLine(audio, line, meta);
        else if (simple(one)) await plain(line, meta);
        else await composed(line, one.pieces, one.key, meta);
    }
    // Sounds of a voice that no line keeps any more.
    const used = new Set(all.flatMap(({ meta }) => [read(meta)].filter(Boolean).flatMap((one) => [one.file, ...[...(one.takes ?? []), ...(one.kept ?? [])].map((take) => take.file)])));
    for (const name of readdirSync(audio)) if (/\.(wav|mp3|ogg|m4a)$/i.test(name) && !used.has(name)) rmSync(join(audio, name), { force: true });
    await writeSpeech(dir, lang);
    if (credits) log('info', `платный голос: ~${credits} знаков на серию`);
    return credits;
}

/** The lines of an episode that are heard over a radio or as a threat: `Map(id → 'radio' | 'deep')`. */
const kindsOf = (info) => new Map([...(info.radio ?? []).map((line) => [line, 'radio']), ...(info.deep ?? []).map((line) => [line, 'deep'])]);

/** A sound as loud as it is asked, nothing of it over the edge. */
const level = (samples, lufs) => master([samples], RATE, { lufs, ceiling: -1 })[0];

const write = (file, value) => writeFileSync(file, JSON.stringify(value, null, 1));
const read = (file) => {
    try {
        return JSON.parse(readFileSync(file, 'utf8'));
    } catch {
        return null;
    }
};

/** The file of what one voice said of a line, without its extension: other words by the same voice are another file. */
const nameOfTake = (line, voice, spoken) => `${line.id}.${String(voice).replace(/[^a-z0-9]+/gi, '-')}.${mark(spoken)}.take`;
/** Takes of other voices a line keeps. */
const KEPT_MOST = 6;

const [LEAD, TAIL] = [0.03, 0.12];

/**
 * The pieces of a line put into one sound, a short breath between them, a longer one after a sentence. The times of all the
 * signs of the line go along: the quotes and what is between the pieces take the time of the breath. A single piece stays
 * as long as it was voiced, so its words do not move when the voice is only tuned.
 */
function together(text, parts) {
    const characters = [...text];
    const places = [];
    for (let i = 0, at = 0; i < characters.length; at += characters[i].length, i++) places.push(at);
    const starts = new Array(characters.length);
    const ends = new Array(characters.length);
    const cuts = parts.map(({ bounds, samples }) => (parts.length === 1 ? [0, samples.length / RATE] : [Math.max(0, bounds.start - LEAD), Math.min(samples.length / RATE, bounds.end + TAIL)]));
    const breaths = parts.map(({ spoken }, i) => (i === parts.length - 1 ? 0 : /[.!?…।۔؟]$/.test(spoken) ? 0.16 : 0.04));
    const total = cuts.reduce((sum, [a, b], i) => sum + (b - a) + breaths[i], 0);
    const samples = new Float32Array(Math.round(total * RATE));
    const gaps = [];
    let at = 0;
    parts.forEach((part, k) => {
        const [from, to] = cuts[k];
        const shift = at - from;
        const [first, last] = [Math.round(from * RATE), Math.round(to * RATE)];
        const soft = Math.round(0.005 * RATE);
        for (let i = first; i < last; i++) {
            const edge = Math.min(1, (i - first + 1) / soft, (last - i) / soft);
            const place = Math.round(at * RATE) + i - first;
            if (place < samples.length) samples[place] += part.samples[i] * edge;
        }
        for (const [a, b] of part.bounds.gaps) gaps.push([a + shift, b + shift]);
        if (k) gaps.push([cuts[k - 1][1] - TAIL + parts[k - 1].shift, part.bounds.start + shift]);
        part.shift = shift;
        // The signs of the piece, by their places in the line.
        const begin = places.findIndex((place) => place >= part.from);
        part.alignment.characters.forEach((_, i) => {
            starts[begin + i] = part.alignment.character_start_times_seconds[i] + shift;
            ends[begin + i] = part.alignment.character_end_times_seconds[i] + shift;
        });
        at += to - from + breaths[k];
    });
    fillTimes(starts, ends);
    const round = (value) => Math.round(value * 1000) / 1000;
    return {
        samples,
        alignment: { characters, character_start_times_seconds: starts.map(round), character_end_times_seconds: ends.map(round) },
        bounds: { duration: round(total), start: round(parts[0].bounds.start + parts[0].shift), end: round(parts.at(-1).bounds.end + parts.at(-1).shift), gaps: gaps.sort((a, b) => a[0] - b[0]).map(([a, b]) => [round(a), round(b)]) },
    };
}


/** Каким голосом озвучена реплика (по её JSON рядом с файлом). */
function voiceOf(metaFile) {
    try {
        return JSON.parse(readFileSync(metaFile, 'utf8')).voice ?? null;
    } catch {
        return null;
    }
}

/**
 * Реплика немого черновика: тишина длиной в реплику (≈ 14 знаков в секунду, не короче 1,2 с) и время знаков по
 * длине текста; границы «речи» записаны в JSON — в тишине ffmpeg их не найдёт.
 */
function silentLine(audio, line, metaFile) {
    const text = line.text;
    const seconds = Math.max(1.2, [...text].length / 14 + 0.4);
    const file = `${line.id}.wav`;
    writeFileSync(join(audio, file), encodeWav(new Float32Array(Math.round(seconds * RATE)), RATE));
    const bounds = { duration: Math.round(seconds * 1000) / 1000, start: 0.15, end: Math.round((seconds - 0.15) * 1000) / 1000, gaps: [] };
    const alignment = estimateAlignment(text, bounds);
    writeFileSync(metaFile, JSON.stringify({ text, voice: 'silent', file, durationSec: alignment.character_end_times_seconds.at(-1) ?? bounds.end, alignment, estimated: true, silent: true, bounds }, null, 1));
}

/** speech.json — границы речи всех реплик (по нему таймлайн срезает тишину). */
export async function writeSpeech(dir, lang) {
    const audio = join(dir, 'audio', lang);
    const lines = JSON.parse(readFileSync(join(dir, `voice.${lang}.json`), 'utf8')).lines;
    const out = {};
    for (const line of lines) {
        const metaFile = join(audio, `${line.id}.json`);
        if (!existsSync(metaFile)) continue;
        const meta = JSON.parse(readFileSync(metaFile, 'utf8'));
        out[line.id] = meta.bounds ?? (await speechBounds(join(audio, meta.file ?? `${line.id}.mp3`)));
    }
    writeFileSync(join(audio, 'speech.json'), `${JSON.stringify(out, null, 1)}\n`);
}

/**
 * What a film was made of, kept beside it: whose voice each line is and when every sign of it is said. The sounds of the
 * episode may be other ones already, when a voicing was stopped before its film was whole.
 */
const noteOf = (film) => film.replace(/\.mp4$/, '.film.json');
export const noted = (film) => existsSync(noteOf(film));
export function noteFilm(film, dir, lang) {
    const lines = read(join(dir, `voice.${lang}.json`))?.lines ?? [];
    write(noteOf(film), { voices: Object.fromEntries(lines.map((line) => [line.id, read(join(dir, 'audio', lang, `${line.id}.json`))?.voice ?? null])), times: timesOf(dir, lang) });
}

/**
 * When every sign of an episode is said, line by line: the picture stands on these seconds. With `film`, in that film.
 * Null: not voiced yet.
 */
export function timesOf(dir, lang, film = null) {
    const note = film && read(noteOf(film));
    if (note) return note.times;
    const lines = read(join(dir, `voice.${lang}.json`))?.lines ?? [];
    const each = lines.map((line) => read(join(dir, 'audio', lang, `${line.id}.json`)));
    if (!each.length || each.some((one) => !one?.bounds)) return null;
    return each.map(({ durationSec, bounds, alignment }) => [durationSec, bounds.start, bounds.end, ...alignment.character_start_times_seconds, ...alignment.character_end_times_seconds]);
}

/** Whether the picture drawn for the first times fits the second ones: nothing moved by as much as a frame. */
export const sameTimes = (one, other) => !!one && !!other && one.length === other.length && one.every((line, i) => line.length === other[i].length && line.every((at, k) => Math.abs(at - other[i][k]) < 0.02));

/** Whether an episode is voiced by this cast already, every line of it. With `film`, whether that film sounds so. */
export function voicedBy(dir, info, cast, film = null) {
    const lang = info.lang ?? 'ru';
    const kinds = kindsOf(info);
    const lines = read(join(dir, `voice.${lang}.json`))?.lines ?? [];
    const note = film && read(noteOf(film));
    const reader = (line) => (note ? note.voices[line.id] : read(join(dir, 'audio', lang, `${line.id}.json`))?.voice);
    return lines.every((line) => sameKey(reader(line), readersOf(cast, line, kinds.get(line.id)).key));
}

/** How many characters a paid voice of the cast would read of what is not voiced by it yet. */
export function creditsAhead(dir, info, cast) {
    const lang = info.lang ?? 'ru';
    const kinds = kindsOf(info);
    const lines = read(join(dir, `voice.${lang}.json`))?.lines ?? [];
    return lines.reduce((sum, line) => {
        const { pieces, key } = readersOf(cast, line, kinds.get(line.id));
        const meta = read(join(dir, 'audio', lang, `${line.id}.json`));
        if (meta?.voice === key) return sum;
        const paid = pieces.filter(({ voice, spoken }) => (voice?.paid || voice?.kind === 'elevenlabs') && !takeOf(takesOf(line, meta), voice, spoken));
        return sum + paid.reduce((all, piece) => all + piece.spoken.length, 0);
    }, 0);
}
