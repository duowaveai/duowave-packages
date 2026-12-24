// What the window knows and does: the state of the feed from its program, the works that go on, and the calls.
import { useEffect, useRef, useState } from "preact/hooks";
import { rights, useApi, useLocale, usePanelState, useTask } from "@duowave/panel-sdk";
import { ID, atHand, tx } from "./base.js";

/** The state of the feed. `page`: somebody has the page before them, and is not told by voice what they see here. */
export function useFeed({ page = false } = {}) {
  const program = useApi(ID);
  // This device may speak another language than the home: the program answers in the window's.
  const tongue = useLocale();
  const api = { ...program, call: (name, input) => program.call(name, { ...input, tongue }) };
  const place = usePanelState();
  const { tasks } = useTask();
  const [status, setStatus] = useState(null);
  const [problem, setProblem] = useState(null);
  const turn = useRef(0);
  const take = (answer, mine) => {
    // The answers may come in another order than they were asked for: the last one asked is the one that counts.
    if (mine !== turn.current) return;
    setStatus(answer);
    setProblem(null);
  };
  const reload = () => {
    const mine = ++turn.current;
    return api.call("status", { page: page && atHand() }).then((answer) => take(answer, mine), (error) => mine === turn.current && setProblem(error.message));
  };
  // Every change of a work of the app is a reason to look: a film has come, a file is ready.
  const works = (tasks ?? []).map((one) => `${one.id}:${one.state}`).join();
  useEffect(() => void reload(), [place.version, works, tongue]);
  /** A call that changes something: its answer, and the state after it. A refusal goes to `failed`. */
  const act = async (call, input, failed = setProblem) => {
    try {
      const answer = await api.call(call, input);
      if (answer?.series && answer?.trials) take(answer, ++turn.current);
      else await reload();
      return answer;
    } catch (error) {
      failed(error.message);
      return null;
    }
  };
  /** What a person has just done is seen at once: the program says the same a moment later. */
  const mark = (id, change) => setStatus((now) => now && { ...now, episodes: now.episodes.map((one) => (one.id === id ? { ...one, ...change } : one)) });
  return { api, place, go: place.go, tasks: tasks ?? [], status, problem, setProblem, reload, act, mark };
}

/** What the app still has to be allowed, by the panel's own list. */
export function useRights() {
  const [access, setAccess] = useState(null);
  const load = () => rights().then(setAccess, () => setAccess({ asked: [], pending: 0 }));
  useEffect(() => void load(), []);
  return [access, setAccess];
}
export const waitsFor = (access, right) => !!access?.asked?.some((one) => one.right === right && !one.allowed);

/** Works begun from this window: what each gives when it is done. Returns the way to wait for one by its id. */
export function useAwaited(tasks, failed) {
  const waited = useRef(new Map());
  const ends = tasks.filter((one) => waited.current.has(one.id) && one.state !== "running");
  const key = ends.map((one) => one.id).join();
  useEffect(() => {
    for (const one of ends) {
      const done = waited.current.get(one.id);
      waited.current.delete(one.id);
      if (one.state === "done") done(one.result ?? {});
      else if (one.state !== "cancelled") failed(one.error || tx("failedWork"));
    }
  }, [key]);
  return (id, done) => void waited.current.set(id, done);
}

// ——— What follows from the state ———

export const seriesOf = (status, id) => status.series.find((one) => one.id === id) ?? null;
export const episodesOf = (status, id) => status.episodes.filter((one) => one.series === id).sort((a, b) => a.n - b.n);
/** The episode before this one: whose fork it answers. */
export const beforeOf = (status, episode) => status.episodes.find((one) => one.id === episode?.after?.id) ?? null;
/** Whether the way chosen at a fork was the right one: the next episode knows it. Null: nobody knows yet. */
export function guessed(status, episode) {
  if (!episode?.choice || !episode.chosen) return null;
  const next = status.episodes.find((one) => one.after?.id === episode.id);
  return next?.wrong ? episode.chosen !== next.wrong : null;
}
export function scoreOf(status, id) {
  const known = episodesOf(status, id).map((one) => guessed(status, one)).filter((one) => one !== null);
  return { right: known.filter(Boolean).length, total: known.length };
}

/**
 * What is with the episode after the last one of a series, `state`:
 * `choice`, it waits for a choice at the fork; `film`, it is there already; `shooting`; `queued`, the camera is busy with
 * another one; `night`, by morning; `failed`; `season`, the last one ended a season; `model`, nobody to write it; `ask`, it
 * is shot when it is asked for.
 */
export function nextOf(status, id) {
  const own = seriesOf(status, id);
  const list = episodesOf(status, id);
  const last = list.at(-1) ?? null;
  const n = (last?.n ?? 0) + 1;
  const camera = status.lanes?.shoot;
  const wanted = status.queue.find((one) => one.series === id);
  if (camera?.kind === "shoot" && camera.series === id) return { state: "shooting", n, last, task: camera.task };
  if (own?.failed) return { state: "failed", n, last, text: own.failed.text };
  if (wanted) return { state: wanted.by === "night" ? "night" : "queued", n, last };
  if (last && last.n % status.season === 0) return { state: "season", n, last };
  if (last?.choice && !last.chosen) return { state: "choice", n, last };
  // The first episode of a story of ours is written already; whatever follows is written by a model.
  if (status.brain !== "ready" && (last || !own?.story)) return { state: "model", n, last };
  return { state: "ask", n, last };
}
/** Whether the story has gone on after an episode: its fork is behind then. */
export const wentOn = (status, episode) => status.episodes.some((one) => one.series === episode.series && one.n > episode.n);
