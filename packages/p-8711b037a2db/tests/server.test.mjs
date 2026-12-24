// The app itself in a pretend home (home.mjs): the cards of the stories, the taste, new stories when ours run out.
// Nothing is drawn here, so neither Remotion nor a voice is needed. Whole episodes: tests/whole.mjs, tests/shoot.mjs.
//
//   node --test tests/

import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { storiesFor } from '../engine/offer.mjs';
import { looks, storyIndex } from '../engine/skill.mjs';
import { pretendHome } from './home.mjs';

const app = join(dirname(fileURLToPath(import.meta.url)), '..');
const stories = storyIndex();

/** A home with this feed.json for the time of one test. */
async function inHome(options, state, use) {
    const files = mkdtempSync(join(tmpdir(), 'feed-home-'));
    if (state) {
        mkdirSync(files, { recursive: true });
        writeFileSync(join(files, 'feed.json'), JSON.stringify(state));
    }
    const home = await pretendHome({ app, files, ...options });
    try {
        await use(home, () => JSON.parse(readFileSync(join(files, 'feed.json'), 'utf8')));
    } finally {
        await home.stop();
        rmSync(files, { recursive: true, force: true });
    }
}

/** A series begun from our story, as intro() leaves it. */
const begun = (id, i = 0) => {
    const story = stories.find((one) => one.id === id);
    return { id: `s${i}`, title: id, story: id, pitch: '…', look: story.looks[0], direction: story.genre, marks: story, startedAt: '2026-12-01T00:00:00Z' };
};

/** «Стоп» was pressed in this home: the stories lie on the table, the camera waits, so nothing is drawn here. */
const STOPPED = { halted: { why: 'stopped', at: '2026-12-01T00:00:00Z' } };
const cardsOf = (status) => status.trials.rows.filter((row) => row.state === 'card');
/** Asks for the state until it is so. */
async function until(home, so) {
    for (let i = 0; i < 100; i++) {
        const status = await home.call('status');
        if (so(status)) return status;
        await new Promise((resolve) => setTimeout(resolve, 50));
    }
    throw new Error(`it never came: ${so}`);
}
/** An episode of a series as the engine leaves it, with a fork. */
const episodeOf = (series, n, more = {}) => ({ id: `${series}-0${n}`, series, n, title: `Episode ${n}`, logline: 'x', look: 'glass', direction: 'mystery', file: `episodes/${series}-0${n}/episode.mp4`, builtAt: `2026-12-0${n}T00:00:00Z`, choice: { q: 'WHERE?', a: { title: 'Here' }, b: { title: 'There' } }, chosen: null, reasons: [], ...more });

test('the first opening asks nothing: three unlike stories and two places, in the language of the home', async () => {
    for (const lang of ['ru', 'en']) {
        await inHome({ lang }, { seed: 'a home', ...STOPPED }, async (home, state) => {
            const before = await home.call('status');
            assert.deepEqual([before.introduced, before.trials.on, before.lang], [false, false, lang]);
            const status = await home.call('open');
            assert.deepEqual([status.introduced, status.trials.on, status.lang, status.pace, status.mode], [true, true, lang, 'now', 'data']);
            assert.deepEqual(status.trials.rows.map((row) => row.state), ['card', 'card', 'card', 'open', 'open']);
            const cards = cardsOf(status);
            for (const card of cards) {
                assert.ok(card.title && card.pitch && card.genre && card.lookTitle, JSON.stringify(card));
                assert.equal(/[а-я]/i.test(card.title + card.pitch + card.genre + card.lookTitle), lang === 'ru', `${lang}: ${card.title}, ${card.genre}, ${card.lookTitle}`);
                assert.ok(readFileSync(join(app, card.frame)).length > 1000, card.frame);
            }
            assert.equal(new Set(cards.map((card) => card.look)).size, 3);
            assert.deepEqual((await home.call('open')).trials, status.trials, 'the same ones when it is opened again');
            assert.match(state().seed, /^a home$/);
            assert.ok(!home.letters.some((one) => one.name === 'system/brain write'), 'the first stories ask nobody');
        });
    }
});

test('a home without a number of its own gets one, and only once', async () => {
    await inHome({ lang: 'en' }, STOPPED, async (home, state) => {
        await home.call('open');
        const { seed } = state();
        assert.match(seed, /^[0-9a-f-]{36}$/);
        await home.call('open');
        assert.equal(state().seed, seed);
    });
});

