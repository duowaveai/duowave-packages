import React, { useLayoutEffect, useRef } from 'react';
import { cancelRender, continueRender, delayRender, useVideoConfig } from 'remotion';
import * as THREE from 'three';
import '../lib/fonts';
import { QUICK } from '../lib/quick';
import { writing } from '../lib/writing';
import { fromAbove } from './above';
import { Film, studio, type Eye, type Vec } from './film';
import { LOOK } from './looks';
import { people } from './people';
import { Place, inhabited, type EyeData, type Moments, type PlaceData } from './place';
import type { Say } from './sign';

// A view of a place with depth: a picture taken by the page's one renderer and laid on this view's own canvas.

export type Stand = {
  /** The spot of the scene the shot is taken from, and which of its eyes: a shot that comes back takes the next. */
  spot: string; turn?: number;
  /** Nearer (below 1) or farther along the spot's line of sight. */
  k: number;
  /** The look moved aside, parts of the frame. */
  x?: number; y?: number;
  /** A card of the fork shows a part of the spot's height, and what is looked at stands beside the middle. */
  part?: number;
  aside?: number;
};

const places = new Map<string, Place>();
const films = new Map<string, Film>();
/** What lies on the renderer's own canvas now, if it is a picture drawn ahead. */
let ahead = '';

/** The spot as the scene's numbers have turned it: its own turns, and the ones every spot of the place shares. */
function turned(spot: EyeData, state: Record<string, number>, shared: EyeData['when']): EyeData {
  let eye = spot;
  for (const [name, there] of Object.entries({ ...shared, ...spot.when })) {
    const k = THREE.MathUtils.smoothstep(state[name] ?? 0, 0, 1);
    if (!k) continue;
    const [one, way] = [(a: number, b: number | undefined) => a + ((b ?? a) - a) * k, (a: Vec, b: Vec | undefined): Vec => (b ? [one(a[0], b[0]), one(a[1], b[1]), one(a[2], b[2])] : a)];
    const far = eye.focus ?? Math.hypot(...eye.at.map((v, i) => v - eye.to[i]!));
    // A lens comes nearer by the same share every moment.
    const from = eye.fov ?? 46;
    eye = { ...eye, at: way(eye.at, there.at), to: way(eye.to, there.to), ...(eye.card ? { card: way(eye.card, there.card) } : {}), fov: from * ((there.fov ?? from) / from) ** k, ...(eye.focus || there.focus ? { focus: one(far, there.focus) } : {}) };
  }
  return eye;
}

/** How near and how far a camera may go along its line of sight, parts of the way: from this place's own walls and things. */
const reach = new Map<string, [number, number]>();
function reachOf(place: Place, name: string, { at, to }: EyeData): [number, number] {
  const key = `${place.data.id}|${name}`;
  let one = reach.get(key);
  if (!one) {
    const back = new THREE.Vector3(...at).sub(new THREE.Vector3(...to));
    const far = back.length();
    one = [1 - place.free(at, back.clone().negate(), far * 0.45) / far, 1 + place.free(at, back, far * 0.6) / far];
    reach.set(key, one);
  }
  return one;
}

/** The camera of a shot: on the spot's own line of sight, with the slight unrest of a hand. What it has no room for, its lens does. */
export function eyeOf(place: Place, { spot, turn = 0, k, x = 0, y = 0, part = 1, aside }: Stand, t: number, state: Record<string, number>): Eye {
  const first = place.data.eyes[spot];
  if (!first) throw new Error(`the place ${place.data.id} has no eye "${spot}": there are ${Object.keys(place.data.eyes).join(', ')}`);
  const every = [first, ...(first.also ?? [])];
  const own = every[turn % every.length]!;
  // A card shows a small part of the view: what it is about, and that is in focus.
  const now = turned(own, state, place.data.when);
  const data: EyeData = { ...now, ...(part < 1 && now.card ? { to: now.card, focus: undefined } : {}) };
  if (place.look.above && place.data.open) return fromAbove(place.look.above, place.data.open, spot, own, data, { spot, turn: turn % every.length, k, x, y, part, aside }, t);
  const [near, back] = reachOf(place, `${spot} ${turn % every.length}`, own);
  const go = Math.min(back, Math.max(near, k));
  const [at, to] = [new THREE.Vector3(...data.at), new THREE.Vector3(...data.to)];
  const way = at.clone().sub(to);
  const far = way.length();
  const half = Math.tan(((data.fov ?? 46) * Math.PI) / 360) * part * (k / go);
  const right = new THREE.Vector3(0, 1, 0).cross(way).normalize();
  const tall = 2 * far * half;
  to.addScaledVector(right, x * tall * 0.5625).add(new THREE.Vector3(0, -y * tall, 0));
  at.copy(to).addScaledVector(way, go);
  const { rumble } = place.data;
  let roll = 0;
  if (rumble) {
    // On rails: two knocks at every joint, the wheels' own tremble, and the whole carriage rocks.
    const { by, m, v, gap } = rumble;
    const on = Math.min(1, Math.max(0, state[by] ?? 0));
    const since = ((place.way(by, t) * v) % gap) / v;
    const knock = (s: number) => (s > 0 ? Math.exp(-s * 12) * Math.sin(s * 44) : 0);
    const y = on * m * (knock(since) + 0.8 * knock(since - 0.15) + 0.1 * Math.sin(t * 67) + 0.08 * Math.sin(t * 49 + 1));
    at.y += y;
    to.y += y * 0.4;
    roll = on * 0.0045 * Math.sin(t * 1.9);
  }
  const hand = place.look.hand ?? 1;
  const rest = 0.006 * hand * Math.min(1, far / 2);
  at.add(new THREE.Vector3(rest * Math.sin(t * 1.27 + 1), rest * Math.sin(t * 1.71), rest * 0.6 * Math.sin(t * 0.93 + 2)));
  to.add(new THREE.Vector3(rest * 0.7 * Math.sin(t * 0.83), rest * 0.7 * Math.sin(t * 1.13 + 2), 0));
  return {
    at, to, fov: (Math.atan(half) * 360) / Math.PI,
    roll: ((data.roll ?? 0) * Math.PI) / 180 + roll + 0.0018 * (1 + (hand - 1) * 1.6) * Math.sin(t * 0.7),
    focus: data.focus ? Math.max(0.2, data.focus + far * (go - 1)) : far * go,
    lens: (data.lens ?? 0.012) * part,
    ...(aside ? { aside: [aside, 0] as [number, number] } : {}),
  };
}

