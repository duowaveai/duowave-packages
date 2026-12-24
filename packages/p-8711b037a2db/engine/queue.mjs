// What is shot next, and why. The trials go by sets of five; an episode somebody asked for or chose the way to goes
// before them. Nothing here shoots or asks anybody: these are the rules over feed.json (tests/queue.test.mjs), the camera
// itself is studio.mjs.

import { TRIALS, marksOf, storiesFor } from './offer.mjs';
import { kindAt } from './pick.mjs';
import { genreTitle } from './skill.mjs';
import { episodesOf, findEpisode, slug } from './state.mjs';

/** So many films of trials wait for a person at most: whoever left after the first one does not get a busy computer. */
export const AHEAD = 2;
/** The first stories of a set are known at once; the others are chosen when their turn comes, by what caught (pick.mjs). */
export const KNOWN = 3;
/** The seventh episode is the end of a season: what comes after it is asked for, it does not begin by itself. */
export const SEASON = 7;
/** Where an episode stands in its season, for whoever writes it (skill/writing/rules.md, «The season»). */
export const seasonText = (n) =>
    `It is episode ${((n - 1) % SEASON) + 1} of ${SEASON} in season ${Math.ceil(n / SEASON)} of the series.${n % SEASON === 0 ? ' The season ends with it.' : n % SEASON === SEASON - 1 ? ' The next one ends the season.' : ''}`;
/** An episode the app did not live to finish so many times is not begun again by itself. */
const TRIES = 2;

const now = () => new Date().toISOString();

// ——— The trials ———

/** The trials of a set that were begun, in their order; the ones a person removed since count too. */
export const setOf = (state, set = state.trials.set) => state.series.filter((one) => one.trial && one.set === set).sort((a, b) => a.trial - b.trial);

/** How many stories are to be chosen for the table now. `turn`: the next trial is about to be shot. */
export function lacks(state, { turn = false } = {}) {
    const cards = state.trials.cards.length;
    const here = setOf(state).length + cards;
    if (here >= TRIALS) return 0;
    if (here < KNOWN) return KNOWN - here;
    return turn && !cards ? 1 : 0;
}

/** What a chosen story (offer.mjs) is on the table: its words are found anew each time, in the language of the feed. */
export const cardOf = (story) => ({ id: story.id, look: story.look, kind: story.kind, marks: marksOf(story) });

/** Cards whose story is there in the feed's language and may still be drawn in their look; a tapped one stays as it is. */
export function sift(state, lang, looks) {
    const there = new Set(storiesFor(state, lang).map((one) => one.id));
    state.trials.cards = state.trials.cards.filter((card) => there.has(card.id) && (card.tapped || looks.includes(card.look)));
}

/** A person tapped a story: it goes first. False: it is not on the table. */
export function tap(state, story) {
    const card = state.trials.cards.find((one) => one.id === story);
    if (!card) return false;
    card.tapped = true;
    state.trials.cards = [card, ...state.trials.cards.filter((one) => one !== card)];
    state.halted = null;
    return true;
}

/** «Другой набор»: the stories that were not begun go away and do not come back while there are others. */
export function another(state, more = []) {
    state.trials.passed = [...new Set([...state.trials.passed, ...state.trials.cards.map((card) => card.id), ...more])];
    state.trials.cards = [];
    state.halted = null;
}

/** «Ещё пять проб»: the next set, or the first one of a feed that never had any. */
export function moreTrials(state) {
    if (state.trials.on || setOf(state).length) state.trials.set += 1;
    state.trials.on = true;
    state.trials.cards = [];
    state.halted = null;
}

/** A series is begun: its record in feed.json. */
export function beginSeries(state, { title, story = null, pitch, look, direction = '', marks = {}, parts, ...rest }) {
    const id = slug(title, state.series.map((one) => one.id));
    const series = { id, title, story, pitch, look, direction, marks, ...(parts ? { parts } : {}), ...rest, startedAt: now() };
    state.series.push(series);
    return series;
}

