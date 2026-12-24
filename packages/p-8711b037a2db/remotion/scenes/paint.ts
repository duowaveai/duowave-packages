// How each look paints a scene's sheet. A sheet becomes an SVG once and then a picture that is only moved (SceneView):
// so a look may use slow filters and an episode is still drawn quickly. «What» is in geometry.mjs, here is only «how».

import type { FlatId } from '../looks/info';
import { rng, smooth } from './lines.mjs';

export type Item = {
  d: string; c: string; t: number; w?: number; o?: number; at?: [number, number]; glow?: number; rule?: 'evenodd';
  /** What a shape of a person is (people.mjs): `via` are its joints, `turn` the way a hand hangs, in degrees. */
  as?: string; via?: [number, number][]; turn?: number;
};
export type Box = { x: number; y: number; w: number; h: number };
export type Mood = 'night' | 'dusk' | 'day' | 'warm' | 'cold';

type Ramp = string[];
type Paints = Record<string, Ramp>;

// ——— Colours: a family is a ramp from dark to light, a mood is its own set of ramps ———

const GREY_COLD: Ramp = ['#0a0b12', '#23252f', '#454856', '#7a7e8e', '#b4b7c2', '#eceae6'];
const GREY_WARM: Ramp = ['#17120f', '#37302b', '#645a52', '#978b80', '#cbbfb0', '#f8f1e4'];

export const PAINTS: Record<Mood, Paints> = {
  night: {
    cool: ['#0a0e1f', '#17203f', '#27366a', '#3c5594', '#7e97cb', '#dfe7f5'],
    warm: ['#1e1117', '#4b2630', '#87443f', '#c07450', '#e8b886', '#f8e6cb'],
    leaf: ['#0b1a1c', '#17352f', '#2a5a48', '#4c8763', '#94bc8b', '#dde8c6'],
    accent: ['#3f0a12', '#8d1219', '#d2201f', '#e9473d', '#f39583', '#fbd9ce'],
    light: ['#6b430f', '#b5791b', '#e6ad35', '#f6cd63', '#fbe59f', '#fff7dc'],
    grey: GREY_COLD,
  },
  dusk: {
    cool: ['#170f33', '#30205c', '#563a86', '#8c5fa4', '#d596b4', '#f9dcd4'],
    warm: ['#2c1129', '#632541', '#a54044', '#dd7347', '#f5b066', '#fde4b4'],
    leaf: ['#14212e', '#24433f', '#3f6b4e', '#75945a', '#b9bd79', '#ecebbd'],
    accent: ['#4a0a24', '#96143a', '#d92a4b', '#f0556a', '#f79aa0', '#fcd9d6'],
    light: ['#8a4415', '#d5762a', '#f7a640', '#fdc96b', '#fee3a1', '#fff6dc'],
    grey: GREY_COLD,
  },
  day: {
    cool: ['#143a56', '#22648c', '#3f92bd', '#79bcd8', '#b9deea', '#eff7f5'],
    warm: ['#4b2419', '#8c4529', '#c66e3d', '#e89c5d', '#f5c893', '#fdeed7'],
    leaf: ['#173f2c', '#2d6a45', '#52975a', '#8abf6b', '#c4dd95', '#eff5d4'],
    accent: ['#6d101c', '#ab1f29', '#dd3a33', '#ee6a55', '#f6a48e', '#fcdccf'],
    light: ['#a35c10', '#dd8d1f', '#f6b93b', '#fbd368', '#fde79f', '#fff8df'],
    grey: GREY_WARM,
  },
  warm: {
    cool: ['#161a30', '#2d3358', '#505a88', '#808bb2', '#b7bed4', '#eeebea'],
    warm: ['#2a110c', '#5c2618', '#98492a', '#cd7940', '#eeb273', '#fce7c5'],
    leaf: ['#1a2a1c', '#325034', '#587d4b', '#8ea966', '#c5d096', '#eff0cf'],
    accent: ['#500c10', '#961b1c', '#cf3428', '#e86148', '#f49c80', '#fbdaca'],
    light: ['#8a4d10', '#cf8020', '#f2ac38', '#facb62', '#fde39a', '#fff6da'],
    grey: GREY_WARM,
  },
  cold: {
    cool: ['#060a14', '#101f35', '#1d3c5a', '#3a6d8c', '#82b3c5', '#ddeff0'],
    warm: ['#240c0b', '#561d13', '#93391f', '#c95f33', '#e99b69', '#f9ddc2'],
    leaf: ['#07201f', '#0f403c', '#1f6d62', '#42a08c', '#8dcdb7', '#dbf2e6'],
    accent: ['#4d0b19', '#9c1730', '#e02c49', '#f35f70', '#f99fa6', '#fddbdb'],
    light: ['#5f5310', '#a5922a', '#dcc94a', '#efe07a', '#f7efad', '#fefce4'],
    grey: GREY_COLD,
  },
};

