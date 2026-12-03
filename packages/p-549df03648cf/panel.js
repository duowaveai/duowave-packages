// «3D-модели» — the window (docs/plans/models-3d.md, «The window»). On top the current model turning (the panel's
// shared 3D view, `Model3D` of the SDK — not code of this app), its four views and blueprint under it, size in mm,
// volume and plastic; buttons to download a file for a printer, to open it in Blender, the previous version; a field
// «Что изменить» that sends the words to the brain with this app's tools; the list of models. Files come through the
// panel (useMedia, share): the window itself reaches nothing.
import { h } from "preact";
import { useEffect, useState } from "preact/hooks";
import sdk, { ask, definePlugin, icons, share, t, useApi, useLocale, useMedia, usePanelState, useTask } from "@duowave/panel-sdk";

const ID = "p-549df03648cf";
// A panel older than the shared 3D view has no Model3D: the window shows the four views instead.
const Model3D = sdk.Model3D;

const T = {
  ru: {
    title: "3D-модели",
    empty: "Моделей пока нет. Скажите колонке или напишите ниже: «Сделай подставку под телефон, 8 сантиметров».",
    views: "Четыре вида",
    blueprint: "Чертёж",
    size: "{x} × {y} × {z} мм",
    volume: "{v} см³ · пластика ≈ {g} г",
    version: "версия {n}",
    pieces: "{n} отдельные детали",
    holes: "сквозных отверстий: {n}",
    print: "Для печати (3MF)",
    stl: "STL",
    glb: "GLB",
    step: "STEP",
    blender: "В Blender",
    blend: "Файл .blend",
    previous: "Прошлая версия",
    remove: "Удалить",
    removeAsk: "Удалить модель «{title}» со всеми версиями?",
    show: "На экран",
    change: "Что изменить",
    changeHint: "например: сделай повыше и добавь отверстие под провод",
    newHint: "например: сделай кружку на 300 мл",
    send: "Сделать",
    working: "Модель делается…",
    models: "Все модели",
    stale: "Скрипт этой модели не собирается новой версией движка. Скажите, что поправить, и модель пересоберётся.",
    old3d: "3D-просмотр появится, когда DuoWave обновится.",
    preparing: "Готовлю файл…",
    script: "Скрипт модели",
  },
  en: {
    title: "3D models",
    empty: "No models yet. Tell the speaker or write below: “Make a phone stand, 8 centimetres”.",
    views: "Four views",
    blueprint: "Blueprint",
    size: "{x} × {y} × {z} mm",
    volume: "{v} cm³ · plastic ≈ {g} g",
    version: "version {n}",
    pieces: "{n} separate pieces",
    holes: "through-holes: {n}",
    print: "For printing (3MF)",
    stl: "STL",
    glb: "GLB",
    step: "STEP",
    blender: "In Blender",
    blend: ".blend file",
    previous: "Previous version",
    remove: "Delete",
    removeAsk: "Delete the model “{title}” with all its versions?",
    show: "On screen",
    change: "What to change",
    changeHint: "for example: make it taller and add a hole for a cable",
    newHint: "for example: make a 300 ml mug",
    send: "Make",
    working: "The model is being made…",
    models: "All models",
    stale: "This model's script does not build with the new engine. Say what to fix and the model is built again.",
    old3d: "The 3D view comes with a DuoWave update.",
    preparing: "Preparing the file…",
    script: "The model's script",
  },
};
const tx = (key, params) => t(T, key, params);

