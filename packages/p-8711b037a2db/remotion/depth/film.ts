// The camera of the looks with depth. One picture is the mean of N drawings: the lens, every lamp and the moment inside
// the shutter move a little between them, and in each one light comes back from another place of the walls. That gives soft shadows, a blurred
// background, blurred movement, light in the corners and clean edges at once, the way a film camera gets them.
//
// Everything here is a pure function of the moment: frames are drawn in any order and by any number of pages.

import * as THREE from 'three';

export type Vec = [number, number, number];
/** Where the camera stands: `lens` is the radius of the opening in metres, `focus` the distance that is sharp. */
export type Eye = {
  at: THREE.Vector3; to: THREE.Vector3; fov: number; roll: number; focus: number; lens: number;
  /** What it looks at stands beside the middle: parts of half the frame, to the right and up. */
  aside?: [number, number];
  /** An eye that looks from above (above.ts): what is cut out for it, how many metres it sees from the bottom to the top, and that nothing is nearer than `near`. */
  cut?: { box: number[]; wall: number[]; way: THREE.Vector3; front?: Vec; dry?: boolean }; tall?: number; near?: number;
};
/** The film stock: what is done with the light after it came through the lens. */
export type Stock = {
  exposure: number;
  /** What the camera takes for white: a warm lamp is let to be warm, but the walls under it are not all brown. */
  white: Vec;
  bloom: number;
  /** Colours of the dark and of the bright parts, added and multiplied. */
  lift: Vec; gain: Vec;
  contrast: number; colour: number;
  vignette: number; grain: number;
  /** How far the camera opens up in the dark, 0..1. */
  adapt: number;
  /** Colours part at the edges of the frame, in pixels of a frame 1080 wide. */
  fringe: number;
  /** A cheap chip: from everything very bright a pale line goes up and down the whole frame. */
  smear?: number;
};
/** A home camera and its tape: the picture is kept small, in lines, its colour coarser than its light, and with every fault of the tape. */
export type Tape = {
  /** How many pixels of a frame 1080 wide the camera really sees, and how many lines a frame 1920 high has. */
  wide: number; lines: number;
  noise: number;
  /** How far the colour runs past the edges, and how unevenly the tape is pulled: 1 is a common old one. */
  bleed: number; wobble: number;
};
export type Stage = {
  scene: THREE.Scene;
  /** Sets the place to the moment `t`; `i` of `n` is the drawing inside one picture. Answers with the camera. */
  pose: (t: number, i: number, n: number) => Eye;
  /** What is seen in glossy things, taken from the place itself; made anew when the light has changed. */
  mirror: (gl: THREE.WebGLRenderer) => void;
};

/** Even random numbers: the first N of them are spread better than chance would. */
export const halton = (i: number, base: number) => {
  let [f, r] = [1, 0];
  for (; i > 0; i = Math.floor(i / base)) r += (f /= base) * (i % base);
  return r;
};

let one: THREE.WebGLRenderer | null = null;
/** One renderer for the page: every view draws on it and takes its picture away. */
export function studio(): THREE.WebGLRenderer {
  if (one) return one;
  const gl = new THREE.WebGLRenderer({ canvas: document.createElement('canvas'), antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  gl.toneMapping = THREE.NoToneMapping;
  gl.outputColorSpace = THREE.LinearSRGBColorSpace;
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = THREE.PCFShadowMap;
  gl.localClippingEnabled = true;
  return (one = gl);
}

const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
/** A picture made of a picture: a square over the whole frame with a shader. */
export function pass(fragmentShader: string, uniforms: Record<string, THREE.IUniform>, extra: Partial<THREE.ShaderMaterialParameters> = {}) {
  const material = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...extra });
  const scene = new THREE.Scene();
  const square = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  square.frustumCulled = false;
  scene.add(square);
  return {
    uniforms,
    draw(gl: THREE.WebGLRenderer, to: THREE.WebGLRenderTarget | null) {
      gl.setRenderTarget(to);
      gl.render(scene, flat);
    },
  };
}

const half = (w: number, h: number, depthBuffer = false) =>
  new THREE.WebGLRenderTarget(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)), { type: THREE.HalfFloatType, depthBuffer, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });

