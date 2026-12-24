// Living things and whatever else has no corners: balls and limbs melted into one skin, and the fur on it. A look of flat faces gets
// the same animal with a few dozen of them, a puppet theatre the same one of felt.

import * as THREE from 'three';
import type { Vec } from './film';
import type { Body, Made } from './shapes';
import { boxed, rad } from './shapes';
import { airy } from './stuff';

/** A ball or an egg at a point, or a limb from there `to` another point, `end` thick at its end. */
export type Lump = { at: Vec; to?: Vec; r: number | Vec; end?: number; turn?: Vec; c?: string; /** How long its hair is, a share of the body's own. */ hair?: number };
/** Stripes across the back and the limbs: their colour, how far one is from the next, and which way they follow. */
export type Stripes = { c: string; step: number; way?: Vec; wide?: number };

type One = { far: (x: number, y: number, z: number) => number; c: THREE.Color; hair: number; low: Vec; high: Vec };

function lump({ at, to, r, end, turn, c, hair = 1 }: Lump, colour: (c: string) => THREE.Color, own: string): One {
  const [ax, ay, az] = at;
  const tone = { c: colour(c ?? own), hair };
  if (to) {
    // A limb with two thicknesses.
    const [r1, r2] = [r as number, end ?? (r as number)];
    const [bx, by, bz] = [to[0] - ax, to[1] - ay, to[2] - az];
    const l2 = bx * bx + by * by + bz * bz;
    const rr = r1 - r2;
    const a2 = l2 - rr * rr;
    const il2 = 1 / l2;
    const big = Math.max(r1, r2);
    return {
      ...tone, low: [0, 1, 2].map((i) => Math.min(at[i]!, to[i]!) - big) as Vec, high: [0, 1, 2].map((i) => Math.max(at[i]!, to[i]!) + big) as Vec,
      far: (x, y, z) => {
        const [px, py, pz] = [x - ax, y - ay, z - az];
        const q = px * bx + py * by + pz * bz;
        const w = q - l2;
        const [vx, vy, vz] = [px * l2 - bx * q, py * l2 - by * q, pz * l2 - bz * q];
        const x2 = vx * vx + vy * vy + vz * vz;
        const [y2, z2] = [q * q * l2, w * w * l2];
        const k = Math.sign(rr) * rr * rr * x2;
        if (Math.sign(w) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
        if (Math.sign(q) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
        return (Math.sqrt(x2 * a2 * il2) + q * rr) * il2 - r1;
      },
    };
  }
  const [rx, ry, rz] = typeof r === 'number' ? [r, r, r] : r;
  const big = Math.max(rx, ry, rz);
  const back = turn ? new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rad(turn[0]), rad(turn[1]), rad(turn[2]), 'YXZ')).invert().elements : null;
  return {
    ...tone, low: at.map((v) => v - big) as Vec, high: at.map((v) => v + big) as Vec,
    far: (x, y, z) => {
      let [px, py, pz] = [x - ax, y - ay, z - az];
      if (back) [px, py, pz] = [back[0]! * px + back[4]! * py + back[8]! * pz, back[1]! * px + back[5]! * py + back[9]! * pz, back[2]! * px + back[6]! * py + back[10]! * pz];
      const k0 = Math.hypot(px / rx, py / ry, pz / rz);
      const k1 = Math.hypot(px / (rx * rx), py / (ry * ry), pz / (rz * rz));
      return k1 < 1e-9 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
    },
  };
}

const wave = (x: number, y: number, z: number) => Math.sin(x * 61 + 1.3 * Math.sin(y * 47)) * 0.5 + Math.sin(y * 73 + z * 41 + 2) * 0.35 + Math.sin(z * 97 - x * 35) * 0.25;

