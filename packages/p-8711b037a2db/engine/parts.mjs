// Stories nobody wrote: when ours run out, code puts new ones together from the skill's parts (skill/worlds/parts.json).
// They have the same marks as ours, so the same rule chooses among them (pick.mjs); the model then writes only a title
// and a sentence for those that were chosen (writer.mjs, inventStories).

import { createHash } from 'node:crypto';

import { dice } from './pick.mjs';
import { isDeep, looks, parts, places, storyIndex } from './skill.mjs';

/** Where a scene is: as our own stories say it. */
const placeOf = (scene) => storyIndex().find((story) => story.scenes?.[0] === scene)?.place ?? scene.split('/')[0];

/** `count` stories out of parts that go together: marks as in stories/index.json and `parts`, what the model is told. */
export function inventions(count, seed) {
    const chance = dice(`${seed} parts`);
    const one = (list) => list[Math.floor(chance() * list.length)];
    const all = parts();
    const [good, built] = [looks(), places()];
    const out = new Map();
    for (let i = 0; i < count; i++) {
        const genre = one(Object.keys(all.genres));
        const of = all.genres[genre];
        const [tone, reads, tempo, hero, drive, scene] = [of.tones, of.reads, of.tempo, of.heroes, of.drives, of.scenes].map(one);
        const told = { who: one(all.heroes[hero]), what: one(all.drives[drive]), law: one(all.laws) };
        const id = `new-${createHash('sha256').update(JSON.stringify([genre, tone, reads, scene, told])).digest('hex').slice(0, 10)}`;
        // The looks that are best for this genre. The scene is data, so any flat one can draw it; those with depth need a place.
        const rank = (look) => (good[look].good.includes(genre) ? good[look].good.indexOf(genre) : 9) + chance();
        const suits = Object.keys(good).filter((look) => !isDeep(look) || built[scene]).map((look) => [look, rank(look)]).sort((a, b) => a[1] - b[1]).map(([look]) => look);
        out.set(id, { id, genre, tone, place: placeOf(scene), hero, drive, tempo, reads, scenes: [scene], looks: suits.slice(0, 3), parts: told });
    }
    return [...out.values()];
}
