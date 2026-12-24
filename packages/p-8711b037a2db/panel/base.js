// What every part of the window leans on: its words, the signs drawn with lines, the small parts of a page.
import { h } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { mediaUrl, t } from "@duowave/panel-sdk";

export const ID = "p-8711b037a2db";
/** The name the app gave its page: the panel leads there under whatever address the page stands. */
export const PAGE = "feed";

/* global WORDS -- words/, by language: panel/build.mjs puts them in */
/** The words of the window in the language of the panel; the root draws them anew when it changes (useLocale). */
export const tx = (key, params) => t(WORDS, key, params);

const LINES = {
  heart: "M12 19.5s-7.5-4.4-7.5-9.7A4.1 4.1 0 0 1 12 7.6a4.1 4.1 0 0 1 7.5 2.2c0 5.3-7.5 9.7-7.5 9.7z",
  nope: "M12 19.5s-7.5-4.4-7.5-9.7A4.1 4.1 0 0 1 12 7.6a4.1 4.1 0 0 1 7.5 2.2c0 5.3-7.5 9.7-7.5 9.7zM5 4.5l14 15",
  share: "M12 15V4M8 7.5L12 3.5l4 4M6 11H5v9h14v-9h-1",
  sound: "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4zM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11",
  mute: "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4zM16 9.5l5 5M21 9.5l-5 5",
  voice: "M9 5.5a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0v-5zM5.5 10.5a6.5 6.5 0 0 0 13 0M12 17v3.5",
  up: "M6 15l6-6 6 6",
  down: "M6 9l6 6 6-6",
  next: "M9 6l6 6-6 6",
  close: "M6 6l12 12M18 6L6 18",
  check: "M5 12.5l4.5 4.5L19 7.5",
  plus: "M12 5v14M5 12h14",
  send: "M12 19V5M6 11l6-6 6 6",
  gear: "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM19.26 13.42L21.63 14.69L20.71 16.91L18.14 16.13L16.13 18.14L16.91 20.71L14.69 21.63L13.42 19.26L10.58 19.26L9.31 21.63L7.09 20.71L7.87 18.14L5.86 16.13L3.29 16.91L2.37 14.69L4.74 13.42L4.74 10.58L2.37 9.31L3.29 7.09L5.86 7.87L7.87 5.86L7.09 3.29L9.31 2.37L10.58 4.74L13.42 4.74L14.69 2.37L16.91 3.29L16.13 5.86L18.14 7.87L20.71 7.09L21.63 9.31L19.26 10.58Z",
  tune: "M4 8h9M19 8h1M4 16h1M11 16h9M16 5.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM8 13.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z",
  grid: "M5.5 4h4A1.5 1.5 0 0 1 11 5.5v4A1.5 1.5 0 0 1 9.5 11h-4A1.5 1.5 0 0 1 4 9.5v-4A1.5 1.5 0 0 1 5.5 4zM14.5 4h4A1.5 1.5 0 0 1 20 5.5v4a1.5 1.5 0 0 1-1.5 1.5h-4A1.5 1.5 0 0 1 13 9.5v-4A1.5 1.5 0 0 1 14.5 4zM5.5 13h4a1.5 1.5 0 0 1 1.5 1.5v4A1.5 1.5 0 0 1 9.5 20h-4A1.5 1.5 0 0 1 4 18.5v-4A1.5 1.5 0 0 1 5.5 13zM14.5 13h4a1.5 1.5 0 0 1 1.5 1.5v4a1.5 1.5 0 0 1-1.5 1.5h-4a1.5 1.5 0 0 1-1.5-1.5v-4a1.5 1.5 0 0 1 1.5-1.5z",
  bin: "M5 7h14M10 7V4.5h4V7M7 7l.8 12.5h8.4L17 7M10.5 10.5v5.5M13.5 10.5v5.5",
  full: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5",
  moon: "M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z",
  menu: "M4 7h16M4 12h16M4 17h10",
  again: "M20 12a8 8 0 1 1-2.6-5.9M20 4v5h-5",
};
/** A sign drawn with a line; `full`, it is filled too. */
export const icon = (name, size = 18, { full = false, width = 1.75 } = {}) =>
  h(
    "svg",
    { class: name === "next" ? "fd-chev" : undefined, width: size, height: size, viewBox: "0 0 24 24", fill: full ? "currentColor" : "none", stroke: "currentColor", "stroke-width": width, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" },
    h("path", { d: LINES[name] }),
  );
/** The signs that are spots and not lines. */
export const playSign = (size = 18) => h("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "currentColor", stroke: "currentColor", "stroke-width": 2, "stroke-linejoin": "round", "aria-hidden": "true" }, h("path", { d: "M8 5.500v13l10.500-6.500z" }));
export const stopSign = (size = 18) => h("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "currentColor", "aria-hidden": "true" }, h("rect", { x: 6.5, y: 6.5, width: 11, height: 11, rx: 2 }));
const spots = (list, r) => list.map(([x, y]) => h("circle", { key: `${x} ${y}`, cx: x, cy: y, r, fill: "currentColor", stroke: "none" }));
export const dotsSign = (size = 18) => h("svg", { width: size, height: size, viewBox: "0 0 24 24", "aria-hidden": "true" }, spots([[5, 12], [12, 12], [19, 12]], 1.6));
export const diceSign = (size = 18) =>
  h("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": 1.75, "aria-hidden": "true" }, h("rect", { x: 4, y: 4, width: 16, height: 16, rx: 4 }), spots([[8.5, 8.5], [15.5, 8.5], [12, 12], [8.5, 15.5], [15.5, 15.5]], 1.4));

export const names = (...list) => list.filter(Boolean).join(" ");

/** A button of the kit: `kind` is dark, outline, ghost or danger, `small` the lower one. */
export const btn = (label, onClick, { kind, small, icon: sign, ...rest } = {}) => h("button", { type: "button", class: names("k-btn", kind && `k-btn-${kind}`, small && "k-btn-sm"), onClick, ...rest }, sign, label);
/** A button that is only a sign: `label` says it aloud and in the tip. */
export const signBtn = (sign, label, onClick, { class: more, ...rest } = {}) => h("button", { type: "button", class: names("k-icon-btn is-plain", more), "aria-label": label, title: label, onClick, ...rest }, sign);

/** Names of voices come as names of files: with a capital they look like names. */
export const cap = (text) => (text ? String(text)[0].toUpperCase() + String(text).slice(1) : "");
export const markOf = (side) => (side === "a" ? "①" : "②");

export function bytes(n) {
  if (n > 1024 ** 3) return tx("sizeGb", { n: (n / 1024 ** 3).toFixed(1) });
  return tx("sizeMb", { n: Math.round((n ?? 0) / 1024 ** 2) });
}

/** A picture of a look lies in the package: the panel gives it without asking anybody. */
export const lookPicture = (look) => `/media/packages/${ID}/looks/${look}.jpg`;

/** A still in 9:16: the poster of a film, else the picture of its look. */
export function Still({ file, look, class: more }) {
  const src = useAddress(file) ?? (look ? lookPicture(look) : null);
  return h("i", { class: names("fd-still", more) }, src ? h("img", { src, alt: "", loading: "lazy", draggable: false }) : diceSign(18));
}

/** The address of a film or a picture from the app's folder. A place that shows another one now never shows the former. */
export function useAddress(name) {
  const [known, setKnown] = useState(null);
  useEffect(() => {
    if (!name) return undefined;
    let here = true;
    mediaUrl(name).then((url) => here && setKnown({ name, url }), () => here && setKnown({ name, url: null }));
    return () => {
      here = false;
    };
  }, [name]);
  return known && known.name === name ? known.url : null;
}

/** The last value seen by whoever is called later than drawn. */
export function useNow(value) {
  const now = useRef(value);
  now.current = value;
  return now;
}

/** The width and the height of a part, so that the page lays itself out by its own size and not by the screen's. */
export function useSize(part) {
  const [size, setSize] = useState(null);
  useEffect(() => {
    const measure = () => part.current && setSize((was) => (was?.width === part.current.clientWidth && was?.height === part.current.clientHeight ? was : { width: part.current.clientWidth, height: part.current.clientHeight }));
    const watch = new ResizeObserver(measure);
    watch.observe(part.current);
    measure();
    return () => watch.disconnect();
  }, []);
  return size;
}

export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** When a person was last seen before the window: a touch, a move of the pointer, a film that was playing. */
let seenAt = Date.now();
export const seen = () => void (seenAt = Date.now());
/** So long after that a film that comes does not start by itself in an empty room, and is told of by voice instead. */
const AWAY_MS = 5 * 60_000;
export const atHand = () => !document.hidden && Date.now() - seenAt < AWAY_MS;
if (typeof document !== "undefined") for (const sign of ["pointerdown", "pointermove", "keydown", "wheel"]) document.addEventListener(sign, seen, { capture: true, passive: true });

/** The page is out of sight: another tab, a closed window, a screen put to sleep. */
export function useHidden() {
  const [hidden, setHidden] = useState(document.hidden);
  useEffect(() => {
    const look = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", look);
    return () => document.removeEventListener("visibilitychange", look);
  }, []);
  return hidden;
}
