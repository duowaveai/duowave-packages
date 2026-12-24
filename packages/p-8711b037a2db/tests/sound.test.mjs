// Sounds are made by formulas, so what an ear would notice is checked in numbers here: a wrong pitch, a click, a seam
// in a bed. The music they make up is in music.test.mjs.
//
//   node --test tests/

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { BED_NAMES, EFFECT_NAMES, soundOf, soundsOf } from '../engine/effects.mjs';
import { BEAT, I, MOOD_NAMES } from '../engine/music.mjs';
import { RATE } from '../engine/sound.mjs';
import { scriptOf, storyIndex } from '../engine/skill.mjs';

const loudness = (samples, from = 0, to = samples.length) => {
    let sum = 0;
    for (let i = from; i < to; i++) sum += samples[i] * samples[i];
    return 20 * Math.log10(Math.sqrt(sum / Math.max(1, to - from)) || 1e-9);
};
const peak = (samples) => samples.reduce((most, one) => Math.max(most, Math.abs(one)), 0);

/** How strong a tone of `f` hertz is in the sound, over `n` samples from `from` (Goertzel with a Hann window). */
function strength(samples, f, from, n) {
    let re = 0;
    let im = 0;
    const w = (2 * Math.PI * f) / RATE;
    for (let i = 0; i < n; i++) {
        const one = (samples[from + i] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n));
        re += one * Math.cos(w * i);
        im -= one * Math.sin(w * i);
    }
    return Math.hypot(re, im);
}

/** How far the tone is from `f`, in cents: the strongest place within half a tone around it. */
function offBy(samples, f) {
    const n = Math.min(samples.length, Math.round(0.35 * RATE));
    const from = Math.min(Math.round(0.03 * RATE), samples.length - n);
    let best = 0;
    let most = 0;
    for (let cents = -60; cents <= 60; cents += 2) {
        const here = strength(samples, f * 2 ** (cents / 1200), from, n);
        if (here > most) [most, best] = [here, cents];
    }
    return best;
}

test('every instrument is in tune', () => {
    const range = {
        pizz: [130, 262, 523], bass: [55, 82, 110], harp: [131, 262, 523], uke: [262, 392, 523], marimba: [262, 523], xylo: [523, 1047], glock: [1047, 2093], box: [1047, 1568],
        kalimba: [330, 659], vibes: [262, 523], glassy: [440, 880], felt: [110, 262, 659], pad: [165, 330], slow: [165, 330], horn: [165, 262], thin: [587], spicc: [147, 294], reed: [262, 440],
        pipe: [523, 784], tuba: [73, 98], sub: [55, 73], rag: [98, 262, 523],
    };
    // Dull knocks and a gong have no pitch to speak of.
    const without = ['wood', 'metal', 'drum'];
    assert.deepEqual(Object.keys(I).filter((name) => !range[name] && !without.includes(name)), [], 'an instrument the test does not know');
    for (const [name, pitches] of Object.entries(range)) for (const f of pitches) {
        const cents = offBy(I[name](f, 0.8, 1), f);
        assert.ok(Math.abs(cents) <= 14, `${name} at ${f} Hz is off by ${cents} cents`);
    }
});

test('every sound is whole: no broken numbers, not silent, not over the edge', () => {
    const all = [...[...BED_NAMES, ...EFFECT_NAMES].map((name) => [name, soundOf(name)]), ...Object.entries(BEAT).map(([name, make]) => [name, make()])];
    for (const [name, sound] of all) {
        assert.ok(sound.every(Number.isFinite), `${name}: not a number inside`);
        assert.ok(peak(sound) <= 1, `${name}: over the edge`);
        assert.ok(peak(sound) > 0.05, `${name}: silent`);
    }
});

test('new beds go round without a seam', () => {
    for (const name of ['night', 'room', 'fire', 'rails', 'birds']) {
        const bed = soundOf(name);
        const across = Math.abs(bed[0] - bed.at(-1));
        // A step over the seam is no bigger than the steps inside.
        let usual = 0;
        for (let i = 1; i < bed.length; i++) usual = Math.max(usual, Math.abs(bed[i] - bed[i - 1]));
        assert.ok(across <= usual, `${name}: a click at the seam (${across} against ${usual})`);
        const edge = Math.round(0.5 * RATE);
        const around = (loudness(bed, 0, edge) + loudness(bed, bed.length - edge)) / 2;
        assert.ok(Math.abs(around - loudness(bed)) < 9, `${name}: the loudness falls at the seam`);
    }
});

test('our scripts name only sounds that exist', () => {
    for (const { id, script } of storyIndex().filter((one) => one.script)) {
        for (const bed of script.beds ?? []) assert.ok(BED_NAMES.includes(typeof bed === 'string' ? bed : bed.name), `${id}: no bed «${bed}»`);
        for (const event of script.events ?? []) if (event.sfx) assert.ok(EFFECT_NAMES.includes(event.sfx), `${id}: no effect «${event.sfx}»`);
        assert.ok(MOOD_NAMES.includes(script.music), `${id}: no music «${script.music}»`);
        const { data, radio } = scriptOf(id, 'en');
        const wants = soundsOf(data, { radio });
        assert.equal(wants.includes('rise'), data.fork !== 'light', `${id}: the fork's sound`);
        if (radio.length) assert.ok(wants.includes('static'), `${id}: a radio without its noise`);
    }
});
