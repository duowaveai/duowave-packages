// What stands beside the film on a wide page: the set of trials or the way through a series at one side, what is known of
// the film and what may be done with it at the other. On a narrow page the first is in the list at the top.
import { h } from "preact";
import { useEffect, useState } from "preact/hooks";
import { useTask } from "@duowave/panel-sdk";
import { Still, cap, diceSign, icon, markOf, names, tx } from "./base.js";
import { beforeOf, episodesOf, guessed, nextOf, scoreOf, seriesOf } from "./feed.js";
import { guessSign } from "./fork.js";
import { Ask, Line } from "./pane.js";

const percentOf = (task) => (task?.percent ? tx("percent", { n: Math.round(task.percent) }) : null);

/** The set: films made, the one being shot, stories known, places still open. */
export function Trials({ feed, now, open, wait }) {
  const { status, act } = feed;
  const { rows, over } = status.trials;
  const { task } = useTask(status.lanes.shoot?.task ?? "—");
  const line = (row) => {
    const film = status.episodes.find((one) => one.id === row.episode);
    if (row.state === "film") {
      const said = row.dropped ? tx("rowDropped") : film?.rating === "like" ? tx("rowLiked") : film?.rating === "dislike" ? tx("rowDisliked") : film?.chosen ? film.choice[film.chosen].title : row.genre;
      return h(Line, { picture: h(Still, { file: film?.still, look: row.look }), name: row.title, sub: said, now: row.episode === now, onClick: film?.file ? () => open(row.episode) : undefined, end: film && !film.seen ? h("i", { class: "fd-new", key: "new" }) : null });
    }
    if (row.state === "shooting") return h(Line, { picture: h(Still, { look: row.look }), name: row.title, sub: [tx("rowShooting"), percentOf(task)].filter(Boolean).join(" "), now: now === "wait", onClick: wait, end: h("i", { class: "fd-spin", key: "spin" }) });
    if (row.state === "card") return h(Line, { picture: h(Still, { look: row.look }), name: row.title, sub: row.tapped ? tx("rowFirst") : row.genre, title: tx("tapFirst"), onClick: () => act("tap", { story: row.story }) });
    return h(Line, { picture: h("i", { class: "fd-still", key: "dice" }, diceSign(18)), name: tx("rowOpen", { n: row.n }), sub: tx("rowPicking") });
  };
  return [
    h("h3", { key: "head" }, tx("setTitle")),
    h("ol", { key: "list", class: "fd-paths" }, rows.map((row) => h("li", { key: row.n }, line(row)))),
    over
      ? h("button", { key: "more", type: "button", class: "fd-text", onClick: () => act("more") }, diceSign(16), tx("fiveMore"))
      : rows.some((row) => row.state === "card") && h("button", { key: "other", type: "button", class: "fd-text", onClick: () => act("another") }, diceSign(16), tx("setOther")),
  ];
}

/** The way through a series: what was chosen, whether it was right, what comes. */
export function Path({ feed, id, now, open, wait }) {
  const { status } = feed;
  const list = episodesOf(status, id);
  const next = nextOf(status, id);
  const { task } = useTask(next.task ?? "—");
  const { right, total } = scoreOf(status, id);
  const to = { shooting: [tx("rowShooting"), percentOf(task)].filter(Boolean).join(" "), queued: tx("rowQueued"), night: tx("rowNight"), failed: tx("rowFailed"), choice: tx("rowAfterChoice"), model: tx("rowModel"), ask: tx("rowAsk"), season: tx("seasonNext") }[next.state];
  return [
    h("h3", { key: "head" }, tx("pathTitle")),
    h(
      "ol",
      { key: "list", class: "fd-paths" },
      list.map((one) =>
        h(
          "li",
          { key: one.id },
          h(Line, { picture: guessSign(guessed(status, one), one.n), name: one.name ?? tx("episodeN", { n: one.n }), sub: one.chosen ? one.choice?.[one.chosen]?.title : one.choice ? tx("rowChoice") : null, now: one.id === now, onClick: () => open(one.id), end: one.file && !one.seen ? h("i", { class: "fd-new", key: "new" }) : null }),
        ),
      ),
      h("li", { key: "next" }, h(Line, { picture: h("em", { class: "fd-guess" }, next.n), name: tx("episodeN", { n: next.n }), sub: to, now: now === "wait", onClick: wait, end: next.state === "shooting" ? h("i", { class: "fd-spin", key: "spin" }) : null })),
      next.n % status.season !== 0 && next.state !== "season" && h("li", { key: "last" }, h(Line, { picture: h("em", { class: "fd-guess" }, Math.ceil(next.n / status.season) * status.season), name: tx("rowFinale") })),
    ),
    total > 0 && h("p", { key: "score", class: "fd-score" }, tx("guessed", { right, total })),
  ];
}

/** Why this trial is here, in a sentence. */
const PICKS = { unlike: "pickUnlike", near: "pickNear", beside: "pickBeside", far: "pickFar" };

