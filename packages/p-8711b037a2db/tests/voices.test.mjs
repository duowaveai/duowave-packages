// Voices by roles: one voice made into several, the choice by the cards of the people, the words in quotes read by the one
// who says them, and the whole way of «who reads» in a pretend home. The voices here hum: each has its own height.
//
//   node --test tests/

import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { pretendGateway, pretendHome } from './home.mjs';

const app = join(dirname(fileURLToPath(import.meta.url)), '..');
const RATE = 24000;

// The gateway of the engine's own functions called here: they are told of it before they are loaded.
const files = mkdtempSync(join(tmpdir(), 'feed-voices-'));
const card = (id, title = id.split('/').pop()) => ({ id, voice: title, title, provider: 'computer', license: 'CC0', publish: true });
const VOICES = [card('piper/irina', 'Ирина'), card('piper/denis', 'Денис')];

/** How high each voice hums. */
const HEIGHT = { 'piper/irina': 190, 'piper/denis': 112 };
const { decodeWav, encodeWav } = await import('../engine/sound.mjs');
/** A voice that hums a word: a third of a second for each, a tenth between them, a quarter of silence at both ends. */
function hum({ text, voice, file }) {
    const count = Math.max(1, text.split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean).length);
    const samples = new Float32Array(Math.round((0.5 + count * 0.4 - 0.1) * RATE));
    const words = [];
    for (let k = 0; k < count; k++) {
        const from = 0.25 + k * 0.4;
        words.push({ word: `w${k}`, start: from, end: from + 0.3 });
        for (let i = 0; i < 0.3 * RATE; i++) {
            const at = i / RATE;
            const soft = Math.min(1, at / 0.02, (0.3 - at) / 0.02);
            for (let tone = 1; tone <= 8; tone++) samples[Math.round(from * RATE) + i] += (0.12 / tone) * soft * Math.sin(2 * Math.PI * HEIGHT[voice] * tone * at);
        }
    }
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, encodeWav(samples, RATE));
    return words;
}

const gateway = await pretendGateway({ files, lang: 'ru', voices: VOICES, speak: hum });
Object.assign(process.env, gateway.env);
after(() => {
    gateway.close();
    rmSync(files, { recursive: true, force: true });
});
const { TUNE, measure, tuneOf, tuned } = await import('../engine/timbre.mjs');
const { castPeople, instead, moved, suited, voiceTitle } = await import('../engine/roles.mjs');
const { castVoice, sameVoice, voiceKey } = await import('../engine/cast.mjs');
const { alignmentFromWords, creditsAhead, feedVoice, noted, noteFilm, piecesOf, sameTimes, timesOf, voiceEpisode, voicedBy } = await import('../engine/voice.mjs');
const { filmOf, nextFilm, sweepFilms } = await import('../engine/state.mjs');
const { postText } = await import('../engine/share.mjs');
const { storyIndex } = await import('../engine/skill.mjs');
const { LANGUAGES } = await import('../engine/i18n.mjs');

const [irina, denis] = VOICES.map(feedVoice);
const heard = { 'piper/irina': { f0: 190 }, 'piper/denis': { f0: 112 } };
const near = (one, other, much) => assert.ok(Math.abs(one - other) <= much, `${one} is not near ${other}`);

test('one voice made into another: as high as asked, exactly as long', () => {
    const file = join(files, 'hum.wav');
    hum({ text: 'one two three four five six', voice: 'piper/irina', file });
    const { samples, rate } = decodeWav(readFileSync(file));
    for (const pitch of [0.6, 0.8, 1.25, 1.6]) {
        const other = tuned(samples, rate, { pitch, size: 1 });
        assert.equal(other.length, samples.length);
        near(measure(other, rate).f0, 190 * pitch, 6);
    }
    assert.equal(tuneOf({ pitch: 1, size: 1 }), null);
    assert.equal(tuneOf(null), null);
    assert.deepEqual(tuneOf({ pitch: 9, size: 0 }), { pitch: TUNE.pitch[1], size: TUNE.size[0] });
    const same = tuned(samples, rate, {});
    assert.ok(samples.every((one, i) => Math.abs(one - same[i]) < 1e-6), 'a tune that changes nothing changes nothing');
});