type Props = {
  place: PlaceData; look: string;
  state: (t: number) => Record<string, number>;
  stand: (t: number) => Stand;
  /** Which shot it is: pictures of one shot follow each other. */
  id: string;
  /** The moment a frame shows. The same moment again costs nothing: a picture that stands is drawn once. */
  moment: (frame: number) => number;
  /** The shot begins and is over at these moments: the next picture is another's. */
  since?: number;
  until?: number;
  frame: number;
  w?: number; h?: number;
  /** Drawings in a picture: more is cleaner and slower. */
  n?: number;
  say: Say;
};

export const DepthView: React.FC<Props> = ({ place: data, look, state, stand, id, moment: told, since, until = Infinity, frame, w = 1080, h = 1920, n: asked = 16, say }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const { fps } = useVideoConfig();
  // A world moved by hand has fewer pictures a second, and what they save goes into more drawings of each.
  const { shutter = 0, drawings = 1, tape } = LOOK[look] ?? {};
  const beat = Math.min(fps, LOOK[look]?.beat ?? fps);
  const moment = (at: number) => (beat < fps ? Math.floor(told(at) * beat + 1e-6) / beat : told(at));
  const n = Math.max(1, Math.round(((asked * fps) / beat) * drawings));
  const t = moment(frame);
  useLayoutEffect(() => {
    const gl = studio();
    const key = `${data.id}|${look}|${n}|${say.lang}|${JSON.stringify(say.texts ?? null)}`;
    const nameOf = (at: number) => `${key}|${w}x${h}|${id}|${at.toFixed(4)}`;
    const shoot = (at: number) => {
      let place = places.get(key);
      if (place) places.delete(key);
      // A page keeps three places, the last used ones: the one on the screen and those of the two cards.
      else {
        for (const [old, one] of places) {
          if (places.size < 3) break;
          one.dispose();
          places.delete(old);
        }
        place = new Place(gl, data, look, n, say);
      }
      places.set(key, place);
      const here = place;
      const moments: Moments = { state, eye: (at) => eyeOf(here, stand(at), at, state(at)) };
      place.moments = moments;
      const size = `${w}x${h}${tape ? ' tape' : ''}`;
      if (!films.has(size)) films.set(size, new Film(gl, w, h, tape));
      films.get(size)!.shoot(place, place.stock, { t: at, frame: Math.round(at * fps), n, ...(beat < fps ? { shutter } : {}), ...(tape && since !== undefined ? { jump: Math.max(0, 1 - (at - since) / 0.22) ** 2 } : {}) });
    };
    const draw = () => {
      if (ahead !== nameOf(t)) shoot(t);
      ahead = '';
      ref.current!.getContext('2d')!.drawImage(gl.domElement, 0, 0, w, h);
      // While the film takes this picture from the page, the next one is drawn already.
      let next = moment(frame + 1);
      for (let more = 2; next <= t && more <= Math.ceil(fps / beat); more++) next = moment(frame + more);
      if (!QUICK || next <= t || next >= until) return;
      setTimeout(() => {
        shoot(next);
        ahead = nameOf(next);
      });
    };
    const fonts = Object.values(writing(say.lang).fonts).map((family) => `800 40px ${family}`);
    const coming = inhabited(data.bodies) ? people() : null;
    if (!coming && fonts.every((font) => document.fonts.check(font, 'Дa1'))) {
      draw();
      return;
    }
    const handle = delayRender(`the place ${data.id}`, { timeoutInMilliseconds: 60000 });
    Promise.all([coming, ...fonts.map((font) => document.fonts.load(font, 'Дa1'))])
      .then(() => { draw(); continueRender(handle); })
      .catch((error) => cancelRender(error));
  }, [data, look, id, n, t, w, h]);
  return <canvas ref={ref} width={w} height={h} style={{ position: 'absolute', left: 0, top: 0, width: w, height: h }} />;
};
