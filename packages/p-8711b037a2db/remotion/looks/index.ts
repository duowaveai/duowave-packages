// Облики. Облик — это как нарисовано, а не что: одна и та же сцена и один сценарий снимаются в любом из них.
// Для каждого здесь — рамка серии: плашка, субтитры, карточки. У плоских есть ещё сцена-хук (scene.ts) в своём
// материале: `Scene` — мир с состоянием, `Hook` — образец (композиция look-<id>), и краски.

import type React from 'react';
import { fonts, type SubStyle } from '../lib/kit';
import { writing } from '../lib/writing';
import { ASCII_PALETTE, AsciiHook, AsciiScene } from './ascii';
import { GLASS_PALETTE, GlassHook, GlassScene } from './glass';
import { INK_PALETTE, InkHook, InkScene } from './ink';
import { PAPERCUT_PALETTE, PapercutHook, PapercutScene } from './papercut';
import { PIXEL_PALETTE, PixelHook, PixelScene } from './pixel';
import { RISO_PALETTE, RisoHook, RisoScene } from './riso';
import { TOON_PALETTE, ToonHook } from './toon';
import type { HookState } from './scene';

import { DEEP, FLAT, LOOK_IDS, isDeep, type DepthId, type FlatId, type LookId } from './info';

export { DEEP, FLAT, LOOK_IDS, isDeep, type DepthId, type FlatId, type LookId };

export type LookDef = {
  /** Рамка серии: фон, текст, акцент, цвета карточек ① и ② (не зелёный), затемнение под карточками, тревога. */
  ui: { bg: string; ink: string; accent: string; a: string; b: string; shade: string; cardBg: string; cardInk: string; alarm: string };
  /** Плашка ресурса вверху слева. */
  hud: { bg: string; ink: string; accent: string; font: string; border?: string; dot: boolean };
  /** Субтитры. */
  sub: SubStyle;
  /** Зерно плёнки поверх кадра (0 — без). */
  grain: number;
  /** Шрифт заголовков рамки (вопрос развилки, «КОНЕЦ»). */
  display: string;
  /** The marks of a camera's own finder lie over the picture: corners, a battery, the counter of its tape. */
  finder?: boolean;
};
export type FlatDef = LookDef & {
  /** Образец: сцена-хук с плашкой и репликой (композиция look-<id>, 6 с). */
  Hook: React.FC;
  /** Сцена-хук как мир с состоянием (декорация `look/<id>-window`); облик только для сцен данными её не имеет. */
  Scene?: React.FC<HookState>;
  /** Краски облика — их берут декорации, нарисованные в этом облике. */
  palette: Record<string, string>;
};

