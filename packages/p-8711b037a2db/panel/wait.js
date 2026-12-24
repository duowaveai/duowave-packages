// The last place of a reel, where there is no film yet: what is being shot, what it waits for, what a person may do.
import { h } from "preact";
import { useState } from "preact/hooks";
import { useTask } from "@duowave/panel-sdk";
import { btn, diceSign, icon, lookPicture, names, playSign, tx } from "./base.js";
import { episodesOf, nextOf, scoreOf, seriesOf } from "./feed.js";
import { Ask, Line } from "./pane.js";
import { Still } from "./base.js";

/** The steps of a film by the percent of its work (engine/build.mjs). */
const STEPS = [["stepScript", 24], ["stepVoice", 45], ["stepPicture", 93], ["stepCheck", 101]];

export function Steps({ percent, text }) {
  const now = STEPS.findIndex(([, to]) => percent < to);
  return h(
    "ol",
    { class: "fd-making" },
    STEPS.map(([name], i) => h("li", { key: name, class: i < now ? "is-ok" : i === now ? "is-now" : "" }, i < now ? icon("check", 15, { width: 2.4 }) : h("i"), h("span", null, tx(name), i === now && text && h("small", null, text)))),
  );
}

/** A film being made: whose it is, how far it is, how to stop it. */
export function Making({ feed, camera, children }) {
  const { status, act } = feed;
  const { task } = useTask(camera.task ?? "—");
  const own = seriesOf(status, camera.series);
  const again = camera.kind === "revoice";
  return [
    h("h2", { key: "title" }, again ? tx("makingVoice") : camera.n > 1 ? tx("makingNext", { title: own?.title ?? camera.title, n: camera.n }) : own?.title ?? camera.title),
    !again && camera.n === 1 && own?.pitch && h("p", { key: "pitch" }, own.pitch),
    h(Steps, { key: "steps", percent: again ? Math.max(24, task?.percent ?? 0) : (task?.percent ?? 0), text: task?.text }),
    h("p", { key: "leave", class: "is-soft" }, tx("makingLeave")),
    children,
    h("button", { key: "stop", type: "button", class: "fd-quiet", disabled: task?.cancelRequested, onClick: () => act("cancel", { lane: "shoot" }) }, tx(task?.cancelRequested ? "stopping" : "stop")),
  ];
}

/** Stories known already while the first one is shot: a tap puts another first. */
function Following({ feed }) {
  const { status, act } = feed;
  const cards = status.trials.rows.filter((row) => row.state === "card");
  if (!cards.length) return null;
  return h(
    "div",
    { class: "fd-following" },
    h("small", null, tx("following")),
    h(
      "div",
      null,
      cards.map((row) =>
        h(
          "button",
          { type: "button", key: row.story, class: names("fd-story", row.tapped && "is-first"), onClick: () => act("tap", { story: row.story }), title: tx("tapFirst") },
          h("img", { src: lookPicture(row.look), alt: "", draggable: false }),
          h("span", null, h("b", null, row.title), h("small", null, row.tapped ? tx("rowFirst") : row.genre)),
        ),
      ),
    ),
  );
}

/** The slot of «Для вас»: the trials and whatever else is on the camera. */
export function WaitForYou({ feed, open }) {
  const { status, act, go } = feed;
  const { trials, halted, lanes } = status;
  const camera = lanes.shoot;
  const picture = camera ? seriesOf(status, camera.series)?.look : trials.rows.find((row) => row.look && row.state !== "film")?.look;
  const inside = () => {
    if (camera) return h(Making, { feed, camera }, h(Following, { key: "following", feed }));
    if (trials.over) return h(Over, { feed, open });
    if (halted?.why === "failed") return [h("h2", { key: "t" }, tx("haltedFailed")), h("p", { key: "p" }, halted.text), btn(tx("again"), () => act("resume"), { key: "b", class: "k-btn fd-white" })];
    if (halted?.why === "stopped") return [h("h2", { key: "t" }, tx("haltedStopped")), btn(tx("goOn"), () => act("resume"), { key: "b", class: "k-btn fd-white" }), h(Following, { key: "following", feed })];
    if (halted?.why === "dry" && status.brain !== "ready") return [h("h2", { key: "t" }, tx("dry")), h("p", { key: "p" }, tx("dryNoModel")), btn(tx("connect"), () => go("character", "brain"), { key: "b", class: "k-btn fd-white" })];
    if (halted) return [h("h2", { key: "t" }, tx("dry")), h("p", { key: "p" }, tx("dryLater")), btn(tx("again"), () => act("resume"), { key: "b", class: "k-btn fd-white" })];
    if (!trials.on) return [h("h2", { key: "t" }, tx("pickTitle")), h("p", { key: "p" }, tx("pickText")), btn(tx("pickStart"), () => act("more"), { key: "b", class: "k-btn fd-white", icon: diceSign(17) })];
    const unseen = status.episodes.find((one) => one.file && !one.seen);
    if (unseen) return [h("h2", { key: "t" }, tx("unseenTitle")), h("p", { key: "p" }, tx("unseenText")), btn(tx("unseenWatch"), () => open(unseen.id), { key: "b", class: "k-btn fd-white", icon: playSign(15) })];
    return [h("i", { key: "s", class: "fd-spin is-big" }), h("h2", { key: "t" }, tx("choosing")), h(Following, { key: "following", feed })];
  };
  return h("div", { class: "fd-wait" }, picture && h("img", { class: "fd-wait-back", src: lookPicture(picture), alt: "", draggable: false }), h("div", { class: "fd-wait-in" }, inside()));
}

