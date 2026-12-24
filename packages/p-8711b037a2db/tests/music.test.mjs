// The music under an episode, in numbers: the fork on the beat, the tempo, the loudness, a series and its tune.
//
//   node --test tests/

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { MOOD_NAMES, compose, heard, pace, record } from '../engine/music.mjs';
import { RATE, biquad } from '../engine/sound.mjs';
import { TEMPO, stepOf } from '../remotion/lib/tempo.mjs';

const peak = (samples) => samples.reduce((most, one) => Math.max(most, Math.abs(one)), 0);

test('music comes to the fork on the first beat of a bar', () => {
    for (const mood of MOOD_NAMES) for (const cards of [12.9, 23.6]) {
        const music = compose({ mood, seed: 'a series', cards, total: cards + 6.5 });
        const beats = (cards * music.bpm) / 60;
        const inBar = beats / music.bars;
        assert.ok(Math.abs(inBar - Math.round(inBar)) < 1e-6, `${mood}: the fork is not on a bar`);
        assert.ok(music.notes.some((note) => Math.abs(note.at - cards) < 0.03), `${mood}: nothing sounds when the cards come`);
        assert.ok(music.notes.every((note) => note.at < cards + 6.5), `${mood}: a note after the end`);
        assert.equal(music.left.length, Math.ceil((cards + 6.5) * RATE));
    }
});

test('the tempo is bent, not broken: within a fifth of the mood\'s own', () => {
    for (const mood of MOOD_NAMES) for (let cards = 15; cards <= 60; cards += 0.5) {
        const { bpm, own } = pace(mood, cards);
        assert.ok(Math.abs(bpm / own - 1) < 0.2, `${mood}: ${bpm.toFixed(1)} instead of ${own} at ${cards} s`);
    }
});

test('moods are equally loud on a phone and none is over the edge', () => {
    const levels = MOOD_NAMES.map((mood) => {
        const { left, right } = compose({ mood, seed: 'level', cards: 18, total: 24 });
        assert.ok(peak(left) < 0.95 && peak(right) < 0.95, `${mood}: over the edge`);
        return 20 * Math.log10(heard([left, right], 18 * RATE));
    });
    assert.ok(Math.max(...levels) - Math.min(...levels) < 3, `from ${Math.min(...levels).toFixed(1)} to ${Math.max(...levels).toFixed(1)} dB`);
});

test('a series keeps its music, another one gets another', () => {
    const line = (seed) => compose({ mood: 'warm', seed, cards: 9, total: 12 }).notes.map((note) => `${note.who}${note.midi}`).join(' ');
    assert.equal(line('one'), line('one'));
    assert.ok(new Set(['one', 'two', 'three', 'four', 'five'].map(line)).size >= 4);
});

test('from a gramophone the music is as loud as it was, narrow and not over the edge', () => {
    for (const mood of ['stride', 'fairy', 'dread', 'absurd']) {
        const plain = compose({ mood, seed: 'level', cards: 12, total: 16 });
        const old = record(plain, 'level', 12);
        const level = ({ left, right }) => 20 * Math.log10(heard([left, right], 12 * RATE));
        assert.ok(Math.abs(level(old) - level(plain)) < 1, `${mood}: ${level(plain).toFixed(1)} became ${level(old).toFixed(1)} dB`);
        assert.ok(peak(old.left) < 0.95 && peak(old.right) < 0.95, `${mood}: over the edge`);
        assert.equal(old.left.length, plain.left.length);
        // The bass is gone: a horn does not play it.
        const deep = (side) => Math.sqrt(biquad(side, 'lowpass', 90).reduce((sum, one) => sum + one * one, 0) / side.length);
        assert.ok(deep(old.left) < 0.35 * deep(plain.left) + 1e-4, `${mood}: a record without a bass has one`);
    }
});

test('the picture and the music have one beat', () => {
    assert.deepEqual(Object.keys(TEMPO).sort(), [...MOOD_NAMES].sort());
    for (const mood of MOOD_NAMES) {
        const { bpm } = compose({ mood, seed: 'beat', cards: 20.4, total: 26 });
        assert.ok(Math.abs(stepOf(mood, 20.4, 26) - 60 / bpm) < 1e-9, mood);
    }
    // Without a fork the whole length is counted, without music it is half a second.
    assert.equal(stepOf('warm', Infinity, 30), pace('warm', 30).step);
    assert.equal(stepOf(null, 20, 26), 0.5);
});