const rgb = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
const hex = (v: number[]) => `#${v.map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('')}`;
export const mixed = (a: string, b: string, k: number) => {
  const [p, q] = [rgb(a), rgb(b)];
  return hex(p.map((x, i) => x + (q[i]! - x) * k));
};

/** A family's colour at a tone. */
export function colour(mood: Mood, family: string, tone: number): string {
  const ramp = PAINTS[mood][family] ?? PAINTS[mood].grey!;
  const x = Math.max(0, Math.min(1, tone)) * (ramp.length - 1);
  const i = Math.min(ramp.length - 2, Math.floor(x));
  return mixed(ramp[i]!, ramp[i + 1]!, x - i);
}

const luma = (h: string) => {
  const [r, g, b] = rgb(h);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
};

// ——— Riso: inks by the mood, a family and a tone become shares of each ink ———

type Inks = { paper: string; inks: [string, string, string] };
const INKS: Record<Mood, Inks> = {
  night: { paper: '#F4EEE2', inks: ['#33497f', '#FF5F57', '#FFC64A'] },
  dusk: { paper: '#F6ECDF', inks: ['#6a4c9c', '#FF5C8A', '#FFB23E'] },
  day: { paper: '#F7F1E1', inks: ['#0b7f8c', '#FF6C3B', '#FFD52E'] },
  warm: { paper: '#F7EEDD', inks: ['#3f4a7d', '#F0593E', '#FFBE3D'] },
  cold: { paper: '#EFEDE4', inks: ['#27476b', '#FF6A4D', '#7fd0c8'] },
};

function shares(family: string, t: number): [number, number, number] {
  const dark = 1 - t;
  const k = (v: number) => Math.max(0, Math.min(1, v));
  if (family === 'warm') return t > 0.68 ? [0, k((1 - t) * 1.1), 0] : [k(dark * 1.5 - 0.78), k(dark * 1.3), k(0.95 - Math.abs(t - 0.5) * 1.1)];
  if (family === 'leaf') return [k(dark * 1.05), 0, k(0.95 - Math.max(0, t - 0.6) * 1.6)];
  if (family === 'accent') return [k(dark * 1.4 - 0.85), k(1.15 - Math.max(0, t - 0.35) * 1.5), 0];
  if (family === 'light') return [k(dark * 0.9 - 0.6), k(0.5 - t * 0.9), k(1.2 - t * 0.75)];
  if (family === 'grey') return [k(dark * 1.12), k(dark * 0.55 - 0.2), 0];
  return [k(dark * 1.18), k((0.22 - t) * 1.6), 0];
}

// ——— Sheets ———

const shape = (item: Item, paint: string, extra = '') => {
  const where = item.at ? ` transform="translate(${item.at[0]} ${item.at[1]})"` : '';
  const o = item.o !== undefined && item.o < 1 ? ` opacity="${item.o}"` : '';
  const fill = item.w ? `fill="none" stroke="${paint}" stroke-width="${item.w}" stroke-linecap="round" stroke-linejoin="round"` : `fill="${paint}"${item.rule ? ` fill-rule="${item.rule}"` : ''}`;
  return `<path d="${item.d}" ${fill}${where}${o}${extra}/>`;
};

export type SheetArt = { svg: string; pad: number };

