// What comes from a model is put right or sent back, never drawn as it is: the checks of writer.mjs.
//
//   node --test tests/

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { LANGUAGES } from '../engine/i18n.mjs';
import { forbiddenIn, looks, scenesFor } from '../engine/skill.mjs';
import { blank } from '../engine/state.mjs';
import { recordOf, truth } from '../engine/world.mjs';
import { brief, stock, system, tidy, wordIn } from '../engine/writer.mjs';

/** An answer as the model gives it (skill/writing/format.md): five lines on the stairs of a house. */
const answer = (change = {}) => ({
    title: 'The late lamp',
    logline: 'Somebody changes the bulbs at night.',
    series: { title: 'The late lamp', world: ['Law: only at night.', 'Runs out: bulbs.', 'The main thing: a red box.'] },
    lines: [
        { id: 'one', text: 'Every night the lamp on our stairs goes out.' },
        { id: 'two', text: 'Every morning it shines again.' },
        { id: 'three', text: 'Tonight I sit behind my door and wait.' },
        { id: 'four', text: 'Steps. A shadow. And a very small ladder.' },
        { id: 'five', text: 'Go out to it or leave a cup of tea?' },
    ],
    shots: [
        { at: 'one', set: 'house/stairs', spot: 'bulb' },
        { at: 'three', word: 'door', set: 'house/stairs', spot: 'door', s: [1.4, 1.7], state: { ajar: 1 } },
        { at: 'four', word: 'shadow', set: 'house/stairs', spot: 'shadow' },
    ],
    events: [
        { at: 'one', word: 'goes', change: { blink: 1 }, sfx: 'buzz', volume: 0.4 },
        { at: 'four', change: { shadow: 1 }, over: 1.2, sfx: 'steps' },
    ],
    hud: ['02:00'],
    music: 'curious',
    fork: 'light',
    large: [{ id: 'four', words: ['small', 'ladder'] }],
    choice: { q: 'WHAT NOW?', a: { title: 'GO OUT', price: 'It may never come back.', spot: 'fixer' }, b: { title: 'LEAVE TEA', price: 'You will not see its face.' } },
    ...change,
});
const about = { look: 'papercut', n: 1, tone: 'warm', genre: 'everyday' };
const refused = (change, why, more = {}) => assert.throws(() => tidy(answer(change), { ...about, ...more }), why);

test('a good answer goes through: ids in order, words as numbers, its own scenes and sounds', () => {
    const { lines, data, info, series } = tidy(answer(), { ...about, strict: true });
    assert.deepEqual(lines.map((line) => line.id), ['01', '02', '03', '04', '05']);
    assert.deepEqual(data.shots.map(({ at, word, spot }) => [at, word, spot]), [['01', undefined, 'bulb'], ['03', 5, 'door'], ['04', 2, 'shadow']]);
    assert.deepEqual(data.shots[1].state, { ajar: 1 });
    assert.deepEqual(data.events.map(({ at, word, sfx, change }) => [at, word, sfx, change]), [['01', 7, 'buzz', { blink: 1 }], ['04', undefined, 'steps', { shadow: 1 }]]);
    assert.deepEqual(data.emphasis, [{ id: '04', words: ['small', 'ladder'], tone: 'yellow' }]);
    assert.equal(data.choice.a.spot, 'fixer');
    assert.equal(data.choice.b.set, 'house/stairs');
    assert.equal(info.choice.q, 'WHAT NOW?');
    assert.equal(series.world.split('\n').length, 3);
});

test('an episode has a name of its own when the model gave one', () => {
    assert.equal(tidy(answer({ name: '  The first night ' }), about).info.name, 'The first night');
    assert.equal(tidy(answer({ name: 'x'.repeat(90) }), about).info.name.length, 40);
    for (const name of [undefined, null, '', '  ']) assert.ok(!('name' in tidy(answer({ name }), about).info), String(name));
});