const PEOPLE = [
    { name: 'Капитан', sex: 'm', age: 'old', temper: ['sly'] },
    { name: 'Девочка', sex: 'f', age: 'child', temper: ['brisk'] },
    { name: 'Рыцарь', sex: 'm', age: 'grown', temper: ['stern'] },
    { name: 'Марта', sex: 'f', age: 'young', temper: ['merry'] },
];
const four = PEOPLE.map((one) => one.name);

test('everybody gets a voice that suits them, and four at once are four', () => {
    for (const voices of [[irina], [irina, denis]]) {
        const { cast, fresh } = castPeople({ speakers: four, people: PEOPLE, cast: { narrator: irina, second: irina, characters: {} }, voices, heard });
        const keys = Object.values(cast.characters).map(voiceKey);
        assert.equal(new Set([...keys, voiceKey(irina)]).size, 5, keys.join());
        assert.deepEqual(Object.keys(fresh).sort(), [...four].sort());
        const height = (name) => heard[cast.characters[name].id].f0 * (cast.characters[name].tune?.pitch ?? 1);
        assert.ok(height('Девочка') > height('Марта') * 0.99 && height('Марта') > height('Капитан') && height('Марта') > height('Рыцарь'), four.map(height).join());
    }
    // A man's voice is there: the men are read by it.
    const { cast } = castPeople({ speakers: ['Рыцарь'], people: PEOPLE, cast: { narrator: irina, characters: {} }, voices: [irina, denis], heard });
    assert.equal(cast.characters['Рыцарь'].id, 'piper/denis');
});

test('a voice stays with its owner, and what the person chose is not changed', () => {
    const chosen = castVoice({ ...irina, by: 'person' });
    const cast = { narrator: irina, second: irina, characters: { Капитан: chosen, Девочка: castVoice({ ...irina, tune: { pitch: 1.3, size: 0.9 } }), Рыцарь: castVoice(irina) } };
    const made = castPeople({ speakers: four, people: PEOPLE, cast, voices: [irina, denis], heard, stored: cast });
    assert.ok(sameVoice(made.cast.characters['Капитан'], irina), 'the person wants the captain to be read by the narrator');
    assert.deepEqual(made.cast.characters['Девочка'].tune, { pitch: 1.3, size: 0.9 });
    // One who cannot be told from the narrator is looked for anew.
    assert.deepEqual(Object.keys(made.fresh).sort(), ['Марта', 'Рыцарь']);
    // The chosen voice is not on the computer today: another one reads, and the choice is kept.
    const without = castPeople({ speakers: ['Капитан'], people: PEOPLE, cast: { narrator: irina, characters: {} }, voices: [irina], heard, stored: { characters: { Капитан: { ...denis, by: 'person' } } } });
    assert.deepEqual([Object.keys(without.fresh), without.cast.characters['Капитан'].id], [[], 'piper/irina']);
});

test('three others are offered, each by another name, every voice before any comes again', () => {
    for (const person of [...PEOPLE, null]) {
        const now = suited(person, { voices: [irina, denis], heard, narrator: irina })[0].voice;
        const others = instead(person, now, { voices: [irina, denis], heard, narrator: irina });
        assert.equal(others.length, 3, person?.name);
        assert.equal(new Set([now, ...others].map(voiceTitle)).size, 4, person?.name);
        assert.equal(new Set(others.slice(0, 2).map(({ id }) => id)).size, 2, person?.name);
    }
});

test('older, lower, a man: the voice goes the way that is asked, or another one is there for it', () => {
    const options = { voices: [irina], heard, narrator: irina, others: [] };
    const height = (voice) => heard[voice.id].f0 * (voice.tune?.pitch ?? 1);
    const start = castVoice({ ...irina, tune: { pitch: 1.1, size: 0.95 } });
    for (const [ask, down] of [['older', true], ['lower', true], ['rougher', true], ['calmer', true], ['man', true], ['younger', false], ['higher', false], ['merrier', false], ['child', false]]) {
        const other = moved(start, ask, options);
        assert.ok(other && (down ? height(other) < height(start) : height(other) > height(start)), `${ask}: ${other && voiceKey(other)}`);
    }
    assert.equal(moved(castVoice(irina), 'man', { ...options, voices: [irina, denis] }).id, 'piper/denis');
    // Lower and lower: at the end it says that it cannot.
    let voice = castVoice(irina);
    for (let i = 0; i < 9 && voice; i++) voice = moved(voice, 'lower', { ...options, voices: [irina] });
    assert.equal(voice, null);
});

