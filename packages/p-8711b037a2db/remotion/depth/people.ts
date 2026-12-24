// People of the looks with depth. A person is bones first: a recorded movement (standing, looking round, walking) and over it the
// directions of the limbs. So a pose is a line of data, { "R_UpperArm": [-0.2, 1, 0.3] } is a raised right arm, and it fits whoever wears it.
// The person looks along z; its own left is x, up is y.

import * as THREE from 'three';
import figureUrl from '../../assets/people/man.figure';
import movesUrl from '../../assets/people/men.moves';
import bodyUrl from '../../assets/people/man-body.jpg';
import bodyFormUrl from '../../assets/people/man-body-form.jpg';
import bodyShineUrl from '../../assets/people/man-body-shine.jpg';
import headUrl from '../../assets/people/man-head.jpg';
import headFormUrl from '../../assets/people/man-head-form.jpg';
import headShineUrl from '../../assets/people/man-head-shine.jpg';
import hairUrl from '../../assets/people/man-hair.webp';
import type { Vec } from './film';
import { figure, type Dress, type Figure, type FigureStyle, type Rest } from './figures';
import type { Body, Made } from './shapes';
import { airy } from './stuff';

export type Limbs = Record<string, Vec>;
export type Pose = {
  /** Where the limbs point to. */
  limbs?: Limbs;
  /** Degrees: turned to its left, down, to its shoulder. Shared by the neck and the head. */
  head?: Vec;
  /** The same for the back: turned, bent forward, to the side. */
  back?: Vec;
  eyes?: [number, number];
  /** How closed the hands are, 0..1: left, right. */
  fists?: [number, number];
  /** Metres the hips are moved by: a seated person is lower. */
  hips?: Vec;
  /** The face by the names of its movements: smile, brows, wide, blink, a … */
  face?: Record<string, number>;
};
/** What a person does when a number of the scene goes from 0 to 1. */
export type Act = { by: string; pose: string | Pose };
export type PersonData = Dress & {
  clip?: string;
  pose?: string | Pose;
  does?: Act[];
  /** Walks from its place to here, as the number goes from 0 to 1; its feet keep the pace of its way. */
  walk?: { by: string; to: Vec; clip?: string };
  /** Things on the head, in metres from the crown's middle; things in the hands. */
  wears?: Body[];
  holds?: { hand: 'L' | 'R'; /** Hangs from the hand upright, like a bag. */ hangs?: boolean; at?: Vec; turn?: Vec; has: Body[]; show?: string }[];
  /** Only its shadow is seen. */
  unseen?: boolean;
  /** Is rocked by what carries it, a train or a boat, `deg` degrees to each side while the number `by` is at 1. */
  rocks?: { by: string; deg: number };
  /** Looks about: how many degrees to each side at the most. */
  looks?: number;
  /** Begins its movement at another moment than the others. */
  phase?: number;
};

