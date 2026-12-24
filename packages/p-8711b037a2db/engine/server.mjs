// «Лента» — программа приложения на Node (runtime: node, docs/plans/feed.md). Шлюз запускает её своим Node и зовёт её
// функции как POST /call/<функция> с токеном: окно (contributes.panel.calls), карточку стола, фразы колонки и
// инструменты «Мозга». Долгое — снять серию, переозвучить, приготовить копию для отправки — идёт задачей шлюза:
// функция отвечает сразу id задачи, ход окно видит само.

import { copyFileSync, existsSync, readFileSync } from 'node:fs';
import http from 'node:http';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { revoice, shoot } from './build.mjs';
import { APP, brainState, host, letter, log, notify, say, settings } from './host.mjs';
import { postText, shareCard, shareCopy } from './share.mjs';
import { REASONS, REASON_WORDS, apply, bytesOfVideos, currentSeries, episodesOf, findEpisode, folder, forget, load, update, view, wipe, wishes } from './state.mjs';
import { instructions, tryEpisode } from './director.mjs';
import { castAtHome, castOf, castVoice, mayRead, voiceLanguage } from './cast.mjs';
import { L, LANGUAGES, LANGUAGE_NAMES, atHome, inTongue, known, langFile, locale, quote, refreshLocale } from './i18n.mjs';
import { gatewayVoices, sampleOf, voiceProviders } from './voice.mjs';
import { lookFor, lookForOwn, looksHere, marksOf, offer, seeded, storiesFor, toInvent } from './offer.mjs';
import { leanings } from './pick.mjs';
import { SEASON, another, beginSeries, cardOf, drop, lacks, moreTrials, recover, rowsOf, sift, sign, tap, unseen, want, wentOn } from './queue.mjs';
import { ORDERS, Remote, heard, openOf, orderOf } from './remote.mjs';
import { depthReady } from './render.mjs';
import { genreTitle, isDeep, looks, storiesIn, voiceName } from './skill.mjs';
import { Studio } from './studio.mjs';
import { Texts } from './texts.mjs';
import { askVoices, changeCast, changeNarrator, sampleText, undoCast, whoReads } from './who.mjs';
import { inventStories } from './writer.mjs';

const PACKAGE = join(dirname(fileURLToPath(import.meta.url)), '..');
// Remotion ищет браузер рендера в node_modules/.remotion ближайшего package.json от рабочей папки: им будет пакет.
process.chdir(PACKAGE);

/** Пульту — что данные поменялись: карточка стола и окно перечитают сами. */
function touched(what) {
    host('PUT', '/api/v1/apps/host/kv/changed', { what, at: Date.now() }).catch(() => {});
}

/** Облики словами. */
const lookTitle = (id) => (looks()[id] ? L(looks()[id].title.ru, looks()[id].title.en) : id);

/** Причины «не нравится» — ключи данных (русские), словами — на языке того, кто спрашивает. */
const reasonTitle = (key) => (REASON_WORDS[key] ? L(key, REASON_WORDS[key]) : key);

/** The language of a new series: the chosen one once introduced, else the home's (a language the feed has, else English). */
const storyLang = (state) => (state.introduced && state.lang ? known(state.lang) : known(locale()));

/** Extra command words of the home's language (lang/<code>/commands.json); Russian and English are in the code. */
const vocab = () => (locale() === 'ru' || locale() === 'en' ? {} : langFile(known(locale()), 'commands.json'));
/** A list of extra command words by its key: stems (a word's beginning) or phrases with a space. */
const extra = (key) => (Array.isArray(vocab()[key]) ? vocab()[key].map((word) => plain(word)).filter(Boolean) : []);

// ——— What is shot and what comes next ———

/** Whether the home's model may be called: asked at most every ten seconds, the window asks often. */
let brainSeen = { state: 'silent', own: '', at: 0 };
async function brain() {
    const { model } = load();
    const own = JSON.stringify(model);
    if (own !== brainSeen.own || Date.now() - brainSeen.at > 10_000) brainSeen = { state: await brainState(model), own, at: Date.now() };
    return brainSeen.state;
}

/** Stories for the table by the rules of offer.mjs; true: it has as many as it should. */
function lay({ turn, ours }) {
    const [lang, deep] = [storyLang(load()), depthReady()];
    return update((state) => {
        seeded(state);
        sift(state, lang, looksHere(state, deep));
        const { cards, passed } = state.trials;
        const count = lacks(state, { turn });
        if (count) cards.push(...offer(state, lang, count, { deep, ours, cards, passed }).map(cardOf));
        return !lacks(state, { turn });
    });
}

/**
 * Puts stories on the table: the first three of a set at once, each next one when its turn comes (`turn`). When ours have
 * run out, the model writes beginnings for what code puts together; without a model the stories that were put aside come
 * back. False: there is nothing to tell.
 */
let laying = null;
async function deal({ turn = false } = {}) {
    if (laying) await laying;
    const able = (await brain()) === 'ready';
    if (lay({ turn, ours: !able })) return true;
    laying = (async () => {
        const state = load();
        const lang = storyLang(state);
        if (able) {
            try {
                const fresh = await inventStories({ stories: toInvent(state, lang, undefined, { deep: depthReady() }), lang, model: state.model });
                update((now) => void (now.invented = { ...now.invented, [lang]: [...(now.invented?.[lang] ?? []), ...fresh].slice(-60) }));
                if (lay({ turn, ours: false })) return;
            } catch (error) {
                log('warn', `новые истории: ${error.message}`);
            }
        }
        if (state.trials.passed.length) {
            update((now) => void (now.trials.passed = []));
            lay({ turn, ours: !able });
        }
    })().finally(() => (laying = null));
    await laying;
    return load().trials.cards.length > 0;
}

/** When the page was last read with somebody before it. */
let lookedAt = 0;
/** What the open page shows and the way to tell it something (remote.mjs). */
const remote = new Remote();
/** So long the page has to read again after a film came: whoever reads it is told by the page itself. */
const READ_AGAIN = 6000;

/** The count at «Лента» in the menu: films nobody has watched yet. An older gateway does not know it. */
let counted = null;
function count() {
    const now = unseen(load()).length;
    if (now === counted) return;
    counted = now;
    host('PUT', '/api/v1/apps/host/badge', { count: now }).catch(() => {});
}

/**
 * A film came by itself. Whoever is before the page sees it there; others hear «Серия готова» for what they waited for:
 * the very first film and every next episode of a series. The trials made ahead are only counted in the menu.
 */
async function filmReady(done, about) {
    const own = load().series.find((one) => one.id === about.series);
    if (own?.dropped) {
        // It was removed while its film was being finished.
        update((state) => void drop(state, own.id));
        wipe(own.id, episodesOf(load(), own.id).map((one) => one.id));
    }
    count();
    if (own?.dropped || (about.trial && load().episodes.length > 1)) return;
    const at = Date.now();
    await new Promise((resolve) => setTimeout(resolve, READ_AGAIN));
    if (lookedAt > at || (await settings()).announce === false) return;
    const words = L('Серия готова: «{title}», серия {n}.', 'Episode ready: “{title}”, episode {n}.', { title: done.title, n: done.n });
    await say(words);
    await notify([words, done.note ?? done.logline].filter(Boolean).join(' '));
}

const studio = new Studio({ shoot, deal: () => deal({ turn: true }), lang: () => storyLang(load()), changed: touched, ready: filmReady, between: () => texts.take() });
const { lanes } = studio;
/** The stories and the rules, the newest there are. New ones wait until nothing is being shot, sent or invented. */
const texts = new Texts({
    free: () => !lanes.shoot && !lanes.share && !laying,
    changed: () => {
        // A story that is no more goes off the table, a new one may take its place.
        if (load().trials.on) lay({ turn: false, ours: brainSeen.state !== 'ready' });
        touched('texts');
    },
});
/** The camera works for the home, whoever pressed: its works are named and told of in the home's language. */
const nextFilm = (options) => atHome(() => studio.turn(options));
/** Goes on in the background: who asked does not wait for it. */
const goOn = (options) => void nextFilm(options).catch((error) => log('warn', `что снимать дальше: ${error.message}`));

/** A story as the window shows it: its genre and look in words, the look's picture. */
const storyCard = ({ id, title, pitch, genre, look, script }) => ({ id, title, pitch, genre: genreTitle(genre), look, lookTitle: lookTitle(look), frame: `assets/looks/${look}.jpg`, ready: script });

/** The set of trials for the window, a row for each of the five: a film, what is being shot, a story to come, a place. */
function trialsOf(state) {
    const lang = storyLang(state);
    const rows = rowsOf(state, lang).map((row) => {
        const picture = row.look ? { look: row.look, lookTitle: lookTitle(row.look), frame: `assets/looks/${row.look}.jpg` } : {};
        if (row.state !== 'begun') return { ...row, ...picture };
        const own = state.series.find((one) => one.id === row.series);
        const first = episodesOf(state, row.series).find((one) => one.n === 1);
        return { ...row, ...picture, state: first ? 'film' : 'shooting', title: own.title, pitch: own.pitch, genre: genreTitle(own.marks?.genre) || own.direction, episode: first?.id ?? null, chosen: first?.chosen ?? null };
    });
    return { on: state.trials.on, set: state.trials.set, rows, over: rows.every((row) => row.state === 'film') };
}