/** Clear edge around a sheet that a look's filters need, in world pixels. */
const PAD: Record<FlatId, number> = { ink: 40, riso: 12, pixel: 2, papercut: 46, glass: 12, ascii: 2, toon: 16 };
/** The same for a sheet: the gloves and the shoes of the cartoon are larger than the hands and the feet they stand for. */
export const padOf = (look: FlatId, sheet: { made?: boolean; base: number[] }) => (look === 'toon' && sheet.made ? Math.ceil(20 + 90 * Math.abs(sheet.base[0]!)) : PAD[look]);

/**
 * A sheet as an SVG of its box (plus the look's edge). `m` is the sheet's own matrix into the world, `k` how many times
 * larger than the world it is drawn: a sheet that is shown close is drawn finer.
 */
export function paintSheet(look: FlatId, sheet: { id: string; items: Item[]; base: number[]; box: Box; soft?: boolean; made?: boolean; z?: number }, mood: Mood, k: number): SheetArt {
  const pad = padOf(look, sheet);
  const b = sheet.box;
  const [x, y, w, h] = [b.x - pad, b.y - pad, b.w + pad * 2, b.h + pad * 2];
  const open = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${h}" width="${Math.ceil(w * k)}" height="${Math.ceil(h * k)}">`;
  const g = (inner: string, more = '') => `<g transform="matrix(${sheet.base.join(' ')})"${more}>${inner}</g>`;
  const size = Math.min(b.w, b.h);
  const own = Math.abs(sheet.base[0]!);
  const seed = [...sheet.id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 97, 7);
  const paint = PAINTERS[look] ?? PAINTERS.flat!;
  const { defs, body } = paint({ sheet, mood, g, size, own, seed, box: { x, y, w, h } });
  return { svg: `${open}<defs>${defs}</defs>${body}</svg>`, pad };
}

type Ask = { sheet: { items: Item[]; soft?: boolean; made?: boolean; z?: number }; mood: Mood; g: (inner: string, more?: string) => string; size: number; own: number; seed: number; box: Box };
type Painted = { defs: string; body: string };

// ——— The cartoon of the thirties: silver film, black outlines, limbs like hoses ———

/** Silver of the film, from the darkest to the lightest. */
const silver = (l: number) => mixed('#0f0d0c', '#f8f2e4', Math.max(0, Math.min(1, l)));
/** What is painted on a cel has few paints: black, two greys, a pale one and white. */
const cel = (mood: Mood, c: string, t: number) => {
  // A light face is as white as the gloves.
  if (c === 'warm' && t >= 0.64) return silver(0.97);
  const l = Math.pow(luma(colour(mood, c, t)), 0.78);
  return silver([0.03, 0.27, 0.5, 0.74, 0.97][Math.min(4, Math.floor(l * 5.2))]!);
};
/** The background is a wash under the cels: greys near each other, so that figures stand out. */
const wash = (mood: Mood, c: string, t: number) => silver(0.17 + 0.7 * Math.pow(luma(colour(mood, c, t)), 0.74));

/** A glove: a palm, three fingers and a thumb, a rolled cuff. The hand hangs down from the wrist at 0,0. */
const glove = (line: number, flip: number) => {
  const skin = silver(0.98);
  const stroke = `stroke="${silver(0.02)}" stroke-width="${line}" stroke-linejoin="round" stroke-linecap="round"`;
  return `<g transform="scale(${flip} 1)"><path d="M-30 18C-46 30 -58 26 -60 40C-61 54 -44 58 -32 48C-34 70 -26 84 -14 84C-8 96 8 96 14 84C28 82 36 66 32 44L28 14C10 6 -14 6 -30 18Z" fill="${skin}" ${stroke}/>`
    + `<path d="M-13 82L-11 62M13 82L11 62" fill="none" ${stroke.replace(`"${line}"`, `"${line * 0.7}"`)}/><rect x="-34" y="-6" width="68" height="25" rx="12.5" fill="${skin}" ${stroke}/></g>`;
};
/** An eye of that time: tall, black, with a slice cut out of it. */
const pie = (x: number, y: number, rx: number, ry: number) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${silver(0.02)}"/><path d="M${x} ${y}L${x + rx * 1.3} ${y - ry * 0.95}L${x + rx * 1.4} ${y - ry * 0.1}Z" fill="${silver(0.99)}"/>`;