const down: Vec = [0, -1, 0];
export const POSES: Record<string, Pose> = {
  stand: {},
  // On a seat 0.45 m high, hands on the knees.
  sit: {
    hips: [0, -0.43, 0], back: [0, 2, 0], fists: [0.35, 0.35],
    limbs: { L_Thigh: [0.16, 0.02, 1], R_Thigh: [-0.16, 0.02, 1], L_Calf: [0.02, -1, 0.02], R_Calf: [-0.02, -1, 0.02], L_UpperArm: [0.22, -0.9, 0.16], R_UpperArm: [-0.22, -0.9, 0.16], L_Forearm: [-0.18, -0.42, 0.85], R_Forearm: [0.18, -0.42, 0.85], L_Hand: [-0.12, -0.3, 0.9], R_Hand: [0.12, -0.3, 0.9] },
  },
  // Asleep on that seat: the head has fallen, the hands lie one on the other.
  doze: {
    hips: [0, -0.43, 0], back: [0, 7, 1.5], head: [4, 34, 6], fists: [0.5, 0.5], face: { blink: 1 },
    limbs: { L_Thigh: [0.2, -0.02, 1], R_Thigh: [-0.2, -0.02, 1], L_Calf: [0.05, -1, 0.1], R_Calf: [-0.04, -1, 0.02], L_UpperArm: [0.26, -0.92, 0.2], R_UpperArm: [-0.26, -0.92, 0.2], L_Forearm: [-0.62, -0.42, 0.66], R_Forearm: [0.62, -0.38, 0.66], L_Hand: [-0.85, -0.28, 0.42], R_Hand: [0.85, -0.2, 0.4] },
  },
  // The right hand up at something over the head, the eyes on it.
  reach: { back: [-4, -5, -3], head: [-8, -30, 0], eyes: [0, -8], fists: [0.3, 0.45], limbs: { R_UpperArm: [-0.34, 0.86, 0.42], R_Forearm: [0.12, 0.96, 0.26], R_Hand: [0.1, 0.95, 0.2] } },
  // The arm drawn back with a tool, about to strike.
  swing: { back: [-14, -3, -4], head: [6, 4, 0], fists: [0.4, 1], limbs: { R_UpperArm: [-0.34, 0.62, -0.7], R_Forearm: [-0.04, 0.96, 0.24], R_Hand: [-0.02, 0.94, 0.3], L_UpperArm: [0.32, -0.62, 0.6], L_Forearm: [-0.1, 0.22, 0.95], L_Hand: [-0.1, 0.25, 0.95] } },
  strike: { back: [10, 10, 2], head: [0, 12, 0], fists: [0.4, 1], limbs: { R_UpperArm: [-0.42, 0.1, 0.9], R_Forearm: [0.12, 0.2, 0.97], R_Hand: [0.12, -0.1, 0.97], L_UpperArm: [0.32, -0.62, 0.6], L_Forearm: [-0.1, 0.22, 0.95], L_Hand: [-0.1, 0.25, 0.95] } },
  // Looks at the eye of the camera and lifts a finger: listen.
  hush: { head: [0, 6, 4], fists: [0.2, 0.2], limbs: { R_UpperArm: [-0.3, -0.5, 0.75], R_Forearm: [0.34, 0.92, 0.1], R_Hand: [0.2, 0.97, 0.1] } },
  knock: { head: [0, 4, 0], fists: [0.3, 1], limbs: { R_UpperArm: [-0.3, -0.35, 0.88], R_Forearm: [0.1, 0.62, 0.78], R_Hand: [0.1, 0.6, 0.78] } },
  give: { head: [0, 8, 0], back: [0, 5, 0], fists: [0.3, 0.5], limbs: { R_UpperArm: [-0.2, -0.6, 0.75], R_Forearm: [0.06, 0.06, 1], R_Hand: [0.04, 0.05, 1] } },
  phone: { head: [-6, 2, -9], fists: [0.3, 0.75], limbs: { R_UpperArm: [-0.52, -0.62, 0.55], R_Forearm: [0.42, 0.9, -0.1], R_Hand: [0.2, 0.97, -0.08] } },
  // Bent over something in both hands.
  read: { head: [0, 24, 0], back: [0, 4, 0], fists: [0.45, 0.45], eyes: [0, 10], limbs: { L_UpperArm: [0.24, -0.8, 0.42], R_UpperArm: [-0.24, -0.8, 0.42], L_Forearm: [-0.24, 0.3, 0.92], R_Forearm: [0.24, 0.3, 0.92], L_Hand: [-0.3, 0.4, 0.86], R_Hand: [0.3, 0.4, 0.86] } },
  // Straight as a pole, arms along the seams.
  still: { limbs: { L_UpperArm: [0.12, -1, 0], R_UpperArm: [-0.12, -1, 0], L_Forearm: down, R_Forearm: down, L_Hand: down, R_Hand: down } },
  back: { head: [62, 0, 0], back: [22, 0, 0] },
  // On tiptoe past somebody who sleeps: bent forward, the hands before the chest like the paws of a hare.
  sneak: {
    back: [0, 19, 0], head: [0, -11, 0], fists: [0.25, 0.25], eyes: [0, -4], face: { wide: 0.45, browUp: 0.55 },
    limbs: { L_UpperArm: [0.24, -0.95, 0.1], R_UpperArm: [-0.24, -0.93, 0.2], L_Forearm: [-0.14, 0.72, 0.62], R_Forearm: [0.14, 0.8, 0.5], L_Hand: [-0.05, -0.5, 0.86], R_Hand: [0.05, -0.42, 0.9] },
  },
  // Caught, and never been so innocent: straight, the arms along the seams, the eyes somewhere else.
  innocent: {
    back: [0, -4, 0], head: [16, -7, 7], eyes: [16, -9], fists: [0.1, 0.1], face: { smile: 0.75, browUp: 0.8 },
    limbs: { L_UpperArm: [0.16, -1, 0.04], R_UpperArm: [-0.16, -1, 0.04], L_Forearm: [0.1, -1, 0.1], R_Forearm: [-0.1, -1, 0.1], L_Hand: [0.3, -0.9, 0.2], R_Hand: [-0.3, -0.9, 0.2] },
  },
  // Both hands up: do not shoot.
  surrender: {
    back: [0, -5, 0], head: [0, 3, 0], fists: [0, 0], face: { wide: 0.7, browUp: 0.7, a: 0.18 },
    limbs: { L_UpperArm: [0.86, 0.1, 0.3], R_UpperArm: [-0.86, 0.1, 0.3], L_Forearm: [0.12, 0.98, 0.16], R_Forearm: [-0.12, 0.98, 0.16], L_Hand: [0.1, 0.99, -0.05], R_Hand: [-0.1, 0.99, -0.05] },
  },
};

