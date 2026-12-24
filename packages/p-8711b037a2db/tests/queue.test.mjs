// What is shot next (engine/queue.mjs) and the camera that shoots it (engine/studio.mjs). The films here are made in no
// time by a pretend camera, so whole evenings before the feed are played through: trials, taps, choices, «Стоп», a night.
//
//   node --test tests/

import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, beforeEach, test } from 'node:test';

import { pretendGateway } from './home.mjs';

const files = mkdtempSync(join(tmpdir(), 'feed-queue-'));
const gateway = await pretendGateway({ files, lang: 'en' });
Object.assign(process.env, gateway.env);
after(() => {
    gateway.close();
    rmSync(files, { recursive: true, force: true });
});
const { Cancelled } = await import('../engine/host.mjs');
const { looksHere, offer } = await import('../engine/offer.mjs');
const { AHEAD, KNOWN, another, beginSeries, beginTrial, cardOf, drop, lacks, moreTrials, nextWork, putBack, recover, rowsOf, setOf, sift, sign, tap, takeUp, unseen, want, wentOn } = await import('../engine/queue.mjs');
const { blank, currentSeries, load, save, update } = await import('../engine/state.mjs');
const { leanings } = await import('../engine/pick.mjs');
const { Studio } = await import('../engine/studio.mjs');

const LANG = 'en';
/** Stories for the table, as server.mjs lays them (`lay`). */
const lay = (state, turn = false) => {
    const count = lacks(state, { turn });
    const { cards, passed } = state.trials;
    if (count) cards.push(...offer(state, LANG, count, { cards, passed, ours: true }).map(cardOf));
};
/** A film of a series: its next episode with a fork. */
const film = (state, series, more = {}) => {
    const n = state.episodes.filter((one) => one.series === series).length + 1;
    const id = `${series}-${String(n).padStart(2, '0')}`;
    state.episodes.push({ id, series, n, title: `Episode ${n}`, file: `episodes/${id}/episode.mp4`, builtAt: new Date(Date.now() + state.episodes.length).toISOString(), choice: { q: 'Where?', a: { title: 'Here' }, b: { title: 'There' } }, chosen: null, ...more });
    return id;
};
const fresh = (seed = 'a home') => Object.assign(blank(), { introduced: true, lang: LANG, seed, trials: { on: true, set: 1, cards: [], passed: [] } });
/** The next trial of a state is shot. */
const shootTrial = (state) => {
    lay(state, true);
    const own = beginTrial(state, LANG);
    return film(state, own.id);
};

test('three stories lie on the table at once, the fourth and the fifth are chosen when their turn comes', () => {
    const state = fresh();
    lay(state);
    assert.equal(state.trials.cards.length, KNOWN);
    assert.deepEqual(rowsOf(state, LANG).map((row) => [row.n, row.state]), [[1, 'card'], [2, 'card'], [3, 'card'], [4, 'open'], [5, 'open']]);
    assert.deepEqual(rowsOf(state, LANG).map((row) => row.kind), ['unlike', 'unlike', 'unlike', 'near', 'far']);
    const known = state.trials.cards.map((card) => card.id);
    for (let i = 0; i < 3; i++) shootTrial(state);
    assert.deepEqual(setOf(state).map((one) => one.story), known, 'they are told in the order they lay');
    assert.equal(state.trials.cards.length, 0, 'the fourth waits for what the first three say');
    lay(state);
    assert.equal(state.trials.cards.length, 0);
    // The second one caught: a way was chosen and it was watched to the end.
    const caught = setOf(state)[1];
    const episode = state.episodes.find((one) => one.series === caught.id);
    sign(state, episode.id, 'seen');
    sign(state, episode.id, 'ended');
    episode.chosen = 'a';
    shootTrial(state);
    const fourth = setOf(state)[3];
    assert.equal(fourth.kind, 'near');
    assert.ok(fourth.marks.genre === caught.marks.genre || fourth.marks.tone === caught.marks.tone || fourth.marks.place === caught.marks.place, `${JSON.stringify(fourth.marks)} is not near ${JSON.stringify(caught.marks)}`);
    shootTrial(state);
    assert.equal(setOf(state)[4].kind, 'far');
    assert.deepEqual(setOf(state).map((one) => one.trial), [1, 2, 3, 4, 5]);
    assert.equal(lacks(state, { turn: true }), 0, 'the set is over');
    assert.equal(nextWork(state), null);
    moreTrials(state);
    lay(state);
    assert.deepEqual([state.trials.set, state.trials.cards.length, nextWork({ ...state, episodes: [] })?.kind], [2, 3, 'trial']);
    assert.equal(new Set([...state.series.map((one) => one.story), ...state.trials.cards.map((card) => card.id)]).size, 8, 'no story twice');
});

