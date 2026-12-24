// The sounds of an episode: a bed under it (night, rails, fire) and effects on its events (a knock, a drop, a creak).
// All are made here, out of noise, sines and filters: nothing is downloaded, nothing is paid, a sound is the same every
// time. An episode gets only those it names, and they are removed once it is drawn (build.mjs).

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { MOOD_NAMES, musicWav } from './music.mjs';
import { looks } from './skill.mjs';
import { RATE, band, biquad, encodeWav, fade, gain, mix, noise, peakTo, random, sine, tremolo } from './sound.mjs';

// ——— What they are made of ———

/** A tone whose pitch slides: `pitch(t)` in hertz, `loud(t)` its envelope, `shape` of the phase. */
function slide(seconds, pitch, loud, shape = Math.sin) {
    const out = new Float32Array(Math.round(seconds * RATE));
    let phase = 0;
    for (let i = 0; i < out.length; i++) {
        const t = i / RATE;
        phase += (2 * Math.PI * pitch(t)) / RATE;
        out[i] = shape(phase) * loud(t);
    }
    return out;
}

/** A band that moves over a sound (state variable filter): `centre(t)` in hertz, `q` how narrow. */
function sweep(samples, centre, q = 2) {
    const out = new Float32Array(samples.length);
    let low = 0;
    let mid = 0;
    for (let i = 0; i < samples.length; i++) {
        const f = 2 * Math.sin((Math.PI * Math.min(centre(i / RATE), RATE / 7)) / RATE);
        low += f * mid;
        const high = samples[i] - low - mid / q;
        mid += f * high;
        out[i] = mid;
    }
    return out;
}

/** Something struck: partials [times the pitch, how loud, seconds to fade], and the knock of the blow itself. */
function struck(pitch, partials, seconds, { blow = 0, seed = 1, bright = 4000 } = {}) {
    const out = new Float32Array(Math.round(seconds * RATE));
    for (const [times, loud, fades] of partials) {
        const w = (2 * Math.PI * pitch * times) / RATE;
        const k = Math.exp(-1 / (fades * RATE));
        let a = loud;
        for (let i = 0; i < out.length; i++) {
            out[i] += Math.sin(w * i) * a;
            a *= k;
        }
    }
    if (blow) put(out, fade(biquad(noise('white', 0.012, seed, blow), 'lowpass', bright), { outFor: 0.012 }), 0);
    for (let i = 0; i < Math.min(48, out.length); i++) out[i] *= i / 48;
    return out;
}

/** Lays `part` into `whole` from the second `at`; with `round` what goes over the end comes at the beginning. */
function put(whole, part, at, k = 1, round = false) {
    const from = Math.round(at * RATE);
    for (let i = 0; i < part.length; i++) {
        const to = from + i;
        if (to >= 0 && to < whole.length) whole[to] += k * part[i];
        else if (round) whole[((to % whole.length) + whole.length) % whole.length] += k * part[i];
    }
    return whole;
}

/** As loud as the others: by its loudest twentieth of a second, not by one sharp peak. */
function even(samples, target = 0.2, peak = 0.89) {
    const window = Math.round(0.05 * RATE);
    let most = 0;
    for (let from = 0; from < samples.length; from += window >> 1) {
        let sum = 0;
        for (let i = from; i < Math.min(samples.length, from + window); i++) sum += samples[i] * samples[i];
        most = Math.max(most, Math.sqrt(sum / window));
    }
    if (!most) return samples;
    let top = 0;
    for (const one of samples) top = Math.max(top, Math.abs(one));
    return gain(samples, Math.min(target / most, peak / top));
}

/** A bed without a seam: its end is laid over its beginning. */
function seamless(samples, over = 1.5) {
    const n = Math.round(over * RATE);
    const out = samples.slice(0, samples.length - n);
    for (let i = 0; i < n; i++) {
        const k = i / n;
        out[i] = out[i] * Math.sqrt(k) + samples[out.length + i] * Math.sqrt(1 - k);
    }
    return out;
}

/** A quiet bed: by its average loudness. */
function bed(samples, target = 0.06) {
    let sum = 0;
    for (const one of samples) sum += one * one;
    return gain(samples, target / Math.sqrt(sum / samples.length || 1));
}

