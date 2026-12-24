// The settings of the feed: a page of the window, with the rows the panel's own settings have.
import { h } from "preact";
import { useEffect, useState } from "preact/hooks";
import sdk, { Switch, ask, saveSettings, useSettings } from "@duowave/panel-sdk";
import { ID, btn, bytes, icon, lookPicture, names, tx } from "./base.js";
import { useRights, waitsFor } from "./feed.js";
import { OneOf, Row, Section, Tick } from "./rows.js";
import { Eleven, MayRead, VoicePick, speaks, useSample, useVoices } from "./voices.js";

/** How many films to keep; the ones watched long ago go first. */
const KEEP = [10, 20, 30, 50, 100];

/** Which model writes the stories: the home's clever one, the quick one, or one of those connected. */
function Writer({ feed, access }) {
  const { api, status, act, go } = feed;
  const [models, setModels] = useState(null);
  useEffect(() => void api.call("models").then(setModels, (error) => setModels({ models: [], problem: error.message })), [access?.pending]);
  if (!models) return h(Row, { name: tx("writer") });
  const list = models.models ?? [];
  if (!list.length && !models.ready) {
    if (waitsFor(access, "call:system/brain")) return h(Row, { name: tx("writer"), sub: tx("afterAllow") });
    return h(Row, { name: tx("writer"), sub: tx("writerNone"), end: btn(tx("connect"), () => go("character", "brain"), { small: true, kind: "dark" }) });
  }
  const { model } = status;
  const value = !model ? "" : model === "fast" ? "fast" : `${model.provider}|${model.model}`;
  const find = (one) => one && list.find((other) => other.provider === one.provider && other.model === one.model);
  const now = !model ? find(models.smart) : model === "fast" ? find(models.fast) : find(model);
  const named = (key, one) => (one ? `${tx(key)}: ${one.model}` : tx(key));
  const pick = (event) => {
    const [provider, ...rest] = event.target.value.split("|");
    act("configure", { model: !event.target.value ? null : event.target.value === "fast" ? "fast" : { provider, model: rest.join("|") } });
  };
  return h(Row, {
    name: tx("writer"), wide: true, sub: model && model !== "fast" && !now ? tx("writerGone", { model: model.model }) : now?.cloud ? tx("writerCloud") : tx("writerSub"),
    end: h("select", { class: "k-select fd-select", value, onChange: pick, "aria-label": tx("writer") }, h("option", { value: "" }, named("writerSmart", models.smart)), h("option", { value: "fast" }, named("writerFast", models.fast)), model && model !== "fast" && !now && h("option", { value }, model.model), list.map((one) => h("option", { key: `${one.provider}|${one.model}`, value: `${one.provider}|${one.model}` }, `${one.model}, ${one.title}`))),
  });
}

/** «Что «Лента» о вас знает»: every thing is shown and forgotten by itself. */
function Knows({ feed }) {
  const { status, act } = feed;
  const { drawn, away, wishes, said } = status.knows;
  const forget = (what) => () => act("forget", { what });
  const chip = (one, name, sign) => h("button", { type: "button", key: one.key, class: names("fd-chip", sign === "nope" && "is-less"), "aria-label": tx("forgetOne", { what: name }), title: tx("forgetOne", { what: name }), onClick: forget(one.key) }, sign && icon(sign, 14, { full: sign === "heart" }), h("span", null, name), icon("close", 12));
  const all = async () => (await ask({ title: tx("forgetAllAsk"), text: tx("forgetAllText"), ok: tx("forget"), danger: true })) && act("forget", { what: "all" });
  const any = drawn.length + away.length + wishes.length + said.length > 0;
  return h(
    Section,
    { title: tx("knowsTitle"), note: tx("knowsWhere") },
    !any && h(Row, { name: tx("knowsNothing") }),
    drawn.length + away.length > 0 && h("div", { class: "k-row fd-taste" }, drawn.map((one) => chip(one, one.title, "heart")), away.map((one) => chip(one, one.title, "nope"))),
    wishes.length > 0 && h("div", { class: "k-row fd-taste" }, h("small", null, tx("knowsWishes")), wishes.map((one) => chip(one, one.text))),
    said.length > 0 && h("div", { class: "k-row fd-taste" }, h("small", null, tx("knowsSaid")), said.map((one) => chip(one, tx("knowsOf", { title: one.title, text: one.text }), one.rating === "like" ? "heart" : "nope"))),
    h(Tick, { on: !!status.memory, name: tx("memory"), sub: status.memory && status.lastModel?.cloud ? tx("memoryCloud") : tx("memorySub"), onChange: (memory) => act("configure", { memory }) }),
    any && h(Row, { name: h("span", { class: "fd-danger" }, tx("forgetAll")), onClick: all }),
  );
}

