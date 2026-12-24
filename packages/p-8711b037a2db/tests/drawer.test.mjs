// The choice between the processor and the graphics card, and how finely looks with depth are drawn, with samples made by hand.

import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { deflateSync } from 'node:zlib';

const home = mkdtempSync(join(tmpdir(), 'feed-drawer-'));
process.env.DUOWAVE_APP_FILES = home;
after(() => rmSync(home, { recursive: true, force: true }));
const { apart, better, depth, depthHere, drawer, keep, learn, noDepth, paceOf, pixelsOf } = await import('../engine/drawer.mjs');

/** A PNG of 8 × 6 with every way of packing a line, painted by `(x, y) => [r, g, b]`. */
function png(paint, channels = 3) {
    const [width, height] = [8, 6];
    const at = (x, y) => (x < 0 || y < 0 ? Array(channels).fill(0) : [...paint(x, y), 255].slice(0, channels));
    const rows = [];
    for (let y = 0; y < height; y++) {
        const row = [y % 5];
        for (let x = 0; x < width; x++)
            for (let c = 0; c < channels; c++) {
                const [left, up, corner] = [at(x - 1, y)[c], at(x, y - 1)[c], at(x - 1, y - 1)[c]];
                const near = [Math.abs(up - corner), Math.abs(left - corner), Math.abs(left + up - 2 * corner)];
                const paeth = near[0] <= near[1] && near[0] <= near[2] ? left : near[1] <= near[2] ? up : corner;
                row.push((at(x, y)[c] - [0, left, up, (left + up) >> 1, paeth][y % 5]) & 255);
            }
        rows.push(Buffer.from(row));
    }
    const part = (type, data) => Buffer.concat([Buffer.from(Uint32Array.of(data.length).buffer).reverse(), Buffer.from(type), data, Buffer.alloc(4)]);
    const head = Buffer.alloc(13);
    head.writeUInt32BE(width, 0), head.writeUInt32BE(height, 4), (head[8] = 8), (head[9] = channels === 4 ? 6 : 2);
    return Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), part('IHDR', head), part('IDAT', deflateSync(Buffer.concat(rows))), part('IEND', Buffer.alloc(0))]);
}
const scene = (x, y) => [x * 30, y * 40, (x + y) * 15];
const close = (x, y) => scene(x, y).map((one) => Math.min(255, one + 2));

test('a picture is read as it was painted, with transparency and without', () => {
    for (const channels of [3, 4]) {
        const { width, height, data } = pixelsOf(png(scene, channels));
        for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) assert.deepEqual([...data.subarray((y * width + x) * channels, (y * width + x) * channels + 3)], scene(x, y));
    }
    assert.equal(apart(png(scene), png(scene, 4)), 0);
    assert.ok(apart(png(scene), png(close)) <= 2);
});

test('the card is taken when it is faster and draws the same', async () => {
    const tried = (seconds, picture = png(close)) => better(async (card) => (card ? { seconds, picture } : { seconds: 4, picture: png(scene) }));
    assert.equal(await tried(1.5), 'angle');
    assert.equal(await tried(3.9), null, 'no gain');
    assert.equal(await tried(9), null, 'a card slower than the processor');
    assert.equal(await tried(1, png(() => [0, 0, 0])), null, 'a black picture');
    assert.equal(await better(async (card) => (card ? Promise.reject(new Error('no card')) : { seconds: 4, picture: png(scene) })), null);
});

test('it is tried once and remembered, until Remotion changes or the card fails', async () => {
    if (process.platform === 'darwin') {
        assert.equal(await drawer('4.0.1', () => assert.fail('a Mac needs no trial')), 'angle');
    } else {
        let times = 0;
        const sample = async (card) => (times++, { seconds: card ? 1 : 4, picture: png(scene) });
        assert.equal(await drawer('4.0.1', sample), 'angle');
        assert.equal(await drawer('4.0.1', sample), 'angle');
        assert.equal(times, 2);
        await drawer('4.0.2', sample);
        assert.equal(times, 4);
    }
    keep('4.0.2', null);
    assert.equal(await drawer('4.0.2', () => assert.fail('it is known')), null);
    assert.match(readFileSync(join(home, 'work', 'drawer.json'), 'utf8'), /4\.0\.2/);
});

test('the slower the card, the fewer drawings a picture is made of', () => {
    assert.deepEqual(paceOf({ few: 13, many: 20 }), { drawings: 16, seconds: 21 });
    const steps = [1, 4, 6, 10, 16, 40].map((slow) => paceOf({ few: 13 * slow, many: 60 * slow }));
    for (let i = 1; i < steps.length; i++) assert.ok(steps[i].drawings <= steps[i - 1].drawings, JSON.stringify(steps));
    assert.equal(steps.at(-1).drawings, 4);
    assert.ok(steps.at(-1).seconds > 240);
});

test('looks with depth: tried once, remembered, and left alone where they take too long or fail', async () => {
    let times = 0;
    const sample = (few, many) => async () => (times++, { few, many });
    const quick = { drawings: 16, seconds: 21, few: 13, many: 20 };
    assert.deepEqual(await depth('4.0.3', sample(13, 20)), quick);
    assert.deepEqual(await depth('4.0.3', () => assert.fail('it is known')), quick);
    assert.equal(times, 1);
    assert.deepEqual(depthHere('4.0.3'), quick);
    // Choosing the way of drawing does not wipe what is known about depth.
    keep('4.0.3', 'angle');
    assert.deepEqual(depthHere('4.0.3'), quick);
    noDepth('4.0.3');
    assert.equal(depthHere('4.0.3'), null);
    await depth('4.0.4', sample(600, 2000));
    assert.equal(depthHere('4.0.4'), null, 'an episode would take ten minutes');
    assert.equal(await depth('4.0.5', async () => Promise.reject(new Error('no WebGL'))), null);
    assert.equal(depthHere('4.0.5'), null);
});

test('a film teaches more than a sample: an unlucky one is made good, a card that is slower than it looked gets less to draw', async () => {
    // The computer was busy while the sample was drawn: four drawings, which are seen as noise.
    assert.equal((await depth('4.0.6', async () => ({ few: 112, many: 150 }))).drawings, 4);
    learn('4.0.6', { drawings: 4, picture: 16 });
    learn('4.0.6', { drawings: depthHere('4.0.6').drawings, picture: 28 });
    assert.equal(depthHere('4.0.6').drawings, 16);
    await depth('4.0.7', async () => ({ few: 40, many: 100 }));
    assert.equal(depthHere('4.0.7').drawings, 16);
    learn('4.0.7', { drawings: 16, picture: 260 });
    assert.ok(depthHere('4.0.7').drawings < 16);
    // Where depth cannot be drawn there is nothing to learn, nor from a film without a time.
    noDepth('4.0.7');
    learn('4.0.7', { drawings: 16, picture: 20 });
    assert.equal(depthHere('4.0.7'), null);
});

test('a film is drawn at a port nobody asks for by its number, so a program started meanwhile does not take it', async () => {
    const { ownPort } = await import('../engine/port.mjs');
    const port = await ownPort();
    assert.ok(port > 10_000, `${port}`);
    const server = createServer();
    await new Promise((resolve, reject) => server.once('error', reject).listen(port, '127.0.0.1', resolve));
    await new Promise((resolve) => server.close(resolve));
});