const empty = (seconds) => new Float32Array(Math.round(seconds * RATE));
/** From 0 to 1. */
const chance = (seed) => {
    const next = random(seed);
    for (let i = 0; i < 8; i++) next();
    return () => (next() + 1) / 2;
};

// ——— Beds: they go round under the whole episode ———

const BEDS = {
    wind: () => fade(tremolo(tremolo(band(noise('pink', 64, 3, 0.8), 180, 1400), 0.13, 0.7), 0.31, 0.4), { inFor: 1.5 }),
    low: () => peakTo(band(noise('brown', 64, 5, 0.9), 28, 110), 0.7),
    sea: () => fade(peakTo(tremolo(tremolo(band(noise('brown', 64, 23, 0.9), 60, 700), 0.11, 0.85), 0.23, 0.5), 0.8), { inFor: 1.5 }),
    static: () => fade(tremolo(band(noise('white', 8, 11, 0.5), 1500, 4500), 7, 0.5), { inFor: 0.1 }),
    // Three crickets at different distances and the air of a night.
    night: () => {
        const out = bed(seamless(band(noise('pink', 21.5, 41, 1), 110, 520)), 0.035);
        const next = chance(43);
        for (const [pitch, every, loud] of [[4120, 0.74, 0.05], [4630, 1.13, 0.028], [3780, 0.93, 0.018]]) {
            for (let at = next() * every; at < 20; at += every * (0.94 + 0.12 * next())) {
                if (next() < 0.12) continue;
                for (let k = 0; k < 3; k++) put(out, sine(pitch * (1 + 0.004 * next()), 0.02, (t) => Math.sin((Math.PI * t) / 0.02) ** 2), at + k * 0.034, loud, true);
            }
        }
        return out;
    },
    // A room at night: air and an old fridge behind the wall.
    room: () => {
        const out = bed(seamless(band(noise('pink', 17.5, 47, 1), 70, 380)), 0.04);
        const slow = (t) => 0.75 + 0.25 * Math.sin((2 * Math.PI * t) / 8);
        for (const [pitch, loud] of [[100, 0.034], [200, 0.012], [300, 0.004]]) put(out, sine(pitch, 16, slow), 0, loud);
        return out;
    },
    fire: () => {
        const out = bed(seamless(tremolo(tremolo(band(noise('brown', 21.5, 53, 1), 45, 260), 0.35, 0.5), 1.3, 0.35)), 0.045);
        const next = chance(59);
        for (let at = 0; at < 20; at += -Math.log(1 - 0.98 * next()) / 11) {
            const big = next() < 0.09;
            const long = big ? 0.03 : 0.004 + 0.006 * next();
            const crack = fade(band(noise('white', long, 61 + Math.round(at * 997), 1), big ? 500 : 1300 + 1500 * next(), big ? 2600 : 4500 + 3500 * next()), { outFor: long });
            put(out, crack, at, big ? 0.5 : 0.08 + 0.2 * next() ** 2, true);
        }
        return out;
    },
    // Two pairs of wheels over a joint of the rails, again and again.
    rails: () => {
        const out = bed(seamless(band(noise('brown', 14.3, 67, 1), 34, 190)), 0.05);
        const next = chance(71);
        for (let round = 0; round < 8; round++) {
            for (const [shift, loud] of [[0, 1], [0.13, 0.82], [0.46, 0.94], [0.59, 0.74]]) {
                const thump = mix(sine(84, 0.2, (t) => Math.exp(-26 * t)), sine(1240, 0.12, (t) => 0.05 * Math.exp(-55 * t)));
                put(out, mix(thump, fade(band(noise('white', 0.05, 73 + round, 0.5), 180, 1100), { outFor: 0.05 })), round * 1.6 + shift + 0.006 * next(), 0.17 * loud * (0.9 + 0.2 * next()), true);
            }
        }
        return out;
    },
    birds: () => {
        const out = bed(seamless(tremolo(band(noise('pink', 23.5, 79, 1), 240, 900), 0.12, 0.7)), 0.016);
        const next = chance(83);
        for (const [pitch, up, long, every, loud] of [[3300, 900, 0.07, 2.9, 0.09], [4500, -1300, 0.05, 3.7, 0.055], [2500, 380, 0.13, 5.2, 0.05], [5200, 700, 0.035, 4.6, 0.035]]) {
            for (let at = next() * every; at < 22; at += every * (0.6 + 0.8 * next())) {
                const notes = 2 + Math.floor(next() * 5);
                for (let k = 0; k < notes; k++) {
                    const from = pitch * (0.94 + 0.12 * next());
                    put(out, slide(long, (t) => from + up * Math.sin((Math.PI * t) / long), (t) => Math.sin((Math.PI * t) / long) ** 1.5), at + k * long * (1.5 + 0.25 * next()), loud, true);
                }
            }
        }
        return out;
    },
};