test('no more than two films of trials wait for a person; a tapped story goes on all the same', () => {
    const state = fresh();
    const [first, second] = [shootTrial(state), shootTrial(state)];
    assert.equal(unseen(state).length, AHEAD);
    assert.equal(nextWork(state), null);
    assert.ok(tap(state, state.trials.cards[0].id));
    assert.equal(nextWork(state).kind, 'trial');
    delete state.trials.cards[0].tapped;
    sign(state, first, 'seen');
    assert.equal(nextWork(state).kind, 'trial', 'one was watched: the third may be shot');
    assert.equal(state.watching, first);
    assert.equal(currentSeries(state).id, state.episodes[0].series);
    assert.deepEqual(unseen(state).map((one) => one.id), [second]);
});

test('a tapped story goes first, a trial that gave way comes right after the tapped ones, the numbers have no holes', () => {
    const state = fresh();
    lay(state);
    const [one, two, three] = state.trials.cards.map((card) => card.id);
    const begun = beginTrial(state, LANG);
    takeUp(state, { kind: 'trial', series: begun.id });
    assert.ok(tap(state, three));
    assert.ok(!tap(state, 'nobody knows it'));
    putBack(state, { why: 'way' });
    assert.deepEqual(state.trials.cards.map((card) => [card.id, !!card.tapped]), [[three, true], [one, false], [two, false]]);
    assert.deepEqual([state.series.length, state.shooting, state.halted], [0, null, null]);
    const again = beginTrial(state, LANG);
    assert.deepEqual([again.story, again.trial, again.tapped], [three, 1, true]);
    // A film that is there is never taken back.
    film(state, again.id);
    takeUp(state, { kind: 'trial', series: again.id });
    putBack(state, { why: 'way' });
    assert.equal(state.series.length, 1);
});

test('another set: the stories that were not begun do not come back, the one that gave way for it neither', () => {
    const state = fresh();
    lay(state);
    const before = state.trials.cards.map((card) => card.id);
    const begun = beginTrial(state, LANG);
    takeUp(state, { kind: 'trial', series: begun.id });
    another(state, [begun.story]);
    putBack(state, { why: 'way' });
    lay(state);
    const now = state.trials.cards.map((card) => card.id);
    assert.equal(now.length, 3);
    assert.ok(now.every((id) => !before.includes(id)), `${now} and ${before}`);
    for (let i = 0; i < 8; i++) {
        another(state);
        lay(state);
    }
    assert.ok(new Set(state.trials.passed).size >= 9);
});

test('an episode that is wanted goes before the trials: asked for, then chosen, and by night what waits for the night', () => {
    const state = fresh();
    const ids = ['a', 'b', 'c', 'd'].map((title) => beginSeries(state, { title, pitch: '…', look: 'ink' }).id);
    want(state, { series: ids[0], by: 'night' });
    assert.equal(nextWork(state).kind, 'trial', 'the night has not come');
    want(state, { series: ids[1], by: 'chosen' });
    want(state, { series: ids[2], by: 'chosen' });
    want(state, { series: ids[3], by: 'asked', wish: 'more rain' });
    assert.deepEqual(state.queue.map((one) => one.series), [ids[3], ids[1], ids[2], ids[0]]);
    want(state, { series: ids[2], by: 'asked' });
    assert.deepEqual(state.queue.map((one) => one.series), [ids[2], ids[3], ids[1], ids[0]], 'the last wish of a person goes first, a series is there once');
    want(state, { series: ids[3], by: 'chosen' });
    assert.deepEqual(state.queue[1], { series: ids[3], by: 'asked', wish: 'more rain' }, 'what was asked for keeps its place and its words');
    const order = [];
    for (let work = nextWork(state, { night: true }); work?.kind === 'episode'; work = nextWork(state, { night: true })) {
        takeUp(state, work);
        order.push(work.series);
        state.shooting = null;
    }
    assert.deepEqual(order, [ids[2], ids[3], ids[1], ids[0]]);
    want(state, { series: 'nobody', by: 'asked' });
    assert.deepEqual(state.queue, []);
});

