// What is asked about voices in words: «сделай сторожу голос постарше», «у рассказчика слишком весёлый голос», «пусть Марту
// читает Денис», «верни как было». Only the words are read here, in the home's language; server.mjs does what they ask.
//
// The words are stems, a word's beginning, or phrases with a space. Russian and English are here, the other languages in
// lang/<code>/commands.json under `voices`.

import { ASKS, OPPOSITE } from './roles.mjs';
import { latin } from './state.mjs';
import { flat } from './world.mjs';

const RU = {
    voice: ['голос', 'озвуч'],
    narrator: ['рассказчик', 'диктор', 'автор'],
    second: ['втор', 'раци', 'телефон', 'угроз'],
    who: ['кто'],
    reads: ['чита', 'прочит', 'озвуч', 'говор', 'звуч'],
    other: ['друг', 'смени', 'сменить', 'поменя', 'замени', 'иной', 'иным'],
    undo: ['верни', 'вернуть', 'обратно', 'как было', 'как раньше', 'прежн'],
    too: ['слишком', 'чересчур', 'излишне'],
    roles: ['по ролям', 'по сюжету', 'разные голоса', 'разными голосами', 'каждому свой', 'у каждого свой'],
    single: ['один голос', 'одним голосом', 'без ролей'],
    older: ['старш', 'постарш', 'стар', 'взросл', 'повзросл', 'пожил'],
    younger: ['молож', 'помолож', 'молод', 'юн'],
    man: ['мужск', 'мужч', 'мужик'],
    woman: ['женск', 'женщ'],
    child: ['детск', 'ребен', 'мальчи', 'девоч'],
    merrier: ['весел', 'повесел', 'живее', 'поживее', 'бодр', 'пободр', 'радостн', 'задорн'],
    calmer: ['спокойн', 'поспокойн', 'тише', 'потише', 'серьезн', 'посерьезн', 'строг', 'строже', 'построже', 'мягч', 'помягч'],
    rougher: ['груб', 'погруб', 'хрипл', 'охрип', 'суров', 'посуров', 'злее', 'позлее'],
    lower: ['ниже', 'пониже', 'низк', 'бас', 'глубже', 'поглубже'],
    higher: ['выше', 'повыше', 'высок', 'тоньше', 'потоньше', 'звонк', 'звонче'],
    filler: ['сделай', 'сделать', 'пусть', 'дай', 'поставь', 'хочу', 'можно', 'чтобы', 'будет', 'был', 'была', 'было', 'у', 'для', 'на', 'с', 'и', 'а', 'чуть', 'немного', 'побольше', 'более', 'еще', 'этот', 'эту', 'этой', 'ему', 'ей', 'его', 'ее', 'мне', 'лента', 'пожалуйста', 'сериал', 'серии', 'серию', 'серия', 'герою', 'героя', 'в', 'во', 'все', 'всех', 'это', 'теперь', 'совсем', 'тот', 'той', 'лента', 'ленте'],
};
const EN = {
    voice: ['voice'],
    narrator: ['narrator', 'storyteller', 'author'],
    second: ['second', 'radio', 'phone', 'threat'],
    who: ['who '],
    reads: ['read', 'voice', 'speak', 'sound', 'say', 'play'],
    other: ['another', 'different', 'other ', 'change', 'swap', 'replace'],
    undo: ['back', 'undo', 'revert', 'restore', 'as it was', 'as before', 'previous'],
    too: ['too ', 'overly'],
    roles: ['by role', 'by the roles', 'different voices', 'voice of their own', 'voices of their own'],
    single: ['one voice', 'single voice', 'a single voice'],
    older: ['older', 'old ', 'elder', 'mature'],
    younger: ['young'],
    man: ['man ', 'men ', 'male', 'masculine'],
    woman: ['woman', 'women', 'female', 'feminine', 'lady'],
    child: ['child', 'kid', 'boy', 'girl'],
    merrier: ['merr', 'cheer', 'happ', 'livel', 'upbeat', 'bright', 'funn'],
    calmer: ['calm', 'quiet', 'serious', 'soft', 'gentl', 'strict', 'stern'],
    rougher: ['rough', 'harsh', 'gruff', 'hoarse', 'grim', 'angr'],
    lower: ['lower', 'low ', 'deep', 'bass'],
    higher: ['higher', 'high ', 'thinner', 'squeak'],
    filler: ['make', 'let', 'give', 'set', 'put', 'the', 'a', 'an', 'of', 'for', 'to', 'by', 'with', 'be', 'is', 's', 'his', 'her', 'its', 'their', 'it', 'him', 'them', 'more', 'bit', 'little', 'much', 'please', 'i', 'want', 'should', 'have', 'has', 'and', 'in', 'this', 'that', 'episode', 'series', 'feed', 'sound', 'now', 'as', 'was', 'at', 'all', 'everything', 'will', 'who', 'whose'],
};

