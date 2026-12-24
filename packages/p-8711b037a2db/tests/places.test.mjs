// The places of the looks with depth (skill/places). They are data, written by a person or by a model, so what they name must exist: a
// wrong name would stop an episode in the middle of its film.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

import { SKILL, isDeep, looks, pictured, places, scenes, scenesFor, storyIndex } from '../engine/skill.mjs';

/** The names a table of the source has: `  name: …` between its first line and its end. */
function names(file, table) {
    const text = readFileSync(new URL(`../remotion/depth/${file}.ts`, import.meta.url), 'utf8');
    const from = text.indexOf(`export const ${table}`) >= 0 ? text.indexOf(`export const ${table}`) : text.indexOf(`const ${table}`);
    assert.ok(from >= 0, `${file}.ts has no ${table}`);
    return new Set([...text.slice(from, text.indexOf('\n};', from)).matchAll(/^ {2}(\w+):/gm)].map(([, name]) => name));
}
const KINDS = new Set([...names('shapes', 'SIMPLE'), ...names('kit', 'KIT'), ...names('aboard', 'HULL'), 'group', 'person']);
const STUFFS = new Set([...names('stuff', 'RECIPES'), 'light', 'glass']);
const POSES = names('people', 'POSES');
const known = scenes();

/** Everything of a list of bodies, with what is worn, held and put into groups. */
const all = (bodies) => bodies.flatMap((body) => [body, ...all(body.has ?? []), ...all(body.wears ?? []), ...(body.holds ?? []).flatMap((one) => all(one.has))]);
/** The numbers of the scene a thing listens to. */
const heard = (one) => [one.show, one.hold, one.pick, one.blink, one.walk?.by, one.pass?.by, one.rocks?.by, ...(typeof one.by === 'string' ? [one.by] : Object.keys(one.by ?? {})), ...[one.move, one.idle, one.does, one.holds].flatMap((list) => (list ?? []).flatMap((item) => [item.by, item.show]))].filter(Boolean);

test('a place belongs to a scene and shows every spot of it', () => {
    assert.ok(Object.keys(places()).length >= 1);
    for (const [id, place] of Object.entries(places())) {
        const scene = known[id];
        assert.ok(scene, `${id} is no scene`);
        assert.deepEqual(Object.keys(scene.spots).filter((spot) => !place.eyes[spot]), [], `${id}: spots nobody can look at`);
        assert.deepEqual(Object.keys(place.eyes).filter((spot) => !scene.spots[spot]), [], `${id}: eyes for spots that are not there`);
        for (const [spot, eye] of Object.entries(place.eyes)) for (const one of [eye, ...(eye.also ?? [])]) {
            const moved = Object.values({ ...place.when, ...one.when }).flatMap((now) => [now.at, now.to, now.card].filter((point) => point !== undefined));
            for (const point of [one.at, one.to, one.card ?? one.to, ...moved]) assert.ok(point?.length === 3 && point.every(Number.isFinite), `${id}, ${spot}`);
            for (const name of Object.keys({ ...place.when, ...one.when })) assert.ok(name in scene.states, `${id}, ${spot}: ${name}`);
            // An episode that comes back to a spot sees it from the next eye: one that did not go along would show an empty corner.
            for (const name of Object.keys(eye.when ?? {})) assert.ok(one.when?.[name], `${id}, ${spot}: another eye does not say where it looks at "${name}"`);
        }
    }
});

test('a place is made of what the kit has and listens to its scene’s own numbers', () => {
    for (const [id, place] of Object.entries(places())) {
        const { states, texts = {} } = known[id];
        const things = all(place.bodies);
        for (const body of things) {
            assert.ok(KINDS.has(body.is), `${id}: nobody can make "${body.is}"`);
            if (body.m) assert.ok(STUFFS.has(body.m), `${id}: there is no stuff "${body.m}"`);
            for (const pose of [body.pose, ...(body.does ?? []).map((one) => one.pose)]) if (typeof pose === 'string') assert.ok(POSES.has(pose), `${id}: there is no pose "${pose}"`);
            // Words come from the scene, where they stand in every language; as they are only figures may be written.
            if (body.say !== undefined) assert.ok(String(body.say) in texts || !/\p{L}/u.test(String(body.say)), `${id}: "${body.say}" is in no language but its own`);
        }
        for (const one of [...things, ...place.lamps, place.air ?? {}, place.haze ?? {}, place.falls ?? {}, place.rumble ?? {}]) for (const name of heard(one)) assert.ok(name.replace(/^!/, '') in states, `${id}: the scene has no number "${name}"`);
        // What a look from above has of its own behind a wall, the other looks have in their way.
        const kept = (above) => things.filter((body) => body.above === above).map((body) => body.show).sort();
        assert.deepEqual(kept(true), kept(false), `${id}: seen in one kind of look only`);
        // The card takes sixteen pictures at once and a person's own are seven: nine are left for shadows. The sky and the lamp a
        // camera carries take one each, and what is over goes to the light the walls give back.
        assert.ok(place.lamps.length <= 7, `${id}: too many lamps`);
    }
});

test('a look with depth is offered only for a story whose every scene has a place', () => {
    const deep = Object.keys(looks()).filter(isDeep);
    assert.ok(deep.length);
    for (const look of deep) assert.deepEqual(scenesFor(look).map((one) => one.id).sort(), Object.keys(places()).sort());
    let offered = 0;
    // The index as it is written: the app itself leaves out what cannot be drawn, and a slip in the texts would go unnoticed.
    const written = JSON.parse(readFileSync(join(SKILL, 'stories', 'index.json'), 'utf8')).stories;
    for (const story of written) for (const look of story.looks.filter((one) => looks()[one] && isDeep(one))) {
        offered += 1;
        assert.deepEqual(story.scenes.filter((id) => !places()[id]), [], `${story.id} in "${look}"`);
        assert.ok(story.looks.some((one) => !isDeep(one)), `${story.id} has no look for a computer that cannot draw depth`);
    }
    assert.ok(offered >= 1);
});

test('the script takes its places along, and a flat look for a card that fails', () => {
    const story = storyIndex().find((one) => one.looks.some(isDeep));
    const look = story.looks.find(isDeep);
    const data = { look, shots: story.scenes.map((set) => ({ set })) };
    const whole = pictured(data, look, story.id);
    assert.deepEqual(Object.keys(whole.places).sort(), [...new Set(story.scenes)].sort());
    assert.ok(!isDeep(whole.flat) && story.looks.includes(whole.flat));
    assert.equal(pictured({ ...data, look: whole.flat }, whole.flat, story.id).places, undefined);
});
