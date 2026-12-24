// Voices: heard by a few words, chosen for the narrator, given to everybody in a story («Кто читает»).
import { h } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { Switch, useLocale } from "@duowave/panel-sdk";
import { btn, cap, icon, names, playSign, signBtn, stopSign, tx, useAddress } from "./base.js";
import { waitsFor } from "./feed.js";
import { Row } from "./rows.js";

/** Whether a voice can read a text in this language: the program says what each speaks, null is any (a voice of a cloud). */
export const speaks = (voice, lang) => !voice.language || !lang || voice.language === lang;

/** The voices of the home, read again when `key` changes. */
export function useVoices(api, key) {
  const [voices, setVoices] = useState(null);
  const load = () => api.call("voices").then(setVoices, (error) => setVoices([{ problem: error.message }]));
  useEffect(() => void load(), [key]);
  return { list: voices?.filter((one) => !one.problem) ?? null, problem: voices?.find((one) => one.problem)?.problem ?? null, load };
}

/**
 * A voice heard by a few words: one at a time, pressed again it falls silent. A voice of a cloud is not asked, it costs.
 * `play(key, { voice, text, lang })`, `key` is what sounds or is being made now, `sound` goes into the page.
 */
export function useSample(api) {
  const [now, setNow] = useState(null);
  const [problem, setProblem] = useState(null);
  const turn = useRef(0);
  const src = useAddress(now?.file);
  const play = (key, what) => {
    const mine = ++turn.current;
    setProblem(null);
    if (now?.key === key) return setNow(null);
    setNow({ key, file: null });
    api
      .call("sample", what)
      .then((answer) => turn.current === mine && setNow(answer?.file ? { key, file: answer.file } : null))
      .catch((error) => turn.current === mine && (setNow(null), setProblem(error.message)));
  };
  return { key: now?.key ?? null, problem, play, sound: src && h("audio", { key: src, src, ref: (sound) => sound?.paused && sound.play().catch(() => setNow(null)), onEnded: () => setNow(null), hidden: true }) };
}

/** The button that lets a voice be heard; at one of a cloud there is a sign only. */
function Hear({ sample, id, name, voice, text, lang }) {
  if (voice.kind !== "computer") return h("span", { class: "fd-hear is-still", title: tx("cloud") }, icon("voice", 15));
  const on = sample.key === id;
  return signBtn(on ? stopSign(15) : playSign(13), tx("whoHear", { name }), () => sample.play(id, { voice, text, lang }), { class: "fd-hear", "aria-pressed": on });
}

/** What there is to know of a voice beside its name. */
const about = (voice) => [voice.kind === "computer" ? tx("voiceHere") : voice.kind === "cloud" ? tx("cloud") : "ElevenLabs", !voice.publish && tx("voiceSelfOnly")].filter(Boolean).join(", ");

/** No voice here, or none of this language, and where to get one. */
export const NoVoice = ({ other, go, access }) =>
  waitsFor(access, "call:system/voice")
    ? h(Row, { name: tx("afterAllow") })
    : h(Row, { name: tx(other ? "voiceNoneLang" : "voiceNone"), end: btn(tx("voiceAdd"), () => go("character", "voice"), { small: true, kind: "dark" }) });

/** The narrator's voice out of those that speak the language of the stories: a press chooses it and lets it be heard. */
export function VoicePick({ voices, access, voice, onPick, lang, sample, go }) {
  const [more, setMore] = useState(false);
  if (!voices) return h(Row, { name: tx("whoLoading") });
  const able = voices.filter((one) => speaks(one, lang));
  if (!able.length) return h(NoVoice, { other: voices.length > 0, go, access });
  // Put in anew, the same voice may have a file of another name.
  const own = (one) => one.id === voice?.id || (one.kind === "computer" && voice?.kind === "computer" && one.shown === (voice.shown ?? voice.title));
  const current = able.find((one) => one.id === voice?.id) ?? able.find(own) ?? null;
  const gone = voice?.id && !voices.some(own);
  // The chosen one is always among the first.
  const first = !current || able.indexOf(current) < 4 ? able.slice(0, 4) : [current, ...able.slice(0, 3)];
  const shown = more || able.length <= 5 ? able : first;
  return [
    gone && h("p", { key: "gone", class: "fd-note is-warn" }, tx("voiceGone", { name: cap(voice.shown ?? voice.title ?? voice.id) })),
    h(
      "div",
      { key: "list", role: "radiogroup", "aria-label": tx("narrator"), class: "fd-voices" },
      shown.map((one) =>
        h(
          "div",
          { key: one.id, class: names("fd-voice", one === current && "is-on") },
          h("button", { type: "button", role: "radio", "aria-checked": one === current, onClick: () => (onPick(one), one.kind === "computer" && sample.key !== one.id && sample.play(one.id, { voice: one, lang })) }, h("b", null, one.shown ?? cap(one.title ?? one.id)), h("small", null, about(one))),
          h(Hear, { sample, id: one.id, name: one.shown, voice: one, lang }),
        ),
      ),
    ),
    shown.length < able.length && h("button", { key: "more", type: "button", class: "fd-text", onClick: () => setMore(true) }, icon("down", 16), tx("voiceMore", { count: able.length - shown.length })),
  ];
}