test('a scene, a spot, a state or a sound that does not exist never reaches the picture', () => {
    const { data } = tidy(
        answer({
            shots: [
                { at: 'one', set: 'moon/base', spot: 'crater', state: { gravity: 0 } },
                { at: 'two', set: 'house/stairs', spot: 'cellar', s: [9, 'x'], state: { ajar: 7, wings: 1 } },
                { at: 'nobody', set: 'house/stairs', spot: 'door' },
            ],
            events: [{ at: 'one', sfx: 'trombone' }, { at: 'two', sfx: 'creak', volume: 40 }, { at: 'three', change: { wings: 1 } }, { at: 'four', fx: 'rewind' }],
            music: 'heavy metal', bed: ['wind', 'choir'],
        }),
        about,
    );
    const scene = scenesFor('papercut').find((one) => one.id === 'house/stairs');
    for (const shot of data.shots) {
        assert.equal(shot.set, 'house/stairs');
        assert.ok(scene.spots[shot.spot], shot.spot);
    }
    assert.deepEqual(data.shots[1].state, { ajar: scene.states.ajar.max ?? 1 });
    assert.deepEqual(data.events, [{ at: '02', sfx: 'creak', volume: 1 }]);
    assert.deepEqual(data.bed, ['wind']);
    assert.notEqual(data.music, 'heavy metal');
});

test('no picture stands for more than two lines', () => {
    const { data } = tidy(answer({ shots: [{ at: 'one', set: 'house/stairs', spot: 'bulb' }], events: [] }), about);
    assert.deepEqual(data.shots.map((shot) => shot.at), ['01', '03', '05']);
    assert.equal(new Set(data.shots.map((shot) => shot.spot)).size, 3);
    assert.equal(tidy(answer({ shots: undefined, events: undefined }), about).data.shots[0].at, '01');
});

test('what cannot be put right goes back to the model in words', () => {
    refused({ lines: answer().lines.slice(0, 2) }, /fewer than/);
    refused({ choice: { q: 'WHAT NOW?', a: { title: 'GO' } } }, /no fork/);
    refused({ lines: Array.from({ length: 16 }, (_, i) => ({ id: String(i), text: 'A long line that goes on and on, and on again, and then a little more, and after that it still does not end.' })) }, /characters long/);
    const long = Array.from({ length: 8 }, (_, i) => ({ id: String(i), text: 'This line is just a bit longer than a first episode can hold, so it is sent back.' }));
    refused({ lines: long }, /no longer than/, { strict: true });
    // The last try: a text a little too long is better than no episode.
    assert.equal(tidy(answer({ lines: long }), about).lines.length, 8);
    for (const text of [null, 'an episode', []]) assert.throws(() => tidy({ lines: text }, about), /fewer than/);
});

test('words the feed does not use go back too, wherever they are', () => {
    const word = 'murder';
    refused({ logline: `A story about ${word}.` }, /is not used in the feed/);
    refused({ choice: { ...answer().choice, a: { title: 'GO', price: `It ends in ${word}.` } } }, /is not used in the feed/);
    refused({ texts: { 'house/stairs': { note: word } } }, /is not used in the feed/);
});

test('the words not used are found in every alphabet, and only as whole words where it matters', () => {
    const found = [
        ['Здесь лежит труп.', 'ru'], ['Он её убьёт', 'ru'], ['позови Алису', 'ru'], ['мёртвый час', 'ru'], ['дід вмер', 'uk'], ['She died.', 'en'], ['KILLED', 'en'],
        ['Er ist tot.', 'de'], ['está muerto', 'es'], ['il est mort', 'fr'], ['ele morreu', 'pt'], ['adam öldü', 'tr'], ['वह मर गया', 'hi'], ['সে মারা গেছে', 'bn'],
        ['dia sudah mati', 'id'], ['patay na siya', 'tl'], ['وہ مر گیا', 'ur'], ['ông ấy đã chết', 'vi'],
    ];
    const fine = [
        ['суббота', 'ru'], ['трубка', 'ru'], ['Каталиса', 'ru'], ['убирать', 'ru'], ['обмер', 'uk'], ['deadline', 'en'], ['skilled cook', 'en'], ['diet', 'en'], ['total', 'en'],
        // Each language has words of its own: the German article is no English death.
        ['die Tür und dies hier', 'de'], ['totale Stille', 'de'], ['la muestra', 'es'], ['un morceau', 'fr'], ['amor', 'pt'], ['ölçü', 'tr'], ['कमर', 'hi'], ['আমার', 'bn'],
        ['matikan', 'id'], ['patas', 'tl'], ['مرغی', 'ur'], ['chê', 'vi'],
    ];
    for (const [said, lang] of found) assert.ok(forbiddenIn(said, lang), `${lang}: ${said}`);
    for (const [said, lang] of fine) assert.equal(forbiddenIn(said, lang), null, `${lang}: ${said}`);
});

