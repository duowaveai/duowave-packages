// The fork at the end of a film: the cards the film itself draws are the buttons, and what comes of the choice stands
// under them.
import { h } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { Switch } from "@duowave/panel-sdk";
import { btn, icon, markOf, names, tx, useNow } from "./base.js";
import { nextOf, wentOn } from "./feed.js";

/** So long the choice is looked at before the reel goes on by itself. */
const LOOK_MS = 1900;

/**
 * `shown`: the cards are on the picture now, `current`: before the person. `choose(side)` says the choice. `onward()` leads
 * to what comes next. A director's film draws its fork wherever it likes, so its cards are drawn here.
 */
export function Fork({ feed, episode, shown, current, choose, onward }) {
  const { status, act } = feed;
  const { choice } = episode;
  const past = wentOn(status, episode);
  const own = episode.mode === "code";
  // Chosen just now, before these eyes: then the reel goes on by itself.
  const [fresh, setFresh] = useState(false);
  const stay = useRef(false);
  const next = nextOf(status, episode.series);
  const goes = ["shooting", "queued", "night"].includes(next.state);
  const go = useNow(onward);
  useEffect(() => setFresh(false), [episode.id]);
  // Chosen aloud: the same as by a press.
  const was = useRef(episode);
  useEffect(() => {
    const before = was.current;
    was.current = episode;
    if (before.id === episode.id && !before.chosen && episode.chosen && shown && current) setFresh(true);
  }, [episode.id, episode.chosen]);
  useEffect(() => {
    if (!fresh || !goes) return undefined;
    let timer = 0;
    const wait = () => (timer = setTimeout(() => (stay.current ? wait() : (setFresh(false), go.current())), LOOK_MS));
    wait();
    return () => clearTimeout(timer);
  }, [fresh, goes]);
  if (!shown && !own) return null;
  const pick = (side) => {
    if (past || episode.chosen === side) return;
    setFresh(true);
    choose(side);
  };
  const card = (side) => {
    const { title, price } = choice[side];
    return h(
      "button",
      {
        type: "button", key: side, disabled: past, "aria-pressed": episode.chosen === side, onClick: () => pick(side),
        class: names("fd-card", `is-${side}`, own && "has-view", episode.chosen && (episode.chosen === side ? "is-chosen" : "is-other")),
        "aria-label": [markOf(side), title, price].filter(Boolean).join(" "),
      },
      own && h("span", null, h("em", null, markOf(side)), h("b", null, title), price && h("small", null, price)),
    );
  };
  return h(
    "div",
    { class: names("fd-fork", own && "has-view", episode.chosen && "is-made"), hidden: !shown },
    card("a"),
    own && h("p", null, choice.q),
    card("b"),
    episode.chosen &&
      !past &&
      h("div", { class: "fd-after", onPointerEnter: () => (stay.current = true), onPointerLeave: () => (stay.current = false) }, h(After, { feed, next, series: episode.series, act })),
  );
}

/** What comes after a choice, in a line, and the tick that decides about it. */
export function After({ feed, next, series }) {
  const { status, act, go } = feed;
  const { n } = next;
  const ask = (call, input) => () => act(call, input);
  if (next.state === "season") return h("div", { class: "fd-after-row" }, h("b", null, tx("seasonOver")));
  if (next.state === "model") return h("div", { class: "fd-after-row" }, h("span", null, tx("nextNeedsModel")), btn(tx("connect"), () => go("character", "brain"), { small: true, class: "k-btn k-btn-sm fd-white" }));
  const words = { shooting: "nextShooting", queued: "nextQueued", night: "nextNight", failed: "nextFailed", film: "nextShooting" }[next.state];
  return [
    h(
      "div",
      { class: "fd-after-row", key: "next" },
      next.state === "ask" || next.state === "failed" || next.state === "night"
        ? [words && h("span", { key: "words" }, tx(words, { n })), btn(tx(next.state === "ask" ? "shootNext" : next.state === "night" ? "shootNow" : "again", { n }), ask("next", { series }), { small: true, class: "k-btn k-btn-sm fd-white", key: "shoot" })]
        : [h("i", { class: "fd-spin", key: "spin" }), h("span", { key: "words" }, tx(words ?? "nextQueued", { n }))],
    ),
    h("div", { class: "fd-after-row is-tick", key: "tick" }, h("span", { onClick: ask("configure", { pace: status.pace === "now" ? "ask" : "now" }) }, tx("paceTick")), h(Switch, { on: status.pace === "now", label: tx("paceTick"), onChange: (on) => act("configure", { pace: on ? "now" : "ask" }) })),
  ];
}

/** The sign of a way chosen: right, wrong, or not known yet. */
export const guessSign = (right, n) => h("em", { class: names("fd-guess", right === true && "is-ok", right === false && "is-bad") }, right === null ? n : icon(right ? "check" : "close", 13, { width: 2.4 }));
