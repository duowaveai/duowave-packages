// The normal mode: the model writes an episode as data in one letter (`system/brain` → `write`, JSON): lines, the fork
// and the picture, that is shots in ready scenes and events on words. The rules, the form of the answer, the scenes and
// the sounds it may use come from the skill (skill/, skill.mjs). The answer is checked and put right here: a scene, a
// place or a sound that does not exist never reaches the picture, a line too long goes back to the model.

import { castFromAnswer, castText, voicesText } from './cast.mjs';
import { BED_NAMES, BEDS_ABOUT, EFFECTS_ABOUT, EFFECT_NAMES } from './effects.mjs';
import { Cancelled, brainState, letter, log } from './host.mjs';
import { L, LANGUAGE_NAMES } from './i18n.mjs';
import { MOOD_NAMES, moodsAbout, moodsFor } from './music.mjs';
import { seasonText } from './queue.mjs';
import { answerFormat, beginningRules, forbiddenIn, limits, looks, recordFormat, scenesFor, wordsIn, writingRules } from './skill.mjs';
import { taste } from './state.mjs';
import { recordOf, recordText, truth } from './world.mjs';

export const GENRES = ['comedy', 'romance', 'adventure', 'detective', 'fantasy', 'science fiction', 'everyday', 'fairy tale', 'mystery', 'horror'];
export const TONES = ['funny', 'tender', 'warm', 'brave', 'tense', 'strange', 'wonder', 'scary'];
/** Genres whose fork threatens: the picture holds its breath and strikes. In the others the music asks. */
const DARK = ['horror', 'detective', 'mystery'];
/** The pause THE END takes: a breath after the line, a second and a half on black, the start of the rewind. */
const THE_END = 2;

// ——— What the model is told ———

/** The scenes of a look in words: what they are, where the camera may look, what can be changed. */
export function scenesText(list) {
    return list
        .map((scene) => {
            const about = (all) => Object.entries(all).map(([name, one]) => `\`${name}\`${one.about ? ` ${one.about}` : ''}`);
            const states = Object.entries(scene.states).map(([name, one]) => {
                const range = one.max !== undefined && one.max !== 1 ? `, ${one.min ?? 0} to ${one.max}` : '';
                return `\`${name}\` ${one.about ?? ''} (${one.default ?? 0} at first${range})`;
            });
            return [
                `### ${scene.id}: ${scene.title}`,
                scene.about,
                `Spots: ${about(scene.spots).join('; ')}.`,
                states.length ? `States, 0 to 1: ${states.join('; ')}.` : '',
                Object.keys(scene.texts).length ? `Texts: ${about(scene.texts).join('; ')}.` : '',
            ]
                .filter(Boolean)
                .join('\n');
        })
        .join('\n\n');
}

const soundsText = () =>
    [
        `Moods of the music: ${moodsAbout().map((one) => `\`${one.name}\` ${one.about}`).join('; ')}.`,
        `Beds, quiet under the whole episode, one or two or none: ${BED_NAMES.map((name) => `\`${name}\` ${BEDS_ABOUT[name]}`).join('; ')}.`,
        `Effects, on an event: ${EFFECT_NAMES.map((name) => `\`${name}\` ${EFFECTS_ABOUT[name]}`).join('; ')}.`,
    ].join('\n');

/** Everything the model has to know to write any episode in this look and language. */
export const system = (lang) => [writingRules(lang), answerFormat(), recordFormat()].join('\n\n');

/**
 * What an episode of this look can be shot with. It goes before the request and not among the rules: the gateway takes
 * 20 000 characters of rules and 100 000 of a request, and the scenes alone are 30 000 (tests/home.mjs holds both).
 */
export function stock(look) {
    const about = looks()[look];
    return [
        `# Sounds\n\n${soundsText()}`,
        `# The look: ${about.title.en}\n\n${about.about} Camera: ${about.camera}. Avoid: ${about.avoid}.`,
        `# Scenes\n\n${scenesText(scenesFor(look))}`,
    ].join('\n\n');
}

/** The earlier episodes: the last two with all their lines, the ones before them in a sentence. What came of them is in the record. */
function previous(state, series) {
    return state.episodes
        .filter((episode) => episode.series === series)
        .sort((a, b) => a.n - b.n)
        .map((episode, i, all) => {
            const chosen = episode.chosen ? ` The viewer chose ${episode.chosen === 'a' ? 'a' : 'b'}.` : '';
            const choice = episode.choice ? ` Fork: ${episode.choice.q} a: ${episode.choice.a.title}, b: ${episode.choice.b.title}.${chosen}` : '';
            return `Episode ${episode.n}: ${episode.logline}.${choice}${episode.linesText && i >= all.length - 2 ? `\nLines: ${episode.linesText}` : ''}`;
        })
        .join('\n\n');
}

