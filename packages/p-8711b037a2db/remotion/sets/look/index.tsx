// Сцена-хук каждого плоского облика как декорация: комната, окно, фигура за окном, рация —
// серия данными в любом облике может начаться отсюда; свои миры облика добавляются рядом.

import React from 'react';
import { FLAT, FLAT_LOOKS } from '../../looks/index';
import { CATALOG } from '../catalog';
import type { SetDef } from '../types';

export const LOOK_SETS: Record<string, SetDef> = Object.fromEntries(
  FLAT.filter((look) => FLAT_LOOKS[look].Scene).map((look) => {
    const id = `look/${look}-window`;
    const Scene = FLAT_LOOKS[look].Scene!;
    const Component: SetDef['Component'] = ({ state: s, t, p }) => <Scene t={t} there={s.there} near={s.near} dial={s.dial} lit={s.lit} eyes={s.eyes} p={p} />;
    return [id, { ...CATALOG[id]!, Component }];
  }),
);
