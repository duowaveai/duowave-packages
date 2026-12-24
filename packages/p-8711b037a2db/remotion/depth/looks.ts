// The looks with depth. A place says «painted plaster, green»; the look says what that is in its world, who stands in it
// and how the camera sees it.

import * as THREE from 'three';
import { ABOARD } from './aboard';
import type { Above } from './above';
import type { FigureStyle } from './figures';
import type { Stock, Tape } from './film';
import type { Body, Made } from './shapes';

export type DepthLook = {
  stock: Stock;
  /** The place's stuff in this look's world. */
  stuff: (name: string) => string;
  /** The colour, and of what: the place's own stuff, or `lamp`. */
  colour: (c: string, of?: string) => THREE.Color;
  /** Made things this look builds in a way of its own (kit.ts has the common ones). */
  kit?: Record<string, (b: Body) => Body[]>;
  /** How much of the light comes back from the walls: 1 as in life, less for the deep shadows of a film. */
  back: number;
  /** How dirty the years have made it, 0..1. */
  dirt: (stuff: string) => number;
  /** Who stands in it: the scanned man, or people made of simple bodies (figures.ts). */
  people: 'scan' | FigureStyle;
  made?: Made;
  /** Every face is one shade. */
  flat?: boolean;
  /** Pictures a second the world moves by: somebody moves the puppets between two pictures. Nothing is blurred by movement then. */
  beat?: number;
  /** The opposite: with so few pictures a second the shutter may still be open for a moment, in seconds. */
  shutter?: number;
  /** Of how many drawings a picture is made, a share of what others need: noise hides noise. */
  drawings?: number;
  /** The camera is a cheap one with a tape in it, held by a hand that shakes so many times as much, with a lamp of its own. */
  tape?: Tape;
  hand?: number;
  torch?: { c: string; k: number; angle: number; soft: number };
  /** How wide the lens is open, times: a small thing seen from near has little that is sharp. */
  lens?: number;
  /** How much larger its lamps are, and how much more light comes from everywhere: softer shadows. */
  soft?: number;
  air?: number;
  /** Snow, rain and dust: how many of them, how large. */
  falls?: [many: number, size: number];
  /** Places are seen from outside, as a model that is cut open (above.ts). */
  above?: Above;
  /** The light of the whole sky, for a place that has none of its own. */
  sky?: { c: string; k: number };
};

const DIRTY = new Set(['wash', 'paint', 'concrete', 'terrazzo', 'tiles', 'brick', 'wallpaper', 'parquet', 'boards']);
/** A stuff by another name: what the look has instead of it. */
const instead = (list: Record<string, string>) => (name: string) => list[name] ?? name;
/** The colour made stronger and lighter, as paint from a jar is. */
const jar = (more: number, light: number) => {
  const hsl = { h: 0, s: 0, l: 0 };
  return (c: string) => {
    const colour = new THREE.Color(c);
    colour.getHSL(hsl, THREE.SRGBColorSpace);
    return colour.setHSL(hsl.h, Math.min(0.92, hsl.s * more), Math.min(0.94, hsl.l + (0.62 - hsl.l) * light * (hsl.l > 0.12 ? 1 : hsl.l / 0.12)), THREE.SRGBColorSpace);
  };
};

/** Light clean colours, none of them black: a world of painted paper and icing. */
const pastel = (c: string) => {
  const hsl = { h: 0, s: 0, l: 0 };
  const colour = new THREE.Color(c);
  colour.getHSL(hsl, THREE.SRGBColorSpace);
  return colour.setHSL(hsl.h, Math.min(0.86, hsl.s * 1.25 + 0.05), Math.min(0.93, 0.17 + hsl.l * 0.8), THREE.SRGBColorSpace);
};

const HULL = new Set(['wash', 'paint', 'concrete', 'wallpaper', 'printed', 'glaze', 'brick', 'terrazzo', 'tiles', 'parquet', 'boards', 'asphalt']);
/** Walls and floors are the grey of a hull with a breath of their own colour, warm lamps are white, and what warns or shows the way keeps its colour. Things keep their colours. */
const aboard = (c: string, of = '') => {
  const hsl = { h: 0, s: 0, l: 0 };
  const colour = new THREE.Color(c);
  colour.getHSL(hsl, THREE.SRGBColorSpace);
  if (of === 'lamp') return colour.r > colour.b && hsl.l > 0.64 ? colour.lerp(new THREE.Color('#dcecff'), 0.62) : colour;
  if (HULL.has(of)) return colour.lerp(new THREE.Color().setHSL(0.56, 0.08, 0.3 + 0.52 * hsl.l, THREE.SRGBColorSpace), 0.86);
  if (of === 'wood') return colour.lerp(new THREE.Color().setHSL(0.57, 0.1, 0.26 + 0.6 * hsl.l, THREE.SRGBColorSpace), 0.78);
  return colour;
};