/** Of the film on the screen. `pane` opens what has a window of its own. */
export function About({ feed, episode, pane, inSeries }) {
  const { status, act, mark, go } = feed;
  const own = seriesOf(status, episode.series);
  const [wish, setWish] = useState("");
  const [taken, setTaken] = useState(null);
  useEffect(() => (setWish(""), setTaken(null)), [episode.id]);
  const look = status.looks.find((one) => one.id === episode.look);
  const first = episode.n === 1 && !inSeries;
  const next = nextOf(status, episode.series);
  const reader = episode.silent ? null : episode.voice?.shown;
  const send = async (text) => {
    const answer = await act("wish", { text, id: episode.id });
    if (answer?.ok) (setTaken(text), setWish(""));
  };
  return [
    h("h2", { key: "title" }, inSeries ? (episode.name ?? episode.title) : episode.title),
    h("p", { key: "of", class: "fd-of" }, first ? [own?.genre && cap(own.genre), look && tx(look.deep ? "lookDeep" : "lookFlat", { name: look.title })].filter(Boolean).join(". ") : tx("episodeOf", { n: episode.n, of: Math.ceil(episode.n / status.season) * status.season })),
    episode.logline && h("p", { key: "about", class: "fd-about" }, episode.logline),
    !first && h(Recall, { key: "recall", status, episode }),
    h(Acts, { key: "acts", feed, episode, pane }),
    episode.rating === "dislike" && h(Reasons, { key: "why", feed, episode, pane }),
    h("button", { key: "voice", type: "button", class: "fd-text fd-read", onClick: () => pane("who"), "aria-haspopup": "dialog" }, icon("voice", 17), h("span", null, reader ? tx("readBy", { name: reader }) : tx("readNobody")), icon("down", 14)),
    first && own?.kind && PICKS[own.kind] && h("p", { key: "pick", class: "fd-note" }, tx(PICKS[own.kind])),
    episode.note && h("p", { key: "note", class: "fd-note" }, episode.note),
    !first && next.last?.id === episode.id && ["choice", "ask", "queued", "night"].includes(next.state) && h(Ask, { key: "wish", label: tx("wishLabel"), hint: tx("wishFor", { n: next.n }), sent: tx("wishSend"), value: wish, onInput: setWish, onSend: send }),
    taken && h("p", { key: "taken", class: "fd-note" }, tx("wishTaken", { text: taken })),
    first && next.n > 1 && next.state !== "choice" && h("button", { key: "series", type: "button", class: "fd-text", onClick: () => go("feed", "series", episode.series) }, icon("next", 16), tx("toSeries")),
    episode.publicVotes && h("p", { key: "votes", class: "fd-note" }, tx("votes", { a: episode.publicVotes.a, b: episode.publicVotes.b })),
  ];
}

/** «Нравится», «Не то», «Поделиться»: with words beside the film, as round signs over it. */
export function Acts({ feed, episode, pane, round }) {
  const { act, mark } = feed;
  const rate = (value) => () => {
    const next = episode.rating === value ? null : value;
    mark(episode.id, { rating: next, ...(next === "dislike" ? {} : { reasons: [] }) });
    act("rate", { id: episode.id, value: next, reasons: next === "dislike" ? episode.reasons : [] });
  };
  const one = (name, label, onClick, on) => h("button", { type: "button", key: name, class: names(round ? "k-icon-btn fd-round" : "fd-act", on && "is-on"), "aria-pressed": on ?? undefined, "aria-label": label, title: round ? label : undefined, onClick }, icon(name, round ? 22 : 20, { full: on && name === "heart" }), !round && h("span", null, label));
  return h("div", { class: round ? "fd-rail" : "fd-acts" }, one("heart", tx("like"), rate("like"), episode.rating === "like"), one("nope", tx("dislike"), rate("dislike"), episode.rating === "dislike"), one("share", tx("share"), () => pane("share")));
}

/** «Не то»: what exactly, so the next ones are chosen by it. */
export function Reasons({ feed, episode, pane }) {
  const { status, act, mark } = feed;
  const has = episode.reasons ?? [];
  const press = (key) => () => {
    const reasons = has.includes(key) ? has.filter((one) => one !== key) : [...has, key];
    mark(episode.id, { reasons });
    act("rate", { id: episode.id, value: "dislike", reasons });
  };
  return h(
    "div",
    { class: "fd-why", role: "group", "aria-label": tx("whyNot") },
    h("span", null, tx("whyNot")),
    status.reasons.map(({ key, title }) => h("button", { type: "button", key, class: "fd-chip", "aria-pressed": has.includes(key), onClick: press(key) }, title)),
    has.includes("голос") && h("button", { type: "button", key: "voice", class: "fd-text", onClick: () => pane("who") }, icon("voice", 16), tx("whoOther")),
  );
}

/** What was chosen before: the line over a film of a series («Вы выбрали …»). */
export function Recall({ status, episode }) {
  const before = beforeOf(status, episode);
  if (!before?.chosen || !before.choice) return null;
  return h("p", { class: "fd-recall" }, tx("recall", { mark: markOf(before.chosen), title: before.choice[before.chosen].title }));
}
