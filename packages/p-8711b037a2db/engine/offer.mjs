// The stories a person is offered: the rule of pick.mjs over the skill's stories, for this home. Nothing is stored but
// the home's seed: the same feed gives the same cards, so what was shown is what is begun, and a new series or a new
// sign of the taste changes them by itself.

import { randomUUID } from 'node:crypto';

import { inventions } from './parts.mjs';
import { dice, picks, tasteOf } from './pick.mjs';
import { genreTitle, isDeep, looks, scenesFor, storiesIn, storyOf } from './skill.mjs';

/** The trials go by five. While the feed is getting to know a person they have a text of ours: they need no model. */
export const TRIALS = 5;

const MARKS = ['genre', 'tone', 'place', 'hero', 'drive', 'tempo', 'reads', 'scenes'];
export const marksOf = (story) => (story ? Object.fromEntries(MARKS.filter((mark) => story[mark]).map((mark) => [mark, story[mark]])) : {});

/** The series already begun, oldest first, in the form pick() compares: a story keeps its marks when the skill changes. */
function seen(state) {
    return state.series.map((one) => {
        const story = one.story ? storyOf(one.story) : null;
        return { id: story?.id ?? one.story ?? one.id, look: one.look, ...marksOf(story), ...one.marks };
    });
}

/** How many trials were begun: a person's own story is no trial, and it does not move the round of five. */
export const trialsBegun = (state) => state.series.filter((one) => one.story || one.trial).length;

/** Every story of a language: ours, and those invented in this home when ours ran out. */
export function storiesFor(state, lang) {
    const invented = (state.invented?.[lang] ?? []).map((one) => ({ ...one, genreTitle: genreTitle(one.genre, lang), script: false }));
    return [...storiesIn(lang), ...invented];
}

/** The looks with depth, those that are drawn soonest first: from two to six seconds for a second of film on one Mac. */
const SOONEST = ['station', 'tape', 'island', 'night', 'puppet'];
/** A look's place in that row; a newer one goes last. */
const soonness = (look) => (SOONEST.indexOf(look) + 1 || SOONEST.length + 1);

/** A story nobody has seen before may need any scene: a look with depth is for it once so many scenes have a place. */
const ENOUGH = 10;

/**
 * The looks that may be chosen by themselves: those with depth only where this computer draws them (`deep`), and never
 * for the director, who writes code. `any`: for a story that may happen anywhere. A person may want only flat pictures or
 * only those with depth (`picture`) and switch looks off (`looksOff`); what would leave none is not heard.
 */
export function looksHere(state, deep, any = false) {
    const able = Object.keys(looks()).filter((look) => !isDeep(look) || (deep && state.mode !== 'director' && (!any || scenesFor(look).length >= ENOUGH)));
    const wanted = able.filter((look) => !state.looksOff?.includes(look));
    const kind = wanted.filter((look) => (state.picture === 'flat' ? !isDeep(look) : state.picture === 'deep' ? isDeep(look) : true));
    return kind.length ? kind : wanted.length ? wanted : able;
}

/** Stories with only those of their looks that may be here; a story that has none of them keeps out. */
const within = (stories, here) => stories.map((story) => ({ ...story, looks: story.looks.filter((look) => here.includes(look)) })).filter((story) => story.looks.length);

/**
 * `count` stories to offer in a language: `{ id, title, pitch, genre, genreTitle, look, kind, script, … }`. `deep`: this
 * computer draws the looks with depth (render.mjs, depthReady). `ours`: only a story with a text of ours will do, for there
 * is no model. `cards` lie on the table already and are not begun yet (queue.mjs); `passed` were put aside.
 */
export function offer(state, lang, count = TRIALS, { deep = false, ours = false, cards = [], passed = [] } = {}) {
    const before = [...seen(state), ...cards.map((card) => ({ ...marksOf(storyOf(card.id)), ...card.marks, id: card.id, look: card.look }))];
    const place = trialsBegun(state) + cards.length;
    const here = looksHere(state, deep);
    const alive = here.filter((look) => looks()[look].depth === 'life').sort((a, b) => soonness(a) - soonness(b));
    const stories = within(storiesFor(state, lang), here).filter((story) => !passed.includes(story.id) && (!ours || story.script));
    const seed = `${state.seed ?? ''}${passed.length ? ` but ${passed.length}` : ''}`;
    return picks(count, { stories, seen: before, taste: tasteOf(state), seed, ours: place < TRIALS, alive, place });
}

/** What the model is asked to write beginnings for: combinations of the skill's parts, chosen by the same rule. */
export function toInvent(state, lang, count = TRIALS, { deep = false } = {}) {
    const before = seen(state);
    const seed = `${state.seed ?? ''} ${before.length} ${(state.invented?.[lang] ?? []).length}`;
    return picks(count, { stories: within(inventions(240, seed), looksHere(state, deep)), seen: before, taste: tasteOf(state), seed, place: Math.max(TRIALS, trialsBegun(state)) });
}

/** The look of a story that is begun: the one its card showed, else the best of its own that does not repeat the last. */
export function lookFor(state, lang, id, { deep = false } = {}) {
    const shown = offer(state, lang, TRIALS, { deep }).find((one) => one.id === id);
    if (shown) return shown.look;
    const last = state.series.at(-1)?.look;
    const here = looksHere(state, deep);
    const own = (storyOf(id)?.looks ?? (state.invented?.[lang] ?? []).find((one) => one.id === id)?.looks ?? []).filter((look) => here.includes(look));
    return own.find((look) => look !== last) ?? own[0] ?? null;
}

/** The look of a person's own story: any but the last two, those the taste is for first. */
export function lookForOwn(state, looks) {
    const last = state.series.slice(-2).map((one) => one.look);
    const taste = tasteOf(state).look ?? {};
    const chance = dice(`${state.seed ?? ''} own ${state.series.length}`);
    const free = looks.filter((look) => !last.includes(look));
    return [...(free.length ? free : looks)].map((look) => [look, (taste[look] ?? 0) + 0.6 * chance()]).sort((a, b) => b[1] - a[1])[0][0];
}

/** A home's own seed, once. */
export function seeded(state) {
    state.seed ??= randomUUID();
    return state;
}