test('what stands in quotes is read by the one who says it, in the quotes of every language', () => {
    let lines = 0;
    for (const lang of LANGUAGES) {
        const { stories } = JSON.parse(readFileSync(join(app, 'skill', 'stories', `${lang}.json`), 'utf8'));
        for (const { id, script } of storyIndex()) {
            for (const [at, who] of Object.entries(script?.speakers ?? {})) {
                if (who === 'narrator') continue;
                const text = stories[id].script.lines[at].replace(/[|*]/g, '');
                const pieces = piecesOf({ id: at, text, speaker: who });
                lines += 1;
                assert.ok(pieces.some((one) => one.own), `${lang}, ${id}, ${at}: ${text}`);
                for (const one of pieces) {
                    assert.ok(!/[«»“”„‹›"]/u.test(one.spoken), `${lang}: ${one.spoken}`);
                    assert.match(one.spoken, /^[\p{L}\p{N}]/u);
                }
                const letters = (value) => value.replace(/[^\p{L}\p{M}\p{N}]/gu, '');
                assert.equal(letters(pieces.map((one) => one.spoken).join('')), letters(text), `${lang}: ${text}`);
            }
        }
    }
    assert.ok(lines >= 6 * LANGUAGES.length, String(lines));
    assert.deepEqual(piecesOf({ text: 'No quotes, all of it is theirs.', speaker: 'Ann' }).map((one) => one.own), [true]);
    // The full stop after the quotes is heard in the words that stand in them, a comma is not.
    const spoken = (text) => piecesOf({ text, speaker: 'Ann' }).map((one) => one.spoken);
    assert.deepEqual(spoken('«Только ты». И тут открылись глаза.'), ['Только ты.', 'И тут открылись глаза.']);
    assert.deepEqual(spoken('«Кто здесь?» И тишина.'), ['Кто здесь?', 'И тишина.']);
    assert.deepEqual(spoken('«Только ты», сказала она.'), ['Только ты', 'сказала она.']);
    assert.deepEqual(spoken('“सिर्फ़ तुम”। और आँखें खुलीं।'), ['सिर्फ़ तुम।', 'और आँखें खुलीं।']);
    assert.deepEqual(piecesOf({ text: 'The narrator says “a word” in quotes.' }).map((one) => one.own), [false]);
});

/** An episode as the engine keeps it before it is voiced. */
function episode(root, id, lang, lines, info = {}) {
    const dir = join(root, 'episodes', id);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, `voice.${lang}.json`), JSON.stringify({ lang, lines }));
    writeFileSync(join(dir, 'episode.json'), JSON.stringify({ id, lang, mode: 'data', ...info }));
    return dir;
}
const LINES = [
    { id: '01', text: 'Жил-был волк, который боялся девочек.' },
    { id: '02', text: '«А лес знаешь только ты.» И тут в чаще открылись чужие глаза.', speaker: 'Девочка' },
    { id: '03', text: '«Кто здесь?»', speaker: 'Волк' },
    { id: '04', text: 'Приём, приём.' },
];

