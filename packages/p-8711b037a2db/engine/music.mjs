// The music under an episode. It is composed here for this very episode: the beat is stretched a little so that the
// cards of the fork come on the first beat of a bar, and from there the music asks the question and does not answer it.
// A mood says the tempo, the harmony and who plays; the series' id is the seed, so a series keeps its key and its tune.
// The tempo of the moods is in remotion/lib/tempo.mjs: a cartoon dances to it. Everything is counted from strings, bars and
// pipes in formulas: no files, no licences, no network.

import { pace } from '../remotion/lib/tempo.mjs';
import { RATE, band, biquad, encodeWav, fade, noise, random } from './sound.mjs';

export { pace };

// ——— Instruments: one note each, mono, no louder than 1 ———

const TAU = 2 * Math.PI;
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
const samples = (seconds) => new Float32Array(Math.max(1, Math.round(seconds * RATE)));

function topped(out, top = 1) {
    let most = 0;
    for (const one of out) most = Math.max(most, Math.abs(one));
    if (most > 0) for (let i = 0; i < out.length; i++) out[i] *= top / most;
    return out;
}

/** A plucked string (Karplus and Strong): `soft` 0…1 how dull the finger is, `rings` seconds it sounds. */
function pluck(f, { soft = 0.4, rings = 1, bend = 0.5, seed = 1 } = {}) {
    const out = samples(Math.min(3.5, rings * 1.6));
    const delay = RATE / f - (1 - bend);
    const whole = Math.floor(delay);
    const part = delay - whole;
    const next = random(seed * 7919 + Math.round(f));
    const line = new Float32Array(whole + 2);
    let last = 0;
    for (let i = 0; i < line.length; i++) line[i] = last += (1 - soft * 0.9) * (next() - last);
    let mean = 0;
    for (const one of line) mean += one / line.length;
    for (let i = 0; i < line.length; i++) line[i] -= mean;
    const holds = 10 ** (-3 / (rings * f));
    let at = 0;
    let before = 0;
    for (let i = 0; i < out.length; i++) {
        // The line is two samples longer than the delay: what was written `whole` samples ago is two places ahead.
        const here = line[(at + 2) % line.length] * (1 - part) + line[(at + 1) % line.length] * part;
        out[i] = here;
        line[at] = holds * (bend * here + (1 - bend) * before);
        before = here;
        at = (at + 1) % line.length;
    }
    return topped(fade(out, { outFor: Math.min(0.2, rings / 3) }));
}

/** Something struck that rings: partials [times the pitch, how loud, seconds], `knock` the noise of the blow. */
function bar(f, partials, seconds, { knock = 0, tremble = 0 } = {}) {
    const out = samples(seconds);
    for (const [times, loud, fades] of partials) {
        if (f * times > RATE / 2.4) continue;
        const w = (TAU * f * times) / RATE;
        const k = Math.exp(-1 / (fades * RATE));
        let a = loud;
        for (let i = 0; i < out.length; i++) {
            out[i] += Math.sin(w * i) * a;
            a *= k;
        }
    }
    if (knock) fade(band(noise('white', 0.02, Math.round(f), knock), 500, 5000), { outFor: 0.02 }).forEach((one, i) => (out[i] += one));
    if (tremble) for (let i = 0; i < out.length; i++) out[i] *= 1 - tremble * (0.5 - 0.5 * Math.cos((TAU * 4.8 * i) / RATE));
    return topped(fade(out, { inFor: 0.0015, outFor: Math.min(0.1, seconds / 4) }));
}

const low = (f, k = 0.5) => (220 / f) ** k;

/** A piano with felt on the hammers. */
function felt(f, seconds) {
    const out = samples(seconds + 0.35);
    for (let n = 1; n <= 10; n++) {
        const w = (TAU * n * f * Math.sqrt(1 + 0.0004 * n * n)) / RATE;
        if (w > Math.PI * 0.8) break;
        const loud = (1 / n ** 1.45) * Math.exp(-0.2 * n);
        const slow = Math.exp(-1 / (((2.3 * low(f)) / n ** 0.75) * RATE));
        const quick = Math.exp(-1 / (((0.42 * low(f)) / n ** 0.5) * RATE));
        let a = 0.6 * loud;
        let b = 0.4 * loud;
        for (let i = 0; i < out.length; i++) {
            out[i] += Math.sin(w * i) * (a + b);
            a *= slow;
            b *= quick;
        }
    }
    fade(biquad(noise('brown', 0.05, Math.round(f), 0.35), 'lowpass', 700), { outFor: 0.05 }).forEach((one, i) => (out[i] += one));
    return topped(fade(out, { inFor: 0.004, outFor: 0.35 }));
}

const waves = new Map();
/** One turn of a wave made of partials: table reading is what makes long notes cheap. */
function wave(name, partials) {
    if (!waves.has(name)) {
        const table = new Float32Array(2049);
        partials.forEach((loud, k) => {
            if (loud) for (let i = 0; i <= 2048; i++) table[i] += loud * Math.sin((TAU * (k + 1) * i) / 2048);
        });
        waves.set(name, topped(table));
    }
    return waves.get(name);
}

/** A long note from a wave: `detune` cents between its two strings, `shiver` vibrato, `attack` and `release` seconds. */
function held(table, f, seconds, { attack = 0.5, release = 0.6, detune = 5, shiver = 0, seed = 1, breath = 0 } = {}) {
    const out = samples(seconds + release);
    const next = random(seed * 104729 + Math.round(f * 7));
    for (let i = 0; i < 6; i++) next();
    for (const side of detune ? [-1, 1] : [0]) {
        let phase = Math.abs(next()) * 2048;
        const step = (f * 2 ** ((side * detune) / 2400) * 2048) / RATE;
        const drift = 0.9 + 0.25 * next();
        for (let i = 0; i < out.length; i++) {
            const t = i / RATE;
            phase += step * (1 + shiver * Math.min(1, t * 2) * Math.sin(TAU * 5.1 * drift * t));
            phase %= 2048;
            const k = Math.floor(phase);
            out[i] += table[k] + (table[k + 1] - table[k]) * (phase - k);
        }
    }
    if (breath) band(noise('white', out.length / RATE, seed + 11, breath), f, Math.min(f * 5, 9000)).forEach((one, i) => (out[i] += one));
    for (let i = 0; i < out.length; i++) {
        const t = i / RATE;
        const up = Math.min(1, t / attack);
        const down = Math.min(1, Math.max(0, (seconds + release - t) / release));
        out[i] *= (0.5 - 0.5 * Math.cos(Math.PI * up)) * (0.5 - 0.5 * Math.cos(Math.PI * down));
    }
    return topped(out);
}

