// A house aboard a station: the same wall, door, window and lamp by their own names, built as they are where there is no
// air outside. A place knows nothing of it: a look that has a kit of its own takes these instead (looks.ts).

import type { Vec } from './film';
import { KIT } from './kit';
import type { Body } from './shapes';

const [GREY, STEEL, WAY] = ['#a9b1b5', '#c3c8ca', '#86d6e8'];
const bolt = (x: number, y: number, z = 0.02): Body => ({ is: 'rod', at: [x, y, z], turn: [90, 0, 0], size: [0.0095, 0.007], sides: 6, m: 'steel', c: STEEL });
/** The four corners of an opening [left, bottom, right, top] filled so that it has eight. */
const corners = ([x0, y0, x1, y1]: number[], k: number, z: number, r: number, c: string): Body[] =>
  ([[x0!, y0!, 1, 1], [x1!, y0!, -1, 1], [x0!, y1!, 1, -1], [x1!, y1!, -1, -1]] as const).map(([x, y, a, b]) => ({ is: 'cut', at: [0, 0, z] as Vec, r, points: [[x, y], [x + a * k, y], [x, y + b * k]], m: 'enamel', c }));

export const ABOARD: Record<string, (b: Body) => Body[]> = {
  /** Flat bands stand along the wall, its upper edge is cut off by a casing for the pipes, and a thin line of light shows the way. */
  wall: (b) => {
    const [w, h] = b.size as [number, number];
    const list = KIT.wall!(b);
    if (w < 1.3 || h < 1.9) return list;
    const free = (x0: number, x1: number, y0: number, y1: number) => !((b.holes ?? []) as number[][]).some(([x, y, hw, hh]) => x! < x1 && x! + hw! > x0 && y! < y1 && y! + hh! > y0);
    const n = Math.max(2, Math.round(w / 1.1));
    for (let i = 0; i < n; i++) {
      const [from, long] = [(w * i) / n, w / n];
      if (i && free(from - 0.08, from + 0.08, 0, h)) list.push({ is: 'box', at: [from, 0, 0.003], size: [0.1, h, 0.012], round: 0.003, m: 'enamel', c: GREY });
      if (free(from, from + long, 0, 0.3)) list.push({ is: 'box', at: [from + long / 2, 0.135, 0.003], size: [long - 0.14, 0.01, 0.008], round: 0, m: 'light', c: WAY, glow: 2.2 });
    }
    if (h < 3.2) list.push({ is: 'box', at: [w / 2, h - 0.14, -0.005], turn: [45, 0, 0], size: [w, 0.2, 0.2], round: 0.01, m: 'enamel', c: GREY });
    return list;
  },

  /** A hatch: a heavy leaf with a round window and a wheel, corners cut off, a green lamp over it. */
  door: (b) => {
    const [w, h] = (b.size ?? [0.86, 2.03]) as [number, number];
    const c = typeof b.c === 'string' ? b.c : '#8d979b';
    const wheel: Vec = [w - 0.17, h * 0.5, 0.062];
    const ring = (r: number, [x, y, z]: Vec, n = 12) => Array.from({ length: n }, (_, i) => [x + r * Math.sin((i / n) * 2 * Math.PI), y + r * Math.cos((i / n) * 2 * Math.PI), z]);
    const [a, d, k] = [w * 0.1, h * 0.055, 0.11];
    const leaf: Body[] = [
      { is: 'box', at: [w / 2, 0.01, -0.02], size: [w - 0.012, h - 0.016, 0.05], round: 0.006, m: 'enamel', c },
      { is: 'cut', at: [0, 0, 0.012], r: 0.024, round: 0.006, points: [[a + k, d], [w - a - k, d], [w - a, d + k], [w - a, h - d - k], [w - a - k, h - d], [a + k, h - d], [a, h - d - k], [a, d + k]], m: 'enamel', c },
      ...[0.2, 0.34].map((y): Body => ({ is: 'box', at: [w / 2, h * y, 0.026], size: [w * 0.56, 0.035, 0.012], round: 0.005, m: 'steel', c: STEEL })),
      { is: 'rod', at: [w / 2, h * 0.735, 0.02], turn: [90, 0, 0], size: [0.088, 0.008], sides: 36, m: 'plastic', c: '#07090c' },
      { is: 'line', r: 0.017, sides: 10, smooth: true, closed: true, points: ring(0.098, [w / 2, h * 0.735, 0.026]), m: 'steel', c: STEEL },
      { is: 'line', r: 0.0095, sides: 9, smooth: true, closed: true, points: ring(0.085, wheel), m: 'steel', c: '#d8672c' },
      ...[0, 1, 2].map((i): Body => ({ is: 'line', r: 0.007, sides: 8, points: [ring(0.085, wheel, 3)[i]!, wheel], m: 'steel', c: '#d8672c' })),
      { is: 'rod', at: [wheel[0], wheel[1], 0.02], turn: [90, 0, 0], size: [0.022, 0.05], m: 'steel', c: STEEL },
      ...(b.number === undefined ? [] : [{ is: 'sheet', at: [w / 2, h * 0.86, 0.0255] as Vec, size: [0.13, 0.1], m: 'enamel', c: '#e9ecea', ink: '#22303a', say: String(b.number), font: 'display' } as Body]),
    ];
    return [
      ...KIT.door!(b).map((one) => (one.is === 'group' ? { ...one, has: leaf } : one.m === 'enamel' ? { ...one, c: GREY } : one)),
      ...corners([-w / 2, 0, w / 2, h], 0.13, 0.004, 0.034, GREY),
      ...[0.12, 0.5, 0.88].flatMap((y) => [-1, 1].map((side) => bolt(side * (w / 2 + 0.042), h * y))),
      { is: 'box', at: [0, h + 0.022, 0.018], size: [0.2, 0.036, 0.016], round: 0.004, m: 'plastic', c: '#20282d' },
      { is: 'box', at: [0, h + 0.032, 0.026], size: [0.15, 0.014, 0.004], round: 0, m: 'light', c: '#74e39a', glow: 2 },
    ];
  },

  /** A window of thick glass: eight corners, a casing on the wall with bolts in it. */
  window: (b) => {
    const [w, h] = (b.size ?? [1.2, 1.3]) as [number, number];
    const z = -((b.deep as number) ?? 0.12);
    const k = Math.min(w, h) * 0.2;
    return [
      ...KIT.window!(b).map((one) => (one.m === 'enamel' ? { ...one, c: GREY } : one)),
      ...corners([-w / 2, 0, w / 2, h], k, z + 0.04, 0.03, GREY),
      ...[-1, 1].map((side): Body => ({ is: 'box', at: [side * (w / 2 + 0.035), -0.07, 0.008], size: [0.07, h + 0.14, 0.024], round: 0.008, m: 'enamel', c: GREY })),
      ...[-0.07, h].map((y): Body => ({ is: 'box', at: [0, y, 0.008], size: [w, 0.07, 0.024], round: 0.008, m: 'enamel', c: GREY })),
      ...[-0.035, h / 2, h + 0.035].flatMap((y) => [-1, 1].map((side) => bolt(side * (w / 2 + 0.035), y, 0.021))),
    ];
  },

  /** A lamp on a rod: a flat dish with its light under it. */
  bulb: ({ drop = 0.4, by, glow = 40, c = '#ffd9a0' }) => [
    { is: 'rod', at: [0, 0.1, 0], size: [0.012, Math.max(0.02, (drop as number) - 0.1)], m: 'steel', c: STEEL },
    { is: 'round', points: [[0.0001, 0.1], [0.05, 0.1], [0.135, 0.07], [0.135, 0.036], [0.1, 0.03], [0.0001, 0.03]], m: 'enamel', c: '#d5dadb' },
    { is: 'rod', bare: true, at: [0, 0.02, 0], size: [0.098, 0.009], sides: 36, m: 'light', c: c as string, glow: Math.min(8, glow as number), by: by as Body['by'] },
  ],
};

/** What a place aboard asks for by name, in every look: the hatch, the wall with its bands and its line of light, the flat lamp. */
export const HULL: Record<string, (b: Body) => Body[]> = {
  hatch: ABOARD.door!,
  hull: (b) => ABOARD.wall!({ m: 'panel', c: '#c9cdca', ...b }),
  dish: ABOARD.bulb!,
};
