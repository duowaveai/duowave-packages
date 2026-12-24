import React, { useMemo } from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from 'remotion';
import { Circled, Film, Music, RewindIcon, SAFE, Sfx, Subtitles, Voice, ramp, shake, useTime } from '../lib/kit';
import { Shot } from '../lib/stage';
import { loadEpisode } from '../lib/episode';
import type { BranchTimes, Timeline } from '../lib/timeline';
import { LOOKS, isDeep, lookIn, type FlatId, type LookDef } from '../looks/index';
import { SceneView, viewOf } from '../scenes/SceneView';
import { SetView } from '../sets/index';
import { closestOf, computeTimes, engineTimes, infoOf, pacingOf, problemsOf, stateAt, type DataTimes } from './times';
import type { BedItem, ChoiceVariant, DataEpisode } from './types';
import { DeepCard, DeepShot } from './Deep';
import { Tongue } from '../lib/say';
import { words } from '../lib/words';
import { stepOf } from '../lib/tempo.mjs';
import { fit, fitLine, spaced, writing } from '../lib/writing';
import { fonts } from '../lib/fonts';

// Серия данными («Обычно»): планы — камера на декорации из библиотеки, события — по репликам и словам, плашка,
// субтитры, голос, фон под голосом, «КОНЕЦ» и перемотка для «обе ветки», карточки развилки с отсчётом.
// «ТВОЙ ВЫБОР» здесь не рисуется никогда — его рисует плеер поверх ролика.

export type DataProps = {
  episode: DataEpisode | null;
  tl?: Timeline | null;
  draft?: boolean;
  /** For the engine (calculateMetadata): when the cards come, where the branches are, every shot's seconds. */
  choiceAt?: number | null;
  branchTimes?: BranchTimes | null;
  shotTimes?: [number, number][];
  /** When THE END stands on black: the check of the film does not count these seconds. */
  ends?: [number, number][];
  /** A look with depth: of how many drawings a picture is made. The engine knows how fast this computer is. */
  drawings?: number;
  /** Nothing is drawn: the voices changed, the picture did not. */
  soundOnly?: boolean;
};

