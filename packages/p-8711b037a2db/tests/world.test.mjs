// The record of a series: what is true is counted from what happened, and what does not fit together is said in words.
//
//   node --test tests/

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { nameIn, personOf, recordOf, recordText, truth } from '../engine/world.mjs';

const lines = (...texts) => texts.map((one, i) => ({ id: String(i + 1).padStart(2, '0'), ...(typeof one === 'string' ? { text: one } : { speaker: one[0], text: one[1] }) }));
const nothing = truth(null);
/** An episode's part put after others: what came out of it and what was wrong. */
const after = (before, raw, more = {}) => recordOf(raw, { state: truth({ episodes: before }), n: before.length + 1, lines: lines('One.', 'Two.', 'Three.'), ...more });
const marta = { name: 'Marta', who: 'keeps the lighthouse', sex: 'f', age: 'old', temper: ['stern', 'warm'], speaks: 'in short pieces' };
const first = after([], {
    people: [marta, { name: 'Pete', sex: 'm', age: 'child' }],
    things: [{ name: 'the lamp key', with: 'Marta' }],
    happened: [
        { at: '01', who: 'Marta', gives: 'the lamp key', to: 'hero' },
        { at: '02', who: 'hero', learns: 'the light was never broken' },
        { at: '03', count: 'night', is: 1, only: 'up' },
    ],
}).record;

test('what is true is counted from what happened', () => {
    const state = truth({ episodes: [first] });
    assert.equal(state.things[0].with, 'hero');
    assert.deepEqual(state.facts, [{ id: 'f1', text: 'the light was never broken', n: 1, known: ['hero'] }]);
    assert.deepEqual(state.counts, [{ name: 'night', is: 1, only: 'up' }]);

    const second = after([first], { people: [{ name: 'marta', temper: ['sad'] }], happened: [{ at: '01', who: 'hero', tells: 'f1', to: ['Marta', 'Pete'] }, { at: '02', who: 'Pete', takes: 'the lamp key' }, { at: '02', who: 'Pete', breaks: 'the lamp key' }, { at: '03', who: 'Marta', leaves: true }] });
    assert.deepEqual(second.problems, []);
    const now = truth({ episodes: [first, second.record] });
    assert.deepEqual(now.facts[0].known, ['hero', 'Marta', 'Pete']);
    assert.deepEqual(now.people.find((one) => one.name === 'Marta'), { ...marta, temper: ['sad'], since: 1, left: 2 }, 'a later card adds to the first one');
    assert.equal(now.things[0].broken, 2);
    // Before the second episode nothing of it is true: it can be made anew.
    assert.deepEqual(truth({ episodes: [first, second.record] }, 2), state);
});

test('what does not fit together is said in words, and the rest still holds', () => {
    const wrong = (event, why, before = [first]) => {
        const { problems, record } = after(before, { happened: [{ at: '01', ...event }, { at: '02', who: 'Pete', goes: 'home' }] });
        assert.equal(problems.length, 1, JSON.stringify(event));
        assert.match(problems[0], why);
        assert.deepEqual(record.happened.map((one) => one.goes), ['home']);
    };
    wrong({ who: 'Marta', uses: 'the lamp key' }, /“Marta” uses “the lamp key” in line 01, but “hero” has it/);
    wrong({ who: 'Marta', tells: 'the light was never broken', to: 'Pete' }, /does not know it/);
    wrong({ count: 'night', is: 0 }, /goes from 1 to 0 in line 01, and it only goes up/);
    const lost = after([first], { happened: [{ at: '01', who: 'hero', loses: 'the lamp key' }] }).record;
    wrong({ who: 'hero', uses: 'the lamp key' }, /it is lost/, [first, lost]);
    const broken = after([first], { happened: [{ at: '01', who: 'hero', breaks: 'the lamp key' }] }).record;
    wrong({ who: 'hero', gives: 'the lamp key', to: 'Pete' }, /it was broken in episode 2/, [first, broken]);
    const gone = after([first], { happened: [{ at: '01', who: 'Marta', leaves: true }] }).record;
    wrong({ who: 'Marta', takes: 'the lamp key' }, /left the story for good in episode 2/, [first, gone]);
    assert.match(after([first, gone], {}, { lines: lines(['Marta', '“I am here.”'], 'Two.', 'Three.') }).problems[0], /“Marta” speaks in line 01, but left the story for good/);
    assert.deepEqual(after([first, gone], { happened: [{ at: '01', who: 'Marta', returns: true }] }, { lines: lines('One.', ['Marta', '“I am here.”'], 'Three.') }).problems, []);
    // A thing found, a thing nobody has heard of: nothing is wrong with either.
    assert.deepEqual(after([first, lost], { happened: [{ at: '01', who: 'Pete', takes: 'the lamp key' }, { at: '02', who: 'Pete', uses: 'the lamp key' }, { at: '03', who: 'Marta', uses: 'a boat' }] }).problems, []);
});

