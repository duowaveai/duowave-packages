import React, { useLayoutEffect, useMemo, useRef } from 'react';
import { continueRender, delayRender } from 'remotion';
import { fonts as faces } from '../lib/fonts';
import { writing } from '../lib/writing';
import type { FlatId } from '../looks/info';
import { H, W, placeOf, sheetsOf, times } from './geometry.mjs';
import { rng } from './lines.mjs';
import { MANNER, PAINTS, colour, padOf, paintSheet, type Box, type Item, type Mood } from './paint';

// A scene drawn on a canvas: every sheet is painted once by the look and kept as a picture, a frame only lays the
// pictures one on another. Two looks are made from the whole frame instead: pixels and symbols.

export type SceneData = {
  id: string;
  mood: Mood;
  title?: unknown;
  about?: string;
  states: Record<string, { about: string; default: number; min?: number; max?: number }>;
  /** The world's point (fx, fy) stands in the middle of the frame, or at the height `cy` of it. */
  spots: Record<string, { about: string; fx: number; fy: number; s: number; cy?: number }>;
  texts?: Record<string, { about: string; default?: Record<string, string> | string }>;
  sheets: unknown[];
};

/** Where the world stands in the frame: world point (x, y) is at (x * s + tx, y * s + ty). */
export type View = { tx: number; ty: number; s: number };
export type Texts = Record<string, string | string[]>;

type Sheet = {
  id: string; group?: string; /** A person or a thing, not a part of the place. */ made?: boolean; z: number; blend?: string; o?: number; soft?: boolean; items: Item[];
  /** Before the eyes: stands in the frame itself, the camera does not move it (a letter to read). */
  front?: boolean;
  /** A sheet with writing: a look made of light on black keeps it dark. */
  paper?: boolean;
  base: number[]; box: Box; links: unknown[];
  light?: { at: [number, number]; r: number; c?: string; t?: number; o?: number; by?: string };
  shade?: { a: number; by?: string; inv?: boolean; c?: string; t?: number };
  particles?: { kind: string; n: number; box: [number, number, number, number]; c?: string; t?: number; speed?: number; size?: number; by?: string; seed?: number };
  text?: { key?: string; say?: string; at: [number, number]; size: number; font?: keyof typeof faces; c?: string; t?: number; align?: CanvasTextAlign; r?: number; w?: number; by?: string; weight?: number };
};

/** The camera on a point of the world, as in lib/stage Shot: the world's edge never comes into the frame. */
export function viewOf({ fx, fy, s, cy = 960 }: { fx: number; fy: number; s: number; cy?: number }): View {
  return { s, tx: Math.min(0, Math.max(W - W * s, W / 2 - fx * s)), ty: Math.min(0, Math.max(H - H * s, cy - fy * s)) };
}

const kept = new Map<string, HTMLCanvasElement | Promise<HTMLCanvasElement>>();
const hash = (text: string) => {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h * 33) ^ text.charCodeAt(i)) >>> 0;
  return `${h.toString(36)}${text.length}`;
};

async function pictureOf(svg: string, w: number, h: number): Promise<HTMLCanvasElement> {
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(w));
  canvas.height = Math.max(1, Math.ceil(h));
  canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function keep(key: string, make: () => Promise<HTMLCanvasElement>) {
  const have = kept.get(key);
  if (have) return have;
  const wait = make().then((canvas) => (kept.set(key, canvas), canvas));
  kept.set(key, wait);
  return wait;
}

/** The paper, the print, the glass of a look over the whole frame. */
const COVERS: Partial<Record<FlatId, { blend: GlobalCompositeOperation; svg: string; /** Of the whole frame: a card of the fork is without it. */ whole?: boolean }[]>> = {
  ink: [{ blend: 'multiply', svg: `<filter id="p" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.006 0.011" numOctaves="4" seed="3"/><feColorMatrix values="0 0 0 0 0.62  0 0 0 0 0.52  0 0 0 0 0.38  0 0 0 0.6 -0.2"/></filter><filter id="f" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.9 0.05" numOctaves="2" seed="11"/><feColorMatrix values="0 0 0 0 0.5  0 0 0 0 0.45  0 0 0 0 0.35  0 0 0 0.45 -0.18"/></filter><rect width="1080" height="1920" filter="url(#p)"/><rect width="1080" height="1920" filter="url(#f)" opacity="0.6"/>` }],
  riso: [{ blend: 'source-over', svg: `<filter id="g" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed="8"/><feColorMatrix values="0 0 0 0 0.96  0 0 0 0 0.93  0 0 0 0 0.88  0 0 0 1.5 -0.86"/></filter><filter id="s" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.002 0.09" numOctaves="2" seed="3"/><feColorMatrix values="0 0 0 0 0.96  0 0 0 0 0.93  0 0 0 0 0.88  0 0 0 0.9 -0.46"/></filter><rect width="1080" height="1920" filter="url(#g)" opacity="0.55"/><rect width="1080" height="1920" filter="url(#s)" opacity="0.3"/>` }],
  papercut: [{ blend: 'soft-light', svg: `<filter id="f" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.004 0.3" numOctaves="2" seed="12"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.5 -0.22"/></filter><rect width="1080" height="1920" filter="url(#f)" opacity="0.5"/>` }],
  // The window of the projector: round corners, a soft edge.
  toon: [{ blend: 'source-over', whole: true, svg: `<filter id="s" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="7"/></filter><path d="M-60 -60H1140V1980H-60ZM22 96V1824Q22 1898 96 1898H984Q1058 1898 1058 1824V96Q1058 22 984 22H96Q22 22 22 96Z" fill="#0b0908" fill-rule="evenodd" filter="url(#s)"/>` }],
};

