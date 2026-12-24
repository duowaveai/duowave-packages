import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { useTime } from '../lib/kit';
import { SCENES, SceneView, viewOf } from '../scenes';

// The look «cartoon of the thirties»: a silver film. The set is painted with a brush in greys, people and things are cels
// with a black outline, arms and legs are hoses, hands are white gloves, eyes are black with a slice cut out. All of
// them dance to the beat of the music, twelve pictures a second; the film is old: it trembles, has dust and scratches.
// How it is painted: scenes/paint.ts and scenes/SceneView.tsx.

export const TOON_PALETTE = { black: '#0f0d0c', dark: '#3a3532', grey: '#8b8379', pale: '#c9bfb0', silver: '#f8f2e4' };

/** The sample (`look-toon`): a kitchen where the kettle and the toaster have had enough. */
export const ToonHook: React.FC = () => {
  const t = useTime();
  const frame = useCurrentFrame();
  const scene = SCENES['home/kitchen']!;
  const state = { ...Object.fromEntries(Object.entries(scene.states).map(([name, one]) => [name, one.default])), open: 1, cat: 1 };
  return (
    <AbsoluteFill style={{ background: TOON_PALETTE.black }}>
      <SceneView scene={scene} look="toon" state={state} t={t} frame={frame} view={viewOf({ fx: 540, fy: 960, s: interpolate(t, [0, 6], [1, 1.12]) })} close={1.2} />
    </AbsoluteFill>
  );
};
