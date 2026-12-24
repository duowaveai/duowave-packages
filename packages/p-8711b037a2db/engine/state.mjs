// Состояние «Ленты» — один файл feed.json в своей папке приложения (series-feed tools/feed.ts, перенесено): что
// выбрано при знакомстве, сериалы, серии, оценки, выбор на развилках, пожелания. Вкус ленты — то, что из этого
// следует, словами. Запись — целиком через временный файл: окно и сборка пишут почти одновременно.

import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { APP } from './host.mjs';
import { L } from './i18n.mjs';
import { leanings } from './pick.mjs';
import { voiceName } from './skill.mjs';

export const ID = /^[a-z0-9][a-z0-9-]*$/;
/** Причины «Не нравится» — кнопками в окне. */
export const REASONS = ['скучно', 'непонятно', 'страшно', 'голос', 'картинка', 'длинно', 'не моё'];
/** The same in English: for the model, and the key of their words in the other languages. */
export const REASON_WORDS = { скучно: 'boring', непонятно: 'confusing', страшно: 'too scary', голос: 'the voice', картинка: 'the picture', длинно: 'too long', 'не моё': 'not my thing' };

export function folder() {
    if (!APP.files) throw new Error('the app has no folder (DUOWAVE_APP_FILES)');
    mkdirSync(APP.files, { recursive: true });
    return APP.files;
}

export const statePath = () => join(folder(), 'feed.json');
export const episodeDir = (id) => join(folder(), 'episodes', id);
export const seriesDir = (id) => join(folder(), 'series', id);

export function blank() {
    return {
        schema: 3,
        introduced: false,
        lang: 'ru',
        /** This home's own number for the choice of stories (offer.mjs): two homes do not see the same five. */
        seed: null,
        /** Stories invented here when ours ran out, by language: `{ ru: [{ id, title, pitch, …marks, parts }] }`. */
        invented: {},
        /** «Обычно» (data) или «Режиссёр» (director). */
        mode: 'data',
        voice: { id: 'piper/denis', kind: 'computer', title: 'Денис', license: 'CC0', publish: true },
        /** Everybody who speaks has a voice of their own (roles.mjs); false: the narrator reads everything. */
        roles: true,
        /** Which voices may read somebody of a story on their own, where the person said so: `{ '<id>': true | false }`. */
        readers: {},
        /** Сколько последних серий хранить роликами; у старых — только текст. */
        keep: 30,
        /** Память DuoWave: выключена; включённая — только интересы дома, по «да» владельца на связь шины. */
        memory: false,
        /** The next episode is shot right after a choice at the fork; false: only when a person asks for it. */
        ahead: true,
        /** Снимать серию ночью, к утру, если последнюю посмотрели и выбрали. */
        night: false,
        /** Which pictures the feed takes by itself: 'any', 'flat' or 'deep', without the looks a person switched off. */
        picture: 'any',
        looksOff: [],
        /** What was forgotten of the taste and when (pick.mjs): `{ '*': time, 'genre:horror': time }`. */
        forgot: {},
        /** The trials (queue.mjs): which five it is, the cards on the table, the stories put aside by «Другой набор». */
        trials: { on: false, set: 1, cards: [], passed: [] },
        /** The episodes that are wanted, the first one first (queue.mjs), and the work that is being shot. */
        queue: [],
        shooting: null,
        /** Why nothing is shot by itself though there is something to shoot: `{ why: 'stopped' | 'failed' | 'dry', text }`. */
        halted: null,
        /** The episode a person watched last: «первый», «нравится» said by voice are about it. */
        watching: null,
        /** Какая модель писала последней: облачная — янтарём рядом с памятью. */
        lastModel: null,
        /** Своя модель «Ленты» из моделей пульта ({provider, model}); null — «Умная» «Мозга». */
        model: null,
        /** Потолок на серию в кредитах ElevenLabs и расход. */
        budget: { perEpisodeCredits: 1500, spentCredits: 0, tokensIn: 0, tokensOut: 0, episodesToday: 0, day: '' },
        series: [],
        current: null,
        episodes: [],
        events: [],
    };
}

/** The engine's own notes on an episode in a file of schema 1, where the person's words were kept in the same field. */
const ENGINE_NOTES = /^(Режиссёр |Голос|Немой черновик|The director |No computer voice|Silent draft)/;

function upgrade(state) {
    // Schema 2 (0.5.0): what the person said of an episode is `said`, the engine's own notes stay in `note`.
    if (state.schema < 2) {
        for (const episode of state.episodes) {
            if (!episode.rating || !episode.note || ENGINE_NOTES.test(episode.note)) continue;
            episode.said = episode.note;
            delete episode.note;
        }
    }
    // Schema 3 (0.7.0): what was watched is known. The films of before are no news. A feed that was not begun yet shoots
    // the next episode by itself, whoever had one keeps what they had.
    if (state.schema < 3) {
        for (const episode of state.episodes) episode.signs ??= { seen: episode.builtAt ?? new Date().toISOString() };
        if (!state.introduced) state.ahead = true;
    }
    return { ...state, schema: 3 };
}