export const FLAT_LOOKS: Record<FlatId, FlatDef> = {
  ink: {
    Hook: InkHook,
    Scene: InkScene,
    palette: INK_PALETTE,
    ui: { bg: INK_PALETTE.paper, ink: INK_PALETTE.ink, accent: INK_PALETTE.red, a: '#d2463a', b: '#d8cdb6', shade: 'rgba(27,26,24,.88)', cardBg: INK_PALETTE.paper, cardInk: INK_PALETTE.paper, alarm: '#d2463a' },
    hud: { bg: 'rgba(242,236,222,.86)', ink: INK_PALETTE.ink, accent: INK_PALETTE.red, font: fonts.display, dot: false },
    // A stroke of a dry brush under the words, and one accent: red.
    sub: {
      size: 72, color: INK_PALETTE.paper, shadow: 'none', loud: '#ff7a63',
      box: { background: 'rgba(30,28,26,.95)', padding: '20px 52px 26px', clipPath: 'polygon(1.4% 16%, 3.6% 5%, 27% 0, 58% 5%, 88% 1%, 97.4% 7%, 100% 26%, 98.2% 48%, 99.4% 74%, 95.6% 96%, 71% 94%, 43% 100%, 12% 95%, 2.6% 98%, 0 76%, 1.8% 52%)' },
    },
    grain: 0.03,
    display: fonts.display,
  },
  riso: {
    Hook: RisoHook,
    Scene: RisoScene,
    palette: RISO_PALETTE,
    ui: { bg: RISO_PALETTE.paper, ink: RISO_PALETTE.paper, accent: RISO_PALETTE.red, a: RISO_PALETTE.red, b: '#a9bde8', shade: 'rgba(37,48,82,.9)', cardBg: RISO_PALETTE.paper, cardInk: RISO_PALETTE.paper, alarm: RISO_PALETTE.red },
    hud: { bg: '#2a3a62', ink: RISO_PALETTE.paper, accent: '#ff9a93', font: fonts.display, dot: false },
    // A strip of dark ink under the words: on a bright print white letters alone are lost.
    sub: { size: 70, color: RISO_PALETTE.paper, shadow: 'none', box: { background: '#22305a', padding: '14px 32px 20px', boxShadow: '-9px 9px 0 rgba(233,84,78,.92)' } },
    grain: 0.03,
    display: fonts.display,
  },
  pixel: {
    Hook: PixelHook,
    Scene: PixelScene,
    palette: PIXEL_PALETTE,
    ui: { bg: PIXEL_PALETTE.black, ink: PIXEL_PALETTE.white, accent: PIXEL_PALETTE.gold, a: PIXEL_PALETTE.amber, b: PIXEL_PALETTE.haze, shade: 'rgba(11,10,20,.9)', cardBg: PIXEL_PALETTE.night, cardInk: PIXEL_PALETTE.white, alarm: '#e83b3b' },
    hud: { bg: PIXEL_PALETTE.black, ink: PIXEL_PALETTE.white, accent: PIXEL_PALETTE.amber, font: fonts.pixel, border: `6px solid ${PIXEL_PALETTE.white}`, dot: false },
    sub: {
      font: fonts.pixel, weight: 400, size: 44, color: PIXEL_PALETTE.white, shadow: 'none',
      box: { background: PIXEL_PALETTE.black, border: `6px solid ${PIXEL_PALETTE.white}`, padding: '30px 34px 26px', lineHeight: 1.4, letterSpacing: 0 },
    },
    grain: 0,
    display: fonts.pixel,
  },
  papercut: {
    Hook: PapercutHook,
    Scene: PapercutScene,
    palette: PAPERCUT_PALETTE,
    ui: { bg: PAPERCUT_PALETTE.sky, ink: PAPERCUT_PALETTE.cream, accent: PAPERCUT_PALETTE.gold, a: PAPERCUT_PALETTE.red, b: PAPERCUT_PALETTE.gold, shade: 'rgba(20,27,54,.9)', cardBg: PAPERCUT_PALETTE.sky, cardInk: PAPERCUT_PALETTE.cream, alarm: PAPERCUT_PALETTE.red },
    hud: { bg: PAPERCUT_PALETTE.near, ink: PAPERCUT_PALETTE.cream, accent: PAPERCUT_PALETTE.gold, font: fonts.display, dot: false },
    sub: {
      font: fonts.serif, weight: 700, size: 72, color: PAPERCUT_PALETTE.cream, shadow: 'none',
      box: { background: PAPERCUT_PALETTE.redD, padding: '26px 76px 30px', clipPath: 'polygon(0 0, 100% 0, 96% 50%, 100% 100%, 0 100%, 4% 50%)', filter: 'drop-shadow(7px 10px 7px rgba(3,4,12,.6))' },
    },
    grain: 0.02,
    display: fonts.serif,
  },
  glass: {
    Hook: GlassHook,
    Scene: GlassScene,
    palette: GLASS_PALETTE,
    ui: { bg: GLASS_PALETTE.stone, ink: GLASS_PALETTE.cream, accent: GLASS_PALETTE.amber, a: GLASS_PALETTE.amber, b: GLASS_PALETTE.cobalt, shade: 'rgba(8,7,10,.86)', cardBg: GLASS_PALETTE.stone, cardInk: GLASS_PALETTE.cream, alarm: '#ff3d4f' },
    hud: { bg: 'rgba(8,7,10,.62)', ink: GLASS_PALETTE.cream, accent: GLASS_PALETTE.amber, font: fonts.display, dot: true },
    sub: {},
    grain: 0.05,
    display: fonts.display,
  },
  ascii: {
    Hook: AsciiHook,
    Scene: AsciiScene,
    palette: ASCII_PALETTE,
    ui: { bg: ASCII_PALETTE.bg, ink: ASCII_PALETTE.amber, accent: ASCII_PALETTE.ice, a: ASCII_PALETTE.amber, b: ASCII_PALETTE.ice, shade: 'rgba(13,8,3,.92)', cardBg: ASCII_PALETTE.bg, cardInk: ASCII_PALETTE.amber, alarm: '#ff5a3c' },
    hud: { bg: ASCII_PALETTE.amber, ink: ASCII_PALETTE.bg, accent: ASCII_PALETTE.bg, font: fonts.mono, dot: false },
    sub: {
      font: fonts.mono, weight: 700, size: 60, color: ASCII_PALETTE.amber, shadow: '0 0 14px rgba(255,150,0,.8)',
      box: { background: ASCII_PALETTE.bg, borderTop: '3px dashed rgba(255,176,0,.45)', padding: '22px 26px' },
    },
    grain: 0,
    display: fonts.mono,
  },
  toon: {
    Hook: ToonHook,
    palette: TOON_PALETTE,
    ui: { bg: TOON_PALETTE.black, ink: TOON_PALETTE.silver, accent: TOON_PALETTE.silver, a: TOON_PALETTE.silver, b: TOON_PALETTE.pale, shade: 'rgba(15,13,12,.9)', cardBg: TOON_PALETTE.black, cardInk: TOON_PALETTE.silver, alarm: TOON_PALETTE.silver },
    // The words stand on cards, as in a silent film: white on black in a double frame.
    hud: { bg: TOON_PALETTE.black, ink: TOON_PALETTE.silver, accent: TOON_PALETTE.silver, font: fonts.serif, border: `8px double ${TOON_PALETTE.pale}`, dot: false },
    sub: {
      font: fonts.serif, weight: 700, size: 70, color: TOON_PALETTE.silver, shadow: 'none', loud: '#ffffff',
      box: { background: TOON_PALETTE.black, border: `10px double ${TOON_PALETTE.pale}`, borderRadius: 14, padding: '20px 40px 26px', boxShadow: '0 8px 30px rgba(0,0,0,.45)' },
    },
    grain: 0.05,
    display: fonts.serif,
  },
};

