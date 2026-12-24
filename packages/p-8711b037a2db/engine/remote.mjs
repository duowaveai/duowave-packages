// The page on a screen and what is said aloud. The page tells what it shows, so «первый» and «нравится» are about the film
// before the person and not about the last one that was shot. Whatever is said to the film itself («пауза», «дальше», «ещё
// раз») goes to that page as a word: the gateway brings it to the app's open windows at once (`tell`, panel/page.js).

/** The page tells of itself at every change and every 20 s while somebody is before it; silent for so long, it is gone. */
const HERE_MS = 45_000;

/** What a film on the screen can be told. */
export const ORDERS = ['play', 'pause', 'next', 'back', 'again', 'mute', 'sound'];
/** What the page is told when the words changed something it shows: it reads the state anew without waiting. */
const LOOK = 'look';

export class Remote {
    /** `now` is a clock. */
    constructor({ now = Date.now } = {}) {
        this.now = now;
        this.pages = new Map();
    }

    /**
     * A page tells what it shows: `film`, its id (null: the place where the next one is waited for), the `series` whose
     * reel it is (null: «Для вас»), whether it stands at the `first` or the `last` film, whether the film `plays` or has
     * `ended`. `gone`: closed, or nobody is before it.
     */
    here({ page, gone = false, film = null, series = null, first = false, last = false, plays = false, ended = false } = {}) {
        const id = String(page ?? '');
        if (!/^[a-z0-9]{1,24}$/.test(id)) return;
        const name = (one) => (one ? String(one).slice(0, 80) : null);
        if (gone) this.pages.delete(id);
        else this.pages.set(id, { page: id, film: name(film), series: name(series), first: !!first, last: !!last, plays: !!plays, ended: !!ended, at: this.now() });
        for (const [key, one] of this.pages) if (this.now() - one.at > HERE_MS) this.pages.delete(key);
    }

    /** The page a person has before them: the one that plays, else the one that told of itself last. None: null. */
    get page() {
        const there = [...this.pages.values()].filter((one) => this.now() - one.at <= HERE_MS).sort((a, b) => b.at - a.at);
        return there.find((one) => one.plays) ?? there[0] ?? null;
    }

    /** The word that tells that page `what` to do; null: there is no page. */
    word(what) {
        const { page } = this;
        if (!page || (what !== LOOK && !ORDERS.includes(what))) return null;
        // The next words may come before the page has told of itself again.
        if (what === 'play' || what === 'pause' || what === 'again') Object.assign(page, { plays: what !== 'pause', ended: false });
        return `${what}:${page.page}`;
    }
}

/** The stems in Russian and English; the other languages have theirs in lang/<code>/commands.json under the same names. */
const STEMS = {
    pause: ['пауз', 'приостанов', 'замри', 'подожди', 'pause', 'hold on', 'wait'],
    stop: ['стоп', 'хватит', 'останов', 'stop', 'enough', 'halt'],
    cancel: ['отмен', 'прекрат', 'cancel'],
    again: ['еще раз', 'сначала', 'с начала', 'заново', 'повтор', 'again', 'replay', 'repeat', 'once more', 'one more time', 'from the start', 'from the beginning'],
    back: ['назад', 'предыдущ', 'прошл', 'вернись', 'previous', 'back'],
    skip: ['дальш', 'далее', 'следующ', 'вперед', 'листай', 'пропуст', 'еще', 'next', 'skip', 'forward', 'more'],
    play: ['продолж', 'играй', 'воспроизв', 'включ', 'запусти', 'play', 'resume', 'continue', 'go on'],
    sound: ['звук', 'sound'],
    mute: ['mute', 'no sound'],
    unmute: ['unmute'],
    open: ['откро', 'открыть', 'покаж', 'показать', 'open', 'show'],
    off: ['выключ', 'отключ', 'убер', 'убрать', 'без', 'off', 'without'],
    /** Words that say nothing more about it: whole words and not stems. */
    film: ['серия', 'серию', 'серии', 'ролик', 'ролика', 'видео', 'фильм', 'кино', 'лента', 'ленту', 'ленте', 'поставь', 'сделай', 'на', 'с', 'со', 'в', 'к', 'мне', 'это', 'его', 'ее', 'пожалуйста', 'давай', 'ну', 'и', 'а', 'episode', 'film', 'video', 'feed', 'the', 'a', 'it', 'this', 'that', 'one', 'me', 'to', 'on', 'in', 'turn', 'put', 'go', 'please', 'let', 's'],
};
const DOINGS = Object.keys(STEMS).filter((key) => key !== 'film');

/** Which of the words are said by the stems: a stem is a word's beginning, a phrase stands word by word. */
export function heard(words, stems) {
    const at = new Set();
    for (const stem of stems) {
        const parts = stem.split(' ');
        for (let i = 0; i + parts.length <= words.length; i += 1) {
            if (parts.every((part, k) => (k === parts.length - 1 ? words[i + k].startsWith(part) : words[i + k] === part))) parts.forEach((part, k) => at.add(i + k));
        }
    }
    return at;
}

/**
 * What the words tell the film on the screen: one of ORDERS; `stop`, which is the film's only while it plays; `on`,
 * «weiter», which is «дальше» and «продолжай» at once. Null: they say something more or something else, «дальше, но
 * мрачнее», «стоп, съёмка», «вернись к Маяку». `said` is a line of plain words, `own(key)` gives the language's stems. The
 * verb may stand anywhere: many languages end with it.
 */
export function orderOf(said, own = () => []) {
    const words = said.split(' ').filter(Boolean);
    const by = Object.fromEntries(DOINGS.map((key) => [key, heard(words, [...STEMS[key], ...own(key)])]));
    const nothing = new Set([...STEMS.film, ...own('film'), ...own('filler')]);
    if (words.some((word, i) => !nothing.has(word) && !DOINGS.some((key) => by[key].has(i)))) return null;
    const is = (key) => by[key].size > 0;
    if (is('cancel')) return null;
    if (is('unmute')) return 'sound';
    if (is('mute')) return 'mute';
    if (is('sound')) return is('off') ? 'mute' : 'sound';
    if (is('off')) return null;
    for (const key of ['pause', 'stop', 'again', 'back']) if (is(key)) return key;
    if (is('skip')) return [...by.skip].every((i) => by.play.has(i)) ? 'on' : 'next';
    return is('play') ? 'play' : null;
}

/**
 * Whether the words ask to open or to show something: `name`, what they name besides, nothing for the page itself; `verb`,
 * whether it was asked with one, as «открой мои серии» and not «мои серии».
 */
export function openOf(said, own = () => []) {
    const words = said.split(' ').filter(Boolean);
    const verb = heard(words, [...STEMS.open, ...own('open')]);
    const nothing = new Set([...STEMS.film, ...own('film'), ...own('filler')]);
    return { verb: verb.size > 0, name: words.filter((word, i) => !verb.has(i) && !nothing.has(word)).join(' ') };
}
