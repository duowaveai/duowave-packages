// The skill's own files: whatever is changed in skill/, these say whether an episode can still be made of it.
//
//   node --test tests/

import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { test } from 'node:test';

import { BED_NAMES, BEDS_ABOUT, EFFECTS_ABOUT, EFFECT_NAMES } from '../engine/effects.mjs';
import { MOOD_NAMES, moodsFor } from '../engine/music.mjs';
import { inventions } from '../engine/parts.mjs';
import { MARKS } from '../engine/pick.mjs';
import { SKILL, forbiddenIn, limits, looks, parts, readLine, scenes, scenesFor, scriptOf, storiesIn, storyIndex, storyLanguages, wordsIn } from '../engine/skill.mjs';
import { recordOf, truth } from '../engine/world.mjs';
import { GENRES, TONES, tidy } from '../engine/writer.mjs';
import { lively } from '../remotion/lib/lively.mjs';
import { problemsOf } from '../remotion/scenes/geometry.mjs';

const files = (dir) => readdirSync(dir).flatMap((name) => (statSync(join(dir, name)).isDirectory() ? files(join(dir, name)) : [join(dir, name)]));
const stories = storyIndex();
const words = (lang) => JSON.parse(readFileSync(join(SKILL, 'stories', `${lang}.json`), 'utf8'));
const scripted = stories.filter((story) => story.script);

test('the skill fits the gateway and the memory of a home: files, bytes, names', () => {
    const all = files(SKILL);
    // It comes by itself as a package of texts: the gateway takes 400 files, 1 MB of one and 8 MB of all. The engine keeps
    // the whole of it in memory, and every home downloads it anew when a word changes: it stays far below that.
    assert.ok(all.length <= 120, `${all.length} files`);
    for (const file of all) assert.ok(statSync(file).size < 1024 * 1024, relative(SKILL, file));
    const bytes = all.reduce((sum, file) => sum + statSync(file).size, 0);
    assert.ok(bytes < 2 * 1024 * 1024, `${Math.round(bytes / 1024)} KB`);
    for (const file of all) assert.match(relative(SKILL, file), /^[A-Za-z0-9/_.-]+$/);
    assert.match(readFileSync(join(SKILL, 'SKILL.md'), 'utf8'), /^---\nname: [a-z-]+\ndescription: .{40,}\n---\n/);
});

test('every story has marks the choice knows, looks and scenes that exist, and words in every language', () => {
    assert.equal(new Set(stories.map((one) => one.id)).size, stories.length);
    const genres = {};
    for (const story of stories) {
        genres[story.genre] = (genres[story.genre] ?? 0) + 1;
        assert.ok(GENRES.includes(story.genre), `${story.id}: ${story.genre}`);
        assert.ok(TONES.includes(story.tone), `${story.id}: ${story.tone}`);
        for (const mark of Object.keys(MARKS)) if (mark !== 'look') assert.ok(story[mark], `${story.id} has no ${mark}`);
        assert.ok(story.looks.length >= 1);
        for (const look of story.looks) {
            assert.ok(looks()[look], `${story.id}: no look ${look}`);
            const there = new Set(scenesFor(look).map((scene) => scene.id));
            for (const scene of story.scenes) assert.ok(there.has(scene), `${story.id}: ${look} has no scene ${scene}`);
        }
    }
    for (const [genre, count] of Object.entries(genres)) assert.ok(count <= 6, `${genre}: ${count}`);
    for (const lang of storyLanguages()) {
        const own = words(lang);
        assert.deepEqual(Object.keys(own.stories).sort(), stories.map((one) => one.id).sort(), lang);
        assert.deepEqual(Object.keys(own.genres).sort(), [...GENRES].sort(), lang);
        assert.ok(own.notes.length >= 4, `${lang}: notes`);
        for (const story of storiesIn(lang)) {
            assert.ok(story.title.length <= 40, `${lang} ${story.id}: the title is long`);
            assert.ok(story.pitch.length >= 40 && story.pitch.length <= 190, `${lang} ${story.id}: the sentence is ${story.pitch.length}`);
            assert.equal(forbiddenIn(`${story.title} ${story.pitch}`, lang), null, `${lang} ${story.id}`);
        }
    }
});