export function load() {
    const path = statePath();
    if (!existsSync(path)) return blank();
    try {
        return upgrade({ ...blank(), schema: 1, ...JSON.parse(readFileSync(path, 'utf8')) });
    } catch {
        // Испорченный файл не роняет ленту: прежний — рядом, начинаем с чистого.
        renameSync(path, `${path}.broken-${Date.now()}`);
        return blank();
    }
}

export function save(state) {
    const path = statePath();
    const tmp = `${path}.${process.pid}.${Date.now()}.tmp`;
    writeFileSync(tmp, `${JSON.stringify(state, null, 1)}\n`);
    renameSync(tmp, path);
}

/** Изменить состояние: прочитать свежее, поправить, записать. */
export function update(change) {
    const state = load();
    const result = change(state);
    save(state);
    return result;
}

export function findEpisode(state, id) {
    const episode = state.episodes.find((one) => one.id === id);
    if (!episode) throw new Error(L('нет серии {id}', 'no episode {id}', { id }));
    return episode;
}

/** The series a person watches: the one of the last film they opened, else the newest. */
export function currentSeries(state) {
    const here = state.series.filter((one) => !one.dropped);
    return here.find((one) => one.id === state.current) ?? here.at(-1) ?? null;
}

export function episodesOf(state, series) {
    return state.episodes.filter((one) => one.series === series).sort((a, b) => a.n - b.n);
}

/** Russian and Ukrainian letters in Latin ones, the others stay: «Денис» is `denis`. */
export function latin(text) {
    const map = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'ch', ш: 'sh', щ: 'sch', ы: 'y', э: 'e', ю: 'yu', я: 'ya', і: 'i', ї: 'i', є: 'e', ґ: 'g' };
    return String(text ?? '')
        .toLowerCase()
        .split('')
        .map((c) => map[c] ?? c)
        .join('');
}

/** id нового сериала из названия: латиница, по-русски — транслитом. */
export function slug(title, taken) {
    const base =
        latin(title)
            .split('')
            .join('')
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '')
            .slice(0, 24) || 'serial';
    let id = base;
    for (let n = 2; taken.includes(id); n++) id = `${base}-${n}`;
    return id;
}

/** Оценка, выбор, пожелание — в серию и в журнал событий ленты. */
export function apply(state, event) {
    if (event.type === 'rate') {
        const episode = findEpisode(state, event.id);
        if (event.value === null) {
            // Taken back: as if nothing had been said of it.
            for (const key of ['rating', 'reasons', 'said']) delete episode[key];
            state.events = state.events.filter((old) => old.id !== event.id || old.type !== 'rate');
            return;
        }
        if (event.value !== 'like' && event.value !== 'dislike') throw new Error('a rating is like or dislike, or null to take it back');
        episode.rating = event.value;
        episode.reasons = (event.reasons ?? []).filter((reason) => REASONS.includes(reason));
        if (event.note?.trim()) episode.said = event.note.trim().slice(0, 500);
    } else if (event.type === 'choose') {
        if (event.value !== 'a' && event.value !== 'b') throw new Error('a choice is a or b');
        findEpisode(state, event.id).chosen = event.value;
    } else if (event.type !== 'wish') {
        throw new Error('an event is rate, choose or wish');
    }
    // Передумал — остаётся последнее.
    state.events = state.events.filter(
        (old) => old.id !== event.id || old.type !== event.type || (event.type === 'wish' && old.value !== event.value),
    );
    state.events.push({ at: new Date().toISOString(), id: event.id, type: event.type, value: String(event.value ?? '').slice(0, 1000) });
    state.events = state.events.slice(-500);
}

/**
 * The taste in words for the model: what the person's own doings lean to, their ratings with the reasons, what they said
 * of an episode, their wishes. A person sees it otherwise, in their language (`knows` in server.mjs).
 */
export function taste(state) {
    const lines = [];
    const leans = leanings(state);
    const words = (list) => list.map(({ value }) => value).join(', ');
    const [drawn, away] = [leans.filter((one) => one.much > 0), leans.filter((one) => one.much < 0)];
    if (drawn.length) lines.push(`drawn to: ${words(drawn)}`);
    if (away.length) lines.push(`turns away from: ${words(away)}`);
    const reasons = new Map();
    for (const episode of state.episodes) for (const reason of episode.reasons ?? []) reasons.set(reason, (reasons.get(reason) ?? 0) + 1);
    if (reasons.size) lines.push(`disliked because: ${[...reasons].map(([reason, n]) => `${REASON_WORDS[reason] ?? reason} ×${n}`).join(', ')}`);
    for (const episode of state.episodes) if (episode.said && episode.rating) lines.push(`said of “${episode.title}”: ${episode.said}`);
    for (const wish of wishes(state)) lines.push(`wish: ${wish}`);
    return lines;
}

/** What a person asked for in words, each once. */
export const wishes = (state) => [...new Set(state.events.filter((event) => event.type === 'wish').map((event) => event.value))];