/** «Что лента о вас знает»: what the doings lean to, the wishes and the words said of episodes. `key` forgets one of them. */
function knows(state) {
    const titled = ({ mark, value, much }) => ({ key: `${mark}:${value}`, title: mark === 'look' ? lookTitle(value) : genreTitle(value), look: mark === 'look', much: Math.round(much * 100) / 100 });
    const leans = leanings(state, ['genre', 'look']).map(titled);
    return {
        drawn: leans.filter((one) => one.much > 0),
        away: leans.filter((one) => one.much < 0),
        wishes: wishes(state).map((text) => ({ key: `wish:${text}`, text })),
        said: state.episodes.filter((one) => one.said && one.rating).map((one) => ({ key: `said:${one.id}`, title: one.title, text: one.said, rating: one.rating })),
    };
}

/** Обложка последней серии наверху своей папки: её показывает карточка стола (деталь picture). */
function cover(state) {
    const last = [...state.episodes].reverse().find((episode) => episode.poster && existsSync(join(folder(), episode.poster)));
    if (!last) return null;
    try {
        copyFileSync(join(folder(), last.poster), join(folder(), 'cover.jpg'));
        return { last, name: 'cover.jpg' };
    } catch {
        return null;
    }
}


/** «Мир сериала» для окна: строки «Закон: …», «Ресурс: …» из series/<id>/world.md (до пяти), без строк серий. */
function worldOf(id) {
    const file = join(folder(), 'series', id, 'world.md');
    if (!existsSync(file)) return [];
    return readFileSync(file, 'utf8')
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => /^[^-–—#*][^:]{1,28}:\s*\S/.test(line))
        .slice(0, 5)
        .map((line) => {
            const at = line.indexOf(':');
            return { key: line.slice(0, at).trim(), value: line.slice(at + 1).trim() };
        });
}

/** Своя модель «Ленты»: null — «Умная» «Мозга», 'fast' — «Быстрая», {provider, model} — одна из моделей пульта. */
function modelPick(value) {
    if (value === 'fast') return 'fast';
    if (value && typeof value === 'object' && value.provider && value.model) return { provider: String(value.provider), model: String(value.model) };
    return null;
}

/** Название своей истории — из её первых слов: «история про кота, который ищет дом» → «Про кота, который ищет дом». */
function titleOf(pitch) {
    const words = String(pitch ?? '')
        .replace(/^\s*(история|сериал)\s+/i, '')
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 6);
    const text = words.join(' ').replace(/[.,;:!?]+$/, '');
    if (!text) return L('Своя история', 'Your own story');
    return (text[0].toUpperCase() + text.slice(1)).slice(0, 40);
}

// ——— Команды словами: голосом колонки («Лента, дальше») и полем виджета — один разбор ———

export const help = () =>
    L(
        'Скажите «Лента» и что сделать. Ролику на экране: «пауза», «дальше», «назад», «ещё раз», «без звука», «первый» или «второй», «нравится» или «скучно». Съёмке: «сними следующую», «новая история про …», «стоп». Голосам: «кто читает», «другой голос Волку», «голос пониже». Ещё «открой», «мои серии», «настройки», «что нового», «в телеграм» и «ссылка». Другие слова станут пожеланием к следующей серии.',
        'Say “Feed” and what to do. To the video on the screen: “pause”, “next”, “back”, “again”, “sound off”, “first” or “second”, “like it” or “boring”. To the camera: “shoot the next one”, “new story about …”, “stop”. To the voices: “who reads”, “another voice for the Wolf”, “a lower voice”. And also “open”, “my series”, “settings”, “what’s new”, “to telegram” and “link”. Other words are a wish for the next episode.',
    );