type Spot = [number, number];
type Bone = { name: string; up: number; at: Vec; turn: [number, number, number, number] };
type Part = { position: Spot; normal: Spot; uv: Spot; bones: Spot; weights: Spot; index: Spot; morphs: Record<string, { at: Spot; by: Spot }> };
type Clip = { n: number; sec: number; bones: string[]; turns: Int16Array; root: Int16Array };
type Kind = { bones: Bone[]; /** The bones, each after the one it hangs on: in the file an arm may come before its shoulder. */ order: number[]; inverse: THREE.Matrix4[]; parts: THREE.BufferGeometry[]; faces: string[][]; clips: Record<string, Clip>; body: THREE.Texture[]; head: THREE.Texture[]; hair: THREE.Texture; first: THREE.Quaternion[] };

/** What a figure of simple bodies is made of in a look: its stuffs, their materials, how things are made there. */
export type Wardrobe = { style: FigureStyle; stuff: (name: string) => string; material: (stuff: string) => THREE.Material; made?: Made; /** Pictures a second it is moved by hand: no hand puts a limb quite where it should be. */ beat?: number };

/** The middle of the scanned head as it rests, in centimetres. */
const SKULL = new THREE.Vector3(0, 167.5, 1.5);
const kinds = new Map<string, Kind>();
let coming: Promise<void> | null = null;
/** Whether there is a scan of such a person; everybody else is made of simple bodies. */
export const scanned = (who = 'man') => kinds.has(who);

/** Everything people are made of is read once for the page. */
export function people(): Promise<void> | null {
  if (kinds.size) return null;
  return (coming ??= load());
}

async function load() {
  const file = async (url: string) => {
    const buffer = await (await fetch(url)).arrayBuffer();
    const long = new DataView(buffer).getUint32(0, true);
    return { head: JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, long))), buffer, from: 4 + long };
  };
  const picture = async (url: string, srgb: boolean) => {
    const t = await new THREE.TextureLoader().loadAsync(url);
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = 8;
    return t;
  };
  const [figure, moves, hair, ...maps] = await Promise.all([file(figureUrl), file(movesUrl), picture(hairUrl, true), picture(bodyUrl, true), picture(bodyFormUrl, false), picture(bodyShineUrl, false), picture(headUrl, true), picture(headFormUrl, false), picture(headShineUrl, false)]);
  const { buffer, from } = figure;
  const parts = (figure.head.parts as Part[]).map((part) => {
    const g = new THREE.BufferGeometry();
    const spread = <T extends ArrayLike<number>>(list: T, k: number) => Float32Array.from(list, (v) => v * k);
    g.setAttribute('position', new THREE.BufferAttribute(spread(new Int16Array(buffer, from + part.position[0], part.position[1]), 1 / 150), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buffer, from + part.normal[0], part.normal[1]), 4, true));
    g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(buffer, from + part.uv[0], part.uv[1]), 2, true));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(buffer, from + part.bones[0], part.bones[1]), 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(buffer, from + part.weights[0], part.weights[1]), 4, true));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(buffer, from + part.index[0], part.index[1]), 1));
    const count = part.position[1] / 3;
    const names = Object.keys(part.morphs);
    if (names.length) {
      g.morphTargetsRelative = true;
      g.morphAttributes.position = names.map((name) => {
        const { at, by } = part.morphs[name]!;
        const [where, much] = [new Uint16Array(buffer, from + at[0], at[1]), new Int16Array(buffer, from + by[0], by[1])];
        const all = new Float32Array(count * 3);
        where.forEach((v, i) => { for (let k = 0; k < 3; k++) all[v * 3 + k] = much[i * 3 + k]! / 2000; });
        return new THREE.BufferAttribute(all, 3);
      });
    }
    return g;
  });
  // Cards of hair stand on the skin at any angle: lit by their own they would be black strokes. They take the light the head under them takes.
  const locks = parts[2]!.attributes;
  const out = new THREE.Vector3();
  const round = new Float32Array(locks.position!.count * 3);
  for (let i = 0; i < locks.position!.count; i++) out.fromBufferAttribute(locks.position as THREE.BufferAttribute, i).sub(SKULL).normalize().toArray(round, i * 3);
  parts[2]!.setAttribute('normal', new THREE.BufferAttribute(round, 3));
  const clips = Object.fromEntries(Object.entries(moves.head.clips as Record<string, { n: number; sec: number; bones: string[]; turns: Spot; root: Spot }>).map(([id, one]) =>
    [id, { ...one, turns: new Int16Array(moves.buffer, moves.from + one.turns[0], one.turns[1]), root: new Int16Array(moves.buffer, moves.from + one.root[0], one.root[1]) }]));
  const inverse = (figure.head.inverse as number[][]).map((m) => new THREE.Matrix4().fromArray(m));
  const first = inverse.map((m) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(m.clone().invert())));
  const bones = figure.head.bones as Bone[];
  const deep = (i: number): number => (bones[i]!.up < 0 ? 0 : 1 + deep(bones[i]!.up));
  const order = bones.map((_, i) => i).sort((a, b) => deep(a) - deep(b) || a - b);
  kinds.set('man', { bones, order, inverse, parts, faces: (figure.head.parts as Part[]).map((part) => Object.keys(part.morphs)), clips, body: maps.slice(0, 3), head: maps.slice(3), hair, first });
}