/** Strings whose upper partials end at about `bright` hertz. */
function strings(f, seconds, bright = 1200, options = {}) {
    const count = Math.min(28, Math.floor(8000 / f));
    const table = wave(`strings ${Math.round(f)} ${bright}`, Array.from({ length: count }, (_, k) => 1 / (k + 1) / (1 + (((k + 1) * f) / bright) ** 2)));
    return held(table, f, seconds, options);
}

const ODD = [1, 0.06, 0.42, 0.05, 0.22, 0.03, 0.09, 0, 0.04];
const BRASS = [1, 0.85, 0.5, 0.27, 0.13, 0.06, 0.02];
const PIPE = [1, 0.16, 0.05];

/** Every instrument by name: `(hertz, seconds, which of the two sides)`. Exported for the test of the tuning. */
export const I = {
    pizz: (f) => pluck(f, { soft: 0.75, rings: 0.42, seed: 3 }),
    bass: (f) => {
        const string = pluck(f, { soft: 0.9, rings: 0.9, seed: 5 });
        for (let i = 0; i < string.length; i++) string[i] = 0.6 * string[i] + 0.75 * Math.sin((TAU * f * i) / RATE) * Math.exp((-3.4 * i) / RATE) * Math.min(1, i / 240);
        return topped(string);
    },
    harp: (f) => pluck(f, { soft: 0.55, rings: 1.7, seed: 7 }),
    uke: (f) => pluck(f, { soft: 0.3, rings: 0.75, seed: 9 }),
    marimba: (f) => bar(f, [[1, 1, 0.3 * low(f)], [3.93, 0.24, 0.07], [9.2, 0.07, 0.025]], 0.95, { knock: 0.12 }),
    wood: (f) => bar(f, [[1, 1, 0.05], [2.68, 0.4, 0.02]], 0.16, { knock: 0.5 }),
    xylo: (f) => bar(f, [[1, 1, 0.16], [3, 0.35, 0.07], [6.1, 0.12, 0.03]], 0.6, { knock: 0.3 }),
    glock: (f) => bar(f, [[1, 1, 0.75], [2.756, 0.3, 0.3], [5.4, 0.12, 0.12]], 1.8),
    box: (f) => bar(f, [[1, 1, 0.7], [2, 0.22, 0.4], [3.01, 0.13, 0.25], [6.3, 0.1, 0.08]], 1.7, { knock: 0.06 }),
    kalimba: (f) => bar(f, [[1, 1, 0.62 * low(f, 0.3)], [2.01, 0.1, 0.3], [6.27, 0.13, 0.07]], 1.6, { knock: 0.16 }),
    vibes: (f) => bar(f, [[1, 1, 1.5], [4, 0.2, 0.35], [9.8, 0.03, 0.08]], 3, { tremble: 0.3 }),
    glassy: (f) => bar(f, [[1, 1, 0.24], [2, 0.42, 0.15], [3.01, 0.2, 0.1], [5, 0.08, 0.06]], 0.8),
    metal: (f) => bar(f, [[1, 1, 1.6], [1.47, 0.7, 1.1], [2.09, 0.5, 0.8], [2.56, 0.35, 0.5], [3.9, 0.2, 0.3]], 3.6),
    felt,
    /** An upright piano that nobody has tuned for a while: each note has three strings, a little apart. */
    rag: (f) => {
        const out = samples(0.9 * low(f, 0.3) + 0.1);
        for (const [cents, side] of [[-5, 0.8], [0, 1], [6, 0.7]]) {
            const own = f * 2 ** (cents / 1200);
            for (let n = 1; n <= 12; n++) {
                const w = (TAU * n * own * Math.sqrt(1 + 0.0005 * n * n)) / RATE;
                if (w > Math.PI * 0.7) break;
                const fades = Math.exp(-1 / (((0.62 * low(f, 0.4)) / n ** 0.6) * RATE));
                let a = (side * (n === 1 ? 0.8 : 1)) / n ** 0.95;
                for (let i = 0; i < out.length; i++) {
                    out[i] += Math.sin(w * i + n) * a;
                    a *= fades;
                }
            }
        }
        topped(out);
        fade(band(noise('white', 0.012, Math.round(f), 0.3), 900, 5200), { outFor: 0.012 }).forEach((one, i) => (out[i] += one));
        return topped(fade(out, { inFor: 0.0015, outFor: 0.12 }));
    },
    pad: (f, seconds, seed) => strings(f, seconds, 900, { attack: 0.7, release: 0.9, detune: 9, shiver: 0.0016, seed }),
    slow: (f, seconds, seed) => strings(f, seconds, 620, { attack: 1.6, release: 1.8, detune: 11, shiver: 0.001, seed }),
    horn: (f, seconds, seed) => strings(f, seconds, 760, { attack: 0.16, release: 0.4, detune: 4, seed }),
    thin: (f, seconds, seed) => strings(f, seconds, 3200, { attack: 1.8, release: 1.2, detune: 14, shiver: 0.004, seed }),
    spicc: (f) => {
        const out = strings(f, 0.16, 2100, { attack: 0.012, release: 0.14, detune: 8, seed: 3 });
        for (let i = 0; i < out.length; i++) out[i] *= Math.exp((-7 * i) / RATE);
        return topped(out);
    },
    reed: (f, seconds) => held(wave('reed', ODD), f, seconds, { attack: 0.035, release: 0.08, detune: 0, shiver: 0.003, breath: 0.05 }),
    pipe: (f, seconds) => held(wave('pipe', PIPE), f, seconds, { attack: 0.05, release: 0.1, detune: 0, shiver: 0.004, breath: 0.09 }),
    tuba: (f, seconds) => {
        const out = held(wave('brass', BRASS), f, seconds, { attack: 0.03, release: 0.09, detune: 0 });
        for (let i = 0; i < out.length; i++) out[i] *= 0.55 + 0.45 * Math.exp((-9 * i) / RATE);
        return topped(out);
    },
    sub: (f, seconds) => held(wave('sub', [1, 0.12]), f, seconds, { attack: 0.35, release: 0.5, detune: 0 }),
    drum: (f) => {
        const out = samples(0.55);
        let phase = 0;
        for (let i = 0; i < out.length; i++) {
            const t = i / RATE;
            phase += (TAU * f * (1 + 0.55 * Math.exp(-28 * t))) / RATE;
            out[i] = Math.sin(phase) * Math.exp(-8.5 * t);
        }
        fade(biquad(noise('white', 0.03, 5, 0.5), 'lowpass', 1600), { outFor: 0.03 }).forEach((one, i) => (out[i] += one));
        return topped(fade(out, { inFor: 0.001, outFor: 0.1 }));
    },
};