/** What an invented story is made of (parts.mjs), in words. */
const partsText = ({ who, what, law }) => `Its hero: ${who}. What drives it: ${what}. What always holds here: ${law}.`;

/** What this very episode is: the letter to the model without the rules. `known` is what the record says; none: null. */
export function brief({ state, series, world, known = null, n, after, lang, pitch, wish, interests, cast, voices = [] }) {
    const marks = series.marks ?? {};
    const parts = [`The language of the episode: ${lang} (${LANGUAGE_NAMES[lang] ?? lang}). Title, lines, cards, everything inside the picture is in it.`];
    if (n === 1) {
        parts.push(`A new series, its first episode. What it begins with: ${pitch ?? 'choose yourself'}`);
        const said = [marks.genre && `genre: ${marks.genre}`, marks.tone && `tone: ${marks.tone}`, marks.reads && `who tells: ${marks.reads}`, marks.tempo && `pace: ${marks.tempo}`].filter(Boolean);
        if (said.length) parts.push(`Its ${said.join('; ')}.`);
        else parts.push(`It is the person's own idea: take from it what it is about and who tells it. Add to the answer "genre" (one of: ${GENRES.join(', ')}) and "tone" (one of: ${TONES.join(', ')}).`);
        if (marks.scenes?.length) parts.push(`It was thought of for these scenes: ${marks.scenes.join(', ')}. Others may be used too.`);
        if (series.parts) parts.push(partsText(series.parts));
    } else {
        parts.push(`The series “${series.title}”, episode ${n}.${marks.genre ? ` Genre: ${marks.genre}, tone: ${marks.tone}, who tells: ${marks.reads}.` : ''}`);
        parts.push(seasonText(n));
        if (world) parts.push(`The world of the series:\n${world}`);
        if (known) parts.push(`The record of the series, what is true now:\n${recordText(known)}`);
        else parts.push('The series has no record yet: put into `record` everybody and everything there has been so far, and in `happened` what is true of them by now.');
        parts.push(`Earlier episodes:\n${previous(state, series.id)}`);
        if (after) parts.push(`This episode comes after the fork of episode ${after.n}: ${after.q} Show both ways (\`branches\`).`);
    }
    const liked = taste(state);
    if (liked.length) parts.push(`What the viewer likes and does not (keep to the first, do not repeat the second):\n${liked.join('\n')}`);
    if (wish) parts.push(`The viewer's wish for this episode: ${wish}`);
    if (interests?.length) parts.push(`What this home is interested in (from its memory, allowed): ${interests.join('; ')}. Use it gently and do not name it.`);
    // Who reads whom the code finds by the record (roles.mjs). The model hears of voices only when the person spoke of them.
    if (voices.length) {
        parts.push(
            [
                `The person has said something about voices. The voices of the series now: ${castText(cast ?? {}) || 'none is chosen yet'}.`,
                'Voices there are (id, name, language, where it is made, whether it may be published):',
                voicesText(voices),
                'Put into "cast" only what the person asked for, by these ids: the narrator, the second voice (a radio, a phone, a threat of somebody without a name), characters by their names of the record. Cloud and paid ones only when the person named them. For everybody else the engine finds a voice itself.',
            ].join('\n'),
        );
    }
    return parts.join('\n\n');
}

// ——— What the model answered ———

const bare = (word) => word.toLowerCase().replace(/ё/g, 'е').replace(/[^\p{L}\p{N}]/gu, '');

/** The number of a word in a line: given as the word itself, as its beginning or as a number. Not found: undefined. */
export function wordIn(said, word) {
    const words = wordsIn(said).map(bare);
    if (typeof word === 'number') return Number.isFinite(word) ? Math.max(0, Math.min(words.length - 1, Math.floor(word))) : undefined;
    const want = bare(String(word ?? '').trim().split(/\s+/)[0] ?? '');
    if (!want) return undefined;
    const exact = words.indexOf(want);
    if (exact >= 0) return exact;
    const near = words.findIndex((one) => one && want.length > 3 && one.length > 3 && (one.startsWith(want.slice(0, -1)) || want.startsWith(one.slice(0, -1))));
    return near >= 0 ? near : undefined;
}

