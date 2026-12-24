// The app's skill: the folder skill/ says which stories there are, how an episode is written, what scenes and music it
// may have, what is not allowed. The engine only reads it, so stories and rules change without a change of the program.
// skill/ is the copy the app came with (skill/copy.json says which); a newer one comes by itself and takes its place
// (texts.mjs).
//
//   stories/index.json      marks of every story for the choice, the looks it suits, the trial's picture
//   stories/<lang>.json     its words: title, one sentence, the trial's lines, the fork, the world of the series
//   scenes/*.json           scenes as data: any flat look paints them (remotion/scenes)
//   places/*.json           the same scenes with depth: bodies, lamps, an eye for every spot (remotion/depth)
//   writing/rules.md        how an episode is written; writing/format.md: what the model answers with
//   writing/record.md       what an episode leaves in the series' record (world.mjs)
//   writing/beginnings.md   how a title and a sentence of a new story are written
//   voices/voices.json      whose voices the known ones are, so everybody in a story gets one that suits (roles.mjs)
//   worlds/parts.json       parts a new story is put together from when ours run out (parts.mjs)
//   looks/index.json        what a look is good for
//   checks/limits.json      lengths, counts and topics that code checks

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { known, tongue } from './i18n.mjs';

const PACKAGE = join(dirname(fileURLToPath(import.meta.url)), '..');
/** The app's own copy. FEED_SKILL names another folder: the checks of a new version of the texts before it comes out. */
export const SKILL = process.env.FEED_SKILL ? resolve(process.env.FEED_SKILL) : join(PACKAGE, 'skill');

const kept = new Map();
/** A copy is read from the disk as it stands there (the app's own) or is whole in memory (`files`, any other). */
const OWN = { dir: SKILL, files: null };
/** The copy in force. */
let now = OWN;

/** Every file of a folder by its name with «/», read at once. */
function read(dir, at = '') {
    const out = new Map();
    for (const one of readdirSync(join(dir, at), { withFileTypes: true })) {
        const name = at ? `${at}/${one.name}` : one.name;
        if (one.isDirectory()) for (const [inside, file] of read(dir, name)) out.set(inside, file);
        else out.set(name, { text: readFileSync(join(dir, name), 'utf8') });
    }
    return out;
}

/** The folder of the copy in force. */
export const skillFolder = () => now.dir;

/** Puts a copy in force; without one, the app's own. */
export function useSkill(copy = OWN) {
    now = copy;
    topics.clear();
}

/**
 * Another copy of the skill, whole in memory: the gateway takes an old one off the disk when a third has come, and what is
 * made by it goes on. `prove` looks at it as if it were in force already, and throws when nothing can be made of it.
 */
export function readSkill(dir, prove = () => {}) {
    const [before, copy] = [now, { dir, files: read(dir) }];
    useSkill(copy);
    try {
        prove();
    } finally {
        useSkill(before);
    }
    return copy;
}

/** A file of the skill as text; one of the app's own copy is read again when it changed. */
function text(name) {
    if (now.files) return now.files.get(name)?.text ?? null;
    const file = join(SKILL, name);
    if (!existsSync(file)) return null;
    const time = statSync(file).mtimeMs;
    const have = kept.get(name);
    if (have?.time === time) return have.text;
    const value = readFileSync(file, 'utf8');
    kept.set(name, { time, text: value });
    return value;
}

function json(name) {
    const raw = text(name);
    if (raw === null) return null;
    const have = (now.files ?? kept).get(name);
    have.json ??= JSON.parse(raw);
    return have.json;
}

/** The names of the files in a folder of the skill. */
function names(folder) {
    if (!now.files) return readdirSync(join(SKILL, folder));
    return [...now.files.keys()].filter((name) => name.startsWith(`${folder}/`)).map((name) => name.slice(folder.length + 1)).filter((name) => !name.includes('/'));
}

/** Which of two versions is newer: above zero, the first. */
export function newer(one, other) {
    const [a, b] = [one, other].map((version) => String(version).split(/[-+]/)[0].split('.').map(Number));
    return a[0] - b[0] || a[1] - b[1] || a[2] - b[2] || 0;
}

/** The version of the app itself. */
const { version: VERSION } = JSON.parse(readFileSync(join(PACKAGE, 'manifest.json'), 'utf8'));
/** Whether this version of the app can do what a record of the skill asks for: `since` is the first that can. */
const able = (one) => !one.since || newer(VERSION, one.since) >= 0;

/** What is made of a file of the skill once, while the file is the same. */
const made = new WeakMap();
function once(raw, make) {
    if (!made.has(raw)) made.set(raw, make(raw));
    return made.get(raw);
}