test('a later episode shows both ways and may wind back, a first one may not', () => {
    const later = { branches: { wrong: 'b', wrongLines: ['two', 'three'], rightLines: ['four', 'nobody'] }, worldAdd: ['The ladder is blue.'], events: [{ at: 'three', fx: 'end' }, { at: 'four', fx: 'rewind' }], series: undefined };
    const second = tidy(answer(later), { ...about, n: 2 });
    assert.deepEqual(second.data.branches, { wrong: 'b', wrongLines: ['02', '03'], rightLines: ['04'] });
    assert.deepEqual(second.data.events.map((event) => event.fx), ['end', 'rewind']);
    assert.equal(second.worldAdd, 'The ladder is blue.');
    assert.deepEqual(second.data.pacing.pre, { '04': 2 }, 'THE END has its time before the next line');
    const first = tidy(answer(later), about);
    assert.equal(first.data.branches, undefined);
    assert.deepEqual(first.data.events, []);
});

test('in French the space before a sign does not break, in other languages nothing is touched', () => {
    const lines = answer().lines.map((line, at) => ({ ...line, text: ['Qui est là ?', 'Une voix :  « Ouvre ! »', 'Il fait nuit.', 'Des pas. Une ombre.', 'Sortir ? Ou attendre ?'][at] }));
    const french = answer({ lines, title: 'Qui est là ?', choice: { ...answer().choice, q: 'QUE FAIS-TU ?' } });
    const { lines: said, info, data } = tidy(french, { ...about, lang: 'fr' });
    assert.deepEqual(said.map((line) => line.text), ['Qui est là\u00a0?', 'Une voix\u00a0: «\u00a0Ouvre\u00a0!\u00a0»', 'Il fait nuit.', 'Des pas. Une ombre.', 'Sortir\u00a0? Ou attendre\u00a0?']);
    assert.deepEqual([info.title, info.choice.q, data.choice.q], ['Qui est là\u00a0?', 'QUE FAIS-TU\u00a0?', 'QUE FAIS-TU\u00a0?']);
    assert.equal(tidy(french, { ...about, lang: 'en' }).info.title, 'Qui est là ?');
});

test('the picture may lie inside "data", as models used to answer', () => {
    const { shots, events, hud, music, fork, large, choice, ...rest } = answer();
    const old = tidy({ ...rest, choice, data: { shots, events, hud, music, fork, emphasis: large, choice: { a: { spot: 'fixer' }, b: { spot: 'door' } } } }, about);
    const now = tidy(answer(), about);
    assert.deepEqual(old.data.shots, now.data.shots);
    assert.deepEqual(old.data.emphasis, now.data.emphasis);
    assert.equal(old.data.choice.b.spot, 'door');
});

