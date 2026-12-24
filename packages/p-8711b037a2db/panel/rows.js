// The rows of the settings, as the panel's own pages have them.
import { h } from "preact";
import { Switch } from "@duowave/panel-sdk";
import { names } from "./base.js";

export const Row = ({ name, sub, end, wide, onClick }) =>
  h(onClick ? "button" : "div", { class: names("k-row fd-set", wide && "is-wide", onClick && "k-row-link"), ...(onClick ? { type: "button", onClick } : {}) }, h("span", { class: "k-row-main" }, h("span", { class: "k-row-t" }, name), sub && h("span", { class: "k-row-s" }, sub)), end && h("span", { class: "k-row-end" }, end));

export const Section = ({ title, note, children, plain }) =>
  h("section", { class: "k-section" }, h("div", { class: "k-section-head" }, h("h2", { class: "k-section-title" }, title)), plain ? children : h("div", { class: "k-group" }, children), note && h("p", { class: "fd-note" }, note));

/** One of a few, side by side. `list` is `[[value, name], …]`. */
export const OneOf = ({ label, value, list, onPick }) =>
  h("div", { class: "k-seg is-sm fd-seg", role: "group", "aria-label": label }, list.map(([one, name]) => h("button", { type: "button", key: one, class: names("k-seg-item", one === value && "is-on"), "aria-pressed": one === value, onClick: () => one !== value && onPick(one) }, name)));

export const Tick = ({ on, name, sub, onChange }) => h(Row, { name, sub, end: h(Switch, { on, label: name, onChange }) });
