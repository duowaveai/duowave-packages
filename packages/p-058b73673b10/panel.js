// «Радио Garden» в окне пульта: город, режим (популярное или рядом) и список станций.
// Станции играют голосом — «включи радио Garden»; окно только выбирает город и режим.
import { h } from "preact";
import { useEffect, useState } from "preact/hooks";
import {
  Action,
  Card,
  Note,
  Switch,
  definePlugin,
  icons,
  t as translate,
  useApi,
  useSettings,
  useT,
  saveSettings,
} from "@duowave/panel-sdk";

const ID = "p-058b73673b10";

const T = {
  ru: {
    title: "Радио Garden",
    open: "Открыть окно «Радио Garden»",
    sourceNote:
      "Источник — неофициальный API Radio Garden. Он может измениться или перестать работать; это не вина пульта.",
    city: "Город",
    cityHint: "Пусто — город из «Настройки» → «Подключения» → «Погода». Сейчас: {place}. Если город есть в разных странах, уточните: «Varna, Russia».",
    cityPlaceholder: "Оренбург",
    mode: "Что играть",
    modeHint: "Popular — популярное в стране выбранного города; Local — сначала популярное, затем станции рядом с городом.",
    popular: "Популярное (по умолчанию)",
    local: "Популярное и рядом",
    resume: "Продолжать последнюю волну",
    resumeHint: "«Включи радио» после выключения играет ту же станцию.",
    save: "Сохранить",
    saved: "Сохранено.",
    saveFailed: "Не сохранилось — попробуйте ещё раз.",
    stations: "Станции",
    empty: "Станций нет — проверьте город и сеть.",
    loading: "Читаю список…",
    now: "Сейчас играет: {title}",
    where: "{place} · {country}",
    whereNoCountry: "{place}",
    howToPlay: "Включить станцию: «включи радио Garden» или «включи радио {station}».",
    meta: "{n} станций",
  },
  en: {
    title: "Radio Garden",
    open: "Open the Radio Garden window",
    sourceNote:
      "The source is Radio Garden's unofficial API. It may change or stop working; that is not the panel's fault.",
    city: "City",
    cityHint: "Empty — the city from Settings → Connections → Weather. Now: {place}. If the name exists in several countries, add the country: “Varna, Russia”.",
    cityPlaceholder: "Orenburg",
    mode: "What to play",
    modeHint: "Popular — popular stations in the chosen city's country; Local — popular first, then stations around the city.",
    popular: "Popular (default)",
    local: "Popular and nearby",
    resume: "Resume the last wave",
    resumeHint: "“Play radio” after the radio was off plays the same station.",
    save: "Save",
    saved: "Saved.",
    saveFailed: "Not saved — try again.",
    stations: "Stations",
    empty: "No stations — check the city and the network.",
    loading: "Reading the list…",
    now: "Now playing: {title}",
    where: "{place} · {country}",
    whereNoCountry: "{place}",
    howToPlay: "To play: “play garden radio” or “play radio {station}”.",
    meta: "{n} stations",
  },
};

export function Screen() {
  const api = useApi(ID);
  const settings = useSettings(ID);
  const tr = useT(T);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const [place, setPlace] = useState("");
  const [mode, setMode] = useState("popular");
  const [resume, setResume] = useState(true);

  const load = () => {
    api
      .call("panelState")
      .then((answer) => {
        if (answer?.error) setError(answer.error);
        else setData(answer);
      })
      .catch((reason) => setError(reason?.message ? reason.message : String(reason)));
  };

  useEffect(() => {
    load();
  }, [api]);

  useEffect(() => {
    setPlace(String(settings.place ?? ""));
    setMode(String(settings.gardenMode ?? "popular") === "local" ? "local" : "popular");
    setResume(settings.resume !== false);
  }, [settings.place, settings.gardenMode, settings.resume]);

  const save = (values) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    return saveSettings({ ...settings, ...values })
      .then((ok) => {
        if (!ok) setError(tr("saveFailed"));
        else {
          setNotice(tr("saved"));
          load();
        }
      })
      .catch((reason) => setError(reason?.message ? reason.message : String(reason)))
      .finally(() => setBusy(false));
  };

  if (!data) {
    return h(Card, { title: tr("title") }, error ? h(Note, { tone: "error" }, error) : h(Note, null, tr("loading")));
  }

  const where = data.resolved
    ? data.country
      ? tr("where", { place: data.resolved, country: data.country })
      : tr("whereNoCountry", { place: data.resolved })
    : data.place || tr("loading");

  return h(
    Card,
    { title: tr("title"), meta: data.items.length ? tr("meta", { n: data.items.length }) : where },
    error ? h(Note, { tone: "error" }, error) : null,
    notice ? h(Note, { tone: "meta" }, notice) : null,
    h(Note, { tone: "meta" }, tr("sourceNote")),
    data.now ? h("div", { class: "rg-now" }, tr("now", { title: data.now.title })) : null,
    h(
      "div",
      { class: "rg-field" },
      h("div", { class: "rg-label" }, tr("city")),
      h("input", {
        class: "rg-input",
        value: place,
        placeholder: tr("cityPlaceholder"),
        disabled: busy,
        onInput: (event) => setPlace(event.currentTarget.value),
      }),
      h("div", { class: "rg-hint" }, tr("cityHint", { place: data.resolved || data.place || "—" })),
    ),
    h(
      "div",
      { class: "rg-field" },
      h("div", { class: "rg-label" }, tr("mode")),
      h(
        "select",
        {
          class: "rg-input",
          value: mode,
          disabled: busy,
          onChange: (event) => setMode(event.currentTarget.value),
        },
        h("option", { value: "popular", key: "popular" }, tr("popular")),
        h("option", { value: "local", key: "local" }, tr("local")),
      ),
      h("div", { class: "rg-hint" }, tr("modeHint")),
    ),
    h(
      "div",
      { class: "rg-field" },
      h(Switch, { on: resume, label: tr("resume"), disabled: busy, onChange: setResume }),
      h("div", { class: "rg-hint" }, tr("resumeHint")),
    ),
    h(Action, {
      label: tr("save"),
      busy,
      onClick: () => save({ place: place.trim(), gardenMode: mode, resume }),
    }),
    h("div", { class: "rg-label rg-gap" }, tr("stations")),
    data.items.length === 0
      ? h(Note, null, data.error ? data.error : tr("empty"))
      : h(
          "div",
          { class: "rg-list" },
          data.items.map((item) =>
            h(
              "div",
              { class: "rg-row", key: item.id },
              h("div", { class: "rg-title" }, item.title),
              item.subtitle ? h("div", { class: "rg-sub" }, item.subtitle) : null,
            ),
          ),
        ),
    h("div", { class: "rg-hint rg-gap" }, tr("howToPlay", { station: data.items[0]?.title || "" })),
  );
}

export default definePlugin({
  id: ID,
  sections: [
    {
      id: "garden",
      title: translate(T, "title"),
      icon: icons.globe,
      nav: "main",
      order: 46,
      Screen,
    },
  ],
});