/** Which voices may read somebody of a story on their own: a tick at each. */
export function MayRead({ voices, status, onChange }) {
  const [more, setMore] = useState(false);
  const list = (voices ?? []).filter((one) => speaks(one, status.lang));
  if (list.length < 2) return null;
  const shown = more || list.length <= 5 ? list : list.slice(0, 5);
  return [
    shown.map((one) => h(Row, { key: one.id, name: one.shown, sub: about(one), end: h(Switch, { on: status.readers?.[one.id] ?? !!one.reads, label: one.shown, onChange: (may) => onChange({ readers: { [one.id]: may } }) }) })),
    shown.length < list.length && h("button", { key: "more", type: "button", class: "fd-text", onClick: () => setMore(true) }, icon("down", 16), tx("voiceMore", { count: list.length - shown.length })),
  ];
}

/** ElevenLabs by the home's key: the gateway keeps it, the app does not see it. */
export function Eleven({ api, connected, go, onConnected }) {
  const locale = useLocale();
  const [info, setInfo] = useState(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(null);
  useEffect(() => {
    if (connected) api.call("eleven").then(setInfo, (error) => setProblem(error.message));
  }, [connected]);
  const check = async () => {
    setBusy(true);
    setProblem(null);
    try {
      const next = await api.call("eleven");
      setInfo(next);
      if (!next?.connected || next.problem) setProblem(next?.problem ?? tx("elevenNoKey"));
      else await onConnected(next.voices ?? []);
    } catch (error) {
      setProblem(error.message);
    }
    setBusy(false);
  };
  if (connected || info?.connected) {
    const balance = info?.balance;
    const left = balance?.limit ? Math.max(0, balance.limit - balance.used) : null;
    const sub = problem ?? info?.problem ?? (left === null ? tx("elevenOn") : tx("elevenLeft", { count: left, left: left.toLocaleString(locale), limit: balance.limit.toLocaleString(locale) }));
    return h(Row, { name: tx("elevenTitle"), sub });
  }
  return h(Row, { name: tx("elevenTitle"), sub: problem ?? tx("elevenAbout"), wide: true, end: [btn(tx("elevenKey"), () => go("character", "voice"), { key: "key", small: true, kind: "outline" }), btn(tx(busy ? "elevenChecking" : "elevenCheck"), check, { key: "check", small: true, kind: "ghost", disabled: busy })] });
}

/** Somebody of an episode with the voice they have; opened, there are others that would suit, each heard by their words. */
function Reader({ row, lang, narrator, sample, open, onOpen, onPick, go }) {
  const [more, setMore] = useState(false);
  const person = row.role !== "narrator";
  // One more is not worth a button.
  const shown = more || row.others.length <= 4 ? row.others : row.others.slice(0, 3);
  // The narrator may read somebody too, when the person wants it so.
  const asNarrator = person && narrator && row.voice.shown !== narrator.shown;
  const hear = (voice, name) => h(Hear, { sample, id: `${row.role}|${voice.shown}|${voice.id}`, name, voice, text: row.words, lang });
  return h(
    "li",
    { class: names("fd-reader", open && "is-open") },
    h(
      "div",
      { class: "fd-reader-row" },
      hear(row.voice, row.name),
      h("span", null, h("b", null, row.name), h("small", null, [row.voice.shown, row.who].filter(Boolean).join(", "))),
      btn(tx("whoOther"), () => onOpen(!open), { small: true, kind: "ghost", "aria-expanded": open }),
    ),
    open &&
      h(
        "div",
        { class: "fd-others" },
        shown.map((voice) => h("div", { class: "fd-reader-row", key: `${voice.id}${voice.shown}` }, hear(voice, voice.shown), h("span", null, h("b", null, voice.shown), h("small", null, about(voice))), btn(tx("whoPick"), () => onPick(voice), { small: true, kind: "outline" }))),
        !row.others.length && h("p", { class: "fd-note" }, tx("whoFew")),
        h(
          "div",
          { class: "fd-btns" },
          shown.length < row.others.length && btn(tx("voiceMore", { count: row.others.length - shown.length }), () => setMore(true), { small: true, kind: "ghost" }),
          asNarrator && btn(tx("whoNarrator"), () => onPick(narrator), { small: true, kind: "ghost" }),
          person && row.voice.by === "person" && btn(tx("whoAuto"), () => onPick(null), { small: true, kind: "ghost" }),
          !row.others.length && btn(tx("voiceAdd"), () => go("character", "voice"), { small: true, kind: "outline" }),
        ),
      ),
  );
}

/**
 * «Кто читает»: everybody who is heard in an episode and their voices (the engine's `who`). A choice is for the next
 * episodes; this one is voiced again by the button, the film with the former voices plays meanwhile.
 */
export function Readers({ feed, episode, onAgain }) {
  const { api, go, reload, status } = feed;
  const locale = useLocale();
  const [scene, setScene] = useState(null);
  const [open, setOpen] = useState(null);
  const [changed, setChanged] = useState(false);
  const [problem, setProblem] = useState(null);
  const sample = useSample(api);
  const failed = (error) => setProblem(error.message);
  const load = () => api.call("who", { id: episode.id }).then(setScene, failed);
  useEffect(() => void load(), [episode.id, episode.file]);
  const change = (call, input) => {
    setProblem(null);
    return api.call(call, input).then(() => Promise.all([load(), reload()])).catch(failed);
  };
  const pick = (role) => (voice) => {
    setOpen(null);
    setChanged(true);
    change("cast", { series: episode.series, role, voice });
  };
  const again = async () => {
    try {
      const answer = await api.call("revoice", { id: episode.id });
      if (answer?.busy) setProblem(tx("busyNow", { what: answer.busy }));
      else onAgain();
    } catch (error) {
      failed(error);
    }
  };
  const narrator = scene?.rows.find((row) => row.role === "narrator")?.voice ?? null;
  const camera = status.lanes.shoot;
  const lacks = scene?.lacks;
  return h(
    "div",
    { class: "fd-who" },
    !scene && !problem && h("p", { class: "fd-note" }, tx("whoLoading")),
    lacks && h(NoVoice, { other: lacks === "language", go }),
    scene && !lacks && h("ul", { class: "fd-readers" }, scene.rows.map((row) => h(Reader, { key: row.role, row, lang: scene.lang, narrator, sample, go, open: open === row.role, onOpen: (on) => setOpen(on ? row.role : null), onPick: pick(row.role) }))),
    scene && !lacks && !scene.roles && h(Row, { name: tx("whoSingle"), end: btn(tx("whoRoles"), () => change("configure", { roles: true }), { small: true, kind: "outline" }) }),
    scene?.own && h("p", { class: "fd-note" }, tx("whoOwn")),
    scene &&
      !lacks &&
      !scene.own &&
      !scene.fits &&
      scene.film &&
      h(
        "div",
        { class: "fd-again" },
        btn(tx(episode.silent ? "whoVoiceIt" : "whoAgain"), again, { kind: "dark", disabled: camera && !camera.trial }),
        h("small", null, [!episode.silent && tx("whoAgainText"), scene.paid > 0 && tx("whoPaid", { n: scene.paid.toLocaleString(locale) })].filter(Boolean).join(" ")),
      ),
    changed && scene?.undo && h("button", { type: "button", class: "fd-text", onClick: () => (setChanged(false), change("cast", { series: episode.series, undo: true })) }, icon("again", 16), tx("whoUndo")),
    scene?.few && !lacks && scene.roles && h("div", { class: "fd-few" }, h("p", { class: "fd-note" }, tx("whoFew")), btn(tx("voiceAdd"), () => go("character", "voice"), { small: true, kind: "ghost" })),
    sample.sound,
    (problem ?? sample.problem) && h("p", { class: "fd-note is-warn" }, problem ?? sample.problem),
  );
}
