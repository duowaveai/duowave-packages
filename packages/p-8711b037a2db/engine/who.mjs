// Who reads what: everybody who speaks in an episode with the voice they have, who else would suit them, and a change of
// it, by a button of the window or in words. Which voice suits whom is counted in roles.mjs, the words of a request are
// read in asked.mjs, the voicing itself is in voice.mjs.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { askedOf, touchesVoices, voiceWords } from './asked.mjs';
import { castAtHome, castOf, castVoice, mayRead, mergeCast, speaks } from './cast.mjs';
import { log } from './host.mjs';
import { L, LANGUAGE_NAMES, inLanguage, known, langFile, locale } from './i18n.mjs';
import { castPeople, instead, moved, voiceTitle } from './roles.mjs';
import { voiceName } from './skill.mjs';
import { currentSeries, episodeDir, filmOf, load, update } from './state.mjs';
import { creditsAhead, gatewayVoices, listenTo, piecesOf, voicedBy } from './voice.mjs';
import { HERO, flat, readRecord, truth } from './world.mjs';

/** What a voice is heard by when there are no words of its own, in the language it speaks. */
export const sampleText = (lang) => inLanguage(lang, 'Серия начинается. А что будет дальше, решаете вы.', 'The episode begins. What happens next is your choice.');

const read = (file) => {
    try {
        return JSON.parse(readFileSync(file, 'utf8'));
    } catch {
        return null;
    }
};

/** An episode's own files: what is said in it, which lines are heard over a radio or as a threat, its language. */
function filesOf(episode) {
    const dir = episodeDir(episode.id);
    const info = read(join(dir, 'episode.json')) ?? {};
    const lang = info.lang ?? episode.lang ?? 'ru';
    return { dir, info: { ...info, lang }, lang, lines: read(join(dir, `voice.${lang}.json`))?.lines ?? [] };
}

const treatedIn = (info) => [...(info.radio ?? []), ...(info.deep ?? [])];

/** Who speaks in an episode, the one with the most to say first; `nameless`: somebody without a name over a radio. */
export function speakersOf(lines, info) {
    const said = new Map();
    for (const line of lines) if (line.speaker) said.set(line.speaker, (said.get(line.speaker) ?? 0) + line.text.length);
    return { speakers: [...said].sort((a, b) => b[1] - a[1]).map(([name]) => name), nameless: lines.some((line) => !line.speaker && treatedIn(info).includes(line.id)) };
}

/** What a choice of voices stands on: who may read here in this language, how each sounds, who the people of the story are. */
async function around({ state, series, lang, narrator, list, only = () => true }) {
    const voices = (list ?? []).filter((voice) => speaks(voice, lang) && mayRead(voice, narrator, state.readers) && only(voice));
    return { voices, heard: await listenTo(voices, sampleText(lang), lang), people: truth(readRecord(series.id)).people };
}

/**
 * The cast of one episode: everybody who speaks in it has a voice that suits them, found by the record of the series and
 * kept for the next episodes. The person may want one voice for everything. `cast` is the series' cast as this home can
 * voice it today. `only` is a rule for the voices found here, `keep: false`: they are for this film alone.
 */
export async function castFor({ info, lines, series, lang, cast, list, only, keep = true }) {
    const state = load();
    const own = state.series.find((one) => one.id === series.id) ?? series;
    const narrator = cast.narrator;
    const alone = { narrator, second: null, characters: {} };
    if (state.roles === false || narrator?.kind === 'recording') return alone;
    const { speakers, nameless } = speakersOf(lines, info);
    if (!speakers.length && !nameless) return alone;
    const made = castPeople({ speakers, nameless, cast, stored: own.cast, ...(await around({ state, series, lang, narrator, list, only })) });
    if (keep && Object.keys(made.fresh).length) {
        update((fresh) => {
            const one = fresh.series.find((some) => some.id === series.id);
            if (one) one.cast = mergeCast(one.cast, { characters: made.fresh });
        });
        log('info', `voices of “${series.title ?? series.id}”: ${Object.entries(made.fresh).map(([name, voice]) => `${name}: ${voice.id}${voice.tune ? ` ×${voice.tune.pitch}` : ''}`).join(', ')}`);
    }
    return made.cast;
}