/** The looks a story may have: a picture of each, pressed, it is not taken any more. */
function Looks({ feed }) {
  const { status, act } = feed;
  const { looks, picture } = status;
  const off = looks.filter((one) => one.off).map((one) => one.id);
  const flip = (one) => () => act("configure", { looksOff: one.off ? off.filter((id) => id !== one.id) : [...off, one.id] });
  const there = looks.filter((one) => (picture === "flat" ? !one.deep : picture === "deep" ? one.deep : status.deep || !one.deep));
  return h(
    "div",
    { class: "fd-looks", role: "group", "aria-label": tx("looks") },
    there.map((one) => h("button", { type: "button", key: one.id, class: names("fd-look", one.off && "is-off"), "aria-pressed": !one.off, onClick: flip(one) }, h("img", { src: lookPicture(one.id), alt: "", loading: "lazy", draggable: false }), h("span", null, one.title), h("i", null, icon(one.off ? "close" : "check", 13, { width: 2.4 })))),
  );
}

/** The stories told ahead and the rules of writing: new ones come by themselves, where the hub can bring them. */
function Stories({ texts, onChange }) {
  const { version, auto, stories: n } = texts;
  const sub = tx(auto ? "renewSub" : "renewOff", { n, version });
  return auto === null ? h(Row, { name: tx("renewNone"), sub }) : h(Tick, { on: auto, name: tx("renew"), sub, onChange });
}