test('an old feed goes on: its films are no news, no trials begin by themselves, the pace stays as it was', async () => {
    const old = { schema: 1, introduced: true, lang: 'ru', ahead: false, series: [{ id: 'start', title: 'Сторож', pitch: '…', look: 'glass', direction: 'мистика' }], current: 'start', episodes: [{ id: 'start-01', series: 'start', n: 1, title: 'Не открывать', logline: 'Рация', look: 'glass', direction: 'мистика', rating: 'like', reasons: [], file: 'episodes/start-01/episode.mp4' }], events: [] };
    await inHome({ lang: 'ru' }, old, async (home) => {
        const status = await home.call('open');
        assert.deepEqual([status.trials.on, status.series.length, status.pace, status.lanes.shoot], [false, 1, 'ask', null]);
        assert.equal(status.looks.length, Object.keys(looks()).length);
        assert.deepEqual(home.badges, [0]);
        // It was shot before episodes had a name and a picture of the story: its picture is the last one of the film.
        assert.deepEqual([status.episodes[0].name, status.episodes[0].still], [null, status.episodes[0].poster]);
        assert.ok(status.knows.drawn.some((one) => one.key === 'look:glass'), JSON.stringify(status.knows));
        await home.call('forget', { what: 'all' });
        const { knows } = await home.call('status');
        assert.deepEqual(knows, { drawn: [], away: [], wishes: [], said: [] });
    });
});

test('what a person said of an episode is apart from the notes of the engine, and each word can be forgotten', async () => {
    const old = {
        schema: 1, introduced: true, lang: 'en', series: [{ id: 'start', title: 'The Watchman', pitch: '…', look: 'glass', direction: 'mystery' }], current: 'start', events: [],
        episodes: [episodeOf('start', 1, { rating: 'like', note: 'more of the dog' }), episodeOf('start', 2, { rating: 'like', note: 'The director failed twice — this episode was shot in normal mode.' }), episodeOf('start', 3, { note: 'Silent draft: no voices.' })],
    };
    await inHome({ lang: 'en' }, old, async (home) => {
        const before = await home.call('status');
        assert.deepEqual(before.episodes.map((one) => [one.said, one.note]), [['more of the dog', null], [null, old.episodes[1].note], [null, old.episodes[2].note]]);
        await home.call('rate', { id: 'start-03', value: 'dislike', note: 'the door never opened' });
        const after = await home.call('status');
        assert.deepEqual([after.episodes[2].said, after.episodes[2].note], ['the door never opened', 'Silent draft: no voices.']);
        assert.deepEqual(after.knows.said.map((one) => [one.key, one.text, one.rating]), [['said:start-01', 'more of the dog', 'like'], ['said:start-03', 'the door never opened', 'dislike']]);
        await home.call('forget', { what: 'said:start-01' });
        assert.deepEqual((await home.call('status')).knows.said.map((one) => one.key), ['said:start-03']);
        await home.call('forget', { what: 'ratings' });
        const gone = await home.call('status');
        assert.deepEqual(gone.episodes.map((one) => one.said), [null, null, null]);
        assert.ok(gone.episodes[1].note, 'the note of the engine stays');
    });
});

test('a mark is put and taken back, as if nothing had been said', async () => {
    const seen = { schema: 1, introduced: true, lang: 'en', series: [{ id: 'start', title: 'The Watchman', pitch: '…', look: 'glass', direction: 'mystery' }], current: 'start', events: [], episodes: [episodeOf('start', 1)] };
    await inHome({ lang: 'en' }, seen, async (home, state) => {
        const before = (await home.call('status')).knows;
        await home.call('rate', { id: 'start-01', value: 'dislike', reasons: ['скучно'], note: 'too slow' });
        const [said] = (await home.call('status')).episodes;
        assert.deepEqual([said.rating, said.reasons, said.said], ['dislike', ['скучно'], 'too slow']);
        await home.call('rate', { id: 'start-01', value: null });
        const after = await home.call('status');
        assert.deepEqual([after.episodes[0].rating, after.episodes[0].reasons, after.episodes[0].said], [null, [], null]);
        assert.deepEqual([after.knows, state().events], [before, []]);
        await assert.rejects(home.call('rate', { id: 'start-01', value: 'so-so' }), /like or dislike/);
    });
});