test('what was wound back did not happen', () => {
    const { record, problems } = after([first], { happened: [{ at: '01', who: 'Marta', uses: 'the lamp key' }, { at: '02', who: 'Marta', leaves: true }, { at: '03', who: 'hero', uses: 'the lamp key' }] }, { undone: ['01', '02'] });
    assert.deepEqual([problems, record.happened.map((one) => one.at)], [[], ['03']]);
});

test('whose words they are: the one of the record, the narrator, the hero, or a mistake', () => {
    const said = lines(['marta', '“Go.”'], ['Pete', '“Where?” he asks.'], ['hero', '“Home.”'], ['Narrator', '„Not today.“'], '«Nobody».', '” کوئی نہیں “۔', '“Rescue here.”', 'She says “no”.');
    const { problems } = after([first], {}, { lines: said, aloud: ['07'] });
    assert.deepEqual(said.map((line) => line.speaker), ['Marta', 'Pete', undefined, undefined, undefined, undefined, undefined, undefined]);
    assert.deepEqual(problems.map((one) => /^line (\d\d) is somebody's words/.exec(one)?.[1]), ['05', '06']);

    const strangers = lines(['Ann', '“Hm.”'], 'Two.', 'Three.');
    const one = after([first], {}, { lines: strangers });
    assert.match(one.problems[0], /“Ann” speaks in line 01 and has no card/);
    assert.deepEqual(one.record.people, [{ name: 'Ann' }], 'the last try: at least the name is there');
    assert.match(after([], { people: ['A1', 'B2', 'C3', 'D4', 'E5'].map((name) => ({ name })) }, { lines: lines(...['A1', 'B2', 'C3', 'D4', 'E5'].map((name) => [name, '“Me.”'])) }).problems[0], /5 people speak/);
});

test('names are the same in another case, and never somebody else’s', () => {
    const names = ['Марта', 'Девочка', 'Дядя Коля', 'Мартин', 'नानी', 'Rồng'];
    assert.deepEqual(['марта', 'Марту', 'девочке', 'Дядю Колю', 'नानी', 'rồng'].map((one) => nameIn(names, one)), ['Марта', 'Марта', 'Девочка', 'Дядя Коля', 'नानी', 'Rồng']);
    assert.deepEqual(['Мартина', 'Marta', '', null, 'Коля'].map((one) => nameIn(names, one)), ['Мартин', null, null, null, null]);
    assert.equal(nameIn(['Marta'], 'Martin'), null);
});

test('a card keeps only the marks we know', () => {
    assert.deepEqual(personOf({ name: ' Ann ', sex: 'Female', age: 'teenager', temper: ['sly', 'purple', 'Calm'], who: 'x'.repeat(400), colour: 'red' }), { name: 'Ann', who: 'x'.repeat(160), sex: 'f', age: 'young', temper: ['sly', 'calm'] });
    assert.deepEqual(personOf({ name: 'Box', sex: 'none', age: 12, temper: 'warm, sad' }), { name: 'Box', temper: ['warm', 'sad'] });
    assert.equal(personOf({ who: 'nobody' }), null);
    for (const raw of [null, 'a record', [], { people: 'Ann', things: 4, happened: { at: 1 } }, { happened: [null, {}, { who: 'Ann' }, { who: 'hero', learns: 'f7' }] }]) {
        assert.deepEqual(recordOf(raw, { state: nothing, n: 1, lines: lines('One.') }).record.happened, [], JSON.stringify(raw));
    }
});

test('the record in words names everybody, everything and who knows what', () => {
    const second = after([first], { things: ['a boat'], happened: [{ at: '01', who: 'Pete', goes: 'to the rock' }, { at: '02', who: 'Marta', leaves: true }] }).record;
    assert.equal(
        recordText(truth({ episodes: [first, second] })),
        [
            'People:',
            '- Marta (female, old, stern, warm): left the story for good in episode 2.',
            '- Pete (male, child): is: to the rock.',
            '- hero: has “the lamp key”; knows f1.',
            'Things nobody has with them:',
            '- “a boat”: it was not said where.',
            'What is known:',
            '- f1: the light was never broken (episode 1).',
            'Counts: night 1.',
        ].join('\n'),
    );
    assert.equal(recordText(nothing), '');
});
