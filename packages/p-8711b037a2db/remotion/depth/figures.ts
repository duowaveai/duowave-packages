// People made of simple bodies on the bones of people.ts: a puppet of felt and clay, a small figure of flat faces, a
// space suit, a plain person seen from afar. They stand, walk and point as the scanned man does, for the bones are his; only what is hung on
// them differs. So a woman, an old man and a child need no files at all.
//
// A body is written down in the pose the bones rest in: metres, x to its own left, y up, z to where it looks.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Vec } from './film';
import { matrixOf, ready, type Body, type Made } from './shapes';

export type FigureStyle = 'puppet' | 'block' | 'suit' | 'plain';
export type Dress = {
  /** man, woman, old, boy, girl. */
  who?: string;
  coat?: string; legs?: string; shoes?: string; skin?: string;
  /** Colour of the hair and how it is worn: short, long, bun, curls, bald. */
  hair?: string; cut?: string;
  /** A moustache or a beard. */
  beard?: 'moustache' | 'full';
  glasses?: boolean;
  /** How much of the light it gives back; how much of the face's colour has gone. */
  dark?: number; pale?: number;
  /** A suit with its helmet on. */
  helmet?: boolean;
  wears?: Body[];
};
/** The rest place of every bone, by its name, in metres; and its number. */
export type Rest = { at: Record<string, Vec>; index: Record<string, number>; count: number };
/** Bones of a figure's own face: they hang on the head and turn about a point. */
export type FaceBone = { name: 'pupilL' | 'pupilR' | 'lidL' | 'lidR' | 'browL' | 'browR' | 'mouth' | 'gape'; at: Vec };
export type Figure = { /** One body per stuff. */ parts: { stuff: string; g: THREE.BufferGeometry }[]; face: FaceBone[]; /** How much larger than a real one the head is: hats are; and how much higher they sit. */ head: number; lift?: number; /** Of the whole height. */ tall: number };

