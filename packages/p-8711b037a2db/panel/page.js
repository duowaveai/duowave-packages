// The page: the reel with what stands beside it and over it, the list of series, the settings.
import { h } from "preact";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import sdk, { askRights } from "@duowave/panel-sdk";
import { PAGE, Still, btn, diceSign, dotsSign, icon, names, signBtn, tx, useHidden, useNow, useSize } from "./base.js";
import { beforeOf, episodesOf, seriesOf, useAwaited, useFeed, useRights, wentOn } from "./feed.js";
import { Film, letThemSound, soundBtn } from "./film.js";
import { useSaid } from "./said.js";
import { Fork } from "./fork.js";
import { Mine, begunOf, dropSeries } from "./mine.js";
import { Ask, Line, Pane } from "./pane.js";
import { Reel } from "./reel.js";
import { Settings } from "./settings.js";
import { Share } from "./share.js";
import { About, Acts, Path, Recall, Trials } from "./sides.js";
import { Readers } from "./voices.js";
import { WaitForYou, WaitNext, stateOf } from "./wait.js";

/** The slot at the end of a reel, where there is no film yet. */
const WAIT = "wait";
/** The page as it was left, for as long as the window lives: the reel of «Для вас» and of each series. */
const left = new Map();

/** Where a reel opens: what was not watched to its end, else the first film nobody has seen, else what comes. */
function opens(status, films, id) {
  const watching = films.find((one) => one.id === status.watching);
  if (watching && !watching.ended && !watching.chosen) return watching.id;
  const fresh = films.find((one) => one.file && !one.seen);
  if (fresh) return fresh.id;
  const last = films.at(-1);
  const busy = status.lanes.shoot || (!id && !status.trials.over);
  return last?.choice && !last.chosen && !busy ? last.id : WAIT;
}

export function Page() {
  const feed = useFeed({ page: true });
  const { status, problem, setProblem, place, go, act, mark, tasks } = feed;
  const [access, setAccess] = useRights();
  const root = useRef(null);
  const size = useSize(root);
  const layout = !size || size.width >= 940 ? "is-wide" : size.width >= 640 ? "is-middle" : "is-narrow";
  const [pane, setPane] = useState(null);
  const [said, setSaid] = useState(null);
  const wait = useAwaited(tasks, setProblem);
  const allowed = access && access.pending === 0;
  // The first time the feed begins by itself, once it may write and speak: no questions before the first film.
  const opened = useRef(false);
  useEffect(() => {
    if (!allowed || opened.current) return;
    opened.current = true;
    act("open");
  }, [allowed]);
  const text = problem ?? said;
  useEffect(() => {
    if (!text) return undefined;
    const timer = setTimeout(() => (setSaid(null), setProblem(null)), problem ? 7000 : 3200);
    return () => clearTimeout(timer);
  }, [text]);

  const inner = !status || !access ? h("div", { class: "fd-first" }, problem ? h("p", null, tx("noAnswer", { problem })) : h("i", { class: "fd-spin is-big" })) : !allowed ? h(Allow, { access, onAsked: setAccess, failed: setProblem }) : h(Screens, { feed, layout, pane, setPane, wait, say: setSaid });
  return h(
    "div",
    { ref: root, class: names("fd", layout), onClickCapture: letThemSound },
    inner,
    status && text && h("p", { class: names("fd-toast", problem && "is-warn"), role: "status" }, text),
  );
}

/** What the app asks for, by the panel's words, before it does anything. */
function Allow({ access, onAsked, failed }) {
  const words = access.asked.filter((one) => !one.allowed).map((one) => one.words);
  return h(
    "div",
    { class: "fd-first" },
    h("div", { class: "fd-allow" }, h("h2", null, tx("allowTitle")), h("p", null, tx("allowText")), h("ul", null, words.map((one) => h("li", { key: one }, icon("check", 16), one))), btn(tx("allow"), () => askRights().then(onAsked, (error) => failed(error.message)), { kind: "dark" })),
  );
}

