// What things are made of. Every stuff is a few lines of a shader that says for a point of its tile: the colour (a grey
// the thing's own colour is laid over), how rough it is, how high, in metres, and whether it is metal. The card draws the tiles once at
// the start of a page, so no pictures are downloaded and a new stuff costs nothing.

import * as THREE from 'three';
import { pass } from './film';

type Recipe = {
  /** The side of the tile in metres. */
  tile: number;
  /** GLSL: fills `c` (vec3), `r` (rough), `h` (high, metres), `m` (metal) for the point `p`, 0..1 across the tile. */
  made: string;
  metal?: boolean;
  /** The mean brightness: how much light comes back from it to the room. */
  mean?: number;
};

const NOISE = /* glsl */ `
float h1(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float vn(vec2 p, vec2 per) { vec2 i = floor(p), f = p - i; f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(h1(mod(i, per)), h1(mod(i + vec2(1, 0), per)), f.x), mix(h1(mod(i + vec2(0, 1), per)), h1(mod(i + vec2(1, 1), per)), f.x), f.y); }
/* p is 0..1 across the tile, n the cells of the first octave: the tile has no seam */
float fb(vec2 p, vec2 n, int oct) { float s = 0.0, a = 0.5, w = 0.0; for (int i = 0; i < 7; i++) { if (i >= oct) break; s += a * vn(p * n + float(i) * 17.0, n); w += a; a *= 0.5; n *= 2.0; } return s / w; }
float fb(vec2 p, float n, int oct) { return fb(p, vec2(n), oct); }
/* nearest stone: x distance to it, y to the edge between two, zw its number */
vec4 cell(vec2 p, vec2 n) { p *= n; vec2 i = floor(p), f = p - i, best = vec2(0); float a = 9.0, b = 9.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), o = h2(mod(i + g, n)), d = g + o - f; float l = dot(d, d); if (l < a) { b = a; a = l; best = mod(i + g, n); } else if (l < b) b = l; }
  return vec4(sqrt(a), sqrt(b) - sqrt(a), best); }
float grid(vec2 q, vec2 half_, float soft) { vec2 d = abs(q) - half_; return smoothstep(soft, -soft, max(d.x, d.y)); }
`;