/** Noise that keeps the time: `from`…`to` hertz, bursts at their milliseconds, `fades` seconds of the last one. */
function hiss(from, to, bursts, fades, seed) {
    const out = samples(bursts.at(-1) / 1000 + fades * 5);
    const next = random(seed);
    for (let i = 0; i < out.length; i++) {
        const ms = (i / RATE) * 1000;
        let k = 0;
        bursts.forEach((at, n) => {
            if (ms >= at) k = Math.max(k, Math.exp(-(ms - at) / 1000 / (n === bursts.length - 1 ? fades : 0.004)));
        });
        out[i] = next() * k;
    }
    return topped(fade(band(out, from, to), { inFor: 0.0008, outFor: fades }));
}
export const BEAT = {
    snap: () => hiss(1300, 3600, [0, 9], 0.022, 3),
    clap: () => hiss(800, 3200, [0, 10, 21], 0.05, 5),
    brush: () => fade(hiss(2600, 9500, [0], 0.055, 7), { inFor: 0.014 }),
    shaker: () => fade(hiss(5200, 11000, [0], 0.018, 11), { inFor: 0.006 }),
};

// ——— A room around it all ———

/** Eight echoes that feed each other: `seconds` until the sound is gone. */
function room(send, seconds) {
    const lengths = [1423, 1777, 2153, 2557, 2999, 3467, 3989, 4603];
    const lines = lengths.map((n) => new Float32Array(n));
    const gains = lengths.map((n) => 10 ** ((-3 * n) / (RATE * seconds)));
    const dull = new Float32Array(8);
    const left = new Float32Array(send.length);
    const right = new Float32Array(send.length);
    const early = Math.round(0.014 * RATE);
    const taken = new Float32Array(8);
    for (let i = 0; i < send.length; i++) {
        const dry = i >= early ? send[i - early] : 0;
        let sum = 0;
        for (let k = 0; k < 8; k++) {
            const value = lines[k][i % lengths[k]];
            dull[k] += 0.62 * (value - dull[k]);
            taken[k] = dull[k] * gains[k];
            sum += taken[k];
        }
        for (let k = 0; k < 8; k++) lines[k][i % lengths[k]] = dry * 0.35 + taken[k] - sum / 4;
        left[i] = taken[0] - taken[2] + taken[4] - taken[6];
        right[i] = taken[1] - taken[3] + taken[5] - taken[7];
    }
    return [left, right];
}

// ——— Harmony ———

const CHORDS = {
    M: [0, 4, 7], m: [0, 3, 7], M7: [0, 4, 7, 11], m7: [0, 3, 7, 10], 7: [0, 4, 7, 10], sus4: [0, 5, 7], sus2: [0, 2, 7], add9: [0, 4, 7, 14],
    M9: [0, 4, 7, 11, 14], m9: [0, 3, 7, 10, 14], dim: [0, 3, 6], mM7: [0, 3, 7, 11], '7sus4': [0, 5, 7, 10], sharp: [0, 4, 7, 11, 18], '7b9': [0, 4, 7, 10, 13],
};
/** "0m 5m 7:7" → chords: a step from the key, then what is built on it. */
const progression = (text) => text.split(' ').map((one) => /^(\d+):?(.+)$/.exec(one)).map(([, step, kind]) => ({ step: Number(step), notes: CHORDS[kind].map((n) => n + Number(step)) }));
/** The chord's notes from `from` up, as many as asked: what an arpeggio goes over. */
function ladder(chord, key, from, count) {
    const classes = [...new Set(chord.notes.map((n) => (((key + n) % 12) + 12) % 12))];
    const out = [];
    for (let midi = from; out.length < count; midi++) if (classes.includes(midi % 12)) out.push(midi);
    return out;
}
/** A chord's step near a pitch: basses stay in one octave, tunes near the voice of the chord. */
const near = (midi, centre) => midi + 12 * Math.round((centre - midi) / 12);

// ——— Moods. A bar's number from 0, a beat may be a fraction; `p` how far the way to the fork is ———