const chance = (n: number) => {
  const s = Math.sin(n * 91.7 + 47.3) * 24634.6345;
  return s - Math.floor(s);
};
/** Eyes close for a sixth of a second every two to five seconds. */
function blinking(t: number, phase: number) {
  const n = Math.floor((t + phase * 7) / 3.4);
  const at = n * 3.4 + 0.4 + chance(n + phase * 31) * 2.6 - phase * 7;
  const k = Math.abs(t - at) / 0.085;
  return k < 1 ? 1 - k * k : 0;
}

/** Somebody who looks about: every three seconds somewhere else, the eyes first and the head after them. Parts of the widest look. */
function glancing(t: number, phase: number): [head: number, eyes: number] {
  const own = t + phase * 11;
  const n = Math.floor(own / 2.9);
  const since = own - n * 2.9 - chance(n * 3 + 1 + phase * 17) * 1.1;
  // Every second look goes back to where the person stands turned to.
  const side = (m: number) => (m % 2 ? 0 : (chance(m + 5 + phase * 23) < 0.5 ? -1 : 1) * (0.45 + 0.55 * chance(m * 7 + phase * 19)));
  const [was, now] = [side(n - 1), side(n)];
  const at = (from: number, long: number) => was + (now - was) * THREE.MathUtils.smoothstep(since, from, from + long);
  const head = at(0.08, 0.6);
  return [head, at(0, 0.12) - head];
}

/** Where on the picture of the clothes the trousers, the coat and the skin are. */
const DRESS = `vec2 dU = vMapUv; float dMid = step(0.3, dU.x) * step(dU.x, 0.69); float dLegs = step(0.57, dU.y) * (1.0 - dMid); float dSkin = step(dU.y, 0.165) * (step(dU.x, 0.255) + step(0.745, dU.x));
float dRed = smoothstep(0.02, 0.06, diffuseColor.r - max(diffuseColor.g, diffuseColor.b) * 1.35);
float dCoat = (1.0 - dLegs) * (1.0 - dSkin) * (1.0 - dRed) * step(mix(0.17, 0.09, dMid), dU.y);
diffuseColor.rgb *= mix(vec3(1.0), uCoat, dCoat) * mix(vec3(1.0), uLegs, dLegs);`;

const PALE = 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.97, 1.0) * pow(dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)), 0.8), uPale);';

function skins(kind: Kind, data: PersonData, colour: (c: string) => THREE.Color): THREE.Material[] {
  const [bodyMap, bodyForm, bodyShine] = kind.body as [THREE.Texture, THREE.Texture, THREE.Texture];
  const [headMap, headForm, headShine] = kind.head as [THREE.Texture, THREE.Texture, THREE.Texture];
  const body = new THREE.MeshStandardMaterial({ map: bodyMap, normalMap: bodyForm, roughnessMap: bodyShine, roughness: 1 });
  // The coat's own cloth is a grey of 0.14, the trousers' of 0.02: the colour asked for is what should be seen.
  const dye = (c: string | undefined, own: number) => ({ value: c ? colour(c).multiplyScalar(1 / own) : new THREE.Color(1, 1, 1) });
  const [uCoat, uLegs, uPale] = [dye(data.coat, 0.14), dye(data.legs, 0.02), { value: data.pale ?? 0 }];
  body.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uCoat, uLegs, uPale });
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uCoat, uLegs;\nuniform float uPale;').replace('#include <map_fragment>', `#include <map_fragment>\n${DRESS}\n${PALE}`);
  };
  const head = new THREE.MeshStandardMaterial({ map: headMap, normalMap: headForm, roughnessMap: headShine, roughness: 0.92 });
  head.onBeforeCompile = (shader) => {
    shader.uniforms.uPale = uPale;
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uPale;').replace('#include <map_fragment>', `#include <map_fragment>\n${PALE}`);
  };
  const hair = new THREE.MeshStandardMaterial({ map: kind.hair, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.75 });
  hair.onBeforeCompile = (shader) => { shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); };
  const list = [airy(body, { key: 'dress' }), airy(head, { key: 'face' }), airy(hair, { key: 'hair' })];
  if (data.unseen) for (const one of list) Object.assign(one, { colorWrite: false, depthWrite: false });
  if (data.dark !== undefined) for (const one of [body, head, hair]) Object.assign(one, { color: new THREE.Color().setScalar(data.dark), envMapIntensity: data.dark, roughness: 1, roughnessMap: null });
  return list;
}

