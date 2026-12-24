import React, { useMemo } from 'react';
import { DepthView, type Stand } from '../depth/DepthView';
import { shake } from '../lib/kit';
import type { Spot } from '../sets/types';
import { writing } from '../lib/writing';
import { infoOf, type DataTimes } from './times';
import type { ChoiceVariant, DataEpisode } from './types';

// An episode in a look with depth. The script is the same as for a flat one: a scene, its numbers, a spot and how close
// it is seen. The scene's place (skill/places) has an eye for every spot, so closeness becomes the way of a camera.

type Span = DataTimes['shots'][number];

/** The spot of a shot: the one it names, or the nearest one to where it looks. */
export function spotOf(ep: DataEpisode, set: string, { spot, fx = 540, fy = 960, s = 1 }: { spot?: string; fx?: number; fy?: number; s?: number }): [string, Spot] {
  const spots = Object.entries(infoOf(ep, set)?.spots ?? {}).filter(([name]) => ep.places?.[set]?.eyes[name]);
  const named = spots.find(([name]) => name === spot);
  const far = (one: Spot) => Math.hypot(one.fx - fx, one.fy - fy) / 540 + Math.abs(Math.log(one.s / s)) * 2;
  const near = named ?? spots.sort((a, b) => far(a[1]) - far(b[1]))[0];
  if (!near) throw new Error(`the place "${set}" has no eye for its scene's spots`);
  return near;
}

const seen = (ep: DataEpisode, span: Span) => spotOf(ep, span.shot.set, { spot: span.shot.spot, fx: span.fx, fy: span.fy, s: (span.s[0] + span.s[1]) / 2 });
/** Which of the spot's eyes a shot takes: one that comes back to a spot takes the next, among those that see what is going on by its end. */
const turnOf = (ep: DataEpisode, shots: Span[], index: number, state: Record<string, number>) => {
  const { set } = shots[index]!.shot;
  const [spot] = seen(ep, shots[index]!);
  const first = ep.places![set]!.eyes[spot]!;
  // Of the numbers the first eye turns for, the last one that is on is what the shot is about.
  const on = Object.keys(first.when ?? {}).findLast((name) => (state[name] ?? 0) > 0.3);
  const fit = [first, ...(first.also ?? [])].flatMap((eye, i) => (i === 0 || !on || eye.when?.[on] ? [i] : []));
  return fit[shots.slice(0, index).filter((one) => one.shot.set === set && seen(ep, one)[0] === spot).length % fit.length]!;
};

/** The camera of a shot. `closeness(t)` is the flat camera's own: how much larger the scene is seen, moment by moment. */
export function standOf(ep: DataEpisode, span: Span, turn: number, closeness: (t: number) => number, shakes: number[]): (t: number) => Stand {
  const middle = (span.s[0] + span.s[1]) / 2;
  const [spot, own] = seen(ep, span);
  const base = Math.min(1.35, Math.max(0.62, own.s / middle)) * middle;
  return (t) => {
    const j = shake(t, shakes, 16, 0.35);
    return { spot, turn, k: base / closeness(t), x: -j.x / 1080, y: -j.y / 1920 };
  };
}

export const DeepShot: React.FC<{ ep: DataEpisode; shots: Span[]; index: number; state: (t: number) => Record<string, number>; closeness: (t: number) => number; shakes: number[]; moment: (frame: number) => number; frame: number; drawings?: number }> = ({ ep, shots, index, state, closeness, shakes, moment, frame, drawings }) => {
  const span = shots[index]!;
  const { set } = span.shot;
  const turn = useMemo(() => turnOf(ep, shots, index, state(span.end - 0.01)), [ep, shots, index]);
  // The shutter is open for a moment: it closes before the cut, or the next shot would shine through.
  const inside = (t: number) => Math.min(Math.max(t, span.start), span.end - 0.001);
  return (
    <DepthView
      place={ep.places![set]!} look={ep.look} id={`shot ${index}`} state={(t) => state(inside(t))} stand={standOf(ep, span, turn, (t) => closeness(inside(t)), shakes)}
      moment={moment} since={span.start} until={span.end} frame={frame} n={drawings} say={{ lang: ep.lang, texts: ep.texts?.[set], own: ep.scenes?.[set]?.texts }}
    />
  );
};

/** The picture of a card: a third of the spot's height, what is looked at beside the words. It stands still. */
export const DeepCard: React.FC<{ ep: DataEpisode; v: ChoiceVariant; name: string; w: number; h: number }> = ({ ep, v, name, w, h }) => {
  const [spot, own] = spotOf(ep, v.set, v);
  const scene = ep.scenes?.[v.set];
  const state = { ...Object.fromEntries(Object.entries(scene?.states ?? {}).map(([key, one]) => [key, one.default])), ...v.state };
  const large = Math.max(0.95, v.s ?? own.s * 0.8);
  const aside = (690 / 984) * 2 - 1;
  const stand: Stand = { spot, k: 1, part: (h / large) / (1920 / own.s), aside: writing(ep.lang).dir === 'rtl' ? -aside : aside };
  return <DepthView place={ep.places![v.set]!} look={ep.look} id={name} state={() => state} stand={() => stand} moment={() => 1.7} frame={0} w={w} h={h} say={{ lang: ep.lang, texts: ep.texts?.[v.set], own: scene?.texts }} />;
};
