// Made things: a door, a window, a flight of stairs. Each is a short list of simple bodies, so the same door is oiled wood in
// one look and painted card in another. A place names them with a size and a colour.

import type { Vec } from './film';
import { hanging, type Body } from './shapes';

const many = (n: number, one: (i: number) => Body | Body[]) => Array.from({ length: n }, (_, i) => one(i)).flat();
const points = (n: number, one: (i: number) => number[][]) => Array.from({ length: n }, (_, i) => one(i)).flat();
/** A ring of points round a middle; `flat` lies, otherwise it stands before the eye. */
const ring = (r: number, [x, y, z]: Vec, flat = false) => points(8, (i) => {
  const [a, b] = [r * Math.sin((i / 4) * Math.PI), r * Math.cos((i / 4) * Math.PI)];
  return [flat ? [x + a, y, z + b] : [x + a, y + b, z]];
});
/** A number that looks thrown, the same every time. */
export const chance = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
/** The same colour, `k` times as light. */
const shade = (c: string, k: number) => `#${[1, 3, 5].map((i) => Math.min(255, Math.round(parseInt(c.slice(i, i + 2), 16) * k)).toString(16).padStart(2, '0')).join('')}`;
const num = (v: unknown, or: number) => (typeof v === 'number' ? v : or);
const str = (v: unknown, or: string) => (typeof v === 'string' ? v : or);