test('a line of two voices is one sound with the time of every sign, and only what changed is voiced again', async () => {
    const info = { lang: 'ru', radio: ['04'] };
    const dir = episode(files, 'two', 'ru', LINES, info);
    const girl = castVoice({ ...irina, tune: { pitch: 1.5, size: 0.88 } });
    const cast = { narrator: irina, second: denis, characters: { Девочка: girl, Волк: denis } };
    const asked = () => gateway.letters.filter((one) => one.name === 'system/voice synth').map(({ input }) => `${input.voice}: ${input.text}`);
    await voiceEpisode(dir, info, cast);
    assert.deepEqual(asked(), ['piper/irina: Жил-был волк, который боялся девочек.', 'piper/irina: А лес знаешь только ты.', 'piper/irina: И тут в чаще открылись чужие глаза.', 'piper/denis: «Кто здесь?»', 'piper/denis: Приём, приём.']);
    assert.ok(voicedBy(dir, info, cast));
    for (const line of LINES) {
        const meta = JSON.parse(readFileSync(join(dir, 'audio', 'ru', `${line.id}.json`), 'utf8'));
        const { characters, character_start_times_seconds: starts, character_end_times_seconds: ends } = meta.alignment;
        assert.equal(characters.join(''), line.text);
        for (let i = 0; i < characters.length; i++) assert.ok(starts[i] <= ends[i] + 1e-6 && (!i || starts[i] >= starts[i - 1] - 1e-6), `${line.id}: ${characters[i]} ${starts[i]}–${ends[i]}`);
        const { samples, rate } = decodeWav(readFileSync(join(dir, 'audio', 'ru', meta.file)));
        near(meta.durationSec, samples.length / rate, 0.01);
        assert.ok(ends.at(-1) <= meta.durationSec + 0.01);
    }
    // Her words are high, the narrator's in the same line are not.
    const meta = JSON.parse(readFileSync(join(dir, 'audio', 'ru', '02.json'), 'utf8'));
    const { samples, rate } = decodeWav(readFileSync(join(dir, 'audio', 'ru', meta.file)));
    const split = meta.alignment.character_start_times_seconds[LINES[1].text.indexOf('И тут')];
    near(measure(samples.slice(0, Math.round((split - 0.05) * rate)), rate).f0, 285, 12);
    near(measure(samples.slice(Math.round(split * rate)), rate).f0, 190, 6);

    // The same again asks nobody.
    const count = asked().length;
    await voiceEpisode(dir, info, cast);
    assert.equal(asked().length, count);
    // The same voice tuned otherwise asks nobody either, and every word stays where it was.
    const before = timesOf(dir, 'ru');
    const lower = { ...cast, characters: { ...cast.characters, Девочка: castVoice({ ...irina, tune: { pitch: 1.3, size: 0.95 } }) } };
    assert.ok(!voicedBy(dir, info, lower));
    await voiceEpisode(dir, info, lower);
    assert.deepEqual([asked().length, sameTimes(timesOf(dir, 'ru'), before), voicedBy(dir, info, lower)], [count, true, true]);
    // The narrator lower: the lines of the narrator alone do not move either, and back again asks nobody.
    await voiceEpisode(dir, info, { ...cast, narrator: castVoice({ ...irina, tune: { pitch: 0.85, size: 1.04 } }) });
    assert.deepEqual([asked().length, sameTimes(timesOf(dir, 'ru'), before)], [count, true]);
    await voiceEpisode(dir, info, lower);
    assert.deepEqual([asked().length, sameTimes(timesOf(dir, 'ru'), before), voicedBy(dir, info, lower)], [count, true, true]);
    // Another voice for her asks only for her words.
    await voiceEpisode(dir, info, { ...lower, characters: { ...lower.characters, Девочка: denis } });
    assert.deepEqual(asked().slice(count), ['piper/denis: А лес знаешь только ты.']);
    // The former voice comes back without asking, with the same times.
    await voiceEpisode(dir, info, lower);
    assert.deepEqual([asked().length, sameTimes(timesOf(dir, 'ru'), before)], [count + 1, true]);
    // Everybody by one voice: a line of two is read in one breath, and nothing of it is lost for later.
    const alone = { narrator: irina, second: irina, characters: { Девочка: irina, Волк: irina } };
    await voiceEpisode(dir, info, alone);
    assert.deepEqual(asked().slice(count + 1), ['piper/irina: «А лес знаешь только ты.» И тут в чаще открылись чужие глаза.', 'piper/irina: «Кто здесь?»', 'piper/irina: Приём, приём.']);
    await voiceEpisode(dir, info, lower);
    assert.deepEqual([asked().length, sameTimes(timesOf(dir, 'ru'), before)], [count + 4, true]);
    // A paid voice would read only what is its own, and what it has said once is not paid again.
    const rachel = { id: 'elevenlabs/r', kind: 'elevenlabs', title: 'Rachel', cloud: true, paid: true };
    const dear = { ...lower, characters: { ...lower.characters, Волк: rachel } };
    assert.equal(creditsAhead(dir, info, dear), '«Кто здесь?»'.length);
    const meta3 = join(dir, 'audio', 'ru', '03.json');
    const third = JSON.parse(readFileSync(meta3, 'utf8'));
    writeFileSync(meta3, JSON.stringify({ ...third, kept: [...(third.kept ?? []), { ...third.takes[0], voice: rachel.id }] }));
    assert.equal(creditsAhead(dir, info, dear), 0);
    // No sound stays that no line knows of.
    const known = LINES.flatMap(({ id }) => {
        const one = JSON.parse(readFileSync(join(dir, 'audio', 'ru', `${id}.json`), 'utf8'));
        return [one.file, ...[...(one.takes ?? []), ...(one.kept ?? [])].map((take) => take.file)];
    });
    assert.deepEqual(readdirSync(join(dir, 'audio', 'ru')).filter((name) => name.endsWith('.wav')).sort(), [...new Set(known)].sort());
});