/** Everything about the voices of an episode at once: its files, the cast as it is now, who may read. */
async function sceneOf(state, episode) {
    const series = state.series.find((one) => one.id === episode.series) ?? { id: episode.series };
    const files = filesOf(episode);
    const list = await gatewayVoices().catch(() => null);
    const wanted = castOf(series, state.voice);
    const here = castAtHome(wanted, files.lang, list);
    const cast = await castFor({ ...files, series, cast: here.cast ?? wanted, list });
    return { series, ...files, list, cast, lacks: here.lacks ?? null, ...(await around({ state, series, lang: files.lang, narrator: cast.narrator, list })) };
}

const cardOf = (people, role) => (role.startsWith('character:') ? people.find((one) => one.name === role.slice(10)) : null) ?? null;
const roleName = (role) => (role === 'narrator' ? L('Рассказчик', 'Narrator') : role === 'second' ? L('Второй голос', 'Second voice') : role.slice(10));

/** Who is heard in the episode: `[{ role, voice }]`, the narrator first. */
function rolesOf({ cast, lines, info }) {
    const { speakers, nameless } = speakersOf(lines, info);
    const people = speakers.filter((name) => cast.characters?.[name]).map((name) => ({ role: `character:${name}`, voice: castVoice(cast.characters[name]) }));
    return [{ role: 'narrator', voice: cast.narrator }, ...people, ...(nameless && cast.second ? [{ role: 'second', voice: castVoice(cast.second) }] : [])];
}

/** What a choice for one of them is made by: their card, the narrator they must not be taken for, the others. */
const measure = ({ people, voices, heard, cast }, all, role) => ({
    voices,
    heard,
    card: cardOf(people, role) ?? undefined,
    narrator: role === 'narrator' ? null : cast.narrator,
    others: all.filter((one) => one.role !== role && one.role !== 'narrator').map(({ voice }) => ({ voice, weight: 1 })),
});

/** The words somebody is heard by: the first thing they say in the episode, a sentence or two. */
function wordsOf({ lines, info }, role) {
    const treated = treatedIn(info);
    for (const line of lines) {
        const theirs = role === 'narrator' ? !line.speaker && !treated.includes(line.id) : role === 'second' ? !line.speaker && treated.includes(line.id) : line.speaker === role.slice(10);
        const own = theirs && piecesOf(line, treated.includes(line.id) ? 'radio' : undefined).find((piece) => piece.own === (role !== 'narrator'));
        if (own?.spoken) return own.spoken.slice(0, 200);
    }
    return null;
}

/** How many others are offered to somebody. */
const OFFERED = 9;

/**
 * Who reads an episode, for the window: everybody who is heard in it, who they are, the voice they have, words of theirs to
 * hear a voice by, and others that would suit, the best first. `fits`: the film sounds so already. `paid` is how many characters a
 * paid voice would read if it was voiced again. `lacks`: nobody can read it here, for want of any voice or of this language.
 */
export async function whoReads(state, episode) {
    const scene = await sceneOf(state, episode);
    const all = rolesOf(scene);
    const shown = (voice) => voice && { ...voice, shown: voiceTitle(voice) };
    return {
        id: episode.id,
        lang: scene.lang,
        lacks: scene.lacks,
        roles: state.roles !== false,
        own: episode.voice?.kind === 'recording',
        rows: all.map(({ role, voice }) => {
            const { card, ...rest } = measure(scene, all, role);
            return {
                role,
                name: roleName(role),
                who: card?.who ?? null,
                voice: shown(voice),
                words: wordsOf(scene, role) ?? sampleText(scene.lang),
                others: instead(card, voice, { count: OFFERED, ...rest }).map(shown),
            };
        }),
        fits: !episode.silent && voicedBy(scene.dir, scene.info, scene.cast, filmOf(episode)),
        film: !!filmOf(episode),
        paid: creditsAhead(scene.dir, scene.info, scene.cast),
        few: new Set(scene.voices.map((one) => one.id)).size < 2,
        undo: !!scene.series.castBefore,
    };
}

// ——— A change ———

