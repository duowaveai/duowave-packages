// A place with depth: bodies, lamps and the spots the camera may stand on, all from a JSON of the skill (skill/places). The scene's numbers
// (its states) switch lamps, open doors and show things. Nothing is remembered between two moments.

import * as THREE from 'three';
import { backdrop, cutOut, rock, type Open, type Over } from './above';
import { fleshOf, furred, plainSkin } from './flesh';
import { REST } from './chunks';
import { AIR, AIR_GLSL, CUT, airy, returns, stuff, tileSize } from './stuff';
import { halton, type Eye, type Stage, type Stock, type Vec } from './film';
import { HULL } from './aboard';
import { KIT, chance } from './kit';
import { Person, scanned, type PersonData } from './people';
import { SIMPLE, joined, matrixOf, placed, rad, ready, startCount, type Body, type By, type Made, type Move, type Pass } from './shapes';
import { LOOK, type DepthLook } from './looks';
import { sign, type Say } from './sign';

export type LampData = {
  at: Vec;
  /** Where it shines; without it the light goes all around. `angle`: half of the cone, degrees; `soft` 0..1 its edge. */
  to?: Vec; angle?: number; soft?: number;
  c?: string;
  /** Candela, as bright as the place needs. */
  k: number;
  /** How large the lamp is: a radius, or the width and height of a lit pane. Large lamps throw soft shadows. */
  r?: number | [number, number];
  by?: By;
  /** The number of the scene that makes it flicker like a lamp that is about to go. */
  blink?: string;
  /** Its light comes back from the walls (true, unless it is weak). */
  bounce?: boolean;
  /** How much of it hangs in the air. */
  glow?: number;
  /** A television or a fire: the light is never still. An alarm: it swells and dies away. */
  alive?: 'tv' | 'fire' | 'alarm';
  /** Flies past, as a lamp by the rails. */
  pass?: Pass;
};
export type EyeData = {
  at: Vec; to: Vec; fov?: number; focus?: number; lens?: number; roll?: number;
  /** What the picture on a card of the fork is about, if it is not what the eye looks at: a face. */
  card?: Vec;
  /** Other eyes for the same spot: an episode that comes back to it sees it from the next one. */
  also?: Omit<EyeData, 'also'>[];
  /** Where the eye has turned when a number of the scene is at 1: { shadow: { to: [0.6, 1.8, -1.4] } }. */
  when?: Record<string, { at?: Vec; to?: Vec; card?: Vec; fov?: number; focus?: number }>;
  /** For a look that sees the place from above. */
  over?: Over;
};
export type PlaceData = {
  id: string;
  bodies: Body[];
  lamps: LampData[];
  eyes: Record<string, EyeData>;
  /** Haze: its colour and how thick it is for a metre; `by` lets it in. */
  haze?: { c: string; k: number; by?: By };
  /** A thing on rails: the camera knocks on their joints, `m` metres at the most, `gap` metres apart, while `by` is at 1. */
  rumble?: { by: string; m: number; v: number; gap: number };
  /** Turns of the eye that hold for every spot. */
  when?: EyeData['when'];
  /** The light from everywhere: two colours, from above and from below. `by`: a camera opens up when the lamp goes out. */
  air?: { up: string; down: string; k: number; by?: By };
  /** Outdoors: the soft light of the whole sky with its shadows; the picture of the sky from its top to its edge, by day `bright` times as light. */
  sky?: { c?: string; k?: number; top?: string; edge?: string; stars?: number; bright?: number };
  /** Snow, rain or dust in the box [x, y, z, w, h, d]. `view`: all of it where the camera looks, from so near to so far, whatever its lens. */
  falls?: { kind: 'snow' | 'rain' | 'dust'; n: number; box: number[]; view?: [number, number]; by?: string; c?: string; size?: number };
  /** When a camera with a lamp of its own keeps it off: { shadow: [1, 0] }. */
  torch?: By;
  /** The pieces of it that are cut out for a look from above. */
  open?: Open[];
  /** Where the reflections are taken from. */
  mirror?: Vec;
  exposure?: number;
  stock?: Partial<Stock>;
};

/** What the place is asked for: the scene's numbers and the camera at any moment. */
export type Moments = { state: (t: number) => Record<string, number>; eye: (t: number) => Eye };

type Lamp = { data: LampData; light: THREE.SpotLight | THREE.PointLight; back: THREE.SpotLight | null; hits: { at: THREE.Vector3; way: THREE.Vector3; c: THREE.Color }[]; axis: THREE.Vector3; side: THREE.Vector3; up: THREE.Vector3; level: number; /** It is on the camera and goes where that goes. */ torch?: boolean };
type Mover = { node: THREE.Object3D; base: THREE.Matrix4; body: Body; late: number };
type Glower = { material: THREE.MeshBasicMaterial; c: THREE.Color; k: number; by?: By; blink?: string; alive?: Body['alive']; phase: number; fade?: { sec: number; at?: number } };
type Sheet = { material: THREE.MeshStandardMaterial | THREE.MeshBasicMaterial; pictures: THREE.Texture[]; by: string };

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const valueOf = (state: Record<string, number>, name: string) => (name.startsWith('!') ? 1 - (state[name.slice(1)] ?? 0) : state[name] ?? 0);
export const levelOf = (state: Record<string, number>, by?: By) => Object.entries(by ?? {}).reduce((k, [name, [a, b]]) => k * (a + (b - a) * clamp(state[name] ?? 0)), 1);
/** A lamp that is about to go: long light, short dark, by the number of the moment alone. */
const broken = (t: number) => (chance(Math.floor(t * 14)) < 0.42 && chance(Math.floor(t * 2.3) + 50) < 0.75 ? 0.06 + 0.2 * chance(Math.floor(t * 14) + 9) : 1);
/** The light of a television: its picture changes every half a second to two. */
export function telly(t: number) {
  let [a, i] = [0, 0];
  while (a + 0.35 + chance(i) * 0.9 < t) a += 0.35 + chance(i++) * 0.9;
  return (0.62 + 0.6 * chance(i + 40)) * (1 + 0.05 * Math.sin(t * 41) + 0.03 * Math.sin(t * 23));
}
const alive = (kind: LampData['alive'], t: number) => (kind === 'tv' ? telly(t) : kind === 'fire' ? 0.8 + 0.14 * Math.sin(t * 9.1) + 0.1 * Math.sin(t * 17.7 + 2) + 0.08 * Math.sin(t * 31.3) : kind === 'alarm' ? 0.06 + 1.2 * Math.max(0, Math.sin(t * 5.2)) ** 1.6 : 1);