const css = {
  page: "display:flex;flex-direction:column;gap:14px;padding:4px 0;color:var(--text);",
  row: "display:flex;flex-wrap:wrap;gap:8px;align-items:center;",
  title: "margin:0;font-size:20px;font-weight:600;",
  sub: "margin:0;color:var(--sub);font-size:14px;",
  button: "padding:8px 14px;border-radius:999px;border:1px solid color-mix(in srgb, var(--text) 18%, transparent);background:transparent;color:var(--text);font:inherit;cursor:pointer;",
  main: "padding:8px 16px;border-radius:999px;border:0;background:var(--accent);color:var(--on-accent);font:inherit;font-weight:600;cursor:pointer;",
  tabs: "display:flex;gap:6px;",
  picture: "width:100%;max-height:420px;object-fit:contain;border-radius:12px;background:color-mix(in srgb, var(--text) 5%, transparent);",
  field: "flex:1;min-width:200px;padding:10px 12px;border-radius:12px;border:1px solid color-mix(in srgb, var(--text) 18%, transparent);background:var(--bg);color:var(--text);font:inherit;",
  list: "display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:10px;",
  tile: "display:flex;flex-direction:column;gap:4px;padding:6px;border-radius:12px;border:1px solid color-mix(in srgb, var(--text) 12%, transparent);background:transparent;color:var(--text);font:inherit;text-align:left;cursor:pointer;",
  tileOn: "border-color:var(--accent);",
  thumb: "width:100%;aspect-ratio:1/1;object-fit:contain;border-radius:8px;",
  note: "margin:0;padding:10px 12px;border-radius:12px;background:color-mix(in srgb, var(--accent) 14%, transparent);font-size:14px;",
  error: "margin:0;color:#c0392b;font-size:14px;",
  code: "margin:0;padding:10px;border-radius:10px;background:color-mix(in srgb, var(--text) 6%, transparent);font:12px/1.45 ui-monospace,monospace;white-space:pre-wrap;max-height:220px;overflow:auto;",
};

function Tile({ model, on, pick }) {
  const src = useMedia(model.views);
  return h("button", { type: "button", style: css.tile + (on ? css.tileOn : ""), onClick: () => pick(model.slug) },
    src ? h("img", { src, alt: "", style: css.thumb, draggable: false }) : h("div", { style: css.thumb }),
    h("span", { style: "font-size:13px;font-weight:600;" }, model.title),
    h("span", { style: "font-size:12px;color:var(--sub);" }, tx("size", { x: model.size[0], y: model.size[1], z: model.size[2] })));
}

/** The four views (a PNG of its folder) and the blueprint: an SVG the media engine never serves (a browser runs SVG),
 *  so the program gives its text and the window draws it as a picture — an <img> runs nothing of it. */
