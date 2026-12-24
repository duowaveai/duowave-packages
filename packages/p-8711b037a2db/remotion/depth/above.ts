// A place seen from outside and from above, as a model on a table: a piece of its world is cut out and floats on a rock.
// The walls on the camera's side are taken away, and what is cut shows an even face.

import * as THREE from 'three';
import type { Eye, Vec } from './film';
import { chance } from './kit';
import type { EyeData } from './place';
import type { Stand } from './DepthView';
import { rad } from './shapes';
import { CUT } from './stuff';

/** How a look sees places from above. */
export type Above = {
  /** Degrees above the horizon; how far from square to a wall the camera stands; its lens. */
  high: number; turn: number; fov: number;
  /** How much more is seen than from the spot itself. */
  wide: number;
  /** The face of what is cut; what is behind it all, from the top to the bottom; the rock, its light side and its dark one. */
  cap: string; back: [string, string]; rock: [string, string];
};
/**
 * A piece of a place that is cut out: [x0, y0, z0, x1, y1, z1], and the colour of the ground it stands on. `wall`: how much goes
 * with the wall that stands between it and the camera, one number for all sides or [left, back, right, front]. A piece without
 * ground has no rock of its own: it is another cut of the one before. `dry`: no snow and no rain in it. `back`: what is behind it.
 */
export type Open = { box: number[]; wall?: number | number[]; ground?: string; dry?: boolean; back?: [string, string] };
/** What a spot says of itself for such a look, where the rule does not find the best view: from where, how high, how many metres of it. */
export type Over = { turn?: number; high?: number; tall?: number; to?: Vec; /** Which piece it looks into, if not the one that holds what it looks at. */ piece?: number };

const axes = (turn: number, high: number) => {
  const [a, h] = [rad(turn), rad(high)];
  return {
    /** From what is looked at to the camera; to the right and up in the picture. */
    way: new THREE.Vector3(Math.sin(a) * Math.cos(h), Math.sin(h), Math.cos(a) * Math.cos(h)),
    right: new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)),
    up: new THREE.Vector3(-Math.sin(a) * Math.sin(h), Math.cos(h), -Math.cos(a) * Math.sin(h)),
  };
};

/** The piece a spot looks into: the first one that holds what it looks at, or the nearest. */
export function pieceOf(open: Open[], [x, y, z]: Vec): Open {
  const out = ({ box: [x0, y0, z0, x1, y1, z1] }: Open): number => Math.hypot(...([[x0, x, x1], [y0, y, y1], [z0, z, z1]] as [number, number, number][]).map(([a, v, b]) => Math.max(0, a - v, v - b)));
  return [...open].sort((a, b) => out(a) - out(b))[0]!;
}

/** The camera of a spot, moved out and up: it looks at the same thing from the same side, and never square at a wall. */
export function fromAbove(look: Above, open: Open[], name: string, own: EyeData, now: EyeData, { k, x = 0, y = 0, part = 1, aside, turn: which = 0 }: Stand, t: number): Eye {
  const over: Over = own.over ?? {};
  const piece = open[over.piece ?? -1] ?? pieceOf(open, own.to);
  const [dx, dz] = [own.at[0] - own.to[0], own.at[2] - own.to[2]];
  const from = THREE.MathUtils.radToDeg(Math.atan2(dx, dz));
  const wall = Math.round(from / 90) * 90;
  const off = from - wall;
  const turn = over.turn ?? (Math.abs(off) < look.turn ? wall + look.turn * (off < 0 ? -1 : 1) : from);
  const [slow, tilt] = [1.7 * Math.sin(t * 0.33 + turn), 0.5 * Math.sin(t * 0.27 + 1)];
  const { way, right, up } = axes(turn + slow, (over.high ?? look.high) + tilt);
  const to = new THREE.Vector3(...(part < 1 ? now.to : over.to ?? now.to));
  const seen = 2 * new THREE.Vector3(...now.at).distanceTo(new THREE.Vector3(...now.to)) * Math.tan(rad(now.fov ?? 46) / 2);
  let tall = over.tall ?? seen * look.wide;
  const whole = name === 'all' && !which && part === 1 && !over.tall;
  if (whole) {
    // The first look at a place shows all of the piece, with air around it; `to` says what stands in its middle.
    const [x0, y0, z0, x1, y1, z1] = piece.box as [number, number, number, number, number, number];
    const mid = new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const corners = [x0, x1].flatMap((a) => [y0, y1].flatMap((b) => [z0, z1].map((c) => new THREE.Vector3(a, b, c).sub(mid))));
    const span = (axis: THREE.Vector3) => 2 * Math.max(...corners.map((one) => Math.abs(one.dot(axis))));
    tall = Math.max(span(up) * 1.3, (span(right) / 0.5625) * 1.04);
    to.copy(over.to ? new THREE.Vector3(...over.to) : mid).addScaledVector(up, -0.05 * tall);
  }
  tall *= k * part;
  to.addScaledVector(right, x * tall * 0.5625).addScaledVector(up, -y * tall);
  const far = tall / (2 * Math.tan(rad(look.fov) / 2));
  return {
    at: to.clone().addScaledVector(way, far), to, fov: look.fov, roll: 0, focus: far, lens: tall * 0.028, near: Math.min(0.5, far * 0.3), tall,
    cut: { box: piece.box, wall: [0, 1, 2, 3].map((i) => (Array.isArray(piece.wall) ? piece.wall[i]! : piece.wall ?? 0)), way, dry: piece.dry, ...(whole ? {} : { front: now.at }) },
    ...(aside ? { aside: [aside, 0] as [number, number] } : {}),
  };
}