test('when ours have run out the model writes new beginnings, and they stay', async () => {
    const state = { seed: 'a home', introduced: true, lang: 'en', series: stories.slice(0, -1).map((one, i) => begun(one.id, i)), episodes: [], events: [], trials: { on: true, set: 1, cards: [], passed: [] }, schema: 3, ...STOPPED };
    const asked = [];
    const think = (input) => {
        asked.push(input);
        const ids = [...input.prompt.matchAll(/id (new-[0-9a-f]+):/g)].map((one) => one[1]);
        return {
            json: {
                stories: [
                    ...ids.map((id, i) => ({ id, title: `Beginning ${i + 1}`, pitch: `Somebody finds the ${i + 1}th door of a house that has only one.` })),
                    { id: 'new-0000000000', title: 'Nobody asked', pitch: 'This one was not asked for, so it is left out.' },
                ],
            },
        };
    };
    await inHome({ lang: 'en', think }, state, async (home, now) => {
        await home.call('open');
        const cards = cardsOf(await until(home, (status) => cardsOf(status).length === 3));
        assert.equal(asked.length, 1);
        assert.ok(asked[0].json && asked[0].system.includes('title'), 'the rules of beginnings');
        const invented = now().invented.en;
        assert.equal(invented.length, 5);
        assert.ok(invented.every((one) => one.genre && one.scenes.length && one.parts.law));
        assert.ok(cards.some((card) => card.title.startsWith('Beginning')));
        assert.deepEqual(cardsOf(await home.call('open')), cards, 'the same cards again');
        assert.equal(asked.length, 1, 'and the model is not asked again');
    });
});

test('without a model it offers what is left, and those that were put aside come back', async () => {
    // Without a model only the stories with a text of ours can be told.
    const [left, aside] = storiesFor({ invented: {} }, 'en').filter((one) => one.script).map((one) => one.id);
    const state = { seed: 'a home', introduced: true, lang: 'en', series: stories.filter((one) => ![left, aside].includes(one.id)).map((one, i) => begun(one.id, i)), episodes: [], events: [], trials: { on: true, set: 1, cards: [], passed: [aside] }, schema: 3, ...STOPPED };
    await inHome({ lang: 'en' }, state, async (home) => {
        await home.call('open');
        const cards = cardsOf(await until(home, (status) => cardsOf(status).length === 2));
        assert.deepEqual(cards.map((card) => card.story), [left, aside]);
    });
});

test('a choice at the fork: what comes of it depends on the pace, on the model and on the season', async () => {
    const series = [begun('kompas'), { ...begun('kompas', 1), story: null }];
    const state = { schema: 3, seed: 'a home', introduced: true, lang: 'en', series, current: 's0', episodes: [episodeOf('s0', 1), episodeOf('s0', 2), episodeOf('s1', 7)], events: [], ahead: false };
    await inHome({ lang: 'en' }, state, async (home, now) => {
        assert.deepEqual(await home.call('choose', { id: 's0-01', value: 'a' }), { ok: false, then: 'past' });
        assert.equal(now().episodes[0].chosen, null, 'the story has gone on: nothing changes');
        assert.deepEqual(await home.call('choose', { id: 's0-02', value: 'a' }), { ok: true, then: 'ask' });
        assert.deepEqual(await home.call('choose', { id: 's1-07', value: 'b' }), { ok: true, then: 'season' });
        await home.call('configure', { pace: 'now' });
        assert.deepEqual(await home.call('choose', { id: 's0-02', value: 'b' }), { ok: true, then: 'model' }, 'nobody would write it');
        assert.deepEqual([now().episodes[1].chosen, now().queue], ['b', []]);
        await assert.rejects(home.call('choose', { id: 's0-02', value: 'c' }));
    });
    await inHome({ lang: 'en', think: () => ({}) }, state, async (home, now) => {
        assert.equal((await home.call('configure', { pace: 'night' })).pace, 'night');
        assert.deepEqual(await home.call('choose', { id: 's0-02', value: 'a' }), { ok: true, then: 'night' });
        assert.deepEqual([now().queue, now().shooting], [[{ series: 's0', by: 'night' }], null]);
        // By voice the pace is said in two words, and the last one counts; what waited for the night is let go.
        assert.equal((await home.call('command', { text: 'not by morning' })).did, 'night');
        assert.deepEqual([now().queue, (await home.call('status')).pace], [[], 'ask']);
    });
});

test('what was watched is known: the count in the menu, the series on the screen, the wish for its next episode', async () => {
    const state = { schema: 3, seed: 'a home', introduced: true, lang: 'en', series: [begun('kompas'), begun('night-hunter', 1)], current: 's1', episodes: [episodeOf('s0', 1), episodeOf('s1', 1)], events: [] };
    await inHome({ lang: 'en' }, state, async (home, now) => {
        await until(home, () => home.badges.length === 1);
        assert.deepEqual(home.badges, [2]);
        await home.call('sign', { id: 's0-01', what: 'seen' });
        await home.call('sign', { id: 's0-01', what: 'seen' });
        await home.call('sign', { id: 's0-01', what: 'ended' });
        const status = await until(home, () => home.badges.length === 2);
        assert.deepEqual(home.badges, [2, 1]);
        assert.deepEqual([status.current, status.watching], ['s0', 's0-01']);
        assert.deepEqual(status.episodes.map((one) => [one.id, one.seen, one.ended]), [['s0-01', true, true], ['s1-01', false, false]]);
        await home.call('wish', { text: 'more rain', id: 's1-01' });
        assert.deepEqual(now().series.map((one) => one.wish ?? null), [null, 'more rain']);
        assert.deepEqual((await home.call('status')).knows.wishes, [{ key: 'wish:more rain', text: 'more rain' }]);
        await assert.rejects(home.call('sign', { id: 'x', what: 'seen' }), /no episode x/);
    });
});

