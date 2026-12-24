// The cast of a series: who reads which words. The narrator is the Feed's voice unless the person named another one; the
// second voice is a radio, a phone and a threat of somebody without a name; the characters are those whose words stand in
// quotes. Any voice of the gateway may read, a computer's or a cloud's. The code chooses by who speaks (roles.mjs), the
// person changes it in the window or in words («второй голос Адам»), and what the person chose is marked `by: 'person'`:
// nothing changes it on its own. The cast is the series' own, so a voice stays the same from episode to episode.

import { shortName, tongueOf } from './skill.mjs';
import { tuneOf } from './timbre.mjs';

/** More characters than this are not kept with a voice of their own: a long series has some who came once. */
export const CHARACTERS_MOST = 12;
/** The model names no more than this: more voices in one episode are not told apart by ear. */
const NAMED_MOST = 4;

/**
 * The language a voice speaks. A computer voice has it in its card (`lang`, a newer gateway) or in its Piper name
 * (`piper/en_US-lessac-medium` → `en`); a gateway that calls it only `piper/lessac` leaves it to the skill's list. One
 * that nothing is known of (Silero's, the voice lab's) speaks Russian, as the gateway itself takes it. A cloud voice
 * (ElevenLabs' multilingual model), a recording or silence: null, any.
 */
export function voiceLanguage(voice) {
    if (!voice?.id || (voice.kind ?? 'computer') !== 'computer') return null;
    const [model, name = ''] = String(voice.id).split('/');
    const named = model === 'piper' ? /^([a-z]{2,3})_[A-Z]{2,3}-/.exec(name) : null;
    return named?.[1] ?? voice.lang ?? tongueOf(voice.id) ?? 'ru';
}

/** The voice as this computer has it. Its file may go by another name (`irina`, `ru_RU-irina-medium`): the voice is one. */
function onComputer(voice, computer) {
    const model = (one) => String(one.id).split('/')[0];
    const same = (one) => model(one) === model(voice) && voiceLanguage(one) === voiceLanguage(voice) && shortName(one.id) === shortName(voice.id);
    return computer.find((one) => one.id === voice.id) ?? computer.find(same) ?? null;
}

/** Whether a voice can read a text in `lang`: one of another language would read it with that tongue's sounds. */
export function speaks(voice, lang) {
    const own = voiceLanguage(voice);
    return own === null || own === lang;
}

/** A voice as a cast keeps it: `tune` makes another person of it (timbre.mjs), `by` says the person chose it. */
export function castVoice(voice) {
    if (!voice?.id) return null;
    const { id, kind, title, license, publish, cloud, paid, by, lang } = voice;
    const tune = tuneOf(voice.tune);
    const own = (kind ?? 'computer') === 'computer';
    return { id, kind: kind ?? 'computer', title: title ?? id, license: license ?? null, publish: !!publish, cloud: !!cloud, paid: !!paid, ...(own && lang && { lang }), ...(tune && { tune }), ...(by === 'person' && { by }) };
}

/** Which voice it is to the ear: two people by one voice are two voices. */
export function voiceKey(voice) {
    const tune = tuneOf(voice?.tune);
    return tune ? `${voice.id}@${tune.pitch}/${tune.size}` : (voice?.id ?? '');
}
export const sameVoice = (one, other) => voiceKey(one) === voiceKey(other);

/** Whether two keys sound the same: a voice whose file was called otherwise is the same voice (`onComputer`). */
const plain = (key) => String(key ?? '').replace(/[a-z]{2,3}_[A-Z]{2,3}-([^@\s]+?)-(?:x_low|low|medium|high)/g, '$1');
export const sameKey = (one, other) => plain(one) === plain(other);

/** Пара рассказчику, когда второго голоса в составе нет: «Дмитрий» к «Денису» (решение 18), иначе тот же голос. */
export function pairOf(voice) {
    if (voice?.kind !== 'computer') return voice;
    return voice.id === 'piper/denis' ? { ...voice, id: 'piper/dmitri', title: 'Дмитрий' } : voice;
}

/**
 * Состав для озвучки серии: рассказчик — из состава сериала или голос «Ленты» (`voice`); второй — из состава, иначе
 * пара рассказчика; персонажи — как есть.
 */
export function castOf(series, voice) {
    const own = series?.cast ?? {};
    const narrator = castVoice(own.narrator) ?? castVoice(voice);
    return { narrator, second: castVoice(own.second) ?? pairOf(narrator), characters: { ...(own.characters ?? {}) } };
}

/**
 * The cast as this home can voice it now, by the voices the gateway has (`list`; null: it did not say). Who is not on
 * the computer any more or does not speak the story's language gives way: the narrator to a computer voice that does
 * (free; a paid voice of a cloud is never taken on its own), the second voice and the characters to the narrator.
 * Nobody to read it: no cast, and `lacks` says whether there is no computer voice at all or none of this language.
 */
export function castAtHome(cast, lang, list) {
    const computer = (list ?? []).filter((voice) => (voice.kind ?? 'computer') === 'computer');
    const here = (voice) => {
        if (!voice?.id || !speaks(voice, lang)) return null;
        const own = list && (voice.kind ?? 'computer') === 'computer' ? onComputer(voice, computer) : voice;
        return own && castVoice(own.id === voice.id ? voice : { ...own, tune: voice.tune, by: voice.by });
    };
    let narrator = here(cast.narrator);
    if (!narrator) {
        const able = computer.filter((voice) => speaks(voice, lang));
        narrator = castVoice(able.find((voice) => voice.publish) ?? able[0]);
        if (!narrator) return { lacks: computer.length ? 'language' : 'voice' };
    }
    const characters = Object.fromEntries(Object.entries(cast.characters ?? {}).map(([name, voice]) => [name, here(voice)]).filter(([, voice]) => voice));
    return { cast: { narrator, second: here(cast.second) ?? narrator, characters } };
}