const C = new THREE.Color();
/** A sheet with its picture on it once, from corner to corner. */
function spread(body: Body, matrix?: THREE.Matrix4) {
  const g = SIMPLE.sheet!(body);
  const [w = 1, h = 1] = body.size ?? [];
  const [uv, at] = [g.attributes.uv as THREE.BufferAttribute, g.attributes.position as THREE.BufferAttribute];
  for (let i = 0; i < uv.count; i++) uv.setXY(i, at.getX(i) / w + 0.5, at.getY(i) / h);
  return matrix ? g.applyMatrix4(matrix) : g;
}
/** How far a thing that begins anew every `sec` seconds has come, 0..1. */
const turnOf = (t: number, { sec, at = 0 }: { sec: number; at?: number }) => { const p = (t + at) / sec; return p - Math.floor(p); };
let glare: THREE.CanvasTexture | null = null;
/** A small bright middle and the light around it. */
function halo() {
  if (glare) return glare;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const g = canvas.getContext('2d')!;
  const round = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, k] of [[0, 1], [0.07, 0.85], [0.15, 0.22], [0.36, 0.045], [0.7, 0.008], [1, 0]] as const) round.addColorStop(at, `rgb(${Array(3).fill(Math.round(255 * k ** 0.4545)).join(',')})`);
  g.fillStyle = round;
  g.fillRect(0, 0, 128, 128);
  glare = new THREE.CanvasTexture(canvas);
  glare.colorSpace = THREE.SRGBColorSpace;
  return glare;
}
let cloud: THREE.CanvasTexture | null = null;
/** A puff of steam or smoke: soft all over, without a bright middle. */
function puff() {
  if (cloud) return cloud;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const g = canvas.getContext('2d')!;
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 40; i++) {
    const [a, far, r] = [chance(i * 3.1) * 6.28, 38 * Math.sqrt(chance(i * 5.7 + 1)), 14 + 12 * chance(i * 7.9 + 2)];
    const [x, y] = [64 + far * Math.cos(a), 64 + far * Math.sin(a)];
    const round = g.createRadialGradient(x, y, 0, x, y, r);
    round.addColorStop(0, 'rgb(20,20,20)');
    round.addColorStop(1, 'rgb(0,0,0)');
    g.fillStyle = round;
    g.fillRect(0, 0, 128, 128);
  }
  cloud = new THREE.CanvasTexture(canvas);
  return cloud;
}
const clear = new Map<boolean, THREE.MeshStandardMaterial>();
/**
 * The glass of windows. Two sides of a pane give back a tenth of what stands before it: at night a window is a mirror. A lamp itself is not
 * in it: it would be a handful of dots, so the place lays a pale copy behind the glass (`ghost`).
 */
