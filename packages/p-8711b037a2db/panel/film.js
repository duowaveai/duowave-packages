// The film: one element that plays, its hands, its line, its sound.
import { h } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { atHand, icon, names, playSign, seen, signBtn, tx, useAddress, useNow } from "./base.js";
import { FAST, filmTime, hands } from "./hands.js";

/** Without a sound in one film, without it in the next: the person's own word. */
let quiet = false;
/** The elements that play; they live as long as the page. */
const films = new Set();
let touched = false;
/**
 * A browser lets a film sound after a person has touched the page, and Safari asks for a touch of every element: being
 * loaded in the moment of a press is enough. Called at every press, it does its work once.
 */
export function letThemSound() {
  if (touched) return;
  touched = true;
  for (const one of films) if (one.paused) one.load();
}

/** So long a film has to go before it counts as watched, and this share of the way to its fork before it is not «skipped». */
const SEEN_MS = 1200;
const WATCHED = 0.5;

/**
 * `episode` may be another one at any time, or none: the element stays. `current`: it is the one before the person;
 * `held`: something lies over it and it waits. `tell(what)` hears the signs: seen, ended, again, skipped. `glow(film)`
 * gets the element some four times a second while it plays. `lead`, a ref, holds what may be done with the film that is
 * current, by the names of engine/remote.mjs; `goes({ plays, ended })` hears how it goes. `children` is a function of
 * `{ time, length, playing, fork }`: what stands over the film.
 */