// ——— Effects: on an event ———

const EFFECTS = {
    hit: () => {
        const body = sine(52 * 0.9, 1.4, (t) => Math.exp(-4 * t));
        const click = fade(biquad(noise('brown', 0.08, 7, 1), 'lowpass', 900), { outFor: 0.08 });
        return peakTo(mix(body, click));
    },
    radio_on: () => fade(tremolo(band(noise('white', 0.9, 9, 0.7), 1200, 5200), 19, 0.9), { inFor: 0.03, outAt: 0.35, outFor: 0.55 }),
    heart: () => peakTo(sine(46, 0.6, (t) => Math.exp(-22 * t) + (t > 0.17 ? 0.7 * Math.exp(-22 * Math.abs(t - 0.17)) : 0))),
    rise: () => fade(band(noise('pink', 3, 2, 0.8), 300, 2600), { inFor: 2.9, curve: 'exp', outAt: 2.95, outFor: 0.05 }),
    crunch: () => fade(tremolo(tremolo(band(noise('white', 2.4, 17, 0.9), 1400, 5200), 2.1, 1), 23, 0.5), { inFor: 0.2, outAt: 1.9, outFor: 0.5 }),
    rewind: () => {
        // Перемотка: свист, что качается и уходит вверх, и шорох ленты.
        const whistle = new Float32Array(Math.round(1.3 * RATE));
        let phase = 0;
        for (let i = 0; i < whistle.length; i++) {
            const t = i / RATE;
            phase += (2 * Math.PI * (1440 + 600 * t + 120 * Math.sin(2 * Math.PI * 11 * t))) / RATE;
            whistle[i] = 0.5 * Math.sin(phase) * (0.6 + 0.4 * Math.sin(2 * Math.PI * 26 * t));
        }
        const tape = tremolo(band(noise('pink', 1.3, 4, 0.6), 900, 5000), 31, 0.9);
        return fade(peakTo(mix(whistle, tape)), { inFor: 0.05, outAt: 0.6, outFor: 0.2 });
    },
    // A clock: tick, tock, four times.
    tick: () => {
        const out = empty(2.1);
        for (let k = 0; k < 4; k++) put(out, struck(k % 2 ? 1480 : 1930, [[1, 0.5, 0.012], [2.7, 0.3, 0.006], [0.24, 0.4, 0.02]], 0.12, { blow: 0.8, seed: 101 + k, bright: 7000 }), k * 0.5, k === 3 ? 0.7 : 1);
        return even(out, 0.14);
    },
    click: () => {
        const out = empty(0.16);
        put(out, struck(640, [[1, 0.5, 0.008], [3.4, 0.4, 0.004]], 0.05, { blow: 1, seed: 103, bright: 8000 }), 0);
        put(out, struck(820, [[1, 0.4, 0.006], [3.1, 0.3, 0.004]], 0.05, { blow: 0.7, seed: 104, bright: 7000 }), 0.055, 0.7);
        return even(out, 0.14);
    },
    // Someone walks softly: four steps, the last ones quieter.
    steps: () => {
        const out = empty(2.1);
        [0, 0.47, 0.96, 1.44].forEach((at, k) => {
            const heel = slide(0.14, (t) => 92 - 160 * t + (k % 2 ? 9 : 0), (t) => Math.exp(-30 * t) * Math.min(1, t * 300));
            const sole = fade(band(noise('pink', 0.13, 107 + k, 1), 260, 1500), { inFor: 0.02, outFor: 0.1 });
            put(out, mix(heel, sole, 0.55), at, 1 - 0.12 * k);
        });
        return even(out, 0.2);
    },
    // The door of a fridge or a cupboard: the seal lets go, then the wood knocks.
    door: () => {
        const out = empty(0.75);
        put(out, struck(410, [[1, 0.5, 0.02], [2.3, 0.3, 0.01]], 0.1, { blow: 0.9, seed: 109 }), 0);
        put(out, fade(sweep(noise('white', 0.4, 110, 0.6), (t) => 500 + 1900 * t, 1.4), { inFor: 0.06, outFor: 0.3 }), 0.03, 0.5);
        put(out, slide(0.24, (t) => 118 - 120 * t, (t) => Math.exp(-17 * t)), 0.3, 0.9);
        return even(out, 0.2);
    },
    // Old hinges: the wood sticks and lets go, faster and slower.
    creak: () => {
        const seconds = 1.25;
        const teeth = slide(seconds, (t) => 34 + 30 * Math.sin((Math.PI * t) / seconds) + 9 * Math.sin(17 * t), (t) => Math.sin((Math.PI * t) / seconds) ** 0.7 * (0.75 + 0.25 * Math.sin(31 * t)), (phase) => (Math.cos(phase) > 0.93 ? 1 : 0) * Math.sin(phase * 9));
        const body = [[560, 9], [1130, 12], [1890, 14], [2950, 12]].map(([f, q], k) => gain(sweep(teeth, (t) => f * (1 + 0.07 * Math.sin((Math.PI * t) / seconds)), q), 1 / (1 + 0.7 * k)));
        return even(fade(body.reduce((all, one) => mix(all, one)), { inFor: 0.05, outFor: 0.15 }), 0.15);
    },
    ding: () => even(struck(1760, [[1, 1, 0.42], [2.756, 0.45, 0.2], [5.404, 0.2, 0.09]], 1.5, { blow: 0.2, seed: 113, bright: 9000 }), 0.16),
    // A station's announcement: two notes down.
    chime: () => {
        const bell = (f) => struck(f, [[1, 1, 0.55], [2, 0.4, 0.35], [3, 0.16, 0.2], [4.2, 0.07, 0.1]], 1.8);
        return even(put(put(empty(2.2), bell(659.3), 0), bell(523.3), 0.46), 0.16);
    },
    pop: () => even(slide(0.13, (t) => 330 + 5200 * t, (t) => Math.min(1, t * 260) * Math.exp(-24 * t)), 0.2),
    paper: () => {
        const out = empty(0.75);
        const next = chance(127);
        for (let at = 0; at < 0.6; at += 0.012 + 0.03 * next()) {
            const long = 0.02 + 0.05 * next();
            put(out, fade(band(noise('white', long, 128 + Math.round(at * 1000), 1), 1500 + 1500 * next(), 7500), { inFor: long / 3, outFor: long / 2 }), at, (0.25 + 0.75 * next()) * Math.sin((Math.PI * (at + 0.05)) / 0.7));
        }
        return even(out, 0.12);
    },
    thud: () => even(mix(slide(0.5, (t) => 47 + 45 * Math.exp(-18 * t), (t) => Math.exp(-9 * t)), fade(biquad(noise('brown', 0.12, 131, 1), 'lowpass', 600), { outFor: 0.12 }), 0.8), 0.3),
    // Three knocks on a wooden door.
    knock: () => {
        const out = empty(0.85);
        [0, 0.18, 0.36].forEach((at, k) => put(out, struck(196, [[1, 1, 0.045], [2.1, 0.6, 0.03], [3.6, 0.25, 0.015]], 0.3, { blow: 0.9, seed: 137 + k, bright: 2600 }), at, k === 2 ? 1 : 0.85));
        return even(out, 0.24);
    },
    whoosh: () => {
        const seconds = 0.75;
        const bell = (t) => Math.sin((Math.PI * t) / seconds);
        return even(fade(sweep(noise('pink', seconds, 139, 1), (t) => 260 + 2300 * bell(t) ** 2, 1.5).map((one, i) => one * bell(i / RATE) ** 1.6), { outFor: 0.1 }), 0.15);
    },
    // Two drops into a puddle in an empty hall.
    drop: () => {
        const one = (f) => slide(0.2, (t) => f + 900 * Math.min(1, t * 14) ** 2, (t) => Math.min(1, t * 500) * Math.exp(-26 * t));
        const out = empty(1.3);
        put(out, one(620), 0);
        put(out, one(780), 0.33, 0.55);
        for (const [late, k] of [[0.09, 0.3], [0.17, 0.2], [0.29, 0.12], [0.43, 0.07]]) put(out, out.slice(0, Math.round(0.6 * RATE)), late, k);
        return even(out, 0.16);
    },
    // A lamp that is about to go out.
    buzz: () => {
        const next = chance(149);
        let on = 1;
        const gate = Array.from({ length: 30 }, () => (on = next() < 0.3 ? 0.12 + 0.2 * next() : 1));
        const hum = slide(1.5, () => 100, (t) => gate[Math.min(29, Math.floor(t * 20))], (phase) => Math.abs(Math.sin(phase / 2)) ** 0.4 - 0.7);
        const sizzle = band(noise('white', 1.5, 151, 0.5), 2500, 6500).map((v, i) => v * gate[Math.min(29, Math.floor((i / RATE) * 20))] * (0.5 + 0.5 * Math.abs(Math.sin((2 * Math.PI * 50 * i) / RATE))));
        return even(fade(mix(biquad(hum, 'highpass', 160), sizzle, 0.5), { inFor: 0.02, outFor: 0.25 }), 0.1);
    },
    // A pinch of magic: small bells upwards.
    spark: () => {
        const out = empty(1.7);
        const next = chance(157);
        [0, 2, 4, 7, 9, 12, 14, 16, 19].forEach((step, k) => put(out, struck(1318.5 * 2 ** (step / 12), [[1, 1, 0.22], [2.76, 0.3, 0.1]], 0.9), k * 0.075 + 0.02 * next(), 0.4 + 0.5 * next()));
        return even(out, 0.12);
    },
    low_hit: () => even(mix(slide(2, (t) => 40 + 26 * Math.exp(-9 * t), (t) => Math.min(1, t * 90) * Math.exp(-2.3 * t)), fade(biquad(noise('brown', 0.5, 163, 1), 'lowpass', 300), { inFor: 0.01, outFor: 0.45 }), 0.5), 0.32),
    // Ta-dam: a fifth on low strings, twice. It fits every key our light music is in.
    sting: () => {
        const stab = (loud) => [[73.4, 1], [110, 0.8], [146.8, 0.7], [220, 0.4]].map(([f, k]) => slide(0.7, () => f, (t) => loud * k * Math.min(1, t * 200) * Math.exp(-6.5 * t), (phase) => Math.sin(phase) + 0.5 * Math.sin(2 * phase) + 0.33 * Math.sin(3 * phase) + 0.2 * Math.sin(4 * phase) + 0.12 * Math.sin(5 * phase))).reduce((all, one) => mix(all, one));
        const out = empty(1.1);
        put(out, stab(0.7), 0);
        put(out, stab(1), 0.17);
        for (const at of [0, 0.17]) put(out, struck(98, [[1, 1, 0.12], [1.5, 0.4, 0.08]], 0.4, { blow: 0.7, seed: 167, bright: 1800 }), at, 0.9);
        return even(fade(out, { outFor: 0.3 }), 0.24);
    },
    // A kettle that is about to boil over.
    whistle: () => {
        const loud = (t) => Math.min(1, t / 0.5) * Math.min(1, (1.7 - t) / 0.25);
        const tone = slide(1.7, (t) => 1480 + 720 * Math.min(1, t / 1.1) ** 0.6 + 16 * Math.sin(2 * Math.PI * 6 * t), loud, (phase) => Math.sin(phase) + 0.18 * Math.sin(2 * phase));
        const steam = band(noise('white', 1.7, 173, 0.5), 2200, 7000).map((v, i) => v * loud(i / RATE));
        return even(mix(tone, steam, 0.5), 0.1);
    },
    // An old motorcycle: it coughs, catches and goes.
    motor: () => {
        const rate = (t) => (t < 0.5 ? 9 + 12 * t : 24 + 20 * Math.min(1, (t - 0.5) / 1.2) + 1.5 * Math.sin(7 * t));
        const loud = (t) => Math.min(1, t * 8) * (t < 0.5 ? 0.7 : 1) * Math.min(1, (3 - t) / 0.7);
        const beat = slide(3, rate, loud, (phase) => Math.exp(-3.4 * ((phase / (2 * Math.PI)) % 1)) * 2 - 0.5);
        const rough = noise('brown', 3, 179, 1).map((v, i) => v * Math.abs(beat[i]));
        return even(band(mix(beat, rough, 1.6), 55, 1100), 0.2);
    },
    thunder: () => {
        const crack = fade(band(noise('white', 0.35, 181, 1), 300, 3200), { inFor: 0.004, outFor: 0.33 });
        const roll = biquad(noise('brown', 3.4, 191, 1), 'lowpass', 210).map((v, i) => {
            const t = i / RATE;
            return v * (Math.exp(-1.1 * t) + 0.7 * Math.exp(-9 * (t - 0.75) ** 2) + 0.45 * Math.exp(-7 * (t - 1.5) ** 2));
        });
        return even(fade(mix(gain(roll, 3), crack, 0.5), { inFor: 0.004, outFor: 0.9 }), 0.28);
    },
};