export const LOOK: Record<string, DepthLook> = {
  night: {
    stock: { exposure: 0.62, white: [0.76, 0.98, 1.4], bloom: 0.1, lift: [0.004, 0.008, 0.022], gain: [1.02, 1, 0.98], contrast: 1.24, colour: 1.1, vignette: 0.55, adapt: 0.55, grain: 0.045, fringe: 1.2 },
    stuff: instead({ 'plain-felt': 'plain', glazed: 'plastic', yarn: 'cloth', nylon: 'cloth' }),
    colour: (c) => new THREE.Color(c),
    back: 0.62,
    dirt: (stuff) => (DIRTY.has(stuff) ? 0.8 : 0),
    people: 'scan',
  },
  // A film with puppets: a set on a table, felt, clay and painted card, a small lamp close by. Somebody moves everything by hand,
  // twelve pictures a second.
  puppet: {
    stock: { exposure: 0.86, white: [0.84, 0.99, 1.26], bloom: 0.075, lift: [0.016, 0.012, 0.022], gain: [1.02, 1, 0.97], contrast: 1.12, colour: 1.22, vignette: 0.42, adapt: 0.62, grain: 0.022, fringe: 0.8 },
    stuff: instead({
      wash: 'brushed', paint: 'brushed', concrete: 'brushed', terrazzo: 'card', tiles: 'claytiles', glaze: 'claytiles', brick: 'claybrick', asphalt: 'card', snow: 'cotton', earth: 'felt',
      wood: 'whittled', parquet: 'sticks', boards: 'sticks', steel: 'tin', enamel: 'clay', rust: 'clay', vinyl: 'felt', cloth: 'felt', rug: 'felt', rubber: 'felt', plastic: 'clay', wallpaper: 'printed', bark: 'felt',
      'plain-felt': 'foam', glazed: 'bead', nylon: 'felt', fur: 'foam', panel: 'brushed', deck: 'card', visor: 'bead',
    }),
    colour: jar(1.22, 0.14),
    back: 0.95,
    dirt: () => 0,
    people: 'puppet',
    made: { round: [2.2, 0.01], crooked: 0.011, vary: 0.05 },
    beat: 12,
    lens: 2.6,
    soft: 1.7,
    air: 2.2,
    falls: [0.45, 2.6],
  },
  // A small world of flat faces: a piece of a house or of a street on a rock in the air, looked at from above.
  island: {
    stock: { exposure: 0.95, white: [0.96, 1, 1.06], bloom: 0.07, lift: [0.02, 0.016, 0.04], gain: [1.02, 1.01, 1], contrast: 1.08, colour: 1.24, vignette: 0.16, adapt: 0.4, grain: 0, fringe: 0 },
    stuff: () => 'plain',
    colour: pastel,
    back: 0.8,
    dirt: () => 0,
    people: 'block',
    made: { sides: 8, round: [1, 0.012], vary: 0.05 },
    flat: true,
    soft: 1.5,
    air: 2,
    sky: { c: '#aab4f0', k: 0.9 },
    falls: [0.5, 3],
    above: { high: 30, turn: 27, fov: 17, wide: 1.2, cap: '#f1e6dc', back: ['#343a78', '#8d7fc4'], rock: ['#a98f86', '#5b4c6e'] },
  },
  // Somebody has filmed it with an old home camera, by its small lamp: nobody was to see this tape.
  tape: {
    stock: { exposure: 0.7, white: [0.9, 1.02, 1.14], bloom: 0.17, lift: [0.012, 0.03, 0.034], gain: [0.98, 1, 0.93], contrast: 1.26, colour: 1.12, vignette: 0.4, adapt: 0.72, grain: 0, fringe: 0, smear: 0.0035 },
    stuff: instead({ 'plain-felt': 'plain', glazed: 'plastic', yarn: 'cloth', nylon: 'cloth' }),
    colour: (c) => new THREE.Color(c),
    back: 0.72,
    dirt: (stuff) => (DIRTY.has(stuff) ? 0.95 : 0),
    people: 'scan',
    beat: 15,
    shutter: 1 / 40,
    drawings: 0.55,
    tape: { wide: 432, lines: 480, noise: 0.16, bleed: 1, wobble: 1 },
    hand: 4.5,
    torch: { c: '#fff2dc', k: 5.2, angle: 34, soft: 0.95 },
    lens: 0.3,
    falls: [0.8, 1.6],
  },
  // The same house aboard a station far from home: panels and hatches, cold even light, people in suits.
  station: {
    stock: { exposure: 0.68, white: [0.93, 1, 1.13], bloom: 0.15, lift: [0.004, 0.014, 0.024], gain: [0.99, 1, 1.01], contrast: 1.2, colour: 1.04, vignette: 0.46, adapt: 0.58, grain: 0.018, fringe: 1.8 },
    stuff: instead({
      wash: 'panel', paint: 'panel', concrete: 'panel', wallpaper: 'panel', printed: 'panel', glaze: 'panel', brick: 'panel', terrazzo: 'deck', tiles: 'deck', parquet: 'deck', boards: 'deck', asphalt: 'deck',
      wood: 'plastic', whittled: 'plastic', rug: 'rubber', cloth: 'nylon', felt: 'nylon', 'plain-felt': 'plain', glazed: 'plastic', yarn: 'cloth',
    }),
    colour: aboard,
    kit: ABOARD,
    back: 0.78,
    dirt: (stuff) => (stuff === 'panel' ? 0.32 : stuff === 'deck' ? 0.45 : 0),
    people: 'suit',
    falls: [0.5, 0.8],
  },
};