/** What there was before a change, kept once: «верни как было» brings it back, and said again it goes forward. */
const now = (state, own) => ({ cast: own.cast ?? null, voice: state.voice, roles: state.roles !== false });

/** Changes the voices of a series: `change` as mergeCast takes it, `roles` whether everybody has a voice of their own. */
export function changeCast(id, change, { roles } = {}) {
    update((state) => {
        const own = state.series.find((one) => one.id === id);
        if (!own) return;
        own.castBefore = now(state, own);
        if (change) own.cast = mergeCast(own.cast, change);
        if (roles !== undefined) state.roles = roles;
    });
}

/** The narrator of the Feed: of the next series and of this one, which may have had a narrator of its own. */
export function changeNarrator(voice) {
    update((state) => {
        const own = currentSeries(state);
        if (own) {
            own.castBefore = now(state, own);
            if (own.cast) delete own.cast.narrator;
        }
        state.voice = castVoice(voice);
    });
}

/** The voices as they were before the last change; false when nothing was changed. */
export function undoCast(id) {
    return update((state) => {
        const own = state.series.find((one) => one.id === id);
        const before = own?.castBefore;
        if (!before) return false;
        own.castBefore = now(state, own);
        if (before.cast) own.cast = before.cast;
        else delete own.cast;
        if (before.voice) state.voice = before.voice;
        state.roles = before.roles;
        return true;
    });
}

// ——— In words ———