const UNSEEN = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
/** Where the bones rest, in metres. */
const restOf = (kind: Kind): Rest => ({
  count: kind.bones.length,
  index: Object.fromEntries(kind.bones.map((b, i) => [b.name, i])),
  at: Object.fromEntries(kind.bones.map((b, i) => [b.name, new THREE.Vector3().setFromMatrixPosition(kind.inverse[i]!.clone().invert()).multiplyScalar(0.01).toArray() as Vec])),
});
/** Metres above the floor the hips of a grown-up are. */
const HIPS = 0.895;

const [Q, P, V, W, M, R, ROOT] = [new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Quaternion()];
const turned = ([about, forward, side]: Vec) => new THREE.Quaternion().setFromEuler(new THREE.Euler(THREE.MathUtils.degToRad(forward), THREE.MathUtils.degToRad(about), THREE.MathUtils.degToRad(side), 'YXZ'));
/** Which bones a movement of the head and of the back is shared by. */
const SHARE: Record<string, ['head' | 'back', number]> = { Neck: ['head', 0.4], Head: ['head', 0.6], Spine: ['back', 0.3], Spine1: ['back', 0.35], Spine2: ['back', 0.35] };

export class Person {
  readonly node = new THREE.Group();
  /** For things worn and held: groups that follow a bone, in metres and with the person's own axes. */
  readonly crown = new THREE.Group();
  readonly hands: { group: THREE.Group; hangs: boolean; bone: number; offset: THREE.Matrix4 }[] = [];
  private kind: Kind;
  private skeleton: THREE.Skeleton;
  private turns: THREE.Quaternion[];
  private places: THREE.Vector3[];
  private child: number[];
  private index: Record<string, number>;
  private own: THREE.Material[] = [];
  private figure: Figure | null = null;
  /** What of it is a scanned face, and the names of its movements. */
  private faces: { mesh: THREE.SkinnedMesh; names: string[] }[] = [];
  /** A space suit is closed over somebody there is no scan of. */
  readonly helmet: boolean;
  private beat = 0;