const noise = () => keep('noise', async () => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const g = canvas.getContext('2d')!;
  const data = g.createImageData(256, 256);
  const r = rng(77);
  for (let i = 0; i < data.data.length; i += 4) {
    const v = Math.floor(r() * 255);
    data.data.set([v, v, v, 255], i);
  }
  g.putImageData(data, 0, 0);
  return canvas;
});

const VECTOR = new Set<FlatId>(['pixel', 'ascii']);

type Props = {
  scene: SceneData; look: FlatId; state: Record<string, number>; t: number; view: View;
  /** Frame size in pixels: the whole picture or a card of the fork. */
  w?: number; h?: number;
  /** The closest the camera comes to this scene: sheets are painted that fine. */
  close?: number;
  texts?: Texts; lang?: string; frame?: number;
  /** Without the frame's grain and dark edge: inside a card. */
  plain?: boolean;
  /** Seconds of a beat of the music: a cartoon dances to it. */
  step?: number;
};

export const SceneView: React.FC<Props> = ({ scene, look, state, t: now, view, w = W, h = H, close = 1.6, texts, lang = 'ru', frame = 0, plain, step = 0.5 }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const sheets = useMemo(() => sheetsOf(scene) as Sheet[], [scene]);
  const manner = MANNER[look];
  const t = Math.floor(now * manner.fps + 1e-6) / manner.fps;

  useLayoutEffect(() => {
    const canvas = ref.current!;
    const fine = Math.min(2.4, Math.max(1, close));
    const wants: { sheet: Sheet; key: string; k: number }[] = VECTOR.has(look) ? [] : sheets.filter((s) => s.items.length).map((sheet) => {
      // What lies soft and far needs no fineness; a large sheet is kept within reason: each is a picture in memory.
      const k = Math.min(sheet.soft ? 1.2 : fine, Math.sqrt((sheet.soft ? 3e6 : 5e6) / Math.max(1, (sheet.box.w + 92) * (sheet.box.h + 92))));
      return { sheet, k, key: `${look}|${scene.mood}|${k.toFixed(2)}|${hash(JSON.stringify([sheet.id, sheet.items, sheet.base]))}` };
    });
    const pictures = wants.map(({ sheet, key, k }) => keep(key, () => {
      const { svg, pad } = paintSheet(look, sheet, scene.mood, k);
      return pictureOf(svg, (sheet.box.w + pad * 2) * k, (sheet.box.h + pad * 2) * k);
    }));
    const covers = (COVERS[look] ?? []).map((one, i) => keep(`cover|${look}|${i}`, () => pictureOf(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1920" width="1080" height="1920">${one.svg}</svg>`, W, H)));
    const all = [...pictures, ...covers, noise()];
    const family = look === 'pixel' ? 'Press Start 2P' : look === 'ascii' ? 'IBM Plex Mono' : null;
    const draw = (ready: HTMLCanvasElement[]) => {
      const byId = new Map(wants.map((one, i) => [one.sheet.id, ready[i]!]));
      const paper = ready.slice(pictures.length, pictures.length + covers.length);
      drawFrame(canvas.getContext('2d', { willReadFrequently: VECTOR.has(look) })!, { scene, look, sheets, byId, covers: paper, grain: ready.at(-1)!, state, t, view, w, h, texts, lang, frame, plain, step });
    };
    const fontReady = !family || document.fonts.check(`700 20px "${family}"`, 'Дa');
    if (fontReady && all.every((one) => one instanceof HTMLCanvasElement)) {
      draw(all as HTMLCanvasElement[]);
      return;
    }
    const handle = delayRender(`scene ${scene.id}, ${look}`);
    Promise.all([Promise.all(all), family ? document.fonts.load(`700 20px "${family}"`, 'Дa') : null])
      .then(([ready]) => {
        draw(ready);
        continueRender(handle);
      })
      .catch((error) => {
        console.error(`scene ${scene.id}: ${error}`);
        continueRender(handle);
      });
  });

  return <canvas ref={ref} width={w} height={h} style={{ position: 'absolute', left: 0, top: 0, width: w, height: h }} />;
};

type Ask = {
  scene: SceneData; look: FlatId; sheets: Sheet[]; byId: Map<string, HTMLCanvasElement>; covers: HTMLCanvasElement[]; grain: HTMLCanvasElement;
  state: Record<string, number>; t: number; view: View; w: number; h: number; texts?: Texts; lang: string; frame: number; plain?: boolean; step: number;
};

const PARALLAX = 0.2;
/** A colour of the scene as the look has it: an old film has no colours. */
const paintIn = (look: FlatId, mood: Mood, c: string, t: number) => MANNER[look].tint?.(mood, c, t) ?? colour(mood, c, t);

function drawFrame(out: CanvasRenderingContext2D, ask: Ask) {
  const { look, scene, w, h } = ask;
  if (look === 'pixel') return pixels(out, ask);
  if (look === 'ascii') return symbols(out, ask);
  const manner = MANNER[look];
  out.setTransform(1, 0, 0, 1, 0, 0);
  out.globalAlpha = 1;
  out.globalCompositeOperation = 'source-over';
  out.fillStyle = manner.back(scene.mood);
  out.fillRect(0, 0, w, h);
  const old = manner.old && !ask.plain;
  compose(out, ask, [1, 0, 0, 1, ...(old ? weave(ask.frame) : [0, 0])], (g, sheet) => {
    const picture = ask.byId.get(sheet.id);
    const pad = padOf(look, sheet);
    if (picture) g.drawImage(picture, sheet.box.x - pad, sheet.box.y - pad, sheet.box.w + pad * 2, sheet.box.h + pad * 2);
  });
  out.setTransform(1, 0, 0, 1, 0, 0);
  (COVERS[look] ?? []).forEach((one, i) => {
    if (one.whole && ask.plain) return;
    out.globalAlpha = 1;
    out.globalCompositeOperation = one.blend;
    out.drawImage(ask.covers[i]!, 0, 0, W, H);
  });
  finish(out, ask, manner.grain, manner.edge);
  if (old) worn(out, ask);
}

/** An old film is drawn twelve times a second, whatever the film it is shown in. */
const picture = (frame: number) => Math.floor((frame * 12) / 30);
/** How it shakes in the gate: slowly from side to side, and once in a while a jump. */
function weave(frame: number): [number, number] {
  const n = picture(frame);
  const r = rng(n * 7919 + 5);
  return [2.4 * Math.sin(n * 0.53) + (r() - 0.5) * 1.6, 1.8 * Math.sin(n * 0.91 + 1) + (r() - 0.5) * 2.4 + (n % 47 === 31 ? 9 : 0)];
}
/** What the years did to it: the lamp trembles, dust and hairs jump by, a scratch runs down for a while. */
function worn(out: CanvasRenderingContext2D, { w, h, frame }: Ask) {
  const n = picture(frame);
  const r = rng(n * 977 + 13);
  out.setTransform(1, 0, 0, 1, 0, 0);
  out.globalCompositeOperation = 'source-over';
  // Three hundredths at most: more would be a flashing light, and that is bad for some people.
  out.globalAlpha = 0.03 * r();
  out.fillStyle = '#000';
  out.fillRect(0, 0, w, h);
  out.lineCap = 'round';
  const q = rng(Math.floor(n / 30) * 31 + 3);
  const [x, from, long] = [40 + q() * (w - 80), Math.floor(q() * 14), 6 + Math.floor(q() * 10)];
  if (n % 30 >= from && n % 30 < from + long) {
    const at = x + (r() - 0.5) * 5;
    out.globalAlpha = 0.34;
    out.strokeStyle = '#fff8ea';
    out.lineWidth = 1.8;
    out.beginPath();
    out.moveTo(at, 0);
    out.lineTo(at + (r() - 0.5) * 7, h);
    out.stroke();
  }
  for (let i = Math.floor(r() * r() * 8); i > 0; i--) {
    const [a, b, turn, size] = [r() * w, r() * h, r() * 6.28, 2 + r() * r() * 7];
    out.globalAlpha = 0.7;
    out.fillStyle = out.strokeStyle = r() > 0.35 ? '#0b0908' : '#fff8ea';
    out.beginPath();
    if (r() > 0.82) {
      out.lineWidth = 2;
      out.moveTo(a, b);
      out.quadraticCurveTo(a + 34 * Math.cos(turn), b + 34 * Math.sin(turn), a + 30 * Math.cos(turn + 1.1), b + 52 * Math.sin(turn + 1.1));
      out.stroke();
    } else {
      out.ellipse(a, b, size, size * (0.45 + r() * 0.5), turn, 0, 7);
      out.fill();
    }
  }
  out.globalAlpha = 1;
}

function finish(out: CanvasRenderingContext2D, { w, h, frame, grain, plain }: Ask, noisy: number, edge: number) {
  if (plain) return;
  out.setTransform(1, 0, 0, 1, 0, 0);
  if (edge > 0) {
    const g = out.createRadialGradient(w / 2, h * 0.46, h * 0.3, w / 2, h * 0.48, h * 0.62);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, `rgba(0,0,0,${edge})`);
    out.globalAlpha = 1;
    out.globalCompositeOperation = 'source-over';
    out.fillStyle = g;
    out.fillRect(0, 0, w, h);
  }
  if (noisy > 0) {
    const r = rng(Math.floor(frame / 2) + 1);
    out.globalCompositeOperation = 'overlay';
    out.globalAlpha = noisy * 2;
    const p = out.createPattern(grain, 'repeat')!;
    p.setTransform(new DOMMatrix([1.5, 0, 0, 1.5, -r() * 256, -r() * 256]));
    out.fillStyle = p;
    out.fillRect(0, 0, w, h);
    out.globalAlpha = 1;
    out.globalCompositeOperation = 'source-over';
  }
}

/** Lay the sheets: `scale` is the canvas's own (a small one for pixels), `put` draws a sheet's shapes. */
function compose(g: CanvasRenderingContext2D, ask: Ask, scale: number[], put: (g: CanvasRenderingContext2D, sheet: Sheet) => void, words = true) {
  const { sheets, state, t, view, w, h, look, scene } = ask;
  const cx = (w / 2 - view.tx) / view.s;
  const cy = (h / 2 - view.ty) / view.s;
  const world = times(scale, [view.s, 0, 0, view.s, view.tx, view.ty]);
  const manner = MANNER[look];
  for (const sheet of sheets) {
    const { m, a } = placeOf(sheet, state, t) as { m: number[]; a: number };
    if (a <= 0.004) continue;
    const depth = sheet.z - 0.5;
    const [px, py] = w === W ? [(W / 2 - cx) * depth * PARALLAX, (H / 2 - cy) * depth * PARALLAX * 0.5] : [0, 0];
    // The cartoon dances: on the beat everybody sinks into the knees, between the beats stretches up.
    const down = sheet.made && manner.dance ? manner.dance * Math.cos((2 * Math.PI * t) / ask.step) : 0;
    const [fx, fy] = (sheet.links[0] as { pivot: [number, number] } | undefined)?.pivot ?? [0, 0];
    const own = down ? times(m, [1 + down * 0.7, 0, 0, 1 - down, -fx * down * 0.7, fy * down]) : m;
    const place = sheet.front ? times(times(scale, [w / W, 0, 0, w / W, 0, (h - (H * w) / W) / 2]), own) : times(times(world, [1, 0, 0, 1, px, py]), own);
    g.setTransform(...(place as [number, number, number, number, number, number]));
    g.globalAlpha = a;
    g.globalCompositeOperation = (sheet.blend as GlobalCompositeOperation) ?? 'source-over';
    if (sheet.shade) {
      const { a: strength, by, inv, c = 'cool', t: tone = 0.06 } = sheet.shade;
      const v = by ? Math.max(0, Math.min(1, state[by] ?? 0)) : 1;
      g.setTransform(1, 0, 0, 1, 0, 0);
      // Ink is grey already: a full shade would leave nothing of the paper.
      g.globalAlpha = strength * (look === 'ink' ? 0.55 : 1) * (inv ? 1 - v : v) * a;
      g.globalCompositeOperation = 'multiply';
      g.fillStyle = look === 'ink' ? '#6d665c' : paintIn(look, scene.mood, c, tone);
      if (g.globalAlpha > 0.004) g.fillRect(0, 0, g.canvas.width, g.canvas.height);
      continue;
    }
    if (sheet.light) {
      const { at: [x, y], r, c = 'light', t: tone, o = 0.5, by } = sheet.light;
      const v = by ? Math.max(0, Math.min(1.4, state[by] ?? 0)) : 1;
      if (v <= 0.01) continue;
      const paint = tone === undefined && c === 'light' ? manner.light(scene.mood) : paintIn(look, scene.mood, c, tone ?? 0.6);
      g.globalAlpha = Math.min(1, o * v * a * (manner.lamp ?? 1));
      g.globalCompositeOperation = look === 'ink' ? 'source-over' : look === 'riso' ? 'overlay' : 'screen';
      if (manner.rings && look !== 'pixel') {
        g.fillStyle = paint;
        for (const [k, q] of [[1, 0.13], [0.82, 0.15], [0.64, 0.17], [0.46, 0.2], [0.28, 0.24]] as const) {
          g.globalAlpha = Math.min(1, o * v * a * q);
          g.beginPath();
          g.arc(x, y, r * k * (1 + 0.012 * Math.sin(t * 5 + k * 9)), 0, 7);
          g.fill();
        }
      } else {
        const glow = g.createRadialGradient(x, y, 0, x, y, r);
        glow.addColorStop(0, paint);
        glow.addColorStop(0.35, `${paint}8c`);
        glow.addColorStop(1, `${paint}00`);
        g.fillStyle = glow;
        g.fillRect(x - r, y - r, r * 2, r * 2);
      }
      continue;
    }
    if (sheet.particles) {
      particles(g, sheet.particles, ask);
      continue;
    }
    if (sheet.text) {
      if (words) lettering(g, sheet.text, ask);
      continue;
    }
    put(g, sheet);
  }
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
}

function lettering(g: CanvasRenderingContext2D, text: NonNullable<Sheet['text']>, { scene, state, texts, lang, look }: Ask) {
  const own = text.key ? texts?.[text.key] ?? scene.texts?.[text.key]?.default : text.say;
  let say = typeof own === 'object' && own && !Array.isArray(own) ? (own as Record<string, string>)[lang] ?? (own as Record<string, string>).en ?? '' : own;
  if (Array.isArray(say)) say = say[Math.max(0, Math.min(say.length - 1, Math.round(state[text.by ?? ''] ?? 0)))] ?? '';
  if (!say) return;
  const { dir, fonts, own: letters, tall } = writing(lang);
  const face = look === 'pixel' ? 'pixel' : look === 'ascii' ? 'mono' : text.font ?? 'display';
  const lines = String(say).split('\n');
  const font = (size: number) => (g.font = `${text.weight ?? 800} ${size}px ${fonts[face]}`);
  g.save();
  g.translate(text.at[0], text.at[1]);
  g.rotate(((text.r ?? 0) * Math.PI) / 180);
  g.direction = dir;
  // The paper is as wide as it is: longer words are written smaller, and pressed together only at the very end.
  let size = text.size * (face === 'pixel' && letters ? 0.72 : 1) * (tall > 1.5 ? 0.86 : 1);
  font(size);
  const widest = Math.max(...lines.map((line) => g.measureText(line).width));
  if (text.w && widest > text.w) font((size *= Math.max(0.62, text.w / widest)));
  const align = text.align ?? 'center';
  g.textAlign = dir === 'rtl' && align === 'left' && text.w ? 'right' : align;
  const edge = dir === 'rtl' && align === 'left' && text.w ? text.w : 0;
  g.textBaseline = 'middle';
  const shines = (text.t ?? 0.95) >= ((text.c ?? 'light') === 'light' ? 0.4 : 0.6);
  g.fillStyle = look === 'ascii' ? '#dff4ff' : look === 'ink' ? (shines ? '#F2ECDE' : text.c === 'accent' ? '#8f2016' : '#1b1a18') : paintIn(look, scene.mood, text.c ?? 'light', text.t ?? 0.95);
  const step = size * 1.14 * Math.min(1.5, tall);
  lines.forEach((line, i) => g.fillText(line, edge, (i - (lines.length - 1) / 2) * step, text.w));
  g.restore();
}

function particles(g: CanvasRenderingContext2D, p: NonNullable<Sheet['particles']>, { scene, look, state, t }: Ask) {
  const on = p.by ? Math.max(0, Math.min(1, state[p.by] ?? 0)) : 1;
  if (on <= 0.01) return;
  const [bx, by, bw, bh] = p.box;
  const r = rng(p.seed ?? 11);
  const paint = look === 'ink' && (p.t ?? 0.9) > 0.55 ? '#F2ECDE' : paintIn(look, scene.mood, p.c ?? 'cool', p.t ?? 0.95);
  const alpha = g.globalAlpha;
  const size = p.size ?? 1;
  const speed = p.speed ?? 1;
  g.save();
  // Steam and sparks fade by themselves: an edge would cut them by a line.
  if (p.kind !== 'steam' && p.kind !== 'sparks') {
    g.beginPath();
    g.rect(bx, by, bw, bh);
    g.clip();
  }
  g.fillStyle = paint;
  g.strokeStyle = paint;
  g.lineCap = 'round';
  const count = Math.round(p.n * on);
  for (let i = 0; i < count; i++) {
    const [a, b, c, d] = [r(), r(), r(), r()];
    const loop = (v: number, n: number) => ((v % n) + n) % n;
    g.globalAlpha = alpha;
    if (p.kind === 'snow') {
      const x = bx + loop(a * bw + Math.sin(t * 1.2 + d * 6.28) * (10 + c * 26), bw);
      const y = by + loop(b * bh + (60 + c * 120) * speed * t, bh);
      const s = (2.4 + c * 6) * size;
      if (look === 'papercut') {
        g.save();
        g.translate(x, y);
        g.rotate(0.78 + t * 0.6 * (d - 0.5));
        g.fillRect(-s, -s, s * 2, s * 2);
        g.restore();
      } else {
        g.beginPath();
        g.arc(x, y, s, 0, 7);
        g.fill();
      }
    } else if (p.kind === 'rain') {
      const v = (1300 + c * 700) * speed;
      const x = bx + loop(a * bw - v * 0.12 * t, bw);
      const y = by + loop(b * bh + v * t, bh);
      g.globalAlpha = alpha * (0.35 + c * 0.4);
      g.lineWidth = 2.4 * size;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + 8, y - 58 * size);
      g.stroke();
    } else if (p.kind === 'streaks') {
      const v = (1500 + c * 1900) * speed;
      const x = bx + loop(a * (bw + 500) - v * t, bw + 500) - 250;
      const len = (90 + d * 260) * size;
      g.globalAlpha = alpha * (0.4 + 0.6 * c);
      g.lineWidth = (3 + d * 7) * size;
      g.beginPath();
      g.moveTo(x, by + b * bh);
      g.lineTo(x + len, by + b * bh);
      g.stroke();
    } else if (p.kind === 'stars') {
      g.globalAlpha = alpha * (0.45 + 0.55 * Math.abs(Math.sin(t * (0.4 + c) + d * 6.28)));
      g.beginPath();
      g.arc(bx + a * bw, by + b * bh, (1.4 + c * c * 4) * size, 0, 7);
      g.fill();
    } else if (p.kind === 'sparks') {
      const life = loop(t * (0.4 + c * 0.7) * speed + d, 1);
      g.globalAlpha = alpha * (1 - life);
      g.beginPath();
      g.arc(bx + a * bw + Math.sin(t * 3 + d * 9) * 20 * life, by + bh * (1 - life * (0.5 + b * 0.5)), (2 + c * 4) * size, 0, 7);
      g.fill();
    } else if (p.kind === 'steam') {
      const life = loop(t * (0.18 + c * 0.2) * speed + d, 1);
      g.globalAlpha = alpha * 0.3 * Math.sin(life * Math.PI);
      g.beginPath();
      g.arc(bx + bw * (0.3 + a * 0.4) + Math.sin(t + d * 7) * bw * 0.2 * life, by + bh * (1 - life), (14 + 46 * life) * size, 0, 7);
      g.fill();
    } else if (p.kind === 'leaves') {
      const x = bx + loop(a * bw + (30 + c * 60) * speed * t, bw);
      const y = by + loop(b * bh + (40 + d * 70) * speed * t, bh);
      g.save();
      g.translate(x, y);
      g.rotate(t * (0.6 + c) + d * 6);
      g.beginPath();
      g.ellipse(0, 0, 13 * size, 5.5 * size, 0, 0, 7);
      g.fill();
      g.restore();
    } else {
      const x = bx + loop(a * bw + Math.sin(t * 0.4 + d * 6.28) * 30 + 6 * t, bw);
      const y = by + loop(b * bh - 9 * speed * t, bh);
      g.globalAlpha = alpha * (0.2 + 0.5 * Math.abs(Math.sin(t * 0.5 + c * 6.28)));
      g.beginPath();
      g.arc(x, y, (1.6 + c * 3) * size, 0, 7);
      g.fill();
    }
  }
  g.restore();
}

// ——— Shapes without a picture: for the two looks made from the whole frame ———

const paths = new Map<string, Path2D>();
const pathFor = (d: string) => {
  let p = paths.get(d);
  if (!p) paths.set(d, (p = new Path2D(d)));
  return p;
};

function flat(g: CanvasRenderingContext2D, sheet: Sheet, paint: (item: Item, sheet: Sheet) => string, outline?: { paint: string; w: number }) {
  const alpha = g.globalAlpha;
  g.transform(...(sheet.base as [number, number, number, number, number, number]));
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const own = Math.abs(sheet.base[0]!);
  const each = (item: Item, work: () => void) => {
    g.save();
    if (item.at) g.translate(...item.at);
    work();
    g.restore();
  };
  if (outline) {
    g.strokeStyle = outline.paint;
    for (const item of sheet.items) if ((item.o ?? 1) > 0.7) each(item, () => {
      g.lineWidth = (item.w ?? 0) + (outline.w * 2) / own;
      g.stroke(pathFor(item.d));
    });
  }
  for (const item of sheet.items) each(item, () => {
    g.globalAlpha = alpha * (item.o ?? 1);
    if (item.w) {
      g.strokeStyle = paint(item, sheet);
      g.lineWidth = item.w;
      g.stroke(pathFor(item.d));
    } else {
      g.fillStyle = paint(item, sheet);
      g.fill(pathFor(item.d), item.rule);
    }
  });
}

let small: HTMLCanvasElement | null = null;
const smallOne = (w: number, h: number) => {
  small ??= document.createElement('canvas');
  if (small.width !== w || small.height !== h) [small.width, small.height] = [w, h];
  return small.getContext('2d', { willReadFrequently: true })!;
};

// ——— Pixels: a small frame, few colours, the ones between as a chessboard ———

const PX = 6;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16 - 0.5);
const tables = new Map<Mood, { pal: number[][]; lut: Uint8Array }>();

