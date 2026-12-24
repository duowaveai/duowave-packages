// The reel: one thing on the screen, the next one a swipe, a turn of a wheel or an arrow away. The browser scrolls it and
// stops at every place itself. Three elements play for the whole reel, each goes from the place it has left to the one that
// comes, so a sound that was once allowed stays allowed.
import { h } from "preact";
import { useEffect, useRef } from "preact/hooks";
import { calm, icon, signBtn, tx, useNow } from "./base.js";

/** After a step of a mouse wheel the next one waits so long: a wheel that is spun is one step. */
const REST_MS = 420;
/** A wheel falls silent for so long between two gestures. */
const SILENCE_MS = 160;

/** A wheel with steps of a mouse and not two fingers on a trackpad: the browser says it in lines, or in whole notches. */
const notched = (event) => event.deltaMode !== 0 || (event.wheelDeltaY !== undefined && event.wheelDeltaY !== 0 && event.wheelDeltaY % 120 === 0 && Math.abs(event.deltaY) >= 40);

/** Something under the pointer can still be scrolled that way: then the wheel is its own. */
function ownScroll(event, reel) {
  for (let part = event.target; part && part !== reel; part = part.parentElement) {
    const room = event.deltaY > 0 ? part.scrollHeight - part.clientHeight - part.scrollTop : part.scrollTop;
    if (room > 1 && part.scrollHeight > part.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(part).overflowY)) return true;
  }
  return false;
}

/**
 * `keys` name the places in their order, `at` is the one on the screen, `onAt(i)` hears of another one. `place(i, how)`
 * draws a place, `how` is `{ current, near }`; a place out of the reel is asked for with -1. `control` gets `{ step, to }`.
 */
export function Reel({ keys, at, onAt, place, control }) {
  const reel = useRef(null);
  const now = useNow({ at, count: keys.length, onAt });
  const height = () => reel.current?.clientHeight ?? 0;
  const to = (i, smooth = true) => {
    const next = Math.min(Math.max(i, 0), now.current.count - 1);
    const far = Math.abs(next - now.current.at) > 1;
    reel.current?.scrollTo({ top: next * height(), behavior: smooth && !far && !calm() ? "smooth" : "instant" });
  };
  const step = (by) => to(now.current.at + by);
  if (control) control.current = { step, to };

  const scrolled = () => {
    const all = height();
    if (!all) return;
    const next = Math.min(Math.max(Math.round(reel.current.scrollTop / all), 0), now.current.count - 1);
    if (next !== now.current.at) now.current.onAt(next);
  };
  // Put to its place when the place was not come to by a scroll: another reel, a film more, another size of the window.
  useEffect(() => {
    const settle = () => {
      const all = height();
      if (all && Math.round(reel.current.scrollTop / all) !== now.current.at) reel.current.scrollTo({ top: now.current.at * all, behavior: "instant" });
    };
    settle();
    let size = height();
    const watch = new ResizeObserver(() => {
      if (height() === size) return;
      size = height();
      reel.current.scrollTo({ top: now.current.at * size, behavior: "instant" });
    });
    watch.observe(reel.current);
    return () => watch.disconnect();
  }, [keys.join("|"), at]);

  useEffect(() => {
    const on = reel.current;
    let rest = 0;
    let last = 0;
    let mouse = false;
    const wheel = (event) => {
      if (event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY) || ownScroll(event, on)) return;
      // What a gesture is made with is said by its first word.
      if (event.timeStamp - last > SILENCE_MS) mouse = notched(event);
      last = event.timeStamp;
      if (!mouse) return;
      event.preventDefault();
      if (event.timeStamp < rest) return;
      rest = event.timeStamp + REST_MS;
      step(Math.sign(event.deltaY));
    };
    on.addEventListener("wheel", wheel, { passive: false });
    return () => on.removeEventListener("wheel", wheel);
  }, []);

  const seats = [0, 1, 2].map((seat) => {
    const i = [at - 1, at, at + 1].find((one) => ((one % 3) + 3) % 3 === seat);
    const there = i >= 0 && i < keys.length;
    return h("section", { key: seat, class: "fd-slot", style: { top: `${Math.max(i, 0) * 100}%` }, hidden: !there, inert: i !== at, "aria-hidden": i !== at }, place(there ? i : -1, { current: there && i === at, near: i === at + 1 }));
  });
  return [
    h("div", { key: "reel", ref: reel, class: "fd-reel", onScroll: scrolled }, h("div", { class: "fd-stops" }, keys.map((key) => h("i", { key }))), seats),
    h("div", { key: "steps", class: "fd-steps-by" }, signBtn(icon("up", 20), tx("reelUp"), () => step(-1), { class: "fd-step", disabled: at <= 0 }), signBtn(icon("down", 20), tx("reelDown"), () => step(1), { class: "fd-step", disabled: at >= keys.length - 1 })),
  ];
}