const PAINTERS: Record<string, (ask: Ask) => Painted> = {
  flat: ({ sheet, mood, g }) => ({ defs: '', body: g(sheet.items.map((i) => shape(i, colour(mood, i.c, i.t))).join('')) }),

  // Cut paper: every shape is a sheet of its own with a thin shadow, the whole sheet throws a large one.
  papercut: ({ sheet, mood, g, size, seed, box }) => {
    const rough = Math.max(1.5, Math.min(9, size * 0.03));
    const lift = Math.max(2, Math.min(9, size * 0.03));
    const area = `x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" filterUnits="userSpaceOnUse"`;
    const defs = `<filter id="cut" ${area}><feTurbulence type="fractalNoise" baseFrequency="0.014" numOctaves="2" seed="${seed}" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="${rough}" xChannelSelector="R" yChannelSelector="G"/></filter>`
      + `<filter id="lift" ${area}><feTurbulence type="fractalNoise" baseFrequency="0.5" numOctaves="3" seed="6" result="grain"/><feColorMatrix in="grain" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.55 -0.2" result="dust"/><feComposite in="dust" in2="SourceAlpha" operator="in" result="d"/><feMerge result="sheet"><feMergeNode in="SourceGraphic"/><feMergeNode in="d"/></feMerge>`
      + `<feOffset in="SourceAlpha" dx="-1.4" dy="-1.6" result="up"/><feFlood flood-color="#fff" flood-opacity="0.3"/><feComposite in2="up" operator="in" result="rim"/><feGaussianBlur in="SourceAlpha" stdDeviation="${lift * 0.95}"/><feOffset dx="${lift * 0.8}" dy="${lift * 1.25}" result="s"/><feFlood flood-color="#05050f" flood-opacity="0.52"/><feComposite in2="s" operator="in" result="shadow"/><feMerge><feMergeNode in="shadow"/><feMergeNode in="rim"/><feMergeNode in="sheet"/></feMerge></filter>`;
    const small = `drop-shadow(${lift * 0.3}px ${lift * 0.45}px ${lift * 0.32}px rgba(4,4,14,.4))`;
    const inner = sheet.items.map((i, n) => `<g${n && !sheet.soft ? ` style="filter:${small}"` : ''}>${shape(i, colour(mood, i.c, i.t))}</g>`).join('');
    return { defs, body: `<g filter="url(#lift)"><g filter="url(#cut)">${g(inner)}</g></g>` };
  },

  // Ink: washes with a wet edge on warm paper, one red. A light shape leaves the paper clean under it.
  ink: ({ sheet, mood, g, size, seed, box }) => {
    const area = `x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" filterUnits="userSpaceOnUse"`;
    const big = size > 420;
    const wander = Math.max(3, Math.min(big ? 30 : 15, size * 0.05));
    const defs = `<filter id="wash" ${area}><feTurbulence type="fractalNoise" baseFrequency="${big ? 0.012 : 0.026}" numOctaves="3" seed="${seed}" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="${wander}" xChannelSelector="R" yChannelSelector="G" result="d"/><feGaussianBlur in="d" stdDeviation="${sheet.soft ? 9 : Math.max(0.7, Math.min(2.4, size * 0.006))}" result="b"/>`
      + `<feTurbulence type="fractalNoise" baseFrequency="0.0065 0.012" numOctaves="4" seed="${seed + 3}" result="m"/><feColorMatrix in="m" values="0 0 0 0 0.955  0 0 0 0 0.93  0 0 0 0 0.875  ${big ? '0 0 0 0.95 -0.4' : '0 0 0 0.5 -0.25'}" result="pool"/><feComposite in="pool" in2="b" operator="in" result="light"/><feMerge><feMergeNode in="b"/><feMergeNode in="light"/></feMerge></filter>`
      + `<filter id="halo" ${area}><feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves="2" seed="${seed}" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="${wander}" xChannelSelector="R" yChannelSelector="G"/><feGaussianBlur stdDeviation="1.6"/></filter>`;
    // Far and large is a pale wash, near and small is dark: so figures stand out on paper even at night.
    const far = big || !!sheet.soft;
    const dark = mood !== 'day' && mood !== 'warm';
    const wash = (i: Item) => {
      if (i.c === 'accent' && i.t < 0.75) return mixed('#a3261b', '#e2a08f', Math.max(0, i.t - 0.3));
      const l = i.c === 'light' ? 0.78 + 0.22 * i.t : luma(colour(mood, i.c, i.t));
      const lit = far ? (dark ? 0.38 + 0.62 * Math.pow(l, 0.6) : 0.4 + 0.6 * Math.pow(l, 0.5)) : Math.pow(l, dark ? 0.78 : 0.7);
      const step = Math.round(lit * 9) / 9;
      const ink = i.c === 'warm' ? '#2a1c14' : i.c === 'cool' ? '#171d26' : '#1b1a18';
      return mixed(ink, '#F2ECDE', Math.min(1, step * 1.02));
    };
    const halo = big ? '' : `<g filter="url(#halo)" opacity="0.8">${g(sheet.items.filter((i) => !i.o || i.o > 0.6).map((i) => shape({ ...i, w: (i.w ?? 0) + 9 }, '#F2ECDE', i.w ? '' : ' style="fill:#F2ECDE"')).join(''))}</g>`;
    return { defs, body: `${halo}<g filter="url(#wash)">${g(sheet.items.map((i) => shape(i, wash(i))).join(''))}</g>` };
  },

  // Riso: the paper under the shape, then each ink as its own plate, a little off, screened by dots.
  riso: ({ sheet, mood, g, own }) => {
    const { paper, inks } = INKS[mood];
    const cell = 9 / own;
    const pats = new Map<string, string>();
    const screen = (ink: number, k: number) => {
      if (k >= 0.72) return inks[ink]!;
      const q = k < 0.16 ? 0.1 : k < 0.32 ? 0.24 : k < 0.52 ? 0.42 : 0.6;
      const id = `p${ink}${Math.round(q * 100)}`;
      if (!pats.has(id)) {
        const r = cell * Math.min(0.72, Math.sqrt(q / Math.PI) * 1.02);
        const c = cell / 2;
        pats.set(id, `<pattern id="${id}" width="${cell}" height="${cell}" patternUnits="userSpaceOnUse" patternTransform="rotate(${[15, 75, 45][ink]})"><circle cx="${c}" cy="${c}" r="${r}" fill="${inks[ink]}"/>${r > c ? `<circle cx="${-c}" cy="${c}" r="${r}" fill="${inks[ink]}"/><circle cx="${cell + c}" cy="${c}" r="${r}" fill="${inks[ink]}"/><circle cx="${c}" cy="${-c}" r="${r}" fill="${inks[ink]}"/><circle cx="${c}" cy="${cell + c}" r="${r}" fill="${inks[ink]}"/>` : ''}</pattern>`);
      }
      return `url(#${id})`;
    };
    const off = [[0, 0], [4.5, -3.5], [-3.5, 4]];
    let body = '';
    for (const i of sheet.items) {
      const k = shares(i.c, i.t);
      let plates = shape({ ...i, o: undefined }, paper);
      for (const n of [2, 1, 0]) {
        if (k[n]! < 0.05) continue;
        const [dx, dy] = off[n]!;
        plates += `<g style="mix-blend-mode:multiply" transform="translate(${dx! / own} ${dy! / own})">${shape({ ...i, o: undefined }, screen(n, k[n]!))}</g>`;
      }
      body += `<g style="isolation:isolate"${i.o !== undefined && i.o < 1 ? ` opacity="${i.o}"` : ''}>${plates}</g>`;
    }
    return { defs: [...pats.values()].join(''), body: g(body) };
  },

  // Stained glass: pieces of coloured glass in lead. A large shape is broken into pieces, each of its own shade.
  glass: ({ sheet, mood, g, own, seed, box }) => {
    const r = rng(seed * 131);
    const lead = '#0a090c';
    let defs = `<filter id="bubble" x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" filterUnits="userSpaceOnUse"><feTurbulence type="fractalNoise" baseFrequency="0.05 0.006" numOctaves="3" seed="${seed}" result="n"/><feColorMatrix in="n" values="0 0 0 0 0.02  0 0 0 0 0.02  0 0 0 0 0.06  0 0 0 1.5 -0.6" result="s"/><feComposite in="s" in2="SourceAlpha" operator="in" result="streak"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="streak"/></feMerge></filter>`;
    const line = Math.max(3, Math.min(8, Math.sqrt(box.w * box.h) * 0.012)) / own;
    let body = '';
    sheet.items.forEach((i, n) => {
      const c = vivid(colour(mood, i.c, i.t));
      const b = i.w ? null : bigBox(i.d);
      if (i.w) {
        body += `${i.w > 22 / own ? shape({ ...i, w: i.w + line * 1.6 }, lead) : ''}${shape(i, i.w > 22 / own ? c : i.t < 0.3 ? lead : c)}`;
        return;
      }
      if (b && b.w * b.h * own * own > 90000) {
        defs += `<clipPath id="c${n}"><path d="${i.d}"${i.rule ? ' clip-rule="evenodd"' : ''}/></clipPath>`;
        const step = Math.max(110, Math.min(190, Math.sqrt(b.w * b.h) * own * 0.2)) / own;
        let pieces = `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" fill="${c}"/>`;
        const cols = Math.ceil(b.w / step) + 1;
        const rows = Math.ceil(b.h / (step * 1.15)) + 1;
        const node = Array.from({ length: (rows + 1) * (cols + 1) }, (_, q) => [b.x + (q % (cols + 1)) * step + (r() - 0.5) * step * 0.62 - step * 0.2, b.y + Math.floor(q / (cols + 1)) * step * 1.15 + (r() - 0.5) * step * 0.62 - step * 0.2]);
        for (let y = 0; y < rows; y++) {
          for (let x = 0; x < cols; x++) {
            const [p, q, s, u] = [node[y * (cols + 1) + x]!, node[y * (cols + 1) + x + 1]!, node[(y + 1) * (cols + 1) + x + 1]!, node[(y + 1) * (cols + 1) + x]!];
            const cut = r() > 0.5 ? [[p, q, s], [p, s, u]] : [[p, q, u], [q, s, u]];
            for (const tri of r() > 0.45 ? cut : [[p, q, s, u]]) pieces += `<path d="M${tri.map((v) => `${v![0]!.toFixed(1)} ${v![1]!.toFixed(1)}`).join('L')}Z" fill="${shade(c, (r() - 0.5) * 0.2)}" stroke="${lead}" stroke-width="${line * 0.72}"/>`;
          }
        }
        body += `<g${i.at ? ` transform="translate(${i.at[0]} ${i.at[1]})"` : ''}${i.o !== undefined && i.o < 1 ? ` opacity="${i.o}"` : ''}><g clip-path="url(#c${n})">${pieces}</g><path d="${i.d}" fill="none" stroke="${lead}" stroke-width="${line}" stroke-linejoin="round"/></g>`;
        return;
      }
      body += shape(i, shade(c, (r() - 0.5) * 0.1), i.o !== undefined && i.o < 0.6 ? '' : ` stroke="${lead}" stroke-width="${line}" stroke-linejoin="round"`);
    });
    return { defs, body: `<g filter="url(#bubble)">${g(body)}</g>` };
  },
};