function Screens({ feed, layout, pane, setPane, wait, say }) {
  const narrow = layout === "is-narrow";
  const { status, place, go, act, mark } = feed;
  const { tab, item } = place;
  // The settings and the list of series lie over the reel: its films stay where they were.
  const over = tab === "settings" || tab === "mine" ? tab : null;
  const was = useRef({ tab: null, item: null });
  if (!over) was.current = { tab, item };
  const now = was.current;
  const series = now.tab === "series" ? seriesOf(status, now.item) : null;
  const id = series?.id ?? null;
  const films = useMemo(() => (id ? episodesOf(status, id) : status.episodes.filter((one) => one.file)), [status, id]);
  const keys = [...films.map((one) => one.id), WAIT];
  const which = id ?? "";
  const [at, setAt] = useState(null); // { which, key, i }
  const reel = useRef(null);
  // The place on the screen goes by its film. Where a film was waited for, the film that has come stands now.
  const key = at?.which === which ? at.key : left.get(which) ?? null;
  let i = at?.which === which && key === WAIT ? Math.min(at.i, keys.length - 1) : keys.indexOf(key);
  if (at?.which === which && i < 0) i = Math.min(at.i, keys.length - 1);
  if (i < 0) i = keys.indexOf(opens(status, films, id));
  const put = (next) => {
    left.set(which, keys[next]);
    setAt({ which, key: keys[next], i: next });
  };
  useEffect(() => {
    if (at?.which !== which || at.key !== keys[i] || at.i !== i) put(i);
  }, [which, keys[i], i]);
  // An address of a film: «Серия готова» leads here, the tile too.
  useEffect(() => {
    if (now.tab !== "watch" || !now.item) return;
    const there = keys.indexOf(now.item);
    if (there >= 0) put(there);
  }, [now.tab, now.item]);

  const episode = films[i] ?? null;
  const open = (one) => {
    setPane(null);
    const there = keys.indexOf(one);
    if (there >= 0) put(there);
    else go(PAGE, "watch", one);
  };
  const toWait = () => put(keys.length - 1);
  const sign = (film) => (what, other = film) => {
    if (!other) return;
    if (what === "seen") mark(other.id, { seen: true });
    if (what === "ended") mark(other.id, { ended: true });
    feed.api.call("sign", { id: other.id, what }).catch(() => {});
  };
  const choose = (film) => async (side) => {
    mark(film.id, { chosen: side });
    const answer = await act("choose", { id: film.id, value: side });
    if (answer?.then === "past") say(tx("choicePast"));
  };
  const hidden = useHidden();
  const paused = !!over || ["who", "share"].includes(pane) || hidden;
  // What is said aloud is about the film on the screen, and does with it what a hand does.
  const lead = useRef(null);
  const [goes, setGoes] = useState(null);
  const shows = !over && episode?.file ? episode.id : null;
  useSaid(feed, { film: shows, series: id, first: i <= 0, last: i >= films.length - 1, plays: !!shows && !!goes?.plays, ended: !!shows && !!goes?.ended }, hidden, (what) => {
    if (over) return;
    setPane(null);
    if (what === "next" || what === "back") reel.current?.step(what === "next" ? 1 : -1);
    else lead.current?.[what]?.();
  });
  const again = () => (setPane(null), say(tx("voicingAgain")));

  // The light around the film is the film's own: its picture, a few points wide, spread over the page by the style.
  const light = useRef(null);
  const glow = (film) => {
    const paper = light.current?.getContext("2d");
    if (!paper || !film.videoWidth) return;
    const other = light.current.dataset.of !== film.src;
    light.current.dataset.of = film.src;
    paper.globalAlpha = other ? 0.5 : 0.14;
    paper.drawImage(film, 0, 0, light.current.width, light.current.height);
  };
  const slot = (n, { current, near }) => {
    const film = films[n] ?? null;
    const waiting = n === keys.length - 1;
    const before = film && beforeOf(status, film);
    const mine = before?.chosen && film.branchTimes && film.wrong ? film.branchTimes[before.chosen === film.wrong ? "wrong" : "right"] : null;
    return h(Film, { episode: film?.file ? film : null, current, held: paused, near, mine, glow, lead, goes: setGoes, tell: sign(film) }, ({ fork, sound, muted }) => [
      waiting && (id ? h(WaitNext, { key: "wait", feed, id, back: () => put(keys.length - 2) }) : h(WaitForYou, { key: "wait", feed, open })),
      film && !film.file && h("div", { key: "gone", class: "fd-wait" }, h(Still, { file: film.still, look: film.look, class: "fd-wait-back" }), h("div", { class: "fd-wait-in" }, h("h2", null, tx("episodeN", { n: film.n })), film.logline && h("p", null, film.logline), film.chosen && h("p", null, tx("youChose", { title: film.choice[film.chosen].title })), h("p", { class: "is-soft" }, tx("playerArchived")))),
      film?.file && h("div", { key: "foot", class: "fd-foot" }, h("h2", null, id ? (film.name ?? film.title) : film.title), h("p", null, film.n > 1 || id ? tx("episodeOf", { n: film.n, of: Math.ceil(film.n / status.season) * status.season }) : seriesOf(status, film.series)?.genre), id && current && h(Recall, { status, episode: film })),
      film?.file && film.choice && h(Fork, { key: "fork", feed, episode: film, shown: fork, current, choose: choose(film), onward: () => reel.current?.step(1) }),
      film?.file && narrow && h("div", { key: "rail", class: "fd-rail-in" }, h(Acts, { feed, episode: film, pane: setPane, round: true }), soundBtn(muted, sound)),
      film?.file && !narrow && h("div", { key: "corner", class: "fd-corner" }, soundBtn(muted, sound)),
    ]);
  };

  const title = series?.title ?? tx("forYou");
  const side = id ? h(Path, { feed, id, now: episode?.id ?? WAIT, open, wait: () => (setPane(null), toWait()) }) : h(Trials, { feed, now: episode?.id ?? WAIT, open, wait: () => (setPane(null), toWait()) });
  const panes = {
    list: () => h(Pane, { title: tx("whatToWatch"), at: "start", onClose: () => setPane(null) }, h(Watch, { feed, id, onDone: () => setPane(null) }), layout !== "is-wide" && h("div", { class: "fd-pane-side" }, side)),
    more: () => h(Pane, { title: tx("more"), at: "end", onClose: () => setPane(null) }, h(More, { feed, episode, series, setPane })),
    who: () => episode && h(Pane, { title: tx("whoTitle"), at: "right", wide: true, onClose: () => setPane(null) }, h(Readers, { feed, episode, onAgain: again })),
    share: () => episode && h(Pane, { title: tx("share"), at: "right", wide: true, onClose: () => setPane(null) }, h(Share, { feed, episode, wait, say, onAgain: again })),
  };
  // The keys are heard by the whole window: a film that has gone aside takes the focus away with it.
  const keyed = useNow((event) => {
    const on = event.target;
    if (over || pane || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || /^(input|textarea|select)$/i.test(on.tagName)) return;
    const by = { ArrowDown: 1, PageDown: 1, j: 1, ArrowUp: -1, PageUp: -1, k: -1 }[event.key];
    if (by) return event.preventDefault(), reel.current?.step(by);
    // The rest is for the film (hands.js), which hears it itself while it has the focus.
    const hand = on === document.body && document.querySelector(".fd-slot:not([inert]) .fd-film-hand:not([hidden])");
    if (!hand) return;
    if (event.key === " ") hand.click();
    else if (hand.dispatchEvent(new KeyboardEvent("keydown", { key: event.key, cancelable: true }))) return;
    event.preventDefault();
  });
  useEffect(() => {
    const hear = (event) => keyed.current(event);
    document.addEventListener("keydown", hear);
    return () => document.removeEventListener("keydown", hear);
  }, []);
  return [
    h(
      "div",
      { key: "watch", class: "fd-watch", inert: !!over, "aria-hidden": !!over },
      h("div", { class: names("fd-amb", episode?.file && "is-film") }, h("canvas", { ref: light, width: 9, height: 16 }), h(Still, { key: episode?.id ?? WAIT, look: episode?.look ?? (series ?? seriesOf(status, status.lanes.shoot?.series))?.look })),
      h("div", { class: "fd-top" }, h("button", { type: "button", class: "fd-switch", "aria-expanded": pane === "list", onClick: () => setPane("list") }, h("b", null, title), icon("down", 16)), signBtn(dotsSign(20), tx("more"), () => setPane("more"), { class: "fd-dots", "aria-expanded": pane === "more" })),
      h("aside", { class: "fd-left" }, side),
      h("div", { class: "fd-mid" }, h(Reel, { keys: keys.map((one) => `${which}/${one}`), at: i, onAt: put, place: slot, control: reel })),
      h("aside", { class: "fd-right" }, episode?.file && !narrow && h(About, { key: episode.id, feed, episode, pane: setPane, inSeries: !!id })),
    ),
    over === "settings" && h(Settings, { key: "settings", feed, onBack: () => go(PAGE, now.tab ?? undefined, now.item ?? undefined) }),
    over === "mine" && h(Mine, { key: "mine", feed, onBack: () => go(PAGE, now.tab ?? undefined, now.item ?? undefined) }),
    pane && panes[pane]?.(),
  ];
}