/** Строка команды: строчными, ё как е, без знаков — как фразы колонки. */
export function plain(text) {
    return String(text ?? '')
        .normalize('NFC')
        .toLowerCase()
        .replace(/ё/g, 'е')
        .replace(/[^\p{L}\p{M}\p{N}\s-]+/gu, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

const NUMBERS = { один: 1, одну: 1, два: 2, две: 2, три: 3, четыре: 4, пять: 5, шесть: 6, семь: 7, восемь: 8, девять: 9, десять: 10, пятнадцать: 15, двадцать: 20, тридцать: 30, сорок: 40, пятьдесят: 50, сто: 100, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, fifteen: 15, twenty: 20, thirty: 30, forty: 40, fifty: 50, hundred: 100 };
const FILLER = new Set(['серию', 'серия', 'серии', 'следующую', 'новую', 'еще', 'пожалуйста', 'давай', 'но', 'и', 'а', 'только', 'ну', 'лента', 'ленту', 'в', 'ленте', 'модель', 'модели', 'мозг', 'мозга', 'поставь', 'выбери', 'сделай', 'episode', 'episodes', 'the', 'a', 'an', 'please', 'feed', 'model', 'brain', 'set', 'pick', 'make', 'and', 'but', 'just', 'to', 'in', 'next']);
/** Words before the first one that says something, in the languages that have them. */
const ARTICLES = new Set(['the', 'der', 'die', 'das', 'den', 'el', 'la', 'lo', 'los', 'las', 'le', 'les', 'l', 'o', 'a', 'os', 'as', 'ang', 'yung']);
/** The reasons' keys in commands.json → the data's (Russian) keys. */
const REASON_KEYS = { boring: 'скучно', confusing: 'непонятно', scary: 'страшно', voice: 'голос', picture: 'картинка', long: 'длинно', notMine: 'не моё' };
const REASON_STEMS = [['скучн', 'скучно'], ['непонят', 'непонятно'], ['страш', 'страшно'], ['голос', 'голос'], ['картин', 'картинка'], ['длин', 'длинно'], ['долг', 'длинно'], ['мое', 'не моё'], ['boring', 'скучно'], ['dull', 'скучно'], ['confus', 'непонятно'], ['unclear', 'непонятно'], ['scar', 'страшно'], ['voice', 'голос'], ['pictur', 'картинка'], ['image', 'картинка'], ['long', 'длинно'], ['slow', 'длинно']];

function numberIn(words) {
    const own = vocab().numbers ?? {};
    for (const word of words) {
        if (/^\d+$/.test(word)) return Number(word);
        if (NUMBERS[word]) return NUMBERS[word];
        if (Number.isFinite(own[word])) return own[word];
    }
    return null;
}

/** Слова после первого, без «серию», «пожалуйста»…: пожелание, если что-то осталось. */
function restOf(words, from = 1) {
    const filler = new Set(extra('filler'));
    const rest = words.slice(from).filter((word) => !FILLER.has(word) && !filler.has(word));
    return rest.length && rest.join(' ').length > 2 ? rest.join(' ') : '';
}

/** Последняя серия того сериала, что смотрим. */
function lastOf(state) {
    const series = currentSeries(state);
    return series ? episodesOf(state, series.id).at(-1) ?? null : null;
}

/** The episode a person's words are about: the one they watched last, else the last one of the series they watch. */
const hereOf = (state) => state.episodes.find((one) => one.id === state.watching && one.series === currentSeries(state)?.id) ?? lastOf(state);

/** The fork a person means: of the film before them and of no other, else of the episode they watch, else the last one that waits. */
const forkOf = (state, episode) => {
    const open = (one) => one?.choice && !wentOn(state, one) && !state.series.find((series) => series.id === one.series)?.dropped;
    if (open(episode)) return episode;
    return shownOf(state) ? null : state.episodes.findLast((one) => open(one) && !one.chosen) ?? null;
};

/** Готова ли «Лента» снимать: модель есть и «да» на связи дано. Нет — что сказать человеку. */
async function readiness(state) {
    try {
        const answer = await letter('system/brain', 'models');
        if (!answer?.ready && !state.model) return L('Модели пока нет. Подключите её в настройках DuoWave.', 'There is no model yet. Connect one in the settings of DuoWave.');
        return null;
    } catch (error) {
        if (error.refused) return L('Нужно ваше разрешение. Откройте «Ленту» и нажмите «Разрешить».', 'Your permission is needed. Open the Feed and press “Allow”.');
        return L('Модель не ответила: {text}.', 'The model did not answer: {text}.', { text: String(error.message ?? error) });
    }
}

/**
 * An episode sounds again after somebody's voice was changed in words: at once, when nothing else is being shot, its film is
 * there and no paid voice would read it. False: the new voices come with the next episode.
 */
async function voiceAgain(episode) {
    if (lanes.shoot || !episode) return false;
    try {
        const now = await whoReads(load(), episode);
        if (!now.film || now.fits || now.paid) return false;
        return !(await calls.revoice({ id: episode.id }))?.busy;
    } catch (error) {
        log('warn', `voicing again: ${error.message}`);
        return false;
    }
}

/** The voice to begin with when it is not said: the one there was, if it is here and speaks the language, else one that does. */
async function someVoice(state) {
    const list = await gatewayVoices().catch(() => null);
    return castAtHome({ narrator: state.voice }, storyLang(state), list).cast?.narrator ?? null;
}

/**
 * The acquaintance has no questions: the home's language, a voice that speaks it, five trials. All of it can be changed
 * later, and nobody has to choose before they have seen anything.
 */
async function introduce({ trials = true } = {}) {
    if (load().introduced) return;
    const voice = await someVoice(update(seeded));
    update((state) => {
        if (state.introduced) return;
        Object.assign(state, { introduced: true, lang: storyLang(state) });
        if (voice) state.voice = voice;
        state.trials.on = trials;
    });
}

/** The film on the screen a person has before them: words without a name are about it. */
const shownOf = (state) => (remote.page?.film ? state.episodes.find((one) => one.id === remote.page.film) ?? null : null);

const closed = () => L('«Лента» сейчас не открыта на экране.', 'The Feed is not open on a screen now.');

/** What is done with the film on the screen, said in a word: it stops or sounds a moment later. */
const DONE = {
    play: () => L('Играет.', 'Playing.'),
    pause: () => L('Пауза.', 'Paused.'),
    next: () => L('Следующий.', 'Next.'),
    back: () => L('Предыдущий.', 'Back.'),
    again: () => L('Сначала.', 'From the start.'),
    mute: () => L('Без звука.', 'Sound off.'),
    sound: () => L('Со звуком.', 'Sound on.'),
};

/**
 * What is said to the film goes to the page that shows it: `tell`, which the gateway brings to the app's open windows. Null:
 * the words are not for a film but for the camera, as «дальше» after the last one and «стоп» while nothing plays.
 */
function toFilm(order) {
    const there = remote.page;
    const film = there?.film ?? null;
    // «Weiter» is both: what stands goes on, what plays gives way to the next one.
    const what = order === 'on' ? (film && !there.plays && !there.ended ? 'play' : 'next') : order === 'stop' ? 'pause' : order;
    if (order === 'stop' && !there?.plays) return null;
    if (what === 'next' && (!there || there.last)) return null;
    if (what === 'play' && !film) return null;
    if (!there) return { say: closed() };
    if (what === 'back' && there.first) return { say: L('Это первый ролик.', 'This is the first video.') };
    if (!film && ['pause', 'again'].includes(what)) return { say: L('Сейчас на экране нет ролика.', 'There is no video on the screen now.') };
    const word = what === 'play' && there.ended ? 'again' : what;
    return { say: DONE[word](), tell: remote.word(word), did: 'film' };
}

/** The places of the page by the words that name them; the other languages have theirs in commands.json. */
const PLACE = {
    settings: ['настро', 'setting'],
    mine: ['мои', 'мое', 'список', 'my', 'list'],
    series: ['сери', 'истори', 'series', 'episode', 'stor'],
};

/**
 * Where «открой …» leads: `name` is what was said besides, nothing for the page itself. `asked`: with a verb; without one
 * only «мои серии» and «настройки» are places. Null: there is no such place.
 */
function placeOf(state, name, asked = true) {
    const words = name.split(' ').filter(Boolean);
    const stems = (key) => [...PLACE[key], ...extra(key), ...(key === 'series' ? extra('storyWords') : [])];
    const all = (...keys) => heard(words, keys.flatMap(stems)).size === words.length;
    if (!name) {
        if (!asked) return null;
        // The page that is open stays where it is and only comes forward.
        const there = remote.page;
        const at = there?.series ? { tab: 'series', item: there.series } : there?.film ? { tab: 'watch', item: there.film } : {};
        return { open: { ...at, say: L('Открываю «Ленту».', 'Opening the Feed.') } };
    }
    if (all('settings')) return { open: { tab: 'settings', say: L('Открываю настройки «Ленты».', 'Opening the Feed’s settings.') } };
    if (heard(words, stems('mine')).size && all('mine', 'series')) return { open: { tab: 'mine', say: L('Открываю ваши серии.', 'Opening your series.') } };
    const found = asked && seriesNamed(state, name);
    return found ? { open: { tab: 'series', item: found.id, say: L('Открываю «{title}».', 'Opening “{title}”.', { title: found.title }) } } : null;
}

/** Said by voice and done: the open page shows it at once. */
const seen = (did) => (did && did !== 'film' ? remote.word('look') ?? undefined : undefined);

/** One of the doings of the tool `feed_do` with the rest of the words. What is not among them is said as by voice. */
async function doing(what, said) {
    const state = load();
    // «Дальше» after the last film shoots another one, but only when it was said to the feed that is before the person.
    if (ORDERS.includes(what)) return toFilm(what) ?? (what === 'play' ? calls.voiceStart() : remote.page ? calls.command({ text: 'дальше' }) : { say: closed() });
    const by = {
        open: () => placeOf(state, openOf(plain(said), extra).name) ?? { say: L('Такого сериала нет.', 'There is no such series.') },
        first: () => calls.command({ text: 'первый' }),
        second: () => calls.command({ text: 'второй' }),
        like: () => calls.command({ text: 'нравится' }),
        dislike: () => calls.command({ text: `не нравится ${said}` }),
        shoot: () => calls.command({ text: `сними ${said}` }),
        story: () => (said ? ownStory(said) : calls.command({ text: 'новая история' })),
        wish: async () => {
            if (!said) return { say: L('Чего бы вам хотелось?', 'What would you like?') };
            await calls.wish({ text: said, id: (shownOf(state) ?? hereOf(state))?.id });
            return { say: L('Учту в следующей серии.', 'I’ll take it into account in the next episode.'), did: 'wish' };
        },
        // The camera first: a model says `pause` of a film. With the camera at rest it is the film that was meant.
        stop: async () => {
            const answer = await calls.cancel();
            return answer.did ? answer : toFilm('stop') ?? answer;
        },
    };
    return (by[what] ?? (() => calls.command({ text: said })))();
}

/** What a person has before them, for the model: whether «пауза» and «первый» are about the feed at all. */
function onScreen(state) {
    const there = remote.page;
    if (!there) return null;
    const film = shownOf(state);
    const fork = film?.choice && !film.chosen ? { question: film.choice.q, first: film.choice.a.title, second: film.choice.b.title } : null;
    return { film: film && { id: film.id, title: film.title, n: film.n }, plays: there.plays, fork };
}

/** The series a person names, by its title or a part of it. */
function seriesNamed(state, name) {
    const there = state.series.filter((one) => !one.dropped);
    return (name.length > 2 && there.find((one) => plain(one.title).includes(name) || name.includes(plain(one.title)))) || null;
}

/** What the camera is busy with, in words, for whoever asks it for something else. */
const nowShooting = () => L('Сейчас снимается: {title}.', 'Being shot now: {title}.', { title: lanes.shoot?.title ?? '' });
/** What was asked for waits for its turn when the camera is busy: the answer says so. */
const later = (answer, now) => (answer.queued ? `${nowShooting()} ${L('Эта будет следующей.', 'This one is next.')}` : now);

/** A series of a person's own story, begun by voice. */
async function ownStory(own) {
    const problem = await readiness(load());
    if (problem) return { say: problem };
    const answer = await calls.intro({ own });
    const title = load().series.find((one) => one.id === answer.series)?.title ?? titleOf(own);
    return { say: later(answer, L('Новый сериал «{title}»: первая серия будет через пару минут.', 'New series “{title}”: the first episode comes in a couple of minutes.', { title })), did: 'story' };
}

export const calls = {
    /**
     * ElevenLabs для окна настроек: подключён ли он в шлюзе, его голоса и сколько знаков осталось на тарифе. Ключ
     * «Лента» не хранит и не видит: он в сейфе шлюза, вставляется в пульте («Голос» → «Облачные голоса»).
     */
    async eleven() {
        const providers = await voiceProviders({ balance: true }).catch((error) => ({ problem: error.message }));
        if (!Array.isArray(providers)) return { connected: false, problem: providers.problem };
        const card = providers.find((one) => one.id === 'elevenlabs');
        if (!card?.ready) return { connected: false, problem: L('ключ ElevenLabs теперь вставляется в пульте: «Голос» → «Облачные голоса»', 'the ElevenLabs key is now pasted in the panel: “Voice” → “Cloud voices”') };
        const voices = await gatewayVoices().catch((error) => ({ problem: error.message }));
        if (!Array.isArray(voices)) return { connected: true, problem: voices.problem };
        return { connected: true, voices: voices.filter((voice) => voice.kind === 'elevenlabs'), balance: card.balance ?? null, problem: card.problem };
    },

    /** Модели пульта на выбор «Ленте» и какая выбрана: письмо `system/brain` → `models`. */
    async models() {
        const state = load();
        try {
            const answer = await letter('system/brain', 'models');
            return { ...answer, pick: state.model };
        } catch (error) {
            return { models: [], fast: null, smart: null, ready: false, pick: state.model, problem: String(error.message ?? error) };
        }
    },

    /** Остановить то, что идёт: дорожку `lane` (shoot, share), без неё — съёмку, а нет её — отправку. */
    async cancel({ lane } = {}) {
        const title = studio.stop(lane);
        if (!title) return { say: L('Сейчас ничего не идёт.', 'Nothing is running now.') };
        return { say: L('Останавливаю: {title}.', 'Stopping: {title}.', { title }), did: 'cancel' };
    },

    /**
     * Команда словами — голосом колонки («Лента, дальше») или полем виджета: тот же разбор. Ответ — что сказать
     * человеку (`say`) и что сделано (`did`). Что не команда — пожелание к следующей серии.
     */
    async command({ text, id } = {}) {
        const said = plain(text);
        const words = said.split(' ').filter(Boolean);
        // A stem matches a word's beginning; a phrase (with a space) — the words in a row.
        const has = (...stems) => stems.some((stem) => (stem.includes(' ') ? ` ${said} `.includes(` ${stem}`) : words.some((word) => word.startsWith(stem))));
        // The first word that says something: «la première» begins with an article.
        const lead = words.slice(words.length > 1 && ARTICLES.has(words[0]) ? 1 : 0);
        const first = (...stems) => lead.length > 0 && stems.some((stem) => (stem.includes(' ') ? `${lead.join(' ')} `.startsWith(stem) || `${said} `.startsWith(stem) : lead[0].startsWith(stem)));
        const x = extra;
        /** A story by the feed's own choice. */
        const begin = async () => {
            const { card, queued } = await calls.surprise();
            if (!card) return { say: (await readiness(load())) ?? L('Новых историй пока нет.', 'There are no new stories yet.') };
            return { say: later({ queued }, L('Начинаю сериал «{title}»: первая серия будет через пару минут.', 'Starting the series “{title}”: the first episode comes in a couple of minutes.', { title: card.title })), did: 'start' };
        };
        const negated = () => ['не', 'no', 'not', 'don', 'dont'].some((word) => words.includes(word)) || x('negation').some((word) => words.includes(word) || (word.includes(' ') && has(word)));
        const off = () => has('выключ', 'отключ', 'нет', 'убер', 'без', 'забудь', 'off', 'disabl', 'without', 'forget', ...x('off')) || negated();
        const busy = () => (lanes.share ? { say: L('Подождите: {title} ещё идёт. Скажите «стоп», чтобы остановить.', 'Wait: {title} is still going. Say “stop” to stop it.', { title: String(lanes.share.title).toLowerCase() }) } : null);
        const state = load();
        const episode = (id && state.episodes.find((one) => one.id === id)) || shownOf(state) || hereOf(state);

        // To the film on the screen: «пауза», «дальше», «ещё раз», «без звука». Then the places: «открой мои серии».
        const order = orderOf(said, extra);
        const answer = order && toFilm(order);
        if (answer) return answer;
        const { verb, name: called } = openOf(said, extra);
        const place = placeOf(state, called, verb);
        if (place) return place;
        if (order === 'play' && !first('продолж', 'начн', 'continue', 'go', 'start', ...x('next'))) return calls.voiceStart();

        if (!said) {
            const now = await calls.whatsNew();
            return { say: `${now.say} ${state.introduced ? L('Скажите «дальше», «первый» или «второй».', 'Say “next”, “first” or “second”.') : ''}`.trim() };
        }
        if (first('помощ', 'команд', 'умеешь', 'справк', 'help', 'command', ...x('help')) || said === 'что можно' || said === 'что ты умеешь' || said.startsWith('what can')) return { say: help() };
        if (first('стоп', 'хватит', 'отмен', 'останов', 'прекрат', 'stop', 'cancel', 'enough', 'halt', ...x('stop'))) return calls.cancel();
        if (said.startsWith('что нов') || said.startsWith('что там') || said.startsWith('что в ленте') || first('расскаж', 'статус', 'status', 'tell') || said.startsWith('о чем') || /^what( s| is)? new|^whats new|^what s in/.test(said) || first(...x('whatsNew'))) return calls.whatsNew();

        // Своя или другая история: «новая история про кота», «про кота», «другой сериал».
        const about = ['про', 'об', 'about', ...x('about')];
        // «Sur Telegram» is where to, not what about.
        const whereTo = words.length === 2 && has('телеграм', 'telegram', ...x('telegram'));
        if (!whereTo && ((first('нов', 'друг', 'new', 'another', ...x('newWords')) && has('истор', 'сериал', 'story', 'series', ...x('storyWords'))) || about.includes(words[0]) || (first('истор', 'story', ...x('storyWords')) && words.length > 1))) {
            const at = words.findIndex((word) => ['о', ...about].includes(word));
            const own = at >= 0 ? words.slice(at).join(' ') : first('истор', 'story', ...x('storyWords')) ? words.slice(1).join(' ') : '';
            return own ? ownStory(own) : begin();
        }

        // Кто читает и каким голосом: «кто читает», «сделай сторожу голос постарше», «голос Денис», «верни как было».
        const rating = ['нрав', 'понрав', 'класс', 'супер', 'круто', 'отличн', 'лайк', 'дизлайк', 'плох', 'скучн', 'like', 'love', 'great', 'cool', 'awesome', 'bad', 'boring', 'dislik', 'hate', ...x('like'), ...x('dislike')];
        const forward = ['дальш', 'далее', 'следующ', 'сним', 'продолж', 'еще', 'вперед', 'начн', 'включ', 'давай', 'next', 'continue', 'shoot', 'more', 'go', 'start', ...x('next'), ...x('start')];
        const voices = await askVoices(text, { state, episode });
        // «Не нравится голос» is a rating with its reason, when it is not said which voice there should be.
        if (voices && !(voices.vague && has(...rating))) {
            if (voices.did) touched('cast');
            // «Дальше, но голос пониже»: the next episode is shot with the new voice, this one stays.
            if (voices.did && first('дальш', 'далее', 'следующ', 'продолж', 'next', 'continue', ...x('next'))) {
                const next = await calls.command({ text: words[0], id });
                return { ...next, say: `${voices.say} ${next.say}` };
            }
            if (!voices.again) return { say: voices.say, did: voices.did };
            const heard = (await voiceAgain(episode)) ? L('Озвучиваю серию заново, прежняя пока играет.', 'Voicing the episode anew, the former one plays meanwhile.') : L('Со следующей серии.', 'From the next episode.');
            return { say: `${voices.say} ${heard}`, did: voices.did };
        }

        // Развилка: «первый», «выбираю второй», «вариант два».
        if ((first('выбир', 'выбер', 'выбор', 'вариант', 'перв', 'втор', 'choos', 'pick', 'option', 'first', 'second', ...x('choose'), ...x('first'), ...x('second')) && !has('голос', 'voice', ...x('voice'))) || ['один', 'два', '1', '2', 'one', 'two'].includes(words[0])) {
            const value = has('втор', 'два', '2', 'second', 'two', ...x('second')) ? 'b' : has('перв', 'один', '1', 'first', 'one', ...x('first')) ? 'a' : null;
            const fork = forkOf(state, episode);
            if (!fork) return { say: episode?.choice && wentOn(state, episode) ? L('История уже пошла дальше, выбор остаётся прежним.', 'The story has already gone on, the choice stays as it was.') : L('Развилки пока нет.', 'No fork yet.') };
            if (!value) return { say: L('Первый вариант: {value}. Второй: {value2}. Какой?', 'The first: {value}. The second: {value2}. Which one?', { value: fork.choice.a.title.toLowerCase(), value2: fork.choice.b.title.toLowerCase() }) };
            const answer = await calls.choose({ id: fork.id, value });
            const title = value === 'a' ? fork.choice.a.title : fork.choice.b.title;
            const then = {
                now: L('Выбрано: {title}. Снимаю следующую серию.', 'Chosen: {title}. Shooting the next episode.', { title }),
                night: L('Выбрано: {title}. Продолжение снимется к утру.', 'Chosen: {title}. What comes after will be shot by morning.', { title }),
                model: `${L('Выбрано: {title}.', 'Chosen: {title}.', { title })} ${answer.then === 'model' ? (await readiness(load())) ?? '' : ''}`.trim(),
            };
            return { say: then[answer.then] ?? L('Выбрано: {title}. Скажите «дальше», и я сниму продолжение.', 'Chosen: {title}. Say “next” and I’ll shoot what comes after.', { title }), did: 'choose' };
        }

        // Оценка: «нравится», «не нравится, скучно».
        if (has(...rating)) {
            if (!episode) return { say: L('Серий пока нет, оценивать нечего.', 'No episodes yet, there is nothing to rate.') };
            const bad = negated() || has('плох', 'дизлайк', 'скучн', 'bad', 'dislik', 'boring', 'hate', ...x('dislike'));
            if (!bad) {
                await calls.rate({ id: episode.id, value: 'like' });
                return { say: L('Записал: нравится. Буду снимать в том же духе.', 'Noted: you like it. I’ll keep shooting in the same spirit.'), did: 'rate' };
            }
            const own = Object.entries(vocab().reasons ?? {}).flatMap(([reason, stems]) => (REASON_KEYS[reason] && Array.isArray(stems) ? stems.map((stem) => [plain(stem), REASON_KEYS[reason]]) : []));
            const reasons = [...new Set([...REASON_STEMS, ...own].filter(([stem]) => stem && has(stem)).map(([, reason]) => reason))];
            await calls.rate({ id: episode.id, value: 'dislike', reasons });
            const how = reasons.includes('голос') ? ` ${L('Скажите «другой голос» или «голос пониже», и серия зазвучит иначе.', 'Say “another voice” or “a lower voice”, and the episode will sound otherwise.')}` : '';
            return { say: reasons.length ? L('Записал, что не нравится: {value}. Учту в следующей серии.', 'Noted what you don’t like: {value2}. I’ll take it into account in the next episode.', { value: reasons.join(', '), value2: reasons.map(reasonTitle).join(', ') }) + how : L('Записал, что не нравится. Что не так: скучно, непонятно, голос, картинка?', 'Noted that you don’t like it. What is wrong: boring, confusing, the voice, the picture?'), did: 'rate' };
        }

        // Своя модель: «модель умная», «быстрая модель», «модель gpt 5».
        if (has('модел', 'model', ...x('model')) || first('мозг', 'brain', ...x('brain'))) {
            const name = restOf(words, 0);
            if (!name) {
                const pick = state.model;
                const who = pick === 'fast' ? L('«Быстрая» модель «Мозга»', 'the Brain’s “Fast” model') : pick?.model ? pick.model : L('«Умная» модель «Мозга»', 'the Brain’s “Smart” model');
                return { say: L('Пишет {who}. Скажите «модель быстрая», «модель умная» или имя модели.', 'Writing: {who}. Say “model fast”, “model smart” or a model’s name.', { who }) };
            }
            if (has('умн', 'обычн', 'как', 'smart', 'default', 'usual', ...x('smart'))) {
                await calls.configure({ model: null });
                return { say: L('Пишет «Умная» модель «Мозга».', 'The Brain’s “Smart” model writes.'), did: 'model' };
            }
            if (has('быстр', 'fast', 'quick', ...x('fast'))) {
                await calls.configure({ model: 'fast' });
                return { say: L('Пишет «Быстрая» модель «Мозга»: быстрее, но проще.', 'The Brain’s “Fast” model writes: quicker, but simpler.'), did: 'model' };
            }
            const squash = (value) => plain(value).replace(/[\s._-]+/g, '');
            const list = await calls.models();
            const found = (list.models ?? []).find((one) => squash(one.model).includes(squash(name)) || squash(`${one.title}${one.model}`).includes(squash(name)));
            if (!found) {
                const there = list.models?.length
                    ? L('Есть: {list}.', 'There are: {list}.', { list: list.models.slice(0, 4).map((one) => one.model).join(', ') })
                    : L('Модели пока нет. Подключите её в настройках DuoWave.', 'There is no model yet. Connect one in the settings of DuoWave.');
                return { say: `${L('Не нашёл модель «{name}».', 'No model “{name}”.', { name })} ${there}` };
            }
            await calls.configure({ model: { provider: found.provider, model: found.model } });
            const model = found.model;
            return { say: found.cloud ? L('Пишет {model}, в облаке.', '{model} writes, in the cloud.', { model }) : L('Пишет {model}, на этом компьютере.', '{model} writes, on this computer.', { model }), did: 'model' };
        }

        // Как снимать.
        if (has('режисс', 'director', ...x('director'))) {
            await calls.configure({ mode: 'director' });
            return { say: L('Режим «Режиссёр»: у каждой серии своя картинка, снимается 10–25 минут.', '“Director” mode: each episode gets its own picture, shooting takes 10–25 minutes.'), did: 'mode' };
        }
        if (first('обычн', 'прост', 'normal', 'simple', 'usual', ...x('normal'))) {
            await calls.configure({ mode: 'data' });
            return { say: L('Режим «Обычно»: серия за пару минут.', '“Normal” mode: an episode in a couple of minutes.'), did: 'mode' };
        }

        // Память, хранение, заранее, к утру.
        if (has('памят', 'memory', ...x('memory'))) {
            const on = !off();
            await calls.configure({ memory: on });
            return { say: on ? L('Учитываю интересы из памяти дома. Первый раз шлюз спросит у вас «да».', 'Taking the household’s interests from memory. The first time, the gateway will ask for your “yes”.') : L('Память выключена: только оценки и пожелания здесь.', 'Memory is off: only the ratings and wishes here.'), did: 'memory' };
        }
        if (has('хран', 'keep', 'store', ...x('keep'))) {
            const keep = numberIn(words);
            if (!keep) return { say: L('Храню {keep} последних серий роликами. Скажите, сколько хранить.', 'Keeping the last {keep} episodes as videos. Say how many to keep.', { keep: state.keep }) };
            const status = await calls.configure({ keep });
            return { say: L('Храню роликами последние серии: {keep}. От старых остаётся текст.', 'Keeping the last {keep} episodes as videos, the older ones as text only.', { keep: status.keep }), did: 'keep' };
        }
        if (has('заранее', 'advance', 'ahead', ...x('ahead'))) {
            const on = !off();
            await calls.configure({ ahead: on });
            return { say: on ? L('Сразу после выбора сниму следующую серию.', 'Right after your choice I’ll shoot the next episode.') : L('Следующую серию сниму, когда скажете «дальше».', 'I’ll shoot the next episode when you say “next”.'), did: 'ahead' };
        }
        if (has('утр', 'ноч', 'morning', 'night', ...x('night'))) {
            const on = !off();
            await calls.configure({ night: on });
            return { say: on ? L('Ночью сниму серию к утру, если вы выбрали развилку.', 'At night I’ll shoot an episode for the morning if you chose at the fork.') : L('Ночью не снимаю.', 'No shooting at night.'), did: 'night' };
        }

        // Не начата: «начни», «дальше» — начать; остальное — подсказка.
        if (!state.introduced) {
            if (first('начн', 'начат', 'включ', 'запуст', 'старт', 'поехал', 'давай', 'дальш', 'сним', 'start', 'begin', 'go', 'next', 'shoot', 'play', ...x('start'), ...x('next'))) return begin();
            return { say: L('«Лента» ещё не начата. Скажите «Лента, начни» или «Лента, история про…» со своей завязкой.', 'The Feed has not started yet. Say “Feed, start” or “Feed, a story about…” with your own idea.') };
        }

        // Поделиться.
        if (has('телеграм', 'telegram', ...x('telegram'))) {
            if (!episode) return { say: L('Серий пока нет.', 'No episodes yet.') };
            const wait = busy();
            if (wait) return wait;
            await calls.publishTelegram({ id: episode.id });
            return { say: L('Готовлю серию {n} для Telegram. Скажу, когда уйдёт.', 'Preparing episode {n} for Telegram. I’ll say when it is sent.', { n: episode.n }), did: 'share' };
        }
        if (has('ссылк', 'link', ...x('link'))) {
            if (!episode) return { say: L('Серий пока нет.', 'No episodes yet.') };
            const wait = busy();
            if (wait) return wait;
            await calls.watchLink({ id: episode.id });
            return { say: L('Готовлю ссылку «смотри и выбирай». Она появится в «Ленте».', 'Preparing the “watch and choose” link. It will appear in the Feed.'), did: 'share' };
        }

        // Сезон, сериалы, забыть.
        if (has('сезон', 'season', ...x('season'))) {
            return { say: later(await calls.next({}), L('Второй сезон: снимаю.', 'Season two: shooting.')), did: 'next' };
        }
        if (first('сериал', 'переключ', 'смотр', 'вернись', 'верни', 'series', 'switch', 'watch', 'back', ...x('series'))) {
            const found = seriesNamed(state, restOf(words));
            if (!found) return { say: L('Какой сериал? {list}.', 'Which series? {list}.', { list: state.series.filter((one) => !one.dropped).map((one) => quote(one.title)).join(', ') }) };
            await calls.switchSeries({ id: found.id });
            const say = L('Смотрим «{title}».', 'Watching “{title}”.', { title: found.title });
            return { say, open: { tab: 'series', item: found.id, say }, did: 'series' };
        }
        if (first('забуд', 'забыть', 'forget', ...x('forget'))) {
            const what = has('оцен', 'rating', ...x('ratings')) ? 'ratings' : has('пожелан', 'wish', ...x('wishes')) ? 'wishes' : 'all';
            await calls.forget({ what });
            return { say: what === 'ratings' ? L('Забыл оценки.', 'Ratings forgotten.') : what === 'wishes' ? L('Забыл пожелания.', 'Wishes forgotten.') : L('Забыл всё о вашем вкусе.', 'Forgot everything about your taste.'), did: 'forget' };
        }

        // Дальше: «дальше», «сними серию», «дальше, но мрачнее».
        if (first(...forward)) {
            const last = lastOf(state);
            if (last?.choice && !last.chosen) return { say: L('Сначала выберите. Первый вариант: {value}. Второй: {value2}.', 'Choose first. The first: {value}. The second: {value2}.', { value: last.choice.a.title.toLowerCase(), value2: last.choice.b.title.toLowerCase() }) };
            const problem = await readiness(state);
            if (problem) return { say: problem };
            const wish = restOf(words);
            const answer = await calls.next({ wish: wish || undefined });
            return { say: later(answer, wish ? L('Снимаю следующую серию. Учту: {wish}.', 'Shooting the next episode with your wish: {wish}.', { wish }) : L('Снимаю следующую серию. Скажу, когда будет готова.', 'Shooting the next episode. I’ll say when it’s ready.')), did: 'next' };
        }

        // Остальное — пожелание к следующей серии.
        await calls.wish({ text, id: episode?.id });
        return { say: L('Учту в следующей серии. Скажите «дальше», и я её сниму.', 'I’ll take it into account in the next episode. Say “next” and I’ll shoot it.'), did: 'wish' };
    },

    /**
     * The page is open. The first time the feed begins without a question; then the stories lie on the table and the camera
     * goes on while there is something to shoot. Nothing is shot before somebody has opened it.
     */
    async open() {
        await introduce();
        if (load().trials.on) {
            // Ours are laid at once; new ones, when ours have run out, the model writes in the background.
            if (!lay({ turn: false, ours: (await brain()) !== 'ready' })) deal().then(() => touched('cards'), (error) => log('warn', `новые истории: ${error.message}`));
            goOn();
        }
        return calls.status({ page: true });
    },

    /** Всё, что окну нужно, одним ответом. `page`: somebody has the page before them (filmReady). */
    async status({ page = false } = {}) {
        if (page) {
            lookedAt = Date.now();
            texts.glance();
        }
        const state = load();
        const series = currentSeries(state);
        const gone = new Set(state.series.filter((one) => one.dropped).map((one) => one.id));
        // Подключён ли ElevenLabs в шлюзе (сам ключ «Ленте» не виден): тогда окно предлагает его голоса.
        const [providers, model] = await Promise.all([voiceProviders().catch(() => []), brain()]);
        return {
            keys: { elevenlabs: providers.some((one) => one.id === 'elevenlabs' && one.ready) },
            introduced: state.introduced,
            lang: storyLang(state),
            // The languages a story may be told in, with their own names: the window offers them.
            languages: LANGUAGES.map((code) => ({ code, title: LANGUAGE_NAMES[code] })),
            mode: state.mode,
            voice: state.voice && { ...state.voice, title: voiceName(state.voice) },
            /** Everybody who speaks has a voice of their own, or the narrator reads all. */
            roles: state.roles !== false,
            /** Who may read somebody of a story on their own, by voice: only what the person said of it. */
            readers: state.readers ?? {},
            keep: state.keep,
            memory: state.memory,
            /** When the next episode is shot: `now`, right after a choice, `night`, by morning, or `ask`, when it is asked for. */
            pace: state.ahead ? 'now' : state.night ? 'night' : 'ask',
            lastModel: state.lastModel,
            model: state.model,
            /** Whether the model that writes may be called (host.mjs, brainState). */
            brain: model,
            videoBytes: bytesOfVideos(state),
            budget: state.budget,
            series: state.series.filter((one) => !one.dropped).map(({ parts, marks, cast, castBefore, ...one }) => ({ ...one, genre: genreTitle(marks?.genre) || one.direction, lookTitle: lookTitle(one.look), frame: `assets/looks/${one.look}.jpg`, episodes: episodesOf(state, one.id).length })),
            season: SEASON,
            current: series?.id ?? null,
            watching: state.watching,
            episodes: state.episodes.filter((one) => !gone.has(one.series)).map(view).sort((a, b) => (a.builtAt ?? '').localeCompare(b.builtAt ?? '')),
            trials: trialsOf(state),
            /** The episodes that wait for the camera, and why nothing goes on by itself when it does not. */
            queue: state.queue.filter((one) => !gone.has(one.series)).map(({ series: id, by }) => ({ series: id, by })),
            halted: state.halted,
            lanes: { shoot: lanes.shoot, share: lanes.share },
            // Причины словами: окно показывает их, а шлёт ключи.
            reasons: REASONS.map((key) => ({ key, title: reasonTitle(key) })),
            knows: knows(state),
            picture: state.picture,
            looks: Object.keys(looks()).map((id) => ({ id, title: lookTitle(id), frame: `assets/looks/${id}.jpg`, deep: isDeep(id), off: state.looksOff.includes(id) })),
            /** Whether this computer draws the looks with depth at all. */
            deep: depthReady(),
            /** The stories told ahead: how many, of which version, and whether new ones come by themselves (texts.mjs). */
            texts: { ...texts.about(), stories: storiesIn(storyLang(state)).length },
        };
    },

    /** The open page tells what it shows and whether somebody is before it (remote.mjs). */
    async here(input) {
        remote.here(input ?? {});
        if (!input?.gone) lookedAt = Date.now();
        return null;
    },

    /** What a person did with a film: `seen`, `ended`, `again`, `skipped` (queue.mjs, sign). */
    async sign({ id, what }) {
        const news = update((state) => {
            const before = !!findEpisode(state, id).signs?.seen;
            sign(state, id, what);
            return !before && what === 'seen';
        });
        if (news) {
            count();
            goOn();
            touched('seen');
        }
        return { ok: true };
    },

    /** A story of the set goes first; the trial that is being shot waits, unless it is nearly ready. */
    async tap({ story }) {
        const there = update((state) => tap(state, String(story ?? '')));
        if (there) {
            studio.giveWay();
            goOn();
        }
        touched('cards');
        return { ok: there };
    },

    /** «Другой набор»: other stories instead of those that were not begun. */
    async another() {
        const story = lanes.shoot?.trial ? lanes.shoot.story : null;
        const stopped = studio.giveWay();
        update((state) => another(state, stopped && story ? [story] : []));
        return calls.open();
    },

    /** «Ещё пять проб». */
    async more() {
        await introduce();
        update(moreTrials);
        return calls.open();
    },

    /** Goes on after «Стоп» or a failure. */
    async resume() {
        update((state) => void (state.halted = null));
        goOn();
        touched('cards');
        return { ok: true };
    },

    /** A story by the feed's own choice, without the page: the next one of the set, a new set when this one is over. */
    async surprise() {
        await introduce();
        const state = load();
        if (!state.trials.on || trialsOf(state).rows.every((row) => ['film', 'shooting'].includes(row.state))) update(moreTrials);
        await deal({ turn: true });
        const card = load().trials.cards[0];
        if (!card) return { card: null };
        const queued = !!lanes.shoot;
        // Asked for by a person: it goes on however many films wait already (queue.mjs, nextWork).
        update((now) => tap(now, card.id));
        goOn();
        return { card: { id: card.id, title: storiesFor(load(), storyLang(load())).find((one) => one.id === card.id)?.title ?? '' }, queued };
    },

    /** A series is removed with its films. What it said of the taste stays. */
    async drop({ id }) {
        studio.letGo(id);
        const films = update((state) => drop(state, id));
        wipe(id, films);
        count();
        goOn();
        touched('drop');
        return { ok: true };
    },

    /**
     * Who reads an episode (who.mjs): everybody who is heard in it, who they are, the voice of each and others that would
     * suit. Without `id` it is the last episode of the series on the screen.
     */
    async who({ id } = {}) {
        const state = load();
        const episode = (id && state.episodes.find((one) => one.id === id)) || lastOf(state);
        return episode ? whoReads(state, episode) : { id: null, rows: [] };
    },

    /**
     * Another voice for somebody of a series: `role` is `narrator`, `second` or `character:<name>`, `voice` one of the
     * gateway's (it may be tuned), null finds one anew. `undo`: the voices as they were before the last change.
     */
    async cast({ series: seriesId, role, voice, undo } = {}) {
        const state = load();
        const series = (seriesId && state.series.find((one) => one.id === seriesId)) || currentSeries(state);
        if (!series) throw new Error(L('сериала ещё нет', 'there is no series yet'));
        if (undo) undoCast(series.id);
        else {
            const chosen = voice?.id ? castVoice({ publish: true, ...voice, by: 'person' }) : null;
            const name = String(role ?? '').startsWith('character:') ? String(role).slice(10).trim().slice(0, 40) : null;
            const change = role === 'narrator' && chosen ? { narrator: chosen } : role === 'second' ? { second: chosen } : name ? { characters: { [name]: chosen } } : null;
            if (!change) throw new Error(L('роль: narrator, second или character:<Имя>, голос из списка', 'role: narrator, second or character:<Name>, the voice from the list'));
            changeCast(series.id, change);
        }
        touched('cast');
        const after = load();
        return { series: series.id, cast: castOf(after.series.find((one) => one.id === series.id), after.voice) };
    },

    /**
     * Голоса на выбор — все, что даёт шлюз (`system/voice` → `voices`): компьютера и облачные (ElevenLabs по ключу в
     * пульте), каждый с лицензией и меткой «можно публиковать». Кто озвучивает — решает шлюз по голосу. `shown` is its
     * name for people, `language` what it speaks (null: any), `reads` whether it may read somebody of a story.
     */
    async voices() {
        const state = load();
        try {
            return (await gatewayVoices()).map((voice) => ({ ...voice, shown: voiceName(voice), language: voiceLanguage(voice), reads: mayRead(voice, state.voice, state.readers) }));
        } catch (error) {
            return [{ problem: L('голоса: {message}', 'voices: {message}', { message: error.message }) }];
        }
    },

    /** Голос читает начало истории (третий экран знакомства): файл в своей папке для useMedia. `lang` is the language of `text`. */
    async sample({ voice, text, lang }) {
        if (!voice?.id || voice.kind !== 'computer') return { file: null };
        const language = known(lang ?? storyLang(load()));
        return { file: await sampleOf(castVoice(voice), String(text ?? '').trim().slice(0, 300) || sampleText(language), language) };
    },

    /**
     * A new series: of the person's own idea (`own`) or one of the stories by its id. Its first episode goes on the camera
     * before anything that comes by itself.
     */
    async intro({ own, story, look: shown, lang, mode, voice }) {
        const said = String(own ?? '').trim().slice(0, 600);
        const toldIn = (language) => (said ? null : storiesFor(load(), language).find((one) => one.id === story));
        if (!said && !toldIn(known(lang ?? storyLang(load())))) throw new Error(L('выберите историю или напишите свою', 'choose a story or write your own'));
        await introduce({ trials: false });
        if (lang || mode || voice?.id) await calls.configure({ lang, mode, voice });
        const before = update(seeded);
        const language = storyLang(before);
        const picked = toldIn(language);
        // The look that was asked for, else the story's own; for a person's idea one that was not there lately.
        const look = looks()[shown] ? shown : picked ? lookFor(before, language, picked.id, { deep: depthReady() }) : lookForOwn(before, looksHere(before, depthReady(), true));
        const series = update((state) => {
            state.trials.cards = state.trials.cards.filter((card) => card.id !== picked?.id);
            const fresh = beginSeries(state, picked ? { title: picked.title, story: picked.id, pitch: picked.pitch, look, direction: picked.genreTitle ?? '', marks: marksOf(picked), parts: picked.parts } : { title: titleOf(said), pitch: said, look });
            state.current = fresh.id;
            state.watching = null;
            return fresh;
        });
        return calls.next({ series: series.id });
    },

    /**
     * An episode is asked for: the next one of `series`, or of the series a person watches. `{ task }`, or `{ queued }`
     * when the camera is busy with something that does not give way.
     */
    async next({ series: id, wish } = {}) {
        const state = load();
        const series = id ? state.series.find((one) => one.id === id && !one.dropped) : currentSeries(state);
        if (!state.introduced || !series) throw new Error(L('сначала знакомство', 'the introduction first'));
        if (wish) update((fresh) => apply(fresh, { type: 'wish', value: String(wish) }));
        if (lanes.shoot?.series === series.id && lanes.shoot.kind === 'shoot') return { task: lanes.shoot.task, series: series.id };
        update((fresh) => want(fresh, { series: series.id, wish: wish ? String(wish) : null }));
        const waits = studio.giveWay();
        touched('queue');
        const begun = waits ? null : await nextFilm();
        return begun?.series === series.id ? { task: begun.task, series: series.id } : { queued: true, series: series.id };
    },

    async rate({ id, value, reasons, note }) {
        update((state) => apply(state, { type: 'rate', id, value, reasons, note }));
        touched('rate');
        return { ok: true };
    },

    /**
     * The choice at a fork. `then` says what comes of it: `now`, the next episode goes on the camera, `night`, by morning,
     * `ask`, when it is asked for, `model`, there is nobody to write it, `season`, the season is over, `past`, the story
     * has gone on already and nothing changes.
     */
    async choose({ id, value }) {
        const state = load();
        const before = findEpisode(state, id);
        if (wentOn(state, before)) return { ok: false, then: 'past' };
        update((fresh) => apply(fresh, { type: 'choose', id, value }));
        touched('choose');
        const series = before.series;
        if (before.n % SEASON === 0) return { ok: true, then: 'season' };
        // Somebody thought better of it while the next episode is written for the other way.
        if (before.chosen && before.chosen !== value && studio.letGo(series)) return { ok: true, then: 'now' };
        if (!state.ahead && !state.night) return { ok: true, then: 'ask' };
        if ((await brain()) !== 'ready') return { ok: true, then: 'model' };
        update((fresh) => want(fresh, { series, by: state.ahead ? 'chosen' : 'night' }));
        if (state.ahead) goOn();
        return { ok: true, then: state.ahead ? 'now' : 'night' };
    },

    /** Ритм «Серия к утру»: ночью снять то, что ждёт ночи. */
    async night() {
        if (load().night) goOn({ night: true });
        return null;
    },

    /** Words for the next episode of the series of `id`, an episode; the taste remembers them too. */
    async wish({ text, id }) {
        const said = String(text ?? '').trim().slice(0, 600);
        if (!said) return { ok: false };
        update((state) => {
            apply(state, { type: 'wish', id, value: said });
            const own = state.series.find((one) => one.id === (state.episodes.find((episode) => episode.id === id)?.series ?? currentSeries(state)?.id));
            if (own) own.wish = said;
        });
        touched('wish');
        return { ok: true };
    },

    /** «Что лента о вас знает» → «Забыть»: `ratings`, `wishes`, one thing by its key, or all of it (state.mjs, forget). */
    async forget({ what }) {
        update((state) => forget(state, what));
        touched('forget');
        return { ok: true };
    },

    /** Настройки окна: режим, голос рассказчика, кто ещё может читать, картинка, когда снимать, сколько хранить, язык. */
    async configure({ mode, voice, roles, readers, picture, looksOff, keep, lang, memory, pace, ahead, night, model, renew }) {
        if (typeof renew === 'boolean') await texts.byThemselves(renew);
        if (voice?.id) changeNarrator({ publish: true, ...voice, by: null });
        update((state) => {
            if (typeof roles === 'boolean') state.roles = roles;
            // Only what differs from the rule is kept (mayRead in cast.mjs): null takes a word back.
            for (const [id, may] of Object.entries(readers && typeof readers === 'object' ? readers : {})) {
                state.readers = { ...state.readers };
                if (typeof may === 'boolean') state.readers[id] = may;
                else delete state.readers[id];
            }
            if (model !== undefined) state.model = modelPick(model);
            if (typeof memory === 'boolean') state.memory = memory;
            if (['now', 'night', 'ask'].includes(pace)) Object.assign(state, { ahead: pace === 'now', night: pace === 'night' });
            // By voice each is said apart: the last word counts.
            if (typeof ahead === 'boolean') Object.assign(state, { ahead, ...(ahead ? { night: false } : {}) });
            if (typeof night === 'boolean') Object.assign(state, { night, ...(night ? { ahead: false } : {}) });
            // What waited for the night goes at once, or is let go, when the person has thought better of the night.
            if (!state.night) state.queue = state.ahead ? state.queue.map((one) => (one.by === 'night' ? { ...one, by: 'chosen' } : one)) : state.queue.filter((one) => one.by !== 'night');
            if (mode) state.mode = mode === 'director' ? 'director' : 'data';
            if (['any', 'flat', 'deep'].includes(picture)) state.picture = picture;
            if (Array.isArray(looksOff)) state.looksOff = looksOff.filter((id) => looks()[id]);
            if (keep !== undefined) state.keep = Math.max(3, Math.min(200, Number(keep) || 30));
            if (lang) state.lang = known(lang);
        });
        // The stories on the table follow the language and the pictures that are wanted.
        if (load().trials.on && (lang || picture || looksOff || mode)) lay({ turn: false, ours: brainSeen.state !== 'ready' });
        touched('settings');
        return calls.status();
    },

    /** Сменить сериал на один из начатых: the words said by voice are about it from here on. */
    async switchSeries({ id }) {
        update((state) => {
            if (!state.series.some((one) => one.id === id && !one.dropped)) throw new Error(L('нет сериала {id}', 'no series {id}', { id }));
            state.current = id;
            state.watching = null;
        });
        return { ok: true };
    },

    /** Копия для отправки — задачей с настоящими процентами; готовая сегодня — сразу. */
    async prepareShare({ id, kind }) {
        const episode = findEpisode(load(), id);
        // В ответе задачи — и чья это серия: окно, что ждёт двух задач сразу, знает, к какой серии текст поста.
        if (kind === 'card') return studio.work('share', L('Карточка серии', 'Episode card'), L('Рисую карточку', 'Drawing the card'), async (task) => ({ id, file: await shareCard(episode, { progress: (share, text) => task.tick(share * 100, text) }) }));
        return studio.work('share', L('Файл для отправки', 'File to send'), L('Готовим файл к отправке', 'Preparing the file to send'), async (task) => ({
            id,
            file: await shareCopy(episode, { progress: (share, text) => task.tick(share * 100, text), cancelled: () => task.cancelled }),
        }));
    },

    /** Опубликовать в Telegram ботом шлюза (канал из настроек или «Оповещения»): копия со знаком — и отправка. */
    async publishTelegram({ id, to }) {
        const state = load();
        const episode = findEpisode(state, id);
        const options = await settings();
        const target = String(to ?? options.telegramChannel ?? '').trim();
        return studio.work('share', L('Публикация в Telegram', 'Publishing to Telegram'), L('Готовим файл к отправке', 'Preparing the file to send'), async (task) => {
            const file = await shareCopy(episode, { progress: (share, text) => task.tick(share * 90, text), cancelled: () => task.cancelled });
            await task.step(92, L('Отправляю в Telegram', 'Sending to Telegram'));
            await letter('system/publish', 'telegram', { file, caption: postText(episode, state.lang), ...(target ? { to: target } : {}) });
            return { id, sent: true, to: target || L('Оповещения', 'Alerts') };
        });
    },

    /** Ссылка «смотри и выбирай»: страница на шлюзе с копией серии и развилкой; голоса придут сюда (vote). */
    async watchLink({ id }) {
        const episode = findEpisode(load(), id);
        return studio.work('share', L('Ссылка «смотри и выбирай»', '“Watch and choose” link'), L('Готовим файл', 'Preparing the file'), async (task) => {
            const file = await shareCopy(episode, { progress: (share, text) => task.tick(share * 95, text), cancelled: () => task.cancelled });
            const page = await letter('system/publish', 'watch', {
                file,
                id: episode.id,
                title: L('{title}, серия {n}', '{title}, episode {n}', { title: episode.title, n: episode.n }),
                q: episode.choice?.q,
                a: episode.choice?.a?.title,
                b: episode.choice?.b?.title,
            });
            update((state) => {
                const own = state.episodes.find((one) => one.id === id);
                if (own) own.watch = { path: page.path, at: new Date().toISOString() };
            });
            return { id, path: page.path };
        });
    },

    /** Голос со страницы «смотри и выбирай»: счёт у серии. */
    async vote({ id, votes }) {
        if (!id || !Array.isArray(votes)) return null;
        update((state) => {
            const own = state.episodes.find((one) => one.id === id);
            if (own) own.publicVotes = { a: Number(votes[0]) || 0, b: Number(votes[1]) || 0 };
        });
        touched('vote');
        return null;
    },

    /** Текст к посту — со строкой о голосе. */
    async shareText({ id }) {
        const state = load();
        return { text: postText(findEpisode(state, id), state.lang) };
    },

    /** Что человек выбрал, когда голос «только для себя»: журнал помнит. */
    async shareChoice({ id, choice }) {
        log('info', `отправка серии ${id} с голосом «только для себя»: ${choice}`);
        return { ok: true };
    },

    /** Voices an episode again: with another narrator (one that may be published), or, without `voice`, by its cast as it is now. */
    async revoice({ id, voice }) {
        return studio.work('revoice', L('Переозвучить серию', 'Re-voice the episode'), L('Переозвучиваю', 'Re-voicing'), (task) => revoice(task, { id, voice: voice?.id ? { publish: true, ...voice } : null }));
    },

    /** Свой голос: записи реплик из окна (record()) — в серию. */
    async ownVoice({ id, files }) {
        if (!files || typeof files !== 'object') throw new Error(L('нет записей', 'no recordings'));
        const voice = { id: 'own', kind: 'recording', title: L('Свой голос', 'Your own voice'), license: L('свой', 'your own'), publish: true, files };
        return studio.work('revoice', L('Свой голос в серии', 'Your voice in the episode'), L('Ставлю вашу запись', 'Putting in your recording'), (task) => revoice(task, { id, voice }));
    },

    /** Реплики серии — окну записи своим голосом. */
    async lines({ id }) {
        const state = load();
        const episode = findEpisode(state, id);
        const file = join(folder(), 'episodes', id, `voice.${episode.lang ?? state.lang}.json`);
        return { lines: existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')).lines : [] };
    },

    /** Карточка стола (cards.md): кадр последней серии, ход съёмки, «Снять следующую». */
    async card() {
        const state = load();
        if (!state.introduced) return { cap: L('Лента', 'Feed'), empty: L('Откройте «Ленту», чтобы выбрать историю', 'Open the Feed to choose a story'), say: L('Лента ещё не начата.', 'The Feed has not started yet.') };
        const shown = cover(state);
        const last = shown?.last ?? state.episodes.at(-1);
        const card = {};
        if (shown) card.picture = { name: shown.name, caption: last ? L('«{title}», серия {n}', '“{title}”, episode {n}', { title: last.title, n: last.n }) : undefined };
        const { running } = studio;
        if (running) {
            card.progress = { value: 0.5, text: `${running.title}…` };
            card.cap = L('Снимается', 'Shooting');
            card.say = L('Серия снимается.', 'An episode is being shot.');
        } else {
            card.cap = last ? L('Серия готова', 'Episode ready') : L('Серий пока нет', 'No episodes yet');
            card.buttons = [{ text: L('Снять следующую', 'Shoot the next'), tap: 'next' }];
            card.say = last
                ? [L('В ленте серия {n} сериала «{title}».', 'In the feed: episode {n} of “{title}”.', { n: last.n, title: last.title }), last.choice ? L('Развилка: {q}', 'The fork: {q}', { q: last.choice.q }) : ''].filter(Boolean).join(' ')
                : L('Серий пока нет.', 'No episodes yet.');
        }
        return card;
    },

    // ——— Голос колонки и «Мозг» ———

    /** «Что в ленте?» */
    async whatsNew() {
        const state = load();
        const last = lastOf(state) ?? state.episodes.at(-1);
        if (lanes.shoot) return { say: L('Серия ещё снимается. Скажу, когда будет готова.', 'The episode is still being shot. I’ll say when it is ready.') };
        if (!last) return { say: state.introduced ? L('Серий пока нет. Скажите «Лента, дальше».', 'No episodes yet. Say “Feed, next”.') : L('Лента ещё не начата. Скажите «Лента, начни».', 'The Feed has not started yet. Say “Feed, start”.') };
        const fresh = unseen(state).length;
        const many = fresh > 1 ? `${L('Новых роликов: {n}.', 'New videos: {n}.', { n: fresh })} ` : '';
        const choice = last.choice && !last.chosen ? L(' Ждёт вашего выбора: {value} Первый вариант: {value2}. Второй: {value3}.', ' Waiting for your choice: {value} The first: {value2}. The second: {value3}.', { value: last.choice.q.toLowerCase(), value2: last.choice.a.title.toLowerCase(), value3: last.choice.b.title.toLowerCase() }) : '';
        return { say: many + L('Последняя серия: «{title}», серия {n}. {logline}{choice}', 'The last episode: “{title}”, episode {n}. {logline}{choice}', { title: last.title, n: last.n, logline: last.logline, choice }) };
    },

    /** «Сними серию» голосом. */
    async voiceNext() {
        return calls.voiceCommand({ command: 'сними' });
    },

    /** «Дальше в ленте»: the next film on the screen; after the last one the next episode is shot. */
    async voiceGo() {
        return calls.voiceCommand({ command: 'дальше' });
    },

    /** «Останови ленту»: the film that plays, else what is being shot. */
    async voiceHold() {
        return calls.voiceCommand({ command: 'стоп' });
    },

    /** «Открой ленту». */
    async voiceOpen() {
        return placeOf(load(), '');
    },

    /**
     * «Лента, …» голосом: та же команда, что в поле виджета. `open` and `tell` are for the gateway, which has the screens
     * (docs/plugins/AUTHORING.md, «Своя страница»); an older one leaves them.
     */
    async voiceCommand({ command, request } = {}) {
        try {
            const { say, open, tell, did } = await calls.command({ text: command ?? request?.text ?? '' });
            return { say, open, tell: tell ?? seen(did) };
        } catch (error) {
            return { say: L('Не вышло: {message}.', 'It did not work: {message}.', { message: error.message }) };
        }
    },

    /**
     * «Включи ленту»: the film before the person plays, else the page comes to a screen with what nobody has seen yet.
     * With nothing new there the next episode is begun, and where there is no screen the words say what is there.
     */
    async voiceStart() {
        const state = load();
        if (remote.page?.film) return toFilm('play');
        const fresh = unseen(state).length;
        const open = { ...placeOf(state, '').open, say: L('Включаю «Ленту».', 'Turning on the Feed.') };
        if (fresh) return { say: `${L('Новых роликов: {n}.', 'New videos: {n}.', { n: fresh })} ${L('Откройте «Ленту» на экране.', 'Open the Feed on a screen.')}`, open };
        return { ...(await calls.voiceCommand({ command: 'начни' })), open };
    },

    /** «Что умеет лента?» */
    async voiceHelp() {
        return { say: help() };
    },

    /** «Серия понравилась» / «серия не понравилась, скучно». */
    async voiceLike() {
        return calls.voiceCommand({ command: 'нравится' });
    },

    async voiceDislike({ why } = {}) {
        return calls.voiceCommand({ command: `не нравится ${why ?? ''}` });
    },

    /** «Выбираю первый» / «второй» — выбор на последней развилке голосом. */
    async voiceChoose({ which, request }) {
        const text = plain(`${which ?? ''} ${request?.text ?? ''}`);
        const own = (key) => extra(key).some((stem) => (stem.includes(' ') ? ` ${text} `.includes(` ${stem}`) : text.split(' ').some((word) => word.startsWith(stem))));
        const value = /втор|два|(^| )(2|b)( |$)|second|two/.test(text) || own('second') ? 'второй' : /перв|один|(^| )(1|a)( |$)|first|one/.test(text) || own('first') ? 'первый' : 'выбор';
        return calls.voiceCommand({ command: value });
    },

    /** Инструмент «Мозга»: что в ленте — словами. */
    async toolStatus() {
        const state = load();
        return {
            introduced: state.introduced,
            series: state.series.filter((one) => !one.dropped).map((one) => one.title),
            episodes: state.episodes.slice(-5).map((one) => ({ id: one.id, title: one.title, n: one.n, logline: one.logline, choice: one.choice?.q, chosen: one.chosen ?? null })),
            running: studio.running?.title ?? null,
            onScreen: onScreen(state),
        };
    },

    /**
     * Инструмент «Мозга»: what a person asked for in free words, as one of the doings with the rest of the words. It is how
     * the feed is led from the computer, the chat and the phone, where the phrases above are not heard.
     */
    async toolDo({ what, words } = {}) {
        const answer = await doing(what, String(words ?? '').trim());
        return { ...answer, tell: answer.tell ?? seen(answer.did) };
    },

    /** Инструмент «Мозга»: a film goes out of the home, so it is asked for by itself. */
    async toolShare({ where } = {}) {
        return calls.command({ text: where === 'telegram' ? 'в телеграм' : 'ссылка' });
    },

    /**
     * Путеводитель режиссёра — своему Claude Code через сервер MCP приложения (/mcp/apps/feed): как снять серию кодом,
     * какие серии уже есть и какая следующая.
     */
    async guide() {
        const state = load();
        const series = currentSeries(state);
        const last = series ? episodesOf(state, series.id).at(-1) : null;
        const next = series ? `${series.id}-${String((last?.n ?? 0) + 1).padStart(2, '0')}` : null;
        const chosen = last?.chosen ? ` (the viewer chose ${last.chosen})` : '';
        const where = series
            ? `The series now: “${series.title}” (${series.id}), look ${series.look}. The next episode is ${next}${last?.choice ? `, after the fork “${last.choice.q}”${chosen}` : ''}. The world of the series is in series/${series.id}/world.md, its record in series/${series.id}/world.json.`
            : 'There is no series yet: the person chooses a story in the Feed’s window.';
        return `${where}\n\nWhen the files are ready and feed_check_episode says that the episode is put together, call feed_render_episode { id }: the Feed voices it, draws it and puts it on.\n\n${instructions(state.lang, series?.look)}`;
    },

    /** Снять серию, которую код уже написал (Claude Code через MCP): озвучка, рендер, лента — задачей. */
    async renderEpisode({ id }) {
        return studio.work('shoot', L('Снять серию', 'Shoot an episode'), L('Озвучиваю', 'Voicing'), (task) => shoot(task, { prepared: String(id ?? '') }));
    },

    /** The director's tool: does the episode come together, in words. */
    async checkEpisode({ id }) {
        return (await tryEpisode(String(id ?? ''))).text;
    },
};

// What was on the camera when the app ended takes its place in the queue again. What a person asked for goes on by itself a
// little later, so a computer that has just started is not made busy at once; the trials wait for the page.
update(recover);
count();
texts.begin();
setTimeout(() => load().queue.some((one) => one.by !== 'night') && goOn(), 60_000).unref();

http.createServer(async (request, response) => {
    if (request.method === 'GET' && request.url === '/health') {
        response.writeHead(200).end('ok');
        return;
    }
    const match = request.method === 'POST' ? request.url?.match(/^\/call\/([A-Za-z0-9_]+)$/) : null;
    const call = match && Object.hasOwn(calls, match[1]) ? calls[match[1]] : null;
    if (!call) {
        response.writeHead(404).end();
        return;
    }
    if (request.headers.authorization !== `Bearer ${APP.token}`) {
        response.writeHead(401).end();
        return;
    }
    let body = '';
    for await (const chunk of request) body += chunk;
    try {
        // A window says which language it speaks, a phrase of a speaker and the model do not: those are answered in the home's.
        const { tongue: said, ...input } = (body ? JSON.parse(body) : null) ?? {};
        await refreshLocale();
        const result = await inTongue(said, () => call(input));
        response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(result ?? null));
    } catch (error) {
        log('warn', `${match[1]}: ${error.message}`);
        response.writeHead(500).end(String(error.message ?? error));
    }
}).listen(APP.port, '127.0.0.1', () => log('info', `«Лента» слушает порт ${APP.port}`));