/** Everything an episode may name, by where it goes: `bed` and an event's `sfx`. */
export const BED_NAMES = Object.keys(BEDS);
export const EFFECT_NAMES = Object.keys(EFFECTS);
/** In a word, for the model that chooses them. */
export const BEDS_ABOUT = {
    wind: 'wind', low: 'a low hum, unease', sea: 'waves', static: 'a radio between stations', night: 'crickets', room: 'a quiet room at night, a fridge',
    fire: 'a stove or a campfire', rails: 'a train from inside', birds: 'a summer day',
};
export const EFFECTS_ABOUT = {
    hit: 'a heavy blow', radio_on: 'a radio comes alive', heart: 'a heartbeat, it goes on until the fork', rise: 'a growing hiss', crunch: 'steps on snow', rewind: 'a tape wound back', tick: 'a clock',
    click: 'a switch', steps: 'soft steps', door: 'a fridge or a cupboard opens', creak: 'old hinges', ding: 'a small bell', chime: 'an announcement at a station', pop: 'something pops up',
    paper: 'paper', thud: 'something falls', knock: 'three knocks on a door', whoosh: 'something flies by', drop: 'water drips', buzz: 'a dying lamp', spark: 'a pinch of magic',
    low_hit: 'a deep soft blow, a fright', sting: 'ta-dam', whistle: 'a kettle', motor: 'an old motorcycle', thunder: 'thunder',
};
const ALL = { ...BEDS, ...EFFECTS };
/** The first ten are as loud as they were before the others came: up to the edge. */
const FULL = new Set(['wind', 'low', 'sea', 'static', 'hit', 'radio_on', 'heart', 'rise', 'crunch', 'rewind']);