/** The words of a language, one list for each thing that can be asked: the first two are here, the others in its folder. */
export function voiceWords(lang, vocab = {}, plain = flat) {
    if (lang === 'ru') return RU;
    if (lang === 'en') return EN;
    const own = vocab.voices ?? {};
    const all = { ...own, voice: vocab.voice, narrator: vocab.narrator, second: vocab.second };
    // A stem that ends with a space is a whole word: the space is kept.
    return Object.fromEntries(Object.keys(RU).map((key) => [key, (all[key] ?? []).map((one) => plain(one) + (/ $/.test(one) ? ' ' : '')).filter((one) => one.trim())]));
}

/** Where in the words a stem stands: `[from, to)`; a stem with a space is words in a row, one that ends with it a whole word. */
function placeOf(words, stem) {
    const parts = stem.trim().split(' ');
    const whole = stem.endsWith(' ');
    for (let i = 0; i + parts.length <= words.length; i++) {
        if (parts.every((part, k) => (k < parts.length - 1 || whole ? words[i + k] === part : words[i + k].startsWith(part)))) return [i, i + parts.length];
    }
    return null;
}

/** The longest of the stems that stands in the words: `{ stem, at }`. */
function longest(words, stems) {
    let best = null;
    for (const stem of stems) {
        const at = placeOf(words, stem);
        if (at && (!best || stem.length > best.stem.length)) best = { stem, at };
    }
    return best;
}

/**
 * How far a word is from a name it is a form of: «Марту» from «Марта», «Kapitäns» from «Kapitän»; null: it is another word.
 * A name keeps its letters, only a vowel at its end changes: «день» is not «Денис».
 */
function farFrom(name, word) {
    let same = 0;
    while (same < name.length && name[same] === word[same]) same++;
    const [lost, added] = [name.length - same, word.length - same];
    if (!lost && !added) return 0;
    const may = !/[aeiouyàâäáãåéèêëíîïóôöõúûüаеєиіїоуыэюяьй\p{M}]$/u.test(name) ? 0 : name.length < 6 ? 1 : 2;
    return same >= 3 && lost <= may && added <= 2 ? lost + added : null;
}

/** One of the names among the words, in any of its forms, the nearest one: `{ index, at }`. `forms`: how each is called. */
function named(words, forms, fits = () => true) {
    const read = [words, words.map(latin)];
    let best = null;
    forms.forEach((names, index) => {
        for (const name of names) {
            const own = flat(name).split(' ').filter(Boolean);
            if (!own.length) continue;
            for (const list of read) {
                for (let i = 0; i + own.length <= list.length; i++) {
                    const far = own.map((word, k) => farFrom(word, list[i + k]));
                    if (far.includes(null) || !fits(name, i)) continue;
                    const all = far.reduce((sum, one) => sum + one, 0);
                    // Of names that begin alike the longer one is meant: «Дядя Коля» and not «Дядя».
                    if (!best || own.length > best.at[1] - best.at[0] || (own.length === best.at[1] - best.at[0] && all < best.far)) best = { index, at: [i, i + own.length], far: all };
                }
            }
        }
    });
    return best;
}

/** What a sign between two parts of a phrase becomes: nothing on one side of it belongs to the other. */
const BREAK = '|';
const PARTS = /[,.;:!?…—–\n؟،۔।]+/u;
/** What was said, in words: no signs, no capital letters, the parts of the phrase kept apart. */
export const wordsOf = (text) =>
    String(text ?? '')
        .split(PARTS)
        .map(flat)
        .filter(Boolean)
        .join(` ${BREAK} `)
        .split(' ')
        .filter(Boolean);

/** Whether the words may be about voices at all: then it is worth asking who can read here. */
export function touchesVoices(text, W) {
    const words = wordsOf(text);
    return ['voice', 'reads', 'undo'].some((key) => longest(words, W[key]));
}

