// A scene as data: sheets laid one on another, each with its shapes, its depth and its movement. This file knows only
// numbers: how a shape becomes a path, where a sheet stands at a moment, what is wrong with a scene. What it looks like
// is decided by the look (paint.ts). Plain JavaScript: the engine and the tests read it without a build.
//
// The world is 1080 by 1920, the same as a frame. Format and examples: skill/scenes/README in SKILL.md, «Scenes».

import { smooth } from './lines.mjs';
import { person } from './people.mjs';
import { thing } from './things.mjs';

export const W = 1080;
export const H = 1920;

/** Families of colour. A look turns a family and a tone (0 dark, 1 light) into its own paint. */
export const FAMILIES = ['cool', 'warm', 'leaf', 'accent', 'light', 'grey'];
export const MOODS = ['night', 'dusk', 'day', 'warm', 'cold'];
export const PARTICLES = ['snow', 'rain', 'dust', 'stars', 'sparks', 'steam', 'leaves', 'streaks'];
const IDLES = ['sway', 'bob', 'shift', 'breathe', 'flicker', 'drift', 'blink', 'spin'];

const round = (n) => Math.round(n * 10) / 10;

const ellipse = (x, y, rx, ry) => {
    const [kx, ky] = [rx * 0.5523, ry * 0.5523];
    const p = (a, b) => `${round(a)} ${round(b)}`;
    return `M${p(x - rx, y)}C${p(x - rx, y - ky)} ${p(x - kx, y - ry)} ${p(x, y - ry)}C${p(x + kx, y - ry)} ${p(x + rx, y - ky)} ${p(x + rx, y)}C${p(x + rx, y + ky)} ${p(x + kx, y + ry)} ${p(x, y + ry)}C${p(x - kx, y + ry)} ${p(x - rx, y + ky)} ${p(x - rx, y)}Z`;
};

const rect = (x, y, w, h, r = 0) => {
    if (!r) return `M${round(x)} ${round(y)}H${round(x + w)}V${round(y + h)}H${round(x)}Z`;
    const k = Math.min(r, w / 2, h / 2);
    const q = (a, b, c, d) => `Q${round(a)} ${round(b)} ${round(c)} ${round(d)}`;
    return `M${round(x + k)} ${round(y)}H${round(x + w - k)}${q(x + w, y, x + w, y + k)}V${round(y + h - k)}${q(x + w, y + h, x + w - k, y + h)}H${round(x + k)}${q(x, y + h, x, y + h - k)}V${round(y + k)}${q(x, y, x + k, y)}Z`;
};

/** A shape's path. A shape is one of: d, rect, circle, ellipse, poly, blob (smooth, closed), line, curve (smooth, open). */
export function pathOf(item) {
    if (item.d) return item.d;
    if (item.rect) return rect(...item.rect);
    if (item.circle) return ellipse(item.circle[0], item.circle[1], item.circle[2], item.circle[2]);
    if (item.ellipse) return ellipse(...item.ellipse);
    if (item.poly) return `M${item.poly.map((p) => p.map(round).join(' ')).join('L')}Z`;
    if (item.blob) return smooth(item.blob, true);
    if (item.line) return `M${item.line.map((p) => p.map(round).join(' ')).join('L')}`;
    if (item.curve) return smooth(item.curve, false);
    return '';
}

const COUNT = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };

/** The box of a path by its points and handles: never smaller than the shape. */
export function boxOf(d) {
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
    let [x, y, sx, sy] = [0, 0, 0, 0];
    const add = (a, b) => {
        x0 = Math.min(x0, a);
        y0 = Math.min(y0, b);
        x1 = Math.max(x1, a);
        y1 = Math.max(y1, b);
    };
    for (const [, letter, rest] of d.matchAll(/([MLHVCSQTAZ])([^MLHVCSQTAZ]*)/gi)) {
        const upper = letter.toUpperCase();
        const own = letter !== upper;
        const n = (rest.match(/-?\d*\.?\d+(?:e-?\d+)?/gi) ?? []).map(Number);
        if (upper === 'Z') {
            [x, y] = [sx, sy];
            continue;
        }
        for (let i = 0; i + COUNT[upper] <= n.length; i += COUNT[upper]) {
            const [ox, oy] = own ? [x, y] : [0, 0];
            if (upper === 'H') x = n[i] + ox;
            else if (upper === 'V') y = n[i] + oy;
            else if (upper === 'A') [x, y] = [n[i + 5] + ox, n[i + 6] + oy];
            else {
                for (let k = 0; k < COUNT[upper]; k += 2) add(n[i + k] + ox, n[i + k + 1] + oy);
                [x, y] = [n[i + COUNT[upper] - 2] + ox, n[i + COUNT[upper] - 1] + oy];
            }
            add(x, y);
            if (upper === 'M' && i === 0) [sx, sy] = [x, y];
        }
    }
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

const joined = (boxes) => {
    const x = Math.min(...boxes.map((b) => b.x));
    const y = Math.min(...boxes.map((b) => b.y));
    return { x, y, w: Math.max(...boxes.map((b) => b.x + b.w)) - x, h: Math.max(...boxes.map((b) => b.y + b.h)) - y };
};

// ——— Matrices [a, b, c, d, e, f], as in SVG and canvas ———

export const ONE = [1, 0, 0, 1, 0, 0];
export const times = (m, n) => [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
];
const moved = (x, y) => [1, 0, 0, 1, x, y];
const about = (x, y, m) => times(times(moved(x, y), m), moved(-x, -y));
const turn = (deg) => {
    const a = (deg * Math.PI) / 180;
    return [Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0];
};

/** One shape repeated: rep { n: [across, down], step: [dx, dy], skip: [numbers], odd: dx of every second row }. */
function repeated(item) {
    if (!item.rep) return [item];
    const { n: [across, down = 1], step: [dx, dy = 0], skip = [], odd = 0, tones } = item.rep;
    const base = pathOf(item);
    const out = [];
    for (let r = 0; r < down; r++) {
        for (let c = 0; c < across; c++) {
            const k = r * across + c;
            if (skip.includes(k)) continue;
            const { rep, rect: _r, circle: _c, ellipse: _e, poly: _p, blob: _b, line: _l, curve: _u, ...rest } = item;
            out.push({ ...rest, d: base, at: [c * dx + (r % 2 ? odd : 0), r * dy], ...(tones ? { t: tones[k % tones.length] } : {}) });
        }
    }
    return out;
}

/** The shapes of a sheet with paths in the sheet's own coordinates. */
function itemsOf(list) {
    return list.flatMap(repeated).map((item) => {
        const { rect: _r, circle: _c, ellipse: _e, poly: _p, blob: _b, line, curve, ...rest } = item;
        const d = pathOf(item);
        const open = !!(line || curve);
        return { c: 'cool', t: 0.4, ...rest, d, ...(open && !item.w ? { w: 8 } : {}) };
    });
}

/**
 * A scene's sheets, back to front: people and things become sheets of their own, every shape has a path, every sheet has
 * its box in the world. `links` is what moves it, from the outside in: a hand moves with its body.
 */
export function sheetsOf(scene) {
    const out = [];
    for (const [index, one] of (scene.sheets ?? []).entries()) {
        const common = { z: one.z ?? 0.5, ...(one.blend ? { blend: one.blend } : {}), ...(one.o !== undefined ? { o: one.o } : {}), ...(one.soft ? { soft: one.soft } : {}), ...(one.front ? { front: true } : {}), ...(one.paper ? { paper: true } : {}) };
        const id = one.id ?? `s${index}`;
        if (one.light || one.particles || one.shade || one.text) {
            const [px, py] = one.pivot ?? one.light?.at ?? one.text?.at ?? [540, 960];
            out.push({ id, ...common, items: [], light: one.light, particles: one.particles, shade: one.shade, text: one.text, base: ONE, links: [{ pivot: [px, py], move: one.move ?? [], idle: one.idle ?? [] }], box: { x: 0, y: 0, w: W, h: H } });
            continue;
        }
        const built = one.person ? person(one.person) : one.thing ? thing(one.thing) : null;
        // `still`: a person or a thing that never moves its parts is one picture, not six.
        const parts = built ? (one.still ? [{ items: built.flatMap((part) => part.items) }] : built) : [{ items: one.items ?? [] }];
        const [ax, ay] = one.at ?? [0, 0];
        const k = built ? (one.h ?? 700) / 1000 : (one.k ?? 1);
        const base = times(moved(ax, ay), [one.flip ? -k : k, 0, 0, k, 0, 0]);
        const boxes = [];
        const made = parts.map((part, p) => {
            const items = itemsOf(part.items);
            const local = joined(items.map((item) => {
                const b = boxOf(item.d);
                const pad = (item.w ?? 0) / 2;
                const [ox, oy] = item.at ?? [0, 0];
                return { x: b.x - pad + ox, y: b.y - pad + oy, w: b.w + pad * 2, h: b.h + pad * 2 };
            }));
            const xs = [local.x, local.x + local.w].map((x) => base[0] * x + base[4]);
            const ys = [local.y, local.y + local.h].map((y) => base[3] * y + base[5]);
            const box = { x: Math.min(...xs), y: Math.min(...ys), w: Math.abs(xs[1] - xs[0]), h: Math.abs(ys[1] - ys[0]) };
            boxes.push(box);
            return { part, items, box, p };
        });
        const whole = joined(boxes);
        const pivot = one.pivot ?? (built ? [ax, ay] : [whole.x + whole.w / 2, whole.y + whole.h / 2]);
        const outer = { pivot, move: one.move ?? [], idle: one.idle ?? [] };
        for (const { part, items, box, p } of made) {
            const own = part.pivot
                ? [{ pivot: [base[0] * part.pivot[0] + base[4], base[3] * part.pivot[1] + base[5]], move: (one.joints?.[part.id] ?? []).filter((m) => m.by), idle: [...(part.idle ?? []), ...(one.joints?.[part.id] ?? []).filter((m) => m.k)], mirror: !!one.flip }]
                : [];
            out.push({ id: p ? `${id}.${part.id ?? p}` : id, group: id, ...(built ? { made: true } : {}), ...common, items, base, links: [outer, ...own], box });
        }
    }
    return out;
}

const wave = (t, sec, phase = 0) => Math.sin((2 * Math.PI * t) / sec + phase);

/** Where a sheet is and how visible, at a moment and in a state. */
export function placeOf(sheet, state, t) {
    let m = ONE;
    let a = sheet.o ?? 1;
    for (const { pivot: [px, py], move, idle, mirror } of sheet.links) {
        const turned = (deg) => turn(mirror ? -deg : deg);
        for (const one of move) {
            const [from, to] = [one.from ?? 0, one.to ?? 1];
            const p = Math.max(0, Math.min(1, ((state[one.by] ?? 0) - from) / (to - from || 1)));
            if (one.a === 1) a *= p;
            else if (one.a === -1) a *= 1 - p;
            const mix = (goal) => 1 + (goal - 1) * p;
            if (one.x || one.y) m = times(m, moved((one.x ?? 0) * p, (one.y ?? 0) * p));
            if (one.r) m = times(m, about(px, py, turned(one.r * p)));
            if (one.s !== undefined || one.sx !== undefined || one.sy !== undefined) m = times(m, about(px, py, [mix(one.sx ?? one.s ?? 1), 0, 0, mix(one.sy ?? one.s ?? 1), 0, 0]));
        }
        for (const one of idle) {
            const sec = one.sec ?? 4;
            const ph = one.ph ?? 0;
            // An idle may wait for its state: a hand waves only when `by` is on.
            const on = one.by ? Math.max(0, Math.min(1, state[one.by] ?? 0)) : 1;
            if (!on) continue;
            if (one.k === 'sway') m = times(m, about(px, py, turned((one.deg ?? 2) * on * wave(t, sec, ph))));
            else if (one.k === 'bob') m = times(m, moved(0, (one.y ?? 6) * on * wave(t, sec, ph)));
            else if (one.k === 'shift') m = times(m, moved((one.x ?? 10) * on * wave(t, sec, ph), 0));
            else if (one.k === 'breathe') m = times(m, about(px, py, [1, 0, 0, 1 + (one.s ?? 0.012) * on * wave(t, sec, ph), 0, 0]));
            else if (one.k === 'spin') m = times(m, about(px, py, turned(((360 * t) / sec + (ph * 180) / Math.PI) * on)));
            else if (one.k === 'drift') {
                const wrap = one.wrap ?? 1600;
                const x = (one.x ?? 20) * t + (ph * wrap) / (2 * Math.PI);
                m = times(m, moved((((x + wrap / 2) % wrap) + wrap) % wrap - wrap / 2, 0));
            } else if (one.k === 'flicker') a *= 1 - (one.a ?? 0.2) * on * (0.5 + 0.5 * Math.sin(t * (one.hz ?? 9) * 2.1 + ph) * Math.sin(t * (one.hz ?? 9) * 0.73 + 1.3 * ph));
            else if (one.k === 'blink') a *= (t + ph) % (one.every ?? 3.7) < (one.len ?? 0.14) ? 1 : 0;
        }
    }
    return { m, a: Math.max(0, Math.min(1, a)) };
}

/** What is wrong with a scene, in words. An empty list: nothing. */
export function problemsOf(scene) {
    const out = [];
    const bad = (text) => out.push(`${scene?.id ?? 'scene'}: ${text}`);
    if (!scene || typeof scene !== 'object') return ['a scene must be an object'];
    if (!/^[a-z][a-z0-9-]*\/[a-z][a-z0-9-]*$/.test(scene.id ?? '')) bad('id must look like "place/part"');
    if (!MOODS.includes(scene.mood)) bad(`mood must be one of ${MOODS.join(', ')}`);
    if (!Array.isArray(scene.sheets) || !scene.sheets.length) return [...out, `${scene.id}: no sheets`];
    if (scene.sheets.length > 80) bad('more than 80 sheets');
    const states = scene.states ?? {};
    for (const [name, one] of Object.entries(states)) if (typeof one.default !== 'number' || !one.about) bad(`state "${name}" needs about and default`);
    const spots = Object.entries(scene.spots ?? {});
    if (!spots.length) bad('no spots');
    for (const [name, one] of spots) if (!(one.s >= 1 && one.s <= 4) || one.fx < 0 || one.fx > W || one.fy < 0 || one.fy > H || !one.about) bad(`spot "${name}" needs about, fx, fy inside the world and s from 1 to 4`);
    for (const [name, one] of spots) if (one.cy !== undefined && !(one.cy >= 300 && one.cy <= 1300)) bad(`spot "${name}": cy, where its point stands in the frame, goes from 300 to 1300`);
    const names = new Set();
    let sheets = [];
    try {
        sheets = sheetsOf(scene);
    } catch (error) {
        return [...out, `${scene.id}: ${error.message}`];
    }
    for (const one of scene.sheets) {
        if (one.id && names.has(one.id)) bad(`two sheets "${one.id}"`);
        names.add(one.id);
        const all = [...(one.move ?? []), ...(one.idle ?? []), ...Object.values(one.joints ?? {}).flat()];
        for (const m of all) {
            if (m.by && !states[m.by]) bad(`sheet "${one.id}" moves by "${m.by}", there is no such state`);
            if (m.k && !IDLES.includes(m.k)) bad(`sheet "${one.id}": no idle "${m.k}"`);
        }
        if (one.particles && !PARTICLES.includes(one.particles.kind)) bad(`no particles "${one.particles.kind}"`);
        for (const by of [one.light?.by, one.shade?.by, one.particles?.by, one.text?.by]) if (by && !states[by]) bad(`sheet "${one.id}" follows "${by}", there is no such state`);
        if (one.text && !one.text.key && !one.text.say) bad(`sheet "${one.id}": text needs key or say`);
        if (one.text?.key && !scene.texts?.[one.text.key]) bad(`sheet "${one.id}": no text "${one.text.key}" in texts`);
    }
    for (const sheet of sheets) {
        for (const item of sheet.items) {
            if (!item.d) bad(`sheet "${sheet.id}" has a shape without a form`);
            if (!FAMILIES.includes(item.c)) bad(`sheet "${sheet.id}": no family "${item.c}"`);
            if (!(item.t >= 0 && item.t <= 1)) bad(`sheet "${sheet.id}": tone ${item.t} is not from 0 to 1`);
            if (/NaN|undefined/.test(item.d)) bad(`sheet "${sheet.id}" has a broken path`);
        }
    }
    return out;
}