const FPS = 30;
const ease = Easing.bezier(0.33, 0, 0.2, 1);
const z = (t: number, a: number, b: number, from: number, to: number) => interpolate(t, [a, b], [from, to], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
const inAny = (t: number, spans: [number, number][]) => spans.some(([a, b]) => t >= a && t < b);
const sfxPath = (id: string, name: string) => `${id}/sfx/${name.replace(/\.wav$/, '')}.wav`;

/** calculateMetadata композиции `data`: таймлайн по озвучке (или черновик), проверка, длина, времена для движка. */
export async function dataMetadata(props: DataProps) {
  const ep = props.episode;
  if (!ep) return { durationInFrames: FPS, props: { ...props, tl: null, draft: true, choiceAt: null, branchTimes: null } };
  const { tl, draft } = await loadEpisode({ id: ep.id, lang: ep.lang, pacing: pacingOf(ep) });
  const problems = problemsOf(ep, tl);
  if (problems.length) throw new Error(`episode ${ep.id} cannot be drawn:\n- ${problems.join('\n- ')}`);
  return { durationInFrames: Math.ceil(tl.total * FPS), props: { ...props, tl, draft, ...engineTimes(ep, tl) } };
}

/** Насколько крупно виден план: наезд от s[0] к s[1]; первый план — быстрый наезд в первые секунды (хук). */
function closeness(span: DataTimes['shots'][number], t: number, first: boolean) {
  const p = Math.min(1, Math.max(0, (t - span.start) / Math.max(0.001, span.end - span.start)));
  const k = first ? Easing.out(Easing.cubic)(Math.min(1, Math.max(0, (t - span.start) / Math.min(2.4, span.end - span.start)))) * 0.75 + p * 0.25 : p;
  return span.s[0] + (span.s[1] - span.s[0]) * k;
}

/** Картинка варианта на карточке: ракурс декорации так, что её точка стоит справа от текста. */
const Thumb: React.FC<{ ep: DataEpisode; v: ChoiceVariant; t: number; p: string }> = ({ ep, v, t, p }) => {
  const info = infoOf(ep, v.set);
  const scene = ep.scenes?.[v.set];
  if (isDeep(ep.look)) return <DeepCard ep={ep} v={v} name={`card ${p}`} w={984} h={514} />;
  const spot = v.spot ? info?.spots[v.spot] : info ? Object.values(info.spots)[0] : undefined;
  const fx = v.fx ?? spot?.fx ?? 540;
  const fy = v.fy ?? spot?.fy ?? 960;
  const k = Math.max(0.95, v.s ?? (spot?.s ?? 1) * 0.8);
  // карточка 984×514 внутри рамки; точка (fx, fy) — в (690, 257), где читают справа налево — в (294, 257): напротив
  // слов; край мира в карточку не попадает
  const left = Math.min(0, Math.max(984 - 1080 * k, (writing(ep.lang).dir === 'rtl' ? 294 : 690) - fx * k));
  const top = Math.min(0, Math.max(514 - 1920 * k, 257 - fy * k));
  if (scene) {
    const state = { ...Object.fromEntries(Object.entries(scene.states).map(([name, one]) => [name, one.default])), ...v.state };
    return <SceneView scene={scene} look={ep.look as FlatId} state={state} t={t} w={984} h={514} view={{ tx: left, ty: top, s: k }} close={k} texts={ep.texts?.[v.set]} lang={ep.lang} plain />;
  }
  return (
    <div style={{ position: 'absolute', left, top, width: 1080, height: 1920, transformOrigin: '0 0', transform: `scale(${k})` }}>
      <SetView id={v.set} state={v.state} t={t} p={p} />
    </div>
  );
};

/** Карточка варианта: картинка, слева — номер в кружке, название и цена. Цвет — по тому, кому веришь (не зелёный). */
const ChoiceCard: React.FC<{ ep: DataEpisode; top: number; n: number; color: string; look: LookDef; v: ChoiceVariant; show: number; t: number; p: string }> = ({ ep, top, n, color, look, v, show, t, p }) => {
  const { dir, tall } = writing(ep.lang);
  const pixel = look.display === LOOKS.pixel.display;
  // Слова — там, где начинают читать, картинка видна напротив.
  const [side, shade] = dir === 'rtl' ? [{ right: 34 }, 270] : [{ left: 34 }, 90];
  return (
    <div style={{ position: 'absolute', left: 40, top, width: 1000, height: 530, overflow: 'hidden', border: `8px solid ${color}`, opacity: show, transform: `translateY(${(1 - show) * 40}px)`, background: look.ui.cardBg }}>
      <Thumb ep={ep} v={v} t={t} p={p} />
      <div style={{ position: 'absolute', inset: 0, background: `linear-gradient(${shade}deg, rgba(8,7,10,.94) 0%, rgba(8,7,10,.82) 44%, rgba(8,7,10,.34) 66%, rgba(8,7,10,0) 82%)` }} />
      <div style={{ position: 'absolute', ...side, top: 0, bottom: 0, width: 600, display: 'flex', flexDirection: 'column', justifyContent: 'center', color: look.ui.cardInk, fontFamily: look.display, direction: dir }}>
        <Circled n={n} size={78} color={color} font={look.display} />
        <div style={{ fontWeight: 900, fontSize: fit(v.title, pixel ? 44 : 66, 610, pixel ? 1 : undefined), lineHeight: 1.08 * tall, letterSpacing: spaced(ep.lang, '0.02em'), marginTop: 14, textTransform: 'uppercase', textWrap: 'balance' }}>{v.title}</div>
        <div style={{ fontFamily: look.hud.font === LOOKS.pixel.hud.font ? look.hud.font : undefined, fontWeight: 600, fontSize: pixel ? 28 : 38, lineHeight: 1.25 * tall, marginTop: tall > 1.5 ? 4 : 16, opacity: 0.92 }}>{v.price}</div>
      </div>
    </div>
  );
};

/** Плашка вверху слева: счётчик и ресурс, последнее — цветом акцента. */
const HudPlaque: React.FC<{ hud: string[]; look: LookDef; lang?: string; show: number; t: number }> = ({ hud, look, lang, show, t }) => {
  if (!hud.length || show <= 0) return null;
  const h = look.hud;
  const blink = Math.floor(t * 2) % 2 === 0;
  const pixel = h.font === LOOKS.pixel.hud.font;
  const { dir, joined, tall } = writing(lang);
  const size = fitLine(hud.join(' · '), pixel ? 26 : 36, 800, pixel ? 1 : undefined, pixel ? 0 : 0.05);
  return (
    <div
      style={{
        position: 'absolute', ...(dir === 'rtl' ? { right: 1080 - SAFE.right } : { left: SAFE.left }), top: 244, direction: dir, display: 'flex', alignItems: 'center', gap: pixel ? 22 : 18, padding: pixel ? '16px 22px' : '10px 18px', background: h.bg, border: h.border,
        fontFamily: h.font, fontWeight: pixel ? 400 : 800, fontSize: size, lineHeight: tall > 1 ? 1.2 * tall : undefined, letterSpacing: pixel || joined ? 0 : '0.05em', color: h.ink, opacity: show, maxWidth: 860, whiteSpace: 'nowrap', ...(h.bg === 'transparent' ? { textShadow: '0 0 5px #000, 0 2px 4px rgba(0,0,0,.9)' } : {}),
      }}
    >
      {h.dot && <span style={{ width: 16, height: 16, borderRadius: 8, background: look.ui.alarm, opacity: blink ? 1 : 0.25, flexShrink: 0 }} />}
      {hud.map((s, i) => (
        <span key={i} style={{ color: i === hud.length - 1 && hud.length > 1 ? h.accent : undefined, opacity: i > 0 && i < hud.length - 1 ? 0.82 : 1 }}>
          {i ? '· ' : ''}
          {s}
        </span>
      ))}
    </div>
  );
};

/** What a home camera shows in its finder. Only signs and numbers: there is nothing in it to translate. */
const Finder: React.FC<{ t: number }> = ({ t }) => {
  const line = { position: 'absolute', width: 62, height: 62, border: '0 solid rgba(244,247,240,.72)' } as const;
  const [x, top, foot] = [46, 178, 372];
  const own = 733 + Math.floor(t);
  const count = [Math.floor(own / 3600), Math.floor(own / 60) % 60, own % 60].map((n, i) => (i ? String(n).padStart(2, '0') : n)).join(':');
  return (
    <AbsoluteFill style={{ filter: 'drop-shadow(0 0 3px rgba(0,0,0,.75))' }}>
      <div style={{ ...line, left: x, top, borderLeftWidth: 5, borderTopWidth: 5 }} />
      <div style={{ ...line, right: x, top, borderRightWidth: 5, borderTopWidth: 5 }} />
      <div style={{ ...line, left: x, bottom: foot, borderLeftWidth: 5, borderBottomWidth: 5 }} />
      <div style={{ ...line, right: x, bottom: foot, borderRightWidth: 5, borderBottomWidth: 5 }} />
      <div style={{ position: 'absolute', right: x + 44, bottom: foot + 34, display: 'flex', alignItems: 'center', gap: 22, fontFamily: fonts.mono, fontWeight: 700, fontSize: 34, color: 'rgba(244,247,240,.86)' }}>
        <svg width="58" height="28" viewBox="0 0 58 28" fill="none" stroke="currentColor" strokeWidth="4"><rect x="2" y="2" width="48" height="24" /><path d="M54 9v10" /><path d="M9 9v10M18 9v10" strokeWidth="7" /></svg>
        <span>{count}</span>
      </div>
    </AbsoluteFill>
  );
};

/** Фон под всей серией: громкость и приглушение под голосом — по звуку. */
const BED: Record<string, { volume: number; duck?: number }> = {
  low: { volume: 0.3 },
  sea: { volume: 0.4, duck: 0.55 },
  wind: { volume: 0.16, duck: 0.5 },
  static: { volume: 0.06, duck: 0.6 },
  heart: { volume: 0.5, duck: 0.6 },
  night: { volume: 0.55, duck: 0.6 },
  room: { volume: 0.5, duck: 0.6 },
  fire: { volume: 0.6, duck: 0.6 },
  rails: { volume: 0.7, duck: 0.6 },
  birds: { volume: 0.7, duck: 0.6 },
};
/** The music: how loud it is on its own and how much of that is left under the voice. */
const MUSIC = { volume: 0.5, under: 0.38 };

export const DataEpisodeView: React.FC<DataProps> = ({ episode: ep, tl, draft = true, drawings, soundOnly }) => {
  const t = useTime();
  const frame = useCurrentFrame();
  const look = lookIn(LOOKS[ep?.look ?? 'glass'] ?? LOOKS.glass, ep?.lang);
  const times = useMemo(() => (ep && tl ? computeTimes(ep, tl) : null), [ep, tl]);
  const close = useMemo(() => (times ? closestOf(times) : {}), [times]);
  const step = useMemo(() => (ep && tl && times ? stepOf(ep.music, times.cards, tl.total) : 0.5), [ep, tl, times]);
  if (!ep || !tl || !times) return <AbsoluteFill style={{ background: look.ui.bg }} />;
  const lang = ep.lang ?? 'ru';
  const { dir, tall } = writing(lang);
  const pixel = look.display === LOOKS.pixel.display;

  // текущий план и камера; перемотка идёт назад по тому, что было, вчетверо быстрее
  const rewind = times.rewinds.find(([a, b]) => t >= a && t < b);
  const ended = inAny(t, times.ends);
  const back = ([a]: [number, number], at: number) => Math.max(0, a - 0.3 - (at - a) * 4);
  const seen = rewind ? back(rewind, t) : t;
  const idx = Math.max(0, times.shots.findLastIndex((s) => seen >= s.start));
  const span = times.shots[idx]!;
  let { fx } = span;
  let s = closeness(span, seen, idx === 0);
  if (rewind) {
    // перемотка: кадр без цвета дёргается и отъезжает назад
    const p = (t - rewind[0]) / (rewind[1] - rewind[0]);
    fx += 14 * Math.sin(t * 90);
    s = Math.max(1, s * (1.25 - 0.25 * p));
  }
  const shakes = times.events.filter((e) => e.ev.fx === 'shake').map((e) => e.t);
  const j = shake(t, shakes, 16, 0.35);
  const flashes = times.events.filter((e) => e.ev.fx === 'flash').map((e) => e.t);
  const flash = flashes.reduce((m, a) => (t >= a && t < a + 0.3 ? Math.max(m, 0.75 * (1 - (t - a) / 0.3)) : m), 0);
  const stateNow = (at: number) => stateAt(ep, span.shot.set, times.keys[span.shot.set], at, ease);
  const scene = ep.scenes?.[span.shot.set];
  const deep = isDeep(ep.look);

  // карточки развилки
  const cards = times.cards;
  /** What a frame shows of a place with depth: behind the cards and under THE END the picture stands, a rewind runs back. */
  const moment = (f: number) => {
    const at = f / FPS;
    const again = times.rewinds.find(([a, b]) => at >= a && at < b);
    if (again) return back(again, at);
    return Math.min(cards + 0.35, times.ends.find(([a, b]) => at >= a && at < b)?.[0] ?? at);
  };
  const cardsIn = Number.isFinite(cards) ? ramp(t, cards, cards + 0.3) : 0;
  const left = Number.isFinite(cards) ? z(t, cards + 0.3, tl.total, 1, 0) : 1;
  const hud = times.huds.findLast((h) => t >= h.t)?.hud ?? [];
  const hudOn = ended || rewind ? 0 : 1 - cardsIn;

  // звук
  const speech = tl.lines.map((l) => [l.start, l.end] as [number, number]);
  const silent = times.ends.map(([a, b]) => [a, (times.rewinds.find(([r]) => r >= b - 0.05)?.[1] ?? b)] as [number, number]);
  const quotes = Object.fromEntries(tl.lines.filter((l) => l.role && l.role !== 'narrator').map((l) => [l.id, look.sub.said ?? look.ui.accent]));
  const radioLines = tl.lines.filter((l) => l.role === 'radio' || l.role === 'phone');
  const sounds = !draft && (
    <>
      <Voice tl={tl} />
      {(ep.bed ?? []).map((b, i) => (
        <Bed key={i} item={b} id={ep.id} tl={tl} total={tl.total} silent={silent} speech={speech} />
      ))}
      {radioLines.map((l) => (
        <Sfx key={l.id} at={Math.max(0, l.start - 0.2)} until={l.end + 0.25} src={sfxPath(ep.id, 'static')} volume={0.07} fadeIn={0.15} fadeOut={0.2} />
      ))}
      {times.events.map((e, i) => {
        const name = e.ev.sfx ?? (e.ev.fx === 'rewind' ? 'rewind' : e.ev.fx === 'end' ? 'hit' : null);
        if (!name) return null;
        const at = e.ev.fx === 'end' ? times.ends.find(([a]) => a >= e.t - 0.01)?.[0] ?? e.t : e.t;
        const loop = name === 'heart';
        return <Sfx key={i} at={at} src={sfxPath(ep.id, name)} volume={e.ev.volume ?? (e.ev.fx === 'end' ? 0.95 : e.ev.fx === 'rewind' ? 0.4 : 0.6)} {...(loop ? { loop: true, until: Math.min(cards, tl.total), fadeIn: 1, duck: speech, duckTo: 0.6 } : {})} />;
      })}
      {ep.music && <Music src={sfxPath(ep.id, 'music')} {...MUSIC} speech={speech} silent={silent} lift={cards} />}
      {/* the fork: a dark story holds its breath and strikes, in a light one the music asks (or a bell does) */}
      {Number.isFinite(cards) && ep.fork !== 'light' && (
        <>
          <Sfx at={Math.max(0, cards - 3)} until={cards} src={sfxPath(ep.id, 'rise')} volume={0.2} duck={speech} duckTo={0.5} />
          <Sfx at={cards} src={sfxPath(ep.id, 'hit')} volume={0.9} />
        </>
      )}
      {Number.isFinite(cards) && ep.fork === 'light' && !ep.music && <Sfx at={cards} src={sfxPath(ep.id, 'ding')} volume={0.4} />}
    </>
  );
  // Another voice says the same words at the same seconds: the picture is there already, only the sound is made anew.
  if (soundOnly) return <AbsoluteFill>{sounds}</AbsoluteFill>;

  return (
    <Tongue.Provider value={lang}>
    <AbsoluteFill lang={lang} style={{ background: look.ui.bg }}>
      <AbsoluteFill style={{ transform: deep ? rewind && `translateX(${fx - span.fx}px) scale(${1.06 + 0.2 * (1 - (t - rewind[0]) / (rewind[1] - rewind[0]))})` : `translate(${j.x}px, ${j.y}px)`, filter: rewind ? 'grayscale(1) contrast(1.1)' : undefined }}>
        {deep ? (
          <DeepShot ep={ep} shots={times.shots} index={idx} state={stateNow} closeness={(at) => closeness(span, at, idx === 0)} shakes={rewind ? [] : shakes} moment={moment} frame={frame} drawings={drawings} />
        ) : scene ? (
          <SceneView scene={scene} look={ep.look as FlatId} state={stateNow(seen)} t={seen} view={viewOf({ fx, fy: span.fy, s, cy: span.cy })} close={close[span.shot.set]} texts={ep.texts?.[span.shot.set]} lang={lang} frame={frame} step={step} />
        ) : (
          <Shot fx={fx} fy={span.fy} s={s} cy={span.cy}>
            <SetView id={span.shot.set} state={stateNow(seen)} t={seen} />
          </Shot>
        )}
      </AbsoluteFill>
      {flash > 0 && <AbsoluteFill style={{ background: '#fff', opacity: flash }} />}
      {look.grain > 0 && !scene && <Film grain={look.grain} />}
      {look.finder && !ended && !rewind && <Finder t={t} />}

      {/* «КОНЕЦ» неверной ветки и перемотка */}
      {ended && (
        <AbsoluteFill style={{ background: '#050406', alignItems: 'center', justifyContent: 'center', paddingRight: 150 }}>
          <div style={{ fontFamily: look.display, fontWeight: 900, fontSize: fitLine(words(lang).end, 150, 840, pixel ? 1 : undefined, 0.08), letterSpacing: spaced(lang, '0.08em'), direction: dir, color: look.ui.alarm, opacity: ramp(t, times.ends.find(([a, b]) => t >= a && t < b)![0], times.ends.find(([a, b]) => t >= a && t < b)![0] + 0.15) }}>
            {words(lang).end}
          </div>
        </AbsoluteFill>
      )}
      {rewind && (
        <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', paddingRight: 150, opacity: Math.floor(t * 8) % 2 ? 1 : 0.55 }}>
          <div style={{ filter: 'drop-shadow(0 6px 24px rgba(0,0,0,.7))' }}>
            <RewindIcon size={220} color="#f4efe4" />
          </div>
        </AbsoluteFill>
      )}

      {/* развилка: две карточки, вопрос между ними, красная линия отсчёта */}
      {ep.choice && t >= cards && (
        <AbsoluteFill>
          <AbsoluteFill style={{ background: look.ui.shade, opacity: cardsIn }} />
          <ChoiceCard ep={ep} top={250} n={1} color={look.ui.a} look={look} v={ep.choice.a} show={cardsIn} t={t} p="c1" />
          <ChoiceCard ep={ep} top={880} n={2} color={look.ui.b} look={look} v={ep.choice.b} show={ramp(t, cards + 0.12, cards + 0.42)} t={t} p="c2" />
          <div style={{ position: 'absolute', left: 40, top: 780, width: 1000, height: 100, display: 'flex', alignItems: 'center', paddingInlineStart: 34, direction: dir, opacity: cardsIn, fontFamily: look.display, fontWeight: 900, whiteSpace: 'nowrap', fontSize: fitLine(ep.choice.q, pixel ? 40 : 62, 950, pixel ? 1 : undefined), lineHeight: tall > 1 ? 1.15 * tall : undefined, letterSpacing: spaced(lang, '0.04em'), color: look.ui.cardInk, textTransform: 'uppercase' }}>
            {ep.choice.q}
          </div>
          <div style={{ position: 'absolute', ...(dir === 'rtl' ? { right: 40 } : { left: 40 }), top: 872, width: 1000 * left, height: 8, background: look.ui.alarm }} />
        </AbsoluteFill>
      )}

      <HudPlaque hud={hud} look={look} lang={lang} show={hudOn} t={t} />
      <Subtitles tl={tl} hideFrom={cards} hide={times.ends} emphasis={ep.emphasis} quotes={quotes} look={look.sub} />

      {sounds}
      {draft && (
        <div style={{ position: 'absolute', right: 40, top: 150, fontFamily: look.hud.font, fontWeight: 700, fontSize: 26, color: 'rgba(255,255,255,.6)', textShadow: '0 2px 8px rgba(0,0,0,.8)' }}>
          {words(lang).draft}
        </div>
      )}
    </AbsoluteFill>
    </Tongue.Provider>
  );
};

/** Фон под серией кусками: молчит во время «КОНЕЦ» и перемотки, по краям — плавно. */
const Bed: React.FC<{ item: BedItem; id: string; tl: Timeline; total: number; silent: [number, number][]; speech: [number, number][] }> = ({ item, id, tl, total, silent, speech }) => {
  const b = typeof item === 'string' ? { name: item } : item;
  const conf = BED[b.name] ?? { volume: 0.3, duck: 0.5 };
  const from = b.from ? Math.max(0, (tl.lines.find((l) => l.id === b.from)?.start ?? 0) - 0.15) : 0;
  const until = b.until ? (tl.lines.find((l) => l.id === b.until)?.end ?? total) : total;
  // куски между молчанием
  const pieces: [number, number][] = [];
  let a = from;
  for (const [s, e] of [...silent].sort((x, y) => x[0] - y[0])) {
    if (e <= a || s >= until) continue;
    if (s > a) pieces.push([a, Math.min(s, until)]);
    a = Math.max(a, e);
  }
  if (a < until) pieces.push([a, until]);
  return (
    <>
      {pieces.filter(([s, e]) => e - s > 0.2).map(([s, e], i) => (
        <Sfx key={i} at={s} until={e} src={sfxPath(id, b.name)} loop volume={b.volume ?? conf.volume} fadeIn={0.4} fadeOut={0.4} {...(conf.duck ? { duck: speech, duckTo: conf.duck } : {})} />
      ))}
    </>
  );
};