const FAR = 1e5;
/** Puts the planes of the cut where the eye wants them; without one nothing is cut. */
export function cutOut(cut: Eye['cut']) {
  if (!cut) {
    for (const plane of CUT) plane.set(plane.normal, FAR);
    return;
  }
  const { box, wall, way, front } = cut;
  const [x0, y0, z0, x1, y1, z1] = box as [number, number, number, number, number, number];
  const near = (v: number, i: number) => (v > 0.05 ? wall[i]! + 0.012 : 0);
  CUT[0]!.set(new THREE.Vector3(1, 0, 0), -x0 - near(-way.x, 0));
  CUT[1]!.set(new THREE.Vector3(-1, 0, 0), x1 - near(way.x, 2));
  CUT[2]!.set(new THREE.Vector3(0, 0, 1), -z0 - near(-way.z, 1));
  CUT[3]!.set(new THREE.Vector3(0, 0, -1), z1 - near(way.z, 3));
  CUT[4]!.set(new THREE.Vector3(0, 1, 0), -y0);
  CUT[5]!.set(new THREE.Vector3(0, -1, 0), y1);
  // What stands behind the spot's own eye would only be in the way.
  const level = new THREE.Vector3(-way.x, 0, -way.z).normalize();
  CUT[6]!.set(level, front ? -level.dot(new THREE.Vector3(...front)) : FAR);
}

/** The earth a piece stands on: flat above, a broken cone below. Its colours are in its points. */
export function rock([x0, y0, z0, x1, , z1]: number[], ground: THREE.Color, [light, dark]: [THREE.Color, THREE.Color]): THREE.BufferGeometry {
  const [w, d] = [x1! - x0!, z1! - z0!];
  const size = Math.sqrt(w * d);
  const rim = 0.045 * size + 0.08;
  const many = 22;
  // How wide, how deep, and how uneven every ring of it is.
  const rows = [[1, 0, 0.025], [1.012, 0.045, 0.03], [0.93, 0.13, 0.08], [0.7, 0.27, 0.14], [0.42, 0.43, 0.2], [0.16, 0.56, 0.3]] as const;
  const rings = rows.map(([wide, deep, odd], i) => Array.from({ length: many }, (_, j) => {
    const a = ((j + 0.5 * (i % 2)) / many) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const r = (Math.abs(c) ** 7 + Math.abs(s) ** 7) ** (-1 / 7) * wide * (1 + odd * (chance(i * 37 + j * 3.1 + size) * 2 - 1));
    return new THREE.Vector3((x0! + x1!) / 2 + c * r * (w / 2 + rim), y0! - 0.004 - size * deep * (i ? 1 + 0.35 * (chance(i * 11 + j * 1.7) * 2 - 1) : 1), (z0! + z1!) / 2 + s * r * (d / 2 + rim));
  }));
  const [p, paint]: [number[], number[]] = [[], []];
  const face = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, colour: THREE.Color) => {
    for (const one of [a, b, c]) { p.push(one.x, one.y, one.z); paint.push(colour.r, colour.g, colour.b); }
  };
  const mid = new THREE.Vector3((x0! + x1!) / 2, y0! - 0.004, (z0! + z1!) / 2);
  for (let j = 0; j < many; j++) face(mid, rings[0]![(j + 1) % many]!, rings[0]![j]!, ground);
  for (let i = 1; i < rings.length; i++) for (let j = 0; j < many; j++) {
    const [a, b, c, e] = [rings[i - 1]![j]!, rings[i - 1]![(j + 1) % many]!, rings[i]![j]!, rings[i]![(j + 1) % many]!];
    const own = (n: number) => (i === 1 ? ground.clone().multiplyScalar(0.9) : light.clone().lerp(dark, Math.min(1, (i - 2) / 3 + 0.3 * chance(i * 5 + j * 7 + n))));
    if (i % 2) { face(a, b, c, own(0)); face(b, e, c, own(1)); } else { face(a, e, c, own(0)); face(a, b, e, own(1)); }
  }
  const tip = mid.clone().setY(y0! - size * 0.66);
  for (let j = 0; j < many; j++) face(rings[rings.length - 1]![j]!, rings[rings.length - 1]![(j + 1) % many]!, tip, dark);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(paint, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((p.length / 3) * 2), 2));
  g.computeVertexNormals();
  return g;
}

/** What is behind it all: two colours over the whole frame, wherever the camera looks. */
export function backdrop(top: THREE.Color, bottom: THREE.Color) {
  const material = new THREE.ShaderMaterial({
    depthWrite: false, depthTest: false, uniforms: { top: { value: top }, bottom: { value: bottom } },
    vertexShader: 'varying float vK; void main() { vK = position.y * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.9999, 1.0); }',
    fragmentShader: 'uniform vec3 top, bottom; varying float vK; void main() { gl_FragColor = vec4(mix(bottom, top, smoothstep(0.0, 1.0, vK)), 1.0); }',
  });
  const square = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  square.frustumCulled = false;
  square.renderOrder = -10;
  return square;
}