function tableOf(mood: Mood) {
  let one = tables.get(mood);
  if (one) return one;
  const pick: Record<string, number[]> = { cool: [0, 1, 2, 3, 4, 5], warm: [1, 2, 3, 4, 5], leaf: [1, 2, 3, 4], accent: [1, 2, 3], light: [1, 2, 3, 4], grey: [0, 2, 3, 5] };
  const pal = Object.entries(pick).flatMap(([f, list]) => list.map((i) => PAINTS[mood][f]![i]!)).map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
  const lut = new Uint8Array(32 ** 3);
  for (let r = 0; r < 32; r++) for (let g = 0; g < 32; g++) for (let b = 0; b < 32; b++) {
    let [best, at] = [Infinity, 0];
    pal.forEach(([pr, pg, pb], i) => {
      const d = (pr! - r * 8.22) ** 2 * 0.9 + (pg! - g * 8.22) ** 2 * 1.4 + (pb! - b * 8.22) ** 2 * 0.7;
      if (d < best) [best, at] = [d, i];
    });
    lut[(r << 10) | (g << 5) | b] = at;
  }
  one = { pal, lut };
  tables.set(mood, one);
  return one;
}

function pixels(out: CanvasRenderingContext2D, ask: Ask) {
  const { w, h, scene } = ask;
  const [cw, ch] = [Math.ceil(w / PX), Math.ceil(h / PX)];
  const g = smallOne(cw, ch);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  g.fillStyle = MANNER.pixel.back(scene.mood);
  g.fillRect(0, 0, cw, ch);
  const dark = colour(scene.mood, 'cool', 0);
  compose(g, ask, [1 / PX, 0, 0, 1 / PX, 0, 0], (c, sheet) => flat(c, sheet, (i) => colour(scene.mood, i.c, i.t), sheet.group && sheet.z > 0.3 && !sheet.soft ? { paint: dark, w: PX / ask.view.s } : undefined), false);
  const image = g.getImageData(0, 0, cw, ch);
  const { pal, lut } = tableOf(scene.mood);
  const data = image.data;
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const i = (y * cw + x) * 4;
    const n = BAYER[(y % 4) * 4 + (x % 4)]! * 20;
    const q = (v: number) => Math.max(0, Math.min(31, (v + n) / 8.22 + 0.5)) | 0;
    const c = pal[lut[(q(data[i]!) << 10) | (q(data[i + 1]!) << 5) | q(data[i + 2]!)]!]!;
    data[i] = c[0]!;
    data[i + 1] = c[1]!;
    data[i + 2] = c[2]!;
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.putImageData(image, 0, 0);
  out.setTransform(1, 0, 0, 1, 0, 0);
  out.globalAlpha = 1;
  out.globalCompositeOperation = 'source-over';
  out.imageSmoothingEnabled = false;
  out.drawImage(g.canvas, 0, 0, cw * PX, ch * PX);
  wordsOver(out, ask);
}