test('what ends without a film: a failed trial stops the trials, a failed episode only says so, «Стоп» stops all of it', () => {
    const state = fresh();
    lay(state);
    const trial = beginTrial(state, LANG);
    takeUp(state, { kind: 'trial', series: trial.id });
    putBack(state, { why: 'failed', text: 'no room on the disk' });
    assert.deepEqual([state.halted.why, state.halted.text, state.trials.cards[0].id], ['failed', 'no room on the disk', trial.story]);
    assert.equal(nextWork(state), null);
    const own = beginSeries(state, { title: 'mine', pitch: '…', look: 'ink' });
    want(state, { series: own.id });
    assert.equal(state.halted, null, 'a new wish of a person sets it going again');
    takeUp(state, nextWork(state));
    putBack(state, { why: 'failed', text: 'the model is silent' });
    assert.equal(own.failed.text, 'the model is silent');
    assert.equal(nextWork(state).kind, 'trial', 'the trials go on');
    want(state, { series: own.id });
    assert.equal(own.failed, undefined);
    takeUp(state, nextWork(state));
    putBack(state, { why: 'stopped' });
    assert.deepEqual([nextWork(state), state.halted.why, state.queue.length, own.failed], [null, 'stopped', 0, undefined]);
});

test('a restart does not lose what was wanted, and does not begin for ever what the app does not live through', () => {
    const state = fresh();
    lay(state);
    const card = state.trials.cards[0].id;
    takeUp(state, { kind: 'trial', series: beginTrial(state, LANG).id });
    recover(state);
    assert.deepEqual([state.trials.cards[0].id, state.series.length, state.halted], [card, 0, null]);
    const own = beginSeries(state, { title: 'mine', pitch: '…', look: 'ink' });
    want(state, { series: own.id, by: 'chosen', wish: 'more rain' });
    takeUp(state, nextWork(state));
    recover(state);
    assert.deepEqual(state.queue, [{ series: own.id, by: 'chosen', wish: 'more rain', tries: 1 }]);
    takeUp(state, nextWork(state));
    recover(state);
    assert.deepEqual([state.queue, !!own.failed], [[], true]);
    recover(state);
    assert.equal(state.shooting, null);
});

test('a removed series: its films go, its place in the set stays taken, the taste keeps what it said', () => {
    const state = fresh();
    const [first] = [shootTrial(state), shootTrial(state)];
    const series = state.episodes[0].series;
    sign(state, first, 'seen');
    sign(state, first, 'ended');
    state.episodes[0].chosen = 'b';
    want(state, { series, by: 'chosen' });
    const before = JSON.stringify(leanings(state));
    assert.deepEqual(drop(state, series), [first]);
    assert.deepEqual([state.queue, state.watching, state.episodes[0].file], [[], null, undefined]);
    assert.notEqual(currentSeries(state).id, series);
    assert.equal(JSON.stringify(leanings(state)), before);
    assert.equal(setOf(state).length, 2);
    assert.equal(rowsOf(state, LANG)[0].dropped, true);
    assert.deepEqual(drop(state, 'nobody'), []);
});

