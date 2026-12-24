// The rule of variety, over a thousand homes: what must never happen in the first five, and what must happen later.
//
//   node --test tests/

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { alike, dice, liking, pick, picks, tasteOf } from '../engine/pick.mjs';
import { storyIndex } from '../engine/skill.mjs';

const stories = storyIndex();
const HOMES = 1000;

test('the first three share no genre, tone, place or look, and no home starts with a horror', () => {
    const first = new Map();
    for (let home = 0; home < HOMES; home++) {
        const five = picks(5, { stories, seed: `home ${home}`, ours: true });
        assert.equal(five.length, 5);
        assert.equal(new Set(five.map((one) => one.id)).size, 5, 'a story twice');
        const three = five.slice(0, 3);
        for (const mark of ['genre', 'tone', 'place', 'look']) assert.equal(new Set(three.map((one) => one[mark])).size, 3, `home ${home}: two of three share the ${mark}: ${three.map((one) => `${one.id} (${one[mark]})`).join(', ')}`);
        assert.notEqual(five[0].genre, 'horror');
        for (const one of five) assert.ok(one.script, `home ${home}: ${one.id} has no text of ours`);
        first.set(five[0].id, (first.get(five[0].id) ?? 0) + 1);
    }
    // Not every home sees the same: every story of ours but the horror opens somewhere, none opens half of the homes.
    const ours = stories.filter((one) => one.script && one.genre !== 'horror').length;
    assert.ok(first.size >= ours - 1, `only ${first.size} of ${ours} stories ever come first`);
    assert.ok(Math.max(...first.values()) < HOMES / 3, 'one story opens too many homes');
});

test('the looks like life: never the first two, always the third, two of the first five at most', () => {
    const alive = ['station', 'tape', 'island', 'night', 'puppet'];
    const third = new Map();
    for (let home = 0; home < HOMES; home++) {
        const five = picks(5, { stories, seed: `home ${home}`, ours: true, alive });
        const row = five.map((one) => (alive.includes(one.look) ? 1 : 0));
        assert.deepEqual(row.slice(0, 3), [0, 0, 1], `home ${home}: ${five.map((one) => `${one.id} (${one.look})`).join(', ')}`);
        assert.ok(row[3] + row[4] < 2, `home ${home}: three of five take minutes`);
        for (const mark of ['genre', 'tone', 'place', 'look']) assert.equal(new Set(five.slice(0, 3).map((one) => one[mark])).size, 3, `home ${home}: two of three share the ${mark}`);
        for (const one of five) assert.ok(one.script, `home ${home}: ${one.id} has no text of ours`);
        third.set(five[2].look, (third.get(five[2].look) ?? 0) + 1);
    }
    // Homes differ, and the slowest is not what most of them wait for.
    assert.ok(third.size >= 3, `the third is always ${[...third.keys()]}`);
    assert.ok((third.get('puppet') ?? 0) < HOMES / 5, `too many wait for a puppet film: ${third.get('puppet')}`);
    // Somebody who wants only such pictures has them from the first film on.
    const only = stories.map((one) => ({ ...one, looks: one.looks.filter((look) => alive.includes(look)) })).filter((one) => one.looks.length);
    assert.ok(picks(5, { stories: only, seed: 'x', ours: true, alive }).every((one) => alive.includes(one.look)));
});

test('the same home gets the same five', () => {
    const five = () => picks(5, { stories, seed: 'a home', ours: true }).map((one) => `${one.id} ${one.look}`);
    assert.deepEqual(five(), five());
});

test('no look and no genre twice in a row, over twenty stories', () => {
    for (let home = 0; home < 200; home++) {
        const taste = { genre: { comedy: 0.9 }, tone: { funny: 0.8 }, look: { papercut: 0.7 }, place: { home: 0.6 } };
        const row = picks(20, { stories, seed: `home ${home}`, taste });
        row.slice(1).forEach((one, i) => {
            assert.notEqual(one.look, row[i].look, `home ${home}: the look ${one.look} twice in a row at ${i}`);
            assert.notEqual(one.genre, row[i].genre, `home ${home}: the genre ${one.genre} twice in a row at ${i}`);
        });
    }
});