const object = (value) => (value && typeof value === 'object' && !Array.isArray(value) ? value : {});

/**
 * French puts a space before ? ! : ; » and after «. A model writes an ordinary one, and the sign would then start a line
 * of its own in the subtitles and on the cards: it becomes one that does not break. Other languages stay as they are.
 */
export function typeset(value, lang) {
    if (lang !== 'fr') return value;
    if (typeof value === 'string') return value.replace(/ (?=[?!:;»])/g, '\u00a0').replace(/« /g, '«\u00a0');
    if (Array.isArray(value)) return value.map((one) => typeset(one, lang));
    return value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([key, one]) => [key, typeset(one, lang)])) : value;
}
const list = (value) => (Array.isArray(value) ? value : []);
const number = (value, least, most) => (Number.isFinite(Number(value)) && value !== null && value !== '' ? Math.max(least, Math.min(most, Number(value))) : undefined);

/**
 * The model's answer → an episode the engine can shoot: ids of lines in order, only scenes, spots, states and sounds
 * there are, a shot at least every other line. What cannot be put right is an error in words, it goes back to the
 * model; `strict` is off for the last try, then a text a little too long is taken as it is, and of the record what fits
 * together with `known`, what was true before.
 */
export function tidy(raw, { look, lang = 'en', n, tone, genre, known = truth(null), voices = [], strict = false }) {
    const most = limits();
    const answer = typeset(raw, lang);
    // Earlier answers had the picture in `data`; a model may still put it there.
    const given = { ...answer, ...object(answer.data), choice: answer.choice };
    const lines = list(answer.lines).filter((line) => typeof line?.text === 'string' && line.text.trim()).slice(0, most.lines.most);
    if (lines.length < most.lines.least) throw new Error(`fewer than ${most.lines.least} lines`);
    const rename = new Map();
    const fixed = lines.map((line, index) => {
        const id = String(index + 1).padStart(2, '0');
        rename.set(String(line.id ?? id), id);
        const out = { id, text: line.text.trim().replace(/[ \t\r\n]+/g, ' ').slice(0, most.chars.line) };
        if (typeof line.speak === 'string' && line.speak.trim() && line.speak.trim() !== out.text) out.speak = line.speak.trim().slice(0, most.chars.line + 20);
        // Whose words: a name of the record; it says there which of them are the narrator's.
        if (typeof line.speaker === 'string' && line.speaker.trim()) out.speaker = line.speaker.trim().slice(0, 40);
        return out;
    });
    const byId = new Map(fixed.map((line) => [line.id, line]));
    const lineOf = (value) => rename.get(String(value)) ?? (byId.has(String(value)) ? String(value) : null);
    const said = fixed.map((line) => line.text).join(' ');
    const choice = object(answer.choice);
    if (!choice.q || !choice.a?.title || !choice.b?.title) throw new Error('there is no fork with two ways ("choice" with "q", "a", "b")');
    const wrong = forbiddenIn([said, answer.title, answer.logline, choice.q, choice.a.title, choice.a.price, choice.b.title, choice.b.price, JSON.stringify(object(given.texts))].filter(Boolean).join(' \n '), lang);
    if (wrong) throw new Error(`the word «${wrong}» is not used in the feed: say it otherwise`);
    if (said.length > most.chars.episode) throw new Error(`the lines are ${said.length} characters long, no more than 900 are needed`);
    if (strict && n === 1 && said.length > most.chars.trial * 1.25) throw new Error(`a first episode is no longer than ${most.chars.trial} characters in all its lines, this one has ${said.length}: keep the best and cut the rest`);

    // ——— Scenes, spots, states ———
    const scenes = new Map(scenesFor(look).map((scene) => [scene.id, scene]));
    const home = [...scenes.keys()];
    let current = scenes.has(list(given.shots)[0]?.set) ? given.shots[0].set : home.find((id) => list(given.shots).some((shot) => shot?.set === id)) ?? home[0];
    const setOf = (value) => (current = scenes.has(value) ? value : current);
    const statesOf = (set, values) =>
        Object.fromEntries(
            Object.entries(object(values)).flatMap(([name, value]) => {
                const known = scenes.get(set)?.states[name];
                const right = known && number(value === true ? 1 : value === false ? 0 : value, known.min ?? 0, known.max ?? 1);
                return right === undefined || !known ? [] : [[name, right]];
            }),
        );
    const cameraOf = (set, from) => {
        const out = {};
        if (scenes.get(set)?.spots[from.spot]) out.spot = from.spot;
        else {
            for (const [key, max] of [['fx', 1080], ['fy', 1920]]) if (number(from[key], 0, max) !== undefined) out[key] = number(from[key], 0, max);
            if (out.fx === undefined || out.fy === undefined) Object.assign(out, { fx: undefined, fy: undefined, spot: Object.keys(scenes.get(set)?.spots ?? {})[0] });
        }
        const close = Array.isArray(from.s) ? from.s.map((one) => number(one, 1, 3.2)) : [number(from.s, 1, 3.2)];
        if (close.every((one) => one !== undefined)) out.s = close.length > 1 ? close.slice(0, 2) : [close[0], close[0] * 1.08];
        if (number(from.cy, 300, 1300) !== undefined) out.cy = number(from.cy, 300, 1300);
        return Object.fromEntries(Object.entries(out).filter(([, value]) => value !== undefined));
    };
    const placed = (from) => {
        const word = from.word === undefined || from.word === null ? undefined : wordIn(byId.get(from.at).text, from.word);
        return word ? { at: from.at, word } : { at: from.at };
    };
    let shots = list(given.shots)
        .map((shot, index) => ({ ...object(shot), at: index === 0 ? fixed[0].id : lineOf(shot?.at) }))
        .filter((shot) => shot.at)
        .map((shot, index) => {
            const set = setOf(shot.set);
            const state = statesOf(set, shot.state);
            return { ...(index === 0 ? { at: shot.at } : placed(shot)), set, ...cameraOf(set, shot), ...(Object.keys(state).length ? { state } : {}) };
        });
    if (!shots.length) shots = [{ at: fixed[0].id, set: home[0], spot: Object.keys(scenes.get(home[0]).spots)[0] }];
    // A line without a cut of its own after another such one: look at the next place of the same scene.
    const order = (id) => fixed.findIndex((line) => line.id === id);
    const full = [];
    fixed.forEach((line, index) => {
        const mine = shots.filter((shot) => shot.at === line.id);
        const last = full.at(-1);
        if (!mine.length && last && index - order(last.at) >= 2) {
            const spots = Object.keys(scenes.get(last.set).spots);
            full.push({ at: line.id, set: last.set, spot: spots[(spots.indexOf(last.spot) + 1) % spots.length] });
        }
        full.push(...mine);
    });
    shots = full;

    // ——— Events ———
    const sceneAt = (id) => shots.findLast((shot) => order(shot.at) <= order(id))?.set ?? shots[0].set;
    const events = list(given.events)
        .map((event) => ({ ...object(event), at: lineOf(event?.at) }))
        .filter((event) => event.at)
        .map((event) => {
            const set = scenes.has(event.set) ? event.set : sceneAt(event.at);
            const change = statesOf(set, event.change);
            const out = { ...placed(event) };
            if (event.set && scenes.has(event.set)) out.set = event.set;
            if (Object.keys(change).length) Object.assign(out, { change, over: number(event.over, 0, 6) ?? 0.6 });
            if (EFFECT_NAMES.includes(event.sfx)) out.sfx = event.sfx;
            if (out.sfx && number(event.volume, 0, 1) !== undefined) out.volume = number(event.volume, 0, 1);
            if (['shake', 'flash', ...(n > 1 ? ['end', 'rewind'] : [])].includes(event.fx)) out.fx = event.fx;
            if (Array.isArray(event.hud)) out.hud = event.hud.slice(0, 3).map((one) => String(one).slice(0, 24));
            if (number(event.shift, -2, 4)) out.shift = number(event.shift, -2, 4);
            return out;
        })
        .filter((event) => event.change || event.sfx || event.fx || event.hud);

    // Pauses: what the model asked for, and the time THE END stands on black before the next line.
    const pauses = Object.fromEntries(Object.entries(object(object(given.pacing).pre)).flatMap(([id, value]) => (lineOf(id) && number(value, 0, 2) !== undefined ? [[lineOf(id), number(value, 0, 2)]] : [])));
    for (const event of events.filter((one) => one.fx === 'end')) {
        const next = fixed[order(event.at) + 1]?.id;
        if (next) pauses[next] = Math.max(pauses[next] ?? 0, THE_END);
    }

    // ——— The fork, sounds, words inside the picture ———
    const sides = object(object(answer.data).choice);
    const card = (key) => {
        const from = { ...object(choice[key]), ...object(sides[key]) };
        const set = scenes.has(from.set) ? from.set : shots.at(-1).set;
        return { title: String(choice[key].title).slice(0, most.card.title), price: String(choice[key].price ?? '').slice(0, most.card.price), set, ...cameraOf(set, from), state: statesOf(set, from.state) };
    };
    const question = String(choice.q).slice(0, most.card.question);
    const at = lineOf(choice.at ?? sides.at);
    const fork = ['dark', 'light'].includes(given.fork) ? given.fork : DARK.includes(genre) ? 'dark' : 'light';
    const music = MOOD_NAMES.includes(given.music) ? given.music : moodsFor(tone ?? (fork === 'dark' ? 'tense' : 'warm'))[0];
    const texts = {};
    for (const [set, values] of Object.entries(object(given.texts))) {
        for (const [name, value] of Object.entries(object(values))) {
            if (!scenes.get(set)?.texts[name]) continue;
            (texts[set] ??= {})[name] = Array.isArray(value) ? value.slice(0, 6).map((one) => String(one).slice(0, 24)) : String(value).slice(0, 140);
        }
    }
    const branches =
        n > 1 && Array.isArray(given.branches?.wrongLines) && Array.isArray(given.branches?.rightLines)
            ? { wrong: given.branches.wrong === 'b' ? 'b' : 'a', wrongLines: given.branches.wrongLines.map(lineOf).filter(Boolean), rightLines: given.branches.rightLines.map(lineOf).filter(Boolean) }
            : undefined;
    // ——— What the series remembers ———
    const radio = list(given.radio).map(lineOf).filter(Boolean);
    const deep = list(given.deep).map(lineOf).filter(Boolean);
    const wrongWay = (branches?.wrongLines ?? []).map(order);
    const remembered = object(answer.record);
    const { record, problems } = recordOf(
        { ...remembered, happened: list(remembered.happened).map((one) => ({ ...object(one), at: lineOf(one?.at) })) },
        { state: known, n, lines: fixed, undone: fixed.slice(Math.min(...wrongWay), Math.max(...wrongWay) + 1).map((line) => line.id), aloud: [...radio, ...deep] },
    );
    if (problems.length && strict) throw new Error(`the story does not fit together: ${problems.slice(0, 5).join('; ')}`);
    if (problems.length) log('info', `the record of episode ${n} without what did not fit: ${problems.join('; ')}`);

    const large = [...list(given.large), ...list(given.emphasis)]
        .map((one) => ({ id: lineOf(one?.id), words: list(one?.words).map(String).slice(0, 4), tone: fork === 'dark' ? 'red' : 'yellow' }))
        .filter((one) => one.id && one.words.length && one.words.every((word) => wordsIn(byId.get(one.id).text).map(bare).includes(bare(word))))
        .slice(0, 3);
    const world = object(answer.series).world;
    const paragraph = (value) => (Array.isArray(value) ? value.map((one) => String(one).trim()).filter(Boolean).join('\n') : String(value ?? '').trim());
    return {
        lines: fixed,
        radio,
        deep,
        info: {
            title: String(answer.title ?? answer.series?.title ?? '').trim().slice(0, 60) || L('Без названия', 'Untitled'),
            ...(String(answer.name ?? '').trim() ? { name: String(answer.name).trim().slice(0, 40) } : {}),
            logline: String(answer.logline ?? '').trim().slice(0, 240),
            choice: {
                q: question,
                a: { title: String(choice.a.title).slice(0, most.card.title), price: String(choice.a.price ?? '').slice(0, most.card.price) },
                b: { title: String(choice.b.title).slice(0, most.card.title), price: String(choice.b.price ?? '').slice(0, most.card.price) },
            },
        },
        data: {
            pacing: { defaultPre: 0.3, pre: pauses, endHold: 3.6 },
            hud: list(given.hud).slice(0, 3).map((one) => String(one).slice(0, 24)),
            shots,
            events,
            bed: list(given.bed).filter((name) => BED_NAMES.includes(name)).slice(0, 2),
            music,
            fork,
            emphasis: large,
            choice: { q: question, ...(at ? { at } : {}), a: card('a'), b: card('b') },
            ...(Object.keys(texts).length ? { texts } : {}),
            ...(branches ? { branches } : {}),
        },
        // What a person's own story turned out to be: from here on the taste knows it.
        marks: { ...(GENRES.includes(answer.genre) ? { genre: answer.genre } : {}), ...(TONES.includes(answer.tone) ? { tone: answer.tone } : {}) },
        series: answer.series ? { title: String(answer.series.title ?? '').trim().slice(0, 60), world: paragraph(world) } : undefined,
        worldAdd: paragraph(answer.worldAdd).slice(0, 400),
        record,
        // Only voices the gateway gave in the list.
        cast: voices.length ? castFromAnswer(answer.cast, voices) : null,
    };
}