test('a film knows what it was made of, whatever was voiced after it', async () => {
    const info = { lang: 'ru', radio: ['04'] };
    const dir = episode(files, 'film', 'ru', LINES, info);
    const cast = { narrator: irina, second: denis, characters: { Девочка: castVoice({ ...irina, tune: { pitch: 1.5, size: 0.88 } }), Волк: denis } };
    await voiceEpisode(dir, info, cast);
    const film = join(dir, 'episode.mp4');
    const drawn = timesOf(dir, 'ru');
    assert.ok(!noted(film) && voicedBy(dir, info, cast, film), 'a film of an earlier version: the sounds say what it is');
    noteFilm(film, dir, 'ru');
    // Another voice, slower, and the work is stopped before its film is there.
    const other = { ...cast, characters: { ...cast.characters, Волк: castVoice(irina) } };
    await voiceEpisode(dir, info, other);
    const third = join(dir, 'audio', 'ru', '03.json');
    writeFileSync(third, JSON.stringify({ ...JSON.parse(readFileSync(third, 'utf8')), durationSec: 9 }));
    assert.deepEqual([voicedBy(dir, info, other), voicedBy(dir, info, other, film), voicedBy(dir, info, cast, film)], [true, false, true]);
    assert.ok(sameTimes(timesOf(dir, 'ru', film), drawn) && !sameTimes(timesOf(dir, 'ru'), drawn));
});

test('every film of an episode has a name of its own, and only the last one stays', () => {
    const dir = episode(files, 'films', 'ru', LINES);
    const put = (...names) => names.forEach((name) => writeFileSync(join(dir, name), ''));
    put('episode.mp4', 'episode.film.json', 'episode-2.mp4', 'episode-2.film.json', 'raw.wav', 'poster.jpg');
    const [first, second] = ['episode.mp4', 'episode-2.mp4'].map((name) => ({ id: 'films', file: `episodes/films/${name}` }));
    assert.deepEqual([nextFilm({}), nextFilm(first), nextFilm(second)], ['episode-2.mp4', 'episode-2.mp4', 'episode-3.mp4']);
    assert.deepEqual([filmOf(second), filmOf({ file: 'episodes/films/episode-7.mp4' }), filmOf({}), filmOf(null)], [join(dir, 'episode-2.mp4'), null, null, null]);
    sweepFilms('films', second.file);
    assert.deepEqual(readdirSync(dir).sort(), ['episode-2.film.json', 'episode-2.mp4', 'episode.json', 'poster.jpg', 'voice.ru.json']);
    sweepFilms('films');
    assert.deepEqual(readdirSync(dir).sort(), ['episode.json', 'poster.jpg', 'voice.ru.json']);
});

