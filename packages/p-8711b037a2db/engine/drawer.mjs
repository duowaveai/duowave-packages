// What the browser draws the picture with on this computer: the processor alone, or the graphics card. With the card the
// layers of ink, paper and glass come two to four times faster and look the same (measured 23.12.2026, M4 Max: 14 and 56
// frames a second in riso, 16 and 36 in paper). But there may be no card, a virtual machine may have one slower than its
// processor, and an old driver may draw rubbish. A Mac always has one that works. Elsewhere both are tried once on a
// sample, and the answer stays in work/drawer.json until Remotion or the computer changes.
//
// The looks with depth are drawn by the card alone, and the same note says how well this one does it: of how many drawings
// a picture is made here, and how long an episode takes.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { arch, cpus, platform, release } from 'node:os';
import { join } from 'node:path';
import { inflateSync } from 'node:zlib';

import { log } from './host.mjs';
import { folder } from './state.mjs';

const CARD = 'angle';
/** The card has to be this much faster to be taken: near a tie the processor is the surer one. */
const WORTH = 0.85;
/** The mean difference of two samples in levels of 255 that is still one picture: edges and grain are counted apart. */
const ALIKE = 5;

const path = () => join(folder(), 'work', 'drawer.json');
const computer = (version) => [version, platform(), release(), arch(), cpus()[0]?.model].join(' ');

/** The pixels of a PNG as Chrome writes it: eight bits, no interlace, with or without transparency. */
export function pixelsOf(png) {
    const [width, height, channels] = [png.readUInt32BE(16), png.readUInt32BE(20), { 2: 3, 6: 4 }[png[25]]];
    if (png[24] !== 8 || !channels || png[28]) throw new Error('not a picture of Chrome');
    const packed = [];
    for (let at = 8; at < png.length; at += png.readUInt32BE(at) + 12) if (png.toString('latin1', at + 4, at + 8) === 'IDAT') packed.push(png.subarray(at + 8, at + 8 + png.readUInt32BE(at)));
    const [raw, line] = [inflateSync(Buffer.concat(packed)), width * channels];
    const out = Buffer.alloc(line * height);
    for (let y = 0; y < height; y++) {
        const filter = raw[y * (line + 1)];
        for (let x = 0; x < line; x++) {
            const left = x >= channels ? out[y * line + x - channels] : 0;
            const up = y ? out[(y - 1) * line + x] : 0;
            const corner = y && x >= channels ? out[(y - 1) * line + x - channels] : 0;
            const near = [Math.abs(up - corner), Math.abs(left - corner), Math.abs(left + up - 2 * corner)];
            const paeth = near[0] <= near[1] && near[0] <= near[2] ? left : near[1] <= near[2] ? up : corner;
            out[y * line + x] = raw[y * (line + 1) + 1 + x] + [0, left, up, (left + up) >> 1, paeth][filter];
        }
    }
    return { width, height, channels, data: out };
}

/** How far two pictures are from each other, in levels of 255. */
export function apart(one, other) {
    const [a, b] = [pixelsOf(one), pixelsOf(other)];
    if (a.width !== b.width || a.height !== b.height) return 255;
    let sum = 0;
    for (let i = 0; i < a.width * a.height; i++) for (let c = 0; c < 3; c++) sum += Math.abs(a.data[i * a.channels + c] - b.data[i * b.channels + c]);
    return sum / (a.width * a.height * 3);
}

/** Tries both ways on a sample; `sample(card)` draws it and answers `{ picture, seconds }`. */
export async function better(sample) {
    const plain = await sample(null);
    try {
        const card = await sample(CARD);
        const [difference, share] = [apart(plain.picture, card.picture), card.seconds / plain.seconds];
        log('info', `рисование: процессор ${plain.seconds.toFixed(1)} с, видеокарта ${card.seconds.toFixed(1)} с, разница картинок ${difference.toFixed(1)}`);
        return difference <= ALIKE && share <= WORTH ? CARD : null;
    } catch (error) {
        log('info', `рисование: видеокарта не подходит (${String(error.message ?? error).slice(0, 200)})`);
        return null;
    }
}