/**
 * «Что лента о вас знает» — forget it: `ratings`, `wishes`, one thing by its key (`genre:comedy`, `wish:<words>`,
 * `said:<episode>`) or `all`. What was watched and chosen stays with the stories, it just says nothing of the taste.
 */
export function forget(state, what) {
    const [kind, ...rest] = String(what).split(':');
    const value = rest.join(':');
    const all = what === 'all';
    const at = new Date().toISOString();
    if (all) state.forgot = { '*': at };
    else if (['genre', 'tone', 'look'].includes(kind) && value) state.forgot = { ...state.forgot, [`${kind}:${value}`]: at };
    if (all || what === 'wishes' || kind === 'wish') state.events = state.events.filter((event) => event.type !== 'wish' || (kind === 'wish' && event.value !== value));
    if (kind === 'said') delete state.episodes.find((one) => one.id === value)?.said;
    if (all || what === 'ratings') {
        for (const episode of state.episodes) {
            delete episode.rating;
            delete episode.reasons;
            delete episode.said;
        }
        state.events = state.events.filter((event) => event.type !== 'rate');
    }
}

/** The film of an episode on the disk; null: it has none. */
export const filmOf = (episode) => (episode?.file && existsSync(join(folder(), episode.file)) ? join(folder(), episode.file) : null);
/** What the film with another sound is called: a player keeps a film by its name for an hour, so it gets another one. */
export const nextFilm = (episode) => `episode-${Number(/-(\d+)\.mp4$/.exec(episode?.file ?? '')?.[1] ?? 1) + 1}.mp4`;
/** Films of an episode that are its film no more, with their notes, and what a stopped work left; `file` stays. */
export function sweepFilms(id, file = null) {
    if (!existsSync(episodeDir(id))) return;
    const stays = file?.split('/').pop().replace(/\.mp4$/, '');
    for (const name of readdirSync(episodeDir(id))) {
        const own = /^(episode(?:-\d+)?|raw)\.(mp4|wav|film\.json)$/.exec(name);
        if (!own || own[1] === stays) continue;
        try {
            rmSync(join(episodeDir(id), name), { force: true });
        } catch {
            // Windows does not let go of a file somebody still plays: the next time.
        }
    }
}

/** Ролики старше последних `keep` серий уходят; текст серии остаётся. */
export function prune(state) {
    const withVideo = state.episodes.filter((one) => one.file).sort((a, b) => (b.builtAt ?? '').localeCompare(a.builtAt ?? ''));
    for (const old of withVideo.slice(Math.max(1, state.keep))) {
        sweepFilms(old.id);
        rmSync(join(episodeDir(old.id), 'audio'), { recursive: true, force: true });
        delete old.file;
        old.archived = true;
    }
}

/** The files of a removed series: its films, the makings of them and its world. */
export function wipe(series, episodes) {
    for (const dir of [...episodes.filter((id) => ID.test(id)).map(episodeDir), ...(ID.test(series) ? [seriesDir(series)] : [])]) {
        try {
            rmSync(dir, { recursive: true, force: true });
        } catch {
            // Windows does not let go of a film somebody still plays: it goes with the next one.
        }
    }
}

/** Сколько места занимают ролики (байты) — рядом с настройкой «хранить N серий». */
export function bytesOfVideos(state) {
    let total = 0;
    for (const episode of state.episodes) {
        try {
            if (episode.file) total += statSize(join(folder(), episode.file));
        } catch {
            // нет файла — нет места
        }
    }
    return total;
}

function statSize(path) {
    return existsSync(path) ? statSync(path).size : 0;
}

/** Серия для окна: то, что ему нужно, без служебного. */
export function view(episode) {
    return {
        id: episode.id,
        series: episode.series,
        n: episode.n,
        lang: episode.lang ?? 'ru',
        title: episode.title,
        /** The title of the episode itself: the first ones and those of an older version have none. */
        name: episode.name ?? null,
        logline: episode.logline,
        look: episode.look,
        mode: episode.mode,
        file: episode.file ?? null,
        poster: episode.poster ?? null,
        still: episode.still ?? episode.poster ?? null,
        durationSec: episode.durationSec ?? null,
        choice: episode.choice ?? null,
        choiceAt: episode.choiceAt ?? null,
        branchTimes: episode.branchTimes ?? null,
        wrong: episode.wrong ?? null,
        after: episode.after ?? null,
        chosen: episode.chosen ?? null,
        rating: episode.rating ?? null,
        reasons: episode.reasons ?? [],
        note: episode.note ?? null,
        said: episode.said ?? null,
        silent: !!episode.silent,
        voice: episode.voice ? { ...episode.voice, shown: voiceName(episode.voice) } : null,
        checks: episode.checks ?? [],
        builtAt: episode.builtAt ?? null,
        archived: !!episode.archived,
        watch: episode.watch ?? null,
        publicVotes: episode.publicVotes ?? null,
        seen: !!episode.signs?.seen,
        ended: !!episode.signs?.ended,
        credits: episode.credits ?? 0,
        tokens: episode.tokens ?? null,
    };
}