test('the words beside a sent film name every voice of it, and none for a silent one', () => {
    const said = (voices, voice = voices[0]) => postText({ title: 'Волк', n: 1, voice, voices }, 'ru').split('\n').find((line) => line.startsWith('Голос'));
    assert.equal(said([irina, denis]), 'Голоса: Ирина, CC0; Денис, CC0');
    assert.equal(said([], irina), 'Голос: Ирина, CC0');
    assert.equal(said([], { id: 'silent', kind: 'silent', title: 'без голоса' }), undefined);
});

test('words that were heard give their time to the words of the text, in any script', () => {
    const at = (text, words) => {
        const { characters, character_start_times_seconds: starts, character_end_times_seconds: ends } = alignmentFromWords(text, words);
        return (word) => {
            const from = [...text.slice(0, text.indexOf(word))].length;
            return [starts[from], ends[from + [...word].length - 1]];
        };
    };
    const spoken = (...words) => words.map((word, i) => ({ word, start: i, end: i + 0.8 }));
    // Vowel signs do not tear a word, an apostrophe does not either.
    assert.deepEqual(at('कहानी में दो दीये', spoken('कहानी', 'में', 'दो', 'दीये'))('दीये'), [3, 3.8]);
    assert.deepEqual(at('গল্পে দুটি বাতি', spoken('গল্পে', 'দুটি', 'বাতি'))('বাতি'), [2, 2.8]);
    assert.deepEqual(at('It doesn’t open', spoken('It', "doesn't", 'open'))('open'), [2, 2.8]);
    assert.deepEqual(at('Du går om fem min', spoken('x', 'y', 'z', 'q', 'w'))('min'), [4, 4.8]);
    // Two words heard as one and a number in words: the words around them stay exact.
    const near = at('Жил-был волк, в 2:47 он ушёл', spoken('жилбыл', 'волк', 'в', 'два', 'сорок', 'семь', 'он', 'ушел'));
    assert.deepEqual([near('волк'), near('в 2').at(0), near('он'), near('ушёл')], [[1, 1.8], 2, [6, 6.8], [7, 7.8]]);
    assert.ok(near('2:47')[0] >= 3 && near('2:47')[1] <= 5.81);
    // Something that was not heard at all takes no time from others.
    const lost = at('а потом тишина и свет', spoken('потом', 'тишина', 'свет'));
    assert.deepEqual([lost('потом'), lost('тишина'), lost('свет')], [[0, 0.8], [1, 1.8], [2, 2.8]]);
    assert.equal(alignmentFromWords('слова', []), null);
});

/** A home with one episode of «Волк по субботам» shot and not voiced: enough to ask who reads and to change it. */
async function wolfHome(options, use) {
    const root = mkdtempSync(join(tmpdir(), 'feed-who-'));
    episode(root, 'wolf-01', 'ru', LINES, { radio: ['04'], series: 'wolf', n: 1 });
    mkdirSync(join(root, 'series', 'wolf'), { recursive: true });
    const people = [{ name: 'Волк', who: 'боится девочек', sex: 'm', age: 'grown', temper: ['timid'] }, { name: 'Девочка', who: 'в красной шапке', sex: 'f', age: 'child', temper: ['brisk'] }];
    writeFileSync(join(root, 'series', 'wolf', 'world.json'), JSON.stringify({ v: 1, episodes: [{ n: 1, id: 'wolf-01', people, things: [], happened: [] }] }));
    const state = { schema: 2, seed: 'x', introduced: true, lang: 'ru', voice: feedVoice(VOICES[0]), series: [{ id: 'wolf', title: 'Волк', look: 'toon', pitch: '…' }], current: 'wolf', episodes: [{ id: 'wolf-01', series: 'wolf', n: 1, lang: 'ru', title: 'Волк', logline: '…', look: 'toon' }], events: [] };
    writeFileSync(join(root, 'feed.json'), JSON.stringify(state));
    const home = await pretendHome({ app, files: root, lang: 'ru', voices: VOICES, speak: hum, ...options });
    try {
        await use(home, () => JSON.parse(readFileSync(join(root, 'feed.json'), 'utf8')));
    } finally {
        await home.stop();
        rmSync(root, { recursive: true, force: true });
    }
}