/** The skin round the lumps, with its colours, and how long the hair is in every point. The points are shared: normals are smooth. */
export function skin(lumps: Lump[], { melt = 0.02, c = '#b98a5a', stripes, fine = 64 }: { melt?: number; c?: string; stripes?: Stripes; /** How many cells its longest side has. */ fine?: number }, colour: (c: string) => THREE.Color): THREE.BufferGeometry {
  const all = lumps.map((one) => lump(one, colour, c));
  const low = [0, 1, 2].map((i) => Math.min(...all.map((one) => one.low[i]!)));
  const high = [0, 1, 2].map((i) => Math.max(...all.map((one) => one.high[i]!)));
  const cell = Math.max(...high.map((v, i) => v - low[i]!)) / fine;
  const n = high.map((v, i) => Math.ceil((v - low[i]!) / cell) + 5);
  const from = low.map((v) => v - 2 * cell);
  const [nx, ny, nz] = n as Vec;
  // How far a point is from the skin, all lumps melted together where they are nearer than `melt`.
  const far = (x: number, y: number, z: number) => {
    let d = Infinity;
    for (const one of all) {
      const e = one.far(x, y, z);
      if (d === Infinity) d = e;
      else {
        const h = Math.max(melt - Math.abs(d - e), 0) / melt;
        d = Math.min(d, e) - h * h * h * melt * (1 / 6);
      }
    }
    return d;
  };
  const field = new Float32Array(nx * ny * nz);
  const id = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) field[id(i, j, k)] = far(from[0]! + i * cell, from[1]! + j * cell, from[2]! + k * cell);
  // One point in every cell the skin goes through, in the middle of where it cuts the edges.
  const [p, index]: [number[], number[]] = [[], []];
  const own = new Int32Array(nx * ny * nz).fill(-1);
  const corner = [0, 1, 2, 3, 4, 5, 6, 7].map((m) => [m & 1, (m >> 1) & 1, (m >> 2) & 1] as const);
  const edges = corner.flatMap((a, m) => [1, 2, 4].filter((bit) => !(m & bit)).map((bit) => [m, m | bit] as const));
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const v = corner.map(([a, b, d]) => field[id(i + a, j + b, k + d)]!);
    if (v.every((one) => one > 0) || v.every((one) => one <= 0)) continue;
    let [x, y, z, count] = [0, 0, 0, 0];
    for (const [a, b] of edges) {
      const [va, vb] = [v[a]!, v[b]!];
      if (va > 0 === vb > 0) continue;
      const s = va / (va - vb);
      x += corner[a]![0] + (corner[b]![0] - corner[a]![0]) * s;
      y += corner[a]![1] + (corner[b]![1] - corner[a]![1]) * s;
      z += corner[a]![2] + (corner[b]![2] - corner[a]![2]) * s;
      count += 1;
    }
    own[id(i, j, k)] = p.length / 3;
    p.push(from[0]! + (i + x / count) * cell, from[1]! + (j + y / count) * cell, from[2]! + (k + z / count) * cell);
  }
  const quad = (a: number, b: number, d: number, e: number, turned: boolean) => (turned ? index.push(a, d, b, a, e, d) : index.push(a, b, d, a, d, e));
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const inside = field[id(i, j, k)]! <= 0;
    if (inside !== field[id(i + 1, j, k)]! <= 0) quad(own[id(i, j - 1, k - 1)]!, own[id(i, j, k - 1)]!, own[id(i, j, k)]!, own[id(i, j - 1, k)]!, !inside);
    if (inside !== field[id(i, j + 1, k)]! <= 0) quad(own[id(i - 1, j, k - 1)]!, own[id(i - 1, j, k)]!, own[id(i, j, k)]!, own[id(i, j, k - 1)]!, !inside);
    if (inside !== field[id(i, j, k + 1)]! <= 0) quad(own[id(i - 1, j - 1, k)]!, own[id(i, j - 1, k)]!, own[id(i, j, k)]!, own[id(i - 1, j, k)]!, !inside);
  }
  const count = p.length / 3;
  const [normal, paint, hair] = [new Float32Array(count * 3), new Float32Array(count * 3), new Float32Array(count)];
  const e = cell * 0.4;
  const [sum, dark] = [new THREE.Color(), stripes ? colour(stripes.c) : null];
  const [sx, sy, sz] = stripes?.way ?? [0, 0.8, 0.6];
  for (let i = 0; i < count; i++) {
    const [x, y, z] = [p[i * 3]!, p[i * 3 + 1]!, p[i * 3 + 2]!];
    const g = new THREE.Vector3(far(x + e, y, z) - far(x - e, y, z), far(x, y + e, z) - far(x, y - e, z), far(x, y, z + e) - far(x, y, z - e)).normalize();
    normal.set([g.x, g.y, g.z], i * 3);
    let [whole, long] = [0, 0];
    sum.setRGB(0, 0, 0);
    let plain = 0;
    all.forEach((one, k) => {
      const w = Math.exp(-Math.max(0, one.far(x, y, z)) / (melt * 0.32));
      whole += w;
      long += w * one.hair;
      if (!lumps[k]!.c) plain += w;
      sum.r += one.c.r * w; sum.g += one.c.g * w; sum.b += one.c.b * w;
    });
    sum.multiplyScalar(1 / whole);
    if (dark && stripes) {
      const s = Math.sin(((x * sx + y * sy + z * sz) / stripes.step + 0.2 * wave(x, y, z)) * Math.PI * 2);
      const edge = 1 - (stripes.wide ?? 0.45) * 2;
      sum.lerp(dark, THREE.MathUtils.smoothstep(s, edge - 0.25, edge + 0.35) * (plain / whole) * (0.75 + 0.25 * wave(z, x, y)));
    }
    paint.set([sum.r, sum.g, sum.b], i * 3);
    hair[i] = long / whole;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  g.setAttribute('color', new THREE.BufferAttribute(paint, 3));
  g.setAttribute('hair', new THREE.BufferAttribute(hair, 1));
  g.setIndex(index);
  return g;
}

