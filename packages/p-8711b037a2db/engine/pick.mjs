// What to offer next. Variety is made by rule, not by asking a model: every story has marks (genre, tone, place…), and
// code picks by them. The first three are as unlike as they can be, the fourth is near what caught most, the fifth is
// far from everything seen; later of every five three are near the taste, one is beside it, one is far. The same seed
// gives the same choice, so all of it is tested (tests/pick.test.mjs).

/** How much a mark weighs when two stories are compared. */
export const MARKS = { genre: 3, tone: 3, place: 2, look: 2, hero: 1, drive: 1, tempo: 1, reads: 0.5 };
const WHOLE = Object.values(MARKS).reduce((sum, one) => sum + one, 0);
/** What kind of a pick each place in a round of five is, after the first five. */
const ROUND = ['near', 'beside', 'near', 'far', 'near'];

/** What kind of a pick the trial number `place` (from 0) is: the first three unlike, then one near and one far, then rounds. */
export const kindAt = (place) => (place < 3 ? 'unlike' : place === 3 ? 'near' : place === 4 ? 'far' : ROUND[(place - 5) % ROUND.length]);

/** Numbers from 0 to 1 that repeat for the same seed (mulberry32 over a hash of the word). */
export function dice(seed) {
    let h = 2166136261;
    for (const char of String(seed)) h = Math.imul(h ^ char.codePointAt(0), 16777619);
    return () => {
        h = (h + 0x6d2b79f5) | 0;
        let t = Math.imul(h ^ (h >>> 15), 1 | h);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/** How alike two stories are, 0…1: by the marks both have. */
export function alike(a, b) {
    let sum = 0;
    for (const [mark, weight] of Object.entries(MARKS)) if (a[mark] && a[mark] === b[mark]) sum += weight;
    return sum / WHOLE;
}

/** How much the taste is for a story: the sum of what is known about its marks, those that weigh more count more. */
export function liking(story, taste) {
    let sum = 0;
    for (const [mark, weight] of Object.entries(MARKS)) sum += weight * (taste[mark]?.[story[mark]] ?? 0);
    return sum / WHOLE;
}

/** One of the best, by chance: whoever is within `slack` of the top. */
function oneOfBest(list, score, chance, slack) {
    const scored = list.map((one) => [one, score(one)]);
    const top = Math.max(...scored.map(([, value]) => value));
    const best = scored.filter(([, value]) => value >= top - slack);
    return best[Math.floor(chance() * best.length)][0];
}

/** Every story with every look it can have, flat: `{ id, look, …marks }`. */
function variants(stories, seen) {
    const told = new Set(seen.map((one) => one.id));
    const fresh = stories.filter((story) => !told.has(story.id));
    return fresh.flatMap((story) => story.looks.map((look, rank) => ({ ...story, look, rank })));
}

/** The strictest of the rules that still leaves somebody: rules go from the least important one off. */
function strict(list, rules) {
    for (let drop = 0; drop <= rules.length; drop++) {
        const left = list.filter((one) => rules.slice(drop).every((rule) => rule(one)));
        if (left.length) return left;
    }
    return [];
}

/**
 * The next story: `seen` are the ones already told or offered, oldest first (each `{ id, look, …marks, scenes }`),
 * `taste` is `{ genre: { comedy: 0.8 }, … }` from −1 to 1, `chance` is dice(). The answer is `{ id, look, kind, … }` or
 * null when there is nobody left. `ours` prefers stories with a script of ours: the first five need no model then.
 * `alive` are the looks like life, those that are drawn soonest first. They take minutes, so the first two films are never
 * of them: a person sees something within half a minute. The third is, or nobody would know there are such; of the first
 * five there are two at most.
 * `place` is the number of the trial, from 0: a story of one's own is seen, but it is no trial.
 */
export function pick({ stories, seen = [], taste = {}, chance, ours = false, alive = [], place = seen.length }) {
    const list = variants(stories, seen);
    if (!list.length) return null;
    const n = place;
    const last = seen.at(-1);
    const known = Object.values(taste).some((values) => Object.values(values).some((value) => value > 0));
    let kind = kindAt(n);
    // Nothing caught yet: there is nothing to be near to, so go on being unlike.
    if (!known && (kind === 'near' || kind === 'beside')) kind = 'unlike';
    const lately = new Set(seen.slice(-10).flatMap((one) => one.scenes ?? []));
    const differs = (mark, among) => (one) => among.every((old) => old[mark] !== one[mark]);
    const lively = (one) => alive.includes(one.look);
    const room = n < 2 ? 0 : n < 5 ? 2 - seen.slice(-n).filter(lively).length : Infinity;
    const always = [
        // From the least important to the most: the first ones are given up first.
        (one) => !(one.scenes ?? []).some((scene) => lately.has(scene)),
        ...(ours && list.some((one) => one.script) ? [(one) => one.script] : []),
        // Who wants only such looks gets them from the first film on.
        ...(room <= 0 && list.some((one) => !lively(one)) ? [(one) => !lively(one)] : []),
        differs('look', last ? [last] : []),
        differs('genre', last ? [last] : []),
        // Nobody starts with a horror: it is loved or it drives away.
        (one) => n > 0 || one.genre !== 'horror',
    ];
    // The story's own first look is the best for it; a later one costs a little.
    const own = (one) => -0.02 * one.rank;
    const apart = (one, among) => -Math.max(0, ...among.map((old) => alike(one, old)));

    if (kind === 'unlike') {
        const among = n < 3 ? seen : seen.slice(-4);
        const shown = n !== 2 || !alive.length || seen.some(lively);
        const left = strict(list, [differs('tempo', among.slice(-1)), always[0], differs('place', among), differs('look', among), (one) => shown || lively(one), differs('tone', among), differs('genre', among), ...always.slice(1)]);
        const soon = (one) => (shown ? 0 : -0.04 * alive.indexOf(one.look));
        return { ...oneOfBest(left, (one) => apart(one, among) + own(one) + soon(one), chance, 0.08), kind };
    }
    if (kind === 'far') {
        const loved = seen.filter((one) => liking(one, taste) > 0);
        const left = strict(list, [differs('place', seen.slice(-5)), always[0], differs('tone', seen.slice(-5)), differs('genre', seen.slice(-5)), ...always.slice(1)]);
        return { ...oneOfBest(left, (one) => apart(one, seen.slice(-5)) + 0.5 * apart(one, loved) + own(one), chance, 0.05), kind };
    }
    if (kind === 'beside') {
        // Something of what is liked and a genre not tried yet.
        const tried = new Set(seen.slice(-10).map((one) => one.genre));
        const left = strict(list, [always[0], (one) => !tried.has(one.genre), ...always.slice(1)]);
        return { ...oneOfBest(left, (one) => liking(one, { ...taste, genre: {} }) + own(one), chance, 0.03), kind };
    }
    const left = strict(list, always);
    return { ...oneOfBest(left, (one) => liking(one, taste) + own(one), chance, 0.04), kind };
}

/** Several at once, each knowing of those before it: the five cards. */
export function picks(count, { stories, seen = [], taste = {}, seed, ours, alive, place = seen.length }) {
    const out = [];
    for (let i = 0; i < count; i++) {
        const next = pick({ stories, seen: [...seen, ...out], taste, chance: dice(`${seed} ${seen.length + i}`), ours, alive, place: place + i });
        if (!next) break;
        out.push(next);
    }
    return out;
}

/** What each sign says, strongest first: what a person does says more than what they press. */
export const SIGNS = { chose: 3, asked: 3, again: 2, ended: 1.5, tapped: 1, liked: 2, disliked: -3, skipped: -2.5 };

/** What was said about the taste before `since` is forgotten: `*` for everything, `genre:comedy` for one mark. */
export const forgotten = (state, mark, value) => [state.forgot?.['*'], state.forgot?.[`${mark}:${value}`]].filter(Boolean).sort().at(-1) ?? null;

/**
 * The taste out of the feed itself: `state` is feed.json. Every episode gives its signs to the marks of its series; the
 * older a series, the less it says. A mark that was seen once and liked is not yet a taste: values are pulled to zero
 * until there is more of it.
 */
export function tasteOf(state) {
    const totals = {};
    const series = state.series ?? [];
    series.forEach((one, index) => {
        const marks = { ...one.marks, look: one.look };
        const mine = (state.episodes ?? []).filter((episode) => episode.series === one.id);
        const fresh = 0.9 ** (series.length - 1 - index);
        for (const mark of Object.keys(MARKS)) {
            if (!marks[mark]) continue;
            const since = forgotten(state, mark, marks[mark]);
            const counted = since ? mine.filter((episode) => (episode.builtAt ?? '') > since) : mine;
            if (!counted.length) continue;
            let sum = 0;
            for (const episode of counted) {
                if (episode.chosen) sum += SIGNS.chose;
                if (episode.n > 1) sum += SIGNS.asked;
                if (episode.rating === 'like') sum += SIGNS.liked;
                if (episode.rating === 'dislike') sum += SIGNS.disliked;
                for (const sign of ['again', 'ended', 'skipped']) if (episode.signs?.[sign]) sum += SIGNS[sign];
            }
            if (one.tapped && !since) sum += SIGNS.tapped;
            const of = ((totals[mark] ??= {})[marks[mark]] ??= { sum: 0, times: 0 });
            of.sum += Math.max(-1, Math.min(1, sum / 5)) * fresh;
            of.times += fresh;
        }
    });
    return Object.fromEntries(Object.entries(totals).map(([mark, values]) => [mark, Object.fromEntries(Object.entries(values).map(([value, { sum, times }]) => [value, sum / (times + 0.5)]))]));
}

/** From here on a mark says something of the taste, for or against. */
const TOLD = 0.15;

/** What the taste is for and what it is against among some marks, the strongest first: `[{ mark, value, much }]`. */
export function leanings(state, marks = ['genre', 'tone', 'look']) {
    const taste = tasteOf(state);
    return marks
        .flatMap((mark) => Object.entries(taste[mark] ?? {}).map(([value, much]) => ({ mark, value, much })))
        .filter(({ much }) => Math.abs(much) >= TOLD)
        .sort((a, b) => Math.abs(b.much) - Math.abs(a.much));
}