const DOWN = `uniform sampler2D map; uniform vec2 px; uniform float first; varying vec2 vUv;
vec3 at(float x, float y) { vec3 c = texture2D(map, vUv + px * vec2(x, y)).rgb; return first > 0.5 ? c / (1.0 + max(c.r, max(c.g, c.b))) : c; }
void main() {
  vec3 c = at(0.0, 0.0) * 0.125;
  c += (at(-1.0, -1.0) + at(1.0, -1.0) + at(-1.0, 1.0) + at(1.0, 1.0)) * 0.125;
  c += (at(-2.0, 0.0) + at(2.0, 0.0) + at(0.0, -2.0) + at(0.0, 2.0)) * 0.0625;
  c += (at(-2.0, -2.0) + at(2.0, -2.0) + at(-2.0, 2.0) + at(2.0, 2.0)) * 0.03125;
  if (first > 0.5) c = c / max(1.0 - max(c.r, max(c.g, c.b)), 0.02);
  gl_FragColor = vec4(c, 1.0);
}`;
const UP = `uniform sampler2D map; uniform vec2 px; uniform float k; varying vec2 vUv;
vec3 at(float x, float y) { return texture2D(map, vUv + px * vec2(x, y)).rgb; }
void main() {
  vec3 c = at(0.0, 0.0) * 4.0 + (at(-1.0, 0.0) + at(1.0, 0.0) + at(0.0, -1.0) + at(0.0, 1.0)) * 2.0 + at(-1.0, -1.0) + at(1.0, -1.0) + at(-1.0, 1.0) + at(1.0, 1.0);
  gl_FragColor = vec4(c / 16.0 * k, 1.0);
}`;
const PRINT = `uniform sampler2D map, glow, whole; uniform vec2 size; uniform float adapt, exposure, bloom, contrast, colour, vignette, grain, fringe, smear, seed; uniform vec3 lift, gain, white; varying vec2 vUv;
#include <common>
#include <tonemapping_pars_fragment>
float hash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(vec3(i, seed)), hash(vec3(i + vec2(1, 0), seed)), f.x), mix(hash(vec3(i + vec2(0, 1), seed)), hash(vec3(i + vec2(1, 1), seed)), f.x), f.y); }
void main() {
  vec2 q = vUv - 0.5; float r2 = dot(q * vec2(size.x / size.y, 1.0), q * vec2(size.x / size.y, 1.0));
  vec2 off = q * r2 * 4.0 * fringe / 1080.0;
  vec3 c = vec3(texture2D(map, vUv + off).r, texture2D(map, vUv).g, texture2D(map, vUv - off).b);
  c = mix(c, texture2D(glow, vUv).rgb, bloom) * exposure * white;
  if (smear > 0.0) { float s = 0.0; for (int i = 0; i < 40; i++) { vec3 m = texture2D(map, vec2(vUv.x, (float(i) + 0.5) / 40.0)).rgb; s += min(12.0, max(0.0, max(m.r, max(m.g, m.b)) * exposure - 3.0)); } c += vec3(1.0, 0.92, 1.05) * s * smear; }
  float mean = 0.0; for (int y = 0; y < 4; y++) for (int x = 0; x < 3; x++) { vec3 m = texture2D(whole, (vec2(x, y) + 0.5) / vec2(3.0, 4.0)).rgb * exposure * white; mean += log(0.004 + dot(m, vec3(0.2126, 0.7152, 0.0722))) / 12.0; }
  c *= clamp(pow(0.16 / exp(mean), adapt), 0.6, 5.0);
  c *= 1.0 - vignette * smoothstep(0.08, 0.5, r2);
  c = AgXToneMapping(c);
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = max(mix(vec3(l), c, colour), 0.0);
  c = pow(c, vec3(1.0 / 2.2));
  c = mix(vec3(0.42), c, contrast);
  c = c * gain + lift * (1.0 - c);
  float g = (noise(gl_FragCoord.xy * 0.62 * 1080.0 / size.x) - 0.5) * 0.7 + (hash(vec3(gl_FragCoord.xy, seed + 7.0)) - 0.5) * 0.3;
  c += g * grain * (0.35 + 0.65 * (1.0 - abs(2.0 * l - 0.7)));
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;

const TAPE = `uniform sampler2D map; uniform vec2 size; uniform float seed, t, jump, lines, noise, bleed, wobble; varying vec2 vUv;
float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
const mat3 TO = mat3(0.299, 0.596, 0.211, 0.587, -0.274, -0.523, 0.114, -0.322, 0.312), BACK = mat3(1.0, 1.0, 1.0, 0.956, -0.272, -1.106, 0.621, -0.647, 1.703);
vec3 at(vec2 p) { return TO * texture2D(map, clamp(p, vec2(0.003), vec2(0.997))).rgb; }
void main() {
  float line = floor(vUv.y * lines), odd = h(vec2(line, seed)) - 0.5, slow = vn(vec2(line * 0.045, t * 3.1)) - 0.5;
  // A band where the head has lost its track goes up through the frame; at the very foot the heads change.
  float band = exp(-pow((vUv.y - fract(t * 0.083 + 0.62) * 2.4 + 0.7) * 44.0, 2.0)), foot = smoothstep(0.02, 0.0, vUv.y);
  float off = wobble * (0.0011 * odd + 0.0034 * slow) + band * 0.008 * (0.7 * odd + slow) + foot * (0.06 + 0.05 * (vn(vec2(line * 0.7, seed)) - 0.5)) + jump * (0.5 * vn(vec2(line * 0.021, seed)) - 0.25 + 0.05 * odd);
  vec2 px = 1.0 / size, p = vec2(vUv.x + off, (line + 0.5) / lines + jump * 0.05 * sin(seed * 2.7));
  // Its light: soft, and every edge rings a little after itself.
  float l = 0.5 * at(p).x + 0.25 * (at(p - vec2(px.x, 0.0)).x + at(p + vec2(px.x, 0.0)).x);
  l += 0.5 * (l - 0.5 * (at(p - vec2(3.4 * px.x, 0.0)).x + at(p + vec2(2.2 * px.x, 0.0)).x));
  // Its colour is many times coarser and comes late.
  vec2 k = vec2(0.0); for (int i = -4; i <= 4; i++) k += at(p + px * vec2((float(i) * 1.9 - 3.0) * bleed, 1.0)).yz * (5.0 - abs(float(i))) / 25.0;
  float dark = 1.0 - smoothstep(0.08, 0.7, l);
  l += (vn(vec2(vUv.x * size.x * 0.5 + seed * 19.0, line + seed * 7.0)) - 0.5) * noise * (0.45 + 1.0 * dark) * (1.0 + 1.8 * band);
  k += (vec2(vn(vec2(vUv.x * 30.0, line * 0.13) + seed * 5.1), vn(vec2(vUv.x * 26.0, line * 0.11) - seed * 3.7)) - 0.5) * noise * (0.16 + 0.42 * dark);
  // Where the tape has lost its dust the line is white for a moment.
  float lost = step(0.9988 - 0.03 * band - 0.12 * jump - 0.5 * foot, h(vec2(line * 1.3, seed + 3.0))) * smoothstep(0.0, 0.02, vUv.x - h(vec2(line, seed + 9.0))) * smoothstep(0.24, 0.0, vUv.x - h(vec2(line, seed + 9.0)));
  l = mix(l, 0.8, 0.75 * lost);
  vec3 c = BACK * vec3(l, k * (1.0 - 0.7 * jump - 0.6 * foot));
  c *= 0.95 + 0.05 * cos((vUv.y * lines - 0.5) * 6.28319);
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;

/** The film of one size of frame: its pictures in the card's memory and the way from the light to the print. */
export class Film {
  private single: THREE.WebGLRenderTarget;
  private sum: THREE.WebGLRenderTarget;
  private steps: THREE.WebGLRenderTarget[] = [];
  private add; private down; private up; private print;
  private camera = new THREE.PerspectiveCamera();
  /** What the camera really sees, and what it is laid on. */
  private readonly w: number; private readonly h: number;
  private played: { from: THREE.WebGLRenderTarget; pass: ReturnType<typeof pass> } | null = null;

  constructor(private gl: THREE.WebGLRenderer, private readonly wide: number, private readonly high: number, tape?: Tape) {
    const [w, h] = tape ? [Math.round((wide * tape.wide) / 1080), Math.round((high * tape.wide) / 1080)] : [wide, high];
    [this.w, this.h] = [w, h];
    this.single = half(w, h, true);
    this.sum = half(w, h);
    for (let [x, y] = [w / 2, h / 2]; this.steps.length < 7 && Math.min(x, y) > 6; x /= 2, y /= 2) this.steps.push(half(x, y));
    const plus = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, transparent: true } as const;
    this.add = pass('uniform sampler2D map; uniform float k; varying vec2 vUv; void main() { gl_FragColor = vec4(min(texture2D(map, vUv).rgb, vec3(24.0)) * k, 1.0); }', { map: { value: this.single.texture }, k: { value: 1 } }, plus);
    this.down = pass(DOWN, { map: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
    this.up = pass(UP, { map: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } }, plus);
    const v = () => ({ value: new THREE.Vector3() });
    this.print = pass(PRINT, { map: { value: this.sum.texture }, glow: { value: this.steps[0]!.texture }, whole: { value: null }, adapt: { value: 0 }, size: { value: new THREE.Vector2(w, h) }, toneMappingExposure: { value: 1 }, exposure: { value: 1 }, bloom: { value: 0 }, contrast: { value: 1 }, colour: { value: 1 }, vignette: { value: 0 }, grain: { value: 0 }, fringe: { value: 0 }, smear: { value: 0 }, seed: { value: 0 }, lift: v(), gain: v(), white: v() });
    if (tape) {
      const from = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
      const { noise, bleed, wobble } = tape;
      this.played = { from, pass: pass(TAPE, { map: { value: from.texture }, size: { value: new THREE.Vector2(w, h) }, seed: { value: 0 }, t: { value: 0 }, jump: { value: 0 }, lines: { value: Math.round((tape.lines * high) / 1920) }, noise: { value: noise }, bleed: { value: bleed }, wobble: { value: wobble } }) };
    }
  }

  /** The camera of drawing `i`: moved inside the lens and turned so that what is in focus stays in its place. */
  private aim(eye: Eye, i: number) {
    const c = this.camera;
    const [w, h] = [this.w, this.h];
    Object.assign(c, { fov: eye.fov, near: eye.near ?? 0.04, far: 900, aspect: w / h });
    c.position.copy(eye.at);
    c.up.set(0, 1, 0);
    c.lookAt(eye.to);
    if (eye.roll) c.rotateZ(eye.roll);
    c.updateMatrixWorld(true);
    const [right, up, back] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    c.matrixWorld.extractBasis(right, up, back);
    const [r, a] = [eye.lens * Math.sqrt(halton(i + 1, 2)), 2 * Math.PI * halton(i + 1, 3)];
    const [dx, dy] = [r * Math.cos(a), r * Math.sin(a)];
    c.position.addScaledVector(right, dx).addScaledVector(up, dy);
    c.updateProjectionMatrix();
    const e = c.projectionMatrix.elements;
    e[8]! += (-e[0]! * dx) / eye.focus + ((halton(i + 1, 5) - 0.5) * 2.2) / w;
    e[9]! += (-e[5]! * dy) / eye.focus + ((halton(i + 1, 7) - 0.5) * 2.2) / h;
    if (eye.aside) {
      e[8]! -= eye.aside[0];
      e[9]! -= eye.aside[1];
    }
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    c.updateMatrixWorld(true);
    return c;
  }

  /** One picture of the moment `t`, of `n` drawings, on the renderer's own canvas. `jump`: how much a tape is still shaken by the cut before. */
  shoot(stage: Stage, stock: Stock, { t, frame, n, shutter = 0.5 / 30, jump = 0 }: { t: number; frame: number; n: number; shutter?: number; jump?: number }) {
    const { gl } = this;
    gl.setPixelRatio(1);
    if (gl.domElement.width !== this.wide || gl.domElement.height !== this.high) gl.setSize(this.wide, this.high, false);
    stage.pose(t, 0, n);
    stage.mirror(gl);
    gl.setClearColor(0x000000, 1);
    gl.setRenderTarget(this.sum);
    gl.clear();
    this.add.uniforms.k!.value = 1 / n;
    for (let i = 0; i < n; i++) {
      const camera = this.aim(stage.pose(t + shutter * ((i + 0.5) / n), i, n), i);
      gl.autoClear = true;
      gl.setRenderTarget(this.single);
      gl.render(stage.scene, camera);
      gl.autoClear = false;
      this.add.draw(gl, this.sum);
    }
    let from: THREE.WebGLRenderTarget = this.sum;
    gl.autoClear = true;
    for (const [i, to] of this.steps.entries()) {
      this.down.uniforms.map!.value = from.texture;
      this.down.uniforms.px!.value.set(1 / from.width, 1 / from.height);
      this.down.uniforms.first!.value = i ? 0 : 1;
      this.down.draw(gl, to);
      from = to;
    }
    // The smallest step says how light the whole picture is; it stays as it is on the way back.
    this.print.uniforms.whole!.value = this.steps[this.steps.length - 1]!.texture;
    gl.autoClear = false;
    for (let i = this.steps.length - 1; i > 0; i--) {
      const [small, large] = [this.steps[i]!, this.steps[i - 1]!];
      this.up.uniforms.map!.value = small.texture;
      this.up.uniforms.px!.value.set(1 / small.width, 1 / small.height);
      this.up.uniforms.k!.value = 0.82;
      this.up.draw(gl, large);
    }
    gl.autoClear = true;
    const u = this.print.uniforms;
    // The steps are added one to another, so the sum is brought back to the light of one picture.
    const whole = this.steps.reduce((sum, _, i) => sum + 0.82 ** i, 0);
    for (const key of ['adapt', 'exposure', 'contrast', 'colour', 'vignette', 'grain', 'fringe'] as const) u[key]!.value = stock[key];
    u.bloom!.value = stock.bloom / whole;
    u.smear!.value = stock.smear ?? 0;
    u.white!.value.set(...stock.white);
    u.lift!.value.set(...stock.lift);
    u.gain!.value.set(...stock.gain);
    u.seed!.value = (frame % 997) + 1;
    this.print.draw(gl, this.played?.from ?? null);
    if (this.played) {
      const own = this.played.pass.uniforms;
      Object.assign(own.seed!, { value: (frame % 499) + 1 });
      Object.assign(own.t!, { value: t });
      Object.assign(own.jump!, { value: jump });
      this.played.pass.draw(gl, null);
    }
  }
}
