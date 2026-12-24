// «Мои серии»: the series a person goes on with, and the trials that were only looked at.
import { h } from "preact";
import { useState } from "preact/hooks";
import { ask } from "@duowave/panel-sdk";
import { Still, icon, signBtn, tx } from "./base.js";
import { episodesOf } from "./feed.js";
import { Ask } from "./pane.js";
import { stateOf } from "./wait.js";

/** A series is begun when a person had a word in it: a choice, an idea of their own, a second episode. */
export const isBegun = (status, one) => !one.trial || one.episodes > 1 || status.episodes.some((film) => film.series === one.id && film.chosen);
/** The series, the last touched first. */
export function begunOf(status) {
  const last = (one) => episodesOf(status, one.id).at(-1)?.builtAt ?? one.startedAt ?? "";
  return status.series.filter((one) => isBegun(status, one)).sort((a, b) => last(b).localeCompare(last(a)));
}

/** To remove a series is asked about first: its films go from the disk. */
export const dropSeries = async ({ act }, one) => (await ask({ title: tx("dropAsk", { title: one.title }), text: tx("dropText"), ok: tx("drop"), danger: true })) && act("drop", { id: one.id });

function Poster({ feed, one, small }) {
  const { status, go } = feed;
  const films = episodesOf(status, one.id);
  const fresh = films.some((film) => film.file && !film.seen);
  return h(
    "li",
    { class: "fd-poster" },
    h("button", { type: "button", onClick: () => go("feed", "series", one.id) }, h(Still, { file: films.at(-1)?.still, look: one.look }), fresh && h("i", { class: "fd-new" }), h("b", null, one.title), h("small", null, small ? one.genre : stateOf(status, one.id))),
    signBtn(icon("bin", 16), tx("dropOne", { title: one.title }), () => dropSeries(feed, one), { class: "fd-poster-drop" }),
  );
}

export function Mine({ feed, onBack }) {
  const { status, act, go } = feed;
  const [idea, setIdea] = useState("");
  const begun = begunOf(status);
  const trials = status.series.filter((one) => !isBegun(status, one) && one.episodes > 0);
  const own = async (text) => {
    const answer = await act("intro", { own: text });
    if (answer?.series) go("feed", "series", answer.series);
  };
  return h(
    "div",
    { class: "fd-page" },
    h(
      "div",
      { class: "fd-page-in is-wide" },
      h("div", { class: "fd-page-head" }, h("button", { type: "button", class: "k-icon-btn is-plain fd-back", "aria-label": tx("back"), title: tx("back"), onClick: onBack }, icon("next", 20)), h("h1", { class: "k-h1" }, tx("mine"))),
      h(Ask, { label: tx("ownIdea"), hint: tx("ownIdeaHint"), sent: tx("ownShoot"), value: idea, onInput: setIdea, onSend: own, big: true }),
      begun.length > 0 ? h("ul", { class: "fd-posters" }, begun.map((one) => h(Poster, { key: one.id, feed, one }))) : h("p", { class: "k-lead" }, tx("mineEmpty")),
      trials.length > 0 && h("h2", { class: "k-h3" }, tx("mineTrials")),
      trials.length > 0 && h("ul", { class: "fd-posters is-small" }, trials.map((one) => h(Poster, { key: one.id, feed, one, small: true }))),
    ),
  );
}