type Bind = { bone: number; weight: number }[];
/** Round places of another colour that has no edge: the cheeks. */
type Blush = { at: Vec[]; r: number; c: string; k: number };
/** A piece of the figure, before it is poured together with the others of its stuff. */
type Piece = { stuff: string; g: THREE.BufferGeometry };

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const smooth = (v: number, a: number, b: number) => {
  const k = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
const add = (a: Vec, b: Vec, k = 1): Vec => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

class Tailor {
  readonly pieces: Piece[] = [];
  constructor(readonly rest: Rest, private look: { stuff: (name: string) => string; colour: (c: string) => THREE.Color; made?: Made }, private dark: number) {}

  bone(name: string): number {
    const i = this.rest.index[name];
    if (i === undefined) throw new Error(`a figure has no bone "${name}"`);
    return i;
  }
  private colour(c: string) { return this.look.colour(c).multiplyScalar(this.dark); }

  /** Simple bodies hung on one bone, told in the figure's own metres. */
  hang(bone: string, ...bodies: Body[]) {
    const i = this.bone(bone);
    const walk = (list: Body[], matrix: THREE.Matrix4) => {
      for (const body of list) {
        const own = matrix.clone().multiply(matrixOf(body.at, body.turn, body.big));
        if (body.is === 'group') { walk(body.has ?? [], own); continue; }
        const stuff = this.look.stuff(body.m ?? 'plain');
        this.sew(stuff, ready(body, own, stuff, this.colour(body.c ?? '#cccccc'), this.look.made), () => [{ bone: i, weight: 1 }]);
      }
    };
    walk(bodies, new THREE.Matrix4());
  }

  private sew(stuff: string, g: THREE.BufferGeometry, bind: (i: number) => Bind) {
    const n = g.attributes.position!.count;
    const [bones, weights] = [new Uint8Array(n * 4), new Float32Array(n * 4)];
    for (let i = 0; i < n; i++) bind(i).forEach(({ bone, weight }, k) => { bones[i * 4 + k] = bone; weights[i * 4 + k] = weight; });
    g.setAttribute('skinIndex', new THREE.BufferAttribute(bones, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4));
    this.pieces.push({ stuff, g });
  }

  /** Rings of points sewn into one skin: every ring knows which bones it follows. */
  private skin(name: string, c: string, rings: { at: Vec; side: Vec; other: Vec; rx: number; ry: number; long: number; bind: Bind }[], sides: number, blush?: Blush) {
    const stuff = this.look.stuff(name);
    const [p, uv, index, own]: [number[], number[], number[], Bind[]] = [[], [], [], []];
    rings.forEach(({ at, side, other, rx, ry, long, bind }, i) => {
      for (let k = 0; k <= sides; k++) {
        const [x, y] = [Math.cos((k / sides) * 2 * Math.PI) * rx, Math.sin((k / sides) * 2 * Math.PI) * ry];
        p.push(at[0] + side[0] * x + other[0] * y, at[1] + side[1] * x + other[1] * y, at[2] + side[2] * x + other[2] * y);
        uv.push((k / sides) * 6.28 * Math.max(rx, 0.02), long);
        own.push(bind);
        if (i && k) {
          const [a, b] = [(i - 1) * (sides + 1) + k - 1, i * (sides + 1) + k - 1];
          index.push(a, a + 1, b, b, a + 1, b + 1);
        }
      }
    });
    const whole = new THREE.BufferGeometry();
    whole.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    whole.setIndex(index);
    whole.computeVertexNormals();
    // Where the ring closes, its first and its last point are one: they look the same way.
    const n = whole.attributes.normal as THREE.BufferAttribute;
    for (let i = 0; i < rings.length; i++) {
      const [a, b] = [i * (sides + 1), i * (sides + 1) + sides];
      const mean = new THREE.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
      n.setXYZ(a, mean.x, mean.y, mean.z);
      n.setXYZ(b, mean.x, mean.y, mean.z);
    }
    const colour = this.colour(c);
    const paint = new Float32Array((p.length / 3) * 3);
    const red = blush && this.colour(blush.c);
    for (let i = 0; i < paint.length; i += 3) {
      const k = blush ? blush.k * Math.min(1, blush.at.reduce((sum, at) => sum + Math.exp(-((p[i]! - at[0]) ** 2 + (p[i + 1]! - at[1]) ** 2 + (p[i + 2]! - at[2]) ** 2) / blush.r ** 2), 0)) : 0;
      paint.set(red ? [lerp(colour.r, red.r, k), lerp(colour.g, red.g, k), lerp(colour.b, red.b, k)] : [colour.r, colour.g, colour.b], i);
    }
    whole.setAttribute('uv', new THREE.Float32BufferAttribute(uv.map((v) => v * 3), 2));
    whole.setAttribute('color', new THREE.BufferAttribute(paint, 3));
    const order = whole.index!.array;
    this.sew(stuff, whole.toNonIndexed(), (i) => own[order[i]!]!);
  }

  /** A sleeve, a trouser leg, a finger: a soft tube along the joints. Near a joint its rings follow both bones, so it bends and does not break. */
  sleeve(name: string, c: string, joints: { bone: string; at: Vec }[], radius: (k: number) => number, { sides = 14, step = 0.022, soft = 0.055, flat = 1, /** Its first end is round, not cut. */ round = false } = {}) {
    const at = joints.map((one) => new THREE.Vector3(...one.at));
    const ends = [0];
    for (let i = 1; i < at.length; i++) ends.push(ends[i - 1]! + at[i]!.distanceTo(at[i - 1]!));
    const whole = ends[ends.length - 1]!;
    const rows = Math.max(joints.length, Math.round(whole / step));
    const [side, rings]: [THREE.Vector3, Parameters<Tailor['skin']>[2]] = [new THREE.Vector3(0, 0, 1), []];
    for (let i = -1; i <= rows + 1; i++) {
      // Both ends are closed by a point in the middle of them.
      const s = (Math.min(rows, Math.max(0, i)) / rows) * whole;
      const n = Math.min(at.length - 2, Math.max(0, ends.findLastIndex((end) => s >= end - 1e-9)));
      const here = at[n]!.clone().lerp(at[n + 1]!, (s - ends[n]!) / (ends[n + 1]! - ends[n]!));
      const way = at[n + 1]!.clone().sub(at[n]!).normalize();
      // Beside a joint the ring stands across the middle of the two ways.
      for (const [m, k] of [[n - 1, 1 - smooth(s - ends[n]!, 0, soft)], [n + 1, smooth(s - ends[n + 1]!, -soft, 0)]] as const) if (k > 0 && m >= 0 && m < at.length - 1) way.lerp(at[m + 1]!.clone().sub(at[m]!).normalize(), k / 2).normalize();
      side.addScaledVector(way, -side.dot(way)).normalize();
      const other = way.clone().cross(side);
      const bind: Bind = [];
      // A bone moves what lies between its own joint and the next one.
      const before = n > 0 ? 0.5 * (1 - smooth(s - ends[n]!, -soft, soft)) * 2 : 0;
      const after = n < joints.length - 2 ? 0.5 * smooth(s - ends[n + 1]!, -soft, soft) * 2 : 0;
      if (before > 0) bind.push({ bone: this.bone(joints[n - 1]!.bone), weight: before });
      if (after > 0) bind.push({ bone: this.bone(joints[n + 1]!.bone), weight: after });
      bind.unshift({ bone: this.bone(joints[n]!.bone), weight: 1 - before - after });
      const own = radius(s / whole);
      const r = i < 0 || i > rows ? 0.0004 : round && s < own ? Math.sqrt(Math.max(0.0001, 1 - (1 - s / own) ** 2)) * own : own;
      rings.push({ at: [here.x, here.y, here.z], side: [side.x, side.y, side.z], other: [other.x, other.y, other.z], rx: r, ry: r * flat, long: s, bind });
    }
    this.skin(name, c, rings, sides);
  }

  /** The body itself: rows [height, half its width, half its depth, how far forward], sewn to the back's bones by their height. */
  trunk(name: string, c: string, rows: number[][], sides = 24) {
    const back = ['Pelvis', 'Spine', 'Spine1', 'Spine2'].map((bone) => ({ bone: this.bone(bone), y: this.rest.at[bone]![1] }));
    const line = new THREE.CatmullRomCurve3(rows.map(([y, w, d]) => new THREE.Vector3(y, w, d)), false, 'centripetal');
    const lean = (y: number) => {
      const i = Math.max(1, rows.findIndex(([to]) => to! >= y));
      const [a, b] = [rows[i - 1]!, rows[i] ?? rows[rows.length - 1]!];
      return lerp(a[3] ?? 0, b[3] ?? 0, Math.min(1, Math.max(0, (y - a[0]!) / Math.max(1e-6, b[0]! - a[0]!))));
    };
    const many = sides < 10 ? rows.length - 1 : rows.length * 4;
    const rings = Array.from({ length: many + 1 }, (_, i) => {
      const { x: y, y: w, z: d } = line.getPoint(i / many);
      const n = back.findLastIndex((one) => y >= one.y);
      const [a, b] = [back[Math.max(0, n)]!, back[Math.min(back.length - 1, n + 1)]!];
      const k = a === b || n < 0 ? 0 : smooth(y, a.y, b.y);
      return { at: [0, y, lean(y)] as Vec, side: [1, 0, 0] as Vec, other: [0, 0, 1] as Vec, rx: Math.max(0.0004, w), ry: Math.max(0.0004, d), long: y, bind: k > 0 && k < 1 ? [{ bone: a.bone, weight: 1 - k }, { bone: b.bone, weight: k }] : [{ bone: k ? b.bone : a.bone, weight: 1 }] };
    });
    // Told from the foot up, seen from outside: the ring runs the other way about.
    this.skin(name, c, rings.map((ring) => ({ ...ring, other: [0, 0, -1] as Vec })), sides);
  }

  /** A body that hangs on one bone, told by its rows from below: [height, half its width, half its depth, how far forward], from that bone. A head is one. */
  shell(bone: string, name: string, c: string, rows: number[][], blush?: Blush, sides = 44, many = rows.length * 5) {
    const at = this.rest.at[bone]!;
    const line = new THREE.CatmullRomCurve3(rows.map(([y, w, d]) => new THREE.Vector3(y, w, d)), false, 'centripetal');
    const lean = new THREE.CatmullRomCurve3(rows.map(([y, , , z = 0]) => new THREE.Vector3(y, z, 0)), false, 'centripetal');
    this.skin(name, c, Array.from({ length: many + 1 }, (_, i) => {
      const { x: y, y: w, z: d } = line.getPoint(i / many);
      return { at: add(at, [0, y, lean.getPoint(i / many).y]), side: [1, 0, 0] as Vec, other: [0, 0, -1] as Vec, rx: Math.max(0.0004, w), ry: Math.max(0.0004, d), long: y, bind: [{ bone: this.bone(bone), weight: 1 }] };
    }), sides, blush && { ...blush, at: blush.at.map((one) => add(at, one)) });
  }

  /** One body per stuff, in the hundredths of a metre the bones are told in. */
  whole(): Figure['parts'] {
    const by = new Map<string, THREE.BufferGeometry[]>();
    for (const { stuff, g } of this.pieces) by.set(stuff, [...(by.get(stuff) ?? []), g]);
    return [...by].map(([stuff, list]) => {
      for (const g of list) for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color', 'skinIndex', 'skinWeight'].includes(name)) g.deleteAttribute(name);
      const g = list.length > 1 ? mergeGeometries(list, false) : list[0]!;
      if (!g) throw new Error('the pieces of a figure do not go together');
      return { stuff, g: g.scale(100, 100, 100) };
    });
  }
}

const shade = (c: string, k: number) => `#${new THREE.Color(c).convertLinearToSRGB().multiplyScalar(k).convertSRGBToLinear().getHexString()}`;
const mix = (a: string, b: string, k: number) => `#${new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString()}`;
const egg = (at: Vec, [x, y, z]: Vec, m: string, c: string, more: Partial<Body> = {}): Body => ({ is: 'ball', at: [at[0], at[1] - y, at[2]], size: [x, y * 2, z], m, c, ...more });

/** What everybody has if the place does not say. */
const WEAR: Record<string, Required<Pick<Dress, 'coat' | 'legs' | 'shoes' | 'skin' | 'hair' | 'cut'>> & { tall: number }> = {
  man: { coat: '#4d6c8c', legs: '#37363f', shoes: '#4b3023', skin: '#dca27e', hair: '#3b291e', cut: 'short', tall: 1 },
  woman: { coat: '#a8443c', legs: '#4a3b46', shoes: '#5a2f28', skin: '#e2ab88', hair: '#4a2a1c', cut: 'bob', tall: 0.94 },
  old: { coat: '#6f6a4c', legs: '#4b4540', shoes: '#3d2c22', skin: '#d9a483', hair: '#d8d4ca', cut: 'bald', tall: 0.95 },
  boy: { coat: '#c8893a', legs: '#3f5a74', shoes: '#7b2f28', skin: '#e4ad8a', hair: '#6a4526', cut: 'short', tall: 0.66 },
  girl: { coat: '#4f8a72', legs: '#7a4a5e', shoes: '#7b2f28', skin: '#e8b492', hair: '#7a4a24', cut: 'tails', tall: 0.66 },
};

/** Both sides at once: 1 is the figure's own left. */
const both = (one: (side: 1 | -1, name: 'L' | 'R') => void) => { one(1, 'L'); one(-1, 'R'); };

function puppet(t: Tailor, dress: Dress, own: (typeof WEAR)[string]): Omit<Figure, 'parts'> {
  const { at } = t.rest;
  const { coat = own.coat, legs = own.legs, shoes = own.shoes, hair = own.hair, cut = own.cut } = dress;
  const skin = mix(dress.skin ?? own.skin, '#cfd8d6', dress.pale ?? 0);
  const [lady, small] = [dress.who === 'woman' || dress.who === 'girl', own.tall < 0.8];
  const H = at.Head!;
  const up = (x: number, y: number, z: number): Vec => add(H, [x, y, z]);
  // The body: a coat that widens to its hem, a collar, three buttons.
  t.trunk('cloth', coat, lady
    ? [[0.62, 0.0, 0.0], [0.622, 0.2, 0.165], [0.7, 0.19, 0.155], [0.86, 0.155, 0.125], [1.02, 0.12, 0.1], [1.16, 0.122, 0.105], [1.3, 0.148, 0.112], [1.385, 0.168, 0.096], [1.445, 0.136, 0.076], [1.48, 0.068, 0.06], [1.505, 0.0, 0.0]]
    : [[0.74, 0.0, 0.0], [0.742, 0.172, 0.135], [0.84, 0.176, 0.142], [0.98, 0.172, 0.142, 0.004], [1.12, 0.17, 0.136, 0.006], [1.28, 0.186, 0.126], [1.375, 0.2, 0.108], [1.44, 0.17, 0.088], [1.478, 0.084, 0.07], [1.505, 0.0, 0.0]]);
  t.hang('Spine2', { is: 'line', r: 0.02, sides: 9, smooth: true, closed: true, points: Array.from({ length: 10 }, (_, i) => [0.066 * Math.sin((i / 5) * Math.PI), 1.478 + 0.012 * Math.cos((i / 5) * Math.PI) * -1, 0.004 + 0.062 * Math.cos((i / 5) * Math.PI)]), m: 'cloth', c: shade(coat, 0.72) });
  for (const [bone, y, z] of (lady ? [['Spine2', 1.36, 0.108], ['Spine1', 1.22, 0.114], ['Spine1', 1.08, 0.107]] : [['Spine2', 1.36, 0.118], ['Spine1', 1.21, 0.138], ['Spine', 1.06, 0.148], ['Pelvis', 0.91, 0.15]]) as [string, number, number][]) t.hang(bone, { is: 'rod', at: [0, y, z - 0.006], turn: [90, 0, 0], size: [0.0155, 0.014], round: 0.004, m: 'wood', c: shade(coat, 0.42) });
  t.hang('Neck', { is: 'rod', at: [0, 1.46, 0], size: [0.043, 0.16, 0.04], m: 'plain-felt', c: skin });
  both((side, name) => {
    const [arm, fore, hand] = [at[`${name}_UpperArm`]!, at[`${name}_Forearm`]!, at[`${name}_Hand`]!];
    t.sleeve('cloth', coat, [{ bone: `${name}_UpperArm`, at: add(arm, [side * -0.03, 0.012, 0]) }, { bone: `${name}_Forearm`, at: fore }, { bone: `${name}_Hand`, at: hand }], (k) => lerp(lady ? 0.052 : 0.062, lady ? 0.037 : 0.043, smooth(k, 0, 0.5)) * (k > 0.965 ? 0.93 : 1), { round: true, sides: 20 });
    // The shoulder: a round slope from the neck to the arm, and the arm's own end is as thick as it.
    const wide = lady ? 0.051 : 0.061;
    const joint = add(arm, [side * -0.016, -0.004, 0]);
    t.hang(`${name}_Clavicle`, egg(joint, [wide, wide, wide], 'cloth', coat));
    t.sleeve('cloth', coat, [{ bone: `${name}_Clavicle`, at: [side * 0.045, 1.442, 0] }, { bone: `${name}_Clavicle`, at: joint }], (k) => lerp(0.044, wide, k), { round: true, step: 0.012, sides: 20 });
    // The cuff, the palm and four fingers, a thumb among them.
    const way = new THREE.Vector3(...hand).sub(new THREE.Vector3(...fore)).normalize();
    t.sleeve('cloth', shade(coat, 0.72), [{ bone: `${name}_Forearm`, at: add(hand, [way.x, way.y, way.z], -0.026) }, { bone: `${name}_Forearm`, at: add(hand, [way.x, way.y, way.z], 0.004) }], () => (lady ? 0.041 : 0.048));
    const finger = (n: string, r: number) => {
      const [a, b, c] = [`${name}_Finger${n}`, `${name}_Finger${n}1`, `${name}_Finger${n}2`].map((bone) => at[bone]!) as [Vec, Vec, Vec];
      const tip = add(c, [c[0] - b[0], c[1] - b[1], c[2] - b[2]], 0.75);
      t.sleeve('plain-felt', skin, [{ bone: `${name}_Finger${n}`, at: a }, { bone: `${name}_Finger${n}1`, at: b }, { bone: `${name}_Finger${n}2`, at: c }, { bone: `${name}_Finger${n}2`, at: tip }], (k) => r * (k > 0.97 ? 0.7 : 1), { sides: 9, step: 0.009, soft: 0.009 });
    };
    const mid = at[`${name}_Finger2`]!;
    t.sleeve('plain-felt', skin, [{ bone: `${name}_Hand`, at: hand }, { bone: `${name}_Hand`, at: add(hand, [mid[0] - hand[0], mid[1] - hand[1], mid[2] - hand[2]], 1.08) }], (k) => lerp(0.029, 0.041, smooth(k, 0, 0.6)) * (k > 0.96 ? 0.8 : 1), { step: 0.012 });
    for (const n of ['1', '2', '3']) finger(n, 0.0155);
    finger('0', 0.0165);
    const [thigh, calf, foot] = [at[`${name}_Thigh`]!, at[`${name}_Calf`]!, at[`${name}_Foot`]!];
    t.sleeve('cloth', legs, [{ bone: `${name}_Thigh`, at: add(thigh, [0, 0.03, 0]) }, { bone: `${name}_Calf`, at: calf }, { bone: `${name}_Foot`, at: add(foot, [0, -0.03, 0]) }], (k) => lerp(lady ? 0.066 : 0.082, lady ? 0.042 : 0.06, smooth(k, 0, 0.6)), { soft: 0.07 });
    t.hang(`${name}_Foot`, { is: 'box', at: [foot[0] + side * 0.008, 0.012, foot[2] + 0.062], turn: [0, side * 9, 0], size: [0.112, 0.092, 0.27], round: 0.045, m: 'vinyl', c: shoes }, { is: 'box', at: [foot[0] + side * 0.008, 0, foot[2] + 0.062], turn: [0, side * 9, 0], size: [0.118, 0.024, 0.28], round: 0.011, m: 'plastic', c: '#2a211c' });
  });
  // The head in one piece, wider above; white eyes close together, a nose like a button.
  const k = small ? 1.12 : 1;
  // A woman's chin is narrower, a child's face is round and short.
  const [chin, low, out] = small ? [1, 0.026, 0.008] : lady ? [0.9, 0.006, 0] : [1, 0, 0];
  const blush: Blush | undefined = lady || small ? { at: [-1, 1].map((side) => [side * 0.084, 0.108 * k, 0.105 * k]), r: 0.03, c: mix(skin, '#e2452f', 0.6), k: 0.55 } : undefined;
  t.shell('Head', 'plain-felt', skin, small
    ? [[0.006, 0, 0, 0.036], [0.011, 0.046, 0.046, 0.035], [0.034, 0.083, 0.084, 0.031], [0.07, 0.112, 0.114, 0.026], [0.115, 0.133, 0.136, 0.021], [0.17, 0.146, 0.149, 0.017], [0.23, 0.149, 0.153, 0.014], [0.29, 0.133, 0.139, 0.01], [0.336, 0.093, 0.099, 0.006], [0.358, 0.041, 0.045, 0.004], [0.364, 0, 0, 0.004]]
    : [[-0.022 + low, 0, 0, 0.05], [-0.016 + low, 0.046 * chin, 0.046 * chin, 0.05], [0.012 + low, 0.081 * chin, 0.081 * chin, 0.044], [0.05 + low, 0.103 * chin, 0.103 * chin, 0.036], [0.1, 0.06 * (chin + 1), 0.12, 0.026], [0.16, 0.131, 0.133, 0.018], [0.215, 0.133, 0.137, 0.014], [0.265, 0.117, 0.123, 0.01], [0.302, 0.082, 0.088, 0.006], [0.321, 0.036, 0.04, 0.004], [0.325, 0, 0, 0.004]], blush);
  t.hang('Head',
    egg(up(0, 0.142 * k, 0.16 * k), lady || small ? [0.02, 0.021, 0.024] : [0.029, 0.034, 0.036], 'plain-felt', mix(skin, '#c4573f', 0.34)),
    ...[-1, 1].flatMap((side) => [
      egg(up(side * 0.133 * k, 0.142 * k, 0.012), [0.018, 0.034, 0.027], 'plain-felt', mix(skin, '#c4573f', 0.18)),
      egg(up(side * 0.047 * k, 0.2 * k, 0.112 * k), [0.036, 0.037, 0.034], 'glazed', '#f6f1e4'),
    ]));
  const wool = { m: 'yarn', c: hair };
  // Hair: a cap set back from the brow, and what hangs from it.
  const dome: Body = { is: 'dome', at: up(0, 0.168 * k, 0.012), turn: [cut === 'bald' ? -82 : -47, 0, 0], size: [0.15 * k, 0.172 * k, 0.16 * k], ...wool };
  const lock = (points: number[][], r: number): Body => ({ is: 'line', r, thin: 0.5, sides: 7, points: points.map(([x, y, z]) => up(x!, y!, z!)), ...wool });
  t.hang('Head', dome,
    ...(cut === 'bob' || cut === 'long' ? [egg(up(0, cut === 'long' ? 0.08 : 0.13, -0.045), [0.15, cut === 'long' ? 0.22 : 0.15, 0.112], 'yarn', hair), ...[-1, 1].map((side) => egg(up(side * 0.127, 0.13, 0.03), [0.032, 0.1, 0.052], 'yarn', hair))] : []),
    ...(cut === 'bun' ? [egg(up(0, 0.33, -0.05), [0.062, 0.055, 0.06], 'yarn', hair)] : []),
    ...(cut === 'tails' ? [-1, 1].flatMap((side) => [egg(up(side * 0.17, 0.2, -0.03), [0.045, 0.045, 0.045], 'yarn', hair), egg(up(side * 0.196, 0.125, -0.035), [0.038, 0.066, 0.038], 'yarn', hair)]) : []),
    ...(cut === 'curls' ? Array.from({ length: 22 }, (_, i) => { const [a, y] = [i * 2.4, 0.2 + 0.13 * ((i * 0.37) % 1)]; const r = Math.sqrt(Math.max(0.05, 1 - ((y - 0.168) / 0.17) ** 2)); return egg(up(0.14 * r * Math.sin(a), y, Math.min(0.05, 0.012 + 0.145 * r * Math.cos(a))), [0.04, 0.04, 0.04], 'yarn', hair); }) : []),
    ...(cut === 'short' ? [-0.075, -0.03, 0.015].map((x, i) => lock([[x, (0.33 - 0.004 * i) * k, 0.02], [x + 0.02, 0.338 * k, 0.075], [x + 0.045, 0.312 * k, 0.122], [x + 0.066, 0.284 * k, 0.138]], 0.024)) : []),
    ...(cut === 'bald' ? [-1, 1].map((side) => egg(up(side * 0.126, 0.155, -0.03), [0.03, 0.05, 0.06], 'yarn', hair)) : []));
  if (dress.beard || dress.who === 'old') {
    t.hang('Head', ...[-1, 1].map((side) => lock([[side * 0.006, 0.112, 0.158], [side * 0.045, 0.1, 0.148], [side * 0.086, 0.106, 0.118]], 0.017)),
      ...(dress.beard === 'full' ? [egg(up(0, 0.028, 0.056), [0.094, 0.08, 0.09], 'yarn', hair)] : []));
  }
  if (dress.glasses) t.hang('Head', ...[-1, 1].map((side): Body => ({ is: 'line', r: 0.0045, sides: 7, smooth: true, closed: true, points: Array.from({ length: 10 }, (_, i) => up(side * 0.048 * k + 0.046 * Math.sin((i / 5) * Math.PI), 0.2 * k + 0.044 * Math.cos((i / 5) * Math.PI), 0.152)), m: 'steel', c: '#b9893c' })), { is: 'line', r: 0.004, points: [up(-0.006, 0.2 * k, 0.156), up(0.006, 0.2 * k, 0.156)], m: 'steel', c: '#b9893c' });
  // What moves of itself in the face hangs on bones of its own.
  const eye = (side: number): Vec => up(side * 0.047 * k, 0.2 * k, 0.112 * k);
  const face: FaceBone[] = [];
  const count = t.rest.count;
  const own_ = (name: FaceBone['name'], about: Vec, ...bodies: Body[]) => {
    t.rest.index[name] = count + face.length;
    face.push({ name, at: about });
    t.hang(name, ...bodies);
  };
  both((side, name) => {
    const c = eye(side);
    own_(`pupil${name}`, c, egg(add(c, [side * -0.004, -0.002, 0.0295]), [0.0145, 0.016, 0.0075], 'glazed', '#15100e'));
    own_(`lid${name}`, c, { is: 'dome', at: c, turn: [-58, 0, 0], size: [0.0395, 0.0405, 0.0375], m: 'plain-felt', c: shade(skin, 0.9) });
    own_(`brow${name}`, up(side * 0.052, 0.262 * k, 0.13), { is: 'line', r: small || lady ? 0.0075 : 0.0115, sides: 8, smooth: true, points: [up(side * 0.02, 0.247 * k, 0.144 * k), up(side * 0.052, 0.257 * k, 0.139 * k), up(side * 0.088, 0.247 * k, 0.117 * k)], m: 'yarn', c: cut === 'bald' ? shade(hair, 0.9) : hair });
  });
  const lip = lady ? '#a8322c' : mix(skin, '#6e2219', 0.72);
  own_('mouth', up(0, 0.066 + low * 0.6, 0.134), { is: 'line', r: 0.0062, sides: 8, smooth: true, points: [[-0.04, 0.012, 0.122], [-0.02, -0.002, 0.134], [0, -0.007, 0.139], [0.02, -0.002, 0.134], [0.04, 0.012, 0.122]].map(([x, y, z]) => up(x! * (lady || small ? 0.8 : 1), 0.066 + low * 0.6 + y!, z! + out)), m: 'plain-felt', c: lip });
  own_('gape', up(0, 0.058 + low * 0.6, 0.128), egg(up(0, 0.058 + low * 0.6, 0.128 + out), [0.027, 0.03, 0.018], 'plain-felt', '#3a100d'));
  return { face, head: 1.66 * k, lift: 0.034 * k, tall: own.tall };
}

/** A small figure of flat faces: from the height of a bird a head, a coat and two dots are enough. */
function block(t: Tailor, dress: Dress, own: (typeof WEAR)[string]): Omit<Figure, 'parts'> {
  const { at } = t.rest;
  const { coat = own.coat, legs = own.legs, shoes = own.shoes, hair = own.hair, cut = own.cut } = dress;
  const skin = mix(dress.skin ?? own.skin, '#cfd8d6', dress.pale ?? 0);
  const lady = dress.who === 'woman' || dress.who === 'girl';
  const H = at.Head!;
  const up = (x: number, y: number, z: number): Vec => add(H, [x, y, z]);
  t.trunk('plain', coat, lady ? [[0.56, 0, 0], [0.562, 0.215, 0.17], [1.02, 0.115, 0.1], [1.34, 0.15, 0.115], [1.44, 0.12, 0.09], [1.5, 0, 0]] : [[0.76, 0, 0], [0.762, 0.17, 0.125], [1.1, 0.165, 0.125], [1.34, 0.195, 0.13], [1.44, 0.15, 0.1], [1.5, 0, 0]], 7);
  t.hang('Neck', { is: 'rod', at: [0, 1.44, 0], size: [0.055, 0.17, 0.05], sides: 6, m: 'plain', c: shade(skin, 0.86) });
  both((side, name) => {
    const [arm, fore, hand] = [at[`${name}_UpperArm`]!, at[`${name}_Forearm`]!, at[`${name}_Hand`]!];
    const mid = at[`${name}_Finger2`]!;
    t.sleeve('plain', coat, [{ bone: `${name}_UpperArm`, at: add(arm, [side * -0.02, 0.01, 0]) }, { bone: `${name}_Forearm`, at: fore }, { bone: `${name}_Hand`, at: hand }], (k) => lerp(0.062, 0.05, k), { sides: 6, step: 0.2, soft: 0.03 });
    t.sleeve('plain', skin, [{ bone: `${name}_Hand`, at: hand }, { bone: `${name}_Hand`, at: add(hand, [mid[0] - hand[0], mid[1] - hand[1], mid[2] - hand[2]], 1.5) }], () => 0.046, { sides: 5, step: 0.2 });
    const [thigh, calf, foot] = [at[`${name}_Thigh`]!, at[`${name}_Calf`]!, at[`${name}_Foot`]!];
    t.sleeve('plain', legs, [{ bone: `${name}_Thigh`, at: add(thigh, [0, 0.02, 0]) }, { bone: `${name}_Calf`, at: calf }, { bone: `${name}_Foot`, at: add(foot, [0, -0.03, 0]) }], (k) => lerp(0.088, 0.066, k), { sides: 6, step: 0.3, soft: 0.04 });
    t.hang(`${name}_Foot`, { is: 'box', at: [foot[0] + side * 0.006, 0, foot[2] + 0.05], size: [0.125, 0.1, 0.27], round: 0.03, m: 'plain', c: shoes });
  });
  t.hang('Head',
    { is: 'box', at: up(0, 0, 0.012), size: [0.245, 0.285, 0.24], round: 0.055, m: 'plain', c: skin },
    { is: 'box', at: up(0, 0.1, 0.138), size: [0.045, 0.05, 0.05], round: 0.012, m: 'plain', c: mix(skin, '#c4573f', 0.22) },
    ...(cut === 'bald' ? [-1, 1].map((side): Body => ({ is: 'box', at: up(side * 0.122, 0.08, -0.03), size: [0.04, 0.12, 0.17], round: 0.012, m: 'plain', c: hair })) : [
      // Under a hat the hair is only at the back.
      ...(dress.wears?.length ? [] : [{ is: 'box', at: up(0, 0.222, -0.006), size: [0.268, 0.1, 0.268], round: 0.04, m: 'plain', c: hair } as Body]),
      { is: 'box', at: up(0, lady ? -0.02 : 0.1, -0.092), size: [lady ? 0.28 : 0.262, lady ? 0.28 : 0.17, 0.1], round: 0.03, m: 'plain', c: hair } as Body,
      ...(lady ? [-1, 1].map((side): Body => ({ is: 'box', at: up(side * 0.128, 0, -0.01), size: [0.04, 0.26, 0.17], round: 0.014, m: 'plain', c: hair })) : []),
    ]),
    ...(dress.beard || dress.who === 'old' ? [{ is: 'box', at: up(0, 0.045, 0.13), size: [0.14, 0.04, 0.05], round: 0.012, m: 'plain', c: hair } as Body] : []));
  const face: FaceBone[] = [];
  both((side, name) => {
    t.rest.index[`lid${name}`] = t.rest.count + face.length;
    const c = up(side * 0.058, 0.158, 0.132);
    face.push({ name: `lid${name}`, at: c });
    t.hang(`lid${name}`, { is: 'box', at: add(c, [0, -0.021, -0.004]), size: [0.03, 0.042, 0.012], round: 0.003, m: 'plain', c: '#1b1714' });
  });
  return { face, head: 1.52, lift: 0.055, tall: own.tall };
}

/** Somebody seen from afar in a world as in life: the measures of a person, a face that is only its shadows. */
function plain(t: Tailor, dress: Dress, own: (typeof WEAR)[string]): Omit<Figure, 'parts'> {
  const { at } = t.rest;
  const { coat = own.coat, legs = own.legs, shoes = own.shoes, hair = own.hair } = dress;
  const skin = mix(dress.skin ?? own.skin, '#cfd8d6', dress.pale ?? 0);
  const lady = dress.who === 'woman' || dress.who === 'girl';
  const H = at.Head!;
  const up = (x: number, y: number, z: number): Vec => add(H, [x, y, z]);
  t.trunk('cloth', coat, lady ? [[0.5, 0, 0], [0.502, 0.2, 0.16], [0.86, 0.165, 0.128], [1.03, 0.118, 0.096], [1.24, 0.138, 0.115], [1.36, 0.14, 0.095], [1.43, 0.09, 0.066], [1.48, 0.045, 0.045], [1.5, 0, 0]] : [[0.78, 0, 0], [0.782, 0.165, 0.12], [1.05, 0.158, 0.118], [1.3, 0.18, 0.12], [1.4, 0.15, 0.092], [1.46, 0.07, 0.06], [1.5, 0, 0]]);
  t.hang('Neck', { is: 'rod', at: [0, 1.44, -0.004], size: [0.047, 0.17, 0.043], m: 'plain', c: skin });
  both((side, name) => {
    const [arm, fore, hand, mid] = [at[`${name}_UpperArm`]!, at[`${name}_Forearm`]!, at[`${name}_Hand`]!, at[`${name}_Finger2`]!];
    t.sleeve('cloth', coat, [{ bone: `${name}_UpperArm`, at: add(arm, [side * -0.05, 0.026, 0]) }, { bone: `${name}_Forearm`, at: fore }, { bone: `${name}_Hand`, at: hand }], (k) => lerp(lady ? 0.047 : 0.058, lady ? 0.03 : 0.037, k), { round: true });
    t.sleeve('plain', skin, [{ bone: `${name}_Hand`, at: hand }, { bone: `${name}_Hand`, at: add(hand, [mid[0] - hand[0], mid[1] - hand[1], mid[2] - hand[2]], 1.9) }], (k) => lerp(0.024, 0.031, smooth(k, 0, 0.45)) * (1 - 0.6 * smooth(k, 0.55, 1)), { flat: 0.55, step: 0.012 });
    const [thigh, calf, foot] = [at[`${name}_Thigh`]!, at[`${name}_Calf`]!, at[`${name}_Foot`]!];
    t.sleeve('cloth', legs, [{ bone: `${name}_Thigh`, at: thigh }, { bone: `${name}_Calf`, at: calf }, { bone: `${name}_Foot`, at: add(foot, [0, -0.03, 0]) }], (k) => lerp(0.078, lady ? 0.036 : 0.055, k), { soft: 0.07 });
    t.hang(`${name}_Foot`, { is: 'box', at: [foot[0], 0, foot[2] + 0.06], size: [0.088, 0.075, 0.26], round: 0.034, m: 'vinyl', c: shoes });
  });
  t.hang('Head',
    egg(up(0, 0.115, 0.016), [0.075, 0.108, 0.09], 'plain', skin),
    egg(up(0, 0.104, 0.106), [0.011, 0.017, 0.015], 'plain', skin),
    { is: 'dome', at: up(0, 0.13, 0.004), turn: [-22, 0, 0], size: [0.092, 0.11, 0.104], m: 'cloth', c: hair },
    ...(lady ? [egg(up(0, 0.075, -0.045), [0.098, 0.135, 0.075], 'cloth', hair)] : []),
    ...[-1, 1].flatMap((side) => [egg(up(side * 0.03, 0.118, 0.091), [0.0135, 0.0065, 0.006], 'plain', '#1d0f0a'), egg(up(side * 0.032, 0.138, 0.088), [0.017, 0.003, 0.006], 'plain', hair)]),
    egg(up(0, 0.058, 0.093), [0.02, 0.0045, 0.006], 'plain', lady ? '#8a3a33' : mix(skin, '#6e2219', 0.5)));
  return { face: [], head: 1, tall: own.tall };
}

const collar = (r: number, y: number) => Array.from({ length: 14 }, (_, i) => [r * Math.sin((i / 7) * Math.PI), y - 0.02 * Math.cos((i / 7) * Math.PI), 0.01 + r * Math.cos((i / 7) * Math.PI)]);
/** The helmet that is on: a white shell, a visor with gold on it that shows the room and not the face, a lamp at either side. */
const HELMET = (c: string): Body[] => {
  const [y, z] = [1.668, 0.012];
  const rim = Array.from({ length: 20 }, (_, i) => { const a = (i / 10) * Math.PI; const [x, up] = [0.128 * Math.sin(a) * (1 + 0.1 * Math.cos(2 * a) ** 2), 0.108 * Math.cos(a)]; return [x, y + 0.004 + up, z + 0.02 + Math.sqrt(Math.max(0.001, 0.0272 - x * x - up * up))]; });
  return [
    egg([0, y, z - 0.012], [0.168, 0.176, 0.176], 'enamel', mix(c, '#f1efe8', 0.7)),
    egg([0, y + 0.004, z + 0.02], [0.156, 0.142, 0.164], 'visor', '#e2a94c'),
    { is: 'line', r: 0.011, sides: 9, smooth: true, closed: true, points: rim, m: 'plastic', c: '#33383d' },
    ...[-1, 1].flatMap((side): Body[] => [
      { is: 'rod', at: [side * 0.158, y + 0.03, z - 0.03], turn: [0, 0, side * -90], size: [0.036, 0.03], m: 'plastic', c: '#33383d' },
      { is: 'box', at: [side * 0.176, y + 0.068, z + 0.03], size: [0.03, 0.036, 0.07], round: 0.009, m: 'plastic', c: '#4a5056' },
      { is: 'rod', at: [side * 0.176, y + 0.086, z + 0.064], turn: [90, 0, 0], size: [0.0125, 0.004], m: 'plastic', c: '#f4fbff' },
    ]),
  ];
};
/** A space suit: thick sleeves with rings at the joints, a box on the back, a ball of glass over the head if it is on. */
function suit(t: Tailor, dress: Dress, own: (typeof WEAR)[string]): Omit<Figure, 'parts'> {
  const { at } = t.rest;
  // It is made in one piece, of one colour, whatever they wear under it.
  const { coat = '#d9d6cc' } = dress;
  const legs = coat;
  const dark = '#2b2e33';
  // Bands of another colour on the arms and the legs: somebody small is told from others by them.
  const tint = new THREE.Color(coat).getHSL({ h: 0, s: 0, l: 0 });
  const band = tint.s > 0.3 && (tint.h < 0.14 || tint.h > 0.93) ? '#eceae2' : '#dd6a2c';
  t.trunk('nylon', coat, [[0.74, 0, 0], [0.742, 0.17, 0.135], [0.86, 0.19, 0.152], [0.98, 0.175, 0.145], [1.14, 0.188, 0.155], [1.3, 0.2, 0.158], [1.4, 0.178, 0.142], [1.466, 0.142, 0.128], [1.508, 0.124, 0.122], [1.512, 0, 0]]);
  t.hang('Pelvis', { is: 'line', r: 0.016, sides: 8, smooth: true, closed: true, points: Array.from({ length: 12 }, (_, i) => [0.186 * Math.sin((i / 6) * Math.PI), 0.955, 0.156 * Math.cos((i / 6) * Math.PI)]), m: 'rubber', c: dark });
  // The box on the chest with its lights, the box on the back, two hoses.
  t.hang('Spine2',
    { is: 'box', at: [0, 1.2, 0.158], size: [0.2, 0.12, 0.05], round: 0.012, m: 'plastic', c: '#3a3f45' },
    ...[['#ff5a3a', -0.06], ['#ffc34d', -0.02], ['#7fe08a', 0.02]].map(([c, x]): Body => ({ is: 'box', at: [x as number, 1.27, 0.184], size: [0.02, 0.012, 0.006], round: 0.002, m: 'plastic', c: c as string })),
    { is: 'box', at: [0.052, 1.212, 0.184], size: [0.07, 0.034, 0.006], round: 0.002, m: 'plastic', c: '#101316' },
    { is: 'box', at: [0, 1.02, -0.22], size: [0.32, 0.46, 0.15], round: 0.035, m: 'enamel', c: shade(coat, 0.86) },
    ...[-1, 1].map((side): Body => ({ is: 'line', r: 0.015, sides: 9, smooth: true, points: [[side * 0.12, 1.42, -0.18], [side * 0.17, 1.5, -0.04], [side * 0.12, 1.4, 0.13], [side * 0.07, 1.31, 0.17]], m: 'rubber', c: dark })),
    // The ring the helmet is locked to, lower in front.
    { is: 'line', r: 0.019, sides: 12, smooth: true, closed: true, points: collar(0.126, 1.514), m: 'steel', c: '#c9c5ba' },
    { is: 'line', r: 0.012, sides: 10, smooth: true, closed: true, points: collar(0.119, 1.538), m: 'rubber', c: dark });
  if (dress.helmet) t.hang('Head', ...HELMET(coat));
  both((side, name) => {
    const [arm, fore, hand, mid] = [at[`${name}_UpperArm`]!, at[`${name}_Forearm`]!, at[`${name}_Hand`]!, at[`${name}_Finger2`]!];
    const fold = (k: number, r: number) => r * (1 + 0.035 * Math.sin(k * 60));
    // The shoulder: a round slope from under the ring to the arm, whose own end is as thick as it.
    const [wide, joint] = [0.08, add(arm, [side * -0.014, -0.01, 0])];
    t.hang(`${name}_Clavicle`, egg(joint, [wide, wide, wide], 'nylon', coat));
    t.sleeve('nylon', coat, [{ bone: `${name}_Clavicle`, at: [side * 0.07, 1.436, 0] }, { bone: `${name}_Clavicle`, at: joint }], (k) => lerp(0.068, wide, k), { round: true, step: 0.012, sides: 20 });
    const strip = (bone: string, a: Vec, b: Vec, from: number, to: number, r: number) => t.sleeve('nylon', band, [from, to].map((k) => ({ bone: `${name}_${bone}`, at: add(a, [b[0] - a[0], b[1] - a[1], b[2] - a[2]], k) })), () => r);
    strip('UpperArm', arm, fore, 0.4, 0.56, 0.0795);
    t.sleeve('nylon', coat, [{ bone: `${name}_UpperArm`, at: add(arm, [side * -0.03, 0.01, 0]) }, { bone: `${name}_Forearm`, at: fore }, { bone: `${name}_Hand`, at: hand }], (k) => fold(k, lerp(0.082, 0.058, k)), { step: 0.012, round: true });
    const way = new THREE.Vector3(...hand).sub(new THREE.Vector3(...fore)).normalize();
    const along = (from: number, to: number, r: number, m: string, c: string) => t.sleeve(m, c, [{ bone: `${name}_Forearm`, at: add(hand, [way.x, way.y, way.z], from) }, { bone: `${name}_Forearm`, at: add(hand, [way.x, way.y, way.z], to) }], () => r);
    along(-0.05, -0.022, 0.065, 'steel', '#c9c5ba');
    t.sleeve('rubber', dark, [{ bone: `${name}_Hand`, at: add(hand, [way.x, way.y, way.z], -0.02) }, { bone: `${name}_Hand`, at: add(hand, [mid[0] - hand[0], mid[1] - hand[1], mid[2] - hand[2]], 1.1) }], (k) => lerp(0.05, 0.046, k), { flat: 0.75 });
    for (const n of ['0', '1', '2', '3']) {
      const [a, b, c] = [`${name}_Finger${n}`, `${name}_Finger${n}1`, `${name}_Finger${n}2`].map((bone) => at[bone]!) as [Vec, Vec, Vec];
      t.sleeve('rubber', dark, [{ bone: `${name}_Finger${n}`, at: a }, { bone: `${name}_Finger${n}1`, at: b }, { bone: `${name}_Finger${n}2`, at: c }, { bone: `${name}_Finger${n}2`, at: add(c, [c[0] - b[0], c[1] - b[1], c[2] - b[2]], 0.8) }], (k) => 0.018 * (k > 0.97 ? 0.7 : 1), { sides: 9, step: 0.009, soft: 0.009 });
    }
    const [thigh, calf, foot] = [at[`${name}_Thigh`]!, at[`${name}_Calf`]!, at[`${name}_Foot`]!];
    t.sleeve('nylon', legs, [{ bone: `${name}_Thigh`, at: add(thigh, [0, 0.03, 0]) }, { bone: `${name}_Calf`, at: calf }, { bone: `${name}_Foot`, at: add(foot, [0, 0.03, 0]) }], (k) => fold(k, lerp(0.105, 0.078, smooth(k, 0, 0.7))), { soft: 0.07, step: 0.014 });
    strip('Thigh', thigh, calf, 0.42, 0.53, 0.0985);
    t.hang(`${name}_Calf`, { is: 'box', at: [calf[0], calf[1] - 0.075, calf[2] + 0.07], size: [0.1, 0.13, 0.04], round: 0.018, m: 'rubber', c: dark });
    t.hang(`${name}_Foot`,
      { is: 'rod', at: [foot[0], 0.05, foot[2]], size: [0.088, 0.15, 0.084], m: 'nylon', c: shade(coat, 0.9) },
      { is: 'box', at: [foot[0] + side * 0.006, 0.02, foot[2] + 0.055], size: [0.138, 0.095, 0.3], round: 0.045, m: 'nylon', c: shade(coat, 0.9) },
      { is: 'box', at: [foot[0] + side * 0.006, 0, foot[2] + 0.055], size: [0.146, 0.034, 0.31], round: 0.014, m: 'rubber', c: dark });
  });
  return { face: [], head: 1, tall: own.tall };
}

const STYLES = { puppet, block, plain, suit };

/** A figure in its clothes, ready to be hung on the bones. */
export function figure(style: FigureStyle, dress: Dress, rest: Rest, look: { stuff: (name: string) => string; colour: (c: string) => THREE.Color; made?: Made }): Figure {
  const own = WEAR[dress.who ?? 'man'];
  if (!own) throw new Error(`there is no person "${dress.who}": there are ${Object.keys(WEAR).join(', ')}`);
  // What is sewn to somebody follows them: the bent world is not theirs.
  const tailor = new Tailor({ ...rest, index: { ...rest.index } }, { ...look, made: look.made && { ...look.made, crooked: 0 } }, dress.dark ?? 1);
  const made = STYLES[style](tailor, dress, own);
  return { ...made, parts: tailor.whole() };
}
export const WHO = Object.keys(WEAR);