test('the fourth is near what caught, the fifth is far from everything', () => {
    let near = 0;
    let usual = 0;
    let far = 0;
    for (let home = 0; home < HOMES; home++) {
        const seen = picks(3, { stories, seed: `home ${home}`, ours: true });
        const caught = seen[home % 3];
        const taste = Object.fromEntries(['genre', 'tone', 'place', 'look', 'hero', 'drive', 'tempo', 'reads'].map((mark) => [mark, { [caught[mark]]: 0.8 }]));
        const fourth = pick({ stories, seen, taste, chance: dice(`4 ${home}`) });
        const fifth = pick({ stories, seen: [...seen, fourth], taste, chance: dice(`5 ${home}`) });
        assert.equal(fourth.kind, 'near');
        assert.equal(fifth.kind, 'far');
        near += alike(fourth, caught);
        far += alike(fifth, caught);
        usual += stories.reduce((sum, one) => sum + alike({ ...one, look: one.looks[0] }, caught), 0) / stories.length;
    }
    assert.ok(near > 1.6 * usual, `the fourth is hardly nearer than any: ${(near / HOMES).toFixed(2)} against ${(usual / HOMES).toFixed(2)}`);
    assert.ok(far < 0.6 * usual, `the fifth is hardly farther than any: ${(far / HOMES).toFixed(2)} against ${(usual / HOMES).toFixed(2)}`);
});

test('nothing caught yet: it goes on being unlike instead of guessing', () => {
    const five = picks(5, { stories, seed: 'x', ours: true });
    assert.deepEqual(five.map((one) => one.kind), ['unlike', 'unlike', 'unlike', 'unlike', 'far']);
});

test('when our stories run out the answer is nobody, not a repeat', () => {
    const all = picks(100, { stories, seed: 'x' });
    assert.equal(all.length, stories.length);
    assert.equal(new Set(all.map((one) => one.id)).size, stories.length);
    assert.equal(pick({ stories, seen: all, chance: dice('x') }), null);
});

test('the taste: a choice at the fork weighs for, a dislike and a skip weigh against, one sign is not yet a taste', () => {
    const marks = (genre, tone) => ({ genre, tone, place: 'home', hero: 'you', drive: 'secret', tempo: 'slow', reads: 'you' });
    const state = {
        series: [{ id: 'a', look: 'ink', marks: marks('comedy', 'funny') }, { id: 'b', look: 'riso', marks: marks('horror', 'scary') }, { id: 'c', look: 'glass', marks: marks('romance', 'tender') }],
        episodes: [
            { series: 'a', n: 1, chosen: 'a', signs: { ended: true } }, { series: 'a', n: 2, rating: 'like' },
            { series: 'b', n: 1, rating: 'dislike', signs: { skipped: true } },
            { series: 'c', n: 1, signs: { ended: true } },
        ],
    };
    const taste = tasteOf(state);
    assert.ok(taste.genre.comedy > 0.4 && taste.genre.comedy < 1, `comedy ${taste.genre.comedy}`);
    assert.ok(taste.genre.horror < -0.4, `horror ${taste.genre.horror}`);
    assert.ok(taste.genre.romance > 0 && taste.genre.romance < taste.genre.comedy);
    const by = (genre, tone, look) => liking({ ...marks(genre, tone), look }, taste);
    assert.ok(by('comedy', 'funny', 'ink') > by('romance', 'tender', 'glass'));
    assert.ok(by('romance', 'tender', 'glass') > by('horror', 'scary', 'riso'));
    assert.deepEqual(tasteOf({ series: [], episodes: [] }), {});
});