/** «Кто-то прочитает письмо» asks nothing. */
const SOMEBODY = /^(то|нибудь|либо|небудь|сь|ось|ever|đó|pun|भी)$/;

/**
 * What a text asks about voices, or null when it is not about them. `people` are the names of those who speak in the
 * series, `voices` the names of each voice there is (`[['Ирина', 'irina'], …]`). The answer has what was understood:
 *
 *   do     who (who reads what), undo, roles, single, set (this voice), other (another one), change (`ask`)
 *   role   narrator, second, character:<name>; null: a name was said that nobody here has
 *   ask    older, younger, lower… (roles.mjs)
 *   voice  the place of a voice in the list, null when none was named
 */
export function askedOf(text, { words: W, people = [], voices = [] }) {
    const words = wordsOf(text);
    const count = words.filter((word) => word !== BREAK).length;
    const has = (key) => longest(words, W[key]);
    const about = !!has('voice');
    const reads = has('reads');
    // «Верни как было» without a word about voices is for the one who knows whether voices were changed.
    if (has('undo') && (about || count <= 4)) return { do: 'undo', sure: about };
    const who = has('who');
    if (who && (reads || about) && count <= 8 && !SOMEBODY.test(words[who.at[1]] ?? '')) return { do: 'who' };
    if (!about && !reads) return null;
    if (has('single')) return { do: 'single' };
    if (has('roles')) return { do: 'roles' };

    const used = new Set();
    const take = (found) => found && Array.from({ length: found.at[1] - found.at[0] }, (_, i) => used.add(found.at[0] + i));
    const left = () => words.map((word, i) => (used.has(i) ? '\u0000' : word));
    // A person first: «Девочка» is somebody here and not «a child's voice».
    // Of several the one named first is meant.
    let first = null;
    for (let one = named(left(), people.map((name) => [name])); one; one = named(left(), people.map((name) => [name]))) {
        take(one);
        if (!first || one.at[0] < first.at[0]) first = one;
    }
    let role = first ? `character:${people[first.index]}` : null;
    if (!role) {
        for (const key of ['narrator', 'second']) {
            const found = role ? null : longest(left(), W[key]);
            if (found) role = key;
            take(found);
        }
    }
    // A name that is a word too («Will») is a voice's only right after «voice».
    const voice = named(left(), voices, (name, at) => !W.filler.includes(flat(name)) || (at > 0 && !!longest([words[at - 1]], W.voice)));
    take(voice);
    const asks = ASKS.map((ask) => ({ ask, found: longest(left(), W[ask]) })).filter((one) => one.found).sort((a, b) => b.found.stem.length - a.found.stem.length);
    const other = longest(left(), W.other);
    // «Слишком» is about the word beside it: «пониже, слишком страшно» asks for a lower voice.
    const beside = (one, two) => !words.slice(Math.min(one.at[0], two.at[0]), Math.max(one.at[0], two.at[0])).includes(BREAK);
    const too = longest(left(), W.too);
    // «Пусть Марта говорит правду» is a wish and not about her voice.
    if (!about && (!role || (!voice && !asks.length))) return null;
    if (!voice && asks.length) {
        const ask = too && beside(too, asks[0].found) ? OPPOSITE[asks[0].ask] : asks[0].ask;
        return { do: 'change', ask, role: role ?? (stranger() ? null : 'narrator') };
    }
    if (voice) return { do: 'set', role: role ?? (stranger() ? null : 'narrator'), voice: voice.index };
    if (other) return { do: 'other', role: role ?? (stranger() ? null : 'narrator') };
    // A voice was spoken of, and what is asked is not clear: in a long phrase it is a wish for the story.
    return count <= 4 ? { do: 'set', role: role ?? 'narrator', voice: null } : null;

    /** Somebody is named beside the voice, and nobody here has that name: «сделай голос Боцмана пониже». */
    function stranger() {
        const common = new Set(W.filler);
        const known = ['other', 'too', ...ASKS];
        const line = left().filter((word) => word !== '\u0000' && !common.has(word) && !known.some((key) => longest([word], W[key])));
        const speaks = (word) => !!word && ['voice', 'reads'].some((key) => longest([word], W[key]));
        return line.some((word, i) => word.length > 3 && !speaks(word) && (speaks(line[i - 1]) || speaks(line[i + 1])));
    }
}