/** What a voice is called by people: its title, the name in its id («irina» of `piper/ru_RU-irina-medium`). */
export function namesOf(voice) {
    const title = String(voice.title ?? '').split(/\s[-–—]\s|[(,]/)[0].trim();
    const name = String(voice.id).split('/').pop().replace(/^[a-z]{2,3}_[A-Z]{2,3}-/, '').replace(/-(x_low|low|medium|high)$/, '');
    // A cloud's id says nothing.
    return [...new Set([title.replace(/^(piper|silero)[-/]/i, ''), (voice.kind ?? 'computer') === 'computer' ? name.replace(/_/g, ' ') : ''].filter(Boolean))];
}

/** Whether one tune of a voice is lower to the ear than another: by the pitch, and when that is the same, by the size. */
const lower = (one, other) => {
    const [a, b] = [one, other].map(({ tune }) => ({ pitch: tune?.pitch ?? 1, size: tune?.size ?? 1 }));
    return Math.abs(a.pitch - b.pitch) > 0.01 ? a.pitch < b.pitch : a.size > b.size;
};

/** The words of the home's language that ask about voices. */
const homeWords = () => (['ru', 'en'].includes(locale()) ? voiceWords(locale()) : voiceWords(known(locale()), langFile(known(locale()), 'commands.json')));

/**
 * What was asked about voices in words is done, and the answer is what to say: `{ say, did, again }`, `again`: the episode
 * sounds otherwise now and may be voiced again. `vague`: a voice was spoken of, which one is not clear. Null: the words
 * are not about voices.
 */
export async function askVoices(said, { state, episode }) {
    const words = homeWords();
    if (!touchesVoices(said, words)) return null;
    const series = (episode && state.series.find((one) => one.id === episode.series)) ?? currentSeries(state);
    const scene = episode && series ? await sceneOf(state, episode) : null;
    const lang = scene?.lang ?? known(state.introduced && state.lang ? state.lang : locale());
    const list = (scene ? scene.list : await gatewayVoices().catch(() => null)) ?? [];
    const able = list.filter((voice) => speaks(voice, lang));
    const here = scene ? speakersOf(scene.lines, scene.info).speakers : [];
    const people = [...new Set([...here, ...Object.keys(series?.cast?.characters ?? {}), ...(scene?.people ?? []).map((one) => one.name)])].filter((name) => name !== HERO);
    const asked = askedOf(flat(said), { words, people, voices: able.map(namesOf) });
    if (!asked) return null;

    if (asked.do === 'undo') {
        const back = series && undoCast(series.id);
        if (!back) return asked.sure ? { say: L('Голоса пока не менялись.', 'No voice has been changed yet.'), did: null } : null;
        return { say: L('Прежние голоса вернулись.', 'The previous voices are back.'), did: 'cast', again: true };
    }
    if (asked.do === 'single' || asked.do === 'roles') {
        const roles = asked.do === 'roles';
        if (series) changeCast(series.id, null, { roles });
        else update((fresh) => void (fresh.roles = roles));
        return { say: roles ? L('Теперь у каждого, кто говорит, свой голос.', 'Now everybody who speaks has a voice of their own.') : L('Теперь всё читает рассказчик.', 'Now the narrator reads everything.'), did: 'cast', again: true };
    }
    // Nobody to ask about and nobody to choose from.
    if (!able.length || scene?.lacks) {
        const say = list.length
            ? L('Голоса на языке «{language}» пока нет, поэтому серия идёт с субтитрами. Когда голос появится, нажмите «Озвучить серию».', 'There is no voice for this language yet ({language}), so the episode has subtitles. When there is one, press “Voice the episode”.', { language: LANGUAGE_NAMES[lang] ?? lang })
            : L('Голосов на этом компьютере пока нет. Добавьте голос в настройках DuoWave.', 'There are no voices on this computer yet. Add one in the settings of DuoWave.');
        return { say, did: null };
    }
    if (asked.do === 'who') {
        if (!scene) return { say: L('Серий пока нет.', 'No episodes yet.'), did: null };
        const rows = rolesOf(scene).map(({ role, voice }) => L('{who}: {voice}.', '{who}: {voice}.', { who: roleName(role), voice: voiceTitle(voice) }));
        return { say: `${L('Кто читает серию {n}.', 'Who reads episode {n}.', { n: episode.n })} ${rows.join(' ')}`, did: 'who' };
    }

    const names = able.slice(0, 5).map((voice) => voiceName(voice)).join(', ');
    if (!asked.role) return { say: here.length ? L('Такого имени в серии нет. Говорят: {list}.', 'There is nobody by that name in the episode. These speak: {list}.', { list: here.join(', ') }) : L('В этой серии говорит только рассказчик.', 'Only the narrator speaks in this episode.'), did: null };
    if (asked.do === 'set' && asked.voice === null) return { say: L('Какой голос? Есть: {value}.', 'Which voice? There are: {value}.', { value: names }), did: null, vague: true };
    if (asked.role !== 'narrator' && !series) return { say: L('Сначала начните сериал: у каждого сериала свои голоса.', 'Start a series first: the voices belong to a series.'), did: null };

    const all = scene ? rolesOf(scene) : [];
    const has = all.find((one) => one.role === asked.role)?.voice ?? castVoice(asked.role === 'narrator' ? castOf(series, state.voice).narrator : series?.cast?.characters?.[asked.role.slice(10)]) ?? castOf(series, state.voice).narrator;
    const by = scene ? measure(scene, all, asked.role) : { voices: able, heard: {}, narrator: null, others: [] };
    const found = asked.do === 'set' ? castVoice(able[asked.voice]) : asked.do === 'other' ? instead(by.card, has, { ...by, count: 1 })[0] : moved(has, asked.ask, by);
    if (!found) return { say: L('Дальше этот голос уже не меняется. Можно взять другой: {value}.', 'This voice does not go any further. There are others: {value}.', { value: names }), did: null };

    const voice = castVoice({ ...found, by: 'person' });
    if (asked.role === 'narrator') changeNarrator(voice);
    else changeCast(series.id, asked.role === 'second' ? { second: voice } : { characters: { [asked.role.slice(10)]: voice } }, { roles: true });
    const same = voice.id === has.id;
    const licence = same || voice.publish ? '' : ` ${L('Этот голос только для себя: публиковать с ним нельзя.', 'This voice is for yourself only: it may not be published.')}`;
    const who = roleName(asked.role);
    const say = !same || asked.do === 'set' ? L('{who}: теперь {voice}.', '{who}: now {voice}.', { who, voice: voiceTitle(voice) }) : lower(voice, has) ? L('{who}: голос стал ниже.', '{who}: the voice is lower now.', { who }) : L('{who}: голос стал выше.', '{who}: the voice is higher now.', { who });
    return { say: `${say}${licence}`, did: asked.role === 'narrator' ? 'voice' : 'cast', again: asked.role === 'narrator' || all.some((one) => one.role === asked.role) };
}