test('twelve stories have a text of ours, one of every genre, in every language', () => {
    assert.equal(scripted.length, 12);
    assert.deepEqual([...new Set(scripted.map((one) => one.genre))].sort(), [...GENRES].sort());
    for (const lang of storyLanguages()) for (const story of scripted) assert.ok(scriptOf(story.id, lang), `${lang} ${story.id}`);
});

/** Our own text in the form the model answers in (skill/writing/format.md). */
function asAnswer({ lines, radio, deep, info, data, series, record }) {
    return {
        title: info.title, logline: info.logline, series, lines, radio, deep, record,
        large: data.emphasis, hud: data.hud, music: data.music, bed: data.bed, fork: data.fork, shots: data.shots, events: data.events, texts: data.texts,
        choice: { q: info.choice.q, a: { ...data.choice.a }, b: { ...data.choice.b } },
    };
}

test('our texts pass the same check as the model’s, nothing of them is thrown away', () => {
    const { trial, card } = limits();
    for (const lang of storyLanguages()) {
        for (const story of scripted) {
            const own = scriptOf(story.id, lang);
            const name = `${lang} ${story.id}`;
            // Whose words are in quotes, who has what, who knows what: it fits together, and everybody has a card and a name.
            const { record, problems } = recordOf(own.record, { state: truth(null), n: 1, lines: own.lines, aloud: own.radio });
            assert.deepEqual(problems, [], name);
            assert.equal(record.people.length, Object.keys(story.script.people).length, `${name}: the people`);
            assert.ok(record.people.every((one) => one.name && one.sex && one.age && one.temper.length), `${name}: ${JSON.stringify(record.people)}`);
            assert.deepEqual([record.things.length, record.happened.length], [(story.script.things ?? []).length, story.script.happened.length], `${name}: things and events`);
            const said = own.lines.map((line) => line.text).join(' ');
            assert.ok(own.lines.length >= trial.lines[0] && own.lines.length <= trial.lines[1], `${name}: ${own.lines.length} lines`);
            assert.ok(said.length <= limits().chars.trial * 1.25, `${name}: ${said.length} characters`);
            assert.ok(own.data.shots.length >= trial.shots[0] && own.data.shots.length <= trial.shots[1] + 1, `${name}: ${own.data.shots.length} shots`);
            for (const side of ['a', 'b']) assert.ok(own.info.choice[side].title.length <= 24 && own.info.choice[side].price.length <= card.price, `${name}: card ${side}`);
            assert.ok(/[?؟]$/.test(own.info.choice.q), `${name}: the question ${own.info.choice.q}`);
            assert.ok(BED_NAMES.length && own.data.bed.every((bed) => BED_NAMES.includes(bed)), `${name}: beds`);
            assert.ok(MOOD_NAMES.includes(own.data.music), `${name}: music`);
            assert.ok(own.series.world.split('\n').length >= 5, `${name}: the world of the series`);
            for (const look of story.looks) {
                const passed = tidy(asAnswer(scriptOf(story.id, lang)), { look, lang, n: 1, tone: story.tone, genre: story.genre, strict: true });
                const back = passed.data;
                assert.deepEqual([passed.lines, passed.record], [own.lines, record], name);
                assert.deepEqual(back.shots.map(({ at, word, set, spot }) => [at, word ?? 0, set, spot]), own.data.shots.map(({ at, word, set, spot }) => [at, word ?? 0, set, spot]), `${name}, ${look}: shots`);
                assert.deepEqual(back.shots.map((shot) => shot.state ?? {}), own.data.shots.map((shot) => shot.state ?? {}), `${name}, ${look}: states`);
                assert.deepEqual(back.events.map(({ at, sfx, change }) => [at, sfx, change]), own.data.events.map(({ at, sfx, change }) => [at, sfx, change]), `${name}, ${look}: events`);
                assert.deepEqual(back.emphasis.map(({ id, words: large }) => [id, large]), own.data.emphasis.map(({ id, words: large }) => [id, large]), `${name}: large words`);
                assert.deepEqual([back.music, back.fork, back.bed, back.hud], [own.data.music, own.data.fork, own.data.bed, own.data.hud], name);
                assert.deepEqual(Object.keys(back.texts ?? {}), Object.keys(own.data.texts ?? {}), `${name}: words inside the picture`);
                for (const side of ['a', 'b']) assert.deepEqual([back.choice[side].set, back.choice[side].spot, back.choice[side].state], [own.data.choice[side].set, own.data.choice[side].spot, own.data.choice[side].state], `${name}: card ${side}`);
            }
        }
    }
});

