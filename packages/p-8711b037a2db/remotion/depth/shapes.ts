// From words to bodies: a place is a list of simple things with sizes in metres, and this file makes their surfaces.
// Everything that never moves is poured into one body per stuff, so that a whole room costs the card a dozen drawings.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Vec } from './film';
import { tileSize } from './stuff';

/** A movement by a number of the scene: at 1 the thing is moved by `at` metres and turned by `turn` degrees. */
export type Move = { by: string; at?: Vec; turn?: Vec; size?: number; from?: number; to?: number };
/** A movement of its own: swinging by `deg` or `m` once in `sec` seconds, as much as the number `by` says. */
/** Small movements that never stop. `rise`: goes up by `m`, grows, and begins anew every `sec` seconds: steam. */
export type Idle = { k: 'swing' | 'sway' | 'spin' | 'rise'; axis?: 'x' | 'y' | 'z'; deg?: number; m?: number; sec: number; by?: string; at?: number };
/** Flies past to the right, as at a train's window: `v` metres a second while the number `by` is at 1, the same again after `gap` metres. */
export type Pass = { by: string; v: number; gap: number; at?: number };

export type Body = {
  is: string;
  /** The middle of its foot, metres: right, up, towards the eye. */
  at?: Vec;
  /** Degrees about the vertical, or about all three axes. */
  turn?: number | Vec;
  /** Width, height, depth; for round ones the radius and the height. */
  size?: number[];
  /** Stuff (stuff.ts) and colour. */
  m?: string; c?: string;
  round?: number;
  /** Points of a line, of a profile that is turned round, or of a flat outline. */
  points?: number[][];
  r?: number;
  /** The same thing again and again; each next one swings `late` seconds later. */
  rep?: { n: number[]; step: Vec; late?: number };
  /** Larger or smaller as a whole. */
  big?: number;
  /** It is there while this number of the scene is at half or more (or at `from`); "!note" is when it is not. */
  show?: string; from?: number;
  /** True: only for looks from above, and the cut spares it, for what is seen through a wall's window; false: only for the other looks. */
  above?: boolean;
  /** Held before the camera's own eyes, as near as it takes to fill the frame, by this number of the scene. */
  hold?: string;
  /** How far from the eye it is held, 1 = where its size is the true one; less where something would stand before it. */
  close?: number;
  move?: Move[];
  idle?: Idle[];
  pass?: Pass;
  has?: Body[];
  /** Gives light itself: how bright, and what number of the scene switches it. */
  glow?: number; by?: By;
  /** Its light is a television's: never the same; or an alarm's, that swells and dies away. */
  alive?: 'tv' | 'alarm';
  /** Words on it, by their key in the scene's texts, or as they are. */
  say?: string; ink?: string; font?: string; line?: number; pad?: number; pick?: string;
  /** Casts no shadow, or gets none. */
  bare?: boolean;
  /** For made things (kit.ts): anything they need. */
  [more: string]: unknown;
};
/** By which numbers a light goes: { bulb: [0, 1] } is dark at 0 and full at 1; several are multiplied. */
export type By = Record<string, [number, number]>;

/** How a look makes its bodies: the same words give an oiled door, a clay one and one of flat faces. */
export type Made = {
  /** Edges: so many times as round as told, and at least so many metres. */
  round?: [times: number, least: number];
  /** Round things have so many sides at the most, and every face is flat. */
  sides?: number;
  /** Made by hand: how many metres walls are out of true, and by how many parts one piece's colour differs from the next. */
  crooked?: number; vary?: number;
};

export const rad = THREE.MathUtils.degToRad;
export const matrixOf = (at: Vec = [0, 0, 0], turn: number | Vec = 0, size = 1) => {
  const [x, y, z] = typeof turn === 'number' ? [0, turn, 0] : turn;
  return new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(rad(x), rad(y), rad(z), 'YXZ')), new THREE.Vector3(size, size, size));
};

/** A line through points: straight between them, or smooth. */
/** `thin`: how thick it still is at its end, a share of `r`. */
export function tube(points: number[][], r: number, { smooth = false, sides = 10, closed = false, thin = 1 } = {}): THREE.BufferGeometry {
  const at = points.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  if (smooth) {
    const curve = new THREE.CatmullRomCurve3(at, closed, 'catmullrom', 0.5);
    return metres(new THREE.TubeGeometry(curve, Math.max(12, at.length * (closed ? 5 : 8)), r, sides, closed), 2 * Math.PI * r, curve.getLength(), true);
  }
  if (thin < 1) return limb(at, r, thin, sides);
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 1; i < at.length; i++) {
    const [a, b] = [at[i - 1]!, at[i]!];
    const way = b.clone().sub(a);
    const one = metres(new THREE.CylinderGeometry(r, r, way.length(), sides, 1), 2 * Math.PI * r, way.length());
    one.applyMatrix4(new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize()), new THREE.Vector3(1, 1, 1)));
    parts.push(one);
    if (i < at.length - 1) parts.push(metres(new THREE.SphereGeometry(r, sides, 6), 2 * Math.PI * r, Math.PI * r).translate(b.x, b.y, b.z));
  }
  return joined(parts);
}

