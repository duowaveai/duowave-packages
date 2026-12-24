// «Лента» in the panel: its page in the menu (docs/plans/feed-2.md) and its tile on the desk. The parts are joined into
// panel.js by panel/build.mjs.
//
// The films and the pictures come from the app's folder through the panel, the works are tasks of the gateway, whatever is
// decided is decided by the app's program (engine/server.mjs): the window shows it and says what a person did.
import { h } from "preact";
import { definePlugin, icons, useLocale } from "@duowave/panel-sdk";
import { ID, PAGE, tx } from "./base.js";
import { Page } from "./page.js";
import { Tile } from "./tile.js";

/* global STYLE -- style.css: panel/build.mjs puts it in */
if (typeof document !== "undefined" && !document.getElementById("fd-style")) document.head.append(Object.assign(document.createElement("style"), { id: "fd-style", textContent: STYLE }));

/** Drawn anew when the person changes the language of the panel. */
const spoken = (Part) => () => (useLocale(), h(Part));

export default definePlugin({
  id: ID,
  // The names are read by the panel when it draws them: in its language of that minute.
  sections: [{ id: PAGE, get title() { return tx("appTitle"); }, icon: icons.sparkle, nav: "link", Screen: spoken(Page) }],
  slots: {
    "desk.widgets": [{ id: PAGE, get title() { return tx("appTitle"); }, icon: icons.sparkle, size: "tall", sizes: ["small", "wide", "tall", "large"], initial: true, Component: spoken(Tile) }],
  },
});