export function Settings({ feed, onBack }) {
  const { api, status, act, go, setProblem } = feed;
  const [access] = useRights();
  const own = useSettings(ID);
  const { list, problem, load } = useVoices(api, `${status.keys.elevenlabs}|${access?.pending}`);
  const sample = useSample(api);
  const change = (input) => act("configure", input);
  const keepOwn = (values) => saveSettings(values).catch((error) => setProblem(error.message));
  const pace = { now: "paceNowSub", night: "paceNightSub", ask: "paceAskSub" }[status.pace];
  const picture = { any: "pictureAnySub", flat: "pictureFlatSub", deep: "pictureDeepSub" }[status.picture];
  const eleven = async (voices) => {
    await load();
    // The voice chosen is not on this computer: the first one of the cloud reads from now on.
    if (!(list ?? []).some((one) => one.id === status.voice?.id) && voices[0]) await change({ voice: voices[0] });
  };
  return h(
    "div",
    { class: "fd-page" },
    h(
      "div",
      { class: "fd-page-in" },
      h("div", { class: "fd-page-head" }, h("button", { type: "button", class: "k-icon-btn is-plain fd-back", "aria-label": tx("back"), title: tx("back"), onClick: onBack }, icon("next", 20)), h("h1", { class: "k-h1" }, tx("settings"))),
      typeof sdk.openPlaces === "function" && h(Section, { title: tx("where") }, h(Row, { name: tx("whereMenu"), sub: tx("whereMenuSub"), onClick: () => sdk.openPlaces(), end: icon("next", 16) })),
      h(
        Section,
        { title: tx("newEpisodes") },
        h(Row, { name: tx("pace"), sub: tx(pace), wide: true, end: h(OneOf, { label: tx("pace"), value: status.pace, onPick: (value) => change({ pace: value }), list: [["now", tx("paceNow")], ["night", tx("paceNight")], ["ask", tx("paceAsk")]] }) }),
        h(Row, { name: tx("how"), sub: tx(status.mode === "director" ? "howDirectorSub" : "howUsualSub"), wide: true, end: h(OneOf, { label: tx("how"), value: status.mode === "director" ? "director" : "data", onPick: (mode) => change({ mode }), list: [["data", tx("howUsual")], ["director", tx("howDirector")]] }) }),
        status.mode === "director" && h(Row, { name: tx("directorPerDay"), end: h("select", { class: "k-select fd-select is-short", "aria-label": tx("directorPerDay"), value: String(own.directorPerDay ?? 5), onChange: (event) => keepOwn({ directorPerDay: Number(event.target.value) }) }, [1, 2, 3, 5, 10, 20].map((n) => h("option", { key: n, value: String(n) }, n))) }),
        h(Writer, { feed, access }),
      ),
      h(
        Section,
        { title: tx("stories") },
        h(Row, { name: tx("language"), sub: tx("languageSub"), wide: true, end: h("select", { class: "k-select fd-select", "aria-label": tx("language"), value: status.lang, onChange: (event) => change({ lang: event.target.value }) }, status.languages.map((one) => h("option", { key: one.code, value: one.code }, one.title))) }),
        h(Row, { name: tx("picture"), sub: status.deep ? tx(picture) : tx("pictureNoDeep"), wide: true, end: status.deep && h(OneOf, { label: tx("picture"), value: status.picture, onPick: (value) => change({ picture: value }), list: [["any", tx("pictureAny")], ["flat", tx("pictureFlat")], ["deep", tx("pictureDeep")]] }) }),
        h("div", { class: "k-row fd-looks-row" }, h("span", { class: "k-row-main" }, h("span", { class: "k-row-t" }, tx("looks")), h("span", { class: "k-row-s" }, tx("looksSub"))), h(Looks, { feed })),
        h(Stories, { texts: status.texts, onChange: (renew) => change({ renew }) }),
      ),
      h(Section, { title: tx("narrator"), note: tx("narratorSub") }, problem ? h(Row, { name: problem }) : h(VoicePick, { voices: list, access, voice: status.voice, lang: status.lang, sample, go, onPick: (voice) => change({ voice }) }), h(Eleven, { api, connected: status.keys.elevenlabs, go, onConnected: eleven })),
      h(
        Section,
        { title: tx("roles"), note: tx("rolesWhere") },
        h(Tick, { on: status.roles, name: tx("rolesEach"), sub: tx(status.roles ? "rolesEachSub" : "rolesOneSub"), onChange: (roles) => change({ roles }) }),
        status.roles && (list ?? []).filter((one) => speaks(one, status.lang)).length > 1 && [h("p", { key: "head", class: "fd-group-head" }, tx("rolesWho")), h(MayRead, { key: "who", voices: list, status, onChange: change })],
      ),
      sample.sound,
      h(Knows, { feed }),
      h(
        Section,
        { title: tx("ready") },
        h(Tick, { on: own.announce !== false, name: tx("announce"), sub: tx("announceSub"), onChange: (announce) => keepOwn({ announce }) }),
        h(Row, { name: tx("keep"), sub: tx("keepSub", { size: bytes(status.videoBytes) }), end: h("select", { class: "k-select fd-select is-short", "aria-label": tx("keep"), value: String(status.keep), onChange: (event) => change({ keep: Number(event.target.value) }) }, [...new Set([...KEEP, status.keep])].sort((a, b) => a - b).map((n) => h("option", { key: n, value: String(n) }, n))) }),
      ),
      (status.budget?.spentCredits > 0 || status.budget?.tokensOut > 0) && h("p", { class: "fd-note" }, tx("spent", { credits: Math.round(status.budget.spentCredits ?? 0), tokens: (status.budget.tokensIn ?? 0) + (status.budget.tokensOut ?? 0) })),
    ),
  );
}