test('the signs of a film: skipped is forgiven to whoever came back and watched it, a wrong one is an error', () => {
    const state = fresh();
    const id = shootTrial(state);
    sign(state, id, 'seen');
    sign(state, id, 'skipped');
    assert.ok(state.episodes[0].signs.skipped);
    assert.ok(leanings(state).some((one) => one.much < 0));
    sign(state, id, 'ended');
    assert.equal(state.episodes[0].signs.skipped, undefined);
    sign(state, id, 'skipped');
    assert.equal(state.episodes[0].signs.skipped, undefined);
    assert.ok(leanings(state).every((one) => one.much > 0));
    assert.throws(() => sign(state, id, 'loved'));
    assert.throws(() => sign(state, 'nobody-01', 'seen'));
    assert.equal(wentOn(state, state.episodes[0]), false);
    film(state, state.episodes[0].series);
    assert.equal(wentOn(state, state.episodes[0]), true);
});

test('the pictures a person wants: flat, deep, without some looks; what would leave nothing is not heard', () => {
    const state = fresh();
    const all = looksHere(state, true);
    const flat = looksHere({ ...state, picture: 'flat' }, true);
    const deep = looksHere({ ...state, picture: 'deep' }, true);
    assert.ok(flat.length && deep.length && flat.length + deep.length === all.length);
    assert.deepEqual(looksHere({ ...state, picture: 'deep' }, false), looksHere(state, false), 'a computer that draws no depth shows what it can');
    assert.ok(!looksHere({ ...state, looksOff: ['ink', 'riso'] }, true).some((look) => ['ink', 'riso'].includes(look)));
    assert.deepEqual(looksHere({ ...state, looksOff: all }, true), all);
    // The table follows: a card in a look that was switched off leaves, one that was tapped stays.
    lay(state);
    const [one, two] = state.trials.cards;
    tap(state, two.id);
    sift(state, LANG, looksHere({ ...state, looksOff: [one.look, two.look] }, false));
    assert.deepEqual(state.trials.cards.map((card) => card.id).slice(0, 1), [two.id]);
    assert.ok(!state.trials.cards.some((card) => card.id === one.id));
    sift(state, 'no such language', []);
    assert.deepEqual(state.trials.cards.map((card) => card.id), [two.id], 'the stories are there in English at least');
});

// ——— The camera ———

/** Waits until it is so. */
async function until(so, what = String(so)) {
    const started = Date.now();
    while (!so()) {
        if (Date.now() - started > 5000) throw new Error(`it never came: ${what}\n${JSON.stringify({ ...load(), invented: undefined }, null, 1).slice(0, 2500)}`);
        await new Promise((resolve) => setTimeout(resolve, 5));
    }
}

/** A studio with a pretend camera: a film is there when `hold.go(series)` says so, or at once when `hold` is null. */
function pretendStudio({ hold = null, fail = () => null, dealt = true, ...more } = {}) {
    const shot = [];
    const told = [];
    const studio = new Studio({
        lang: () => LANG,
        changed: (what) => told.push(what),
        async deal() {
            if (!dealt) return false;
            update((state) => lay(state, true));
            return load().trials.cards.length > 0;
        },
        async shoot(task, { series, wish, mode }) {
            shot.push({ series, wish, mode });
            await task.step(10, 'writing');
            if (hold) await new Promise((resolve, reject) => {
                hold.set(series, { task, resolve });
                task.signal.addEventListener('abort', () => reject(new Cancelled()));
            });
            const problem = fail(series);
            if (problem) throw new Error(problem);
            return { id: update((state) => film(state, series)), n: 1 };
        },
        ...more,
    });
    studios.push(studio);
    return { studio, shot, told };
}
const studios = [];
const start = (more = {}) => save({ ...fresh(), ...more });
/** The camera is free and the gateway knows of the end of everything. */
const rest = () => until(() => studios.every((one) => !one.lanes.shoot && !one.lanes.share && !one.turning) && [...gateway.tasks.values()].every((task) => task.status !== 'running'), 'the camera rests');
beforeEach(async () => {
    // What the last test left on its camera ends before the next one begins.
    save(blank());
    for (const one of studios) {
        one.turn = async () => null;
        one.stop();
    }
    await rest();
    studios.length = 0;
    gateway.tasks.clear();
    start();
});