const RECIPES: Record<string, Recipe> = {
  // Oil paint over plaster, as the lower half of a stairwell is painted.
  paint: { tile: 2, made: 'float a = fb(p, 6.0, 5), b = fb(p, 150.0, 2); float scr = smoothstep(0.72, 0.9, fb(p + a * 0.05, vec2(40.0, 5.0), 4)); c = vec3(0.86 + 0.16 * (a - 0.5) - 0.12 * scr); r = 0.34 + 0.3 * a + 0.2 * scr; h = 0.0022 * a + 0.00022 * b;' },
  // Whitewash: chalky, with the marks of the brush and thin cracks.
  wash: { tile: 2, made: 'float a = fb(p, 4.0, 6), b = fb(p, vec2(90.0, 14.0), 3); vec4 k = cell(p + 0.11 * vec2(fb(p, 8.0, 5), fb(p + 0.5, 8.0, 5)), vec2(3.0)); float cr = smoothstep(0.008, 0.0, k.y) * smoothstep(0.5, 0.66, fb(p + 0.21, 4.0, 3)); c = vec3(0.92 + 0.12 * (a - 0.5) + 0.05 * (b - 0.5) - 0.4 * cr) * mix(vec3(1.0), vec3(1.0, 0.97, 0.91), a); r = 0.93; h = 0.003 * a + 0.0004 * b - 0.0012 * cr;' },
  concrete: { tile: 2, made: 'float a = fb(p, 5.0, 6), b = fb(p, 60.0, 4); vec4 k = cell(p, vec2(60.0)); float pit = smoothstep(0.16, 0.06, k.x) * step(0.8, h1(k.zw)); c = vec3(0.78 + 0.26 * (a - 0.5) + 0.12 * (b - 0.5) - 0.3 * pit); r = 0.88 - 0.1 * a; h = 0.0022 * a + 0.0007 * b - 0.002 * pit;' },
  // Stone crumbs in cement, ground flat: steps and landings.
  terrazzo: { tile: 1, made: 'vec4 k = cell(p, vec2(120.0)), q = cell(p + 0.37, vec2(260.0)); float s = smoothstep(0.03, 0.12, k.y) * step(0.5, h1(k.zw)), t = smoothstep(0.03, 0.14, q.y) * step(0.4, h1(q.zw + 3.0)); vec3 st = mix(vec3(0.5, 0.46, 0.42), vec3(0.98, 0.94, 0.88), h1(k.zw + 9.0)); vec3 st2 = mix(vec3(0.5), vec3(0.92), h1(q.zw + 5.0)); float w = fb(p, 3.0, 5); c = mix(mix(vec3(0.66, 0.64, 0.6), st2, t * 0.8), st, s) * (0.86 + 0.28 * w); r = 0.36 + 0.4 * w; h = 0.0004 * s + 0.0008 * w;' },
  // Small floor tiles, ten to a metre, one darker than the next.
  tiles: { tile: 1, made: 'vec2 q = p * 10.0, i = floor(q), f = fract(q) - 0.5; float in_ = grid(f, vec2(0.478), 0.012), n = h1(i), w = fb(p, 4.0, 5); float two = mod(i.x + i.y, 2.0); c = mix(vec3(0.36, 0.34, 0.31), vec3(mix(0.96, 0.62, two)) * (0.9 + 0.2 * n) * (0.88 + 0.22 * w), in_); r = mix(0.95, 0.22 + 0.34 * w, in_); vec2 tl = h2(i) - 0.5; h = in_ * (0.0016 + dot(f, tl) * 0.0022) + 0.0002 * fb(p, 90.0, 2);' },
  // One large plain tile, for a kitchen wall.
  glaze: { tile: 1.2, made: 'vec2 q = p * 8.0, i = floor(q), f = fract(q) - 0.5; float in_ = grid(f, vec2(0.484), 0.01), w = fb(p, 5.0, 4); c = mix(vec3(0.55, 0.52, 0.48), vec3(0.94 + 0.05 * h1(i)), in_); r = mix(0.9, 0.1 + 0.1 * w, in_); vec2 tl = h2(i + 4.0) - 0.5; h = in_ * (0.0012 + dot(f, tl) * 0.0016) + 0.0004 * fb(p, 24.0, 2);' },
  brick: { tile: 1, made: 'vec2 q = p * vec2(4.0, 13.0); float row = floor(q.y); q.x += 0.5 * mod(row, 2.0); vec2 i = vec2(mod(floor(q.x), 4.0), row), f = fract(q) - 0.5; float w = fb(p, 14.0, 5); float in_ = grid(f + (w - 0.5) * vec2(0.03, 0.09), vec2(0.475, 0.42), 0.03); float n = h1(i + 2.0); c = mix(vec3(0.95, 0.92, 0.86) * (0.7 + 0.3 * w), vec3(0.8 + 0.4 * (n - 0.5)) * (0.75 + 0.5 * w), in_); r = 0.9; h = in_ * 0.007 + 0.003 * w;' },
  asphalt: { tile: 1, made: 'vec4 k = cell(p, vec2(90.0)); float w = fb(p, 3.0, 5); c = vec3(0.55 + 0.5 * h1(k.zw) * smoothstep(0.0, 0.1, k.y)) * (0.75 + 0.5 * w); r = 0.86 - 0.35 * smoothstep(0.55, 0.75, w); h = 0.003 * smoothstep(0.5, 0.0, k.x) + 0.004 * w;' },
  snow: { tile: 1.6, made: 'float a = fb(p, 4.0, 6), b = fb(p, 120.0, 3); c = vec3(0.93, 0.95, 1.0) * (0.92 + 0.1 * a); r = 0.72 + 0.2 * b; h = 0.02 * a + 0.0011 * b;', mean: 0.9 },
  earth: { tile: 1.5, made: 'float a = fb(p, 5.0, 6), b = fb(p, 70.0, 4); vec4 k = cell(p, vec2(40.0)); c = vec3(0.8, 0.72, 0.62) * (0.55 + 0.6 * a) * (0.8 + 0.4 * b); r = 0.96; h = 0.016 * a + 0.005 * b + 0.004 * smoothstep(0.35, 0.0, k.x) * step(0.7, h1(k.zw));' },
  // A plank along the longer side; the grain runs with it.
  wood: { tile: 1.2, made: 'float wv = fb(p, vec2(3.0, 1.0), 3); float ring = fb(vec2(p.x + 0.05 * wv, p.y), vec2(26.0, 1.0), 4), line = fb(p + 0.01 * wv, vec2(170.0, 5.0), 3); float pore = smoothstep(0.62, 0.8, fb(p, vec2(300.0, 12.0), 2)); c = vec3(0.98, 0.95, 0.9) * (0.62 + 0.42 * ring + 0.22 * (line - 0.5) - 0.18 * pore); r = 0.46 + 0.2 * line; h = 0.0005 * line + 0.0004 * ring - 0.0004 * pore;', mean: 0.7 },
  parquet: { tile: 1.68, made: 'vec2 q = p * vec2(24.0, 4.0); float col = floor(q.x); q.y += 0.5 * mod(col, 2.0) + 0.25 * mod(floor(col * 0.5), 2.0); vec2 i = vec2(col, mod(floor(q.y), 4.0)), f = fract(q) - 0.5; float n = h1(i); vec2 s = p + n * 3.0; float ring = fb(vec2(p.x + n, p.y), vec2(120.0, 3.0), 4), wear = fb(p, 3.0, 5); float in_ = grid(f, vec2(0.485, 0.497), 0.012); c = vec3(1.0, 0.94, 0.86) * (0.5 + 0.34 * n + 0.32 * ring) * mix(0.35, 1.0, in_); r = mix(0.9, 0.24 + 0.34 * wear, in_); h = in_ * (0.0009 + 0.0012 * (n - 0.5) * f.x) + 0.0002 * ring;', mean: 0.68 },
  boards: { tile: 1.6, made: 'vec2 q = p * vec2(12.0, 1.0); float i = floor(q.x), n = h1(vec2(i, 4.0)); float f = fract(q.x) - 0.5; float ring = fb(vec2(p.x + n, p.y), vec2(90.0, 2.0), 4), wear = fb(p, 4.0, 5); float in_ = smoothstep(0.494, 0.476, abs(f)); c = vec3(1.0, 0.95, 0.88) * (0.56 + 0.22 * n + 0.34 * ring) * mix(0.2, 1.0, in_); r = 0.4 + 0.4 * wear; h = in_ * 0.002 + 0.0004 * ring;', mean: 0.68 },
  steel: { tile: 0.8, metal: true, made: 'float a = fb(p, vec2(260.0, 3.0), 3), w = fb(p, 5.0, 5); c = vec3(0.72 + 0.12 * (a - 0.5) - 0.12 * w); r = 0.24 + 0.16 * a + 0.2 * w; h = 0.00004 * a; m = 1.0;', mean: 0.6 },
  // Painted metal: smooth, touched by many hands.
  enamel: { tile: 1, made: 'float w = fb(p, 5.0, 5), b = fb(p, 70.0, 3); vec4 k = cell(p, vec2(17.0)); float chip = smoothstep(0.12, 0.05, k.x + 0.12 * b) * step(0.86, h1(k.zw)); c = mix(vec3(0.93 + 0.08 * (w - 0.5)), vec3(0.34, 0.26, 0.2), chip); r = 0.28 + 0.24 * w + 0.4 * chip; h = 0.0006 * w + 0.0001 * b - 0.0004 * chip;' },
  rust: { tile: 1, made: 'float w = fb(p, 5.0, 6), b = fb(p, 40.0, 4); c = mix(vec3(0.5, 0.47, 0.44), vec3(0.72, 0.42, 0.26), smoothstep(0.35, 0.65, w)) * (0.6 + 0.7 * b); r = 0.72 + 0.2 * b; h = 0.0014 * b;', mean: 0.4 },
  // Artificial leather: seats, a door.
  vinyl: { tile: 0.5, made: 'vec4 k = cell(p, vec2(110.0)); float w = fb(p, 4.0, 5), fold = fb(p, vec2(3.0, 9.0), 4); c = vec3(0.86 + 0.16 * (w - 0.5)); r = 0.36 + 0.22 * w; h = 0.0002 * smoothstep(0.0, 0.25, k.y) + 0.0022 * fold;' },
  cloth: { tile: 0.4, made: 'vec2 q = p * 160.0; vec2 f = fract(q) - 0.5, i = floor(q); float over = mod(i.x + i.y, 2.0); float th = mix(cos(f.x * 3.14159), cos(f.y * 3.14159), over); float w = fb(p, 5.0, 5); c = vec3(0.74 + 0.22 * th + 0.14 * (w - 0.5)); r = 0.95; h = 0.0002 * th + 0.004 * w;' },
  rug: { tile: 0.8, made: 'vec4 k = cell(p, vec2(170.0)); float w = fb(p, 5.0, 5); c = vec3(0.6 + 0.45 * h1(k.zw)) * (0.8 + 0.3 * w); r = 1.0; h = 0.004 * (1.0 - k.x) + 0.004 * w;' },
  // The floor of a carriage: dark, with a grid of low studs.
  rubber: { tile: 0.6, made: 'vec2 f = fract(p * 20.0) - 0.5; float st = smoothstep(0.34, 0.24, length(f)), w = fb(p, 5.0, 5); c = vec3(0.7 + 0.2 * st) * (0.72 + 0.5 * w); r = 0.62 - 0.16 * st + 0.2 * w; h = 0.0013 * st + 0.0005 * w;' },
  plastic: { tile: 0.8, made: 'float w = fb(p, 4.0, 5), b = fb(p, 190.0, 2); c = vec3(0.93 + 0.07 * (w - 0.5)); r = 0.34 + 0.18 * w; h = 0.00005 * b;' },
  paper: { tile: 0.4, made: 'float w = fb(p, 6.0, 5), b = fb(p, 130.0, 3); c = vec3(0.95 + 0.07 * (b - 0.5) + 0.05 * (w - 0.5)); r = 0.92; h = 0.0012 * w + 0.00008 * b;', mean: 0.9 },
  // Paper on a wall: stripes and a small sprig between them.
  wallpaper: { tile: 1.06, made: 'vec2 q = p * vec2(8.0, 8.0); q.y += 0.5 * mod(floor(q.x), 2.0); vec2 f = fract(q) - 0.5; float a = atan(f.y, f.x), l = length(f * vec2(1.0, 0.82)); float leaf = smoothstep(0.03, -0.03, l - 0.2 - 0.11 * cos(a * 5.0 + 1.57)) * (1.0 - smoothstep(0.03, -0.03, l - 0.07)); float str = smoothstep(0.46, 0.485, abs(f.x)); float w = fb(p, 4.0, 5), b = fb(p, 120.0, 3); c = vec3(0.9 - 0.22 * leaf - 0.16 * str) * (0.88 + 0.2 * w) * (0.96 + 0.08 * b); r = 0.86 - 0.12 * leaf; h = 0.0002 * leaf + 0.001 * w + 0.0001 * b;' },
  bark: { tile: 0.9, made: 'float w = fb(p, vec2(5.0, 2.0), 3); vec4 k = cell(p + 0.03 * w, vec2(16.0, 4.0)); float b = fb(p, vec2(60.0, 14.0), 4); c = vec3(0.74, 0.66, 0.58) * (0.34 + 0.75 * smoothstep(0.0, 0.3, k.y)) * (0.7 + 0.6 * b); r = 0.95; h = 0.012 * smoothstep(0.0, 0.35, k.y) + 0.003 * b;', mean: 0.5 },
  // Made things: a table-top world of felt, clay, painted wood and card.
  felt: { tile: 0.3, made: 'float a = fb(p + 0.02 * fb(p, 30.0, 2), 60.0, 4), b = fb(p, vec2(150.0, 40.0), 3), d = fb(p, vec2(40.0, 150.0), 3); c = vec3(0.82 + 0.3 * (a - 0.5) + 0.12 * (b - d)); r = 1.0; h = 0.0011 * a + 0.0006 * abs(b - d);' },
  clay: { tile: 0.3, made: 'float a = fb(p, 7.0, 4), b = fb(p, 46.0, 4); vec4 k = cell(p, vec2(5.0)); float pr = sin(k.x * 90.0 + 5.0 * a) * smoothstep(0.42, 0.1, k.x); c = vec3(0.92 + 0.1 * (a - 0.5)); r = 0.52 + 0.14 * b; h = 0.0016 * a + 0.0003 * b + 0.00007 * pr;' },
  card: { tile: 0.3, made: 'float a = fb(p, 5.0, 4), b = fb(p, vec2(26.0, 110.0), 4), d = fb(p, 160.0, 2); c = vec3(0.92 + 0.1 * (b - 0.5) + 0.05 * (d - 0.5)); r = 0.88; h = 0.0006 * a + 0.00012 * b + 0.00006 * d;' },
  // Thick paint on card: the strokes of the brush go two ways.
  brushed: { tile: 1.1, made: 'float a = fb(p, 4.0, 4), b = fb(p + 0.03 * a, vec2(7.0, 96.0), 4), d = fb(p + 0.4, vec2(64.0, 6.0), 4); float st = mix(b, d, smoothstep(0.44, 0.56, fb(p + 0.7, 3.0, 3))); c = vec3(0.92 + 0.26 * (st - 0.5) + 0.14 * (a - 0.5)); r = 0.8; h = 0.0024 * st + 0.002 * a;' },
  // Little pillows of clay, laid by hand.
  claytiles: { tile: 1, made: 'vec2 q = p * 8.0, i = floor(q), f = fract(q) - 0.5; float n = h1(i), w = fb(p, 16.0, 4); f += (h2(i + 3.0) - 0.5) * 0.05; float e = length(max(abs(f) - 0.36, 0.0)) + 0.03 * (w - 0.5); float in_ = smoothstep(0.1, 0.055, e); float two = mod(i.x + i.y, 2.0); c = mix(vec3(0.34, 0.31, 0.28), vec3(mix(1.0, 0.66, two)) * (0.88 + 0.16 * n) * (0.92 + 0.16 * w), in_); r = mix(0.95, 0.5 + 0.2 * w, in_); h = 0.006 * smoothstep(0.13, 0.0, e) + 0.0012 * w;' },
  claybrick: { tile: 1, made: 'vec2 q = p * vec2(3.0, 10.0); float row = floor(q.y); q.x += 0.5 * mod(row, 2.0); vec2 i = vec2(mod(floor(q.x), 3.0), row), f = fract(q) - 0.5; float w = fb(p, 14.0, 5), n = h1(i + 2.0); vec2 o = max(abs(f) * vec2(3.3, 1.0) - vec2(1.4, 0.3), 0.0); float e = length(o) + 0.1 * (w - 0.5); float in_ = smoothstep(0.17, 0.09, e); c = mix(vec3(0.78, 0.74, 0.68), vec3(0.86 + 0.34 * (n - 0.5)) * (0.82 + 0.36 * w), in_); r = 0.85; h = 0.01 * smoothstep(0.24, 0.0, e) + 0.002 * w;' },
  // Ice-cream sticks side by side: that is what floors of small houses are made of.
  sticks: { tile: 1.1, made: 'vec2 q = p * vec2(10.0, 1.0); float i = floor(q.x), n = h1(vec2(i, 4.0)); float y = fract(q.y + n) - 0.5, f = q.x - i - 0.5; float e = length(vec2(f, max(0.0, abs(y) * 10.0 - 4.5))); float in_ = smoothstep(0.49, 0.45, e); float ring = fb(vec2(p.x + n, p.y), vec2(70.0, 2.0), 4), line = fb(vec2(p.x, p.y + n), vec2(200.0, 6.0), 3); c = vec3(1.0, 0.95, 0.86) * (0.66 + 0.18 * n + 0.3 * ring + 0.1 * (line - 0.5)) * mix(0.22, 1.0, in_); r = 0.66; h = in_ * 0.004 * smoothstep(0.52, 0.2, e) + 0.0005 * line;', mean: 0.7 },
  // Wood cut with a knife: a coarse grain, and flat places where the blade went.
  whittled: { tile: 0.6, made: 'float wv = fb(p, vec2(3.0, 1.0), 3); float ring = fb(vec2(p.x + 0.07 * wv, p.y), vec2(15.0, 1.0), 4), line = fb(p, vec2(110.0, 6.0), 3); vec4 k = cell(p, vec2(10.0, 3.0)); float fac = h1(k.zw); c = vec3(1.0, 0.95, 0.87) * (0.66 + 0.36 * ring + 0.1 * (line - 0.5)) * (0.92 + 0.14 * fac); r = 0.62; h = 0.0007 * ring + 0.0002 * line + 0.0026 * k.x;', mean: 0.74 },
  // A sheet of tin beaten to its form.
  tin: { tile: 0.5, metal: true, made: 'float a = fb(p, 8.0, 4), b = fb(p, 60.0, 3); vec4 k = cell(p, vec2(8.0)); c = vec3(0.76 + 0.1 * (a - 0.5)); r = 0.36 + 0.2 * b; h = 0.0016 * k.x + 0.0009 * a; m = 1.0;', mean: 0.6 },
  // Wallpaper as somebody paints it for a small room: a twig with three leaves, again and again.
  printed: { tile: 0.96, made: 'vec2 q = p * vec2(6.0, 6.0); q.y += 0.5 * mod(floor(q.x), 2.0); vec2 i = floor(q), f = fract(q) - 0.5; float w = fb(p, 26.0, 3) - 0.5; f += 0.07 * w; float s = smoothstep(0.035, 0.0, abs(f.x + 0.05 * sin(f.y * 7.0)) - 0.008) * step(-0.34, f.y) * step(f.y, 0.24); vec2 a = (f - vec2(0.11, 0.05)) * mat2(0.8, -0.6, 0.6, 0.8), b = (f - vec2(-0.12, -0.07)) * mat2(0.8, 0.6, -0.6, 0.8), t = f - vec2(-0.045, 0.27); float leaf = max(max(smoothstep(0.03, -0.02, length(a * vec2(2.3, 1.0)) - 0.13), smoothstep(0.03, -0.02, length(b * vec2(2.3, 1.0)) - 0.13)), smoothstep(0.03, -0.02, length(t * vec2(1.6, 1.0)) - 0.11)); float ink = max(s, leaf) * (0.8 + 0.5 * w), g = fb(p, 120.0, 3); c = vec3(0.96 - 0.36 * ink) * mix(vec3(1.0), vec3(1.04, 0.97, 0.9), ink) * (0.96 + 0.08 * g); r = 0.9; h = 0.0004 * ink + 0.0002 * g + 0.0012 * fb(p, 5.0, 3);' },
  cotton: { tile: 0.6, made: 'float a = fb(p, 5.0, 5), b = fb(p + 0.05 * a, 40.0, 4); c = vec3(0.98) * (0.86 + 0.16 * a + 0.08 * b); r = 1.0; h = 0.018 * a + 0.005 * b;', mean: 0.9 },
  // The skin of a puppet, its beads and its hair.
  foam: { tile: 0.3, made: 'float a = fb(p, 9.0, 4), b = fb(p, 130.0, 3); c = vec3(0.97 + 0.07 * (a - 0.5) + 0.09 * (b - 0.5)); r = 0.84; h = 0.0008 * a + 0.0003 * b;' },
  bead: { tile: 1, made: 'c = vec3(1.0); r = 0.14; h = 0.0;', mean: 0.9 },
  yarn: { tile: 0.2, made: 'float w = fb(p, 4.0, 3), s = p.x * 22.0 + 2.4 * w, i = mod(floor(s), 22.0), f = fract(s) - 0.5; float ro = sqrt(max(0.0, 1.0 - 4.0 * f * f)), tw = sin(p.y * 226.19 + f * 6.0 + h1(vec2(i, 2.0)) * 6.283); c = vec3(0.56 + 0.4 * ro + 0.12 * tw * ro + 0.2 * (h1(vec2(i, 5.0)) - 0.5)); r = 1.0; h = 0.0026 * ro + 0.0005 * tw * ro;', mean: 0.7 },
  // The inside of a hull: painted panels held by bolts, here and there one with slots for the air or with a lid.
  panel: { tile: 2.4, made: 'vec2 q = p * vec2(4.0, 3.0); q.y += 0.5 * mod(floor(q.x), 2.0); vec2 i = vec2(floor(q.x), mod(floor(q.y), 3.0)), f = fract(q) - 0.5, u = f * vec2(0.6, 0.8); float n = h1(i + 7.0), in_ = grid(u, vec2(0.2955, 0.3955), 0.0024); vec2 b = abs(u) - vec2(0.268, 0.368); float bl = smoothstep(0.0095, 0.006, length(b)); float w = fb(p, 5.0, 5), d = fb(p, vec2(9.0, 60.0), 4); float lid = step(0.72, n) * step(n, 0.87), le = max(abs(u.x) - 0.15, abs(u.y) - 0.1), gap = lid * smoothstep(0.004, 0.0015, abs(le)); vec2 s = vec2(abs(u.x) - 0.17, abs(fract(u.y / 0.036) - 0.5) * 0.036 - 0.008); float slot = step(0.87, n) * smoothstep(0.002, -0.002, max(s.x, max(s.y, abs(u.y) - 0.125))); c = vec3(0.9 + 0.08 * (h1(i + 3.0) - 0.5) + 0.1 * (w - 0.5) - 0.07 * smoothstep(0.55, 0.85, d)) * mix(0.22, 1.0, in_) * (1.0 - 0.55 * gap) * (1.0 - 0.8 * slot) * (1.0 - 0.2 * bl); r = 0.42 + 0.26 * w + 0.2 * slot; h = 0.0042 * in_ - 0.0016 * gap - 0.004 * slot + 0.0022 * bl + 0.0003 * w;', mean: 0.8 },
  // The floor of a station: plates with raised grains that lie crosswise.
  deck: { tile: 1.2, made: 'vec2 q = p * 2.0, f = fract(q) - 0.5; float in_ = grid(f * 0.6, vec2(0.2965), 0.002), w = fb(p, 4.0, 5), k = fb(p, 60.0, 3); vec2 g = p * 26.0, i = floor(g), e = fract(g) - 0.5; float way = mod(i.x + i.y, 2.0) * 2.0 - 1.0; vec2 a = vec2(e.x + way * e.y, e.y - way * e.x) * 0.7071; float gr = smoothstep(1.0, 0.72, length(a / vec2(0.46, 0.15))) * in_; c = vec3(0.66 + 0.22 * gr + 0.16 * (w - 0.5) - 0.1 * k) * mix(0.25, 1.0, in_); r = 0.5 + 0.3 * w - 0.18 * gr; h = 0.0024 * gr + 0.003 * in_ + 0.0002 * k; m = 0.35;', mean: 0.5 },
  // Glass with a breath of gold on it: it gives back the room.
  visor: { tile: 1, metal: true, made: 'c = vec3(1.0); r = 0.07; h = 0.0; m = 1.0;', mean: 0.5 },
  // The cloth of a space suit: a tight weave with stronger threads in squares, and soft creases.
  nylon: { tile: 0.36, made: 'vec2 q = p * 40.0, f = abs(fract(q) - 0.5); float line = max(smoothstep(0.42, 0.48, f.x), smoothstep(0.42, 0.48, f.y)); float w = fb(p, 4.0, 4), k = fb(p + 0.05 * w, vec2(5.0, 9.0), 4), t = fb(p, 170.0, 2); c = vec3(0.93 + 0.08 * (w - 0.5) - 0.06 * line + 0.06 * (t - 0.5)); r = 0.66 + 0.14 * t; h = 0.0019 * (1.0 - abs(2.0 * k - 1.0)) + 0.0002 * line + 0.0001 * t;', mean: 0.85 },
  // No stuff at all: a clean colour.
  plain: { tile: 1, made: 'c = vec3(1.0); r = 0.8; h = 0.0;', mean: 1 },
};
export const STUFFS = Object.keys(RECIPES);