export function Film({ episode, current, held, near, mine, tell, glow, lead, goes, children }) {
  const film = useRef(null);
  const hand = useRef(null);
  const line = useRef(null);
  const rail = useRef(null);
  const done = useRef(null);
  const knob = useRef(null);
  const told = useRef(null);
  const src = useAddress(episode?.file);
  const poster = useAddress(episode?.still);
  const [mode, setMode] = useState(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(quiet);
  const [length, setLength] = useState(0);
  const [time, setTime] = useState(0);
  const [kept, setKept] = useState(false); // the browser has kept the sound back
  const [broken, setBroken] = useState(false);
  const went = useRef(true); // whether it went on when it was held
  const over = useRef(false); // it has come to its end since it was put here
  const keptNow = useNow(kept);
  const say = useNow(tell);
  const how = useNow(goes);

  useEffect(() => {
    const one = film.current;
    films.add(one);
    // Sixty times a second and not through the state: the line goes evenly and nothing else is drawn anew.
    const paint = (at, all) => {
      const share = all ? Math.min(1, at / all) : 0;
      done.current.style.transform = `scaleX(${share})`;
      knob.current.style.left = `${share * 100}%`;
      const text = `${filmTime(at)} / ${filmTime(all)}`;
      if (told.current.textContent === text) return;
      told.current.textContent = text;
      line.current.setAttribute("aria-valuenow", String(Math.round(at)));
      line.current.setAttribute("aria-valuetext", text);
    };
    const off = hands({ film: one, hand: hand.current, line: line.current, rail: rail.current, paint, used: () => keptNow.current && (unmute(), true) }, (next, on) => {
      setMode(next);
      if (on !== undefined) setPlaying(on);
    });
    return () => {
      off();
      films.delete(one);
    };
  }, []);

  const start = () => {
    const one = film.current;
    if (one.ended) one.currentTime = 0;
    one.muted = quiet;
    one.play().catch((error) => {
      if (error.name !== "NotAllowedError" || one.muted) return;
      one.muted = true;
      setKept(true);
      one.play().catch(() => {});
    });
  };
  const unmute = () => {
    quiet = false;
    setKept(false);
    film.current.muted = false;
    if (film.current.paused) start();
  };
  const sound = () => {
    if (keptNow.current) return unmute();
    quiet = !film.current.muted;
    film.current.muted = quiet;
  };

  useEffect(() => {
    over.current = false;
    went.current = true;
    setTime(0);
    setLength(0);
    setKept(false);
    setBroken(false);
  }, [src]);
  useEffect(() => {
    if (!src || !current) return undefined;
    // A film that came by itself waits for a press when nobody has been here for a while.
    went.current = atHand();
    if (!held && went.current) start();
    return () => film.current?.pause();
  }, [src, current]);
  useEffect(() => {
    if (!src || !current) return;
    if (held) {
      went.current = !film.current.paused;
      film.current.pause();
    } else if (went.current) start();
  }, [held]);

  // What it was for the person. A film passed by before it has said anything was passed by.
  useEffect(() => {
    if (!current || !playing || !episode || episode.seen) return undefined;
    const timer = setTimeout(() => say.current("seen"), SEEN_MS);
    return () => clearTimeout(timer);
  }, [current, playing, episode?.id]);
  const far = useNow({ time, length, episode });
  useEffect(() => {
    if (!current || !episode) return undefined;
    return () => {
      const { time: at, length: all, episode: one } = far.current;
      if (one?.id !== episode.id || one.ended || one.chosen || over.current) return;
      if (at < (one.choiceAt ?? all ?? 0) * WATCHED || !all) say.current("skipped", episode);
    };
  }, [current, episode?.id]);

  // What is said aloud does with the film what a hand does.
  useEffect(() => {
    if (!current || !lead) return undefined;
    const one = film.current;
    const hands = !src
      ? null
      : {
          play: () => one.paused && start(),
          pause: () => one.pause(),
          again: () => ((one.currentTime = 0), start()),
          mute: () => (one.muted = quiet = true),
          sound: () => {
            const went = !one.paused;
            quiet = false;
            setKept(false);
            one.muted = false;
            // A browser that has not been touched stops a film that begins to sound: it goes on as it went before.
            setTimeout(() => went && one.paused && start(), 120);
          },
        };
    lead.current = hands;
    // The film that comes may have taken the place already.
    return () => {
      if (lead.current === hands) lead.current = null;
    };
  }, [current, src]);
  useEffect(() => {
    if (current) how.current?.({ plays: playing, ended: !playing && over.current });
  }, [current, playing, src]);

  const fork = !!episode?.choiceAt && time >= episode.choiceAt - 0.1;
  const name = tx(playing ? "playerPause" : "playerPlay");
  const cover = !episode || !src || (time === 0 && !playing);
  // A film goes from the left to the right in every language.
  return h(
    "div",
    { class: names("fd-screen fd-film", mode ? `is-${mode}` : playing || !src ? "" : "is-paused", fork && "is-fork", !episode && "is-empty"), dir: "ltr" },
    h("video", {
      ref: film,
      // A phone shows nothing of a film before it is started, unless it is asked for a moment of it.
      src: src ? `${src}#t=0.001` : undefined,
      playsInline: true,
      disablePictureInPicture: true,
      preload: near ? "auto" : "metadata",
      hidden: !episode,
      onPlay: (event) => {
        setPlaying(true);
        if (over.current && event.target.currentTime < 1) (over.current = false), say.current("again");
      },
      onPause: () => setPlaying(false),
      onEnded: () => {
        over.current = true;
        say.current("ended");
      },
      onVolumeChange: (event) => setMuted(event.target.muted),
      onLoadedMetadata: (event) => setLength(event.target.duration),
      onLoadedData: (event) => current && glow(event.target),
      onTimeUpdate: (event) => {
        setTime(event.target.currentTime);
        if (!current) return;
        glow(event.target);
        if (!event.target.paused) seen();
      },
      onError: () => src && setBroken(true),
    }),
    cover && poster && h("img", { class: "fd-film-cover", src: poster, alt: "" }),
    h("button", { type: "button", ref: hand, class: "fd-film-hand", "aria-label": name, hidden: !episode }, h("span", { class: "fd-film-sign" }, playSign(26))),
    broken && h("p", { class: "fd-film-broken" }, tx("playerBroken")),
    mine && time >= mine[0] && time <= mine[1] && h("div", { class: "fd-mine" }, tx("playerMine")),
    h("div", { class: "fd-film-fast", "aria-hidden": "true" }, `${FAST}×`, h("span", null, playSign(10), playSign(10))),
    h("div", { ref: told, class: "fd-film-time", "aria-hidden": "true" }),
    kept && h("button", { type: "button", class: "fd-film-kept", onClick: unmute }, icon("mute", 17), tx("playerUnmute")),
    h("div", { class: "fd-film-over", dir: document.documentElement.dir || "ltr" }, children({ time, length, playing, fork, sound, muted: muted || kept })),
    h(
      "div",
      { ref: line, class: "fd-film-line", role: "slider", tabIndex: episode ? 0 : -1, "aria-label": tx("playerSeek"), "aria-valuemin": 0, "aria-valuemax": Math.round(length), hidden: !episode },
      h(
        "div",
        { ref: rail, class: "fd-film-rail" },
        h("div", { class: "fd-film-track" }, h("i", { ref: done, class: "fd-film-done" })),
        episode?.choiceAt > 0 && length > episode.choiceAt && h("i", { class: "fd-film-fork", style: { left: `${(episode.choiceAt / length) * 100}%` } }),
        h("i", { ref: knob, class: "fd-film-knob" }),
      ),
    ),
  );
}

export const soundBtn = (muted, onClick) => signBtn(icon(muted ? "mute" : "sound", 20), tx(muted ? "playerUnmute" : "playerMute"), onClick, { class: "fd-round fd-sound" });