/** The first card becomes a series: its trial is about to be shot. Null: its story is not there any more. */
export function beginTrial(state, lang) {
    const card = state.trials.cards.shift();
    const story = card && storiesFor(state, lang).find((one) => one.id === card.id);
    if (!story) return null;
    return beginSeries(state, {
        title: story.title, story: story.id, pitch: story.pitch, look: card.look, direction: story.genreTitle ?? '', marks: marksOf(story), parts: story.parts,
        trial: setOf(state).length + 1, set: state.trials.set, kind: card.kind, ...(card.tapped ? { tapped: true } : {}),
    });
}

/**
 * A trial that gave way or was stopped before its film was there: its card is on the table again, after the ones a person
 * tapped. A story that was put aside meanwhile does not come back.
 */
export function takeBack(state, id) {
    const own = state.series.find((one) => one.id === id);
    if (!own?.trial || episodesOf(state, id).length) return false;
    state.series = state.series.filter((one) => one !== own);
    if (state.current === id) state.current = null;
    // Those begun after it move up: the numbers of a set have no holes.
    setOf(state, own.set).forEach((one, i) => (one.trial = i + 1));
    if (own.set !== state.trials.set || own.dropped || state.trials.passed.includes(own.story)) return true;
    const cards = state.trials.cards;
    const at = own.tapped ? 0 : cards.filter((card) => card.tapped).length;
    cards.splice(at, 0, { id: own.story, look: own.look, kind: own.kind, marks: own.marks, ...(own.tapped ? { tapped: true } : {}) });
    return true;
}

/** The set on the screen, a row for each of the five: begun, known by its card, or not chosen yet. */
export function rowsOf(state, lang) {
    const stories = new Map(storiesFor(state, lang).map((one) => [one.id, one]));
    const begun = setOf(state).map((one) => ({ state: 'begun', series: one.id, story: one.story, look: one.look, kind: one.kind, dropped: !!one.dropped }));
    const cards = state.trials.cards.flatMap((card) => {
        const story = stories.get(card.id);
        return story ? [{ state: 'card', story: story.id, title: story.title, pitch: story.pitch, genre: genreTitle(story.genre), look: card.look, kind: card.kind, tapped: !!card.tapped }] : [];
    });
    const rows = [...begun, ...cards].slice(0, TRIALS);
    // The number of the first trial of this set among all of them: the kind of a pick goes by it (pick.mjs).
    const before = state.series.filter((one) => (one.story || one.trial) && !(one.trial && one.set === state.trials.set)).length;
    while (rows.length < TRIALS) rows.push({ state: 'open', kind: kindAt(before + rows.length) });
    return rows.map((row, i) => ({ n: i + 1, ...row }));
}

// ——— The episodes ———

/** Films nobody has watched yet; those of a series that was removed do not count. */
export const unseen = (state) => state.episodes.filter((one) => one.file && !one.signs?.seen && !state.series.find((series) => series.id === one.series)?.dropped);

const ORDER = { asked: 0, chosen: 1, night: 2 };

/**
 * An episode of a series is wanted. `by`: a person asked for it, it follows from their choice at a fork, or it waits for
 * the night. What was asked for goes first, the last wish before the earlier ones; the others go in turn. A series is on
 * the list once.
 */
export function want(state, { series, by = 'asked', wish = null, tries = 0 }) {
    const own = state.series.find((one) => one.id === series && !one.dropped);
    if (!own) return;
    delete own.failed;
    if (by !== 'night') state.halted = null;
    const had = state.queue.find((one) => one.series === series);
    if (had && ORDER[had.by] < ORDER[by]) {
        // It is wanted more than that already and keeps its place.
        if (wish) had.wish = wish;
        return;
    }
    const rest = state.queue.filter((one) => one !== had);
    const words = wish ?? had?.wish;
    const at = by === 'asked' ? 0 : rest.findIndex((one) => ORDER[one.by] > ORDER[by]);
    rest.splice(at < 0 ? rest.length : at, 0, { series, by, ...(words ? { wish: words } : {}), ...(tries ? { tries } : {}) });
    state.queue = rest;
}