/**
 * Whether a voice may read somebody of a story on its own: as the person said of it (`readers`, by its id), else any voice of
 * the computer, and one of a cloud, which costs, only beside a narrator from the same cloud.
 */
export function mayRead(voice, narrator, readers = {}) {
    return readers?.[voice.id] ?? ((voice.kind ?? 'computer') === 'computer' || voice.kind === narrator?.kind);
}

/** Состав из одного голоса: своя запись, переозвучка одним голосом, немой черновик. */
export function oneVoice(voice) {
    return { narrator: voice, second: pairOf(voice), characters: {} };
}

/** Whose voice reads somebody's words: the character's, the second one (a radio, a phone, a threat), or the narrator's. */
export function voiceForLine(cast, line, treated) {
    const character = line?.speaker ? cast.characters?.[line.speaker] : null;
    if (character) return castVoice(character);
    return (treated ? cast.second : null) ?? cast.narrator;
}

/** The part of a cast that is heard in an episode: `lines` of its file, `treated` are the lines over a radio and the like. */
export function castHeard(cast, lines, treated = []) {
    const speakers = new Set(lines.map((line) => line.speaker).filter(Boolean));
    const nameless = lines.some((line) => !line.speaker && treated.includes(line.id));
    return { narrator: cast.narrator, second: nameless ? cast.second : null, characters: Object.fromEntries(Object.entries(cast.characters ?? {}).filter(([name]) => speakers.has(name))) };
}

/** Every voice of a cast once, for the licence of an episode and the line about voices in a post: a tuned one is the same. */
export function castVoices(cast) {
    const all = [cast.narrator, cast.second, ...Object.values(cast.characters ?? {})].map(castVoice).filter(Boolean);
    return [...new Map(all.map(({ tune: _tune, by: _by, ...voice }) => [voice.id, voice])).values()];
}

/** Платит ли кто-то из состава (облачный голос по тарифу): тогда — потолок знаков на серию. */
export function castPaid(cast) {
    return castVoices(cast).some((voice) => voice.paid || voice.kind === 'elevenlabs');
}

/** The gateway's voices for the model, a line each: id, name, language, whether from a cloud, whether it may be published. */
export function voicesText(list) {
    return list
        .slice(0, 40)
        .map((voice) => {
            const notes = [voice.lang ?? voiceLanguage(voice), voice.kind !== 'computer' ? `${voice.kind}, from a cloud, paid` : 'on the computer', voice.publish ? 'may be published' : 'for the person only'].filter(Boolean);
            return `- ${voice.id}: ${voice.title ?? voice.id} (${notes.join(', ')})`;
        })
        .join('\n');
}

/** The cast in words for the model: who is voiced by whom in this series, asked when the person speaks about voices. */
export function castText(cast) {
    const parts = [];
    if (cast.narrator) parts.push(`the narrator: ${cast.narrator.title} (${cast.narrator.id})`);
    if (cast.second) parts.push(`the second voice (a radio, a phone, a threat): ${cast.second.title} (${cast.second.id})`);
    for (const [name, voice] of Object.entries(cast.characters ?? {})) parts.push(`“${name}”: ${voice.title} (${voice.id})`);
    return parts.join('; ');
}

/**
 * The cast from the model's answer: only voices of the gateway's list, short names, no more than four. Whom the model did
 * not name stays as before. The model is asked only when the person spoke about voices, so it is the person's choice.
 */
export function castFromAnswer(answer, list) {
    if (!answer || typeof answer !== 'object') return null;
    const byId = new Map(list.map((voice) => [voice.id, voice]));
    const pick = (id) => (typeof id === 'string' && byId.has(id.trim()) ? castVoice({ ...byId.get(id.trim()), by: 'person' }) : null);
    const out = {};
    const narrator = pick(answer.narrator);
    if (narrator) out.narrator = narrator;
    const second = pick(answer.second);
    if (second) out.second = second;
    const characters = {};
    for (const [rawName, id] of Object.entries(answer.characters && typeof answer.characters === 'object' ? answer.characters : {})) {
        const name = String(rawName).trim().slice(0, 40);
        const voice = pick(id);
        if (name && voice && Object.keys(characters).length < NAMED_MOST) characters[name] = voice;
    }
    if (Object.keys(characters).length) out.characters = characters;
    return Object.keys(out).length ? out : null;
}

/** Состав сериала после ответа модели или слова человека: новое поверх прежнего. */
export function mergeCast(before, change) {
    const merged = { ...(before ?? {}) };
    if (change?.narrator) merged.narrator = castVoice(change.narrator);
    if (change?.second !== undefined) merged.second = change.second ? castVoice(change.second) : null;
    if (change?.characters) {
        const characters = { ...(merged.characters ?? {}) };
        for (const [name, voice] of Object.entries(change.characters)) {
            if (voice) characters[name] = castVoice(voice);
            else delete characters[name];
        }
        // Too many: those who were found on their own go first, the oldest of them.
        const all = Object.entries(characters);
        const extra = Math.max(0, all.length - CHARACTERS_MOST);
        const gone = new Set(all.filter(([, voice]) => voice.by !== 'person').slice(0, extra).map(([name]) => name));
        merged.characters = Object.fromEntries(all.filter(([name]) => !gone.has(name)).slice(0, CHARACTERS_MOST));
    }
    return merged;
}