const MOODS = {
    sneaky: {
        about: 'on tiptoe: plucked strings and snapping fingers; a comedy of secrets',
        tones: ['funny'],
        room: 1, keys: [48, 50, 52], swing: 0.62,
        harmony: ['0m 0m 5m 7:7 0m 8M 2dim 7:7', '0m 10M 8M 7:7 0m 5m 7:7 7:7'],
        play({ bars, chord, note, beat, key, choose }) {
            const tune = choose([[[2, 7], [2.5, 8], [3, 7], [3.5, 3], [4, 0]], [[2, 12], [2.5, 11], [3, 10], [3.5, 8], [4, 7]], [[1, 0], [1.5, 3], [2, 6], [3, 7]]]);
            for (let b = 0; b < bars; b++) {
                const c = chord(b);
                const root = near(key + c.step, 38);
                note('bass', b, 0, root, { k: 0.95 });
                note('bass', b, 2, root + 7, { k: 0.75 });
                const next = near(key + chord(b + 1).step, 38);
                if (next !== root) note('bass', b, 3.5, next + (next > root ? -1 : 1), { k: 0.6 });
                for (const at of [1, 3]) ladder(c, key, 58, 3).slice(1).forEach((midi, i) => note('pizz', b, at, midi, { k: 0.5, pan: 0.3 - 0.5 * i }));
                if (b >= 1) for (const at of [1, 3]) beat('snap', b, at, { k: 0.34, pan: -0.35, send: 0.3 });
                if (b % 4 === 1) for (const [at, up] of tune) note('reed', b, at, near(key, 62) + up, { k: 0.34, long: 0.42, pan: 0.15, send: 0.35 });
            }
        },
        ask: { chord: '7:7b9', who: 'pizz', tick: 'wood', tune: ['reed', [7, 8, 11]], at: 62 },
    },
    tender: {
        about: 'a piano with felt on it and quiet strings; love, a parting, a late evening',
        tones: ['tender'],
        room: 2.4, keys: [49, 53, 55], swing: 0.5,
        harmony: ['0M7 9m7 5M9 7:7sus4', '5M9 7:7sus4 4m7 9m7', '0add9 7M 9m7 5M7'],
        play({ bars, chord, note, key, p, choose }) {
            const walk = choose([[0, 2, 3, 4, 5, 4, 3, 2], [0, 1, 3, 2, 4, 3, 2, 1], [0, 2, 4, 3, 5, 3, 4, 2]]);
            for (let b = 0; b < bars; b++) {
                const c = chord(b);
                note('felt', b, 0, near(key + c.step, 42), { k: 0.55, long: 3.6, send: 0.3 });
                const steps = ladder(c, key, 55, 6);
                walk.forEach((step, i) => note('felt', b, i / 2, steps[step], { k: 0.3 + 0.1 * (i % 4 === 0) + 0.06 * p(b), long: 1.1, pan: -0.25 + 0.08 * step, send: 0.4 }));
                if (b % 2 === 1) {
                    const top = ladder(c, key, 74, 3);
                    note('felt', b, 0, top[1], { k: 0.36, long: 1.4, pan: 0.25, send: 0.55 });
                    note('felt', b, 2.5, top[0], { k: 0.32, long: 1.4, pan: 0.25, send: 0.55 });
                }
                if (b >= 1) ladder(c, key, 52, 4).forEach((midi, i) => note('pad', b, 0, midi, { k: 0.1 + 0.05 * p(b), long: 4, pan: i % 2 ? 0.7 : -0.7, send: 0.4 }));
            }
        },
        ask: { chord: '5add9', who: 'felt', tick: null, tune: ['felt', [7, 9, 14]], at: 74 },
    },
    brave: {
        about: 'low strings that drive forward and drums; the sea, a road, a chase',
        tones: ['brave'],
        room: 1.5, keys: [48, 50, 53], swing: 0.5,
        harmony: ['0m 8M 3M 10M 0m 5m 8M 7M', '0m 10M 8M 10M 0m 3M 5m 7M'],
        play({ bars, chord, note, key, p, choose }) {
            const drive = choose([[0, 0, 7, 0, 12, 0, 7, 0], [0, 7, 0, 12, 0, 7, 12, 7], [0, 0, 12, 0, 7, 0, 12, 7]]);
            for (let b = 0; b < bars; b++) {
                const c = chord(b);
                const root = near(key + c.step, 50);
                drive.forEach((up, i) => note('spicc', b, i / 2, root + up, { k: (i % 2 ? 0.34 : 0.46) + 0.12 * p(b), pan: -0.3, send: 0.25 }));
                for (const at of [0, 2]) note('spicc', b, at, root - 12, { k: 0.55, pan: 0.2, send: 0.2 });
                note('drum', b, 0, 40, { k: 0.75, send: 0.3 });
                note('drum', b, 1.5, 47, { k: 0.4, pan: 0.3, send: 0.3 });
                note('drum', b, 3, 45, { k: 0.5, pan: -0.3, send: 0.3 });
                if (b % 2) note('drum', b, 3.5, 47, { k: 0.45, pan: 0.3, send: 0.3 });
                if (b >= 1) ladder(c, key, 55, 3).forEach((midi, i) => note('horn', b, 0, midi, { k: 0.14 + 0.12 * p(b), long: 3.9, pan: 0.5 - 0.5 * i, send: 0.4 }));
                if (b >= 2) ladder(c, key, 72, 4).forEach((midi, i) => note('harp', b, 1 + i / 2, midi, { k: 0.26, pan: 0.45, send: 0.35 }));
            }
        },
        ask: { chord: '7sus4', who: 'spicc', tick: 'drum', tune: null, at: 50, dense: true },
    },
    cold: {
        about: 'a double bass, a vibraphone and a brush; a clue, a museum at night, a question to a witness',
        tones: ['tense'],
        room: 2.2, keys: [50, 52, 53], swing: 0.64,
        harmony: ['0mM7 0m7 8M7 7:7 0mM7 5m9 2dim 7:7', '0m7 0mM7 5m7 5m7 8M7 7:7 0mM7 7:7'],
        play({ bars, chord, note, beat, key }) {
            for (let b = 0; b < bars; b++) {
                const c = chord(b);
                const root = near(key + c.step, 40);
                note('bass', b, 0, root, { k: 0.9 });
                note('bass', b, 2.5, root + (b % 2 ? 6 : 7), { k: 0.6 });
                if (b % 2) note('bass', b, 3.5, near(key + chord(b + 1).step, 40) - 1, { k: 0.55 });
                ladder(c, key, 62, 3).forEach((midi, i) => note('vibes', b, b % 2 ? 1.5 : 1, midi, { k: 0.3, pan: -0.4 + 0.3 * i, send: 0.5 }));
                for (const at of [1, 3]) beat('brush', b, at, { k: 0.14, pan: 0.35, send: 0.25 });
                if (b % 2 === 0) for (const at of [2, 2.5]) note('felt', b, at, ladder(c, key, 79, 2)[1], { k: at === 2 ? 0.3 : 0.2, long: 0.8, pan: 0.4, send: 0.75 });
            }
        },
        ask: { chord: '7:7b9', who: 'vibes', tick: 'bass', tune: ['felt', [6, 7, 13]], at: 64 },
    },
    warm: {
        about: 'a small waltz of wood and strings; a bakery, an old town, friends',
        tones: ['warm'],
        room: 1.3, keys: [52, 55, 57], swing: 0.5,
        harmony: ['0M 9m 5M 7M 0M 4m 5M 7:7', '0M 0M 5M 0M 9m 2m 7M 7:7'],
        play({ bars, chord, note, key, choose }) {
            const turns = choose([[[0, 1, 2], [2, 2, 1]], [[0, 2, 1.5], [1.5, 1, 1.5]], [[0, 0, 1], [1, 1, 1], [2, 2, 1]]]);
            for (let b = 0; b < bars; b++) {
                const c = chord(b);
                note('bass', b, 0, near(key + c.step, 41) + (b % 2 ? 7 : 0), { k: 0.85 });
                for (const at of [1, 2]) ladder(c, key, 60, 3).slice(1).forEach((midi, i) => note('marimba', b, at, midi, { k: 0.4, pan: -0.35 + 0.25 * i, send: 0.25 }));
                ladder(c, key, 55, 3).forEach((midi, i) => note('reed', b, 0, midi, { k: 0.055, long: 2.8, pan: 0.5 - 0.5 * i, send: 0.3 }));
                if (b >= 1) {
                    const steps = ladder(c, key, 72, 4);
                    if (b % 4 === 0) note('pipe', b, 0, steps[2], { k: 0.3, long: 2.6, pan: 0.2, send: 0.45 });
                    else for (const [at, step, long] of turns) note('pipe', b, at, steps[(step + b) % 4], { k: 0.28, long: long * 0.85, pan: 0.2, send: 0.45 });
                }
                if (b % 4 === 3) ladder(c, key, 84, 3).forEach((midi, i) => note('glock', b, i, midi, { k: 0.12, pan: 0.5, send: 0.5 }));
            }
        },
        ask: { chord: '7:7sus4', who: 'marimba', tick: 'wood', tune: ['pipe', [2, 5, 7]], at: 67 },
    },
    strange: {
        about: 'glassy drops with an echo over a low hum; space, machines, something not ours',
        tones: ['strange'],
        room: 2.6, keys: [47, 48, 50, 52], swing: 0.5,
        harmony: ['0sharp 0M7 2M 2M 9m9 9m7 2M 2M', '0M7 2M 0sharp 2M 4m7 4m7 2M 2M'],
        play({ bars, chord, note, key, p, choose, luck }) {
            const walk = choose([[0, 2, 4, 5, 3, 5, 4, 2], [0, 3, 1, 4, 2, 5, 3, 4], [5, 4, 2, 0, 1, 3, 4, 2]]);
            for (let b = 0; b < bars; b++) {
                const c = chord(b);
                const steps = ladder(c, key, 69, 6);
                walk.forEach((step, i) => {
                    const at = { k: 0.34 - 0.05 * (i % 2), pan: -0.5 + 0.2 * step, send: 0.4 };
                    note('glassy', b, i / 2, steps[step], at);
                    // The echo, three quarters of a beat later, on the other side.
                    note('glassy', b, i / 2 + 0.75, steps[step], { ...at, k: at.k * 0.4, pan: -at.pan });
                });
                if (b % 2 === 0) note('sub', b, 0, near(key, 36), { k: 0.3, long: 7.6 });
                ladder(c, key, 55, 4).forEach((midi, i) => note('slow', b, 0, midi, { k: 0.1 + 0.06 * p(b), long: 4, pan: i % 2 ? 0.8 : -0.8, send: 0.5 }));
                if (luck() < 0.5) note('metal', b, 2 + luck(), 86 + Math.floor(luck() * 7), { k: 0.05, pan: luck() * 1.6 - 0.8, send: 0.8 });
            }
        },
        ask: { chord: '1M7', who: 'glassy', tick: 'sub', tune: null, at: 73, dense: true },
    },
    gentle: {
        about: 'a kalimba and a soft bass; neighbours, small kindness, a morning',
        tones: ['warm', 'tender'],
        room: 1.6, keys: [47, 48, 50, 53], swing: 0.54,
        harmony: ['0M 7M 9m 5M 0M 4m 5M 7sus4', '5M9 0M 7sus4 9m7 5M9 0M 7sus4 7M'],
        play({ bars, chord, note, beat, key, choose }) {
            const walk = choose([[0, 2, 1, 3, 4, 3, 2, 1], [0, 1, 2, 4, 3, 1, 2, 3], [0, 3, 2, 1, 4, 2, 3, 1]]);
            for (let b = 0; b < bars; b++) {
                const c = chord(b);
                const root = near(key + c.step, 41);
                note('bass', b, 0, root, { k: 0.62 });
                note('bass', b, 2.5, root + 7, { k: 0.42 });
                const steps = ladder(c, key, 64, 5);
                walk.forEach((step, i) => note('kalimba', b, i / 2, steps[step], { k: 0.42 - 0.08 * (i % 2), pan: -0.3 + 0.15 * step, send: 0.3 }));
                if (b % 2 === 1) {
                    const top = ladder(c, key, 76, 3);
                    note('kalimba', b, 1, top[1], { k: 0.4, pan: 0.35, send: 0.45 });
                    note('kalimba', b, 2.5, top[0], { k: 0.36, pan: 0.35, send: 0.45 });
                }
                if (b >= 2) for (let i = 1; i < 8; i += 2) beat('shaker', b, i / 2, { k: 0.07, pan: 0.5 });
                if (b >= 1) ladder(c, key, 55, 3).forEach((midi, i) => note('pad', b, 0, midi, { k: 0.075, long: 4, pan: i % 2 ? 0.7 : -0.7, send: 0.35 }));
            }
        },
        ask: { chord: '5add9', who: 'kalimba', tick: 'wood', tune: ['kalimba', [7, 9, 14]], at: 72 },
    },
    fairy: {
        about: 'a music box and a harp, a little uneasy; a forest, a tale, a moon',
        tones: ['wonder'],
        room: 2.2, keys: [54, 57, 59], swing: 0.5,
        harmony: ['0m 7M 0m 8M 5m 0m 2dim 7M', '0m 10M 8M 7M 0m 5m 7:7 7:7'],
        play({ bars, chord, note, key, choose }) {
            const tune = choose([[[0, 1], [1, 2], [2, 3]], [[0, 3], [1.5, 2], [2, 1]], [[0, 2], [1, 1], [1.5, 2], [2, 3]]]);
            for (let b = 0; b < bars; b++) {
                const c = chord(b);
                note('bass', b, 0, near(key + c.step, 43), { k: 0.55 });
                ladder(c, key, 57, 6).forEach((midi, i) => note('harp', b, i / 2, midi, { k: 0.34 - 0.03 * i, pan: -0.45 + 0.12 * i, send: 0.35 }));
                const steps = ladder(c, key, 79, 4);
                if (b % 2 === 0) for (const [at, step] of tune) note('box', b, at, steps[step], { k: 0.36, pan: 0.25, send: 0.45 });
                else note('box', b, 0, steps[1], { k: 0.36, pan: 0.25, send: 0.5 });
                if (b >= 2) ladder(c, key, 57, 3).forEach((midi, i) => note('pad', b, 0, midi, { k: 0.08, long: 3, pan: i % 2 ? 0.7 : -0.7, send: 0.5 }));
            }
        },
        ask: { chord: '7M', who: 'harp', tick: 'wood', tune: ['box', [7, 8, 11]], at: 69 },
    },
    drift: {
        about: 'long slow strings and a lonely piano; a night train, a memory, time that is out of joint',
        tones: ['strange', 'tender'],
        room: 3.6, keys: [48, 50, 53], swing: 0.5,
        harmony: ['0sus2 0sus2 8M7 8M7 5m9 5m9 7:7sus4 7:7sus4', '0m9 0m9 5m9 5m9 8M7 8M7 10sus2 10sus2'],
        play({ bars, chord, note, key, luck, p }) {
            for (let b = 0; b < bars; b++) {
                const c = chord(b);
                if (b % 2 === 0) {
                    note('sub', b, 0, near(key + c.step, 38), { k: 0.26, long: 7.4 });
                    ladder(c, key, 52, 5).forEach((midi, i) => note('slow', b, 0, midi, { k: 0.17, long: 7.6, pan: i % 2 ? 0.8 : -0.8, send: 0.5 }));
                }
                const steps = ladder(c, key, 72, 5);
                const first = Math.floor(luck() * 3) + 1;
                note('felt', b, b % 2 ? 1 : 0, steps[first], { k: 0.42, long: 2.4, pan: 0.2, send: 0.9 });
                note('felt', b, b % 2 ? 2.5 : 1.5, steps[first - 1], { k: 0.3, long: 2.4, pan: -0.2, send: 0.9 });
                if (p(b) > 0.5) note('glassy', b, 3, steps[4], { k: 0.12, pan: 0.6, send: 0.9 });
            }
        },
        ask: { chord: '7:7sus4', who: 'felt', tick: null, tune: ['glassy', [7, 10, 14]], at: 74 },
    },
    dread: {
        about: 'a low drone and two high notes that rub; something is behind the door',
        tones: ['scary'],
        room: 4.2, keys: [48, 50, 51], swing: 0.5,
        harmony: ['0m 0m 1M 0m'],
        play({ bars, note, key, luck, p }) {
            for (let b = 0; b < bars; b += 2) {
                const long = Math.min(8, (bars - b) * 4);
                note('sub', b, 0, near(key, 36), { k: 0.22, long });
                for (const [midi, pan] of [[near(key, 43), -0.5], [near(key, 43) + 7, 0.5]]) note('slow', b, 0, midi, { k: 0.24, long, pan, send: 0.4 });
                for (const [midi, pan] of [[near(key, 74), -0.8], [near(key, 74) + 1, 0.8]]) note('thin', b, 1, midi, { k: 0.09 + 0.12 * p(b), long: long - 1.5, pan, send: 0.9 });
                if (b % 4 === 0) for (const up of [0, 6]) note('felt', b, 0, near(key, 43) + up, { k: up ? 0.35 : 0.5, long: 5, send: 0.9 });
                note('metal', b, 3 + 3 * luck(), near(key, 62) + [1, 6, 11][Math.floor(luck() * 3)], { k: 0.06, pan: luck() * 1.4 - 0.7, send: 1 });
            }
        },
        ask: { chord: '1M', who: 'thin', tick: 'sub', tune: null, at: 74 },
    },
    absurd: {
        about: 'a small brass band in a hurry; things that talk, a day gone wrong',
        tones: ['funny'],
        room: 0.8, keys: [46, 48, 51], swing: 0.5,
        harmony: ['0M 7:7 7:7 0M 5M 0M 7:7 0M', '0M 0M 7:7 7:7 0M 5M 7:7 0M'],
        play({ bars, chord, note, beat, key, choose }) {
            const tune = choose([[[0, 12], [0.5, 11], [1, 12], [1.5, 16], [2, 19]], [[0, 7], [0.5, 8], [1, 9], [2, 12], [2.5, 9], [3, 12]], [[0, 12], [0.5, 16], [1, 15], [1.5, 16], [2.5, 12]]]);
            for (let b = 0; b < bars; b++) {
                const c = chord(b);
                const root = near(key + c.step, 38);
                note('tuba', b, 0, root, { k: 0.7, long: 0.7, send: 0.15 });
                note('tuba', b, 2, root + (b % 2 ? -5 : 7), { k: 0.6, long: 0.7, send: 0.15 });
                for (const at of [1, 3]) {
                    ladder(c, key, 58, 3).forEach((midi, i) => note('pizz', b, at, midi, { k: 0.42, pan: -0.35 + 0.3 * i, send: 0.2 }));
                    beat('brush', b, at, { k: 0.22, pan: 0.3 });
                }
                const low4 = b % 4;
                if (low4 === 0 || low4 === 2) for (const [at, up] of tune) note('xylo', b, at, near(key + c.step, 67) + up, { k: 0.3, pan: 0.3, send: 0.2 });
                if (low4 === 1) [[2, 7], [2.5, 6], [3, 5], [3.5, 4]].forEach(([at, up]) => note('reed', b, at, near(key + c.step, 60) + up, { k: 0.24, long: 0.4, pan: -0.2, send: 0.2 }));
                if (low4 === 3) [3, 3.33, 3.67].forEach((at, i) => note('wood', b, at, 84 + 3 * i, { k: 0.3, pan: 0.4 }));
            }
        },
        ask: { chord: '7:7', who: 'pizz', tick: 'wood', tune: ['xylo', [4, 5, 10]], at: 64 },
    },
    stride: {
        about: 'an old piano that strides with the left hand, a clarinet and a washboard; a cartoon of the thirties, a chase after a hat',
        tones: ['funny'],
        room: 0.7, keys: [46, 48, 51, 53], swing: 0.64,
        harmony: ['0M 9:7 2:7 7:7 0M 9:7 2:7 7:7', '0M 4:7 9:7 2:7 7:7 0M 2:7 7:7', '0M 0:7 5M 2dim 0M 9:7 2:7 7:7'],
        play({ bars, chord, note, beat, key, choose }) {
            const tune = choose([
                [[0, 12], [0.5, 9], [1.5, 7], [2, 12], [2.5, 9], [3.5, 7]],
                [[0, 7], [0.5, 9], [1, 12], [2, 16], [2.5, 15], [3, 16]],
                [[0.5, 12], [1, 16], [1.5, 12], [2.5, 9], [3, 12], [3.5, 7]],
            ]);
            for (let b = 0; b < bars; b++) {
                const c = chord(b);
                const root = near(key + c.step, 38);
                // The left hand: a low note, a chord in the middle, and so on without end.
                note('rag', b, 0, root, { k: 0.6, pan: -0.15 });
                note('rag', b, 2, root + (b % 2 ? -5 : 7), { k: 0.52, pan: -0.15 });
                for (const at of [1, 3]) {
                    ladder(c, key, 55, 3).forEach((midi, i) => note('rag', b, at + 0.012 * i, midi, { k: 0.3, pan: -0.1 }));
                    if (b >= 1) beat('brush', b, at, { k: 0.2, pan: 0.3 });
                }
                if (b >= 1) for (let i = 1; i < 8; i += 2) beat('shaker', b, i / 2, { k: 0.08, pan: 0.4 });
                // The right hand talks for two bars, the clarinet answers, then all of them hurry to the end of the line.
                const turn = b % 4;
                if (turn < 2) for (const [at, up] of tune) note('rag', b, at, near(key + c.step, 67) + up, { k: 0.34, pan: 0.25 });
                if (turn === 2) [[0.5, 7], [1, 9], [1.5, 12], [2, 14], [2.5, 15], [3, 16]].forEach(([at, up]) => note('reed', b, at, near(key + c.step, 62) + up, { k: 0.26, long: at === 3 ? 0.9 : 0.42, pan: 0.1, send: 0.25 }));
                if (turn === 3) ladder(c, key, 60, 8).forEach((midi, i) => note('rag', b, i / 2, midi, { k: 0.26 + 0.015 * i, pan: 0.25 }));
            }
        },
        ask: { chord: '7:7b9', who: 'rag', tick: 'wood', tune: ['reed', [4, 5, 10]], at: 62 },
    },
    bright: {
        about: 'a ukulele, clapping hands and little bells; summer, a wild idea, family',
        tones: ['brave', 'funny'],
        room: 1, keys: [53, 55, 57], swing: 0.54,
        harmony: ['0M 7M 9m 5M 0M 7M 5M 7M', '0M 5M 9m 7M 0M 5M 2m 7sus4'],
        play({ bars, chord, note, beat, key, choose }) {
            const tune = choose([[[0, 2], [0.5, 1], [1, 2], [2, 3]], [[0, 0], [1, 1], [1.5, 2], [2.5, 1]], [[0.5, 1], [1, 2], [1.5, 3], [2.5, 2], [3, 1]]]);
            for (let b = 0; b < bars; b++) {
                const c = chord(b);
                const four = ladder(c, key, 60, 4);
                for (const [at, down, k] of [[0, 1, 0.5], [1, 1, 0.42], [1.5, 0, 0.3], [2.5, 0, 0.34], [3, 1, 0.42], [3.5, 0, 0.3]]) {
                    (down ? four : [...four].reverse()).forEach((midi, i) => note('uke', b, at + 0.022 * i, midi, { k: k * 0.7, pan: -0.25, send: 0.2 }));
                }
                const root = near(key + c.step, 41);
                note('bass', b, 0, root, { k: 0.7 });
                note('bass', b, 1.5, root + 7, { k: 0.45 });
                note('bass', b, 2, root, { k: 0.6 });
                if (b >= 1) for (const at of [1, 3]) beat('clap', b, at, { k: 0.26, pan: 0.2, send: 0.3 });
                for (let i = 0; i < 8; i++) beat('shaker', b, i / 2, { k: i % 2 ? 0.09 : 0.05, pan: 0.5 });
                if (b % 4 !== 3) {
                    const steps = ladder(c, key, 79, 4);
                    for (const [at, step] of tune) note('glock', b, at, steps[step], { k: 0.2, pan: 0.4, send: 0.35 });
                }
            }
        },
        ask: { chord: '7sus4', who: 'uke', tick: 'wood', tune: ['glock', [7, 9, 12]], at: 67 },
    },
};