const SIZE = 1024;
type Tile = { map: THREE.Texture; normal: THREE.Texture; rough: THREE.Texture };
const tiles = new Map<string, Tile>();

/** The three pictures of a stuff: colour, the turn of the surface, roughness with metal. */
function tileOf(gl: THREE.WebGLRenderer, name: string): Tile {
  const have = tiles.get(name);
  if (have) return have;
  const { made, tile } = RECIPES[name]!;
  const head = `precision highp float; varying vec2 vUv; ${NOISE}
  void stuff(vec2 p, out vec3 c, out float r, out float h, out float m) { p = fract(p); c = vec3(0.8); r = 0.8; h = 0.0; m = 0.0; ${made} }`;
  const e = (1 / SIZE).toFixed(8);
  const step = ((2 / SIZE) * tile).toFixed(8);
  const draw = (main: string, srgb: boolean) => {
    const target = new THREE.WebGLRenderTarget(SIZE, SIZE, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 8, colorSpace: srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace });
    pass(`${head} void main() { vec3 c; float r, h, m; ${main} }`, {}).draw(gl, target);
    return target.texture;
  };
  const made3 = {
    map: draw('stuff(vUv, c, r, h, m); gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);', true),
    normal: draw(`float a, b, d, g; stuff(vUv + vec2(${e}, 0.0), c, r, a, m); stuff(vUv - vec2(${e}, 0.0), c, r, b, m); stuff(vUv + vec2(0.0, ${e}), c, r, d, m); stuff(vUv - vec2(0.0, ${e}), c, r, g, m); gl_FragColor = vec4(normalize(vec3((b - a) / ${step}, (g - d) / ${step}, 1.0)) * 0.5 + 0.5, 1.0);`, false),
    rough: draw('stuff(vUv, c, r, h, m); gl_FragColor = vec4(1.0, clamp(r, 0.04, 1.0), m, 1.0);', false),
  };
  gl.setRenderTarget(null);
  tiles.set(name, made3);
  return made3;
}