/** «Для вас» and the series: what the reel shows. */
function Watch({ feed, id, onDone }) {
  const { status, go, act } = feed;
  const [idea, setIdea] = useState("");
  const begun = begunOf(status);
  const to = (...where) => (onDone(), go(PAGE, ...where));
  const own = async (text) => {
    const answer = await act("intro", { own: text });
    if (answer?.series) to("series", answer.series);
  };
  return [
    h(Line, { key: "you", picture: h("i", { class: "fd-still" }, diceSign(20)), name: tx("forYou"), sub: tx("forYouSub"), now: !id, onClick: () => to() }),
    begun.slice(0, 5).map((one) => h(Line, { key: one.id, picture: h(Still, { file: episodesOf(status, one.id).at(-1)?.still, look: one.look }), name: one.title, sub: stateOf(status, one.id), now: one.id === id, onClick: () => to("series", one.id) })),
    h(Line, { key: "mine", plain: true, picture: icon("grid", 18), name: tx("mine"), onClick: () => to("mine") }),
    h(Ask, { key: "own", label: tx("ownIdea"), hint: tx("ownIdeaHint"), sent: tx("ownShoot"), value: idea, onInput: setIdea, onSend: own }),
  ];
}

/** «···»: what is done with the film on the screen and where the rest of the page is. */
function More({ feed, episode, series, setPane }) {
  const { go } = feed;
  const one = (name, label, onClick) => h(Line, { key: name, plain: true, picture: icon(name, 18), name: label, onClick });
  const to = (...where) => () => (setPane(null), go(PAGE, ...where));
  return [
    episode?.file && one("voice", tx("whoTitle"), () => setPane("who")),
    episode?.file && one("share", tx("share"), () => setPane("share")),
    one("grid", tx("mine"), to("mine")),
    typeof sdk.openPlaces === "function" && one("menu", tx("whereMenu"), () => (setPane(null), sdk.openPlaces())),
    one("gear", tx("settings"), to("settings")),
    series && one("bin", tx("dropSeries"), async () => (setPane(null), (await dropSeries(feed, series)) && go(PAGE))),
  ];
}
