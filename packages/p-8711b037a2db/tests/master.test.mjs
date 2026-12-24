// The last touch on the sound is compared with what is known beforehand: tones of a known loudness and sharp clicks.
//
//   node --test tests/

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { loudnessOf, master, peakOf } from '../engine/master.mjs';

const RATE = 48000;
const tone = (f, seconds, k) => Float32Array.from({ length: Math.round(seconds * RATE) }, (_, i) => k * Math.sin((2 * Math.PI * f * i) / RATE));
const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a.toFixed(2)}, not ${b}`);
/** Something like speech with blows in it: words, pauses, and a click ten times louder than the rest. */
const talk = (seconds = 12) =>
    tone(180, seconds, 0.05).map((one, i) => {
        const t = i / RATE;
        const word = Math.sin(Math.PI * ((t * 2.2) % 1)) ** 2;
        const blow = Math.exp(-((t % 3) * 60)) * Math.sin(2 * Math.PI * 900 * (t % 3));
        return one * word * (t % 4 < 3.2 ? 1 : 0) + 0.8 * blow;
    });

test('the loudness is that of the standard', () => {
    // A tone of 997 Hz at −23 dB in both channels is −23 LUFS (EBU Tech 3341), at any rate of samples.
    const k = 10 ** (-23 / 20);
    near(loudnessOf([tone(997, 5, k), tone(997, 5, k)], RATE), -23, 0.1, 'both channels');
    near(loudnessOf([tone(997, 5, k)], RATE), -26, 0.1, 'one channel');
    // Silence between words does not make the words quieter.
    const pause = Float32Array.from([...tone(997, 4, k), ...new Float32Array(4 * RATE)]);
    near(loudnessOf([pause, pause], RATE), -23, 0.4, 'with a pause');
});

test('a peak between the samples is seen', () => {
    // A quarter of the rate shifted by 45°: every sample is 3 dB below the top of the wave.
    const wave = Float32Array.from({ length: 4800 }, (_, i) => Math.sin((Math.PI / 2) * i + Math.PI / 4));
    near(20 * Math.log10(Math.max(...wave)), -3, 0.05, 'the samples');
    near(peakOf([wave.subarray(100, 4700)]), 0, 0.5, 'the wave');
});

test('whatever the sound is, it comes out as loud as wanted and never above the ceiling', () => {
    for (const [name, sound] of Object.entries({ quiet: talk().map((one) => one * 0.6), usual: talk(), loud: talk().map((one) => Math.max(-1, Math.min(1, one * 8))) })) {
        const out = master([sound, sound.map((one) => one * 0.8)], RATE);
        assert.ok(peakOf(out) <= -1.9, `${name}: the peak is ${peakOf(out).toFixed(2)}`);
        near(loudnessOf(out, RATE), -14, 0.6, name);
        assert.equal(out[0].length, sound.length);
    }
});

test('a tone goes through without a dent: only louder', () => {
    const [out] = master([tone(220, 3, 0.02), tone(220, 3, 0.02)], RATE);
    const k = out.reduce((a, b) => Math.max(a, b), 0) / 0.02;
    const was = tone(220, 3, 0.02);
    assert.ok(out.every((one, i) => Math.abs(one - was[i] * k) < 1e-3));
});

test('silence stays silence, a word shorter than a piece is measured whole', () => {
    const silent = new Float32Array(RATE);
    assert.ok(master([silent, silent], RATE)[0].every((one) => one === 0));
    const word = tone(300, 0.25, 0.3);
    near(loudnessOf([master([word], RATE, { lufs: -24 })[0]], RATE), -24, 0.3, 'a short word');
});