export const MOOD_NAMES = Object.keys(MOODS);
/** What a mood is, for the model that chooses it. */
export const moodsAbout = () => MOOD_NAMES.map((name) => ({ name, about: MOODS[name].about }));
/** The moods that go with a tone, the best first. */
export const moodsFor = (tone) => MOOD_NAMES.filter((name) => MOODS[name].tones.includes(tone)).sort((a, b) => MOODS[a].tones.indexOf(tone) - MOODS[b].tones.indexOf(tone));

// ——— Putting it together ———

/** A number from a word: the same series, the same music. */
function seedOf(word) {
    let h = 2166136261;
    for (const char of String(word)) h = Math.imul(h ^ char.codePointAt(0), 16777619);
    return h >>> 0 || 1;
}

/** One turn of a filter over the whole sound: coefficients as in the cookbook of Robert Bristow-Johnson. */
function filtered(input, [b0, b1, b2, a0, a1, a2]) {
    const out = new Float32Array(input.length);
    let [x1, x2, y1, y2] = [0, 0, 0, 0];
    for (let i = 0; i < input.length; i++) {
        const x = input[i];
        const y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
        out[i] = y;
        [x2, x1, y2, y1] = [x1, x, y1, y];
    }
    return out;
}

/** Quieter by `db` around `f`: there the voice is. */
function dip(input, f, db, q = 0.7) {
    const a = 10 ** (db / 40);
    const w = (TAU * f) / RATE;
    const alpha = Math.sin(w) / (2 * q);
    const cos = Math.cos(w);
    return filtered(input, [1 + alpha * a, -2 * cos, 1 - alpha * a, 1 + alpha / a, -2 * cos, 1 - alpha / a]);
}