/** What a place's body of lumps says of itself. */
export type Flesh = { lumps: Lump[]; melt?: number; stripes?: Stripes; /** How long its hair is, metres; the way it lies. */ hair?: number; comb?: Vec; fine?: number };

/** The body as a look makes it: finely, or of a few dozen faces. */
export const fleshOf = (body: Body, colour: (c: string) => THREE.Color, made?: Made) => {
  const { lumps, melt, stripes, fine = 60 } = body as unknown as Flesh;
  return skin(lumps, { melt, stripes, c: body.c, fine: made?.sides ? Math.max(7, Math.round(fine * 0.17)) : fine }, colour);
};

/** The skin as one of the things that are poured together: every face has its own points, its stuff is laid on it from six sides. */
export function plainSkin(g: THREE.BufferGeometry, tile: number): THREE.BufferGeometry {
  g.deleteAttribute('hair');
  const one = boxed(g);
  const uv = one.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / tile + 0.37, uv.getY(i) / tile + 0.61);
  return one;
}

const LAYERS = 24;
let coat: THREE.MeshStandardMaterial | null = null;
/** Hair by layers: every next one is the skin a little farther out, and of each hair only a point is left in it, thinner the farther it is. */
function hairs(): THREE.MeshStandardMaterial {
  if (coat) return coat;
  coat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0 });
  coat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float layer, hair; attribute vec3 comb; varying float vLayer; varying vec3 vRoot, vOut;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 lie = comb - normal * dot(comb, normal);
        vLayer = layer; vRoot = position; vOut = normal;
        transformed += (normal * (layer - 0.32 * layer * layer * length(lie)) + lie * layer * layer * 0.9) * hair;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying float vLayer; varying vec3 vRoot, vOut;
        vec3 h33(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 q = vRoot * 760.0, cellN = floor(q), odd = h33(cellN), o = q - cellN - 0.5 - 0.5 * (odd - 0.5); vec3 n = normalize(vOut);
        o -= n * dot(o, n);
        // Tufts: hairs of one lean to each other, so the coat parts between them.
        vec3 t = vRoot * 150.0, tuft = h33(floor(t) + 7.0);
        float tall = 0.5 + 0.32 * odd.x + 0.18 * tuft.y;
        if (vLayer > 0.03 && (vLayer > tall || length(o) > 0.56 * (1.0 - 0.82 * vLayer / tall))) discard;
        diffuseColor.rgb *= mix(0.3, 1.16, pow(clamp(vLayer / tall, 0.0, 1.0), 0.75)) * (0.8 + 0.4 * odd.y) * (0.9 + 0.2 * tuft.x);`);
  };
  return (coat = airy(coat, { key: 'fur' }));
}

/** An animal's coat: the skin that throws the shadow, and the hair on it. */
export function furred(g: THREE.BufferGeometry, body: Body): THREE.Object3D {
  const { hair = 0.012, comb = [0, -0.8, -0.35] } = body as unknown as Flesh;
  const long = g.attributes.hair as THREE.BufferAttribute;
  const lie = new Float32Array(long.count * 3);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < long.count; i++) {
    long.setX(i, long.getX(i) * hair);
    const odd = 0.35 * wave(p.getX(i) * 0.7, p.getY(i) * 0.7, p.getZ(i) * 0.7);
    lie.set([comb[0] + odd, comb[1], comb[2] + odd * 0.6], i * 3);
  }
  const layers = new THREE.InstancedBufferGeometry();
  for (const name of ['position', 'normal', 'color', 'hair']) layers.setAttribute(name, g.attributes[name] as THREE.BufferAttribute);
  layers.setAttribute('comb', new THREE.BufferAttribute(lie, 3));
  layers.setIndex(g.index);
  layers.setAttribute('layer', new THREE.InstancedBufferAttribute(Float32Array.from({ length: LAYERS }, (_, i) => i / (LAYERS - 1)), 1));
  layers.instanceCount = LAYERS;
  const mesh = new THREE.Mesh(layers, hairs());
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  const shadow = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  shadow.castShadow = true;
  const both = new THREE.Group();
  both.add(mesh, shadow);
  return both;
}