const shade = (c: string, by: number) => (by > 0 ? mixed(c, '#ffffff', by * 0.8) : mixed(c, '#000000', -by * 1.4));
/** Glass is richer than paper: the colour goes away from grey. */
function vivid(c: string): string {
  const v = rgb(c);
  const l = 0.299 * v[0] + 0.587 * v[1] + 0.114 * v[2];
  return hex(v.map((x) => l + (x - l) * 1.45));
}

function bigBox(d: string): Box {
  const n = (d.match(/-?\d*\.?\d+/g) ?? []).map(Number);
  // Only for shapes made of M, L, H, V, C, Q: an approximate box is enough here.
  let [x, y, x0, y0, x1, y1] = [0, 0, Infinity, Infinity, -Infinity, -Infinity];
  if (!n.length) return { x: 0, y: 0, w: 0, h: 0 };
  for (const [, letter, rest] of d.matchAll(/([MLHVCQZ])([^MLHVCQZ]*)/g)) {
    const v = (rest!.match(/-?\d*\.?\d+/g) ?? []).map(Number);
    if (letter === 'H') v.forEach((q) => ((x = q), (x0 = Math.min(x0, x)), (x1 = Math.max(x1, x))));
    else if (letter === 'V') v.forEach((q) => ((y = q), (y0 = Math.min(y0, y)), (y1 = Math.max(y1, y))));
    else for (let i = 0; i + 1 < v.length; i += 2) {
      x = v[i]!;
      y = v[i + 1]!;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/** A figure as a cel: every shape has a black outline, a small one is only a line. */
function figure({ sheet, mood, own }: Ask): string {
  const line = Math.max(5, 8.4 / own);
  const black = silver(0.02);
  const edge = (w: number) => `stroke="${black}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
  return sheet.items.map((i) => {
    const paint = cel(mood, i.c, i.t);
    const [x, y] = i.via?.[0] ?? [0, 0];
    if (i.as === 'limb') {
      // A hose without an elbow: it bends all along its length.
      const [a, m, b] = i.via as [number, number][];
      const d = smooth([a!, [m![0] + (a![1] - b![1]) * 0.07, m![1] + (b![0] - a![0]) * 0.07], b!], false);
      const w = Math.max(26, i.w! * 0.56);
      return `<path d="${d}" fill="none" stroke="${black}" stroke-width="${w + line * 1.7}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${paint}" stroke-width="${w}" stroke-linecap="round"/>`;
    }
    if (i.as === 'hand') return `<g transform="translate(${x} ${y}) rotate(${-(i.turn ?? 0)})">${glove(line * 0.9, (i.turn ?? 0) >= 0 ? 1 : -1)}</g>`;
    if (i.as === 'shoe') return `<g transform="translate(${x} ${y + 6}) scale(1.5 1.42) translate(${-x} ${-y})"><path d="${i.d}" fill="${paint}" ${edge(line * 0.68)}/></g>`;
    if (i.as === 'eye') return `<ellipse cx="${x}" cy="${y + 2}" rx="24" ry="33" fill="${silver(0.99)}" ${edge(line * 0.6)}/>${pie(x + 2, y + 8, 13, 22)}`;
    if (i.as === 'white') return `<ellipse cx="${x}" cy="${y - 4}" rx="30" ry="43" fill="${silver(0.99)}" ${edge(line * 0.6)}/>`;
    if (i.as === 'pupil') return pie(x + 2, y, 11, 19);
    if (i.as === 'ball' || i.as === 'dot' || i.as === 'bead' || i.as === 'slit' || i.as === 'shine') {
      const b = bigBox(i.d);
      const [cx, cy, r] = [b.x + b.w / 2, b.y + b.h / 2, b.w / 2];
      const ball = (rx: number, ry: number) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${silver(0.99)}" ${edge(line * 0.75)}/>`;
      if (i.as === 'ball') return ball(r * 1.06, Math.max(b.h / 2, r) * 1.3);
      if (i.as === 'dot') return pie(cx, cy + 3, Math.max(r, 12) * 1.15, Math.max(b.h / 2, Math.max(r, 12) * 1.75));
      if (i.as === 'bead') return ball(r * 1.9, r * 2.7) + pie(cx, cy + r * 0.5, r * 1.05, r * 1.75);
      if (i.as === 'slit') return ball(Math.min(r, 58) * 0.9, Math.min(r, 58) * 1.2) + pie(cx, cy + 5, Math.min(r, 58) * 0.42, Math.min(r, 58) * 0.78);
      return '';
    }
    if (i.as === 'brow') return `<g transform="translate(0 -22)">${shape({ ...i, w: 11 }, black)}</g>`;
    if (i.w) return i.w > line * 2.2 ? shape({ ...i, w: i.w + line * 1.5 }, black) + shape(i, paint) : shape({ ...i, w: Math.max(i.w, line * 0.7) }, i.t > 0.7 ? paint : black);
    const box = bigBox(i.d);
    const small = Math.min(box.w, box.h) < line * 3.4;
    return shape(i, small && i.t < 0.4 ? black : paint, i.o !== undefined && i.o < 0.6 ? '' : ` ${edge(small ? line * 0.4 : line)}`);
  }).join('');
}