/** A branch or a finger: one skin from its thick end to its thin one, open at both. */
function limb(at: THREE.Vector3[], r: number, thin: number, sides: number): THREE.BufferGeometry {
  const [p, n, uv, index]: [number[], number[], number[], number[]] = [[], [], [], []];
  const side = new THREE.Vector3();
  let long = 0;
  at.forEach((here, i) => {
    const way = at[Math.min(i + 1, at.length - 1)]!.clone().sub(at[Math.max(i - 1, 0)]!).normalize();
    if (!i) side.set(Math.abs(way.y) > 0.9 ? 1 : 0, Math.abs(way.y) > 0.9 ? 0 : 1, 0);
    // The ring turns with the branch and never about it.
    side.addScaledVector(way, -side.dot(way)).normalize();
    const other = way.clone().cross(side);
    if (i) long += here.distanceTo(at[i - 1]!);
    const thick = r * (1 - ((1 - thin) * i) / (at.length - 1));
    for (let k = 0; k <= sides; k++) {
      const [c, s] = [Math.cos((k / sides) * 2 * Math.PI), Math.sin((k / sides) * 2 * Math.PI)];
      const out = side.clone().multiplyScalar(c).addScaledVector(other, s);
      p.push(here.x + out.x * thick, here.y + out.y * thick, here.z + out.z * thick);
      n.push(out.x, out.y, out.z);
      uv.push((k / sides) * 2 * Math.PI * r, long);
      if (i && k) {
        const [a, b] = [(i - 1) * (sides + 1) + k - 1, i * (sides + 1) + k - 1];
        index.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}

/** A wire between two points that hangs through by `sag` metres. */
export const hanging = (a: Vec, b: Vec, sag: number): number[][] =>
  Array.from({ length: 13 }, (_, i) => i / 12).map((k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - 4 * sag * k * (1 - k), a[2] + (b[2] - a[2]) * k]);

/** The picture lies along the body in metres: across by its girth, along by its length. */
function metres(g: THREE.BufferGeometry, across: number, along: number, swap = false): THREE.BufferGeometry {
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    const [u, v] = [uv.getX(i), uv.getY(i)];
    if (swap) uv.setXY(i, v * across, u * along);
    else uv.setXY(i, u * across, v * along);
  }
  return g;
}

/** The picture is laid on a body from the six sides, in metres. */
export function boxed(source: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = source.index ? source.toNonIndexed() : source;
  const [p, n] = [g.attributes.position as THREE.BufferAttribute, g.attributes.normal as THREE.BufferAttribute];
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i += 3) {
    const [x, y, z] = [0, 1, 2].map((k) => Math.abs(n.getComponent(i, k) + n.getComponent(i + 1, k) + n.getComponent(i + 2, k)));
    for (let k = i; k < i + 3; k++) {
      const [a, b] = x! > y! && x! >= z! ? [p.getZ(k), p.getY(k)] : y! > z! ? [p.getX(k), p.getZ(k)] : [p.getX(k), p.getY(k)];
      uv.set([a, b], k * 2);
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

export function joined(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const plain = list.map((g) => {
    const one = g.index ? g.toNonIndexed() : g;
    for (const name of Object.keys(one.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(name)) one.deleteAttribute(name);
    one.morphAttributes = {};
    return one;
  });
  if (plain.length === 1) return plain[0]!;
  const whole = mergeGeometries(plain, false);
  if (!whole) throw new Error('bodies of different kinds cannot be poured together');
  for (const g of plain) g.dispose();
  return whole;
}

/** An outline by points; a point with a third number is where the line bends on its way to the next one. `smooth`: no corners at all. */
const outline = (points: number[][], smooth = false) => {
  if (smooth) return new THREE.Shape(new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'catmullrom', 0.5).getPoints(points.length * 7).map(({ x, y }) => new THREE.Vector2(x, y)));
  const shape = new THREE.Shape();
  shape.moveTo(points[0]![0]!, points[0]![1]!);
  for (let i = 1; i < points.length; i++) {
    const [x, y, bend] = points[i]!;
    if (bend === undefined) {
      shape.lineTo(x!, y!);
      continue;
    }
    const [ex, ey] = points[(i + 1) % points.length]!;
    shape.quadraticCurveTo(x!, y!, ex!, ey!);
    i += 1;
  }
  shape.closePath();
  return shape;
};

function blade(points: number[][], r: number): THREE.BufferGeometry {
  const line = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const n = 12;
  const rows = Array.from({ length: n + 1 }, (_, i) => {
    const k = i / n;
    const [at, way] = [line.getPoint(k), line.getTangent(k)];
    const wide = r * Math.pow(Math.sin(Math.PI * (0.1 + 0.89 * k)), 0.75);
    const out = new THREE.Vector3(-way.y, way.x, 0).multiplyScalar(wide * 0.35);
    return [new THREE.Vector3(0, 0, -wide).add(at).add(out), at, new THREE.Vector3(0, 0, wide).add(at).add(out)];
  });
  const p: number[] = [];
  const put = (...list: THREE.Vector3[]) => list.forEach((v) => p.push(v.x, v.y, v.z));
  for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) {
    const [a, b, c, d] = [rows[i]![j]!, rows[i]![j + 1]!, rows[i + 1]![j]!, rows[i + 1]![j + 1]!];
    put(a, b, c, b, d, c, a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  return boxed(g);
}

/** A board standing on its long side with openings [left, bottom, width, height]; its face is at zero, `r` metres thick. */
function slab([w = 1, h = 1]: number[], holes: number[][], r: number): THREE.BufferGeometry {
  const cuts = (all: number[], end: number) => [...new Set([0, end, ...all.map((v) => Math.min(end, Math.max(0, v)))])].sort((a, b) => a - b);
  const xs = cuts(holes.flatMap(([x, , hw]) => [x!, x! + hw!]), w);
  const ys = cuts(holes.flatMap(([, y, , hh]) => [y!, y! + hh!]), h);
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 1; i < xs.length; i++) {
    // One piece from the bottom to the top where nothing is cut out, so that fewer edges meet.
    const [x0, x1] = [xs[i - 1]!, xs[i]!];
    const free = (y0: number, y1: number) => !holes.some(([x, y, hw, hh]) => x! < x1 - 1e-6 && x! + hw! > x0 + 1e-6 && y! < y1 - 1e-6 && y! + hh! > y0 + 1e-6);
    let from: number | null = null;
    for (let j = 1; j <= ys.length; j++) {
      const ok = j < ys.length && free(ys[j - 1]!, ys[j]!);
      if (ok && from === null) from = ys[j - 1]!;
      if (!ok && from !== null) {
        const to = ys[j - 1]!;
        parts.push(new THREE.BoxGeometry(x1 - x0, to - from, r).translate((x0 + x1) / 2, (from + to) / 2, -r / 2));
        from = null;
      }
    }
  }
  return boxed(joined(parts));
}

/** Noise that is the same every time: 0..1 at any place of a plane, with nothing sudden in it. */
function uneven(x: number, z: number, seed: number): number {
  const at = (i: number, j: number) => { const v = Math.sin(i * 127.1 + j * 311.7 + seed * 74.7) * 43758.5453; return v - Math.floor(v); };
  const [i, j] = [Math.floor(x), Math.floor(z)];
  const [u, v] = [x - i, z - j].map((k) => k * k * (3 - 2 * k)) as [number, number];
  return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
}
/** Open ground: even for `flat` metres round its middle, then in waves, with hills `high` metres tall far off. */
function land([w = 80, d = 80]: number[], flat: number, high: number, seed: number, n: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(2, 2, n, n).rotateX(-Math.PI / 2);
  const p = g.attributes.position as THREE.BufferAttribute;
  const ease = (k: number) => { const v = Math.min(1, Math.max(0, k)); return v * v * (3 - 2 * v); };
  for (let i = 0; i < p.count; i++) {
    // The net is closer round the middle, where the camera stands.
    const [x, z] = [p.getX(i) * Math.abs(p.getX(i)) ** 1.1 * (w / 2), p.getZ(i) * Math.abs(p.getZ(i)) ** 1.1 * (d / 2)];
    const far = Math.hypot(x, z);
    const [near, waves, hills] = [ease((far - flat * 0.35) / flat), ease((far - flat) / (flat * 2.5)), ease((far - flat * 2.6) / (flat * 3))];
    const ridge = 1 - Math.abs(2 * uneven(x * 0.055, z * 0.055, seed + 5) - 1);
    p.setXYZ(i, x, 0.09 * near * (uneven(x * 0.8, z * 0.8, seed) - 0.5) + 0.12 * high * waves * (uneven(x * 0.16, z * 0.16, seed + 2) - 0.35) + high * hills * (0.75 * ridge ** 2 + 0.3 * uneven(x * 0.17, z * 0.17, seed + 9) + 0.06 * uneven(x * 0.6, z * 0.6, seed + 4) - 0.2), z);
  }
  g.computeVertexNormals();
  return boxed(g);
}

/** The simple bodies. Their foot is at zero, except lines and outlines, which stand where their points are. */
export const SIMPLE: Record<string, (b: Body, made?: Made) => THREE.BufferGeometry> = {
  box: ({ size = [1, 1, 1], round = 0.006 }, made) => {
    const [w, h, d] = size as Vec;
    const [times, least] = made?.round ?? [1, 0];
    const r = Math.min(round && Math.max(round * times, least), w * 0.49, h * 0.49, d * 0.49);
    return boxed(r < 0.0008 ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, made?.sides ? 1 : r > 0.05 ? 5 : r > 0.03 ? 3 : r > 0.012 ? 2 : 1, r)).translate(0, h / 2, 0);
  },
  rod: ({ size = [0.05, 1], sides = 24 }, made) => {
    const [r, h, top = r] = size as number[];
    return metres(new THREE.CylinderGeometry(top, r, h, Math.min(sides as number, made?.sides ?? 99), 1), 2 * Math.PI * r!, h!).translate(0, h! / 2, 0);
  },
  ball: ({ size = [0.1] }, made) => {
    const [r, h = r! * 2, d = r!] = size;
    const fine: [number, number] = made?.sides ? [made.sides, Math.max(4, Math.round(made.sides * 0.7))] : r! < 0.03 ? [14, 9] : [32, 20];
    return metres(new THREE.SphereGeometry(r, ...fine), 2 * Math.PI * r!, Math.PI * r!).scale(1, h / (2 * r!), d / r!).translate(0, h / 2, 0);
  },
  /** The upper half of an egg, open below: half its width, its height, half its depth. Its middle is at zero. */
  dome: ({ size = [0.1, 0.1, 0.1] }, made) => metres(new THREE.SphereGeometry(1, ...((made?.sides ? (size[0]! > 0.6 ? [made.sides * 2, 5] : [made.sides, 3]) : size[0]! > 0.6 ? [56, 24] : [28, 12]) as [number, number]), 0, Math.PI * 2, 0, Math.PI / 2), 2 * Math.PI * size[0]!, Math.PI * size[1]!).scale(size[0]!, size[1]!, size[2]!),
  /** A profile [distance from the axis, height] turned round: cups, lamps, hats. */
  round: ({ points: given = [], sides = 40, smooth }, made) => {
    // Turned from its foot up, whichever end it was told from: otherwise it would be inside out.
    const up = given[0]![1]! > given[given.length - 1]![1]! ? [...given].reverse() : given;
    const points = smooth && !made?.sides ? new THREE.SplineCurve(up.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(up.length * 5).map(({ x, y }) => [Math.max(0, x), y]) : up;
    const long = points.reduce((sum, p, i) => sum + (i ? Math.hypot(p[0]! - points[i - 1]![0]!, p[1]! - points[i - 1]![1]!) : 0), 0);
    return metres(new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), Math.min(sides as number, made?.sides ?? 99)), 2 * Math.PI * Math.max(...points.map((p) => p[0]!)), long);
  },
  line: ({ points = [], r = 0.01, smooth, closed, sides, thin }, made) => tube(points, r, { smooth: !!smooth, closed: !!closed, sides: Math.min((sides as number) ?? 10, made?.sides ? 5 : 99), thin: (thin as number) ?? 1 }),
  /** An outline [right, up] cut of a board `r` metres thick. */
  cut: ({ points = [], r = 0.02, round = 0, smooth }, made) => {
    const g = new THREE.ExtrudeGeometry(outline(points, !!smooth), { depth: Math.max(0.0005, r - round * 2), bevelEnabled: round > 0, bevelSize: round, bevelThickness: round, bevelSegments: made?.sides ? 1 : round > 0.02 ? 6 : 2, curveSegments: made?.sides ? 3 : 10 });
    g.translate(0, 0, -(r - round * 2) / 2);
    return boxed(g);
  },
  /** A long leaf along a line in the plane of right and up, `r` half as wide as it is in its middle. */
  blade: ({ points = [], r = 0.02 }) => blade(points, r),
  slab: ({ size = [1, 1], holes = [], r = 0.12 }) => slab(size, holes as number[][], r),
  sheet: ({ size = [1, 1] }) => boxed(new THREE.PlaneGeometry(size[0], size[1])).translate(0, size[1]! / 2, 0),
  /** A floor or a ceiling: looks up, `down` looks down. */
  land: ({ size = [80, 80], flat = 5, high = 6, seed = 1 }, made) => land(size, flat as number, high as number, seed as number, made?.sides ? 46 : 150),
  floor: ({ size = [1, 1], down }) => boxed(new THREE.PlaneGeometry(size[0], size[1]).rotateX(down ? Math.PI / 2 : -Math.PI / 2)),
};

/**
 * Nothing made by hand stands quite true: the whole world is bent a little, by the same waves for all things, so what touches stays together.
 * A thing that moves is bent as it stands at rest: `world` is where its group is then.
 */
function bend(g: THREE.BufferGeometry, by: number, world?: THREE.Matrix4) {
  const p = g.attributes.position as THREE.BufferAttribute;
  const [at, to] = [new THREE.Vector3(), new THREE.Vector3()];
  const back = world?.clone().invert();
  for (let i = 0; i < p.count; i++) {
    at.fromBufferAttribute(p, i);
    if (world) at.applyMatrix4(world);
    const { x, y, z } = at;
    to.set(x + by * (Math.sin(1.9 * y + 0.8 * z + 1.3) + 0.6 * Math.sin(4.3 * z + 2.9 * y)), y + by * 0.7 * (Math.sin(1.6 * x + 1.1 * z + 0.4) + 0.5 * Math.sin(3.7 * x - 2.3 * z)), z + by * (Math.sin(1.7 * x + 1.2 * y + 2.2) + 0.6 * Math.sin(3.9 * y + 2.1 * x)));
    if (back) to.applyMatrix4(back);
    p.setXYZ(i, to.x, to.y, to.z);
  }
  return g;
}

/** What is laid row by row goes on from one wall to the next. */
const LAID = new Set(['brick', 'claybrick', 'tiles', 'claytiles', 'glaze']);
const LONG = new Set(['wood', 'boards', 'whittled', 'sticks']);
let count = 0;
/** A body that brought its own colours, in its place among the others. */
export const placed = (g: THREE.BufferGeometry, matrix: THREE.Matrix4, made?: Made, world?: THREE.Matrix4) => (made?.crooked ? bend(g.applyMatrix4(matrix), made.crooked, world) : g.applyMatrix4(matrix));
/** One body made ready for pouring: in its place, with its colour in every point and its stuff laid at the right size. */
export function ready(b: Body, matrix: THREE.Matrix4, stuffName: string, colour: THREE.Color, made?: Made, world?: THREE.Matrix4): THREE.BufferGeometry {
  const g = SIMPLE[b.is]!(b, made);
  const laid = LAID.has(stuffName) && (b.is === 'box' || b.is === 'cut');
  if (laid) {
    const [x, y, z, at] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3().setFromMatrixPosition(matrix)];
    matrix.extractBasis(x, y, z);
    const [a, h, d] = [at.dot(x.normalize()), at.dot(y.normalize()), at.dot(z.normalize())];
    boxed(g.translate(a, h, d)).translate(-a, -h, -d);
  }
  const plain = g.index ? g.toNonIndexed() : g;
  const uv = plain.attributes.uv as THREE.BufferAttribute;
  const [k, du, dv] = [1 / tileSize(stuffName), laid ? 0 : ((count * 0.37) % 1) * 5, laid ? 0 : ((count * 0.61) % 1) * 5];
  count += 1;
  // The grain of a plank runs along its longer side.
  const lie = b.grain === 'x' || (b.grain === undefined && LONG.has(stuffName) && b.is === 'box' && (b.size?.[0] ?? 0) > (b.size?.[1] ?? 0) && (b.size?.[0] ?? 0) > (b.size?.[2] ?? 0));
  for (let i = 0; i < uv.count; i++) lie ? uv.setXY(i, uv.getY(i) * k + du, uv.getX(i) * k + dv) : uv.setXY(i, uv.getX(i) * k + du, uv.getY(i) * k + dv);
  const n = plain.attributes.position!.count;
  const colours = new Float32Array(n * 3);
  const own = 1 + (made?.vary ?? 0) * (((count * 0.754877) % 1) * 2 - 1);
  for (let i = 0; i < n; i++) colours.set([colour.r * own, colour.g * own, colour.b * own], i * 3);
  plain.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  plain.applyMatrix4(matrix);
  return made?.crooked ? bend(plain, made.crooked, world) : plain;
}
export const startCount = () => (count = 0);
