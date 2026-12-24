// What the checks of a film see in small frames made by hand: movement, black pieces, light.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { pictureOf } from '../engine/checks.mjs';
import { SMALL } from '../engine/ffmpeg.mjs';

const size = SMALL.width * SMALL.height;
/** A film of so many frames, each filled by `(frame, pixel) => 0…255`. */
const film = (count, paint) => Buffer.from(Array.from({ length: count * size }, (_, at) => paint(Math.floor(at / size), at % size)));

test('a picture that stands still does not move, a dot that goes over it does, grain is nothing', () => {
    assert.equal(pictureOf(film(90, () => 120)).motion, 0);
    // A bar a third of the frame wide goes over it by a pixel a frame.
    assert.ok(pictureOf(film(90, (n, at) => ((at % SMALL.width) + n) % SMALL.width < 12 ? 220 : 40)).motion > 0.5);
    let seed = 7;
    const grain = () => ((seed = (seed * 16807) % 2147483647), seed % 2);
    assert.ok(pictureOf(film(90, () => 120 + grain())).motion <= 0.55, 'a level of noise is on the edge at most');
});

test('black pieces are found with their seconds, a blink is not one', () => {
    const { blacks } = pictureOf(film(120, (n) => ((n >= 30 && n < 45) || (n >= 60 && n < 65) || n >= 100 ? 2 : 130)));
    assert.deepEqual(blacks.map((one) => one.map((at) => Number(at.toFixed(2)))), [[1, 1.5], [3.33, 4]]);
    assert.deepEqual(pictureOf(film(60, (n, at) => (at < size * 0.1 ? 200 : 0))).blacks, [], 'white words on black are not black');
});

test('the light is the one a video has: black is six percent, white is ninety-two', () => {
    assert.equal(Math.round(pictureOf(film(30, () => 0)).light), 6);
    assert.equal(Math.round(pictureOf(film(30, () => 255)).light), 92);
});
