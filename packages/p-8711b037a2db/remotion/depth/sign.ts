// Words on things: a note, a number on a door, a board of lamps. Drawn on a canvas by the same rules as in the flat looks,
// so that every language has its own letters and its own side to begin from.

import * as THREE from 'three';
import { writing } from '../lib/writing';
import type { DepthLook } from './looks';
import type { Body } from './shapes';

export type Say = { lang: string; texts?: Record<string, string | string[]>; own?: Record<string, { default?: Record<string, string> | string }> };

/** The pictures of a sheet: one, or as many as its list of words has lines. */
export function sign(gl: THREE.WebGLRenderer, body: Body, { lang, texts, own }: Say, look: DepthLook): THREE.CanvasTexture[] {
  const key = String(body.say);
  const said = texts?.[key] ?? own?.[key]?.default ?? key;
  const value = typeof said === 'object' && !Array.isArray(said) ? said[lang] ?? said.en ?? '' : said;
  return (Array.isArray(value) ? value : [value]).map((one) => {
    const { dir, fonts, tall } = writing(lang);
    const [w = 1, h = 1] = body.size ?? [];
    const k = Math.min(1600 / Math.max(w, h), 3200);
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [Math.round(w * k), Math.round(h * k)];
    const g = canvas.getContext('2d')!;
    g.fillStyle = `#${look.colour(body.c ?? '#f2ecdc').getHexString()}`;
    g.fillRect(0, 0, canvas.width, canvas.height);
    if (body.line) {
      g.strokeStyle = 'rgba(70,96,150,.35)';
      g.lineWidth = Math.max(1, 0.0006 * k);
      for (let y = body.line; y < h; y += body.line) { g.beginPath(); g.moveTo(0, y * k); g.lineTo(canvas.width, y * k); g.stroke(); }
    }
    const lines = String(one).split('\n');
    const face = fonts[(body.font ?? 'display') as keyof typeof fonts] ?? fonts.display;
    const room = 1 - (body.pad ?? 0.1) * 2;
    const font = (size: number) => (g.font = `${body.font === 'hand' ? 600 : 800} ${size}px ${face}`);
    let size = Math.min((canvas.height * room) / (lines.length * 1.14 * Math.min(1.5, tall)), canvas.height * 0.62);
    font(size);
    const widest = Math.max(...lines.map((line) => g.measureText(line).width));
    if (widest > canvas.width * room) font((size *= (canvas.width * room) / widest));
    g.direction = dir;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = body.ink ?? '#22201d';
    const step = size * 1.14 * Math.min(1.5, tall);
    lines.forEach((line, i) => g.fillText(line, canvas.width / 2, canvas.height / 2 + (i - (lines.length - 1) / 2) * step));
    if (body.lamps) dots(g, canvas, (body.lamps as number) * k);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
    return texture;
  });
}

/** A board of small lamps: the words are left only where a lamp stands. */
function dots(g: CanvasRenderingContext2D, canvas: HTMLCanvasElement, step: number) {
  const [w, h] = [Math.max(1, Math.round(canvas.width / step)), Math.max(1, Math.round(canvas.height / step))];
  const small = document.createElement('canvas');
  [small.width, small.height] = [w, h];
  const s = small.getContext('2d', { willReadFrequently: true })!;
  s.imageSmoothingQuality = 'high';
  s.drawImage(canvas, 0, 0, w, h);
  const { data } = s.getImageData(0, 0, w, h);
  g.fillStyle = '#050505';
  g.fillRect(0, 0, canvas.width, canvas.height);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const [r, gr, b] = [data[(y * w + x) * 4]!, data[(y * w + x) * 4 + 1]!, data[(y * w + x) * 4 + 2]!];
    const lit = Math.max(r, gr, b) > 96;
    g.fillStyle = lit ? `rgb(${r},${gr},${b})` : '#15120f';
    g.beginPath();
    g.arc((x + 0.5) * step, (y + 0.5) * step, step * 0.4, 0, 7);
    g.fill();
  }
}
