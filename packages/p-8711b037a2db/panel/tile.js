// «Лента» on the desk: a poster of what waits for the person, a press opens the page at it.
import { h } from "preact";
import sdk, { useTask } from "@duowave/panel-sdk";
import { Still, lookPicture, names, playSign, tx } from "./base.js";
import { nextOf, seriesOf, useFeed } from "./feed.js";

/** The tile's size on the desk. A panel before 0.43 has it without a name, and a named import of what it has not does not load at all. */
const useBox = sdk.useTileBox ?? (() => null);

/** The looks an empty tile is dressed in. */
const INVITES = ["toon", "night", "ink"];

/** What the tile is about now: a film nobody has watched, a fork that waits, a film being shot, else the last film. */
export function newsOf(status) {
  const films = status.episodes.filter((one) => one.file);
  const film = (one, sub) => ({ kind: "film", film: one, title: one.title, about: one.logline, sub, to: ["watch", one.id] });
  const fresh = films.find((one) => !one.seen);
  if (fresh) return film(fresh, tx(fresh.n > 1 ? "tileEpisode" : "tileTrial", { n: fresh.n }));
  const camera = status.lanes.shoot;
  const own = camera && seriesOf(status, camera.series);
  if (own) return { kind: "shooting", look: own.look, title: own.title, about: own.pitch, sub: tx("tileShooting"), task: camera.task, to: camera.n > 1 ? ["series", own.id] : [] };
  const fork = [...films].reverse().find((one) => one.choice && !one.chosen && nextOf(status, one.series).state === "choice");
  if (fork) return film(fork, tx("tileFork"));
  const last = films.at(-1);
  return last ? film(last, tx("tileLast", { n: last.n })) : null;
}

export function Tile() {
  const feed = useFeed();
  const box = useBox();
  const { status, go } = feed;
  const news = status?.introduced ? newsOf(status) : null;
  const { task } = useTask(news?.task ?? "—");
  const percent = news?.kind === "shooting" && task?.percent ? tx("percent", { n: Math.round(task.percent) }) : null;
  const name = news?.title ?? tx("tileStart");
  const sub = news && [news.sub, percent].filter(Boolean).join(" ");
  return h(
    "button",
    { type: "button", class: names("fd-tile", `is-${box?.size ?? "free"}`, !news && "is-first"), onClick: () => go("feed", ...(news?.to ?? [])), "aria-label": [name, sub].filter(Boolean).join(". ") },
    h(
      "span",
      { class: "fd-tile-pic" },
      news ? h(Still, { file: news.film?.still, look: news.look ?? news.film?.look }) : INVITES.map((look) => h("img", { key: look, src: lookPicture(look), alt: "", draggable: false })),
      news && h("span", { class: "fd-tile-play" }, news.kind === "film" ? playSign(18) : h("i", { class: "fd-spin" })),
    ),
    // Nothing is said before the program has answered: a tile that changes its mind blinks.
    status && h("span", { class: "fd-tile-foot" }, h("b", null, name), sub && h("small", null, sub), news?.about && h("span", null, news.about)),
  );
}