test('the camera goes on by itself: two trials ahead, one more for each that was watched, a chosen way first', async () => {
    const { studio, shot } = pretendStudio();
    const begun = await studio.turn();
    assert.ok(begun.task && begun.series && begun.n === 1);
    await until(() => load().episodes.length === 2 && !studio.lanes.shoot);
    await new Promise((resolve) => setTimeout(resolve, 60));
    assert.equal(shot.length, 2, 'whoever has gone gets no third film');
    assert.ok(shot.every((one) => one.mode === 'data'));
    // The person watches the first one and chooses: its next episode goes before the third trial.
    const first = load().episodes[0];
    update((state) => {
        sign(state, first.id, 'seen');
        want(state, { series: first.series, by: 'chosen' });
    });
    await studio.turn();
    await until(() => load().episodes.length === 4 && !studio.lanes.shoot);
    assert.equal(shot[2].series, first.series);
    assert.equal(shot[2].mode, undefined, 'the feed’s own way for a series');
    assert.equal(load().episodes[2].n, 2);
    assert.equal(setOf(load()).length, 3);
    assert.equal(load().shooting, null);
    await rest();
    assert.ok([...gateway.tasks.values()].every((task) => task.status === 'done'));
});

test('a film that is ready is told of, and the next one does not wait for the words', async () => {
    // What the server says of a film takes its time, may fail, and gives nothing back.
    const ways = [() => undefined, () => new Promise(() => {}), async () => { throw new Error('nobody to say it'); }, () => { throw new Error('at once'); }];
    for (const way of ways) {
        start();
        const heard = [];
        const { studio } = pretendStudio({ ready: (done, about) => (heard.push([done.n, about.n, !!about.trial]), way()) });
        await studio.turn();
        await until(() => load().episodes.length === 2 && heard.length === 2, String(way));
        assert.deepEqual(heard, [[1, 1, true], [1, 1, true]]);
        await rest();
    }
});

test('a tapped story takes the camera from a trial, not from one that is nearly ready', async () => {
    const hold = new Map();
    const { studio } = pretendStudio({ hold });
    await studio.turn();
    await until(() => hold.size === 1);
    const running = () => studio.lanes.shoot?.story;
    const first = running();
    const third = load().trials.cards.at(-1).id;
    update((state) => void tap(state, third));
    assert.equal(studio.giveWay(), true);
    await until(() => running() === third && hold.size === 2, 'the tapped one is shot');
    assert.equal(load().trials.cards[0].id, first, 'the first one is next');
    assert.equal(load().halted, null);
    // Now it is nearly ready: the next tap waits.
    const now = [...hold.values()].at(-1);
    await now.task.step(80, 'drawing');
    const other = load().trials.cards.at(-1).id;
    update((state) => void tap(state, other));
    assert.equal(studio.giveWay(), false);
    now.resolve();
    await until(() => running() === other, 'then the other one');
    assert.equal(load().episodes.length, 1);
    assert.equal(studio.stop(), studio.lanes.shoot.title);
    await until(() => !studio.lanes.shoot);
    assert.equal(load().halted.why, 'stopped');
    assert.equal(await studio.turn(), null, 'after «Стоп» nothing begins by itself');
});

test('another choice at the fork: the next episode is begun anew for it', async () => {
    const hold = new Map();
    const { studio, shot } = pretendStudio({ hold });
    start({ trials: { on: false, set: 1, cards: [], passed: [] } });
    const series = update((state) => {
        const own = beginSeries(state, { title: 'mine', pitch: '…', look: 'ink' });
        film(state, own.id, { chosen: 'a' });
        want(state, { series: own.id, by: 'chosen', wish: 'more rain' });
        return own.id;
    });
    await studio.turn();
    await until(() => hold.size === 1);
    assert.equal(studio.letGo('nobody'), false);
    hold.clear();
    assert.equal(studio.letGo(series), true);
    await until(() => shot.length === 2 && hold.size === 1);
    assert.deepEqual(shot.map((one) => [one.series, one.wish]), [[series, 'more rain'], [series, 'more rain']]);
    hold.get(series).resolve();
    await until(() => load().episodes.length === 2 && !studio.lanes.shoot);
    assert.deepEqual([load().queue, load().halted, load().series[0].failed], [[], null, undefined]);
});