test('the marks inside our lines are the same in every language and each is used', () => {
    for (const story of scripted) {
        const used = [...story.script.shots, ...(story.script.events ?? [])];
        for (const lang of storyLanguages()) {
            const { lines, huds = [] } = words(lang).stories[story.id].script;
            for (const [id, raw] of Object.entries(lines)) {
                const marks = readLine(raw).marks.length;
                const named = new Set(used.filter((one) => one.at === id && one.mark).map((one) => one.mark));
                assert.deepEqual([...named].sort(), Array.from({ length: marks }, (_, i) => i + 1), `${lang} ${story.id} ${id}`);
            }
            const shown = new Set(used.filter((one) => Number.isInteger(one.hud)).map((one) => one.hud));
            huds.forEach((_, i) => i && assert.ok(shown.has(i), `${lang} ${story.id}: huds ${i} is never shown`));
        }
    }
});

test('every scene can be drawn and has its words in every language', () => {
    const all = Object.values(scenes());
    assert.ok(all.length >= 10);
    for (const scene of all) {
        assert.deepEqual(problemsOf(scene), []);
        // What a scene is called is read by the model only: two languages. What is written in it is seen by people: all.
        for (const lang of ['ru', 'en']) assert.ok(scene.title[lang], scene.id);
        for (const lang of storyLanguages()) for (const [key, one] of Object.entries(scene.texts ?? {})) assert.ok(one.default?.[lang] && one.about, `${scene.id} ${key} ${lang}`);
    }
});

test('new stories are put together only from what exists, and are not alike', () => {
    const all = parts();
    assert.deepEqual(Object.keys(all.genres).sort(), [...GENRES].sort());
    const there = new Set(Object.keys(scenes()));
    const readers = new Set(stories.map((one) => one.reads));
    for (const [genre, of] of Object.entries(all.genres)) {
        for (const tone of of.tones) assert.ok(TONES.includes(tone), `${genre}: ${tone}`);
        for (const hero of of.heroes) assert.ok(all.heroes[hero]?.length, `${genre}: ${hero}`);
        for (const drive of of.drives) assert.ok(all.drives[drive]?.length, `${genre}: ${drive}`);
        for (const scene of of.scenes) assert.ok(there.has(scene), `${genre}: ${scene}`);
        for (const reads of of.reads) assert.ok(readers.has(reads), `${genre}: ${reads}`);
    }
    const many = inventions(300, 'a home');
    assert.ok(many.length > 290);
    for (const one of many) {
        for (const mark of Object.keys(MARKS)) if (mark !== 'look') assert.ok(one[mark], `${one.id}: ${mark}`);
        assert.equal(one.looks.length, 3);
    }
});

test('the model is told about every sound, and every tone has music', () => {
    assert.deepEqual(Object.keys(BEDS_ABOUT).sort(), [...BED_NAMES].sort());
    assert.deepEqual(Object.keys(EFFECTS_ABOUT).sort(), [...EFFECT_NAMES].sort());
    for (const tone of TONES) assert.ok(moodsFor(tone).length, tone);
});

test('the first shot moves: our own scripts say how, and where a script does not, the engine does', () => {
    for (const { id, script } of stories.filter((one) => one.script)) assert.deepEqual(lively(script.shots[0].s), script.shots[0].s, id);
    assert.deepEqual(lively([1, 1.08]), [1, 1.35], 'a whole scene is come closer to');
    assert.deepEqual(lively([1.1, 1]), [1.35, 1], 'or gone away from');
    const [from, to] = lively([2, 2.16]);
    assert.ok(to === 2.16 && Math.abs(to / from - 1.35) < 1e-9, 'something close is seen as close as before in the end');
});

test('words are counted as the timeline counts them', () => {
    assert.deepEqual(wordsIn('Дверь — открыта. Кто там?'), ['Дверь —', 'открыта.', 'Кто', 'там?']);
    assert.deepEqual(readLine('Тень — |с *большим молотком*.'), { text: 'Тень — с большим молотком.', marks: [1], large: [['большим', 'молотком']] });
});