// ——— Stories ———

/**
 * Every story with its marks, without words, and with only those of its looks that this version draws it in: one with
 * depth needs a place for every scene of the story, and newer texts may bring places that wait for a newer app.
 */
export const storyIndex = () =>
    once(json('stories/index.json'), ({ stories }) => {
        const built = places();
        const drawn = (story) => (look) => looks()[look] && (!isDeep(look) || (story.scenes ?? []).every((id) => built[id]));
        return stories.filter(able).map((story) => ({ ...story, looks: story.looks.filter(drawn(story)) })).filter((story) => story.looks.length);
    });

/** The languages the skill has words for. */
export const storyLanguages = () => names('stories').map((name) => /^([a-z]{2,3})\.json$/.exec(name)?.[1]).filter(Boolean).sort();

/** The words of the stories in a language; one the skill does not know gets the English ones. */
const wordsOf = (lang) => json(`stories/${lang}.json`) ?? json('stories/en.json');

/** The stories in a language: marks and words together. `script` only says whether the trial's text is ours. */
export function storiesIn(lang) {
    const words = wordsOf(lang);
    return storyIndex()
        .filter((story) => words.stories[story.id])
        .map((story) => {
            const { title, pitch, script } = words.stories[story.id];
            const { script: picture, ...marks } = story;
            return { ...marks, title, pitch, genreTitle: words.genres[story.genre] ?? story.genre, script: !!(picture && script) };
        });
}

/** A genre in words of a language. */
export const genreTitle = (genre, lang = known(tongue())) => (genre ? wordsOf(lang).genres[genre] ?? genre : '');

/** A story by its id, or by the one it had before. */
export const storyOf = (id) => storyIndex().find((one) => one.id === id || one.was?.includes(id)) ?? null;

// ——— Scenes ———

/** What lies in the files of a folder of the skill, by id. */
function gathered(folder) {
    const out = {};
    for (const name of names(folder).filter((one) => one.endsWith('.json')).sort()) for (const one of json(`${folder}/${name}`)[folder].filter(able)) out[one.id] = one;
    return out;
}

/** Scenes as data, by id: what an episode may be shot in, its numbers, spots and words. */
export const scenes = () => gathered('scenes');
/** The bodies of the scenes for the looks with depth, by the scene's id. A scene without one is not for such a look. */
export const places = () => gathered('places');

/** The library's scenes made of code (remotion/sets/catalog.json): each belongs to one look. */
export function codeScenes() {
    const file = join(PACKAGE, 'remotion', 'sets', 'catalog.json');
    if (!existsSync(file)) return [];
    const raw = JSON.parse(readFileSync(file, 'utf8'));
    return Array.isArray(raw) ? raw : Object.entries(raw.sets ?? raw).map(([id, set]) => ({ id, ...set }));
}

const inWords = (value, lang) => (value && typeof value === 'object' ? value[lang] ?? value.en ?? Object.values(value)[0] : value);

/**
 * What an episode in this look may be shot in: the look's own scenes and every scene that is data. The room by the
 * window that each look has is left out: it is one room drawn six times and stood for a look before there were scenes.
 */