/** The note about this computer; another Remotion or another computer: an empty one. */
function noted(version) {
    try {
        const known = existsSync(path()) ? JSON.parse(readFileSync(path(), 'utf8')) : null;
        if (known?.key === computer(version)) return known;
    } catch {
        // An unreadable note is made anew.
    }
    return { key: computer(version) };
}

function note(version, more) {
    mkdirSync(join(folder(), 'work'), { recursive: true });
    writeFileSync(path(), `${JSON.stringify({ ...noted(version), ...more })}\n`);
}

/** What to draw with here: the name of the browser's way, or null for the processor. */
export async function drawer(version, sample) {
    const known = noted(version);
    if ('with' in known) return known.with;
    const chosen = platform() === 'darwin' ? CARD : await better(sample);
    keep(version, chosen);
    return chosen;
}

/** Kept until Remotion or the computer changes. */
export const keep = (version, chosen) => note(version, { with: chosen });

/** A picture of a look with depth is the mean of so many drawings: more is cleaner. */
const DRAWINGS = [16, 12, 8, 6, 4];
/** Pictures in a usual episode, and how many seconds they may take: for the choice of drawings, and at all. */
const [PICTURES, FAST, PATIENCE] = [1050, 110, 240];

/** From the time of a picture made of 4 and of 16 drawings (milliseconds): of how many to make them here, and how long an episode takes. */
export function paceOf({ few, many }) {
    const seconds = (drawings) => Math.round((PICTURES * (few + ((many - few) * (drawings - DRAWINGS.at(-1))) / (DRAWINGS[0] - DRAWINGS.at(-1)))) / 1000);
    const drawings = DRAWINGS.find((one) => seconds(one) <= FAST) ?? DRAWINGS.at(-1);
    return { drawings, seconds: seconds(drawings) };
}

/** How this computer draws the looks with depth: `{ drawings, seconds, few, many }`, or null when it cannot. `sample()` draws a few pictures. */
export async function depth(version, sample) {
    const known = noted(version);
    if (known.depth !== undefined) return known.depth;
    let found = null;
    try {
        const times = await sample();
        found = { ...paceOf(times), ...times };
        log('info', `облики с глубиной: кадр ${times.few.toFixed(0)}–${times.many.toFixed(0)} мс, рисунков в кадре ${found.drawings}, серия около ${found.seconds} с`);
    } catch (error) {
        log('info', `облики с глубиной здесь не нарисовать: ${String(error.message ?? error).slice(0, 200)}`);
    }
    note(version, { depth: found });
    return found;
}

/**
 * What a picture of a whole film took in truth, in milliseconds: the next film is planned by it. A sample is short, and the
 * computer may have been busy just then. One film moves the plan half of the way: that one may have been unlucky too.
 */
export function learn(version, { drawings, picture }) {
    const known = noted(version).depth;
    if (!known?.few || !(picture > 0)) return;
    const thought = known.few + ((known.many - known.few) * (drawings - DRAWINGS.at(-1))) / (DRAWINGS[0] - DRAWINGS.at(-1));
    const share = Math.sqrt(picture / thought);
    const times = { few: known.few * share, many: known.many * share };
    note(version, { depth: { ...paceOf(times), ...times } });
}

/** The card failed in the middle of a film: such looks are not for this computer. */
export const noDepth = (version) => note(version, { depth: null });

/**
 * What is known without drawing anything: null when it cannot or would take too long, undefined when nobody has tried.
 * The graphics of Apple's own chips are known to do it well.
 */
export function depthHere(version) {
    const known = noted(version).depth;
    if (known === undefined) return platform() === 'darwin' && arch() === 'arm64' ? { drawings: DRAWINGS[0], seconds: FAST } : undefined;
    return known && known.seconds <= PATIENCE ? known : null;
}