/** One sound, mono. */
export function soundOf(name) {
    if (!ALL[name]) throw new Error(`no such sound: ${name}`);
    return FULL.has(name) ? peakTo(ALL[name](), 0.89) : ALL[name]();
}

const readJson = (file) => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null);

/** The sounds an episode of data needs by name. */
export function soundsOf(episode, info = {}) {
    const names = new Set((episode.bed ?? []).map((one) => (typeof one === 'string' ? one : one.name)));
    for (const event of episode.events ?? []) {
        if (event.sfx) names.add(event.sfx);
        if (event.fx === 'end') names.add('hit');
        if (event.fx === 'rewind') names.add('rewind');
    }
    if (info.radio?.length) names.add('static');
    if (episode.choice && episode.fork !== 'light') for (const name of ['rise', 'hit']) names.add(name);
    if (episode.choice && episode.fork === 'light' && !episode.music) names.add('ding');
    return [...names].filter((name) => ALL[name]);
}

/**
 * The sounds of an episode in `<folder>/sfx/*.wav`; the answer is the files made now (what was there before is left as
 * it is). An episode of data gets those it names, one of code gets them all: which it plays only its code knows. With
 * `times` (the seconds of the episode: `cards`, `total`) its music is written to them.
 */
export function episodeSounds(dir, times = null) {
    const sfx = join(dir, 'sfx');
    mkdirSync(sfx, { recursive: true });
    const made = [];
    const put = (name, make) => {
        const file = join(sfx, `${name}.wav`);
        if (existsSync(file)) return;
        writeFileSync(file, make());
        made.push(file);
    };
    const info = readJson(join(dir, 'episode.json')) ?? {};
    const episode = info.mode === 'code' ? null : readJson(join(dir, 'data.json'));
    for (const name of episode ? soundsOf(episode, info) : Object.keys(ALL)) put(name, () => encodeWav(soundOf(name)));
    // An episode of code says its mood in episode.json.
    const { music, fork, series, look } = episode ?? info;
    if (MOOD_NAMES.includes(music) && times) put('music', () => musicWav({ mood: music, seed: series, dark: fork !== 'light', old: looks()[look]?.music === 'gramophone', ...times }));
    return made;
}
