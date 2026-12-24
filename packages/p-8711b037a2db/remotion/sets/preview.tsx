import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Tongue } from '../lib/say';
import { Shot } from '../lib/stage';
import type { FlatId } from '../looks/info';
import { SceneView, viewOf, type SceneData, type Texts } from '../scenes/SceneView';
import { CATALOG, SetView } from './index';
import type { SetState } from './types';

// Кадр одной декорации (композиция `set`): состояние и ракурс — как у плана серии данными. Для проверки декорации,
// превью в каталоге, «посмотри сам» у режиссёра. inputProps { id, state?, spot?, fx?, fy?, s?, cy?, t? }; сцена данными
// (skill/scenes) приходит целиком в `scene`, с ней — облик `look`.

export type SetPreviewProps = { id: string; state?: SetState; spot?: string; fx?: number; fy?: number; s?: number; cy?: number; t?: number; scene?: SceneData; look?: FlatId; texts?: Texts; lang?: string };

export const SetPreview: React.FC<SetPreviewProps> = ({ id, state, spot, fx, fy, s, cy, t = 1, scene, look = 'papercut', texts, lang }) => {
  const at = spot ? (scene ?? CATALOG[id])?.spots[spot] : undefined;
  const cam = { fx: fx ?? at?.fx ?? 540, fy: fy ?? at?.fy ?? 960, s: Math.max(1, s ?? at?.s ?? 1), cy: cy ?? (fy === undefined ? at?.cy : undefined) ?? 960 };
  if (scene) {
    const full = { ...Object.fromEntries(Object.entries(scene.states).map(([k, v]) => [k, v.default])), ...state };
    return <SceneView scene={scene} look={look} state={full} t={t} view={viewOf(cam)} close={cam.s} texts={texts} lang={lang} />;
  }
  return (
    <Tongue.Provider value={lang ?? 'ru'}>
      <AbsoluteFill style={{ background: '#000' }}>
        <Shot {...cam}>
          <SetView id={id} state={state} t={t} />
        </Shot>
      </AbsoluteFill>
    </Tongue.Provider>
  );
};