test('who reads: everybody who is heard, what they say, others for each', async () => {
    await wolfHome({}, async (home) => {
        const who = await home.call('who', { id: 'wolf-01' });
        assert.deepEqual(who.rows.map((one) => one.role), ['narrator', 'character:Девочка', 'character:Волк', 'second']);
        assert.deepEqual(who.rows.map((one) => one.words), ['Жил-был волк, который боялся девочек.', 'А лес знаешь только ты.', 'Кто здесь?', 'Приём, приём.']);
        assert.equal(who.rows[1].who, 'в красной шапке');
        for (const row of who.rows) assert.ok(row.others.length >= 3 && row.others.every((one) => one.shown && !sameVoice(one, row.voice)), row.name);
        assert.equal(who.rows[2].voice.id, 'piper/denis', 'a man is read by a man');
        assert.deepEqual([who.roles, who.few, who.undo, who.film, who.paid], [true, false, false, false, 0]);
        // A voice is heard by their own words, the tuned one too.
        for (const voice of [who.rows[1].voice, who.rows[1].others[0]]) assert.ok(existsSync(join(home.files, (await home.call('sample', { voice, text: who.rows[1].words })).file)));
    });
});

test('voices to choose from: their names, their language, who may read', async () => {
    const alba = card('piper/en_GB-alba-medium');
    const rachel = { id: 'elevenlabs/r', voice: 'r', title: 'Rachel - calm', provider: 'elevenlabs', cloud: true, paid: true, publish: true };
    await wolfHome({ voices: [...VOICES, alba, rachel] }, async (home) => {
        const list = await home.call('voices');
        assert.deepEqual(list.map((one) => [one.shown, one.language, one.reads]), [['Ирина', 'ru', true], ['Денис', 'ru', true], ['Alba', 'en', true], ['Rachel', null, false]]);
        assert.ok((await home.call('who')).rows.every((row) => ![row.voice, ...row.others].some((one) => /alba|elevenlabs/.test(one.id))), 'neither a voice of another tongue nor a paid one that nobody asked for');
        await home.call('configure', { readers: { 'elevenlabs/r': true } });
        assert.ok((await home.call('who')).rows.some((row) => row.others.some((one) => one.id === 'elevenlabs/r')));
    });
});

test('other words of a voice are another file, and few of them are kept', async () => {
    await wolfHome({}, async (home) => {
        const [voice] = await home.call('voices');
        const sample = async (text) => (await home.call('sample', { voice, text, lang: 'ru' })).file;
        const asked = () => home.letters.filter((one) => one.name === 'system/voice synth').length;
        const [one, two] = [await sample('Раз, два'), await sample('Три, четыре')];
        assert.notEqual(one, two);
        assert.deepEqual([await sample('Раз, два'), asked()], [one, 2]);
        for (let i = 0; i < 70; i++) {
            const file = join(home.files, 'samples', `old-${i}.wav`);
            writeFileSync(file, '');
            utimesSync(file, 1000 + i, 1000 + i);
        }
        await sample('Пять');
        const kept = readdirSync(join(home.files, 'samples'));
        assert.ok(kept.length === 60 && [one, two].every((name) => kept.includes(name.split('/').pop())), `${kept.length} are kept`);
    });
});

test('nobody here speaks the language of the episode: it is said, and not read with a foreign tongue', async () => {
    const cases = [
        [[card('piper/en_GB-alba-medium')], 'language', /^голоса на языке «.+» на компьютере нет$/, /^Голоса на языке «.+» пока нет/],
        [[], 'voice', /./, /^Голосов на этом компьютере пока нет/],
    ];
    for (const [voices, lacks, why, inWords] of cases) {
        await wolfHome({ voices }, async (home) => {
            const who = await home.call('who');
            assert.deepEqual([who.lacks, who.lang], [lacks, 'ru']);
            for (const said of ['кто читает эту серию?', 'сделай Девочке голос пониже', 'голос Денис']) assert.match((await home.call('command', { text: said })).say, inWords, said);
            const { task } = await home.call('revoice', { id: 'wolf-01' });
            await assert.rejects(() => home.wait(task));
            assert.match(home.tasks.get(task).error, why);
            assert.equal(home.letters.filter((one) => one.name === 'system/voice synth' && /alba/.test(one.input.voice)).length, 0);
        });
    }
});