/** Quieter by `db` below `f`: a phone does not play it, and headphones would hum. */
function lessBass(input, f, db) {
    const a = 10 ** (db / 40);
    const w = (TAU * f) / RATE;
    const cos = Math.cos(w);
    const k = 2 * Math.sqrt(a) * (Math.sin(w) / 2) * Math.SQRT2;
    return filtered(input, [a * (a + 1 - (a - 1) * cos + k), 2 * a * (a - 1 - (a + 1) * cos), a * (a + 1 - (a - 1) * cos - k), a + 1 + (a - 1) * cos + k, -2 * (a - 1 + (a + 1) * cos), a + 1 + (a - 1) * cos - k]);
}

/** How loud it is on a phone: the average of what is above the bass, over the first `n` samples. */
export function heard(sides, n) {
    let sum = 0;
    for (const side of sides) {
        const above = biquad(side, 'highpass', 220);
        for (let i = 0; i < Math.min(n, above.length); i++) sum += above[i] * above[i];
    }
    return Math.sqrt(sum / (sides.length * Math.max(1, n)));
}

/**
 * The music of an episode: `cards` the second its fork comes (null: it has none), `total` its length. The answer is two
 * channels, the tempo it came to and every note, for the tests.
 */
export function compose({ mood, seed = '', cards = null, total, dark = false }) {
    const score = MOODS[mood];
    if (!score) throw new Error(`no such music: ${mood}`);
    const next = random(seedOf(`${mood} ${seed}`));
    const luck = () => (next() + 1) / 2;
    for (let i = 0; i < 12; i++) luck();
    const choose = (list) => list[Math.floor(luck() * list.length) % list.length];
    const { bars, beats, step } = pace(mood, cards ?? total);
    const key = choose(score.keys);
    const chords = progression(choose(score.harmony));
    // The bar before the fork is on the way to it, whatever the round of chords says.
    const chord = (b) => (cards !== null && bars > 2 && b === bars - 1 ? progression('7M')[0] : chords[b % chords.length]);

    const length = Math.ceil(total * RATE);
    const left = new Float32Array(length);
    const right = new Float32Array(length);
    const send = new Float32Array(length);
    const notes = [];
    const made = new Map();
    const lay = (name, make, when, { k = 0.5, pan = 0, send: wet = 0.2 } = {}) => {
        if (!made.has(name)) made.set(name, make());
        const sound = made.get(name);
        const from = Math.round(Math.max(0, when) * RATE);
        const loud = k * (0.94 + 0.12 * luck());
        const l = loud * Math.cos(((pan + 1) * Math.PI) / 4);
        const r = loud * Math.sin(((pan + 1) * Math.PI) / 4);
        const end = Math.min(sound.length, length - from);
        for (let i = 0; i < end; i++) {
            left[from + i] += sound[i] * l;
            right[from + i] += sound[i] * r;
            send[from + i] += sound[i] * loud * wet;
        }
    };
    const when = (b, at) => {
        const whole = Math.floor(at);
        const part = at - whole;
        // Swing: the second half of a beat comes a little later.
        return (b * beats + whole + (Math.abs(part - 0.5) < 0.01 ? score.swing : part)) * step;
    };
    const note = (who, b, at, midi, { long = 1, ...how } = {}) => {
        const start = when(b, at) + 0.004 * luck();
        if (start >= total) return;
        const seconds = Math.round(long * step * 20) / 20;
        const side = how.pan > 0 ? 2 : 1;
        notes.push({ who, at: start, midi, seconds });
        lay(`${who} ${midi} ${seconds} ${side}`, () => I[who](hz(midi), seconds, side), start, how);
    };
    const beat = (who, b, at, how) => {
        if (when(b, at) >= total) return;
        notes.push({ who, at: when(b, at) });
        lay(who, BEAT[who], when(b, at), how);
    };
    score.play({ bars, chord, note, beat, key, choose, luck, p: (b) => b / bars });

    if (cards !== null) {
        // The fork: one chord that wants to go on and does not, and a pulse that counts the seconds.
        const { chord: name, who, tick, tune, at, dense } = score.ask;
        const [wants] = progression(name);
        const rest = Math.ceil((total - cards) / step);
        const steps = ladder(wants, key, at, 4);
        const pair = [steps[0], steps[dark ? 1 : 2]];
        const root = near(key + wants.step, 38);
        for (const midi of ladder(wants, key, 55, 4)) note(dark ? 'slow' : 'pad', bars, 0, midi, { k: dark ? 0.13 : 0.1, long: rest, pan: midi % 2 ? 0.7 : -0.7, send: 0.5 });
        if (!dark) steps.forEach((midi, i) => note(who, bars, 0.03 * i, midi, { k: 0.46, long: 2, pan: -0.3 + 0.2 * i, send: 0.45 }));
        for (let i = 1; i < rest; i++) {
            const grows = 0.75 + (0.5 * i) / rest;
            const long = I[who].length > 1 ? 0.9 : 1;
            if (who === 'thin') {
                if (i === 1) for (const up of [0, 1]) note('thin', bars, 0, at + up, { k: 0.09, long: rest, pan: up ? 0.8 : -0.8, send: 0.8 });
            } else {
                note(who, bars, i, pair[i % 2], { k: 0.26 * grows, long, pan: i % 2 ? 0.25 : -0.25, send: 0.35 });
                if (dense) note(who, bars, i + 0.5, pair[i % 2], { k: 0.16 * grows, long: 0.5, pan: i % 2 ? 0.25 : -0.25, send: 0.35 });
            }
            if (tick === 'wood') note('wood', bars, i, i % 2 ? 79 : 84, { k: 0.2 * grows, pan: 0.15, send: 0.25 });
            else if (tick === 'drum') note('drum', bars, i, 40, { k: 0.4 * grows, send: 0.3 });
            else if (tick === 'bass') note('bass', bars, i, root, { k: 0.5 * grows });
            else if (tick === 'sub') note('sub', bars, i, near(root, 36), { k: 0.35 * grows, long: 0.3 });
        }
        if (tune) tune[1].forEach((up, i) => note(tune[0], bars, 1 + i, near(key, at) + up, { k: tune[0] === 'reed' ? 0.26 : 0.32, long: i === 2 ? 2 : 0.9, pan: 0.2, send: 0.5 }));
    }

    const [wetLeft, wetRight] = room(send, score.room);
    for (let i = 0; i < length; i++) {
        left[i] += 0.8 * wetLeft[i];
        right[i] += 0.8 * wetRight[i];
    }
    // No rumble, room for the voice, one loudness for every mood as a phone plays it, no sharp peaks.
    const sides = [left, right].map((side) => dip(lessBass(biquad(side, 'highpass', 40), 170, -5), 1900, -3.5));
    const loud = 0.062 / (heard(sides, Math.round((cards ?? total) * RATE)) || 1);
    for (const side of sides) {
        for (let i = 0; i < length; i++) side[i] = Math.tanh(side[i] * loud * 1.15) / 1.15;
        fade(side, { outFor: Math.min(0.5, total / 4) });
    }
    return { left: sides[0], right: sides[1], bpm: 60 / step, bars, key, notes };
}