  constructor(readonly data: PersonData, colour: (c: string) => THREE.Color, wardrobe?: Wardrobe) {
    const kind = kinds.get(wardrobe ? 'man' : data.who ?? 'man');
    if (!kind) throw new Error(`there is no person "${data.who}": there are ${[...kinds.keys()].join(', ')}`);
    this.kind = kind;
    this.index = Object.fromEntries(kind.bones.map((b, i) => [b.name, i]));
    // A limb points to the next of its own line: the arm to the forearm, the hand to its middle finger.
    this.child = kind.bones.map(({ name }, i) => this.index[name.replace(/Hand$/, 'Finger2')] !== i && /Hand$/.test(name) ? this.index[name.replace('Hand', 'Finger2')]! : kind.bones.findIndex((b) => b.up === i));
    this.turns = kind.bones.map(() => new THREE.Quaternion());
    this.places = kind.bones.map(() => new THREE.Vector3());
    // A figure of simple bodies hangs on the same bones, and what moves in its face on a few of its own.
    const suit = wardrobe?.style === 'suit';
    this.helmet = suit && (data.helmet ?? !scanned(data.who));
    if (wardrobe) this.figure = figure(wardrobe.style, { ...data, helmet: this.helmet }, restOf(kind), { stuff: wardrobe.stuff, colour, made: wardrobe.made });
    this.beat = wardrobe?.beat ?? 0;
    const more = this.figure?.face.map(() => new THREE.Matrix4()) ?? [];
    const skeleton = new THREE.Skeleton([...kind.bones, ...more].map(() => new THREE.Bone()), [...kind.inverse, ...more]);
    skeleton.update = () => { if (skeleton.boneTexture) skeleton.boneTexture.needsUpdate = true; };
    this.skeleton = skeleton;
    const rig = new THREE.Group();
    rig.scale.setScalar(0.01 * (this.figure?.tall ?? 1));
    // Out of a suit without its helmet looks the scanned head.
    if (!wardrobe || (suit && !this.helmet)) this.own = skins(kind, data, colour);
    const scan = this.own.map((material, i) => ({ g: kind.parts[i]!, material, names: kind.faces[i]! })).slice(wardrobe ? 1 : 0);
    const made = this.figure?.parts.map(({ stuff, g }) => ({ g, material: data.unseen ? UNSEEN : wardrobe!.material(stuff), names: null })) ?? [];
    for (const { g, material, names } of [...made, ...scan]) {
      const mesh = new THREE.SkinnedMesh(g, material);
      mesh.bindMode = THREE.DetachedBindMode;
      mesh.bind(skeleton, new THREE.Matrix4());
      mesh.frustumCulled = false;
      mesh.castShadow = true;
      mesh.receiveShadow = !data.unseen;
      if (names) this.faces.push({ mesh, names });
      rig.add(mesh);
    }
    this.node.add(rig);
    this.crown.matrixAutoUpdate = false;
    this.node.add(this.crown);
    for (const one of data.holds ?? []) {
      const group = new THREE.Group();
      group.matrixAutoUpdate = false;
      const [at = [0, 0, 0], turn = [0, 0, 0]] = [one.at, one.turn];
      this.hands.push({ group, hangs: !!one.hangs, bone: this.index[`${one.hand}_Finger2`]!, offset: new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(turn.map((v) => THREE.MathUtils.degToRad(v)) as Vec), 'YXZ')), new THREE.Vector3(1, 1, 1)) });
      this.node.add(group);
    }
  }

  private pose(name: string | Pose | undefined): Pose {
    if (!name) return {};
    if (typeof name !== 'string') return name;
    const pose = POSES[name];
    if (!pose) throw new Error(`there is no pose "${name}": there are ${Object.keys(POSES).join(', ')}`);
    return pose;
  }

  /** The turn of a bone in a recorded movement, between two of its keys. */
  private key(clip: Clip, b: number, t: number, into: THREE.Quaternion) {
    const k = ((((t / clip.sec) % 1) + 1) % 1) * (clip.n - 1);
    const [i, f] = [Math.floor(k), k - Math.floor(k)];
    const at = (n: number) => (b * clip.n + n) * 4;
    const q = clip.turns;
    const [a, c] = [at(i), at(Math.min(clip.n - 1, i + 1))];
    into.set(q[a]! / 32767, q[a + 1]! / 32767, q[a + 2]! / 32767, q[a + 3]! / 32767);
    R.set(q[c]! / 32767, q[c + 1]! / 32767, q[c + 2]! / 32767, q[c + 3]! / 32767);
    into.slerp(R, f).normalize();
  }

  /** The face of a figure: every part of it follows the head and turns about a point of its own. */
  private features(face: Record<string, number>, eyes: [number, number], head: THREE.Matrix4, matrices: Float32Array) {
    const sure = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
    this.figure!.face.forEach(({ name, at }, i) => {
      const side = name.endsWith('L') ? 'L' : 'R';
      const of = (one: string) => face[`${one}${side}`] ?? face[one] ?? 0;
      const [turn, shift, size]: [Vec, Vec, Vec] = [[0, 0, 0], [0, 0, 0], [1, 1, 1]];
      const dots = !this.figure!.face.some((one) => one.name === 'pupilL');
      if (name.startsWith('pupil')) turn.splice(0, 2, sure(eyes[0], -26, 26), sure(eyes[1], -20, 20));
      else if (name.startsWith('lid') && dots) size[1] = 1 - 0.88 * of('blink');
      // Eyes wide open would be frightened ones: at rest the lids are down a little.
      else if (name.startsWith('lid')) turn[1] = sure(27 + 0.5 * eyes[1] - 20 * of('wide') + 14 * of('browDown') + 82 * of('blink') + 10 * of('smile'), -6, 96);
      else if (name.startsWith('brow')) {
        shift[1] = 0.02 * of('browUp') + 0.008 * of('wide') - 0.013 * of('browDown');
        turn[2] = (side === 'L' ? 1 : -1) * (16 * of('browDown') - 12 * of('frown') - 5 * of('browUp'));
      } else {
        const open = Math.max(of('a'), 0.85 * of('o'), 0.6 * of('e'), 0.55 * of('u'), 0.35 * of('i'), 0.3 * of('f'));
        const glad = sure((face.smile ?? face.smileL ?? 0) - (face.frown ?? face.frownL ?? 0), -1, 1);
        // The line of the mouth goes when it is open; a sad one is the glad one upside down.
        if (name === 'mouth') { size[0] = 1 + 0.22 * Math.max(0, glad); size[1] = 0.35 + 1.25 * glad - (glad < 0 ? 0.35 : 0); if (open > 0.12) size.splice(0, 3, 0.001, 0.001, 0.001); } else if (open > 0.12) { size[0] = (0.55 + 0.5 * open) * (1 - 0.35 * Math.max(of('o'), of('u'))) * (1 + 0.3 * Math.max(0, glad)); size[1] = 0.16 + 0.95 * open; } else size.splice(0, 3, 0.001, 0.001, 0.001);
      }
      M.makeTranslation((at[0] + shift[0]) * 100, (at[1] + shift[1]) * 100, (at[2] + shift[2]) * 100)
        .multiply(new THREE.Matrix4().makeRotationFromQuaternion(turned(turn)))
        .scale(V.set(...size))
        .multiply(new THREE.Matrix4().makeTranslation(-at[0] * 100, -at[1] * 100, -at[2] * 100))
        .premultiply(head)
        .toArray(matrices, (this.kind.bones.length + i) * 16);
    });
  }

  /** Puts the person into the moment `t`. Answers how far along its way it is, in metres from its place. */
  move(t: number, state: (t: number) => Record<string, number>): void {
    const { data, kind } = this;
    const tall = this.figure?.tall ?? 1;
    const now = state(t);
    const by = (name: string, at = now) => Math.min(1, Math.max(0, name.startsWith('!') ? 1 - (at[name.slice(1)] ?? 0) : at[name] ?? 0));
    const phase = data.phase ?? 0;
    // Walking: the feet go with the way, and stop with it.
    let [go, step] = [0, 0];
    this.node.position.set(0, 0, 0);
    this.node.quaternion.identity();
    const walk = data.walk;
    const stride = kind.clips[walk?.clip ?? 'walk']!;
    if (walk) {
      const long = Math.hypot(...walk.to);
      const k = by(walk.by);
      this.node.position.set(...walk.to).multiplyScalar(k);
      const speed = (Math.abs(by(walk.by, state(t + 0.08)) - by(walk.by, state(t - 0.08))) / 0.16) * long;
      go = Math.min(1, speed / 0.35);
      step = (long * k) / ((tall * (stride.root[(stride.n - 1) * 3 + 2]! - stride.root[2]!)) / 6000);
      const about = Math.atan2(walk.to[0], walk.to[2]);
      this.node.quaternion.setFromAxisAngle(V.set(0, 1, 0), about);
    }
    const clip = kind.clips[data.clip ?? 'stand']!;
    const acts = [{ pose: this.pose(data.pose), k: 1 }, ...(data.does ?? []).map((one) => ({ pose: this.pose(one.pose), k: by(one.by) }))].filter((one) => one.k > 0);
    const sum = (name: 'head' | 'back'): Vec => acts.reduce<Vec>((v, { pose, k }) => (pose[name] ? (v.map((x, i) => x + (pose[name]![i]! - x) * k) as Vec) : v), [0, 0, 0]);
    const share = { head: sum('head'), back: sum('back') };
    const eyes = acts.reduce<[number, number]>((v, { pose, k }) => (pose.eyes ? [v[0] + (pose.eyes[0] - v[0]) * k, v[1] + (pose.eyes[1] - v[1]) * k] : v), [0, 0]);
    if (data.looks) {
      const [head, ahead] = glancing(t, phase);
      share.head[0] += head * data.looks;
      eyes[0] += Math.min(24, Math.max(-24, ahead * data.looks));
    }
    if (data.rocks) {
      const k = by(data.rocks.by) * data.rocks.deg;
      share.back[2] += k * Math.sin(t * 1.9 + phase * 6);
      share.back[1] += k * 0.5 * Math.sin(t * 2.7 + 1);
      share.head[2] += k * 1.7 * Math.sin(t * 1.9 - 0.7 + phase * 6);
      share.head[1] += k * 0.8 * Math.sin(t * 3.3);
    }
    const fists = acts.reduce<[number, number]>((v, { pose, k }) => (pose.fists ? [v[0] + (pose.fists[0] - v[0]) * k, v[1] + (pose.fists[1] - v[1]) * k] : v), [0.12, 0.12]);
    const hips = acts.reduce<Vec>((v, { pose, k }) => (pose.hips ? (v.map((x, i) => x + (pose.hips![i]! - x) * k) as Vec) : v), [0, 0, 0]);
    // A child on a grown-up's seat sits as high as a grown-up, and its feet hang.
    if (tall !== 1 && hips[1] < 0) this.node.position.y += THREE.MathUtils.smoothstep(-hips[1], 0.1, 0.38) * (HIPS + hips[1]) * (1 - tall);
    // Moved by hand: nothing is quite where it was a picture ago.
    const beat = this.beat ? Math.round(t * this.beat) : 0;
    const slip = (n: number) => (this.beat ? chance(beat * 13.7 + n * 3.1 + phase * 40) - 0.5 : 0);
    if (this.beat) for (const [list, k] of [[share.head, 1.1], [share.back, 0.7]] as const) for (let i = 0; i < 3; i++) list[i]! += k * slip(i + k * 10);
    const matrices = this.skeleton.boneMatrices!;
    for (const i of kind.order) {
      const bone = kind.bones[i]!;
      const [turn, place] = [this.turns[i]!, this.places[i]!];
      const track = clip.bones.indexOf(bone.name);
      if (track >= 0) this.key(clip, track, t + phase * clip.sec, Q);
      else Q.set(...bone.turn);
      if (go > 0) {
        const other = stride.bones.indexOf(bone.name);
        if (other >= 0) {
          this.key(stride, other, step * stride.sec, turn);
          Q.slerp(turn, go);
        }
      }
      if (bone.up < 0) {
        // The hips stand on the root of the movement, which is no bone of the body itself.
        this.key(clip, clip.bones.indexOf('Root'), t + phase * clip.sec, turn);
        if (go > 0) {
          this.key(stride, stride.bones.indexOf('Root'), step * stride.sec, ROOT);
          turn.slerp(ROOT, go);
        }
        turn.multiply(Q);
        const k = ((((t + phase * clip.sec) / clip.sec) % 1 + 1) % 1) * (clip.n - 1);
        const at = Math.floor(k) * 3;
        const high = (clip.root[at + 1]! + (clip.root[Math.min(clip.n - 1, Math.floor(k) + 1) * 3 + 1]! - clip.root[at + 1]!) * (k % 1)) / 60;
        const w = ((step % 1) + 1) % 1 * (stride.n - 1);
        const [a, b] = [Math.floor(w) * 3, Math.min(stride.n - 1, Math.floor(w) + 1) * 3];
        const of = (n: number) => (stride.root[a + n]! + (stride.root[b + n]! - stride.root[a + n]!) * (w % 1)) / 60;
        place.set(clip.root[at]! / 60 + (go ? (of(0) - clip.root[at]! / 60) * go : 0) + hips[0] * 100, high + (go ? (of(1) - high) * go : 0) + hips[1] * 100, hips[2] * 100);
      } else {
        const [upTurn, upPlace] = [this.turns[bone.up]!, this.places[bone.up]!];
        const finger = /^([LR])_Finger(\d)/.exec(bone.name);
        if (finger) Q.multiply(R.setFromAxisAngle(V.set(0, 0, 1), (finger[2] === '0' ? 0.35 : 1.25) * fists[finger[1] === 'L' ? 0 : 1]));
        turn.copy(upTurn).multiply(Q);
        place.set(...bone.at).applyQuaternion(upTurn).add(upPlace);
      }
      const part = SHARE[bone.name];
      if (part) {
        const [about, forward, side] = share[part[0]];
        if (about || forward || side) turn.premultiply(turned([about * part[1], forward * part[1], side * part[1]]));
      }
      if ((bone.name === 'LEye' || bone.name === 'REye') && (eyes[0] || eyes[1])) turn.premultiply(turned([eyes[0], eyes[1], 0]));
      // A limb with a direction of its own is turned to it, the shortest way.
      for (const { pose, k } of acts) {
        const way = pose.limbs?.[bone.name];
        if (!way || this.child[i]! < 0) continue;
        V.set(...kind.bones[this.child[i]!]!.at).normalize().applyQuaternion(turn);
        W.set(...way).normalize();
        R.setFromUnitVectors(V, W);
        turn.premultiply(k < 1 ? new THREE.Quaternion().slerp(R, k) : R);
      }
      if (this.beat && /UpperArm|Forearm|Hand$/.test(bone.name)) turn.premultiply(turned([1.4 * slip(i), 1.4 * slip(i + 50), 1.4 * slip(i + 90)]));
      M.compose(place, turn, P.set(1, 1, 1)).multiply(kind.inverse[i]!).toArray(matrices, i * 16);
    }
    // The face.
    const face: Record<string, number> = {};
    for (const { pose, k } of acts) for (const [name, v] of Object.entries(pose.face ?? {})) face[name] = (face[name] ?? 0) * (1 - k) + v * k;
    face.blink = Math.max(blinking(t, phase), face.blink ?? 0);
    const own = (i: number) => R.copy(kind.first[i]!).invert().premultiply(this.turns[i]!);
    const head = this.index.Head!;
    if (this.figure) this.features(face, eyes, new THREE.Matrix4().fromArray(matrices, head * 16), matrices);
    for (const { mesh, names } of this.faces) names.forEach((name, j) => { mesh.morphTargetInfluences![j] = face[name] ?? face[name.replace(/[LR]$/, '')] ?? 0; });
    // A hat is as large as the head it is on.
    this.crown.matrix.compose(P.copy(this.places[head]!).multiplyScalar(0.01 * tall), own(head), V.setScalar((this.figure?.head ?? 1) * tall));
    if (this.figure?.lift) this.crown.matrix.multiply(new THREE.Matrix4().makeTranslation(0, this.figure.lift / this.figure.head, 0));
    for (const { group, hangs, bone, offset } of this.hands) {
      group.matrix.compose(P.copy(this.places[bone]!).multiplyScalar(0.01 * tall), hangs ? R.identity() : own(bone), V.set(1, 1, 1)).multiply(offset);
      group.matrixWorldNeedsUpdate = true;
    }
    this.crown.matrixWorldNeedsUpdate = true;
  }

  dispose() {
    this.skeleton.dispose();
    for (const one of this.own) one.dispose();
  }
}