PAINTERS.toon = (ask) => {
  const { sheet, mood, g, own, size, seed, box } = ask;
  if (sheet.made) return { defs: '', body: g(figure(ask)) };
  const far = !!sheet.soft || (sheet.z ?? 0.5) < 0.3;
  // The set is painted with a brush: its blots go over every shape of a sheet, what is far has no edges at all.
  const area = `x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" filterUnits="userSpaceOnUse"`;
  const blur = far ? Math.max(0.6, Math.min(3.4, (0.34 - Math.min(0.3, sheet.z ?? 0.3)) * 9)) : 0.35;
  const defs = `<filter id="brush" ${area}><feGaussianBlur in="SourceGraphic" stdDeviation="${blur}" result="b"/><feTurbulence type="fractalNoise" baseFrequency="${size > 420 ? '0.0022 0.0042' : '0.005 0.009'}" numOctaves="3" seed="${seed}" result="n"/><feColorMatrix in="n" values="0 0 0 0 0.04  0 0 0 0 0.035  0 0 0 0 0.03  0 0 0 1.05 -0.46" result="blot"/><feComposite in="blot" in2="b" operator="in" result="dark"/>`
    + `<feColorMatrix in="n" values="0 0 0 0 1  0 0 0 0 0.98  0 0 0 0 0.93  0 0 0 -0.75 0.33" result="pale"/><feComposite in="pale" in2="b" operator="in" result="light"/><feMerge><feMergeNode in="b"/><feMergeNode in="dark"/><feMergeNode in="light"/></feMerge></filter>`;
  const line = Math.max(3, Math.min(6.4, 2.6 + size * 0.02)) / own;
  const body = sheet.items.map((i) => {
    const paint = far ? wash(mood, i.c, i.t) : silver(0.08 + 0.88 * Math.pow(luma(colour(mood, i.c, i.t)), 0.7));
    if (far) return shape(i, paint);
    if (i.w) return i.w > line * 3 ? shape({ ...i, w: i.w + line * 1.5 }, silver(0.03)) + shape(i, paint) : shape(i, i.t > 0.62 ? paint : silver(0.03));
    return shape(i, paint, i.o !== undefined && i.o < 0.6 ? '' : ` stroke="${silver(0.03)}" stroke-width="${line}" stroke-linejoin="round"`);
  }).join('');
  return { defs, body: `<g filter="url(#brush)">${g(body)}</g>` };
};

