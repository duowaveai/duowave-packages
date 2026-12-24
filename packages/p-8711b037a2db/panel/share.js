// «Поделиться»: a copy of the film or a card, by the panel's own window, a channel in Telegram, a page to watch and choose.
import { h } from "preact";
import { useState } from "preact/hooks";
import { record, share, useTask } from "@duowave/panel-sdk";
import { btn, icon, tx } from "./base.js";
import { OneOf, Row } from "./rows.js";
import { Still } from "./base.js";
import { speaks, useVoices } from "./voices.js";

/** A work of sending: how far it is and how to leave it. */
function Sending({ feed, lane }) {
  const { task } = useTask(lane.task ?? "—");
  const percent = Math.round(task?.percent ?? 0);
  return h(
    "div",
    { class: "fd-sending" },
    h("span", null, h("b", null, lane.title), h("small", null, task?.text ?? "")),
    h("i", { class: "fd-bar", role: "progressbar", "aria-label": lane.title, "aria-valuenow": percent }, h("b", { style: { transform: `scaleX(${Math.max(2, percent) / 100})` } })),
    btn(tx(task?.cancelRequested ? "stopping" : "stop"), () => feed.act("cancel", { lane: "share" }), { small: true, kind: "ghost", disabled: task?.cancelRequested }),
  );
}

/** `wait(id, done)` hears of the end of a work even when this window is closed by then. */
export function Share({ feed, episode, wait, say, onAgain }) {
  const { api, status, setProblem } = feed;
  const [what, setWhat] = useState("video");
  const [asIs, setAsIs] = useState(!!episode.voice?.publish || !!episode.silent);
  const [recording, setRecording] = useState(null);
  const { list } = useVoices(api, episode.id);
  const lane = status.lanes.share;
  const sent = (answer, done) => {
    if (answer?.busy) setProblem(tx("busyNow", { what: answer.busy }));
    else if (answer?.task) wait(answer.task, done);
    feed.reload();
  };
  const run = (call, input, done) => api.call(call, input).then((answer) => sent(answer, done), (error) => setProblem(error.message));
  const send = () =>
    run("prepareShare", { id: episode.id, kind: what }, async ({ file }) => {
      const { text } = await api.call("shareText", { id: episode.id }).catch(() => ({}));
      share({ file, text }).catch((error) => setProblem(error.message));
    });
  const telegram = () => run("publishTelegram", { id: episode.id }, ({ to }) => say(tx("sentTelegram", { to: to ?? "" })));
  const link = () => run("watchLink", { id: episode.id }, ({ path }) => share({ text: path }).catch((error) => setProblem(error.message)));
  const own = async () => {
    try {
      const { lines } = await api.call("lines", { id: episode.id });
      const files = {};
      for (const [i, line] of lines.entries()) {
        const title = tx("shareLine", { n: i + 1, total: lines.length });
        setRecording(title);
        files[line.id] = (await record({ title, text: line.text, maxSeconds: 30 })).file;
      }
      const answer = await api.call("ownVoice", { id: episode.id, files });
      if (answer?.busy) setProblem(tx("busyNow", { what: answer.busy }));
      else onAgain();
    } catch (error) {
      setProblem(error.message);
    }
    setRecording(null);
  };
  const again = (voice) => () => api.call("revoice", { id: episode.id, voice }).then((answer) => (answer?.busy ? setProblem(tx("busyNow", { what: answer.busy })) : onAgain()), (error) => setProblem(error.message));
  const free = (list ?? []).filter((one) => one.publish && speaks(one, episode.lang)).slice(0, 2);
  return h(
    "div",
    { class: "fd-share" },
    h("div", { class: "fd-share-what" }, h(Still, { file: episode.still, look: episode.look }), h("div", null, h(OneOf, { label: tx("shareWhat"), value: what, onPick: setWhat, list: [["video", tx("shareVideo")], ["card", tx("shareCard")]] }), h("p", { class: "fd-note" }, tx(what === "video" ? "shareVideoSub" : "shareCardSub")))),
    !asIs &&
      h(
        "div",
        { class: "fd-self" },
        h("p", null, tx("shareSelfOnly", { name: episode.voice?.shown ?? "" })),
        h(
          "div",
          { class: "fd-btns" },
          free.map((one) => btn(tx("shareRevoice", { name: one.shown }), again(one), { key: one.id, small: true, kind: "outline" })),
          btn(recording ?? tx("shareOwnVoice"), own, { small: true, kind: "outline", disabled: !!recording }),
          btn(tx("shareAsIs"), () => (api.call("shareChoice", { id: episode.id, choice: "как есть" }).catch(() => {}), setAsIs(true)), { small: true, kind: "ghost" }),
        ),
      ),
    lane
      ? h(Sending, { feed, lane })
      : asIs && [
          btn(tx("shareSend"), send, { key: "send", kind: "dark", class: "k-btn k-btn-dark k-btn-wide", icon: icon("share", 17) }),
          h("div", { key: "ways", class: "k-group" }, h(Row, { name: tx("shareTelegram"), onClick: telegram, end: icon("next", 16) }), h(Row, { name: tx("shareWatch"), sub: tx("shareWatchSub"), onClick: link, end: icon("next", 16) })),
        ],
  );
}
