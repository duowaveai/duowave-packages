import React from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { DepthView, type Stand } from './DepthView';
import type { PlaceData } from './place';
import type { Say } from './sign';

// One view of one place (the composition `place`): to look at it while it is built, and to measure how fast this computer draws.

export type PlacePreviewProps = { place: PlaceData | null; look: string; spot?: string; /** Which of the spot's eyes. */ turn?: number; state?: Record<string, number>; /** Numbers at the last frame: they change evenly. */ then?: Record<string, number>; k?: [number, number]; at?: number; n?: number; say?: Say; seconds?: number };

export const PlacePreview: React.FC<PlacePreviewProps> = ({ place, look, spot, turn = 0, state = {}, then = {}, k = [1, 1], at = 1, n = 16, say = { lang: 'ru' }, seconds = 1 }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  if (!place) return null;
  const share = (t: number) => Math.min(1, Math.max(0, (t - at) / seconds));
  const values = (t: number) => ({ ...state, ...Object.fromEntries(Object.entries(then).map(([name, v]) => [name, (state[name] ?? 0) + (v - (state[name] ?? 0)) * share(t)])) });
  const stand = (t: number): Stand => ({ spot: spot ?? Object.keys(place.eyes)[0]!, turn, k: k[0] + (k[1] - k[0]) * share(t) });
  return <DepthView place={place} look={look} id="place" state={values} stand={stand} moment={(f) => at + f / fps} frame={frame} w={width} h={height} n={n} say={say} />;
};