test('a story that does not fit together goes back once, then what fits of it is taken', () => {
    const keeper = { people: [{ name: 'Marta', sex: 'f', age: 'old' }], things: [{ name: 'the ladder', with: 'Marta' }], happened: [] };
    const known = truth({ episodes: [recordOf(keeper, { state: truth(null), n: 1 }).record] });
    const lines = answer().lines.map((line) => (line.id === 'two' ? { ...line, text: '“Who is there?” she asks.', speaker: 'marta' } : line));
    const record = { people: [{ name: 'Pete' }], happened: [{ at: 'two', who: 'Marta', goes: 'to the stairs' }, { at: 'four', who: 'Pete', uses: 'the ladder' }] };
    const later = { ...about, n: 2, known };
    refused({ lines, record }, /does not fit together: “Pete” uses “the ladder” in line 04, but “Marta” has it/, { ...later, strict: true });
    const taken = tidy(answer({ lines, record }), later);
    assert.deepEqual(taken.record, { n: 2, people: [{ name: 'Pete' }], things: [], happened: [{ at: '02', who: 'Marta', goes: 'to the stairs' }] });
    assert.deepEqual([taken.lines[1].speaker, known.people[0].name], ['Marta', 'Marta']);
    refused({ lines: answer().lines.map((line) => (line.id === 'two' ? { ...line, text: '“Who is there?”' } : line)) }, /line 02 is somebody's words in quotes/, { strict: true });
    // On the way that is wound back anything may happen.
    const wound = { branches: { wrong: 'a', wrongLines: ['two', 'four'], rightLines: ['five', 'five'] }, record: { people: [{ name: 'Pete' }], happened: [{ at: 'three', who: 'Pete', uses: 'the ladder' }] } };
    assert.deepEqual(tidy(answer(wound), { ...later, strict: true }).record.happened, []);
});

test('a person’s own story is given a genre by the model, only one we know', () => {
    assert.deepEqual(tidy(answer({ genre: 'comedy', tone: 'funny' }), { look: 'ink', n: 1 }).marks, { genre: 'comedy', tone: 'funny' });
    assert.deepEqual(tidy(answer({ genre: 'opera', tone: 'loud' }), { look: 'ink', n: 1 }).marks, {});
});

test('a word of a line is found as it is, by its beginning, by its number', () => {
    const line = 'Сегодня ночью кто-то открыл дверь — и ушёл.';
    assert.equal(wordIn(line, 'дверь'), 4);
    assert.equal(wordIn(line, 'двери'), 4);
    assert.equal(wordIn(line, 'УШЕЛ'), 6);
    assert.equal(wordIn(line, 2), 2);
    assert.equal(wordIn(line, 40), 6);
    assert.equal(wordIn(line, 'окно'), undefined);
    assert.equal(wordIn(line, ''), undefined);
});

test('the letter to the model says what this very episode is', () => {
    const state = blank();
    const series = { id: 'lamp', title: 'The late lamp', look: 'papercut', marks: { genre: 'everyday', tone: 'warm', reads: 'I', scenes: ['house/stairs'] } };
    const first = brief({ state, series, n: 1, lang: 'en', pitch: 'Somebody changes the bulbs at night.' });
    assert.match(first, /its first episode\. What it begins with: Somebody changes/);
    assert.match(first, /genre: everyday/);
    assert.doesNotMatch(first, /both ways/);
    const own = brief({ state, series: { ...series, marks: {} }, n: 1, lang: 'en', pitch: 'My cat runs a hotel.' });
    assert.match(own, /the person's own idea[^]*"genre"[^]*"tone"/);
    state.series = [series];
    state.episodes = [{ id: 'lamp-01', series: 'lamp', n: 1, title: 'x', logline: 'A lamp goes out', choice: { q: 'WHAT NOW?', a: { title: 'GO OUT' }, b: { title: 'LEAVE TEA' } }, chosen: 'b', linesText: 'Every night…', rating: 'like', look: 'papercut' }];
    const next = brief({ state, series, world: 'Law: only at night.', n: 2, after: { id: 'lamp-01', n: 1, q: 'WHAT NOW?', chosen: 'b' }, lang: 'en', wish: 'more tea' });
    for (const part of [/episode 2/, /Law: only at night/, /The viewer chose b/, /both ways/, /wish for this episode: more tea/, /likes and does not/]) assert.match(next, part);
});

test('a long series does not make the letter longer: the record, the last two episodes whole, the others in a sentence', () => {
    const state = blank();
    const series = { id: 'lamp', title: 'The late lamp', look: 'papercut', marks: { genre: 'everyday', tone: 'warm', reads: 'I' } };
    state.series = [series];
    state.episodes = [1, 2, 3, 4].map((n) => ({ id: `lamp-0${n}`, series: 'lamp', n, title: 'x', logline: `Night number ${n}`, linesText: `All the lines of ${n}`, look: 'papercut' }));
    const known = truth({ episodes: [recordOf({ people: [{ name: 'Marta', sex: 'f', age: 'old' }], things: [{ name: 'the ladder', with: 'Marta' }] }, { state: truth(null), n: 1 }).record] });
    const letter = brief({ state, series, known, n: 5, lang: 'en' });
    assert.match(letter, /The record of the series, what is true now:\nPeople:\n- Marta \(female, old\): has “the ladder”\./);
    assert.deepEqual([1, 2, 3, 4].map((n) => [letter.includes(`Night number ${n}`), letter.includes(`All the lines of ${n}`)]), [[true, false], [true, false], [true, true], [true, true]]);
    assert.match(brief({ state, series, n: 5, lang: 'en' }), /has no record yet: put into `record` everybody/);
    assert.doesNotMatch(brief({ state, series, n: 1, lang: 'en', pitch: 'x' }), /record/);
});

test('the rules are whole in every look: no gap where a part should be', () => {
    for (const lang of LANGUAGES) {
        const rules = system(lang);
        assert.doesNotMatch(rules, /undefined|\[object|NaN/);
        // The gateway takes 20 000; what is left is for the rules that are still to be written.
        assert.ok([...rules].length < 18_000, `${lang}: ${[...rules].length}`);
    }
    for (const look of Object.keys(looks())) {
        const there = stock(look);
        assert.doesNotMatch(there, /undefined|\[object|NaN/);
        for (const scene of scenesFor(look)) assert.ok(there.includes(`### ${scene.id}:`), `${look}: ${scene.id}`);
        // The gateway takes 100 000 with the request, whose record and wishes grow with the series.
        assert.ok([...there].length < 60_000, `${look}: ${[...there].length}`);
    }
});