function pane(cut: boolean) {
  const have = clear.get(cut);
  if (have) return have;
  const glass = new THREE.MeshStandardMaterial({ color: '#000', roughness: 0.04, metalness: 0, envMapIntensity: 2.2, transparent: true, opacity: 0.1, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, depthWrite: false });
  glass.onBeforeCompile = (shader) => { shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular = vec3(0.0);'); };
  if (cut) Object.assign(glass, { clippingPlanes: CUT });
  clear.set(cut, airy(glass, { key: 'glass' }));
  return glass;
}
const UNSEEN = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
/** A card gives a thing sixteen pictures at the most: a person's own are seven, so nine are left for shadows. */
const SHADOWS = 9;
export class Place implements Stage {
  readonly scene = new THREE.Scene();
  readonly stock: Stock;
  private lamps: Lamp[] = [];
  private movers: Mover[] = [];
  private glowers: Glower[] = [];
  private sheets: Sheet[] = [];
  private people: Person[] = [];
  private solid: THREE.Mesh[] = [];
  private earths: { earth: THREE.Mesh; box: number[] }[] = [];
  private skyLight: THREE.DirectionalLight | null = null;
  private spread: THREE.HemisphereLight | null = null;
  private falls: { points: THREE.Mesh; g: THREE.InstancedBufferGeometry; seeds: Float32Array } | null = null;
  private mirrors = new Map<string, THREE.WebGLRenderTarget>();
  private taking = false;
  /** What is held before the eyes is not cut. */
  private whole = false;
  readonly look: DepthLook;
  /** For things that fly past: how far the numbers have driven them, every tenth of a second. */
  private gone = new Map<string, { last: number; sums: number[] }>();
  private now: Moments = { state: () => ({}), eye: () => ({ at: new THREE.Vector3(0, 1.5, 3), to: new THREE.Vector3(0, 1.3, 0), fov: 50, roll: 0, focus: 3, lens: 0.01 }) };

  constructor(private gl: THREE.WebGLRenderer, readonly data: PlaceData, look: string, private n: number, private say: Say) {
    this.look = LOOK[look]!;
    if (!this.look) throw new Error(`there is no look with depth "${look}"`);
    this.stock = { ...this.look.stock, ...data.stock, exposure: (data.exposure ?? 1) * this.look.stock.exposure };
    startCount();
    this.pour(data.bodies, this.scene);
    this.scene.updateMatrixWorld(true);
    this.light();
    this.weather();
  }

  get moments() { return this.now; }
  set moments(moments: Moments) {
    this.now = moments;
    this.gone.clear();
  }

  /** The seconds a number of the scene has been at 1 until this moment (at a half they count half): the way of a train that brakes and starts. */
  way(by: string, t: number): number {
    const at = (s: number) => clamp(valueOf(this.now.state(Math.max(0, s)), by));
    if (!this.gone.has(by)) this.gone.set(by, { last: at(0), sums: [0] });
    const known = this.gone.get(by)!;
    const n = Math.max(0, Math.floor(t * 10));
    while (known.sums.length <= n) {
      const next = at(known.sums.length / 10);
      known.sums.push(known.sums[known.sums.length - 1]! + (known.last + next) / 20);
      known.last = next;
    }
    return known.sums[n]! + ((at(n / 10) + at(t)) / 2) * (t - n / 10);
  }
  private flown({ by, v, gap, at = 0 }: Pass, t: number) {
    const x = this.way(by, t) * v + at;
    return ((x % gap) + gap) % gap - gap / 2;
  }

  /** How many metres are free from a point in a direction, up to `far`: a camera must not go into a wall or a thing. */
  free(at: Vec, way: THREE.Vector3, far: number): number {
    const ray = new THREE.Raycaster(new THREE.Vector3(...at), way.clone().normalize(), 0, far + 0.3);
    for (const mesh of this.solid) (mesh.material as THREE.Material).side = THREE.DoubleSide;
    const hit = ray.intersectObjects(this.solid, false)[0];
    for (const mesh of this.solid) (mesh.material as THREE.Material).side = THREE.FrontSide;
    return Math.min(far, Math.max(0, (hit?.distance ?? Infinity) - 0.16));
  }

  private material(name: string) {
    return stuff(this.gl, name, this.look.dirt(name), this.look.flat, this.look.above && !this.whole ? this.cap : undefined);
  }
  private get cap() { return new THREE.Color(this.look.above!.cap); }
  /** What a material of its own needs to be cut with the rest. */
  private get cutting() { return this.look.above && !this.whole ? { clippingPlanes: CUT, clipShadows: true } : {}; }

  /** Bodies into meshes: what stands still goes into one body per stuff, what moves gets a group of its own. `world`: where that group rests. */
  private pour(bodies: Body[], into: THREE.Object3D, world = new THREE.Matrix4(), made: Made | undefined = this.look.made) {
    const still = new Map<string, THREE.BufferGeometry[]>();
    const bright = new Map<string, { body: Body; list: THREE.BufferGeometry[] }>();
    const walk = (list: Body[], matrix: THREE.Matrix4) => {
      for (const body of list) {
        if (body.above !== undefined && body.above !== !!this.look.above) continue;
        const [nx = 1, ny = 1, nz = 1] = body.rep?.n ?? [1];
        for (let i = 0; i < nx * ny * nz; i++) {
          const step = body.rep?.step ?? [0, 0, 0];
          const [ix, iy, iz] = [i % nx, Math.floor(i / nx) % ny, Math.floor(i / (nx * ny))];
          const off: Vec = [(body.at?.[0] ?? 0) + ix * step[0], (body.at?.[1] ?? 0) + iy * step[1], (body.at?.[2] ?? 0) + iz * step[2]];
          const own = matrix.clone().multiply(matrixOf(off, body.turn, body.big));
          const moves = body.show || body.hold || body.move || body.idle || body.pass || body.above || body.is === 'person';
          const kit = this.look.kit?.[body.is] ?? KIT[body.is] ?? HULL[body.is];
          const inside: Body[] = body.is === 'group' ? body.has ?? [] : kit ? [...kit(body), ...(body.has ?? [])] : [];
          if (moves) {
            const node = new THREE.Group();
            node.matrixAutoUpdate = false;
            node.matrix.copy(own);
            into.add(node);
            this.movers.push({ node, base: own, body, late: i * (body.rep?.late ?? 0) });
            const before = this.whole;
            this.whole ||= !!(body.hold || body.above);
            if (body.is === 'person') node.add(this.person(body as unknown as PersonData));
            else {
              const { show, from, hold, close, move, idle, pass, above, at, turn, big, rep, ...rest } = body;
              void [show, from, close, move, idle, pass, above, at, turn, big, rep];
              this.pour(inside.length || body.is === 'group' ? inside : [hold ? { ...rest, near: true } : rest], node, world.clone().multiply(own), hold && made ? { ...made, crooked: 0 } : made);
            }
            this.whole = before;
            continue;
          }
          if (inside.length || body.is === 'group') {
            walk(inside, own);
            continue;
          }
          // A pale copy behind a glass is for an eye that stands before it.
          if (body.ghost && this.look.above) continue;
          if (body.m === 'light') this.shine(body, own, bright, world, made);
          else this.one(body, own, into, still, world, made);
        }
      }
    };
    walk(bodies, new THREE.Matrix4());
    for (const [key, list] of still) {
      const [name, shadow] = key.split('|') as [string, string];
      if (name === 'glass') {
        into.add(new THREE.Mesh(joined(list), pane(!!this.look.above && !this.whole)));
        continue;
      }
      const mesh = new THREE.Mesh(joined(list), this.material(name));
      mesh.castShadow = shadow === '1';
      mesh.receiveShadow = true;
      mesh.userData.returns = returns(name);
      into.add(mesh);
      if (into === this.scene) this.solid.push(mesh);
    }
    for (const { body, list } of bright.values()) {
      const c = new THREE.Color('#fff');
      const material = body.soft
        ? new THREE.MeshBasicMaterial({ color: c, map: body.soft === 'puff' ? puff() : halo(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, ...this.cutting })
        : body.ghost
          ? new THREE.MeshBasicMaterial({ color: c, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, ...this.cutting })
          : airy(new THREE.MeshBasicMaterial({ color: c, vertexColors: true, side: THREE.DoubleSide, toneMapped: false, ...this.cutting }), { key: 'light' });
      this.glowers.push({ material, c, k: 1, by: body.by as By | undefined, blink: body.blink as string | undefined, alive: body.alive, phase: this.glowers.length * 7.3, fade: body.fade as { sec: number; at: number } | undefined });
      into.add(new THREE.Mesh(list.length > 1 ? joined(list) : list[0]!, material));
    }
  }

  /** Things that shine by themselves: all that listen to the same numbers are one body, each with its own light in its colours. */
  private shine(body: Body, matrix: THREE.Matrix4, bright: Map<string, { body: Body; list: THREE.BufferGeometry[] }>, world: THREE.Matrix4, made?: Made) {
    if (!SIMPLE[body.is]) throw new Error(`the place ${this.data.id} has a body "${body.is}" nobody can make`);
    // A television lives its own life: it is not joined with others.
    const key = [body.soft ? `soft ${body.soft}` : body.ghost ? 'ghost' : 'light', JSON.stringify(body.by ?? null), body.blink ?? '', body.alive ? `${body.alive} ${bright.size}` : ''].join('|');
    const c = this.look.colour(body.c ?? '#cccccc', 'lamp').multiplyScalar(body.glow ?? 1);
    const g = body.soft ? spread(body, matrix) : ready({ ...body, m: 'plain' }, matrix, 'plain', new THREE.Color('#fff'), made, world);
    const count = g.attributes.position!.count;
    const colours = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) colours.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(colours, 3));
    if (!bright.has(key)) bright.set(key, { body, list: [] });
    bright.get(key)!.list.push(g);
  }

  private person(data: PersonData) {
    const { people, made, beat } = this.look;
    // In a world as in life somebody there is no scan of is seen from afar only.
    // Out in the open of another world everybody wears a suit, whatever the look.
    const style = data.helmet ? 'suit' : people !== 'scan' ? people : scanned(data.who) ? null : 'plain';
    const one = new Person(data, (c) => this.look.colour(c), style ? { style, made, beat, stuff: this.look.stuff, material: (name) => this.material(name) } : undefined);
    this.people.push(one);
    const own = made && { ...made, crooked: 0 };
    if (data.wears && !one.helmet) this.pour(data.wears, one.crown, undefined, own);
    data.holds?.forEach((thing, i) => {
      const { group } = one.hands[i]!;
      this.pour([thing.show ? { is: 'group', show: thing.show, has: thing.has } : { is: 'group', has: thing.has }], group, undefined, own);
    });
    // What an unseen person wears and holds is known by its shadow too.
    if (data.unseen) one.node.traverse((thing) => { if ((thing as THREE.Mesh).isMesh && !(thing as THREE.SkinnedMesh).isSkinnedMesh) (thing as THREE.Mesh).material = UNSEEN; });
    return one.node;
  }

  private one(body: Body, matrix: THREE.Matrix4, into: THREE.Object3D, still: Map<string, THREE.BufferGeometry[]>, world: THREE.Matrix4, made?: Made) {
    if (body.is === 'flesh') {
      const g = fleshOf(body, (c) => this.look.colour(c), made);
      const name = this.look.stuff(body.m ?? 'fur');
      if (name === 'fur') {
        const coat = furred(g, body);
        coat.applyMatrix4(matrix);
        into.add(coat);
        return;
      }
      const key = `${name}|1`;
      if (!still.has(key)) still.set(key, []);
      still.get(key)!.push(placed(plainSkin(g, tileSize(name)), matrix, made, world));
      return;
    }
    if (!SIMPLE[body.is]) throw new Error(`the place ${this.data.id} has a body "${body.is}" nobody can make: there are ${[...Object.keys(SIMPLE), ...Object.keys(KIT)].join(', ')}`);
    const colour = this.look.colour(body.c ?? '#cccccc', body.m);
    if (body.say) {
      const { m = 'paper', glow } = body;
      const pictures = sign(this.gl, body, this.say, this.look);
      const g = ready(body, matrix, m, new THREE.Color('#fff'), made && { ...made, vary: 0 }, world);
      const [w = 1, h = 1] = body.size ?? [];
      g.setAttribute('uv', spread({ ...body, size: [w, h] }).attributes.uv!);
      const material = glow ? airy(new THREE.MeshBasicMaterial({ map: pictures[0], toneMapped: false, ...this.cutting }), { key: 'board' }) : airy(new THREE.MeshStandardMaterial({ map: pictures[0], roughness: 0.85, ...this.cutting }), { key: 'words' });
      // Words before the eyes are read in any light.
      if (!glow && body.near) Object.assign(material, { emissive: new THREE.Color('#fff'), emissiveMap: pictures[0], emissiveIntensity: 0.3 });
      if (glow) this.glowers.push({ material: material as THREE.MeshBasicMaterial, c: new THREE.Color('#fff'), k: glow, by: body.by as By | undefined, phase: 0 });
      if (pictures.length > 1 && body.pick) this.sheets.push({ material, pictures, by: body.pick });
      const mesh = new THREE.Mesh(g, material);
      mesh.castShadow = !glow;
      mesh.receiveShadow = true;
      into.add(mesh);
      return;
    }
    const name = body.m === 'glass' ? 'glass' : this.look.stuff(body.m ?? 'plastic');
    const key = `${name}|${body.bare || name === 'glass' ? 0 : 1}`;
    if (!still.has(key)) still.set(key, []);
    still.get(key)!.push(ready(body, matrix, name, colour, made, world));
  }

  /** The width and the height of a lamp; `round`: how many of its radii a round one is wide. */
  private wide({ r = 0.04 }: LampData, round: number): [number, number] {
    const k = this.look.soft ?? 1;
    return Array.isArray(r) ? [r[0] * k, r[1] * k] : [r * round * k, r * round * k];
  }

  private light() {
    const { data, scene } = this;
    if (data.air) scene.add((this.spread = new THREE.HemisphereLight(this.look.colour(data.air.up), this.look.colour(data.air.down), data.air.k * (this.look.air ?? 1))));
    const heaven = this.look.sky ?? (data.sky?.k ? { c: data.sky.c ?? '#8c9ac8', k: data.sky.k } : null);
    if (heaven) {
      const sky = new THREE.DirectionalLight(this.look.sky ? heaven.c : this.look.colour(heaven.c), heaven.k);
      sky.castShadow = true;
      sky.shadow.mapSize.set(1024, 1024);
      Object.assign(sky.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 0.5, far: 60 });
      sky.shadow.bias = -0.0008;
      sky.shadow.normalBias = 0.03;
      scene.add(sky, sky.target);
      this.skyLight = sky;
    }
    const from = this.look.above;
    if (from) {
      const [top, bottom] = data.open?.find(({ back }) => back)?.back ?? from.back;
      scene.add(backdrop(new THREE.Color(top), new THREE.Color(bottom)));
      for (const { box, ground } of data.open ?? []) {
        if (!ground) continue;
        const earth = new THREE.Mesh(rock(box, this.look.colour(ground), [new THREE.Color(from.rock[0]), new THREE.Color(from.rock[1])]), stuff(this.gl, 'plain', 0, true));
        earth.receiveShadow = earth.castShadow = true;
        this.earths.push({ earth, box });
        scene.add(earth);
      }
    } else if (data.sky?.top) scene.add(this.dome(data.sky.top, data.sky.edge ?? data.sky.top, data.sky.stars ?? 0, data.sky.bright ?? 1));
    const ray = new THREE.Raycaster();
    const { torch } = this.look;
    const carried: LampData | null = torch ? { at: data.mirror ?? [0, 1.5, 1], to: [0, 1, 0], ...torch, r: 0.02, bounce: false, by: data.torch } : null;
    const all = [...data.lamps, ...(carried ? [carried] : [])];
    // The light that comes back from the walls needs a picture of shadows of its own: the strongest lamps get one, as many as there is room for.
    const flux = (one: LampData) => one.k * (one.to ? 1 - Math.cos(rad(one.angle ?? 50)) : 2);
    const strong = new Set(all.filter((one) => one.bounce ?? one.k >= 1).sort((a, b) => flux(b) - flux(a)).slice(0, Math.max(0, SHADOWS - all.length - (this.skyLight ? 1 : 0))));
    for (const one of all) {
      const [w, h] = this.wide(one, 1);
      const own = 2 + Math.max(0.03, Math.min(0.4, (w + h) / 3));
      const colour = this.look.colour(one.c ?? '#ffe2b8', 'lamp');
      const light = one.to ? new THREE.SpotLight(colour, one.k, 0, rad(one.angle ?? 50), one.soft ?? 0.6, own) : new THREE.PointLight(colour, one.k, 0, own);
      light.position.set(...one.at);
      light.castShadow = true;
      light.shadow.mapSize.setScalar(one.to ? 1024 : 512);
      light.shadow.normalBias = 0.018;
      scene.add(light);
      const axis = new THREE.Vector3(0, -1, 0);
      if (one.to) {
        axis.set(...one.to).sub(light.position).normalize();
        (light as THREE.SpotLight).target.position.set(...one.to);
        scene.add((light as THREE.SpotLight).target);
      }
      const side = new THREE.Vector3(0, 1, 0).cross(axis);
      if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
      side.normalize();
      const up = axis.clone().cross(side).normalize();
      // Where its light falls: from there it comes back into the room, a place for every drawing.
      const hits: Lamp['hits'] = [];
      const far: number[] = [];
      let back: THREE.SpotLight | null = null;
      if (strong.has(one)) {
        const open = one.to ? rad(one.angle ?? 50) * (1 - 0.3 * (one.soft ?? 0.6)) : Math.PI;
        const flux = one.k * 2 * Math.PI * (1 - Math.cos(open));
        for (let i = 0; i < this.n; i++) {
          const z = 1 - (1 - Math.cos(open)) * ((i + 0.5) / this.n);
          const [q, a] = [Math.sqrt(Math.max(0, 1 - z * z)), i * 2.399963];
          const way = axis.clone().multiplyScalar(z).addScaledVector(side, q * Math.cos(a)).addScaledVector(up, q * Math.sin(a)).normalize();
          ray.set(light.position.clone().addScaledVector(way, 0.02), way);
          const hit = ray.intersectObjects(this.solid, false)[0];
          if (!hit?.face || hit.distance > 40) {
            hits.push({ at: new THREE.Vector3(0, -50, 0), way: new THREE.Vector3(0, -1, 0), c: new THREE.Color(0, 0, 0) });
            continue;
          }
          far.push(hit.distance + 0.02);
          const mesh = hit.object as THREE.Mesh;
          const paint = mesh.geometry.attributes.color as THREE.BufferAttribute;
          const normal = hit.face.normal.clone();
          if (normal.dot(way) > 0) normal.negate();
          const c = new THREE.Color(paint.getX(hit.face.a), paint.getY(hit.face.a), paint.getZ(hit.face.a)).multiply(colour).multiplyScalar(((mesh.userData.returns as number) * flux) / Math.PI);
          hits.push({ at: hit.point.clone().addScaledVector(normal, 0.03), way: normal, c });
        }
        back = new THREE.SpotLight('#fff', 1, 0, 1.24, 1, 2.35);
        back.castShadow = true;
        back.shadow.mapSize.setScalar(512);
        back.shadow.bias = -0.002;
        back.shadow.normalBias = 0.04;
        back.shadow.camera.near = 0.04;
        scene.add(back, back.target);
      }
      // How finely the card tells distances is spent where things are: the shadow lies a centimetre from what throws it.
      const mid = far.length ? far.reduce((a, b) => a + b, 0) / far.length : 2;
      // A bare lamp may have its shade right beside it.
      const near = one.to ? Math.max(0.03, Math.min(1, ...far) * 0.4) : 0.035;
      Object.assign(light.shadow.camera, { near, far: Math.max(30, mid * 5) });
      light.shadow.bias = (-(one.to ? 0.012 : 0.03) * near) / (mid * mid);
      this.lamps.push({ data: one, light, back, hits, axis, side, up, level: 1, ...(one === carried ? { torch: true } : {}) });
    }
  }

  private dome(top: string, edge: string, stars: number, bright: number) {
    const material = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: { ...AIR, top: { value: this.look.colour(top).multiplyScalar(bright) }, edge: { value: this.look.colour(edge).multiplyScalar(bright) } },
      vertexShader: 'varying vec3 vWay; void main() { vWay = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
      fragmentShader: `uniform vec3 top, edge; varying vec3 vWay; ${AIR_GLSL}
      float h(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      void main() { vec3 w = normalize(vWay); float k = pow(clamp(w.y * 1.15, 0.0, 1.0), 0.55); vec3 c = mix(edge, top, k);
        vec3 g = floor(w * 190.0); c += ${stars.toFixed(2)} * vec3(0.8, 0.88, 1.0) * step(0.9985, h(g)) * smoothstep(0.7, 0.1, length(fract(w * 190.0) - 0.5)) * k;
        gl_FragColor = vec4(throughAir(c, w, 60.0), 1.0); }`,
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(400, 40, 24), material);
    dome.frustumCulled = false;
    dome.renderOrder = -10;
    return dome;
  }

  /** Snow, rain and dust: small round lights before the camera, as wide as its lens makes them when they are out of focus. */
  private weather() {
    const falls = this.data.falls;
    if (!falls) return;
    const seeds = new Float32Array(falls.n * 5);
    for (let i = 0; i < seeds.length; i++) seeds[i] = chance(i * 1.7 + 3);
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(falls.n * 4), 4));
    g.setAttribute('lit', new THREE.InstancedBufferAttribute(new Float32Array(falls.n * 3), 3));
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { ...AIR, rain: { value: falls.kind === 'rain' ? 1 : 0 }, focus: { value: 3 }, lens: { value: 0.01 } },
      vertexShader: `attribute vec4 at; attribute vec3 lit; uniform float rain, focus, lens; varying vec2 vQ; varying vec3 vLit, vV; varying float vK;
      void main() { vec4 v = viewMatrix * vec4(at.xyz, 1.0); float far = max(-v.z, 0.05), blur = lens * abs(far - focus) / focus * 0.95, r = max(at.w, blur) * smoothstep(0.12, 0.4, far);
        vK = min(1.0, (at.w * at.w) / max(r * r, 1e-9)); if (rain > 0.5) vK = min(1.0, at.w / max(r, 1e-6));
        vec3 fall = normalize((viewMatrix * vec4(0.05, -1.0, 0.0, 0.0)).xyz); vec2 along = normalize(fall.xy + vec2(1e-5)), side = vec2(-along.y, along.x);
        v.xy += rain > 0.5 ? side * position.x * r + along * position.y * (0.11 + r) : position.xy * r;
        vQ = position.xy; vLit = lit; vV = v.xyz; gl_Position = projectionMatrix * v; }`,
      fragmentShader: `varying vec2 vQ; varying vec3 vLit, vV; varying float vK; uniform float rain; ${AIR_GLSL}
      void main() { float k = (rain > 0.5 ? (1.0 - vQ.x * vQ.x) * (1.0 - vQ.y * vQ.y) : smoothstep(1.0, 0.55, length(vQ))) * vK; if (k < 0.002) discard;
        gl_FragColor = vec4(throughAir(vLit, normalize(vV * mat3(viewMatrix)), length(vV)) * k, k); }`,
    });
    const points = new THREE.Mesh(g, material);
    points.frustumCulled = false;
    points.renderOrder = 5;
    this.scene.add(points);
    this.falls = { points, g, seeds };
  }

  /** How much light of the lamps comes to a point, whatever stands in its way. */
  private lit(x: number, y: number, z: number, into: THREE.Color) {
    const { air, sky } = this.data;
    into.setRGB(0, 0, 0);
    if (air) into.add(C.copy(this.look.colour(air.up)).multiplyScalar(this.spread!.intensity * 0.4));
    if (sky?.k) into.add(C.copy(this.look.colour(sky.c ?? '#8c9ac8')).multiplyScalar(sky.k * 0.3));
    for (const { data, level, light, axis } of this.lamps) {
      if (level < 0.002) continue;
      const [dx, dy, dz] = [x - data.at[0], y - data.at[1], z - data.at[2]];
      const d2 = dx * dx + dy * dy + dz * dz + 0.01;
      let k = (data.k * level) / d2 / 12;
      if (data.to) {
        const [edge, c] = [Math.cos(rad(data.angle ?? 50)), (dx * axis.x + dy * axis.y + dz * axis.z) / Math.sqrt(d2)];
        k *= THREE.MathUtils.smoothstep(c, edge, edge + (1 - edge) * (data.soft ?? 0.6));
      }
      into.add(C.copy(light.color).multiplyScalar(k));
    }
  }

  private blow(t: number, state: Record<string, number>, eye: Eye) {
    if (!this.falls || !this.data.falls) return;
    const { kind, n, box, by, size: told = 1, c = '#f4f6fb' } = this.data.falls;
    const [fewer, larger] = this.look.falls ?? [1, 1];
    // From above it falls inside the piece that is cut out, and is as large as the picture wants it.
    const piece = eye.cut?.box;
    const view = piece ? undefined : this.data.falls.view;
    const size = told * larger * (eye.tall ? Math.max(1, eye.tall / 5) : 1);
    const [x, y, z, w, h, d] = (piece ? [piece[0], piece[1], piece[2], piece[3]! - piece[0]!, piece[4]! - piece[1]!, piece[5]! - piece[2]!] : box) as [number, number, number, number, number, number];
    const { points, g, seeds } = this.falls;
    const loop = (v: number, side: number) => ((v % side) + side) % side;
    const count = eye.cut?.dry ? 0 : Math.round(n * fewer * (by ? clamp(valueOf(state, by)) : 1));
    const [at, lit] = [g.attributes.at as THREE.InstancedBufferAttribute, g.attributes.lit as THREE.InstancedBufferAttribute];
    const [own, here] = [this.look.colour(c), new THREE.Color()];
    const way = eye.to.clone().sub(eye.at).normalize();
    const [side, tall] = [new THREE.Vector3(0, 1, 0).cross(way).normalize(), 2.3 * Math.tan((eye.fov * Math.PI) / 360)];
    for (let i = 0; i < count; i++) {
      const [a, b, q, e, f] = [0, 1, 2, 3, 4].map((k) => seeds[i * 5 + k]!) as [number, number, number, number, number];
      const speed = kind === 'snow' ? 0.55 + 0.5 * e : kind === 'rain' ? 7 + 2 * e : -0.012 - 0.02 * e;
      const drift = kind === 'rain' ? 0.35 : kind === 'snow' ? 0.22 : 0.03;
      const [blown, turned] = kind === 'rain' ? [0, 0] : [0.16 * Math.sin(t * (0.5 + f) + e * 6.28), 0.14 * Math.cos(t * (0.4 + e) + f * 6.28)];
      let [px, py, pz] = [0, 0, 0];
      if (view) {
        // The flake keeps its place in the world, and the world repeats itself just outside the picture.
        const far = view[0] + (view[1] - view[0]) * q ** 0.75;
        const [high, wide] = [tall * far, tall * far * 0.62];
        const [mx, my] = [side.x * eye.at.x + side.z * eye.at.z + 0, eye.at.y + way.y * far];
        const u = loop(a * wide + drift * t + blown - mx, wide) - wide / 2;
        [px, py, pz] = [eye.at.x + way.x * far + side.x * u, my + loop(b * high - speed * t - my, high) - high / 2, eye.at.z + way.z * far + side.z * u + turned];
      } else [px, py, pz] = [x + loop(a * w + drift * t + blown, w), y + loop(b * h - speed * t, h), z + loop(q * d + turned, d)];
      const out = view && (px < x || px > x + w || py < y || py > y + h || pz < z || pz > z + d);
      at.setXYZW(i, px, py, pz, out ? 0 : (kind === 'rain' ? 0.0012 : kind === 'snow' ? 0.0035 + 0.006 * f * f : 0.0006 + 0.0009 * f) * size);
      this.lit(px, py, pz, here);
      // Many times its light goes round in a flake: it is always paler than what lights it.
      const pale = 0.3 * here.r + 0.6 * here.g + 0.1 * here.b;
      here.lerp(C.setRGB(pale, pale, pale), 0.6).multiply(own);
      lit.setXYZ(i, here.r, here.g, here.b);
    }
    g.instanceCount = count;
    at.needsUpdate = lit.needsUpdate = true;
    const u = (points.material as THREE.ShaderMaterial).uniforms;
    u.focus!.value = eye.focus;
    u.lens!.value = eye.lens;
  }

  pose(t: number, i: number, n: number): Eye {
    const state = this.moments.state(t);
    const eye = this.moments.eye(t);
    eye.lens *= this.look.lens ?? 1;
    cutOut(eye.cut);
    // A piece seen alone, whatever else of the place floats beside it.
    if (eye.cut) for (const { earth, box } of this.earths) earth.visible = [0, 1].every((i) => Math.abs(box[i]! - eye.cut!.box[i]!) < 1.5);
    // Things of the place.
    for (const { node, base, body, late } of this.movers) {
      if (body.show) node.visible = valueOf(state, body.show) >= (body.from ?? 0.5);
      if (body.hold) this.held(node, body, valueOf(state, body.hold), eye, t);
      if (!node.visible || body.hold) {
        node.matrixWorldNeedsUpdate = true;
        continue;
      }
      node.matrix.copy(base);
      if (body.pass) node.matrix.elements[12]! += this.flown(body.pass, t);
      for (const one of body.move ?? []) node.matrix.multiply(shifted(one, state));
      for (const one of body.idle ?? []) {
        if (one.k === 'rise') {
          // A puff goes up, grows and is no more (its light fades with `fade`), and the next one follows it.
          const p = turnOf(t, one);
          node.matrix.multiply(matrixOf([(one.deg ?? 0) * 0.001 * Math.sin(p * 5 + (one.at ?? 0) * 3), (one.m ?? 0.2) * p, 0], 0, 0.3 + 0.9 * p));
          continue;
        }
        const k = (one.by ? clamp(valueOf(state, one.by)) : 1) * Math.sin(((t + (one.at ?? 0) - late) / one.sec) * 2 * Math.PI);
        const angle = one.k === 'spin' ? ((t + (one.at ?? 0) - late) / one.sec) * 360 : (one.deg ?? 0) * k;
        const turn: Vec = [one.axis === 'x' ? angle : 0, one.axis === 'y' ? angle : 0, !one.axis || one.axis === 'z' ? angle : 0];
        const off: Vec = one.k === 'sway' ? [one.axis === 'x' ? (one.m ?? 0.01) * k : 0, !one.axis || one.axis === 'y' ? (one.m ?? 0.01) * k : 0, one.axis === 'z' ? (one.m ?? 0.01) * k : 0] : [0, 0, 0];
        node.matrix.multiply(matrixOf(off, one.k === 'sway' ? 0 : turn));
      }
      node.matrixWorldNeedsUpdate = true;
    }
    for (const one of this.people) if (one.node.parent!.visible) one.move(t, this.moments.state);
    for (const { material, c, k, by, blink, alive: kind, phase, fade } of this.glowers) material.color.copy(c).multiplyScalar(k * levelOf(state, by) * (blink && valueOf(state, blink) >= 0.5 ? broken(t) : 1) * (kind ? alive(kind, t + phase) : 1) * (fade ? Math.sin(Math.PI * turnOf(t, fade)) ** 1.4 : 1) + (fade ? 0 : 0.004));
    for (const { material, pictures, by } of this.sheets) material.map = pictures[clamp(Math.round(state[by] ?? 0), 0, pictures.length - 1)]!;
    if (this.spread) this.spread.intensity = this.data.air!.k * (this.look.air ?? 1) * levelOf(state, this.data.air!.by);
    // Its lamps: a new place on each of them, and a new wall that gives the light back.
    const glow = AIR.uGlowLight.value;
    glow.forEach((v) => v.set(0, 0, 0, 0));
    let shining = 0;
    const [u, v] = [halton(i + 1, 3) - 0.5, halton(i + 1, 2) - 0.5];
    this.lamps.forEach((lamp, j) => {
      const { data, light, back, hits, axis, side, up } = lamp;
      const level = levelOf(state, data.by) * (data.blink && valueOf(state, data.blink) >= 0.5 ? broken(t) : 1) * alive(data.alive, t);
      lamp.level = level;
      const [a, b] = [((u + 0.5 + j * 0.37) % 1) - 0.5, ((v + 0.5 + j * 0.61) % 1) - 0.5];
      const [w, h] = this.wide(data, 2);
      if (lamp.torch) {
        // Beside the lens, and as bright as the thing it looks at needs: such a camera has no other way to see in the dark.
        axis.copy(eye.to).sub(eye.at).normalize();
        side.set(0, 1, 0).cross(axis).normalize();
        up.copy(axis).cross(side);
        light.position.copy(eye.at).addScaledVector(side, -0.05 + a * w).addScaledVector(up, 0.075 + b * h);
        light.intensity = data.k * level * clamp(eye.focus / 2, 0.12, 1.5) ** 2;
      } else light.position.set(...data.at).addScaledVector(side, a * w).addScaledVector(up, b * h);
      if (data.pass) light.position.x += this.flown(data.pass, t);
      if (!lamp.torch) light.intensity = data.k * level;
      // A lamp that is off costs no shadow, but every lamp has its picture of shadows made once: the card wants them all.
      light.shadow.autoUpdate = light.shadow.needsUpdate = level > 0.002 || !light.shadow.map;
      if ('target' in light) light.target.position.copy(light.position).add(axis);
      if (back) {
        const hit = hits[(i * 5 + j * 3) % hits.length]!;
        const on = !this.taking && level > 0.002;
        back.position.copy(hit.at);
        back.target.position.copy(hit.at).add(hit.way);
        back.color.copy(hit.c);
        back.intensity = on ? level * this.look.back : 0;
        back.shadow.autoUpdate = back.shadow.needsUpdate = on || !back.shadow.map;
      }
      if (data.glow && shining < 4 && level > 0.002) {
        AIR.uGlowAt.value[shining]!.set(...data.at, 0.05 + (w + h) / 4);
        glow[shining]!.set(light.color.r, light.color.g, light.color.b, 1).multiplyScalar(data.k * level * data.glow * 0.0022).setW(1);
        AIR.uGlowWay.value[shining]!.set(axis.x, axis.y, axis.z, data.to ? Math.cos(rad(data.angle ?? 50)) : -2);
        shining += 1;
      }
    });
    const haze = this.data.haze;
    const hazeC = haze ? this.look.colour(haze.c) : null;
    AIR.uHaze.value.set(hazeC?.r ?? 0, hazeC?.g ?? 0, hazeC?.b ?? 0, eye.cut ? 0 : (haze?.k ?? 0) * levelOf(state, haze?.by));
    if (this.skyLight) {
      const [high, about] = [Math.asin(Math.sqrt(0.1 + 0.9 * (v + 0.5))), (u + 0.5) * Math.PI * 2];
      const mid = eye.tall ? eye.to : eye.to.clone().lerp(eye.at, 0.35);
      // As much of the world gets its shadows as is seen.
      const wide = Math.max(3, Math.min(30, (eye.tall ?? 12) * 0.75));
      const camera = this.skyLight.shadow.camera;
      if (Math.abs(camera.top - wide) > 0.02 * wide) {
        Object.assign(camera, { left: -wide, right: wide, top: wide, bottom: -wide });
        camera.updateProjectionMatrix();
      }
      this.skyLight.position.set(mid.x + 28 * Math.cos(high) * Math.cos(about), mid.y + 28 * Math.sin(high), mid.z + 28 * Math.cos(high) * Math.sin(about));
      this.skyLight.target.position.copy(mid);
    }
    this.blow(t, state, eye);
    this.scene.updateMatrixWorld(true);
    return eye;
  }

  /** A thing lifted to the camera's eyes: it comes from below, and the camera looks at it sharply. */
  private held(node: THREE.Object3D, body: Body, k: number, eye: Eye, t: number) {
    node.visible = k > 0.01;
    if (!node.visible) return;
    const close = body.close ?? 1;
    const [w, h] = [(body.size?.[0] ?? 0.2) * close, (body.size?.[1] ?? 0.26) * close];
    const tan = Math.tan((eye.fov * Math.PI) / 360);
    const far = Math.max(w / (0.5625 * 2 * tan * 0.84), h / (2 * tan * 0.7));
    const back = eye.at.clone().sub(eye.to).normalize();
    const right = new THREE.Vector3(0, 1, 0).cross(back).normalize();
    const up = back.clone().cross(right);
    const soft = k * k * (3 - 2 * k);
    node.matrix.makeBasis(right, up, back).setPosition(eye.at.clone().addScaledVector(back, -far).addScaledVector(up, -h * (0.5 + 1.9 * (1 - soft)) + far * tan * 0.12 + 0.0012 * Math.sin(t * 1.9)));
    node.matrix.multiply(matrixOf([0, 0, 0], [-7 + 26 * (1 - soft) + 0.5 * Math.sin(t * 1.3), 4 + 0.8 * Math.sin(t * 0.9), -1.6 + 0.4 * Math.sin(t * 1.1)]));
    if (close !== 1) node.matrix.scale(new THREE.Vector3(close, close, close));
    eye.focus += (far - eye.focus) * soft;
    // What lies right before the eyes would blur the room into a few copies of itself: the lens is closed a little.
    eye.lens *= 1 - 0.74 * soft;
  }

  mirror(gl: THREE.WebGLRenderer) {
    const key = [...this.lamps.map(({ level }) => level), (this.spread?.intensity ?? 0) / (this.data.air?.k ?? 1) / (this.look.air ?? 1) / 4].map((one) => Math.round(one * 12)).join(',');
    let target = this.mirrors.get(key);
    if (!target) {
      if (this.mirrors.size > 24) for (const [old, one] of this.mirrors) { one.dispose(); this.mirrors.delete(old); break; }
      const t = this.lamps.map(({ back }) => back?.intensity ?? 0);
      for (const { back } of this.lamps) if (back) back.intensity = 0;
      const cube = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType });
      const camera = new THREE.CubeCamera(0.05, 120, cube);
      camera.position.set(...(this.data.mirror ?? [0, 1.4, 0]));
      const make = new THREE.PMREMGenerator(gl);
      gl.autoClear = true;
      this.scene.environment = null;
      for (let bounce = 0; bounce < 3; bounce++) {
        camera.updateMatrixWorld(true);
        camera.update(gl, this.scene);
        const next = make.fromCubemap(cube.texture);
        target?.dispose();
        target = next;
        this.scene.environment = next.texture;
        // Between the bounces the spread light is whole: the walls near by are not there to give it.
        this.scene.environmentIntensity = 1 / REST;
      }
      make.dispose();
      cube.dispose();
      this.lamps.forEach(({ back }, i) => back && (back.intensity = t[i]!));
      this.mirrors.set(key, target!);
    }
    this.scene.environment = target!.texture;
    this.scene.environmentIntensity = 1;
  }

  dispose() {
    this.scene.traverse((one) => (one as THREE.Mesh).geometry?.dispose());
    for (const one of this.mirrors.values()) one.dispose();
    for (const { pictures } of this.sheets) pictures.forEach((one) => one.dispose());
    for (const one of this.people) one.dispose();
    for (const { light, back } of this.lamps) { light.dispose(); back?.dispose(); }
  }
}

/** Whether somebody is in a place: people are read before it is built. */
export const inhabited = (bodies: Body[]): boolean => bodies.some((body) => body.is === 'person' || inhabited(body.has ?? []));

function shifted(one: Move, state: Record<string, number>) {
  const v = clamp(valueOf(state, one.by));
  const k = clamp((v - (one.from ?? 0)) / ((one.to ?? 1) - (one.from ?? 0)));
  const part = (list: Vec = [0, 0, 0]): Vec => [list[0] * k, list[1] * k, list[2] * k];
  return matrixOf(part(one.at), part(one.turn), 1 + ((one.size ?? 1) - 1) * k);
}