/** The air between the camera and the things: haze, and the lamps that glow in it. One for all, set for every drawing. */
export const AIR = {
  uHaze: { value: new THREE.Vector4(0, 0, 0, 0) },
  uGlowAt: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) },
  uGlowLight: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) },
  uGlowWay: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, -1, 0, -2)) },
};
export const AIR_GLSL = /* glsl */ `
uniform vec4 uHaze; uniform vec4 uGlowAt[4]; uniform vec4 uGlowLight[4]; uniform vec4 uGlowWay[4];
vec3 throughAir(vec3 c, vec3 way, float far) {
  c = mix(c, uHaze.rgb, 1.0 - exp(-uHaze.a * far));
  for (int i = 0; i < 4; i++) {
    if (uGlowLight[i].w < 0.5) continue;
    vec3 l = uGlowAt[i].xyz - cameraPosition; float b = dot(l, way), h = sqrt(max(dot(l, l) - b * b, 0.0) + uGlowAt[i].w * uGlowAt[i].w);
    float g = (atan((far - b) / h) + atan(b / h)) / h;
    vec3 q = cameraPosition + way * clamp(b, 0.0, far) - uGlowAt[i].xyz;
    float k = uGlowWay[i].w < -1.5 ? 1.0 : smoothstep(uGlowWay[i].w - 0.06, mix(uGlowWay[i].w, 1.0, 0.7), dot(normalize(q + uGlowWay[i].xyz * 0.02), uGlowWay[i].xyz));
    c += uGlowLight[i].rgb * g * k;
  }
  return c;
}`;