function Pictures({ current, api }) {
  const [tab, setTab] = useState("views");
  const views = useMedia(current.views);
  const [blueprint, setBlueprint] = useState(null);
  useEffect(() => {
    if (tab !== "blueprint" || blueprint) return;
    api.call("blueprint", { slug: current.slug }).then((svg) => svg && setBlueprint(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`)).catch(() => {});
  }, [tab]);
  const src = tab === "views" ? views : blueprint;
  return h("div", { style: "display:flex;flex-direction:column;gap:8px;" },
    h("div", { style: css.tabs },
      ["views", "blueprint"].map((id) => h("button", { type: "button", style: css.button + (tab === id ? "border-color:var(--accent);" : ""), onClick: () => setTab(id) }, tx(id)))),
    src && h("img", { src, alt: tx(tab), style: css.picture, draggable: false }));
}

function ModelsApp() {
  const locale = useLocale();
  const number = (value) => (locale.startsWith("ru") ? String(value).replace(".", ",") : String(value));
  const api = useApi(ID);
  const { version } = usePanelState();
  const [state, setState] = useState(null);
  const [problem, setProblem] = useState(null);
  const [words, setWords] = useState("");
  const [busy, setBusy] = useState(null);
  const [taskId, setTaskId] = useState(null);
  const [blender, setBlender] = useState(false);
  const { task } = useTask(taskId ?? undefined);

  const load = () => api.call("state").then(setState).catch((error) => setProblem(String(error.message ?? error)));
  useEffect(() => { load(); }, [version]);
  useEffect(() => { api.call("blender").then((answer) => setBlender(!!answer?.found)).catch(() => {}); }, []);
  useEffect(() => {
    if (task && task.state !== "running") {
      setTaskId(null);
      if (task.state === "failed") setProblem(task.error ?? null);
      load();
    }
  }, [task?.state]);

  const act = async (what, work) => {
    setProblem(null);
    setBusy(what);
    try {
      const answer = await work();
      if (answer && answer.models) setState(answer);
      return answer;
    } catch (error) {
      setProblem(String(error.message ?? error));
      return null;
    } finally {
      setBusy(null);
    }
  };

  const download = (format) => act(format, async () => {
    const made = await api.call("exportFile", { slug: state.current.slug, format });
    await share({ file: made.file, title: `${made.title}.${format}` });
    load();
  });
  const send = () => {
    const text = words.trim();
    if (!text) return;
    act("ask", async () => {
      const started = await api.call("ask", { text });
      setTaskId(started.task);
      setWords("");
    });
  };

  if (!state) return h("div", { style: css.page }, problem ? h("p", { style: css.error }, problem) : null);
  const current = state.current;
  const running = task && task.state === "running";

  return h("div", { style: css.page },
    !current && h("p", { style: css.note }, tx("empty")),
    current && h("div", { style: "display:flex;flex-direction:column;gap:6px;" },
      h("h2", { style: css.title }, current.title),
      h("p", { style: css.sub },
        `${tx("size", { x: number(current.size[0]), y: number(current.size[1]), z: number(current.size[2]) })} · ${tx("volume", { v: number(current.volumeCm3), g: current.grams })} · ${tx("version", { n: current.version })}`,
        current.pieces > 1 ? ` · ${tx("pieces", { n: current.pieces })}` : "",
        current.holes > 0 ? ` · ${tx("holes", { n: current.holes })}` : "")),
    current && current.stale && h("p", { style: css.note }, tx("stale")),
    current && current.glb && (Model3D
      ? h(Model3D, { name: current.glb, poster: current.views, caption: current.title, height: "min(60vh, 420px)", key: `${current.slug}-${current.version}` })
      : h("p", { style: css.sub }, tx("old3d"))),
    current && h(Pictures, { current, api, key: `${current.slug}-${current.version}-pictures` }),
    current && h("div", { style: css.row },
      h("button", { type: "button", style: css.main, disabled: !!busy, onClick: () => download("3mf") }, busy === "3mf" ? tx("preparing") : tx("print")),
      ["stl", "glb", "step"].map((format) => h("button", { type: "button", style: css.button, disabled: !!busy, onClick: () => download(format) }, busy === format ? tx("preparing") : tx(format))),
      blender && h("button", { type: "button", style: css.button, disabled: !!busy, onClick: () => act("blender", () => api.call("openBlender", { slug: current.slug })) }, tx("blender")),
      blender && h("button", { type: "button", style: css.button, disabled: !!busy || running, onClick: () => act("blend", async () => setTaskId((await api.call("saveBlend", { slug: current.slug })).task)) }, tx("blend")),
      current.exports?.blend && h("button", { type: "button", style: css.button, onClick: () => share({ file: current.exports.blend, title: `${current.title}.blend` }) }, `↓ .blend`),
      h("button", { type: "button", style: css.button, disabled: !!busy, onClick: () => act("screen", () => api.call("showScreen")) }, tx("show")),
      current.version > 1 && h("button", { type: "button", style: css.button, disabled: !!busy, onClick: () => act("undo", () => api.call("undo")) }, tx("previous")),
      h("button", { type: "button", style: css.button, disabled: !!busy, onClick: async () => {
        if (await ask({ title: tx("removeAsk", { title: current.title }), ok: tx("remove"), danger: true })) act("remove", () => api.call("remove", { slug: current.slug }));
      } }, tx("remove"))),
    h("div", { style: css.row },
      h("input", {
        style: css.field,
        value: words,
        placeholder: current ? tx("changeHint") : tx("newHint"),
        "aria-label": tx("change"),
        disabled: running,
        onInput: (event) => setWords(event.currentTarget.value),
        onKeyDown: (event) => { if (event.key === "Enter") send(); },
      }),
      h("button", { type: "button", style: css.main, disabled: running || !words.trim(), onClick: send }, tx("send"))),
    running && h("p", { style: css.note }, task.text || tx("working")),
    problem && h("p", { style: css.error, role: "status" }, problem),
    current && current.script && h("details", null, h("summary", { style: css.sub }, tx("script")), h("pre", { style: css.code }, current.script)),
    state.models.length > 1 && h("div", { style: "display:flex;flex-direction:column;gap:8px;" },
      h("h3", { style: "margin:0;font-size:16px;" }, tx("models")),
      h("div", { style: css.list }, state.models.map((model) => h(Tile, {
        key: model.slug,
        model,
        on: current && model.slug === current.slug,
        pick: (slug) => act("select", () => api.call("select", { slug })),
      })))));
}

export default definePlugin({
  id: ID,
  sections: [{ id: "models", get title() { return tx("title"); }, icon: icons.package, nav: "link", Screen: () => h(ModelsApp, {}) }],
});
