// The page and what is said aloud: it tells the program what a person has before them, and hears what they said to it
// (engine/remote.mjs). «Первый» and «нравится» are then about the film on the screen, «пауза» and «дальше» are done by it.
import { useEffect } from "preact/hooks";
import sdk from "@duowave/panel-sdk";
import { atHand, useNow } from "./base.js";

/** The name of this window among the open ones: a word is for one of them. */
const NAME = `p${Math.random().toString(36).slice(2, 10)}`;
/** The program forgets a page that has been silent for 45 s. */
const TELL_MS = 20_000;
/** A film that gives way to the next one stops and starts within a moment: it is told of once. */
const SETTLE_MS = 150;
/** An older panel has no such word, and then nothing is said to the page. */
const useWord = sdk.useWord ?? (() => {});

/** `shows`: what is on the screen, as Remote.here takes it. `lead(what)` does what was said, a name of ORDERS there. */
export function useSaid({ api, reload }, shows, hidden, lead) {
  const now = useNow(shows);
  const tell = useNow((gone) => api.call("here", gone ? { page: NAME, gone } : { page: NAME, ...now.current }).catch(() => {}));
  useEffect(() => {
    if (hidden) return void tell.current(true);
    const settled = setTimeout(() => atHand() && tell.current(), SETTLE_MS);
    const again = setInterval(() => atHand() && tell.current(), TELL_MS);
    return () => {
      clearTimeout(settled);
      clearInterval(again);
    };
  }, [hidden, JSON.stringify(shows)]);
  useEffect(() => () => void tell.current(true), []);
  useWord((word) => {
    const [what, page] = String(word).split(":");
    if (page !== NAME) return;
    // Something was changed by the words: a choice, a mark, a voice. It is seen at once.
    if (what === "look") reload();
    else lead(what);
  });
}