/** All five were shown: what has caught goes on, or five more. */
function Over({ feed, open }) {
  const { status, act, go } = feed;
  const [idea, setIdea] = useState("");
  const caught = status.series.filter((one) => status.episodes.some((film) => film.series === one.id && (film.chosen || film.rating === "like")));
  const own = async (text) => {
    const answer = await act("intro", { own: text });
    if (answer?.series) go("feed", "series", answer.series);
  };
  return [
    h("h2", { key: "t" }, tx(caught.length ? "overTitle" : "overNone")),
    h("p", { key: "p" }, tx(caught.length ? "overText" : "overNoneText")),
    caught.length > 0 && h("div", { key: "list", class: "fd-over-list" }, caught.slice(-3).reverse().map((one) => h(Line, { key: one.id, picture: h(Still, { file: episodesOf(status, one.id).at(-1)?.still, look: one.look }), name: one.title, sub: stateOf(status, one.id), end: icon("next", 16), onClick: () => go("feed", "series", one.id) }))),
    h(Ask, { key: "own", label: tx("ownIdea"), hint: tx("ownIdeaHint"), sent: tx("ownShoot"), value: idea, onInput: setIdea, onSend: own }),
    btn(tx("fiveMore"), () => act("more"), { key: "more", class: "k-btn fd-white", icon: diceSign(17) }),
  ];
}

/** A series in a word: what is with its next episode. */
export function stateOf(status, id) {
  const next = nextOf(status, id);
  const fresh = status.episodes.some((one) => one.series === id && one.file && !one.seen);
  if (fresh) return tx("stateFresh");
  if (next.state === "ask" || next.state === "model") return next.last ? tx("stateAt", { n: next.last.n, of: Math.ceil(next.last.n / status.season) * status.season }) : tx("stateNone");
  return tx({ shooting: "stateShooting", queued: "stateQueued", night: "stateNight", failed: "stateFailed", season: "stateSeason", choice: "stateChoice" }[next.state], { n: next.n });
}

/** The slot after the last episode of a series. */
export function WaitNext({ feed, id, back }) {
  const { status, act, go } = feed;
  const [wish, setWish] = useState("");
  const own = seriesOf(status, id);
  const next = nextOf(status, id);
  const { n, last } = next;
  const camera = status.lanes.shoot;
  const shoot = () => act("next", { series: id, ...(wish.trim() ? { wish: wish.trim() } : {}) });
  const white = (label, onClick) => btn(label, onClick, { key: "b", class: "k-btn fd-white" });
  const title = (name) => h("h2", { key: "t" }, tx(name, { n }));
  const inside = () => {
    if (next.state === "shooting") return h(Making, { feed, camera });
    if (next.state === "choice") return [title("episodeN"), h("p", { key: "p" }, tx("nextAfterChoice", { n: last.n })), white(tx("toFork"), back)];
    if (next.state === "queued") return [h("i", { key: "s", class: "fd-spin is-big" }), title("nextQueued"), camera && h("p", { key: "p" }, tx("nextBusy", { what: seriesOf(status, camera.series)?.title ?? camera.title }))];
    if (next.state === "night") return [title("nextNight"), h("p", { key: "p" }, tx("nextNightText")), white(tx("shootNow"), shoot)];
    if (next.state === "failed") return [title("nextFailed"), next.text && h("p", { key: "p" }, next.text), white(tx("again"), shoot)];
    if (next.state === "model") return [title("episodeN"), h("p", { key: "p" }, tx("nextNeedsModel")), white(tx("connect"), () => go("character", "brain"))];
    if (next.state === "season") {
      const { right, total } = scoreOf(status, id);
      return [title("seasonOver"), total > 0 && h("p", { key: "g", class: "fd-score-big" }, tx("guessed", { right, total })), h("p", { key: "p" }, tx("seasonText")), white(tx("seasonNext"), shoot)];
    }
    const picked = last?.chosen && last.choice?.[last.chosen]?.title;
    return [
      title("episodeN"),
      h("p", { key: "p" }, picked ? tx("nextPicked", { title: picked }) : (own?.pitch ?? "")),
      h("textarea", { key: "w", rows: 2, value: wish, maxLength: 600, "aria-label": tx("wishLabel"), placeholder: own?.wish || tx("wishHint"), onInput: (event) => setWish(event.target.value) }),
      white(tx("shootNext", { n }), shoot),
    ];
  };
  return h("div", { class: "fd-wait" }, h(Still, { file: last?.still, look: own?.look, class: "fd-wait-back" }), h("div", { class: "fd-wait-in" }, inside()));
}