PAINTERS.pixel = PAINTERS.flat!;
PAINTERS.ascii = PAINTERS.flat!;

/** What a look adds to the whole frame: how many pictures a second it moves, its paper, its light. */
export const MANNER: Record<FlatId, {
  fps: number; back: (mood: Mood) => string; light: (mood: Mood) => string; rings: boolean; grain: number; edge: number;
  /** An old film: it shakes in the gate, flickers, has scratches and dust. */
  old?: boolean;
  /** People and things dance to the music: by how much they squash and stretch. */
  dance?: number;
  /** How strong the light of a lamp is here: ink and black lines would drown in it. Nothing: whole. */
  lamp?: number;
  /** A colour of the scene as this look has it: letters, snow, shadows. Nothing here: as it is. */
  tint?: (mood: Mood, c: string, t: number) => string;
}> = {
  ink: { fps: 30, back: () => '#F2ECDE', light: () => '#fffaf0', lamp: 0.5, rings: false, grain: 0.05, edge: 0.18 },
  riso: { fps: 30, back: (m) => INKS[m].paper, light: (m) => INKS[m].inks[2], rings: true, grain: 0.05, edge: 0 },
  pixel: { fps: 12, back: (m) => colour(m, 'cool', 0), light: (m) => colour(m, 'light', 0.7), rings: true, grain: 0, edge: 0 },
  papercut: { fps: 12, back: (m) => colour(m, 'cool', 0.2), light: (m) => colour(m, 'light', 0.75), rings: true, grain: 0.02, edge: 0.2 },
  glass: { fps: 30, back: () => '#0a090c', light: (m) => colour(m, 'light', 0.7), rings: false, grain: 0.03, edge: 0.45 },
  ascii: { fps: 10, back: () => '#000000', light: () => '#ffffff', rings: false, grain: 0, edge: 0 },
  toon: { fps: 12, back: () => '#0f0d0c', light: () => '#fff8ea', lamp: 0.55, rings: false, grain: 0.08, edge: 0.4, old: true, dance: 0.022, tint: (m, c, t) => silver(luma(colour(m, c, t))) },
};