test('a removed series takes its files along, and the settings hear only what there is', async () => {
    const state = { schema: 3, seed: 'a home', introduced: true, lang: 'en', series: [begun('kompas'), begun('night-hunter', 1)], current: 's0', episodes: [episodeOf('s0', 1), episodeOf('s1', 1)], events: [] };
    await inHome({ lang: 'en' }, state, async (home, now) => {
        for (const id of ['s0', 's1']) {
            mkdirSync(join(home.files, 'episodes', `${id}-01`), { recursive: true });
            mkdirSync(join(home.files, 'series', id), { recursive: true });
            writeFileSync(join(home.files, 'episodes', `${id}-01`, 'episode.mp4'), 'x');
        }
        await home.call('drop', { id: 's0' });
        const status = await home.call('status');
        assert.deepEqual([status.series.map((one) => one.id), status.episodes.map((one) => one.id), status.current], [['s1'], ['s1-01'], 's1']);
        assert.deepEqual([existsSync(join(home.files, 'episodes', 's0-01')), existsSync(join(home.files, 'series', 's0')), existsSync(join(home.files, 'episodes', 's1-01'))], [false, false, true]);
        const set = await home.call('configure', { picture: 'flat', looksOff: ['ink', 'nothing like that'], keep: 1000, mode: 'director', pace: 'whenever' });
        assert.deepEqual([set.picture, set.looks.filter((one) => one.off).map((one) => one.id), set.keep, set.mode, set.pace], ['flat', ['ink'], 200, 'director', 'now']);
        assert.equal((await home.call('configure', { picture: 'square' })).picture, 'flat');
        assert.ok(now().series.some((one) => one.id === 's0' && one.dropped), 'the taste remembers');
    });
});

test('a story by voice alone: «Лента, начни» begins the feed and says what it shoots', async () => {
    await inHome({ lang: 'en' }, { seed: 'a home' }, async (home, now) => {
        const answer = await home.call('command', { text: 'start' });
        assert.equal(answer.did, 'start');
        const title = now().series[0]?.title ?? stories.find((one) => one.id === now().trials.cards[0].id).title;
        assert.ok(answer.say.includes(title), `${answer.say} ${title}`);
        await home.call('cancel');
    });
});

test('why nothing can be written yet is known by the state of the home, whatever language it speaks', async () => {
    const words = JSON.parse(readFileSync(join(app, 'lang', 'de', 'words.json'), 'utf8'));
    const german = (begins) => words[Object.keys(words).find((en) => en.startsWith(begins))];
    const own = { text: 'neue Geschichte über einen Kater im Fahrstuhl' };
    await inHome({ lang: 'de', allowed: false }, { seed: 'a home' }, async (home, state) => {
        assert.equal((await home.call('command', own)).say, german('Your permission is needed'));
        assert.equal(state().series?.length ?? 0, 0, 'nothing is begun');
    });
    await inHome({ lang: 'de' }, { seed: 'a home' }, async (home) => {
        assert.equal((await home.call('command', own)).say, german('There is no model yet'));
        assert.equal((await home.call('models')).ready, false);
    });
});

test('the guide for one’s own agent is whole and in English', async () => {
    await inHome({ lang: 'ru' }, { seed: 'a home', introduced: true, lang: 'en', series: [begun('kompas')], current: 's0', episodes: [], events: [] }, async (home) => {
        const guide = await home.call('guide');
        assert.doesNotMatch(guide, /undefined|\[object|NaN/);
        assert.match(guide, /The next episode is s0-01/);
        assert.match(await home.call('checkEpisode', { id: 's0-01' }), /there is no episodes/);
    });
});

test('nothing is begun without a story, and a wrong call is an error in words', async () => {
    await inHome({ lang: 'en' }, { seed: 'a home' }, async (home, state) => {
        await assert.rejects(home.call('intro', {}), /choose a story/);
        await assert.rejects(home.call('next', {}), /introduction first/);
        await assert.rejects(home.call('rate', { id: 'x', value: 'like' }), /no episode x/);
        await assert.rejects(home.call('nothing', {}));
        assert.equal(state().introduced ?? false, false);
    });
});