/**
 * What is to be shot now: an episode of a series, a trial, or nothing. `night`: those that wait for the night go too. A
 * story somebody tapped goes on however many films wait.
 */
export function nextWork(state, { night = false } = {}) {
    if (state.halted) return null;
    const there = new Set(state.series.filter((one) => !one.dropped).map((one) => one.id));
    const episode = state.queue.find((one) => there.has(one.series) && (night || one.by !== 'night'));
    if (episode) return { kind: 'episode', ...episode };
    if (!state.trials.on || setOf(state).length >= TRIALS) return null;
    if (state.trials.cards[0]?.tapped) return { kind: 'trial' };
    const trials = new Set(state.series.filter((one) => one.trial).map((one) => one.id));
    return unseen(state).filter((one) => trials.has(one.series) && one.n === 1).length < AHEAD ? { kind: 'trial' } : null;
}

/** The work is taken up: the state remembers it until it ends, so a restart of the app does not lose what was wanted. */
export function takeUp(state, work) {
    if (work.kind === 'episode') {
        state.queue = state.queue.filter((one) => one.series !== work.series);
        const own = state.series.find((one) => one.id === work.series);
        if (own) delete own.failed;
    }
    state.shooting = { kind: work.kind, series: work.series, by: work.by, ...(work.wish ? { wish: work.wish } : {}), ...(work.tries ? { tries: work.tries } : {}) };
}

/**
 * The work ended without a film. `why`: it gave `way` to another one, a person `stopped` it, or it `failed` with `text`.
 * A trial that failed stops the trials, since the next one would fail the same way; an episode that failed says so at its
 * series, and the rest goes on.
 */
export function putBack(state, { why, text = '' }) {
    const work = state.shooting;
    state.shooting = null;
    if (!work) return;
    if (work.kind === 'trial') takeBack(state, work.series);
    if (why === 'way') {
        if (work.kind === 'episode') want(state, work);
        return;
    }
    if (why === 'stopped') state.halted = { why, at: now() };
    else if (work.kind === 'trial') state.halted = { why, text, at: now() };
    else {
        const own = state.series.find((one) => one.id === work.series);
        if (own) own.failed = { text, at: now() };
    }
}

/** At the app's start: what was being shot when it ended goes back to its place, not for ever though. */
export function recover(state) {
    const work = state.shooting;
    if (!work) return;
    if (work.kind === 'trial') putBack(state, { why: 'way' });
    else if ((work.tries ?? 0) + 1 >= TRIES) putBack(state, { why: 'failed', text: '' });
    else {
        state.shooting = null;
        want(state, { ...work, tries: (work.tries ?? 0) + 1 });
    }
}

/** Whether the story of a series has gone on after this episode: its fork cannot be chosen anew then. */
export const wentOn = (state, episode) => episodesOf(state, episode.series).some((one) => one.n > episode.n);

/** What a person did with a film. The taste reads it (pick.mjs, `SIGNS`), the trials and the count in the menu too. */
export function sign(state, id, what) {
    const episode = findEpisode(state, id);
    const signs = (episode.signs ??= {});
    if (what === 'seen') {
        signs.seen ??= now();
        state.watching = id;
        state.current = episode.series;
    } else if (what === 'ended') {
        signs.ended ??= now();
        delete signs.skipped;
    } else if (what === 'again') signs.again = now();
    else if (what === 'skipped') {
        if (!signs.ended && !signs.again) signs.skipped ??= now();
    } else throw new Error('a sign is seen, ended, again or skipped');
}

/** A series is removed. What it said of the taste stays with its record, its films and files go (state.mjs, `wipe`). */
export function drop(state, id) {
    const own = state.series.find((one) => one.id === id);
    if (!own) return [];
    own.dropped = now();
    state.queue = state.queue.filter((one) => one.series !== id);
    const gone = episodesOf(state, id);
    for (const episode of gone) {
        delete episode.file;
        episode.archived = true;
    }
    if (state.current === id) state.current = null;
    if (gone.some((one) => one.id === state.watching)) state.watching = null;
    return gone.map((one) => one.id);
}