let spots: THREE.Texture | null = null;
/** The spots years leave on walls and floors, two kinds of them: drawn once, laid over metres of the place. */
function years(gl: THREE.WebGLRenderer): THREE.Texture {
  if (spots) return spots;
  const target = new THREE.WebGLRenderTarget(512, 512, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
  const [before, auto] = [gl.getRenderTarget(), gl.autoClear];
  pass(`precision highp float; varying vec2 vUv; ${NOISE} void main() { gl_FragColor = vec4(fb(vUv, 7.0, 4), fb(vUv, 5.0, 4), 0.0, 1.0); }`, {}).draw(gl, target);
  gl.setRenderTarget(before);
  gl.autoClear = auto;
  return (spots = target.texture);
}

/**
 * How bright a thing may be that only gives light back. A line of moonlight thinner than a pixel is in one drawing of
 * sixteen and not in the next: were it as bright as it is, it would be a broken string of sparks.
 */
const SHINE = 2.5;

/** The planes of a place that is cut open (above.ts): one set for all, moved for every drawing. */
export const CUT = Array.from({ length: 7 }, () => new THREE.Plane(new THREE.Vector3(0, 1, 0), 1e5));

/** Puts the air of the place, and for walls and floors the dirt of years, into a material. `cap`: the even face of what is cut. */
export function airy<M extends THREE.Material>(material: M, { dirt = 0, key = '', cap }: { dirt?: number; key?: string; cap?: THREE.Color } = {}): M {
  const before = material.onBeforeCompile;
  const lit = (material as unknown as { isMeshStandardMaterial?: boolean }).isMeshStandardMaterial;
  material.onBeforeCompile = (shader, gl) => {
    before.call(material, shader, gl);
    Object.assign(shader.uniforms, AIR, dirt ? { uYears: { value: years(gl) } } : {}, cap ? { uCap: { value: cap } } : {});
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAirV;').replace('#include <project_vertex>', '#include <project_vertex>\nvAirV = mvPosition.xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vAirV;\n${AIR_GLSL}\n${dirt ? 'uniform sampler2D uYears;' : ''}${cap ? 'uniform vec3 uCap;' : ''}`)
      .replace('#include <fog_fragment>', `${lit ? `gl_FragColor.rgb = min(gl_FragColor.rgb, vec3(${SHINE.toFixed(1)}));` : ''} ${cap ? 'if (!gl_FrontFacing) gl_FragColor.rgb = uCap;' : ''} gl_FragColor.rgb = throughAir(gl_FragColor.rgb, normalize(vAirV * mat3(viewMatrix)), length(vAirV));`);
    if (dirt) {
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 dW = cameraPosition + vAirV * mat3(viewMatrix); vec2 dP = vec2(dW.x + dW.z * 0.93, dW.y);
        float dN = texture2D(uYears, dP * 0.11 + 0.3).r * 0.6 + texture2D(uYears, vec2(dW.x - dW.z, dW.y * 0.35) * 0.23).g * 0.4;
        float dirtK = ${dirt.toFixed(3)} * smoothstep(0.42, 0.74, dN);
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.52, 0.46, 0.38), dirtK);`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = min(1.0, roughnessFactor + dirtK * 0.25);');
    }
  };
  material.customProgramCacheKey = () => `air${dirt.toFixed(3)}${key}${cap ? 'cap' : ''}`;
  return material;
}

const made = new Map<string, THREE.MeshStandardMaterial>();
/** The material of a stuff; the thing's own colour is in its points, so all things of one stuff are drawn at once. `flat`: every face is one shade; `cap`: it may be cut, and that is the colour of the cut. */
export function stuff(gl: THREE.WebGLRenderer, name: string, dirt: number, flat = false, cap?: THREE.Color): THREE.MeshStandardMaterial {
  const key = `${name}|${dirt}|${flat}|${cap?.getHexString() ?? ''}`;
  const have = made.get(key);
  if (have) return have;
  const recipe = RECIPES[name];
  if (!recipe) throw new Error(`there is no stuff "${name}": there are ${STUFFS.join(', ')}`);
  const { map, normal, rough } = tileOf(gl, name);
  const material = airy(new THREE.MeshStandardMaterial({ vertexColors: true, map, normalMap: normal, roughnessMap: rough, metalnessMap: recipe.metal ? rough : null, roughness: 1, metalness: recipe.metal ? 1 : 0, shadowSide: THREE.DoubleSide, flatShading: flat, ...(cap ? { side: THREE.DoubleSide, clippingPlanes: CUT, clipShadows: true } : {}) }), { dirt, cap });
  made.set(key, material);
  return material;
}
/** How many metres one tile covers. */
export const tileSize = (name: string) => RECIPES[name]?.tile ?? 1;
/** The part of light that comes back from a stuff, before its own colour. */
export const returns = (name: string) => (RECIPES[name]?.metal ? 0.15 : RECIPES[name]?.mean ?? 0.8);