/** The looks with depth: the picture is a film's own, so the frame round it is quiet. */
const DEEP_LOOKS: Record<DepthId, LookDef> = {
  night: {
    ui: { bg: '#07080c', ink: '#f5ecdc', accent: '#ffbe73', a: '#ff9a4a', b: '#8db2ff', shade: 'rgba(7,8,12,.84)', cardBg: '#0c0f16', cardInk: '#f7efe0', alarm: '#ff5140' },
    hud: { bg: 'rgba(8,10,16,.58)', ink: '#f5ecdc', accent: '#ffc988', font: fonts.display, dot: true },
    sub: {},
    // The film has a grain of its own (remotion/depth/film.ts).
    grain: 0,
    display: fonts.display,
  },
  puppet: {
    ui: { bg: '#241814', ink: '#fbf0dc', accent: '#ffcf73', a: '#ff9166', b: '#8ec4e6', shade: 'rgba(36,24,20,.84)', cardBg: '#33231d', cardInk: '#fbf0dc', alarm: '#ff6a4d' },
    hud: { bg: 'rgba(40,27,22,.74)', ink: '#fbf0dc', accent: '#ffcf73', font: fonts.display, dot: true },
    // The words are a patch of felt with a seam along its edge.
    sub: { size: 68, color: '#3b2620', shadow: 'none', loud: '#c2402a', said: '#1f6f86', box: { background: '#f6e8cc', borderRadius: 26, padding: '22px 44px 28px', outline: '5px dashed rgba(186,104,66,.6)', outlineOffset: -15, boxShadow: '0 10px 0 rgba(94,58,42,.75), 0 22px 34px rgba(20,10,6,.45)' } },
    grain: 0,
    display: fonts.display,
  },
  island: {
    ui: { bg: '#23264f', ink: '#fff6ea', accent: '#ffd27a', a: '#ff9f8a', b: '#8fd0e8', shade: 'rgba(35,38,79,.84)', cardBg: '#2d3163', cardInk: '#fff6ea', alarm: '#ff6f61' },
    hud: { bg: 'rgba(35,38,79,.6)', ink: '#fff6ea', accent: '#ffd27a', font: fonts.display, dot: true },
    sub: {},
    grain: 0,
    display: fonts.display,
  },
  tape: {
    ui: { bg: '#07090a', ink: '#eef2ea', accent: '#f2e66b', a: '#ff6a52', b: '#7fd4c4', shade: 'rgba(6,9,10,.84)', cardBg: '#0c1112', cardInk: '#eef2ea', alarm: '#ff3b30' },
    hud: { bg: 'transparent', ink: '#f4f7f0', accent: '#f2e66b', font: fonts.mono, dot: true },
    sub: { loud: '#f2e66b' },
    grain: 0,
    display: fonts.display,
    finder: true,
  },
  station: {
    ui: { bg: '#0a1217', ink: '#eaf3f6', accent: '#86d6e8', a: '#ff9f5e', b: '#86d6e8', shade: 'rgba(9,17,22,.84)', cardBg: '#101b22', cardInk: '#eaf3f6', alarm: '#ff5a45' },
    hud: { bg: 'rgba(9,17,22,.66)', ink: '#eaf3f6', accent: '#ffb27a', font: fonts.mono, dot: true },
    sub: { size: 70, shadow: 'none', loud: '#ffb27a', box: { background: 'rgba(9,17,22,.8)', borderLeft: '9px solid #86d6e8', padding: '16px 36px 22px 32px' } },
    grain: 0,
    display: fonts.display,
  },
};

export const LOOKS: Record<LookId, LookDef> = { ...FLAT_LOOKS, ...DEEP_LOOKS };

/** A look as it is in a language: a writing its fonts have no letters for takes its own (lib/writing.ts). */
export function lookIn(look: LookDef, lang?: string): LookDef {
  const letters = writing(lang);
  return letters.own ? look : { ...look, display: letters.fonts.display, hud: { ...look.hud, font: letters.fonts.display } };
}