export function scenesFor(look) {
    const [deep, built] = [isDeep(look), places()];
    const own = codeScenes()
        .filter((set) => set.look === look && !/^look\//.test(set.id))
        .map((set) => ({ id: set.id, title: set.title, about: set.about ?? '', states: set.states ?? {}, spots: set.spots ?? {}, texts: {} }));
    const data = Object.values(scenes()).filter((scene) => !deep || built[scene.id]).map((scene) => ({
        id: scene.id,
        title: inWords(scene.title, 'en'),
        about: scene.about ?? '',
        states: scene.states ?? {},
        spots: scene.spots ?? {},
        texts: scene.texts ?? {},
        data: true,
    }));
    return [...own, ...data];
}

/**
 * The picture of an episode (`data` as in writing/format.md) with its look and everything it is shot in, whole: an update
 * of the skill never changes an episode already made. A look with depth takes the scenes' places along, and `flat`, the
 * look for a computer that turned out not to draw them.
 */
export function pictured(data, look, story) {
    const { shots = [], events = [], choice } = data;
    const used = new Set([...shots, ...events, choice?.a, choice?.b].map((one) => one?.set).filter(Boolean));
    const some = (all) => Object.fromEntries([...used].filter((id) => all[id]).map((id) => [id, all[id]]));
    const own = some(scenes());
    return { look, ...data, ...(Object.keys(own).length ? { scenes: own } : {}), ...(isDeep(look) ? { places: some(places()), flat: flatLook(story) } : {}) };
}

// ——— Rules ———

/** What belongs to one language only: its quotes, openings that worked, words that are not said (`notes` of its stories). */
const notesOf = (lang) => (json(`stories/${lang}.json`)?.notes ?? []).map((one) => `- ${one}`).join('\n');

/** How an episode is written: the rules for every language and the notes of this one. */
export function writingRules(lang) {
    const notes = notesOf(lang);
    return [text('writing/rules.md') ?? '', notes ? `## In the language of the episode\n\n${notes}` : ''].filter(Boolean).join('\n\n');
}
export const answerFormat = () => text('writing/format.md') ?? '';
export const recordFormat = () => text('writing/record.md') ?? '';
/** How a title and a sentence of a new story are written, with the notes of the language. */
export const beginningRules = (lang) => [text('writing/beginnings.md') ?? '', notesOf(lang)].filter(Boolean).join('\n\n');
export const parts = () => json('worlds/parts.json');
export const limits = () => json('checks/limits.json');
/** A look is code of the app: it has a picture among the app's own, and a look without one is of a later version. */
const drawn = new Set(readdirSync(join(PACKAGE, 'assets', 'looks')).map((name) => /^(.+)\.jpg$/.exec(name)?.[1]).filter(Boolean));
export const looks = () => once(json('looks/index.json'), (raw) => Object.fromEntries(Object.entries(raw.looks).filter(([id, look]) => drawn.has(id) && able(look))));
/** What a computer voice is called without its language and quality: `piper/ru_RU-irina-medium` is `irina`. */
export function shortName(id) {
    const name = String(id ?? '').split('/').slice(1).join('/');
    return /^[a-z]{2,3}_[A-Z]{2,3}-(.+)-(?:x_low|low|medium|high)$/.exec(name)?.[1] ?? name;
}
/** The language of a voice that goes by its short name, `piper/alba` is `en`; null for one the skill does not know. */
export function tongueOf(id) {
    const list = json('voices/voices.json').speaks[String(id ?? '').split('/')[0]] ?? {};
    return Object.keys(list).find((lang) => list[lang].split(' ').includes(shortName(id))) ?? null;
}
/** What the skill knows of a voice: a computer's goes by its short name, `piper/ru_RU-irina-medium` is `piper/irina`. */
export const knownVoice = (id) => json('voices/voices.json').voices[`${String(id ?? '').split('/')[0]}/${shortName(id)}`] ?? null;
/**
 * What a voice is called for people: `piper/ru_RU-irina-medium` is «Ирина» in a Russian home and “Irina” in the others, a
 * cloud's “Rachel - calm, young” is “Rachel”.
 */
export function voiceName(voice, lang = tongue()) {
    if ((voice?.kind ?? 'computer') !== 'computer') return String(voice.title ?? voice.id ?? '').split(/\s[-–—]\s/)[0].trim();
    const own = knownVoice(voice?.id)?.name?.[lang];
    return own ?? shortName(voice?.id).split(/[_\s-]+/).filter(Boolean).map((word) => word[0].toUpperCase() + word.slice(1)).join(' ');
}
/** Whether a look is one with light and depth (remotion/depth): it needs a graphics card and scenes that have a place. */
export const isDeep = (look) => (looks()[look]?.depth ?? 'flat') !== 'flat';
/** The look a story is drawn in where a look with depth cannot be: its best flat one. */
export const flatLook = (story) => storyOf(story)?.looks.find((look) => !isDeep(look)) ?? 'ink';

/** The edge of a word in any alphabet: JavaScript's own `\b` knows only Latin letters. Vowels of Hindi and Bengali are marks. */
const EDGE = '(?:(?<![\\p{L}\\p{M}\\p{N}])(?=[\\p{L}\\p{N}])|(?<=[\\p{L}\\p{M}\\p{N}])(?![\\p{L}\\p{M}\\p{N}]))';

const topics = new Map();
/**
 * The first word that has no place in an episode, or null: the platforms do not show such, and we do not want it. Every
 * language has its own list: «die» is an article in German.
 */
export function forbiddenIn(said, lang) {
    const { any, ...own } = limits().forbidden;
    if (!topics.has(lang)) topics.set(lang, new RegExp([...any, ...(own[lang] ?? own.en)].map((one) => `(${one.normalize('NFC').replaceAll('\\b', EDGE)})`).join('|'), 'iu'));
    return topics.get(lang).exec(said.normalize('NFC'))?.[0] ?? null;
}

// ——— A trial from our own text ———

/** The words of a line as the timeline counts them (remotion/lib/timeline-core.ts, wordsIn; a test compares the two). */
export function wordsIn(said) {
    const out = [];
    let open = '';
    for (const one of said.match(/[^ \t\n\r]+/g) ?? []) {
        if (/^[«“„‘"(]+$/.test(one)) open += `${one} `;
        else if (/^[^\p{L}\p{N}]+$/u.test(one) && !open && out.length) out[out.length - 1] += ` ${one}`;
        else {
            out.push(open + one);
            open = '';
        }
    }
    return out;
}

/** A line with marks → what is said, where the marks are (a word's number for each «|»), what is said large. */
export function readLine(raw) {
    const marks = [];
    const large = [];
    let said = '';
    let open = null;
    for (const char of raw) {
        if (char === '|') marks.push(wordsIn(said).length);
        else if (char === '*') {
            if (open === null) open = said.length;
            else {
                large.push(wordsIn(said.slice(open).trim()));
                open = null;
            }
        } else said += char;
    }
    return { text: said.trim(), marks, large };
}

/**
 * The trial of a story in the form the model's answer has after a check (writer.mjs, tidy): lines, picture, fork, the
 * world of the series. Null: the story has no text of ours in this language.
 */
export function scriptOf(id, lang) {
    const story = storyOf(id);
    const words = json(`stories/${lang}.json`)?.stories[story?.id];
    if (!story?.script || !words?.script) return null;
    const picture = story.script;
    const { logline, lines: raw, huds = [], choice, texts, world } = words.script;
    const lines = Object.entries(raw).map(([line, one]) => ({ line, ...readLine(one) }));
    const byId = new Map(lines.map((one) => [one.line, one]));
    // A mark in the index is the number of the «|» in the line, 1, 2…: in the episode it is a word's number.
    const place = ({ mark, ...one }) => {
        if (!mark) return one;
        const word = byId.get(one.at)?.marks[mark - 1];
        if (word === undefined) throw new Error(`${story.id}, ${lang}: line ${one.at} has no mark ${mark}`);
        return { ...one, word };
    };
    // The people have their names in this language, and a word may say another sex than the index: «die Katze».
    const people = Object.fromEntries(
        Object.entries(picture.people ?? {}).map(([key, card]) => {
            const [name, sex] = [words.script.people?.[key]].flat();
            return [key, { name, ...card, ...(sex && { sex }) }];
        }),
    );
    const named = (key) => people[key]?.name ?? key;
    const dark = picture.fork === 'dark';
    const side = (key) => ({ title: choice[key][0], price: choice[key][1], state: {}, ...picture.choice[key] });
    return {
        lines: lines.map((one) => ({ id: one.line, text: one.text, ...(words.script.speak?.[one.line] ? { speak: words.script.speak[one.line] } : {}), ...(picture.speakers?.[one.line] ? { speaker: named(picture.speakers[one.line]) } : {}) })),
        radio: picture.radio ?? [],
        deep: picture.deep ?? [],
        info: {
            title: words.title,
            logline,
            direction: json(`stories/${lang}.json`).genres[story.genre] ?? story.genre,
            choice: { q: choice.q, a: { title: choice.a[0], price: choice.a[1] }, b: { title: choice.b[0], price: choice.b[1] } },
        },
        data: {
            pacing: { defaultPre: 0.3, pre: picture.pre ?? {}, endHold: 3.6 },
            hud: huds[0] ?? [],
            shots: picture.shots.map(place),
            events: (picture.events ?? []).map(place).map((event) => (Number.isInteger(event.hud) ? { ...event, hud: huds[event.hud] ?? [] } : event)),
            bed: picture.beds ?? [],
            music: picture.music ?? null,
            fork: dark ? 'dark' : 'light',
            emphasis: lines.flatMap((one) => one.large.map((said) => ({ id: one.line, words: said, tone: dark ? 'red' : 'yellow' }))),
            choice: { q: choice.q, a: side('a'), b: side('b'), ...(picture.choice.at ? { at: picture.choice.at } : {}) },
            ...(texts ? { texts } : {}),
        },
        series: { title: words.title, world: (world ?? []).join('\n') },
        record: {
            people: Object.values(people),
            things: (picture.things ?? []).map((one) => ({ ...one, with: named(one.with) })),
            happened: (picture.happened ?? []).map((one) => ({ ...one, ...(one.who && { who: named(one.who) }), ...(one.to && { to: named(one.to) }) })),
        },
        worldAdd: '',
        cast: null,
    };
}