// ——— Symbols: the frame as letters of a terminal, chosen by lightness, edges by their direction ———

const CELL = { w: 11, h: 20 };
const RAMP = ' .`\':-~=+*xoX#%@';
let atlas: { canvas: HTMLCanvasElement; index: Map<string, number> } | null = null;
const LEVELS = [0.38, 0.62, 0.84, 1];
const INKS_ASCII = ['#ffb000', '#dff4ff'];

function atlasOf() {
  if (atlas) return atlas;
  const chars = [...new Set([...RAMP, '/', '\\', '|', '_', '-'])];
  const canvas = document.createElement('canvas');
  const [aw, ah] = [CELL.w + 8, CELL.h + 8];
  canvas.width = chars.length * aw;
  canvas.height = LEVELS.length * INKS_ASCII.length * ah;
  const g = canvas.getContext('2d')!;
  g.font = `700 ${CELL.h * 0.92}px ${faces.mono}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  INKS_ASCII.forEach((ink, k) => LEVELS.forEach((level, l) => chars.forEach((char, i) => {
    g.save();
    g.beginPath();
    g.rect(i * aw, (k * LEVELS.length + l) * ah, aw, ah);
    g.clip();
    g.globalAlpha = level;
    g.shadowColor = k ? 'rgba(190,230,255,.9)' : 'rgba(255,140,0,.8)';
    g.shadowBlur = l > 1 ? 7 : 3;
    g.fillStyle = ink;
    g.fillText(char, i * aw + aw / 2, (k * LEVELS.length + l) * ah + ah / 2);
    g.restore();
  })));
  atlas = { canvas, index: new Map(chars.map((c, i) => [c, i])) };
  return atlas;
}

function symbols(out: CanvasRenderingContext2D, ask: Ask) {
  const { w, h, scene, t } = ask;
  const [cols, rows] = [Math.ceil(w / CELL.w), Math.ceil(h / CELL.h)];
  const g = smallOne(cols * 2, rows * 2);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  g.fillStyle = 'rgb(0,0,0)';
  g.fillRect(0, 0, g.canvas.width, g.canvas.height);
  // Light letters on black: what lies far behind goes dim, or a sunny day would be one bright wall.
  const tone = (i: Item, sheet: Sheet) => {
    const hexed = colour(scene.mood, i.c, i.t);
    const [r, q, b] = [1, 3, 5].map((k) => parseInt(hexed.slice(k, k + 2), 16)) as [number, number, number];
    const far = sheet.group && sheet.z >= 0.3 ? 1 : sheet.soft ? 0.3 : sheet.z < 0.3 ? 0.55 : 0.8;
    const l = Math.round((0.3 * r + 0.59 * q + 0.11 * b) * far);
    return `rgb(${l},${!sheet.soft && (i.c === 'light' || i.c === 'accent') ? 255 : 0},0)`;
  };
  compose(g, ask, [2 / CELL.w, 0, 0, 2 / CELL.h, 0, 0], (c, sheet) => (sheet.paper
    ? flat(c, sheet, () => 'rgb(8,0,0)', { paint: 'rgb(235,255,0)', w: 9 })
    : flat(c, sheet, tone, sheet.group && !sheet.soft ? { paint: 'rgb(0,0,0)', w: 13 / ask.view.s } : undefined)), false);
  const data = g.getImageData(0, 0, cols * 2, rows * 2).data;
  const L = new Float32Array(cols * rows);
  const M = new Float32Array(cols * rows);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    let [l, m] = [0, 0];
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
      const i = ((y * 2 + dy) * cols * 2 + x * 2 + dx) * 4;
      l += data[i]!;
      m += data[i + 1]!;
    }
    L[y * cols + x] = l / 1020;
    M[y * cols + x] = m / 1020;
  }
  const { canvas, index } = atlasOf();
  const [aw, ah] = [CELL.w + 8, CELL.h + 8];
  out.setTransform(1, 0, 0, 1, 0, 0);
  out.globalAlpha = 1;
  out.globalCompositeOperation = 'source-over';
  out.fillStyle = '#0d0803';
  out.fillRect(0, 0, w, h);
  out.globalCompositeOperation = 'lighter';
  const flick = rng(Math.floor(t * 10) + 3);
  const at = (x: number, y: number) => L[Math.max(0, Math.min(rows - 1, y)) * cols + Math.max(0, Math.min(cols - 1, x))]!;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const l = at(x, y);
    const gx = at(x + 1, y) - at(x - 1, y) + 0.5 * (at(x + 1, y + 1) - at(x - 1, y + 1) + at(x + 1, y - 1) - at(x - 1, y - 1));
    const gy = at(x, y + 1) - at(x, y - 1) + 0.5 * (at(x + 1, y + 1) - at(x + 1, y - 1) + at(x - 1, y + 1) - at(x - 1, y - 1));
    const force = Math.hypot(gx, gy);
    let char: string;
    let level: number;
    if (force > 0.3 && l > 0.05) {
      const angle = (Math.atan2(gy * 1.8, gx) * 180) / Math.PI;
      const a = ((angle % 180) + 180) % 180;
      char = a < 22 || a > 158 ? '|' : a < 68 ? '/' : a < 112 ? (gy > 0 ? '_' : '-') : '\\';
      level = Math.min(3, Math.floor(Math.max(l, force * 0.7) * 4.6));
    } else {
      const v = Math.pow(l, 0.8) + (flick() - 0.5) * 0.03;
      char = RAMP[Math.max(0, Math.min(RAMP.length - 1, Math.floor(v * RAMP.length)))]!;
      level = Math.min(3, Math.floor(v * 4.4));
    }
    if (char === ' ' || level < 0) continue;
    const k = M[y * cols + x]! > 0.45 ? 1 : 0;
    out.drawImage(canvas, index.get(char)! * aw, (k * LEVELS.length + level) * ah, aw, ah, x * CELL.w - 4, y * CELL.h - 4, aw, ah);
  }
  out.globalCompositeOperation = 'source-over';
  wordsOver(out, ask);
  if (ask.plain) return;
  out.fillStyle = 'rgba(0,0,0,.2)';
  for (let y = 3; y < h; y += 6) out.fillRect(0, y, w, 2);
  finish(out, ask, 0, 0.55);
}

/** Letters over the finished frame: on a small one nobody could read them. */
function wordsOver(out: CanvasRenderingContext2D, ask: Ask) {
  const own = { ...ask, sheets: ask.sheets.filter((s) => s.text) };
  if (!own.sheets.length) return;
  compose(out, own, [1, 0, 0, 1, 0, 0], () => {}, true);
}
