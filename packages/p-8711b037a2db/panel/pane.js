// What opens over the page: a card at a side of a wide page, a sheet from below on a narrow one.
import { h } from "preact";
import { useEffect, useRef } from "preact/hooks";
import { icon, names, signBtn, tx } from "./base.js";

/** `at`: where the card stands on a wide page, "start", "end" or "right". Closed by Escape and by a press beside it. */
export function Pane({ title, at = "end", wide, onClose, children }) {
  const card = useRef(null);
  useEffect(() => {
    const before = document.activeElement;
    card.current.focus({ preventScroll: true });
    return () => before?.focus?.({ preventScroll: true });
  }, []);
  const key = (event) => {
    if (event.key !== "Escape") return;
    event.stopPropagation();
    onClose();
  };
  return h(
    "div",
    { class: names("fd-veil", `is-${at}`), onClick: (event) => event.target === event.currentTarget && onClose(), onKeyDown: key },
    h(
      "div",
      { ref: card, class: names("fd-pane", wide && "is-wide"), role: "dialog", "aria-label": title, tabIndex: -1 },
      h("div", { class: "fd-pane-head" }, h("b", null, title), signBtn(icon("close", 17), tx("close"), onClose, { class: "fd-pane-close" })),
      h("div", { class: "fd-pane-body" }, children),
    ),
  );
}

/** A row of a list in a pane or in a column: a picture or a sign, a name, a word under it. */
export function Line({ picture, name, sub, end, now, onClick, plain, title }) {
  const inner = [picture, h("span", { key: "text" }, h("b", null, name), sub && h("small", null, sub)), end];
  return onClick ? h("button", { type: "button", class: names("fd-line-row", now && "is-now", plain && "is-plain"), "aria-current": now ? "true" : undefined, title, onClick }, inner) : h("div", { class: names("fd-line-row is-off", now && "is-now", plain && "is-plain") }, inner);
}

/** A field of one line with a button to send it: a wish, an idea of one's own. There are no forms in an app's window. */
export function Ask({ label, hint, sent, onSend, value, onInput, big }) {
  const send = () => value.trim() && onSend(value.trim());
  return h(
    "div",
    { class: names("fd-ask", big && "is-big") },
    h("input", {
      type: "text", value, placeholder: hint, "aria-label": label, maxLength: 600, enterkeyhint: "send",
      onInput: (event) => onInput(event.target.value),
      onKeyDown: (event) => event.key === "Enter" && !event.isComposing && (event.preventDefault(), send()),
    }),
    signBtn(icon("send", 17), sent, send, { disabled: !value.trim() }),
  );
}