/** An episode written by the model. `check(episode)` lets the picture say what is wrong. Twice wrong: an error in words. */
export async function writeEpisode({ state, series, world, known = null, n, after, look, lang = 'ru', pitch, wish, interests, check, model, signal, cast, voices = [] }) {
    const rules = system(lang);
    const ask = `${stock(look)}\n\n# The request\n\n${brief({ state, series, world, known, n, after, lang, pitch, wish, interests, cast, voices })}`;
    let lastError = null;
    let refusal = null;
    for (let attempt = 1; attempt <= 2; attempt++) {
        const prompt = ask + (lastError ? `\n\nYour last answer did not do: ${lastError}. Put it right.` : '');
        try {
            const answer = await letter('system/brain', 'write', { system: rules, prompt, model: model ?? 'smart', json: true }, signal);
            const episode = tidy(object(answer.json), { look, lang, n, tone: series.marks?.tone, genre: series.marks?.genre, known: known ?? undefined, voices, strict: attempt === 1 });
            // The picture's own check: it says what is wrong with a scene, a state, a line, a spot.
            if (check) await check(episode);
            episode.tokens = answer.tokens ?? null;
            episode.model = answer.model ?? null;
            return episode;
        } catch (error) {
            // «Стоп» — без второй попытки.
            if (error instanceof Cancelled || signal?.aborted) throw new Cancelled();
            // Нет «да» на связь с моделью или модели нет вовсе — второй попыткой не исправить: сказать сразу и прямо.
            if (error.refused) {
                const brain = await brainState(model);
                if (brain === 'asking') throw new Error(L('Нужно ваше разрешение. Откройте «Ленту» и нажмите «Разрешить».', 'Your permission is needed. Open the Feed and press “Allow”.'));
                if (brain === 'none') throw new Error(L('Модели пока нет. Подключите её в настройках DuoWave.', 'There is no model yet. Connect one in the settings of DuoWave.'));
            }
            lastError = error.message;
            refusal = error.refused ? error.message : null;
            log('warn', `сценарий серии ${n}, попытка ${attempt}: ${error.message}`);
        }
    }
    // A person reads what the gateway said, in the home's language; what our own check found is for the model and the log.
    if (refusal) throw new Error(L('сценарий не получился дважды: {lastError}', 'the script failed twice: {lastError}', { lastError: refusal }));
    throw new Error(L('модель дважды прислала негодный сценарий. Попробуйте ещё раз или выберите другую модель', 'the model sent a script that cannot be shot, twice. Try again or choose another model'));
}

