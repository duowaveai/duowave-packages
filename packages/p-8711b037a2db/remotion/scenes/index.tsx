// The scenes made of data (skill/scenes) for an episode made by code:
//
//   <Scene id="house/stairs" look="ink" t={t} spot="door" s={z(cut.door, cut.steps, 1.4, 1.7)} state={{ ajar: 1 }} />
//
// An episode made of data does not need this file: it carries its scenes inside.

import React from 'react';
import { useCurrentFrame } from 'remotion';
import type { FlatId } from '../looks/info';
import { SceneView, viewOf, type SceneData, type Texts } from './SceneView';

export { SceneView, viewOf, type SceneData, type Texts };

// The folder in force (engine/skill.mjs): the app's own copy, or a newer one that came by itself.
const files = require.context('@feed-skill/scenes', false, /\.json$/);
/** Every scene of the skill by its id. */
export const SCENES: Record<string, SceneData> = Object.fromEntries(files.keys().flatMap((name) => (files(name) as { scenes: SceneData[] }).scenes.map((scene) => [scene.id, scene])));

type SceneProps = {
  id: string; look: FlatId; t: number;
  /** What is changed in the scene; the rest is as the scene has it at first. */
  state?: Record<string, number>;
  /** Where the camera looks: a place of the scene by name, and what differs from it. */
  spot?: string; fx?: number; fy?: number; s?: number; cy?: number;
  /** The closest the camera comes to this scene in the episode: it is drawn that fine. */
  close?: number;
  texts?: Texts; lang?: string;
};

export const Scene: React.FC<SceneProps> = ({ id, look, t, state, spot, fx, fy, s, cy, close = 2, texts, lang }) => {
  const frame = useCurrentFrame();
  const scene = SCENES[id];
  if (!scene) throw new Error(`no scene "${id}": there are ${Object.keys(SCENES).join(', ')}`);
  const at = spot ? scene.spots[spot] : Object.values(scene.spots)[0];
  if (!at) throw new Error(`scene ${id} has no spot "${spot}": there are ${Object.keys(scene.spots).join(', ')}`);
  const whole = { ...Object.fromEntries(Object.entries(scene.states).map(([name, one]) => [name, one.default])), ...state };
  return <SceneView scene={scene} look={look} state={whole} t={t} frame={frame} close={close} texts={texts} lang={lang} view={viewOf({ fx: fx ?? at.fx, fy: fy ?? at.fy, s: s ?? at.s, cy: cy ?? (fy === undefined ? at.cy : undefined) })} />;
};