export const KIT: Record<string, (b: Body) => Body[]> = {
  /** A wall of bands from the floor up: [[to the height, stuff, colour], …]. Stands from its left corner to the right. */
  wall: ({ size = [1, 1], holes = [], bands, m = 'wash', c = '#e4dfd4', r = 0.14 }) => {
    const [w, h] = size as [number, number];
    let y = 0;
    return ((bands as [number, string, string][] | undefined) ?? [[h, m, c]]).map(([to, stuff, colour]) => {
      const from = y;
      y = Math.min(h, to);
      return { is: 'slab', at: [0, from, 0], size: [w, y - from], r, m: stuff, c: colour, holes: (holes as number[][]).map(([x, hy, hw, hh]) => [x!, hy! - from, hw!, hh!]) };
    });
  },

  /** A flight of stairs up and away from the eye; the first step's edge is at zero. */
  steps: ({ n = 9, run = 0.29, rise = 0.155, w = 1.2, m = 'terrazzo', c = '#b9b2a6', under = '#cfcac0' }) => {
    const [count, a, b, wide] = [n, run, rise, w] as number[];
    const [long, high] = [count! * a!, count! * b!];
    return [
      ...many(count!, (i) => ({ is: 'box', at: [0, i * b! + 0.012, -(i + 0.5) * a!] as Vec, size: [wide!, b! - 0.01, a! + 0.03], round: 0.012, m: str(m, 'terrazzo'), c: str(c, '#b9b2a6') })),
      { is: 'cut', at: [0, 0, 0], turn: 90, r: wide, points: [[0, -0.01], [long, high - 0.01], [long, high - 0.2], [0.1, -0.18], [0, -0.18]], m: 'wash', c: str(under, '#cfcac0') },
    ];
  },

  /** A railing between two points of the floor: rods, two bars and a rail for the hand. */
  railing: ({ from = [0, 0, 0], to = [0, 0, -1], h = 0.92, gap = 0.13, c = '#51606b', hand = '#5b3526' }) => {
    const [a, b, high] = [from as Vec, to as Vec, h as number];
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / (gap as number)));
    const at = (k: number, y: number): Vec => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k + y, a[2] + (b[2] - a[2]) * k];
    const iron = { m: 'enamel', c: str(c, '#51606b') };
    return [
      ...many(n + 1, (i) => ({ is: 'line', r: i % 6 ? 0.007 : 0.013, sides: 8, points: [at(i / n, i % 6 ? 0.1 : 0), at(i / n, high - 0.02)], ...iron })),
      { is: 'line', r: 0.011, points: [at(0, 0.1), at(1, 0.1)], ...iron },
      { is: 'line', r: 0.013, points: [at(0, high - 0.03), at(1, high - 0.03)], ...iron },
      { is: 'line', r: 0.026, sides: 14, points: [at(-0.02, high + 0.008), at(1.02, high + 0.008)], m: 'plastic', c: str(hand, '#5b3526') },
    ];
  },

  /** A door in a wall: the frame, the leaf on its hinges at the left, a handle, an eye and a number. `by` opens it; without a `hall` nothing stands behind it. */
  door: ({ size = [0.86, 2.03], c = '#5d3b2c', frame = '#d8d2c4', quilted, number: no, by = '', deg = -26, inside = '#5a4632', hall = true }) => {
    const [w, h] = size as [number, number];
    const wood = { m: 'enamel', c: str(frame, '#d8d2c4') };
    const leaf: Body[] = [
      { is: 'box', at: [w / 2, 0.01, -0.02], size: [w - 0.012, h - 0.016, 0.045], round: 0.004, m: quilted ? 'vinyl' : 'wood', c: str(c, '#5d3b2c') },
      ...(quilted
        ? many(4, (row) => many(3, (col) => ({ is: 'box', at: [w * (0.18 + 0.32 * col), 0.1 + row * (h - 0.2) * 0.25, 0.002] as Vec, size: [w * 0.31, (h - 0.2) * 0.245, 0.034], round: 0.016, m: 'vinyl', c: str(c, '#5d3b2c') })))
        : [[0.1, 0.36], [0.54, 0.38]].map(([y, part]) => ({ is: 'box', at: [w / 2, h * y!, 0.0] as Vec, size: [w * 0.7, h * part!, 0.018], round: 0.008, m: 'wood', c: str(c, '#5d3b2c') }))),
      ...(quilted ? many(5, (row) => many(4, (col) => ({ is: 'ball', at: [w * (0.02 + 0.32 * col), 0.085 + row * (h - 0.2) * 0.25, 0.012] as Vec, size: [0.011], m: 'steel', c: '#c9a45c' }))) : []),
      // handle, lock, the eye, the number
      { is: 'rod', at: [w - 0.075, h * 0.49, 0.004], turn: [90, 0, 0], size: [0.026, 0.008], m: 'steel', c: '#c8c2b4' },
      { is: 'line', r: 0.0085, smooth: true, points: [[w - 0.075, h * 0.49, 0.004], [w - 0.075, h * 0.49, 0.055], [w - 0.1, h * 0.489, 0.062], [w - 0.19, h * 0.487, 0.06]], m: 'steel', c: '#c8c2b4' },
      { is: 'rod', at: [w - 0.075, h * 0.555, 0.004], turn: [90, 0, 0], size: [0.024, 0.01], m: 'steel', c: '#b99a5a' },
      { is: 'rod', at: [w / 2, h * 0.735, 0.012], turn: [90, 0, 0], size: [0.014, 0.012], m: 'steel', c: '#b99a5a' },
      { is: 'rod', at: [w / 2, h * 0.735, 0.0235], turn: [90, 0, 0], size: [0.0085, 0.002], m: 'plastic', c: '#050608' },
      ...(no === undefined ? [] : [{ is: 'sheet', at: [w / 2, h * 0.79, 0.026] as Vec, size: [0.12, 0.09], m: 'enamel', c: '#f2efe6', ink: '#27314a', say: String(no), font: 'display' }]),
    ];
    return [
      { is: 'box', at: [-w / 2 - 0.04, 0, 0.004], size: [0.085, h + 0.085, 0.03], ...wood },
      { is: 'box', at: [w / 2 + 0.04, 0, 0.004], size: [0.085, h + 0.085, 0.03], ...wood },
      { is: 'box', at: [0, h, 0.0045], size: [w, 0.085, 0.03], ...wood },
      { is: 'box', at: [-w / 2 - 0.006, 0, -0.09], size: [0.012, h, 0.16], ...wood },
      { is: 'box', at: [w / 2 + 0.006, 0, -0.09], size: [0.012, h, 0.16], ...wood },
      { is: 'box', at: [0, h, -0.09], size: [w, 0.012, 0.16], ...wood },
      { is: 'box', at: [0, -0.008, -0.07], size: [w, 0.016, 0.12], m: 'wood', c: '#7d5f48' },
      { is: 'group', at: [-w / 2, 0, -0.006], ...(by ? { move: [{ by: String(by), turn: [0, -(deg as number), 0] as Vec }] } : {}), has: leaf },
      // What is behind it, seen when it opens.
      ...(by && hall ? [{ is: 'box', at: [0, 0, -1.3] as Vec, size: [1.9, h + 0.4, 0.04], m: 'wallpaper', c: str(inside, '#5a4632') }, { is: 'box', at: [-0.97, 0, -0.72] as Vec, size: [0.04, h + 0.4, 1.16], m: 'wallpaper', c: str(inside, '#5a4632') }, { is: 'box', at: [0.97, 0, -0.72] as Vec, size: [0.04, h + 0.4, 1.16], m: 'wallpaper', c: str(inside, '#5a4632') }, { is: 'box', at: [0, -0.03, -0.72] as Vec, size: [1.9, 0.03, 1.16], m: 'parquet', c: '#a0744c' }, { is: 'box', at: [0, h + 0.4, -0.72] as Vec, size: [1.9, 0.03, 1.16], m: 'wash', c: '#cfc8ba' }] : []),
    ];
  },

  /** A window in a wall, its opening from zero up: frames, bars, glass, a sill to the room. */
  window: ({ size = [1.2, 1.3], c = '#dcd8cd', bars = [1, 0], sill = 0.24, deep = 0.12, glass = true }) => {
    const [w, h] = size as [number, number];
    const paint = { m: 'enamel', c: str(c, '#dcd8cd') };
    const [cols, rows] = bars as [number, number];
    const z = -(deep as number);
    return [
      { is: 'box', at: [-w / 2 + 0.03, 0, z], size: [0.06, h, 0.06], ...paint },
      { is: 'box', at: [w / 2 - 0.03, 0, z], size: [0.06, h, 0.06], ...paint },
      { is: 'box', at: [0, 0, z], size: [w - 0.12, 0.06, 0.058], ...paint },
      { is: 'box', at: [0, h - 0.06, z], size: [w - 0.12, 0.06, 0.058], ...paint },
      ...many(cols, (i) => ({ is: 'box', at: [-w / 2 + (w * (i + 1)) / (cols + 1), 0.06, z] as Vec, size: [0.055, h - 0.12, 0.05], ...paint })),
      ...many(rows, (i) => ({ is: 'box', at: [0, (h * (i + 1)) / (rows + 1) - 0.02, z] as Vec, size: [w - 0.12, 0.036, 0.046], ...paint })),
      ...(glass ? [{ is: 'box', at: [0, 0.05, z] as Vec, size: [w - 0.1, h - 0.1, 0.006], round: 0, m: 'glass', c: '#dfe9ea', bare: true }] : []),
      ...((sill as number) > 0 ? [{ is: 'box', at: [0, -0.035, z + (sill as number) / 2 + 0.03] as Vec, size: [w + 0.12, 0.035, sill as number], round: 0.008, ...paint }] : []),
    ];
  },

  /** An iron radiator of sections with its pipe. */
  radiator: ({ n = 7, c = '#d6d1c4', h = 0.5 }) => [
    ...many(n as number, (i) => [-0.045, 0.045].map((z) => ({ is: 'box', at: [(i - ((n as number) - 1) / 2) * 0.078, 0.1, z] as Vec, size: [0.058, h as number, 0.05], round: 0.024, m: 'enamel', c: str(c, '#d6d1c4') }))),
    ...[0.13, (h as number) + 0.05].map((y) => ({ is: 'line', r: 0.02, points: [[-(n as number) * 0.039 - 0.1, y, 0], [(n as number) * 0.039, y, 0]], m: 'enamel', c: str(c, '#d6d1c4') })),
    { is: 'line', r: 0.016, points: [[-(n as number) * 0.039 - 0.1, -0.2, 0], [-(n as number) * 0.039 - 0.1, 2.7, 0]], m: 'enamel', c: str(c, '#d6d1c4') },
  ],

  /** Letter boxes in rows, some with their little door bent or something sticking out. */
  mailboxes: ({ n = [4, 3], c = '#4f6a8c' }) => {
    const [cols, rows] = n as [number, number];
    return many(rows, (y) => many(cols, (x) => {
      const [i, at] = [y * cols + x, [(x - (cols - 1) / 2) * 0.245, y * 0.3, 0] as Vec];
      return [
        { is: 'box', at: [at[0], at[1], 0.045], size: [0.235, 0.285, 0.09], round: 0.004, m: 'enamel', c: str(c, '#4f6a8c') },
        { is: 'group', at: [at[0] - 0.105, at[1] + 0.02, 0.092], turn: [0, chance(i + 3) > 0.86 ? -24 : 0, 0], has: [{ is: 'box', at: [0.105, 0, 0], size: [0.21, 0.19, 0.006], round: 0.002, m: 'enamel', c: str(c, '#4f6a8c') }, { is: 'rod', at: [0.186, 0.095, 0.003], turn: [90, 0, 0], size: [0.008, 0.005], m: 'steel', c: '#c9c4b6' }, { is: 'sheet', at: [0.105, 0.11, 0.0045], size: [0.05, 0.04], m: 'enamel', c: str(c, '#4f6a8c'), ink: '#e9e6da', say: String(i + 1), font: 'display' }] },
        { is: 'box', at: [at[0], at[1] + 0.24, 0.0905], size: [0.17, 0.016, 0.004], round: 0, m: 'plastic', c: '#07090c' },
        ...(chance(i + 11) > 0.62 ? [{ is: 'box', at: [at[0] - 0.02, at[1] + 0.236, 0.1] as Vec, turn: [-18, 0, 4] as Vec, size: [0.12, 0.004, 0.09], round: 0, m: 'paper', c: '#e6dfcf' }] : []),
      ] as Body[];
    }));
  },

  /** A bare bulb on a wire from the ceiling; the light itself is among the place's lamps. */
  bulb: ({ drop = 0.4, by, glow = 40, c = '#ffd9a0', shade }) => [
    ...(shade ? [
      { is: 'round', points: [[0.05, 0.077], [0.162, 0.011], [0.166, 0.004]].reverse().concat([[0.034, 0.1], [0.0001, 0.104]]), m: 'enamel', c: str(shade, '#3f5a4c') },
      // The inside of the shade gives light itself: the lamp is too near to it to be reckoned.
      { is: 'round', bare: true, points: [[0.164, 0.005], [0.05, 0.071], [0.0001, 0.086]], m: 'light', c: '#e8b878', glow: 1.5, by: by as Body['by'] },
    ] : []),
    { is: 'line', r: 0.0035, smooth: true, points: [[0, drop as number, 0], [0.012, (drop as number) * 0.6, 0.004], [0, 0.1, 0]], m: 'plastic', c: '#1c1a18' },
    { is: 'rod', at: [0, 0.052, 0], size: [0.017, 0.055, 0.013], m: 'plastic', c: '#16130f' },
    { is: 'round', bare: true, smooth: true, points: [[0.0001, -0.052], [0.016, -0.049], [0.027, -0.038], [0.03, -0.022], [0.026, -0.004], [0.017, 0.018], [0.013, 0.036], [0.013, 0.053]], m: 'light', c: str(c, '#ffd9a0'), glow: glow as number, by: by as Body['by'] },
  ],

  mat: ({ size = [0.62, 0.4], c = '#5a4334' }) => [{ is: 'box', size: [(size as number[])[0]!, 0.012, (size as number[])[1]!], round: 0.005, m: 'rug', c: str(c, '#5a4334') }],

  /** A flower in a pot: long leaves that bend by their own weight. */
  plant: ({ n = 11, tall = 0.42, c = '#4d6b3a', pot = '#a9623f' }) => [
    { is: 'round', points: [[0.0001, 0.001], [0.062, 0], [0.084, 0.135], [0.092, 0.137], [0.092, 0.16], [0.08, 0.16], [0.078, 0.14], [0.0001, 0.135]], m: 'clay', c: str(pot, '#a9623f') },
    { is: 'round', points: [[0.0001, -0.012], [0.085, -0.012], [0.1, 0.004], [0.096, 0.006], [0.0001, -0.004]], m: 'clay', c: str(pot, '#a9623f') },
    ...many(n as number, (i) => {
      const [a, lean, long] = [(i / (n as number)) * 360 + 40 * chance(i), 0.35 + 0.75 * chance(i + 5), (tall as number) * (0.65 + 0.5 * chance(i + 9))];
      const line = Array.from({ length: 6 }, (_, k) => k / 5).map((k) => [Math.sin(lean * k * 1.5) * long * k * 0.75, 0.13 + long * k * Math.cos(lean * k * 1.15), 0]);
      return { is: 'blade', turn: a, points: line, r: 0.017 + 0.012 * chance(i + 2), m: 'plastic', c: str(c, '#4d6b3a') };
    }),
  ],

  /** A case for tools with a handle; empty hands carry it at [0, 0.3, 0]. */
  toolbox: ({ c = '#8d3a2b' }) => [
    { is: 'box', size: [0.4, 0.17, 0.19], round: 0.012, m: 'enamel', c: str(c, '#8d3a2b') },
    { is: 'box', at: [0, 0.166, 0], size: [0.405, 0.035, 0.195], round: 0.012, m: 'enamel', c: str(c, '#8d3a2b') },
    ...[-0.12, 0.12].map((x) => ({ is: 'box', at: [x, 0.13, 0.098] as Vec, size: [0.032, 0.055, 0.008], round: 0.002, m: 'steel', c: '#cfcac0' })),
    { is: 'line', r: 0.009, smooth: true, points: [[-0.09, 0.2, 0], [-0.085, 0.245, 0], [-0.05, 0.262, 0], [0.05, 0.262, 0], [0.085, 0.245, 0], [0.09, 0.2, 0]], m: 'plastic', c: '#1b1a19' },
  ],

  /** A flat cap, on the crown's middle. */
  cap: ({ c = '#3a3f47' }) => [
    { is: 'round', smooth: true, points: [[0.0001, 0.072], [0.05, 0.07], [0.094, 0.052], [0.113, 0.022], [0.11, -0.004], [0.1, -0.014], [0.0985, -0.03]], m: 'cloth', c: str(c, '#3a3f47') },
    { is: 'cut', at: [0, -0.012, 0.012], turn: [-78, 0, 0], r: 0.007, round: 0.003, points: [[-0.088, -0.07], [-0.09, -0.13, 0], [0, -0.172], [0.09, -0.13, 0], [0.088, -0.07], [0, -0.094, 0]], m: 'cloth', c: str(c, '#3a3f47') },
  ],
  /** A hat with a brim and a band. */
  hat: ({ c = '#2c2a2b', band = '#17120f' }) => [
    { is: 'round', smooth: true, points: [[0.0001, 0.098], [0.045, 0.102], [0.072, 0.108], [0.09, 0.096], [0.1, 0.05], [0.106, 0.004], [0.112, -0.002], [0.15, -0.007], [0.17, -0.002], [0.168, -0.007], [0.15, -0.013], [0.112, -0.008]], m: 'felt', c: str(c, '#2c2a2b') },
    { is: 'round', points: [[0.108, 0.002], [0.1045, 0.034]], m: 'cloth', c: str(band, '#17120f') },
  ],
  /** With a claw, or a plain block as in old tales: that one is known by its shadow. */
  hammer: ({ c = '#a8814f', claw = true }) => [
    { is: 'rod', at: [0, -0.1, 0], size: [0.013, 0.32, 0.011], m: 'wood', c: str(c, '#a8814f') },
    ...(claw ? [
      { is: 'box', at: [0, 0.2, 0.005] as Vec, size: [0.032, 0.034, 0.075], round: 0.006, m: 'steel', c: '#8f9296' },
      { is: 'cut', at: [0, 0.217, -0.065] as Vec, turn: [0, 90, 0] as Vec, r: 0.026, points: [[-0.036, 0.016], [0.036, 0.004], [0.036, -0.002], [-0.036, -0.016]], m: 'steel', c: '#8f9296' },
    ] : [{ is: 'box', at: [0, 0.195, 0] as Vec, size: [0.046, 0.05, 0.14], round: 0.006, m: 'steel', c: '#8f9296' }]),
  ],

  // ——— A carriage ———

  /** The glass of a carriage in its rubber, its foot at zero; `bar` is a strip across at this part of its height. */
  pane: ({ size = [1, 0.8], r = 0.016, c = '#17181a', bar }) => {
    const [[w, h], k] = [size as [number, number], 0.03];
    const round = [[k, 0], [w - k, 0], [w, k], [w, h - k], [w - k, h], [k, h], [0, h - k], [0, k], [k, 0]].map(([x, y]) => [x! - w / 2, y!, 0.004]);
    return [
      { is: 'line', r: num(r, 0.016), sides: 8, points: round, m: 'plastic', c: str(c, '#17181a') },
      { is: 'box', at: [0, 0, -0.012], size: [w, h, 0.006], round: 0, m: 'glass', bare: true },
      ...(bar ? [{ is: 'box', at: [0, h * (bar as number), -0.004] as Vec, size: [w, 0.034, 0.024], round: 0.006, m: 'steel', c: '#b9b6ae' }] : []),
    ];
  },

  /** A long seat with its back to the wall: cushions 46 cm high, a box with grilles under them. */
  bench: ({ size = [2.6, 0.46], c = '#8f2a22', under = '#4b4f50' }) => {
    const [long, deep] = size as [number, number];
    const n = Math.max(1, Math.round(long / 0.52));
    const one = long / n;
    return [
      ...many(n, (i) => {
        const x = (i + 0.5) * one - long / 2;
        return [
          { is: 'box', at: [x, 0.36, deep / 2 + 0.09], size: [one - 0.006, 0.1, deep], round: 0.034, m: 'vinyl', c: str(c, '#8f2a22') },
          { is: 'box', at: [x, 0.465, 0.105], turn: [-8, 0, 0], size: [one - 0.006, 0.45, 0.085], round: 0.032, m: 'vinyl', c: str(c, '#8f2a22') },
          { is: 'box', at: [x, 0.1, deep * 0.84 + 0.021], size: [one * 0.62, 0.16, 0.004], round: 0, m: 'plastic', c: '#0b0c0d' },
          ...many(5, (k) => ({ is: 'box', at: [x, 0.115 + k * 0.032, deep * 0.84 + 0.024] as Vec, size: [one * 0.62, 0.006, 0.006], round: 0, m: 'steel', c: '#8f9296' })),
        ] as Body[];
      }),
      { is: 'box', at: [0, 0, deep * 0.42 + 0.02], size: [long, 0.36, deep * 0.84], round: 0.004, m: 'enamel', c: str(under, '#4b4f50') },
    ];
  },

  /** Two doors that slide apart into the wall behind their frame; `by` opens them. Their middle is at zero. */
  slides: ({ size = [1.3, 1.95], c = '#8b978f', by = '' }) => {
    const [w, h] = size as [number, number];
    const half = w / 2;
    const leaf = (side: 1 | -1): Body => ({
      is: 'group', at: [0, 0, -0.046], ...(by ? { move: [{ by: String(by), at: [side * half * 0.94, 0, 0] as Vec }] } : {}), has: [
        { is: 'slab', at: [side > 0 ? 0.004 : -half, 0.012, 0.018], size: [half - 0.004, h - 0.012], r: 0.034, m: 'enamel', c: str(c, '#8b978f'), holes: [[half * 0.21, h * 0.46, half * 0.58, h * 0.4]] },
        { is: 'pane', at: [side * half * 0.5, h * 0.46 + 0.012, 0.016], size: [half * 0.58, h * 0.4], r: 0.013 },
        { is: 'box', at: [side * half * 0.5, h * 0.2, 0.019], size: [half * 0.58, 0.006, 0.004], round: 0, m: 'steel', c: '#8f9296' },
        { is: 'box', at: [side * 0.009, 0.012, 0], size: [0.018, h - 0.014, 0.046], round: 0.007, m: 'plastic', c: '#121212' },
      ],
    });
    return [
      leaf(1), leaf(-1),
      ...[-1, 1].map((side) => ({ is: 'box', at: [side * (half + 0.022), 0, 0.008] as Vec, size: [0.05, h + 0.05, 0.022], round: 0.006, m: 'steel', c: '#a9aaa6' })),
      { is: 'box', at: [0, h, 0.008], size: [w + 0.09, 0.05, 0.022], round: 0.006, m: 'steel', c: '#a9aaa6' },
      { is: 'box', at: [0, -0.012, 0.0], size: [w, 0.02, 0.16], round: 0.004, m: 'steel', c: '#8f9296' },
    ];
  },

  /** A strap to hold on to; its rail goes through zero. */
  strap: ({ c = '#26221f', hoop = '#cbbf9f' }) => [
    { is: 'box', at: [0, -0.026, 0], size: [0.036, 0.052, 0.046], round: 0.01, m: 'plastic', c: str(c, '#26221f') },
    { is: 'box', at: [0, -0.215, 0], size: [0.03, 0.2, 0.005], round: 0.001, m: 'vinyl', c: str(c, '#26221f') },
    { is: 'line', r: 0.0085, sides: 8, smooth: true, closed: true, points: ring(0.057, [0, -0.268, 0]), m: 'plastic', c: str(hoop, '#cbbf9f') },
  ],

  // ——— Outside ———

  /** A line of firs far away, the same again after every `long` metres. */
  forest: ({ long = 40, tall = 6, n = 24, times = 5, c = '#0d1420' }) => {
    const [l, t, count, again] = [long, tall, n, times] as number[];
    // Firs stand close and hide each other: only their tops part, some of them much higher than the rest.
    const line = points(count! * again!, (i) => {
      const [k, x, w] = [i % count!, (i * l!) / count!, l! / count!];
      const top = t! * (0.62 + 0.12 * Math.sin(k * 0.9) + 0.14 * chance(k + 3) + (chance(k + 40) > 0.8 ? 0.2 : 0));
      const foot = t! * (0.5 + 0.1 * Math.sin(k * 0.9) + 0.06 * chance(k + 7));
      return [[x, foot], [x + w * 0.3, foot + (top - foot) * 0.45], [x + w * 0.36, foot + (top - foot) * 0.4], [x + w * 0.5, top], [x + w * 0.64, foot + (top - foot) * 0.42], [x + w * 0.7, foot + (top - foot) * 0.46]];
    });
    return [{ is: 'cut', at: [(-l! * again!) / 2, 0, 0], r: 0.05, points: [[0, -1], [0, t! * 0.2], ...line, [l! * again!, t! * 0.2], [l! * again!, -1]], m: 'plain', c: str(c, '#0d1420'), bare: true }];
  },

  /** A bare tree in winter: every branch parts into thinner ones. */
  tree: ({ tall = 6, c = '#2b2420', seed = 1, twigs = 5 }) => {
    const out: Body[] = [];
    let count = (seed as number) * 100;
    const grow = (from: Vec, [x, y, z]: Vec, long: number, r: number, level: number) => {
      const to: Vec = [from[0] + x * long, from[1] + y * long, from[2] + z * long];
      const last = level >= (twigs as number);
      const bent = last ? [0.5] : [0.33, 0.66];
      out.push({ is: 'line', r, thin: last ? 0.25 : 0.55, sides: level < 2 ? 9 : level < 4 ? 5 : 3, points: [from, ...bent.map((k, i) => [from[0] + (to[0] - from[0]) * k + 0.11 * long * (chance(count + i * 5) - 0.5), from[1] + (to[1] - from[1]) * k, from[2] + (to[2] - from[2]) * k + 0.11 * long * (chance(count + i * 5 + 1) - 0.5)]), to], m: 'bark', c: str(c, '#2b2420') });
      count += 2;
      if (last) return;
      const kids = level === 0 ? 5 : 3;
      for (let i = 0; i < kids; i++) {
        const [about, lean] = [(i / kids) * 6.283 + chance(count++) * 1.6, 0.4 + 0.45 * chance(count++)];
        const k = i ? 0.55 + 0.4 * chance(count++) : 1;
        // Leans away from its own branch, and up again to the light.
        const side: Vec = [Math.cos(about) * Math.sin(lean), 0.28, Math.sin(about) * Math.sin(lean)];
        const way = [x * Math.cos(lean) + side[0], y * Math.cos(lean) + side[1], z * Math.cos(lean) + side[2]] as Vec;
        const size = Math.hypot(...way);
        grow([from[0] + x * long * k, from[1] + y * long * k, from[2] + z * long * k], way.map((v) => v / size) as Vec, long * (0.6 + 0.2 * chance(count++)), r * (0.66 - 0.2 * k * (i ? 1 : 0.4)), level + 1);
      }
    };
    grow([0, 0, 0], [0.04, 1, 0.02], (tall as number) * 0.36, (tall as number) * 0.016, 0);
    return out;
  },

  /** A car asleep under the snow, its nose along x. */
  car: ({ c = '#3b4654' }) => [
    { is: 'cut', r: 1.66, round: 0.07, points: [[-2.05, 0.34], [-2.08, 0.66], [-1.9, 0.76], [-1.32, 0.8], [-0.72, 1.24], [-0.45, 1.3], [0.5, 1.3], [0.72, 1.24], [1.22, 0.84], [1.88, 0.76], [2.06, 0.6], [2.05, 0.34]], m: 'plastic', c: str(c, '#3b4654') },
    { is: 'cut', r: 1.82, points: [[-1.08, 0.9], [-0.66, 1.22], [-0.42, 1.27], [0.46, 1.27], [0.66, 1.2], [1.0, 0.9]], m: 'plastic', c: '#0b0e13' },
    ...[-0.06, 0.52].map((x) => ({ is: 'box', at: [x, 0.88, 0] as Vec, size: [0.05, 0.42, 1.835], round: 0.004, m: 'plastic', c: str(c, '#3b4654') })),
    { is: 'cut', r: 1.62, round: 0.05, smooth: true, points: [[-2.0, 0.78], [-1.9, 0.92], [-1.3, 0.96], [-1.12, 1.02], [-1.0, 1.12], [-0.86, 1.18], [-0.95, 1.0], [-1.2, 0.86]], m: 'snow', c: '#dfe6f4' },
    { is: 'cut', r: 1.5, round: 0.06, smooth: true, points: [[-0.72, 1.3], [-0.66, 1.42], [-0.3, 1.49], [0.3, 1.5], [0.66, 1.44], [0.76, 1.3], [0.3, 1.33], [-0.3, 1.33]], m: 'snow', c: '#dfe6f4' },
    { is: 'cut', r: 1.62, round: 0.05, smooth: true, points: [[0.98, 1.1], [1.2, 1.0], [1.8, 0.93], [2.02, 0.8], [1.86, 0.78], [1.2, 0.86], [0.92, 1.06]], m: 'snow', c: '#dfe6f4' },
    ...[-1, 1].flatMap((z) => [-1.28, 1.3].flatMap((x) => [
      { is: 'rod', at: [x, 0.32, z * 0.83] as Vec, turn: [z * 90, 0, 0] as Vec, size: [0.32, 0.05], m: 'plastic', c: '#0c0d0f' },
      { is: 'rod', at: [x, 0.32, z * 0.84] as Vec, turn: [z * 90, 0, 0] as Vec, size: [0.19, 0.05], m: 'steel', c: '#8f9296' },
    ])),
    ...[-0.56, 0.56].map((z) => ({ is: 'box', at: [2.1, 0.56, z] as Vec, size: [0.05, 0.12, 0.3], round: 0.02, m: 'plastic', c: '#c9ccd0' })),
  ],

  /** Things that stand on somebody's sill, seen against the light: flowers, a cat, jars. */
  onsill: ({ i = 0 }) => {
    const [n, dark] = [i as number, { m: 'plain', c: '#0c0a09', bare: true }];
    if (chance(n + 90) > 0.78) return [{ is: 'cut', r: 0.02, points: [[-0.13, 0], [-0.13, 0.12], [-0.1, 0.22, 0], [-0.075, 0.25], [-0.085, 0.365], [-0.035, 0.325], [0.01, 0.325], [0.05, 0.365], [0.05, 0.25], [0.02, 0.2], [0.09, 0.14, 0], [0.1, 0.05], [0.2, 0.04], [0.24, 0.12], [0.265, 0.11], [0.225, 0]], ...dark }];
    if (chance(n + 90) > 0.6) return [[-0.12, 0.07, 0.2], [0.02, 0.05, 0.3], [0.13, 0.06, 0.16]].map(([x, r, h]) => ({ is: 'cut', at: [x!, 0, 0] as Vec, r: 0.02, points: [[-r!, 0], [-r!, h! * 0.8], [-r! * 0.55, h! * 0.92], [-r! * 0.55, h!], [r! * 0.55, h!], [r! * 0.55, h! * 0.92], [r!, h! * 0.8], [r!, 0]], ...dark }));
    return [
      { is: 'cut', r: 0.02, points: [[-0.055, 0], [-0.08, 0.13], [0.08, 0.13], [0.055, 0]], ...dark },
      ...many(9, (k) => {
        const [lean, long] = [(k / 8 - 0.5) * 2.5, 0.2 + 0.22 * chance(n + k * 3)];
        return { is: 'blade', r: 0.028, points: [0, 1, 2, 3, 4].map((j) => [Math.sin(lean * (0.5 + j / 6)) * long * (j / 4), 0.12 + long * (j / 4) * Math.cos(lean * (0.4 + j / 5)), 0]), turn: [0, 90 * (k % 2 ? 1 : -1) * 0, 0] as Vec, ...dark };
      }),
    ];
  },

  /** A curtain of folds that the light of the room shines through; `by` is that light. */
  folds: ({ size = [0.4, 1.4], c = '#c66a34', glow = 0.6, by }) => {
    const [w, h] = size as [number, number];
    const n = Math.max(3, Math.round(w / 0.055));
    return many(n, (i) => ({ is: 'sheet', at: [((i + 0.5) / n - 0.5) * w, 0, 0.004 * (i % 2)] as Vec, size: [w / n + 0.002, h], m: 'light', c: str(c, '#c66a34'), glow: (glow as number) * (0.62 + 0.38 * Math.sin(i * 1.9 + 1)) * (i % 2 ? 1 : 0.7), by: by as Body['by'] }));
  },

  /** Shelves with books, their foot at zero. */
  books: ({ size = [0.9, 1.9, 0.26], n = 5, c = '#5c3c28' }) => {
    const [w, h, d] = size as Vec;
    const step = h / (n as number);
    return [
      ...[-1, 1].map((side) => ({ is: 'box', at: [side * (w / 2 - 0.012), 0, 0] as Vec, size: [0.024, h, d], round: 0.003, m: 'wood', c: str(c, '#5c3c28') })),
      { is: 'box', at: [0, 0, -d / 2 + 0.006], size: [w, h, 0.012], round: 0, m: 'wood', c: str(c, '#5c3c28') },
      ...many((n as number) + 1, (y) => ({ is: 'box', at: [0, Math.min(h - 0.024, y * step), 0] as Vec, size: [w, 0.024, d], round: 0.003, m: 'wood', c: str(c, '#5c3c28') })),
      ...many(n as number, (y) => {
        const row: Body[] = [];
        for (let [x, k] = [-w / 2 + 0.05, y * 40]; x < w / 2 - 0.06; k++) {
          const thick = 0.018 + 0.028 * chance(k);
          if (chance(k + 500) > 0.12) row.push({ is: 'box', at: [x + thick / 2, y * step + 0.024, 0.02], size: [thick - 0.002, step * (0.6 + 0.26 * chance(k + 9)), d * 0.66], round: 0, m: 'paper', c: ['#7c2f28', '#2f4a5c', '#b08a4a', '#3d5a44', '#cdbf9f', '#5a3a5a', '#8a5a34'][Math.floor(chance(k + 77) * 7)]! });
          x += thick;
        }
        return row;
      }),
    ];
  },

  /** A woman seen from afar: a body of soft simple shapes, 1.68 m tall. `arms`: 'curtain' holds a curtain at her left, 'up' both hands hold something before her. */
  woman: ({ coat = '#7a3a34', hair = '#24150e', skin = '#c4957c', arms = 'curtain' }) => {
    const wool = { m: 'cloth', c: str(coat, '#7a3a34') };
    const flesh = { m: 'plain', c: str(skin, '#c4957c') };
    const up = arms === 'up';
    const sides = up ? [[-1, [-0.165, 1.33, 0], [-0.33, 1.15, 0.05], [-0.31, 1.42, 0.17]], [1, [0.165, 1.33, 0], [0.33, 1.15, 0.05], [0.31, 1.42, 0.17]]] : [[-1, [-0.165, 1.33, 0], [-0.22, 1.08, -0.01], [-0.19, 0.84, 0.06]], [1, [0.165, 1.33, 0], [0.29, 1.13, 0.06], [0.33, 1.37, 0.1]]];
    return [
      { is: 'cut', r: 0.2, round: 0.075, smooth: true, points: [[-0.07, 0.5], [-0.11, 0.8], [-0.075, 1.02], [-0.095, 1.18], [-0.115, 1.3], [-0.02, 1.36], [0.02, 1.36], [0.115, 1.3], [0.095, 1.18], [0.075, 1.02], [0.11, 0.8], [0.07, 0.5]], ...wool },
      { is: 'round', points: [[0.24, 0.02], [0.2, 0.45], [0.17, 0.86]], ...wool },
      { is: 'rod', at: [0, 1.38, -0.005], size: [0.047, 0.12, 0.043], ...flesh },
      { is: 'ball', at: [0, 1.455, 0.03], size: [0.076, 0.212, 0.088], ...flesh },
      // The hair: a cap down to the brow, and behind the face a bob down to the jaw. Eyes and mouth are only shadows.
      { is: 'round', at: [0, 0, -0.008], smooth: true, points: [[0.094, 1.592], [0.101, 1.62], [0.088, 1.664], [0.05, 1.694], [0.0001, 1.702]], m: 'cloth', c: str(hair, '#24150e') },
      { is: 'round', at: [0, 0, -0.062], smooth: true, points: [[0.0001, 1.392], [0.074, 1.392], [0.098, 1.44], [0.102, 1.54], [0.09, 1.63], [0.05, 1.68], [0.0001, 1.69]], m: 'cloth', c: str(hair, '#24150e') },
      ...[-1, 1].map((side) => ({ is: 'ball', at: [side * 0.031, 1.557, 0.103] as Vec, turn: [0, side * 18, 0] as Vec, size: [0.0135, 0.013, 0.006], m: 'plain', c: '#1d0f0a' })),
      ...[-1, 1].map((side) => ({ is: 'ball', at: [side * 0.032, 1.576, 0.1] as Vec, turn: [0, side * 18, side * -5] as Vec, size: [0.017, 0.006, 0.006], m: 'plain', c: str(hair, '#24150e') })),
      { is: 'ball', at: [0, 1.527, 0.11], size: [0.011, 0.034, 0.016], ...flesh },
      { is: 'ball', at: [0, 1.496, 0.104], size: [0.02, 0.009, 0.007], m: 'plain', c: '#7a3a33' },
      ...(sides as [number, Vec, Vec, Vec][]).flatMap(([side, a, b, d]) => [
        { is: 'line', r: 0.043, sides: 12, points: [a, b], ...wool },
        { is: 'line', r: 0.035, sides: 12, points: [b, d], ...wool },
        // Raised, they hold a sheet 0.6 m wide by its sides: palms behind it, thumbs before it.
        ...(up ? [
          { is: 'ball', at: [side * 0.306, 1.425, 0.192] as Vec, turn: [0, 0, side * 14] as Vec, size: [0.034, 0.105, 0.017], ...flesh },
          { is: 'line', r: 0.0115, thin: 0.75, sides: 10, smooth: false, points: [[side * 0.322, 1.448, 0.2], [side * 0.304, 1.472, 0.226], [side * 0.27, 1.488, 0.228]], ...flesh },
          { is: 'ball', at: [side * 0.27, 1.4795, 0.228] as Vec, size: [0.0095, 0.019, 0.0085], ...flesh },
        ] : [{ is: 'ball', at: [d[0], d[1] - 0.045, d[2]] as Vec, size: [0.036, 0.095, 0.03], ...flesh }]),
      ]),
    ];
  },

  /**
   * The front of a house, from the middle of its foot: `n` windows across and storeys up. Some windows are lit, by the number
   * `by`; `own` are those the place furnishes itself: [[across, up], …], counted from the left and from below.
   */
  front: ({ n = [7, 5], step = [2.6, 2.85], size = [1.35, 1.45], c = '#8b8179', m = 'concrete', by = '', lit = 0.46, own = [], foot = 0.9, balconies = [] }) => {
    const [[cols, rows], [dx, dy], [w, h]] = [n, step, size] as [[number, number], [number, number], [number, number]];
    const [wide, high] = [cols * dx + 0.6, rows * dy + 0.55];
    const [left, up] = [(x: number) => (x - (cols - 1) / 2) * dx, (y: number) => y * dy + (foot as number)];
    const [frame, cloths] = [{ m: 'enamel', c: '#d5d2c8' }, ['#c98748', '#b5803f', '#a8663d', '#7d8a72', '#b99a6a']];
    const light = by ? { by: { [String(by)]: [0, 1] } as Body['by'] } : {};
    return [
      // Panel by panel: no two came from the works in quite the same shade.
      ...many(rows, (y) => many(cols, (x) => ({ is: 'slab', at: [left(x) - dx / 2, y * dy, 0] as Vec, size: [dx, dy], r: 0.32, m: str(m, 'concrete'), c: m === 'concrete' ? shade(str(c, '#8b8179'), 0.88 + 0.24 * chance(y * cols + x + 17)) : str(c, '#8b8179'), holes: [[dx / 2 - w / 2, foot as number, w, h]] }))),
      ...[-1, 1].map((side) => ({ is: 'box', at: [side * (cols * dx / 2 + 0.15), 0, -0.16] as Vec, size: [0.3, high, 0.32], round: 0, m: str(m, 'concrete'), c: str(c, '#8b8179') })),
      { is: 'box', at: [0, rows * dy, -0.16], size: [cols * dx, high - rows * dy, 0.32], round: 0, m: str(m, 'concrete'), c: str(c, '#8b8179') },
      // The seams of its panels.
      ...(m === 'concrete' ? [
        ...many(rows, (y) => ({ is: 'box', at: [0, (y + 1) * dy - 0.02, 0.002] as Vec, size: [wide, 0.035, 0.012], round: 0, m: 'plain', c: '#4b4540' })),
        ...many(cols - 1, (x) => ({ is: 'box', at: [left(x) + dx / 2, 0, 0.002] as Vec, size: [0.03, high, 0.01], round: 0, m: 'plain', c: '#4b4540' })),
      ] : []),
      { is: 'box', at: [0, high, -0.1], size: [wide + 0.3, 0.2, 0.75], round: 0.02, m: str(m, 'concrete'), c: '#6d655f' },
      { is: 'box', at: [0, high + 0.19, -0.1], size: [wide + 0.26, 0.13, 0.7], round: 0.06, m: 'snow', c: '#dfe6f4' },
      ...many(rows, (y) => many(cols, (x) => {
        const [i, at] = [y * cols + x, [left(x), up(y), 0] as Vec];
        const theirs = (own as number[][]).some(([a, b]) => a === x && b === y);
        const on = !theirs && chance(i * 3 + 1) < (lit as number);
        const tv = on && chance(i + 60) > 0.86;
        const [room, cloth, open] = [tv ? '#7fa6ff' : chance(i + 20) > 0.7 ? '#fff0cf' : '#ffc774', cloths[Math.floor(chance(i + 31) * cloths.length)]!, 0.22 + 0.3 * chance(i + 44)];
        return [
          ...[-1, 1].map((side) => ({ is: 'box', at: [at[0] + side * (w / 2 - 0.035), at[1], -0.16] as Vec, size: [0.07, h, 0.07], round: 0, ...frame })),
          ...[0, h - 0.07].map((y0) => ({ is: 'box', at: [at[0], at[1] + y0, -0.16] as Vec, size: [w, 0.07, 0.07], round: 0, ...frame })),
          { is: 'box', at: [at[0] + w * (chance(i + 5) > 0.5 ? 0.14 : -0.14), at[1], -0.16], size: [0.075, h, 0.065], round: 0, ...frame },
          { is: 'box', at: [at[0], at[1], -0.17], size: [w, h, 0.006], round: 0, m: 'glass', bare: true },
          { is: 'box', at: [at[0], at[1] - 0.05, 0.05], size: [w + 0.14, 0.045, 0.2], round: 0, m: 'enamel', c: '#6d7174' },
          { is: 'box', at: [at[0], at[1] - 0.012, 0.055], size: [w + 0.12, 0.05 + 0.03 * chance(i + 8), 0.17], round: 0.024, m: 'snow', c: '#dfe6f4' },
          ...(theirs ? [] : on ? [
            // The room: its far wall, brighter where its lamp hangs, and curtains the light comes through.
            { is: 'sheet', at: [at[0], at[1] - 0.05, -0.66] as Vec, size: [w + 0.7, h + 0.2], m: 'light', c: room, glow: tv ? 0.45 : 0.3 + 0.5 * chance(i + 70), ...light, ...(tv ? { alive: 'tv' as const } : {}) },
            { is: 'sheet', at: [at[0] + w * (chance(i + 12) - 0.5), at[1] + (tv ? -0.7 : 0.05), -0.62] as Vec, size: [2.2, 2.2], m: 'light', soft: true, c: room, glow: tv ? 1.1 : 2.4, ...light, ...(tv ? { alive: 'tv' as const } : {}) },
            ...[-1, 1].map((side) => ({ is: 'folds', at: [at[0] + side * w * (0.5 - open / 2), at[1], -0.3] as Vec, size: [w * open, h], c: cloth, glow: tv ? 0.16 : 0.5, ...light })),
            ...(chance(i + 81) > 0.35 ? [{ is: 'onsill', i, at: [at[0] + w * (0.4 * chance(i * 5 + 2) - 0.2), at[1], -0.23] as Vec }] : []),
          ] : [
            { is: 'box', at: [at[0], at[1] - 0.1, -0.7] as Vec, size: [w + 0.5, h + 0.3, 0.02], round: 0, m: 'plain', c: '#141823' },
            ...(chance(i + 33) > 0.4 ? [-1, 1].map((side) => ({ is: 'box', at: [at[0] + side * w * 0.38, at[1], -0.3] as Vec, size: [w * 0.26, h, 0.03], round: 0, m: 'cloth', c: '#5a5a62' })) : []),
          ]),
        ] as Body[];
      })),
      ...(balconies as number[]).flatMap((x) => many(rows - 1, (y) => [
        { is: 'box', at: [left(x), up(y + 1) - (foot as number) - 0.06, 0.52], size: [dx - 0.5, 0.12, 1.02], round: 0.01, m: str(m, 'concrete'), c: '#7a716a' },
        { is: 'box', at: [left(x), up(y + 1) - (foot as number) + 0.05, 1.0], size: [dx - 0.5, 0.92, 0.05], round: 0.01, m: 'enamel', c: chance(y + x * 7) > 0.5 ? '#6d8290' : '#8f7f63' },
        { is: 'box', at: [left(x), up(y + 1) - (foot as number) + 0.96, 1.0], size: [dx - 0.48, 0.08, 0.11], round: 0.038, m: 'snow', c: '#dfe6f4' },
        ...[-1, 1].map((side) => ({ is: 'box', at: [left(x) + side * (dx / 2 - 0.27), up(y + 1) - (foot as number) + 0.05, 0.52] as Vec, size: [0.04, 0.92, 0.95], round: 0.008, m: 'enamel', c: '#6d6660' })),
      ] as Body[])),
    ];
  },

  // ——— On a table ———

  /** A lamp with a shade; `by` lights the shade from within, the light itself is among the place's lamps. */
  tablelamp: ({ c = '#6d3f2c', shade = '#cdae80', by }) => {
    const wall = [[0.138, 0.262], [0.088, 0.43]];
    return [
      { is: 'round', smooth: true, points: [[0.0001, 0.001], [0.072, 0.002], [0.074, 0.016], [0.03, 0.03], [0.017, 0.055], [0.034, 0.11], [0.038, 0.15], [0.019, 0.2], [0.011, 0.245]], m: 'clay', c: str(c, '#6d3f2c') },
      { is: 'rod', at: [0, 0.24, 0], size: [0.006, 0.09], m: 'steel', c: '#b99a5a' },
      ...(by ? [{ is: 'round', bare: true, points: wall, m: 'light', c: '#ffb765', glow: 1.7, show: String(by) }, { is: 'round', points: wall, m: 'cloth', c: str(shade, '#cdae80'), show: `!${String(by)}` }] : [{ is: 'round', points: wall, m: 'cloth', c: str(shade, '#cdae80') }]),
      ...wall.map(([r, y]) => ({ is: 'line', r: 0.003, sides: 6, smooth: true, closed: true, points: ring(r!, [0, y!, 0], true), m: 'cloth', c: '#8d6a43' })),
    ];
  },
  /** A cup with tea. */
  cup: ({ c = '#d9d0bd', tea = '#4a2210' }) => [
    { is: 'round', smooth: true, points: [[0.0001, 0.003], [0.027, 0], [0.031, 0.006], [0.036, 0.04], [0.041, 0.084], [0.0395, 0.085], [0.0375, 0.083]], m: 'plastic', c: str(c, '#d9d0bd') },
    { is: 'rod', at: [0, 0.07, 0], size: [0.0385, 0.002], m: 'plastic', c: str(tea, '#4a2210') },
    { is: 'line', r: 0.0045, sides: 8, smooth: true, points: [[0.038, 0.07, 0], [0.06, 0.068, 0], [0.068, 0.047, 0], [0.057, 0.025, 0], [0.035, 0.022, 0]], m: 'plastic', c: str(c, '#d9d0bd') },
  ],

  // ——— A kitchen ———

  /** A floor of large tiles in two colours, a chessboard; its middle is at zero. */
  chess: ({ size = [3, 3], step = 0.3, c = '#d9d3c2', c2 = '#6f7f78', m = 'terrazzo' }) => {
    const [[w, d], cell] = [size as [number, number], step as unknown as number];
    const [nx, nz] = [Math.ceil(w / cell), Math.ceil(d / cell)];
    return [
      { is: 'box', at: [0, -0.09, 0], size: [w, 0.066, d], round: 0, m: 'plain', c: '#4a4640' },
      ...many(nx, (x) => many(nz, (z) => {
        const [x0, x1] = [x * cell, Math.min(w, (x + 1) * cell)];
        const [z0, z1] = [z * cell, Math.min(d, (z + 1) * cell)];
        return { is: 'box', at: [(x0 + x1) / 2 - w / 2, -0.05, (z0 + z1) / 2 - d / 2] as Vec, size: [x1 - x0 - 0.003, 0.05, z1 - z0 - 0.003], round: 0.0015, m: str(m, 'terrazzo'), c: (x + z) % 2 ? str(c2, '#6f7f78') : str(c, '#d9d3c2') };
      })),
    ];
  },

  /**
   * An old fridge with round shoulders, its back at zero. `by` opens the door, hinged at the right. Inside it is white, with wire
   * shelves at the heights `shelves` and a small box for ice; what lies in it belongs to the place, and so does its light.
   */
  fridge: ({ size = [0.64, 1.62, 0.62], c = '#9fc0b2', by = '', deg = 104, shelves = [0.4, 0.64, 1.06], inside = '#f1f3ee' }) => {
    const [w, h, d] = size as Vec;
    const [a, thick, foot, low, high] = [w / 2, 0.046, 0.07, 0.16, h - 0.06];
    const [b, deep] = [a - thick, d - 0.068];
    const shell = { m: 'enamel', c: str(c, '#9fc0b2') };
    const white = { m: 'plastic', c: str(inside, '#f1f3ee') };
    const chrome = { m: 'steel', c: '#d4d6d4' };
    const wire = (y: number): Body[] => [
      ...many(10, (i) => ({ is: 'line', r: 0.0024, sides: 5, points: [[(i / 9 - 0.5) * (2 * b - 0.03), y, 0.03], [(i / 9 - 0.5) * (2 * b - 0.03), y, deep - 0.05]], ...chrome })),
      ...[0.035, deep * 0.5, deep - 0.05].map((z) => ({ is: 'line', r: 0.0036, sides: 6, points: [[-b + 0.004, y - 0.004, z], [b - 0.004, y - 0.004, z]], ...chrome })),
    ];
    const [k, R] = [0.018, 0.1];
    const tray = (y: number): Body[] => [
      { is: 'box', at: [-a, y, -0.075], size: [2 * b - 0.09, 0.012, 0.085], round: 0.003, ...white },
      { is: 'box', at: [-a, y, -0.115], size: [2 * b - 0.09, 0.05, 0.006], round: 0.002, ...white },
    ];
    return [
      { is: 'box', at: [0, 0, deep / 2], size: [w - 0.07, foot + 0.01, deep - 0.08], round: 0.004, m: 'plastic', c: '#15171a' },
      // The shell: its outline goes round the outside, and back round the hollow.
      { is: 'cut', at: [0, 0, deep / 2], r: deep, round: 0.006, points: [[0, foot], [-a + 0.006, foot], [-a + 0.006, h - R], [-a + 0.006, h - 0.006, 0], [-a + R, h - 0.006], [a - R, h - 0.006], [a - 0.006, h - 0.006, 0], [a - 0.006, h - R], [a - 0.006, foot], [0.0005, foot], [0.0005, low], [b, low], [b, high], [-b, high], [-b, low], [0, low]], ...shell },
      { is: 'box', at: [0, low - 0.02, 0.012], size: [w - 0.05, high - low + 0.04, 0.02], round: 0, ...white },
      ...[-1, 1].map((side) => ({ is: 'box', at: [side * (b - 0.003), low, deep / 2] as Vec, size: [0.008, high - low, deep - 0.004], round: 0, ...white })),
      { is: 'box', at: [0, low, deep / 2], size: [2 * b, 0.008, deep - 0.004], round: 0, ...white },
      { is: 'box', at: [0, high - 0.008, deep / 2], size: [2 * b, 0.008, deep - 0.004], round: 0, ...white },
      ...(shelves as number[]).flatMap(wire),
      // The box for ice, white with frost, and a drawer for green things.
      { is: 'box', at: [0, high - 0.19, deep / 2 - 0.03], size: [2 * b - 0.03, 0.175, deep - 0.12], round: 0.014, m: 'enamel', c: '#dfe8ea' },
      { is: 'box', at: [0, high - 0.17, deep - 0.085], size: [2 * b - 0.07, 0.13, 0.012], round: 0.006, m: 'enamel', c: '#c5d6dc' },
      { is: 'box', at: [0, high - 0.075, deep - 0.075], size: [0.07, 0.014, 0.012], round: 0.004, ...chrome },
      { is: 'box', at: [0, low + 0.012, deep / 2 - 0.01], size: [2 * b - 0.03, 0.15, deep - 0.07], round: 0.012, m: 'plastic', c: '#cfe0d2' },
      { is: 'box', at: [0, low + 0.12, deep - 0.038], size: [0.14, 0.018, 0.014], round: 0.006, m: 'plastic', c: '#e9f0ea' },
      {
        is: 'group', at: [a, 0, deep], ...(by ? { move: [{ by: String(by), turn: [0, deg as number, 0] as Vec }] } : {}), has: [
          { is: 'cut', at: [0, 0, 0.036], r: 0.062, round: k, points: [[-w + k, foot + k], [-k, foot + k], [-k, h - R], [-k, h - k, 0], [-R, h - k], [-w + R, h - k], [-w + k, h - k, 0], [-w + k, h - R]], ...shell },
          { is: 'box', at: [-a, low, -0.012], size: [2 * b - 0.02, high - low, 0.034], round: 0.012, ...white },
          ...[0.24, 0.58, 0.98, 1.3].flatMap(tray),
          // What stands in the door: milk, a bottle, a jar, eggs.
          { is: 'bottle', at: [-a - 0.13, 0.252, -0.076], c: '#f4f3ea', cap: '#2f62a0', tall: 0.25 }, { is: 'bottle', at: [-a - 0.02, 0.252, -0.076], c: '#7b2a1e', cap: '#e9e3d2', tall: 0.22, r: 0.031 }, { is: 'bottle', at: [-a + 0.1, 0.252, -0.076], c: '#3f6b3a', cap: '#c9a13a', tall: 0.28, r: 0.034 },
          { is: 'jar', at: [-a - 0.11, 0.592, -0.076], c: '#c8871f', tall: 0.1, r: 0.034 }, { is: 'jar', at: [-a + 0.07, 0.592, -0.076], c: '#9c2f2a', tall: 0.12, r: 0.036 },
          ...many(6, (i) => ({ is: 'ball', at: [-a - 0.16 + i * 0.062, 0.99, -0.076] as Vec, size: [0.022, 0.056], m: 'plain', c: i % 3 ? '#e6c9a6' : '#f0e2cd' })),
          // The handle a hand pulls, a plate with its name worn off, and what the children drew.
          { is: 'line', r: 0.0125, sides: 12, smooth: true, points: [[-w + 0.075, 0.9, 0.064], [-w + 0.075, 0.915, 0.104], [-w + 0.075, 1.0, 0.112], [-w + 0.075, 1.09, 0.112], [-w + 0.075, 1.175, 0.104], [-w + 0.075, 1.19, 0.064]], ...chrome },
          { is: 'box', at: [-a - 0.02, h - 0.24, 0.067], size: [0.17, 0.026, 0.008], round: 0.004, ...chrome },
          { is: 'group', at: [-a + 0.05, 0.98, 0.0685], turn: [0, 0, -3], has: [
            { is: 'sheet', size: [0.17, 0.13], m: 'paper', c: '#f3eedd' },
            { is: 'line', r: 0.003, sides: 5, points: [[-0.07, 0.022, 0.001], [-0.02, 0.026, 0.001], [0.03, 0.02, 0.001], [0.072, 0.025, 0.001]], m: 'plain', c: '#5c8a3a' },
            { is: 'line', r: 0.0028, sides: 5, points: [[-0.052, 0.024, 0.001], [-0.052, 0.062, 0.001], [-0.03, 0.085, 0.001], [-0.008, 0.062, 0.001], [-0.008, 0.024, 0.001]], m: 'plain', c: '#b0452f' },
            { is: 'rod', at: [0.05, 0.095, 0], turn: [90, 0, 0], size: [0.016, 0.0015], m: 'plain', c: '#e2ac2e' },
            { is: 'line', r: 0.0026, sides: 5, points: [[0.018, 0.022, 0.001], [0.018, 0.048, 0.001], [0.036, 0.048, 0.001], [0.036, 0.022, 0.001]], m: 'plain', c: '#c67a38' },
            { is: 'rod', at: [0, 0.121, 0], turn: [90, 0, 0], size: [0.012, 0.008], m: 'plastic', c: '#c33d2b' },
          ] },
          { is: 'rod', at: [-a - 0.13, 1.31, 0.066], turn: [90, 0, 0], size: [0.016, 0.009], m: 'plastic', c: '#e0b13a' },
        ],
      },
    ];
  },

  /** A bottle with its cap. */
  bottle: ({ c = '#f4f3ea', cap = '#2f62a0', tall = 0.24, r = 0.036, m = 'plastic' }) => {
    const [h, w] = [tall as number, r as number];
    return [
      { is: 'round', sides: 22, smooth: true, points: [[0.0001, 0], [w * 0.92, 0.001], [w, 0.01], [w, h * 0.6], [w * 0.86, h * 0.72], [w * 0.4, h * 0.86], [w * 0.38, h * 0.95]], m: str(m, 'plastic'), c: str(c, '#f4f3ea') },
      { is: 'rod', at: [0, h * 0.93, 0], size: [w * 0.46, h * 0.07], sides: 18, m: 'plastic', c: str(cap, '#2f62a0') },
    ];
  },

  /** A glass jar with something in it and a tin lid. */
  jar: ({ c = '#6d8a3a', tall = 0.14, r = 0.045, lid = '#c9a13a' }) => {
    const [h, w] = [tall as number, r as number];
    return [
      { is: 'rod', at: [0, 0.004, 0], size: [w - 0.003, h * 0.78], sides: 22, m: 'plastic', c: str(c, '#6d8a3a') },
      { is: 'round', sides: 22, points: [[w, 0.002], [w, h * 0.86], [w * 0.86, h * 0.95]], m: 'glass', bare: true },
      { is: 'rod', at: [0, h * 0.92, 0], size: [w * 0.95, h * 0.1], sides: 22, m: 'enamel', c: str(lid, '#c9a13a') },
    ];
  },

  /** A pot with two ears and its lid. */
  pot: ({ c = '#b8432f', tall = 0.15, r = 0.11, lid = true }) => {
    const [h, w] = [tall as number, r as number];
    const paint = { m: 'enamel', c: str(c, '#b8432f') };
    return [
      { is: 'round', points: [[0.0001, 0], [w * 0.92, 0], [w, 0.014], [w, h], [w + 0.006, h + 0.003], [w + 0.004, h + 0.008], [w - 0.004, h + 0.004]], ...paint },
      ...[-1, 1].map((side) => ({ is: 'line', r: 0.006, sides: 8, smooth: true, points: [[side * w, h * 0.78, -0.032], [side * (w + 0.03), h * 0.8, -0.022], [side * (w + 0.03), h * 0.8, 0.022], [side * w, h * 0.78, 0.032]], m: 'plastic', c: '#17181a' })),
      ...(lid ? [{ is: 'round', points: [[w + 0.004, h + 0.007], [w * 0.7, h + 0.026], [0.0001, h + 0.034]], ...paint }, { is: 'ball', at: [0, h + 0.032, 0] as Vec, size: [0.016, 0.026], m: 'plastic', c: '#17181a' }] : [{ is: 'round', points: [[w - 0.004, h * 0.6], [0.0001, h * 0.6]], m: 'plain', c: '#8a4a24' }]),
    ] as Body[];
  },

  /** An enamel kettle: a spout to the right, a handle over its lid. */
  kettle: ({ c = '#b8432f', knob = '#17181a' }) => {
    const paint = { m: 'enamel', c: str(c, '#b8432f') };
    return [
      { is: 'round', smooth: true, points: [[0.0001, 0.001], [0.094, 0], [0.108, 0.018], [0.106, 0.07], [0.086, 0.122], [0.058, 0.142], [0.054, 0.147]], ...paint },
      { is: 'round', points: [[0.06, 0.145], [0.054, 0.152], [0.036, 0.166], [0.0001, 0.17]], ...paint },
      { is: 'ball', at: [0, 0.167, 0], size: [0.014, 0.024], m: 'plastic', c: str(knob, '#17181a') },
      { is: 'line', r: 0.021, thin: 0.6, sides: 14, points: [[0.088, 0.045, 0], [0.118, 0.068, 0], [0.138, 0.1, 0], [0.156, 0.142, 0], [0.172, 0.156, 0]], ...paint },
      ...[-1, 1].map((side) => ({ is: 'line', r: 0.0045, sides: 7, points: [[side * 0.076, 0.13, 0], [side * 0.084, 0.182, 0]], m: 'steel', c: '#b9bbb8' })),
      { is: 'line', r: 0.0095, sides: 10, smooth: true, points: [[-0.084, 0.18, 0], [-0.07, 0.224, 0], [0, 0.244, 0], [0.07, 0.224, 0], [0.084, 0.18, 0]], m: 'plastic', c: str(knob, '#17181a') },
    ];
  },

  /** A gas stove, its back at zero: four burners under their grates, knobs, an oven with a dark window. */
  stove: ({ size = [0.5, 0.86, 0.58], c = '#ece8dc' }) => {
    const [w, h, d] = size as Vec;
    const paint = { m: 'enamel', c: str(c, '#ece8dc') };
    const iron = { m: 'steel', c: '#2a2c2e' };
    return [
      { is: 'box', at: [0, 0, d / 2 - 0.02], size: [w - 0.04, 0.06, d - 0.06], round: 0, m: 'plastic', c: '#131416' },
      { is: 'box', at: [0, 0.05, d / 2], size: [w, h - 0.07, d], round: 0.008, ...paint },
      { is: 'box', at: [0, h - 0.024, d / 2], size: [w + 0.006, 0.024, d + 0.012], round: 0.009, ...paint },
      { is: 'box', at: [0, h, 0.012], size: [w, 0.07, 0.016], round: 0.006, ...paint },
      ...[-1, 1].flatMap((x) => [0.29, 0.73].flatMap((z) => [
        { is: 'rod', at: [x * w * 0.24, h - 0.002, d * z] as Vec, size: [0.046, 0.014, 0.04], ...iron },
        { is: 'rod', at: [x * w * 0.24, h + 0.01, d * z] as Vec, size: [0.03, 0.01], ...iron },
      ])),
      ...[-1, 1].flatMap((x) => [
        ...[-0.09, 0, 0.09].map((dx) => ({ is: 'line', r: 0.0046, sides: 6, points: [[x * w * 0.24 + dx, h + 0.032, 0.05], [x * w * 0.24 + dx, h + 0.032, d - 0.05]], ...iron })),
        ...[0.05, d * 0.29, d * 0.51, d * 0.73, d - 0.05].map((z) => ({ is: 'line', r: 0.0046, sides: 6, points: [[x * w * 0.24 - 0.1, h + 0.03, z], [x * w * 0.24 + 0.1, h + 0.03, z]], ...iron })),
        ...[0.05, d - 0.05].flatMap((z) => [-0.1, 0.1].map((dx) => ({ is: 'line', r: 0.0046, sides: 6, points: [[x * w * 0.24 + dx, h + 0.03, z], [x * w * 0.24 + dx, h, z]], ...iron }))),
      ]),
      ...many(5, (i) => ({ is: 'rod', at: [(i / 4 - 0.5) * (w - 0.12), h - 0.075, d - 0.002] as Vec, turn: [90, 0, 0] as Vec, size: [0.0175, 0.026, 0.0145], sides: 16, m: 'plastic', c: '#1b1c1f' })),
      { is: 'box', at: [0, 0.23, d + 0.004], size: [w - 0.035, h - 0.36, 0.026], round: 0.01, ...paint },
      { is: 'box', at: [0, 0.3, d + 0.0165], size: [w - 0.16, h - 0.57, 0.004], round: 0.001, m: 'plastic', c: '#0a0b0d' },
      { is: 'line', r: 0.009, sides: 10, points: [[-w / 2 + 0.07, h - 0.165, d + 0.045], [w / 2 - 0.07, h - 0.165, d + 0.045]], m: 'steel', c: '#c9cbc8' },
      ...[-1, 1].map((x) => ({ is: 'rod', at: [x * (w / 2 - 0.075), h - 0.165, d + 0.014] as Vec, turn: [90, 0, 0] as Vec, size: [0.007, 0.032], m: 'steel', c: '#c9cbc8' })),
      { is: 'box', at: [0, 0.075, d + 0.003], size: [w - 0.035, 0.14, 0.022], round: 0.008, ...paint },
    ] as Body[];
  },

  /** Low cupboards under one board, their back at zero: `n` doors with a drawer over each. */
  counter: ({ size = [1.2, 0.86, 0.56], n = 3, c = '#d9cda6', top = '#7c5a3c', drawers = true }) => {
    const [[w, h, d], count] = [size as Vec, n as number];
    const paint = { m: 'enamel', c: str(c, '#d9cda6') };
    const one = w / count;
    return [
      { is: 'box', at: [0, 0, d / 2 - 0.03], size: [w - 0.01, 0.1, d - 0.06], round: 0, m: 'plastic', c: '#17181a' },
      { is: 'box', at: [0, 0.09, d / 2 - 0.008], size: [w, h - 0.125, d - 0.016], round: 0.002, ...paint },
      ...many(count, (i) => {
        const x = (i + 0.5) * one - w / 2;
        const high = drawers ? h - 0.29 : h - 0.15;
        return [
          { is: 'box', at: [x, 0.1, d + 0.001], size: [one - 0.012, high, 0.02], round: 0.006, ...paint },
          { is: 'box', at: [x, 0.145, d + 0.0125], size: [one - 0.11, high - 0.09, 0.006], round: 0.003, ...paint },
          { is: 'ball', at: [x + (i % 2 ? -1 : 1) * (one / 2 - 0.045), high - 0.02, d + 0.024], size: [0.0125], m: 'steel', c: '#c9b27a' },
          ...(drawers ? [{ is: 'box', at: [x, h - 0.18, d + 0.001] as Vec, size: [one - 0.012, 0.135, 0.02], round: 0.006, ...paint }, { is: 'line', r: 0.0055, sides: 8, smooth: true, points: [[x - 0.045, h - 0.112, d + 0.01], [x - 0.04, h - 0.114, d + 0.032], [x + 0.04, h - 0.114, d + 0.032], [x + 0.045, h - 0.112, d + 0.01]], m: 'steel', c: '#c9b27a' }] : []),
        ] as Body[];
      }),
      { is: 'box', at: [0, h - 0.034, d / 2 + 0.008], size: [w + 0.012, 0.034, d + 0.024], round: 0.007, m: 'wood', c: str(top, '#7c5a3c') },
    ];
  },

  /** A steel sink let into a board at zero, with its tap at the back; one drop hangs from it. */
  sink: ({ size = [0.46, 0.36] }) => {
    const [w, d] = size as [number, number];
    const steel = { m: 'steel', c: '#c4c8c8' };
    return [
      { is: 'box', at: [0, -0.002, 0], size: [w, 0.007, d], round: 0.003, ...steel },
      { is: 'box', at: [0, 0.0052, 0.01], size: [w - 0.06, 0.0012, d - 0.09], round: 0.0004, m: 'plastic', c: '#1c1f21' },
      { is: 'rod', at: [0, 0.004, -d / 2 + 0.022], size: [0.02, 0.05, 0.016], sides: 18, ...steel },
      { is: 'line', r: 0.0095, sides: 12, smooth: true, points: [[0, 0.05, -d / 2 + 0.022], [0, 0.19, -d / 2 + 0.024], [0, 0.245, -d / 2 + 0.07], [0, 0.235, -d / 2 + 0.135], [0, 0.185, -d / 2 + 0.152]], ...steel },
      ...[-1, 1].map((side) => ({ is: 'line', r: 0.007, sides: 8, points: [[side * 0.015, 0.035, -d / 2 + 0.022], [side * 0.058, 0.05, -d / 2 + 0.022]], ...steel })),
      ...[-1, 1].map((side) => ({ is: 'ball', at: [side * 0.062, 0.036, -d / 2 + 0.022] as Vec, size: [0.0145, 0.026], m: 'plastic', c: side < 0 ? '#a8352b' : '#2f5f9c' })),
    ] as Body[];
  },

  /** A round clock on a wall. It stands at `time` hours, and only the second hand goes. */
  clock: ({ r = 0.15, c = '#8f3a2c', face = '#f1ecdc', time = 3 }) => {
    const [R, at] = [r as number, time as number];
    const ink = { m: 'plain', c: '#17181c' };
    const hand = (turn: number, long: number, wide: number, z: number): Body => ({ is: 'group', at: [0, 0, z], turn: [0, 0, -turn], has: [{ is: 'box', at: [0, -long * 0.16, 0], size: [wide, long * 1.16, 0.0035], round: 0.001, ...ink }] });
    return [
      { is: 'group', turn: [90, 0, 0], has: [
        { is: 'round', smooth: true, sides: 48, points: [[R * 0.9, 0.022], [R * 0.93, 0.04], [R, 0.044], [R * 1.08, 0.034], [R * 1.1, 0.012], [R * 1.09, 0]].reverse(), m: 'enamel', c: str(c, '#8f3a2c') },
        { is: 'rod', size: [R * 0.95, 0.022], sides: 40, m: 'plain', c: str(face, '#f1ecdc') },
      ] },
      ...many(12, (i) => ({ is: 'group', at: [0, 0, 0.0225] as Vec, turn: [0, 0, -30 * i] as Vec, has: [{ is: 'box', at: [0, R * (i % 3 ? 0.76 : 0.68), 0], size: [i % 3 ? 0.006 : 0.011, R * (i % 3 ? 0.1 : 0.18), 0.0015], round: 0, ...ink }] })),
      hand((at % 12) * 30, R * 0.5, 0.012, 0.0265), hand((at % 1) * 360, R * 0.76, 0.0085, 0.0305),
      { is: 'group', at: [0, 0, 0.034], idle: [{ k: 'spin', axis: 'z', sec: -60 }], has: [{ is: 'box', at: [0, -R * 0.16, 0], size: [0.0032, R * 0.96, 0.002], round: 0, m: 'plain', c: '#c0392b' }] },
      { is: 'rod', at: [0, 0, 0.0265], turn: [90, 0, 0], size: [0.0085, 0.012], sides: 14, m: 'steel', c: '#c9cbc8' },
    ];
  },

  /** A curtain that hangs in folds, its foot at zero. */
  drape: ({ size = [0.3, 1.2], c = '#c4553d', m = 'cloth', folds = 5, deep = 0.02 }) => {
    const [[w, h], waves, d] = [size as [number, number], folds as number, deep as number];
    const n = waves * 8;
    const line = Array.from({ length: n + 1 }, (_, i) => i / n).map((k) => [(k - 0.5) * w, d * Math.sin(k * waves * 2 * Math.PI) * (0.72 + 0.28 * Math.sin(k * 9 + 1))]);
    return [{ is: 'cut', at: [0, h / 2, 0], turn: [-90, 0, 0], r: h, points: [...line, ...[...line].reverse().map(([x, z]) => [x!, z! - 0.004])], m: str(m, 'cloth'), c: str(c, '#c4553d') }];
  },

  /** A table with a cloth or without one; a stool. */
  table: ({ size = [0.8, 0.75, 0.6], c = '#8a5c38', cloth }) => {
    const [w, h, d] = size as Vec;
    const wood = { m: 'wood', c: str(c, '#8a5c38') };
    return [
      { is: 'box', at: [0, h - 0.03, 0], size: [w, 0.03, d], round: 0.008, ...wood },
      { is: 'box', at: [0, h - 0.11, 0], size: [w - 0.1, 0.08, d - 0.1], round: 0.003, ...wood },
      ...[-1, 1].flatMap((x) => [-1, 1].map((z) => ({ is: 'rod', at: [x * (w / 2 - 0.05), 0, z * (d / 2 - 0.05)] as Vec, size: [0.017, h - 0.03, 0.027], sides: 14, ...wood }))),
      ...(cloth ? [{ is: 'box', at: [0, h - 0.001, 0] as Vec, size: [w + 0.012, 0.004, d + 0.012], round: 0.001, m: 'cloth', c: str(cloth, '#d9d3c2') }, ...[-1, 1].map((z) => ({ is: 'box', at: [0, h - 0.15, z * (d / 2 + 0.007)] as Vec, size: [w + 0.012, 0.15, 0.004], round: 0.001, m: 'cloth', c: str(cloth, '#d9d3c2') })), ...[-1, 1].map((x) => ({ is: 'box', at: [x * (w / 2 + 0.007), h - 0.15, 0] as Vec, size: [0.004, 0.15, d + 0.012], round: 0.001, m: 'cloth', c: str(cloth, '#d9d3c2') }))] : []),
    ] as Body[];
  },
  stool: ({ c = '#8a5c38', seat = '#b8432f' }) => [
    { is: 'rod', at: [0, 0.43, 0], size: [0.165, 0.03], sides: 28, m: 'vinyl', c: str(seat, '#b8432f') },
    { is: 'rod', at: [0, 0.405, 0], size: [0.15, 0.026], sides: 28, m: 'wood', c: str(c, '#8a5c38') },
    ...[45, 135, 225, 315].map((a) => ({ is: 'line', r: 0.0145, sides: 8, points: [[Math.cos((a * Math.PI) / 180) * 0.1, 0.41, Math.sin((a * Math.PI) / 180) * 0.1], [Math.cos((a * Math.PI) / 180) * 0.165, 0, Math.sin((a * Math.PI) / 180) * 0.165]], m: 'wood', c: str(c, '#8a5c38') })),
  ],
  /** A wedge of cheese, its high end at the right, with holes. */
  cheese: ({ c = '#e3b440' }) => [
    { is: 'cut', r: 0.09, round: 0.003, points: [[-0.08, 0], [0.08, 0], [0.08, 0.085]], m: 'plain', c: str(c, '#e3b440') },
    ...[[0.05, 0.05, 0.011], [0.022, 0.022, 0.008], [0.062, 0.02, 0.006], [-0.012, 0.018, 0.006], [0.03, 0.052, 0.005]].map(([x, y, r]) => ({ is: 'rod', at: [x!, y!, 0.0452] as Vec, turn: [90, 0, 0] as Vec, size: [r!, 0.0012], sides: 18, m: 'plain', c: shade(str(c, '#e3b440'), 0.72) })),
  ],
  /** A plate; what lies on it is a thing of its own. */
  plate: ({ r = 0.092, c = '#eef0ea' }) => [
    { is: 'round', sides: 36, points: [[0.0001, 0.003], [(r as number) * 0.55, 0.002], [(r as number) * 0.95, 0.014], [r as number, 0.018], [(r as number) * 0.99, 0.021], [(r as number) * 0.6, 0.0085], [0.0001, 0.007]], m: 'glazed', c: str(c, '#eef0ea') },
  ],
  cutlet: ({ c = '#a3602a' }) => [
    { is: 'ball', at: [0, 0, 0], turn: [0, 24, 0], size: [0.056, 0.032, 0.039], m: 'rug', c: str(c, '#a3602a') },
    { is: 'blade', at: [-0.05, 0.008, 0.026], turn: [0, 30, 0], points: [[0, 0, 0], [0.02, 0.012, 0], [0.045, 0.014, 0], [0.07, 0.004, 0]], r: 0.017, m: 'plastic', c: '#5f8f3a' },
  ],

  // ——— A corridor, and machines with a mind of their own ———

  /** Two lights that look from under a frown; `by` puts them out. They are the face of a machine. */
  glare: ({ size = [0.07, 0.012], c = '#ff8a3c', by, glow = 5, deg = 18 }) => {
    const [apart, h] = size as [number, number];
    return [-1, 1].map((side) => ({ is: 'box', at: [side * apart * 0.62, 0, 0] as Vec, turn: [0, side * 6, side * (deg as number)] as Vec, size: [apart * 0.62, h, 0.004], round: 0.0015, m: 'light', c: str(c, '#ff8a3c'), glow: glow as number, by: by as Body['by'], bare: true }));
  },

  /** A round cleaner that rides by itself, 34 cm across. `dead` puts out its lights. */
  cleaner: ({ c = '#e9e9e4', dark = '#22252b', dead }) => {
    const on = dead ? { by: { [String(dead)]: [1, 0.004] } as Body['by'] } : {};
    return [
      { is: 'round', smooth: true, sides: 48, points: [[0.0001, 0.012], [0.146, 0.012], [0.166, 0.022], [0.17, 0.05], [0.166, 0.072], [0.15, 0.083], [0.09, 0.087], [0.0001, 0.088]], m: 'plastic', c: str(c, '#e9e9e4') },
      { is: 'round', sides: 48, points: [[0.1705, 0.02], [0.1745, 0.03], [0.1745, 0.058], [0.1705, 0.066]], m: 'plastic', c: str(dark, '#22252b') },
      { is: 'rod', at: [0, 0.086, -0.055], size: [0.046, 0.022], sides: 30, m: 'plastic', c: str(dark, '#22252b') },
      { is: 'rod', at: [0, 0.107, -0.055], size: [0.047, 0.004], sides: 30, m: 'plastic', c: str(c, '#e9e9e4') },
      { is: 'round', at: [0, 0.0875, 0.045], sides: 30, points: [[0.017, 0], [0.0195, 0.0024], [0.022, 0]], m: 'light', c: '#7fe6cf', glow: 2.4, ...on, bare: true },
      ...[-1, 1].map((side) => ({ is: 'rod', at: [side * 0.115, 0.02, -0.01] as Vec, turn: [0, 0, 90] as Vec, size: [0.024, 0.024], sides: 18, m: 'rubber', c: '#17181a' })),
      { is: 'glare', at: [0, 0.041, 0.1735], ...on },
      // The little broom at its corner.
      ...many(5, (i) => ({ is: 'line', r: 0.0008, sides: 4, points: [[0.1, 0.014, 0.1], [0.1 + 0.062 * Math.sin(i * 1.256), 0.004, 0.1 + 0.062 * Math.cos(i * 1.256)]], m: 'plain', c: '#d8b23c' })),
    ] as Body[];
  },
  /** A flag on a pencil, its foot at zero. */
  penflag: ({ c = '#c62a20', tall = 0.36 }) => {
    const h = tall as number;
    return [
      { is: 'rod', size: [0.0052, h * 0.92], sides: 6, m: 'wood', c: '#e2ae2c' },
      { is: 'rod', at: [0, h * 0.92, 0], size: [0.0052, h * 0.05, 0.0012], sides: 6, m: 'wood', c: '#e6cba0' },
      { is: 'group', at: [0.004, h * 0.52, 0], idle: [{ k: 'swing', axis: 'y', deg: 9, sec: 1.7 }, { k: 'swing', axis: 'z', deg: 2.4, sec: 1.1 }], has: [{ is: 'drape', at: [0.105, 0, 0], size: [0.21, 0.135], c: str(c, '#c62a20'), folds: 2, deep: 0.013 }] },
    ];
  },

  /** A toaster with two slices in it. */
  toaster: ({ c = '#d2d5d6', m = 'steel' }) => [
    { is: 'box', at: [0, 0.014, 0], size: [0.27, 0.172, 0.155], round: 0.034, m: str(m, 'steel'), c: str(c, '#d2d5d6') },
    { is: 'box', at: [0, 0, 0], size: [0.25, 0.03, 0.135], round: 0.008, m: 'plastic', c: '#1b1c1f' },
    ...[-1, 1].flatMap((side) => [
      { is: 'box', at: [0, 0.1853, side * 0.031] as Vec, size: [0.185, 0.0025, 0.024], round: 0.0008, m: 'plastic', c: '#0b0c0e' },
      { is: 'group', at: [0, 0.15, side * 0.031] as Vec, idle: [{ k: 'sway' as const, axis: 'y' as const, m: 0.004, sec: 0.7 + 0.1 * side }], has: [
        { is: 'cut', at: [0, 0, 0], r: 0.014, round: 0.002, points: [[-0.062, 0], [-0.062, 0.055], [-0.078, 0.075, 0], [-0.052, 0.098], [0.052, 0.098], [0.078, 0.075, 0], [0.062, 0.055], [0.062, 0]], m: 'rug', c: '#a8672c' },
        { is: 'cut', at: [0, 0.002, 0.0085], r: 0.002, points: [[-0.052, 0], [-0.052, 0.055], [-0.062, 0.072, 0], [-0.046, 0.086], [0.046, 0.086], [0.062, 0.072, 0], [0.052, 0.055], [0.052, 0]], m: 'rug', c: '#dca862' },
      ] },
    ]),
    { is: 'box', at: [0.143, 0.045, 0], size: [0.004, 0.1, 0.012], round: 0, m: 'plastic', c: '#0b0c0e' },
    { is: 'box', at: [0.152, 0.115, 0], size: [0.024, 0.015, 0.034], round: 0.005, m: 'plastic', c: '#1b1c1f' },
    { is: 'rod', at: [0.139, 0.03, 0.04], turn: [0, 0, -90], size: [0.012, 0.014], sides: 16, m: 'plastic', c: '#1b1c1f' },
  ] as Body[],

  /** A lamp on a long leg whose head can look; `by` lights it. */
  floorlamp: ({ c = '#d9a441', tall = 1.36, by, deg = 34 }) => {
    const h = tall as number;
    const paint = { m: 'enamel', c: str(c, '#d9a441') };
    return [
      { is: 'round', smooth: true, points: [[0.0001, 0], [0.13, 0], [0.134, 0.01], [0.12, 0.022], [0.02, 0.034]], ...paint },
      { is: 'line', r: 0.009, sides: 10, smooth: true, points: [[0, 0.02, 0], [0, h * 0.6, 0], [0, h * 0.88, -0.03], [0, h, 0.03], [0, h * 0.985, 0.1]], m: 'steel', c: '#c9b27a' },
      { is: 'group', at: [0, h * 0.975, 0.12], turn: [-(deg as number), 0, 0], has: [
        { is: 'round', points: [[0.03, 0.075], [0.045, 0.06], [0.115, -0.075], [0.119, -0.082]].reverse(), ...paint },
        { is: 'round', bare: true, points: [[0.113, -0.078], [0.042, 0.054], [0.0001, 0.06]], m: 'light', c: '#ffd9a0', glow: 1.7, by: by as Body['by'] },
        { is: 'ball', bare: true, at: [0, -0.052, 0], size: [0.031], m: 'light', c: '#ffe0b0', glow: 16, by: by as Body['by'] },
        { is: 'rod', at: [0, 0.055, 0], size: [0.026, 0.05, 0.02], sides: 20, ...paint },
      ] },
    ];
  },

  /** Steam or smoke: puffs that go up one after another. `size`: how wide a puff is and how high it gets. */
  steam: ({ size = [0.16, 0.3], c = '#e8ecef', glow = 0.5, n = 5, sec = 2.6, by }) => {
    const [w, high] = size as [number, number];
    return many(n as number, (i) => ({
      is: 'sheet', at: [0, 0, 0.004 * i] as Vec, size: [w, w], m: 'light', soft: 'puff', bare: true, c: str(c, '#e8ecef'), glow: glow as number, by: by as Body['by'],
      idle: [{ k: 'rise' as const, m: high, deg: 26 * (i % 2 ? 1 : -1), sec: sec as number, at: (i * (sec as number)) / (n as number) }], fade: { sec: sec as number, at: (i * (sec as number)) / (n as number) },
    })) as Body[];
  },

  /** A coat that hangs on a hook at zero: folds from the shoulders down, two sleeves, a collar and buttons. */
  coat: ({ c = '#5b6b4c', long = 0.98, wide = 0.42 }) => {
    const [cloth, l, w] = [str(c, '#5b6b4c'), long as number, wide as number];
    const limb = (at: Vec, to: Vec, r: number, end: number) => ({ at, to, r, end });
    const folds = 7;
    return [
      { is: 'flesh', m: 'cloth', c: cloth, melt: 0.024, fine: 104, lumps: [
        limb([0, -0.035, 0.035], [0, -0.13, 0.045], 0.026, 0.058),
        ...[-1, 1].map((side) => limb([side * 0.03, -0.115, 0.045], [side * w * 0.38, -0.21, 0.045], 0.056, 0.05)),
        ...Array.from({ length: folds }, (_, i) => {
          const k = (i / (folds - 1)) * 2 - 1;
          const deep = i % 2 ? 0.072 : 0.034;
          return limb([k * w * 0.32, -0.2, 0.04 + deep * 0.2], [k * w * (0.44 + 0.03 * chance(i * 3.7)), -l + 0.02 * chance(i * 5.1), deep], 0.052, 0.036);
        }),
        ...[-1, 1].flatMap((side) => [limb([side * w * 0.39, -0.21, 0.05], [side * w * 0.52, -0.42, 0.07], 0.052, 0.046), limb([side * w * 0.52, -0.42, 0.07], [side * w * 0.5, -0.7, 0.1], 0.046, 0.04)]),
      ] },
      { is: 'flesh', m: 'cloth', c: shade(cloth, 0.84), melt: 0.012, fine: 34, lumps: [-1, 1].flatMap((side) => [limb([side * 0.012, -0.235, 0.112], [side * 0.052, -0.13, 0.1], 0.013, 0.021), limb([side * 0.052, -0.13, 0.1], [side * 0.05, -0.085, 0.045], 0.021, 0.02)]) },
      ...[0.3, 0.44, 0.58, 0.72].map((k) => ({ is: 'rod', at: [-0.014, -l * k - 0.03, 0.108 - 0.012 * k] as Vec, turn: [90, 0, 0] as Vec, size: [0.0105, 0.012], sides: 14, m: 'plastic', c: '#1c1a18' })),
    ] as Body[];
  },

  /** A board with hooks on a wall and what hangs on them: `has` is a list of [colour, how long, how wide]; no length is a hat. */
  hooks: ({ size = [0.8, 0.1], c = '#7c4f30', coats = [['#5b6b4c', 0.98, 0.42], ['#9a4a34', 0.8, 0.4], ['#2f3d56', 1.06, 0.44]] }) => {
    const [w] = size as number[];
    const list = coats as [string, number, number][];
    return [
      { is: 'box', at: [0, 0, 0.011], size: [w!, 0.1, 0.022], round: 0.006, m: 'wood', c: str(c, '#7c4f30') },
      { is: 'box', at: [0, 0.3, 0.12], size: [w!, 0.022, 0.24], round: 0.005, m: 'wood', c: str(c, '#7c4f30') },
      ...[-1, 1].map((side) => ({ is: 'line', r: 0.007, sides: 8, points: [[side * (w! / 2 - 0.06), 0.1, 0.02], [side * (w! / 2 - 0.06), 0.3, 0.2]], m: 'steel', c: '#b59a5c' })),
      ...list.flatMap(([colour, long, wide], i) => {
        const x = ((i + 0.5) / list.length - 0.5) * (w! - 0.04);
        const hook: Body = { is: 'line', r: 0.0055, sides: 8, smooth: true, points: [[x, 0.06, 0.022], [x, 0.035, 0.06], [x, 0.05, 0.082], [x, 0.075, 0.084]], m: 'steel', c: '#b59a5c' };
        return [hook, { is: 'coat', at: [x, 0.055, 0.03] as Vec, turn: 6 * (i % 2 ? 1 : -1), c: colour, long, wide }];
      }),
    ] as Body[];
  },

  /** A pair of shoes side by side, their toes to the eye. */
  shoes: ({ c = '#4b3023', sole = '#1b1a19' }) => [-1, 1].flatMap((side) => [
    { is: 'cut', at: [side * 0.055, 0.006, 0] as Vec, turn: [0, -90, 0] as Vec, r: 0.086, round: 0.024, smooth: true, points: [[-0.12, 0.004], [-0.128, 0.05], [-0.115, 0.088], [-0.06, 0.09], [-0.03, 0.07], [0.04, 0.052], [0.11, 0.036], [0.128, 0.012], [0.11, 0.002], [0, 0.004]], m: 'vinyl', c: str(c, '#4b3023') },
    { is: 'cut', at: [side * 0.055, 0, 0] as Vec, turn: [-90, 0, 0] as Vec, r: 0.012, smooth: true, points: [[-0.036, 0.12], [-0.03, 0.04], [-0.044, -0.06], [-0.03, -0.13], [0.02, -0.136], [0.043, -0.08], [0.034, 0.04], [0.036, 0.12], [0, 0.136]].map(([x, z]) => [x!, z!]), m: 'rubber', c: str(sole, '#1b1a19') },
  ] as Body[]),

  /** A picture in a frame on a wall; its foot at zero. `c2` are the two colours of what is painted. */
  frame: ({ size = [0.3, 0.4], c = '#5c3c28', back = '#cfd8d2', c2 = ['#6d8a6a', '#d9a441'] }) => {
    const [[w, h], [low, sun]] = [size as [number, number], c2 as [string, string]];
    const wood = { m: 'wood', c: str(c, '#5c3c28') };
    return [
      { is: 'box', at: [0, 0, 0.011], size: [w, 0.024, 0.022], round: 0.004, ...wood }, { is: 'box', at: [0, h - 0.024, 0.011], size: [w, 0.024, 0.022], round: 0.004, ...wood },
      ...[-1, 1].map((side) => ({ is: 'box', at: [side * (w / 2 - 0.012), 0.02, 0.011] as Vec, size: [0.024, h - 0.04, 0.022], round: 0.004, ...wood })),
      { is: 'sheet', at: [0, 0.02, 0.006], size: [w - 0.04, h - 0.04], m: 'paper', c: str(back, '#cfd8d2') },
      { is: 'cut', at: [0, 0.022, 0.0068], r: 0.001, points: [[-w / 2 + 0.022, 0], [w / 2 - 0.022, 0], [w / 2 - 0.022, h * 0.3], [w * 0.2, h * 0.42, 0], [-w * 0.05, h * 0.26], [-w * 0.25, h * 0.2, 0], [-w / 2 + 0.022, h * 0.36]], m: 'paper', c: low! },
      { is: 'rod', at: [w * 0.18, h * 0.68, 0.0062], turn: [90, 0, 0], size: [h * 0.085, 0.0014], sides: 24, m: 'paper', c: sun! },
    ];
  },

  /** A socket in a wall with a plug in it or without one. */
  socket: ({ c = '#eeeae0', plug = false }) => [
    { is: 'box', at: [0, -0.04, 0.005], size: [0.08, 0.08, 0.012], round: 0.004, m: 'plastic', c: str(c, '#eeeae0') },
    { is: 'rod', at: [0, 0, 0.0108], turn: [90, 0, 0], size: [0.024, 0.001], sides: 24, m: 'plastic', c: '#c9c4b6' },
    ...[-1, 1].map((side) => ({ is: 'rod', at: [side * 0.0095, 0, 0.0116] as Vec, turn: [90, 0, 0] as Vec, size: [0.0028, 0.001], sides: 10, m: 'plastic', c: '#1b1a19' })),
    ...(plug ? [{ is: 'plug', at: [0, 0, 0.012] as Vec }] : []),
  ],
  plug: ({ c = '#1f2023' }) => [
    { is: 'rod', turn: [90, 0, 0], size: [0.019, 0.034, 0.013], sides: 20, m: 'plastic', c: str(c, '#1f2023') },
  ],

  // ——— Animals ———

  /** An old postman of tin on one wheel, 1.42 m tall, a bag over its shoulder, its left hand held out; `red` is the number that makes its eyes red. */
  postbot: ({ c = '#d39a3c', head = '#e6dcc4', cap = '#b8322a', bag = '#6d3f26', red = '', letter = '' }) => {
    const [body, face, dark, metal] = [str(c, '#d39a3c'), str(head, '#e6dcc4'), '#23272b', '#b9beb8'];
    const eye = (side: number, colour: string, glow: number): Body[] => [
      { is: 'rod', at: [side * 0.072, 1.178, 0.151], turn: [90, 0, 0], size: [0.037, 0.006], sides: 28, m: 'light', c: colour, glow, bare: true },
      { is: 'rod', at: [side * 0.072, 1.178, 0.1575], turn: [90, 0, 0], size: [0.012, 0.002], sides: 18, m: 'plastic', c: '#12161a', bare: true },
    ];
    const eyes = (colour: string, glow: number) => [...eye(-1, colour, glow), ...eye(1, colour, glow)];
    const limb = (...at: number[][]): Body[] => [{ is: 'line', r: 0.021, sides: 10, points: at, m: 'steel', c: metal }, ...at.slice(0, -1).map((one): Body => ({ is: 'ball', at: [one[0]!, one[1]! - 0.036, one[2]!], size: [0.036], m: 'enamel', c: shade(body, 0.8) }))];
    return [
      // The wheel in its fork.
      { is: 'rod', at: [0.05, 0.2, 0], turn: [0, 0, 90], size: [0.2, 0.1], sides: 40, m: 'rubber', c: '#1d1f21' },
      { is: 'rod', at: [0.056, 0.2, 0], turn: [0, 0, 90], size: [0.128, 0.112], sides: 32, m: 'steel', c: metal },
      { is: 'rod', at: [0.092, 0.2, 0], turn: [0, 0, 90], size: [0.026, 0.184], m: 'steel', c: '#8d938f' },
      ...[-1, 1].map((side): Body => ({ is: 'box', at: [side * 0.083, 0.17, 0], size: [0.022, 0.34, 0.07], round: 0.008, m: 'steel', c: metal })),
      { is: 'box', at: [0, 0.42, -0.02], size: [0.24, 0.06, 0.26], round: 0.02, m: 'enamel', c: shade(body, 0.62) },
      // The body: a letter box with a slot, a window with a needle, a row of rivets.
      { is: 'box', at: [0, 0.47, 0], size: [0.42, 0.5, 0.32], round: 0.07, m: 'enamel', c: body },
      { is: 'box', at: [0, 0.8, 0.158], size: [0.25, 0.052, 0.012], round: 0.012, m: 'steel', c: metal },
      { is: 'box', at: [0, 0.816, 0.162], size: [0.2, 0.018, 0.012], round: 0.004, m: 'plastic', c: dark },
      { is: 'box', at: [-0.09, 0.6, 0.156], size: [0.13, 0.1, 0.012], round: 0.012, m: 'plastic', c: dark },
      { is: 'rod', at: [-0.09, 0.62, 0.167], turn: [90, 0, 0], size: [0.034, 0.003], m: 'enamel', c: '#efe7cf' },
      { is: 'box', at: [-0.082, 0.622, 0.171], turn: [0, 0, -38], size: [0.004, 0.028, 0.002], round: 0, m: 'plastic', c: '#c2321f' },
      ...[0, 1, 2].map((i): Body => ({ is: 'box', at: [0.09, 0.605 + i * 0.034, 0.157], size: [0.12, 0.014, 0.01], round: 0.004, m: 'plastic', c: dark })),
      ...[-1, 1].flatMap((side) => [0.53, 0.72, 0.9].map((y): Body => ({ is: 'ball', at: [side * 0.18, y - 0.006, 0.148], size: [0.0085], m: 'steel', c: metal }))),
      // The neck, the head with its dark plate, a mouth of a grille, ears, a wire with a lamp.
      { is: 'rod', at: [0, 0.965, 0], size: [0.052, 0.085], m: 'rubber', c: '#2a2d30' },
      ...[0, 1, 2].map((i): Body => ({ is: 'rod', at: [0, 0.975 + i * 0.024, 0], size: [0.062, 0.012], m: 'rubber', c: '#2a2d30' })),
      { is: 'box', at: [0, 1.04, 0], size: [0.32, 0.25, 0.27], round: 0.062, m: 'enamel', c: face },
      { is: 'box', at: [0, 1.122, 0.128], size: [0.26, 0.112, 0.018], round: 0.05, m: 'plastic', c: '#14181c' },
      ...[0, 1, 2, 3, 4].map((i): Body => ({ is: 'box', at: [-0.048 + i * 0.024, 1.064, 0.131], size: [0.011, 0.034, 0.01], round: 0.003, m: 'plastic', c: dark })),
      ...[-1, 1].map((side): Body => ({ is: 'rod', at: [side * 0.158, 1.17, 0], turn: [0, 0, side * -90], size: [0.044, 0.03], m: 'steel', c: metal })),
      { is: 'line', r: 0.005, points: [[-0.19, 1.17, 0], [-0.215, 1.38, -0.02]], m: 'steel', c: metal },
      { is: 'ball', at: [-0.215, 1.375, -0.02], size: [0.014], m: 'light', c: '#ff6a3c', glow: 3 },
      ...(red ? [{ is: 'group', show: `!${red}`, has: eyes('#cfeeff', 3.4) }, { is: 'group', show: String(red), has: eyes('#ff2a18', 7) }] : eyes('#cfeeff', 3.4)),
      // A postman's cap: a band, a flat top wider than it, a peak and a badge.
      { is: 'group', at: [0.012, 1.276, -0.004], turn: [-4, 6, -4], has: [
        { is: 'rod', at: [0, 0, 0], size: [0.118, 0.052], sides: 36, m: 'cloth', c: shade(str(cap, '#b8322a'), 0.72) },
        { is: 'round', smooth: true, points: [[0.0001, 0.098], [0.08, 0.1], [0.14, 0.092], [0.153, 0.078], [0.14, 0.062], [0.116, 0.044]], m: 'cloth', c: str(cap, '#b8322a') },
        { is: 'cut', at: [0, 0.006, 0.076], turn: [-72, 0, 0], r: 0.007, round: 0.003, points: [[-0.098, 0], [-0.1, -0.088, 1], [0, -0.1], [0.1, -0.088, 1], [0.098, 0], [0, -0.034, 1]], m: 'plastic', c: '#1b1c1f' },
        { is: 'rod', at: [0, 0.046, 0.127], turn: [78, 0, 0], size: [0.021, 0.006], m: 'steel', c: '#d9b04c' },
      ] },
      // The bag and its strap.
      { is: 'box', at: [-0.275, 0.44, 0.03], turn: [0, 0, 2], size: [0.12, 0.25, 0.3], round: 0.03, m: 'vinyl', c: bag as string },
      { is: 'box', at: [-0.3, 0.55, 0.03], turn: [0, 0, 5], size: [0.085, 0.15, 0.31], round: 0.022, m: 'vinyl', c: shade(bag as string, 0.78) },
      { is: 'line', r: 0.012, sides: 6, smooth: true, points: [[-0.27, 0.66, 0.15], [-0.12, 0.8, 0.176], [0.1, 0.95, 0.166], [0.17, 0.985, 0.02], [0.08, 0.95, -0.17], [-0.12, 0.8, -0.176], [-0.27, 0.66, -0.1]], m: 'vinyl', c: shade(bag as string, 0.7) },
      { is: 'box', at: [-0.31, 0.7, 0.0], turn: [4, 12, 6], size: [0.012, 0.09, 0.17], round: 0.002, m: 'paper', c: '#f0e8d6' },
      // The arms: one on the bag, one that gives.
      ...limb([-0.225, 0.87, 0], [-0.33, 0.74, 0.03], [-0.3, 0.66, 0.16]),
      ...limb([0.225, 0.87, 0], [0.31, 0.72, 0.1], [0.2, 0.79, 0.38]),
      { is: 'box', at: [0.196, 0.772, 0.4], turn: [0, -24, 0], size: [0.05, 0.045, 0.04], round: 0.012, m: 'enamel', c: shade(body, 0.8) },
      ...[-1, 1].map((side): Body => ({ is: 'box', at: [0.186 + side * 0.004, 0.788 + side * 0.011, 0.436], turn: [side * 6, -24, 0], size: [0.03, 0.007, 0.06], round: 0.003, m: 'steel', c: metal })),
      ...(letter ? [{ is: 'group', show: String(letter), at: [0.168, 0.79, 0.468] as Vec, turn: [-16, -24, 3] as Vec, has: KIT.envelope!({ is: 'envelope' }) }] : []),
    ];
  },
  /** A pale moon by day or night, seen from the front: its light is its own, so that it is brighter than the sky behind it. */
  moon: ({ r = 1, c = '#fbe8d2', glow = 0.95 }) => {
    const w = r as number;
    return [
      { is: 'ball', at: [0, -w, 0], size: [w], m: 'light', c: str(c, '#fbe8d2'), glow: glow as number, bare: true },
      ...[[-0.36, 0.3, 0.2], [0.2, -0.24, 0.27], [0.42, 0.34, 0.12], [-0.2, -0.5, 0.13], [-0.62, -0.12, 0.1]].map(([x, y, k]): Body => ({ is: 'rod', at: [x! * w, y! * w, w * 0.99 * Math.sqrt(1 - x! * x! - y! * y!)], turn: [90 - y! * 60, x! * 60, 0], size: [k! * w, 0.01 * w], sides: 28, m: 'light', c: shade(str(c, '#fbe8d2'), 0.86), glow: glow as number, bare: true })),
    ];
  },
  /** A round window for a square hole `r` to each side of its middle: four corners, a ring with bolts, thick glass. */
  porthole: ({ r = 0.6, c = '#b9b6ac', wall = '#d9d6cc', deep = 0.12, m = 'panel' }) => {
    const [w, steel] = [r as number, { m: 'steel', c: str(c, '#b9b6ac') }];
    return [
      ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, y]): Body => ({ is: 'cut', at: [0, 0, -0.03], r: 0.05, points: [[x! * w, y! * w], [0, y! * w], [x! * w * 0.42, y! * w, 1], [x! * w * 0.71, y! * w * 0.71], [x! * w, y! * w * 0.42, 1], [x! * w, 0]], m: m as string, c: str(wall, '#d9d6cc') })),
      ...[0.012, -(deep as number)].map((z, i): Body => ({ is: 'line', r: i ? 0.03 : 0.042, sides: 12, smooth: true, closed: true, points: points(16, (k) => [[w * Math.sin((k / 8) * Math.PI), w * Math.cos((k / 8) * Math.PI), z]]), ...steel })),
      ...many(12, (k) => ({ is: 'rod', at: [w * Math.sin((k / 6 + 0.08) * Math.PI), w * Math.cos((k / 6 + 0.08) * Math.PI), 0.046] as Vec, turn: [90, 0, 0], size: [0.012, 0.012], sides: 6, m: 'steel', c: shade(str(c, '#b9b6ac'), 0.8) })),
    ];
  },
  /** A field radio of a station, 52 cm wide: a green line on its screen, three knobs, a grille, a microphone on a curled wire. `by`: it has come alive. */
  radioset: ({ c = '#6f7f63', by = 'radio' }) => {
    const [body, dark] = [str(c, '#6f7f63'), '#14181a'];
    const wave = (k: number) => Array.from({ length: 23 }, (_, i) => [-0.19 + i * 0.0095, 0.222 + k * (0.045 * Math.sin(i * 2.3) * Math.sin((i / 22) * Math.PI) * (0.45 + chance(i + k * 7))), 0.1435]);
    const lit = { m: 'light', c: '#7dffa0', bare: true };
    return [
      { is: 'box', at: [0, 0.02, 0], size: [0.52, 0.3, 0.26], round: 0.022, m: 'enamel', c: body },
      ...[-1, 1].map((x): Body => ({ is: 'box', at: [x * 0.2, 0, 0], size: [0.06, 0.02, 0.2], round: 0.006, m: 'rubber', c: dark })),
      { is: 'box', at: [0, 0.035, 0.127], size: [0.485, 0.27, 0.012], round: 0.01, m: 'enamel', c: shade(body, 0.8) },
      { is: 'box', at: [-0.085, 0.152, 0.133], size: [0.25, 0.14, 0.014], round: 0.014, m: 'steel', c: '#b9b6ac' },
      { is: 'box', at: [-0.085, 0.16, 0.1365], size: [0.232, 0.124, 0.01], round: 0.01, m: 'light', c: '#0d2a18', glow: 0.5, bare: true },
      { is: 'group', show: `!${by}`, has: [{ is: 'line', r: 0.0017, sides: 5, points: [[-0.19, 0.222, 0.1435], [0.019, 0.222, 0.1435]], ...lit, glow: 1.3 }] },
      ...[1, -0.8].map((k, i): Body => ({ is: 'group', show: String(by), idle: [{ k: 'sway', axis: 'x', m: 0.004, sec: 0.17 + i * 0.06 }, { k: 'sway', axis: 'y', m: 0.005, sec: 0.11 + i * 0.05 }], has: [{ is: 'line', r: i ? 0.0011 : 0.0021, sides: 5, points: wave(k), ...lit, glow: i ? 0.9 : 2.6 }] })),
      ...[0.1, 0.165, 0.225].flatMap((x, i): Body[] => [
        { is: 'rod', at: [x, 0.25, 0.133], turn: [90, 0, 0], size: [0.025, 0.022], sides: 18, m: 'plastic', c: '#e6dfca' },
        { is: 'box', at: [x, 0.248, 0.156], turn: [0, 0, 40 - i * 55], size: [0.004, 0.021, 0.002], round: 0, m: 'plastic', c: dark },
      ]),
      ...many(6, (i) => ({ is: 'box', at: [0.162, 0.082 + i * 0.021, 0.134] as Vec, size: [0.15, 0.009, 0.004], round: 0.002, m: 'plastic', c: dark })),
      ...['#ff8a3c', '#7dffa0', '#e6dfca'].map((colour, i): Body => ({ is: 'rod', at: [-0.19 + i * 0.05, 0.09, 0.133], turn: [90, 0, 0], size: [0.0105, 0.009], m: i < 2 ? 'light' : 'plastic', c: colour, glow: i ? 0.6 : 1.6 })),
      { is: 'line', r: 0.004, points: [[-0.23, 0.31, -0.06], [-0.3, 0.72, -0.08]], m: 'steel', c: '#b9b6ac' },
      { is: 'ball', at: [-0.3, 0.712, -0.08], size: [0.009], m: 'plastic', c: '#b8322a' },
      // The microphone lies before it.
      { is: 'line', r: 0.0045, sides: 6, smooth: true, points: points(26, (i) => [[0.21 + 0.004 * i + 0.012 * Math.sin(i * 1.9), 0.075 - 0.0029 * i + 0.01 * Math.cos(i * 1.9), 0.15 + 0.0034 * i]]), m: 'plastic', c: dark },
      { is: 'box', at: [0.33, 0, 0.255], turn: [0, 24, 0], size: [0.07, 0.034, 0.1], round: 0.014, m: 'plastic', c: '#23282b' },
    ];
  },
  /** A chair on one leg; its seat turns with whoever sits on it, so it stands in a group of its own. */
  swivel: ({ c = '#3f5561', leg = false }) => (leg
    ? [{ is: 'rod', at: [0, 0.05, 0], size: [0.03, 0.34], m: 'steel', c: '#8d938f' }, ...many(5, (i) => ({ is: 'group', turn: i * 72, has: [{ is: 'box', at: [0, 0.05, 0.14], size: [0.045, 0.035, 0.28], round: 0.012, m: 'steel', c: '#8d938f' }, { is: 'ball', at: [0, 0, 0.27], size: [0.03, 0.055], m: 'rubber', c: '#1d1f21' }] }))]
    : [{ is: 'box', at: [0, 0.385, 0], size: [0.46, 0.07, 0.44], round: 0.03, m: 'vinyl', c: str(c, '#3f5561') }, { is: 'box', at: [0, 0.4, -0.225], size: [0.06, 0.26, 0.02], round: 0.008, m: 'steel', c: '#8d938f' }, { is: 'box', at: [0, 0.6, -0.235], turn: [-6, 0, 0], size: [0.4, 0.2, 0.05], round: 0.022, m: 'vinyl', c: str(c, '#3f5561') }]),
  /** A letter in its envelope, 24 cm wide, standing on its lower edge: a stamp, a postmark, an address in ink. */
  envelope: ({ size = [0.24, 0.16], c = '#f3ead6', ink = '#2b3a66', stamp = '#c2442f' }) => {
    const [w, h] = size as [number, number];
    const line = (x: number, y: number, long: number): Body => ({ is: 'box', at: [x + long / 2, y, 0.0026], size: [long, 0.004, 0.0008], round: 0, m: 'paper', c: str(ink, '#2b3a66'), bare: true });
    return [
      { is: 'box', at: [0, 0, 0], size: [w, h, 0.004], round: 0.001, m: 'paper', c: str(c, '#f3ead6') },
      ...[-1, 1].map((side): Body => ({ is: 'line', r: 0.0009, sides: 4, points: [[(side * w) / 2, h, -0.0024], [0, h * 0.42, -0.0024]], m: 'paper', c: shade(str(c, '#f3ead6'), 0.7) })),
      { is: 'box', at: [w * 0.36, h * 0.6, 0.0026], size: [w * 0.18, h * 0.31, 0.001], round: 0, m: 'paper', c: '#fbf7ec', bare: true },
      { is: 'box', at: [w * 0.36, h * 0.63, 0.0032], size: [w * 0.15, h * 0.25, 0.0008], round: 0, m: 'paper', c: str(stamp, '#c2442f'), bare: true },
      { is: 'rod', at: [w * 0.36, h * 0.755, 0.0036], turn: [90, 0, 0], size: [w * 0.045, 0.0008], sides: 24, m: 'paper', c: '#f6d9a6', bare: true },
      { is: 'line', r: 0.0011, sides: 5, smooth: true, closed: true, points: ring(w * 0.075, [w * 0.21, h * 0.74, 0.0032]), m: 'paper', c: '#3a3f47', bare: true },
      ...[0, 1, 2].map((i): Body => ({ is: 'line', r: 0.0009, sides: 4, smooth: true, points: [0, 1, 2, 3].map((k) => [w * (0.29 + k * 0.05), h * (0.68 + i * 0.05 + 0.012 * (k % 2)), 0.0042]), m: 'paper', c: '#3a3f47', bare: true })),
      line(-w * 0.4, h * 0.42, w * 0.42), line(-w * 0.4, h * 0.29, w * 0.3), line(-w * 0.4, h * 0.16, w * 0.36),
    ];
  },
  /** A cat that sits and looks at us, 34 cm high. Its head turns a little and the end of its tail beats. */
  cat: ({ c = '#c67a38', stripe = '#8f4a1c', white = '#efe3d3', eyes = '#c9a63a', hair = 0.011 }) => {
    const [own, light, long] = [str(c, '#c67a38'), str(white, '#efe3d3'), num(hair, 0.011)];
    const dark = str(stripe, '#8f4a1c');
    const pair = (one: (side: 1 | -1) => object[]) => ([-1, 1] as const).flatMap(one);
    return [
      {
        is: 'flesh', m: 'fur', c: own, hair: long, melt: 0.034, fine: 72, comb: [0, -0.9, -0.3], stripes: { c: dark, step: 0.034, way: [0, 0.75, 0.66], wide: 0.42 }, lumps: [
          { at: [0, 0.088, -0.05], r: [0.084, 0.088, 0.098] },
          { at: [0, 0.1, -0.035], to: [0, 0.2, 0.012], r: 0.079, end: 0.054 },
          { at: [0, 0.158, 0.04], r: [0.044, 0.062, 0.034], c: light, hair: 1.5 },
          { at: [0, 0.195, 0.014], to: [0, 0.25, 0.026], r: 0.05, end: 0.043, hair: 1.3 },
          ...pair((side) => [
            { at: [side * 0.066, 0.058, -0.012], r: [0.033, 0.057, 0.064] },
            { at: [side * 0.062, 0.017, 0.01], to: [side * 0.06, 0.016, 0.062], r: 0.018, end: 0.018, c: light, hair: 0.6 },
            { at: [side * 0.032, 0.15, 0.044], to: [side * 0.026, 0.028, 0.07], r: 0.027, end: 0.0165, hair: 0.6 },
            { at: [side * 0.027, 0.0145, 0.083], r: [0.0185, 0.015, 0.026], c: light, hair: 0.45 },
          ]),
        ],
      },
      // The tail lies round the paws; only its end is never quite still.
      { is: 'flesh', m: 'fur', c: own, hair: long, melt: 0.02, fine: 46, comb: [0.4, -0.4, 0.8], stripes: { c: dark, step: 0.03, way: [0.3, 0, 1], wide: 0.45 }, lumps: [
        { at: [0.03, 0.036, -0.13], to: [0.096, 0.024, -0.085], r: 0.02, end: 0.018 }, { at: [0.096, 0.024, -0.085], to: [0.122, 0.02, -0.01], r: 0.018, end: 0.017 }, { at: [0.122, 0.02, -0.01], to: [0.108, 0.019, 0.066], r: 0.017, end: 0.016 },
      ] },
      { is: 'group', at: [0.108, 0.019, 0.066], idle: [{ k: 'swing', axis: 'y', deg: 13, sec: 2.7 }, { k: 'swing', axis: 'x', deg: 5, sec: 1.9 }], has: [{ is: 'flesh', m: 'fur', c: own, hair: long, melt: 0.02, fine: 30, comb: [-0.8, -0.3, 0.4], lumps: [
        { at: [0, 0, 0], to: [-0.034, 0, 0.036], r: 0.016, end: 0.015 }, { at: [-0.034, 0, 0.036], to: [-0.068, 0.004, 0.046], r: 0.015, end: 0.009, c: light },
      ] }] },
      {
        is: 'group', at: [0, 0.268, 0.034], idle: [{ k: 'swing', axis: 'z', deg: 3.4, sec: 5.3 }, { k: 'swing', axis: 'y', deg: 4, sec: 7.1 }], has: [
          {
            is: 'flesh', m: 'fur', c: own, hair: long * 0.62, melt: 0.014, fine: 62, comb: [0, -0.25, -0.9], stripes: { c: dark, step: 0.0165, way: [1, 0, 0], wide: 0.36 }, lumps: [
              { at: [0, 0, 0], r: [0.05, 0.043, 0.046] },
              { at: [0, 0.006, 0.028], to: [0, -0.007, 0.05], r: 0.0155, end: 0.0085, hair: 0.45 },
              ...pair((side) => [
                { at: [side * 0.025, -0.018, 0.02], r: [0.026, 0.022, 0.024], hair: 1.5 },
                { at: [side * 0.0105, -0.0178, 0.0475], r: [0.0128, 0.0102, 0.011], c: light, hair: 0.42 },
                // Round the eyes the hair is short and dark: they lie in it like in a frame.
                { at: [side * 0.0214, 0.0035, 0.0325], r: [0.0158, 0.0142, 0.0102], c: '#5e3114', hair: 0.02 },
                // An ear: two ribs with the skin between them.
                { at: [side * 0.018, 0.034, -0.004], to: [side * 0.0365, 0.074, -0.006], r: 0.009, end: 0.0032, hair: 0.6 },
                { at: [side * 0.031, 0.031, -0.008], to: [side * 0.0375, 0.073, -0.007], r: 0.01, end: 0.003, hair: 0.6 },
                { at: [side * 0.0435, 0.022, -0.012], to: [side * 0.0385, 0.071, -0.008], r: 0.01, end: 0.0032, hair: 0.6 },
              ]),
              { at: [0, -0.0305, 0.041], r: 0.0108, c: light, hair: 0.5 },
            ],
          },
          { is: 'ball', at: [0, -0.0142, 0.0588], size: [0.0055, 0.0078, 0.0042], m: 'plastic', c: '#a9584f' },
          { is: 'line', r: 0.0007, sides: 5, smooth: true, points: [[-0.0085, -0.0262, 0.0535], [-0.004, -0.0252, 0.0588], [0, -0.0205, 0.0605], [0.004, -0.0252, 0.0588], [0.0085, -0.0262, 0.0535]], m: 'plain', c: '#3a1c12' },
          ...pair((side) => [
            { is: 'cut', at: [side * 0.0318, 0.03, 0.0015], turn: [-8, side * 14, 0], r: 0.0008, points: [[side * -0.0095, 0.002], [side * 0.011, -0.004], [side * 0.0052, 0.034]], m: 'cloth', c: '#d79a86' },
            { is: 'ball', at: [side * 0.0214, -0.0094, 0.0342], size: [0.0134], m: 'glazed', c: str(eyes, '#c9a63a') },
            { is: 'ball', at: [side * 0.0231, -0.0036, 0.0468], turn: [0, side * 10, 0], size: [0.0058, 0.0158, 0.0014], m: 'glazed', c: '#050403' },
            ...[[0.066, -0.004, 0.03], [0.072, -0.016, 0.034], [0.064, -0.03, 0.036]].map(([x, y, z], i) => ({ is: 'line', r: 0.00042, thin: 0.4, sides: 4, points: [[side * 0.015, -0.0165 - 0.0022 * i, 0.054], [side * 0.042, -0.012 - 0.005 * i, 0.05], [side * x!, y!, z!]], m: 'plain', c: '#f4efe6', bare: true })),
          ]),
        ],
      },
    ] as unknown as Body[];
  },

  pipe: ({ points = [], r = 0.02, c = '#d6d1c4' }) => [{ is: 'line', points, r, m: 'enamel', c: str(c, '#d6d1c4') }],
  wire: ({ from = [0, 0, 0], to = [1, 0, 0], sag = 0.1, r = 0.006, c = '#141312' }) => [{ is: 'line', smooth: true, sides: 6, points: hanging(from as Vec, to as Vec, sag as number), r: num(r, 0.006), m: 'plastic', c: str(c, '#141312') }],
};