test('failures: a trial that fails stops the trials, an episode that fails lets the others go on', async () => {
    let broken = true;
    const { studio, told } = pretendStudio({ fail: () => (broken ? 'the picture cannot be drawn' : null) });
    await studio.turn();
    await until(() => load().halted);
    assert.deepEqual([load().halted.why, load().halted.text, load().series.length], ['failed', 'the picture cannot be drawn', 0]);
    await rest();
    assert.equal([...gateway.tasks.values()].at(-1).status, 'failed');
    broken = false;
    update((state) => void (state.halted = null));
    await studio.turn();
    await until(() => load().episodes.length === 2);
    await rest();
    studio.turn = async () => null;
    const { studio: other } = pretendStudio({ fail: (series) => (series.startsWith('mine') ? 'the model is silent' : null) });
    update((state) => {
        sign(state, state.episodes[0].id, 'seen');
        want(state, { series: beginSeries(state, { title: 'mine', pitch: '…', look: 'ink' }).id });
    });
    await other.turn();
    await until(() => load().episodes.length === 3 && !other.lanes.shoot);
    assert.equal(load().series.find((one) => one.id === 'mine').failed.text, 'the model is silent');
    assert.ok(told.includes('started') && told.includes('ended'));
});

test('nothing left to tell: the feed says so and waits', async () => {
    const { studio, told } = pretendStudio({ dealt: false });
    assert.equal(await studio.turn(), null);
    assert.equal(load().halted.why, 'dry');
    assert.ok(told.includes('halted'));
});

test('the night: what waited for it is shot, one after another, and then it is over', async () => {
    const { studio, shot } = pretendStudio();
    start({ trials: { on: false, set: 1, cards: [], passed: [] } });
    const ids = update((state) => ['one', 'two'].map((title) => {
        const { id } = beginSeries(state, { title, pitch: '…', look: 'ink' });
        film(state, id, { chosen: 'b' });
        want(state, { series: id, by: 'night' });
        return id;
    }));
    assert.equal(await studio.turn(), null);
    await studio.turn({ night: true });
    await until(() => load().episodes.length === 4 && !studio.lanes.shoot);
    assert.deepEqual(shot.map((one) => one.series), ids);
    await until(() => !studio.night);
});

test('«Стоп» in the very first moment, before the gateway has taken the task, is not lost', async () => {
    const { studio, shot } = pretendStudio();
    const begun = studio.turn();
    while (!studio.lanes.shoot) await Promise.resolve();
    assert.equal(studio.tasks.shoot, null);
    assert.equal(studio.stop(), studio.lanes.shoot.title);
    await begun;
    await rest();
    assert.deepEqual([load().halted.why, load().episodes.length, shot.length], ['stopped', 0, 1]);
});

test('the desk for sending works beside the camera, and a second work on a lane says what is going on', async () => {
    const hold = new Map();
    const { studio } = pretendStudio({ hold });
    await studio.turn();
    await until(() => hold.size === 1);
    let sent = null;
    const share = await studio.work('share', 'A card', 'Drawing', () => new Promise((resolve) => (sent = resolve)));
    assert.ok(share.task);
    assert.deepEqual(await studio.work('share', 'Another', 'Drawing', async () => null), { busy: 'A card', lane: 'share' });
    assert.deepEqual(await studio.work('revoice', 'Voice again', 'Voicing', async () => null), { busy: studio.lanes.shoot.title, lane: 'shoot' });
    await until(() => sent);
    sent('done');
    await until(() => !studio.lanes.share);
    assert.ok(studio.lanes.shoot, 'the camera did not notice');
    studio.stop('shoot');
    await until(() => !studio.lanes.shoot);
    assert.equal(studio.stop(), null);
});