/**
 * A title and a sentence for stories put together by code (parts.mjs): one letter for all of them. What does not pass
 * is left out; nothing passed is an error.
 */
export async function inventStories({ stories, lang, model, signal }) {
    const told = stories.map((one) => `- id ${one.id}: ${one.genre}, ${one.tone}, told by ${one.reads}. Scene: ${one.scenes.join(', ')}. ${partsText(one.parts)}`);
    const prompt = `The language: ${lang} (${LANGUAGE_NAMES[lang] ?? lang}). Write the beginnings of ${stories.length} stories:\n${told.join('\n')}`;
    const answer = await letter('system/brain', 'write', { system: beginningRules(lang), prompt, model: model ?? 'smart', json: true }, signal);
    const byId = new Map(stories.map((one) => [one.id, one]));
    const good = list(object(answer.json).stories).flatMap((one) => {
        const story = byId.get(one?.id);
        const [title, pitch] = [one?.title, one?.pitch].map((value) => String(value ?? '').trim().replace(/[ \t\n\r]+/g, ' '));
        if (!story || title.length < 2 || title.length > 60 || pitch.length < 20 || pitch.length > 260 || forbiddenIn(`${title} \n ${pitch}`, lang)) return [];
        byId.delete(one.id);
        return [{ ...story, title, pitch }];
    });
    if (!good.length) throw new Error(L('новые истории не придумались', 'no new stories came out'));
    return good;
}