test('voices are changed by a button and in words, and come back', async () => {
    await wolfHome({}, async (home, state) => {
        const voiceOf = async (role) => voiceKey((await home.call('who')).rows.find((one) => one.role === role)?.voice);
        const say = async (text) => (await home.call('command', { text })).say;
        const cast = () => state().series[0].cast;
        const first = await home.call('who');
        const before = await voiceOf('character:Девочка');
        // By a button.
        await home.call('cast', { role: 'character:Девочка', voice: first.rows[1].others[0] });
        assert.equal(await voiceOf('character:Девочка'), voiceKey(first.rows[1].others[0]));
        assert.equal(cast().characters['Девочка'].by, 'person');
        await home.call('cast', { undo: true });
        assert.equal(await voiceOf('character:Девочка'), before);
        // In words.
        assert.equal(await say('сделай Девочке голос пониже'), 'Девочка: голос стал ниже. Со следующей серии.');
        assert.notEqual(await voiceOf('character:Девочка'), before);
        assert.equal(await say('верни как было'), 'Прежние голоса вернулись. Со следующей серии.');
        assert.equal(await voiceOf('character:Девочка'), before);
        assert.equal(await say('пусть Волка читает Ирина'), 'Волк: теперь Ирина. Со следующей серии.');
        assert.equal(await voiceOf('character:Волк'), 'piper/irina');
        assert.match(await say('кто читает эту серию?'), /^Кто читает серию 1\. Рассказчик: Ирина\. .*Волк: Ирина\./);
        assert.equal(await say('сделай Боцману голос пониже'), 'Такого имени в серии нет. Говорят: Девочка, Волк.');
        assert.equal(await say('голос Марина'), 'Какой голос? Есть: Ирина, Денис.');
        // The narrator is of the whole Feed.
        assert.equal(await say('голос Денис'), 'Рассказчик: теперь Денис. Со следующей серии.');
        assert.equal(state().voice.id, 'piper/denis');
        // One voice for everything, and back to the roles.
        assert.equal(await say('пусть всё читает один голос'), 'Теперь всё читает рассказчик. Со следующей серии.');
        assert.deepEqual([(await home.call('who')).rows.length, (await home.call('status')).roles], [1, false]);
        assert.equal(await say('голоса по ролям'), 'Теперь у каждого, кто говорит, свой голос. Со следующей серии.');
        assert.equal((await home.call('who')).rows.length, 4);
        // What is not about voices goes where it went.
        assert.match(await say('не нравится, голос'), /^Записал, что не нравится: голос\. .*Скажите «другой голос»/);
        assert.match(await say('пусть Волк говорит правду'), /^Учту в следующей серии/);
        assert.match(await say('верни кота в историю, он мне нравился'), /^(Записал|Учту)/);
    });
});

test('who may read is the person’s to say, and the voice of the settings is heard in the series on the screen', async () => {
    await wolfHome({}, async (home, state) => {
        assert.equal((await home.call('who')).rows[2].voice.id, 'piper/denis');
        await home.call('configure', { readers: { 'piper/denis': false } });
        const who = await home.call('who');
        assert.ok(who.few && who.rows.every((row) => row.others.every((one) => one.id === 'piper/irina')), 'only one voice may read');
        assert.deepEqual((await home.call('status')).readers, { 'piper/denis': false });
        assert.deepEqual((await home.call('configure', { readers: { 'piper/denis': null } })).readers, {});
        await home.call('cast', { role: 'narrator', voice: feedVoice(VOICES[1]) });
        assert.deepEqual([state().voice.id, state().series[0].cast.narrator.id], ['piper/irina', 'piper/denis']);
        await home.call('configure', { voice: feedVoice(VOICES[0]) });
        assert.equal((await home.call('who')).rows[0].voice.id, 'piper/irina');
    });
});