/**
 * The same music from a record of the thirties: one channel through a horn, the disc a little off its centre, the needle in
 * the dust of the groove. As loud as it was up to the fork, `cards`.
 */
export function record({ left, right }, seed = '', cards = null) {
    const n = left.length;
    const upTo = Math.min(n, Math.round((cards ?? Infinity) * RATE));
    const turn = 60 / 78;
    const whole = new Float32Array(n);
    for (let i = 0; i < n; i++) {
        // The hole is not in the middle: every turn the pitch goes up and down by a quarter of a percent.
        const at = i + RATE * 0.0025 * ((turn / TAU) * Math.sin((TAU * i) / RATE / turn));
        const k = Math.max(0, Math.min(n - 2, Math.floor(at)));
        const part = at - k;
        whole[i] = 0.5 * ((left[k] + right[k]) * (1 - part) + (left[k + 1] + right[k + 1]) * part);
    }
    const thin = band(biquad(biquad(whole, 'highpass', 230), 'lowpass', 3700), 180, 4200);
    // The horn sings about a thousand hertz.
    const horn = band(thin, 750, 1500);
    for (let i = 0; i < n; i++) thin[i] += 0.5 * horn[i];
    const next = random(seedOf(`needle ${seed}`));
    const dust = new Float32Array(n);
    for (let i = 0; i < n; i++) {
        const luck = (next() + 1) / 2;
        // Seven small clicks a second, a large one once in a while; a scratch across the disc is heard at every turn.
        if (luck < 7 / RATE) dust[i] += next() * (0.25 + 0.5 * (next() ** 4));
        if (i % Math.round(turn * RATE) === 9000) dust[i] += 0.55;
    }
    const clicks = band(dust, 900, 5200);
    const air = band(noise('white', n / RATE + 0.01, 41, 1), 1200, 5200);
    // The membrane presses what is loud, so the level is found by trying: three times are enough.
    const loud = heard([left, right], upTo);
    const sung = new Float32Array(n);
    for (let gain = loud / (heard([thin, thin], upTo) || 1), k = 0; k < 3; k++) {
        for (let i = 0; i < n; i++) sung[i] = Math.tanh(thin[i] * gain * 1.1) / 1.1;
        gain *= Math.min(2, loud / (heard([sung, sung], upTo) || 1));
    }
    const out = [0, 1].map((side) => {
        const one = new Float32Array(n);
        for (let i = 0; i < n; i++) one[i] = sung[i] + clicks[i] * 0.075 + air[side ? i : n - 1 - i] * 0.0035;
        return one;
    });
    return { left: out[0], right: out[1] };
}

/** The music of an episode as WAV: two channels, 16 bits. `old`: it sounds from a gramophone. */
export function musicWav({ old = false, ...how }) {
    const music = compose(how);
    const { left, right } = old ? record(music, how.seed, how.cards) : music;
    return encodeWav(left, RATE, right);
}
