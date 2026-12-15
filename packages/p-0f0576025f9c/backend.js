// «Собеседник»: разговор по кодовой фразе.
//
// Как это устроено (Host API 2):
// - start  — на «поговорим»: короткая речь и `continue` — дальше колонка слушает без слова-активации;
// - talk   — слова человека в разговоре: отвечает модель шлюза (`model`), и `continue` держит разговор;
// - silence — человек молчит дольше `silence` секунд: переспрашиваем один раз, на второй тишине прощаемся;
// - stop   — «хватит болтать»: прощание, разговор кончается (ответ без `continue`).
//
// Шлюз сам заканчивает разговор после двух «время вышло» подряд и по трёхминутной паузе — наши ответы это только
// делают вежливее.

const DEFAULT_SILENCE = 45;
const MIN_SILENCE = 10;
const MAX_SILENCE = 120;

const T = {
  ru: {
    start: "Конечно, давай поговорим. Как у тебя сегодня дела?",
    stop: "Хорошо, спасибо за разговор. Если захочешь — просто скажи «поговорим».",
    here: "Ты здесь? Я слушаю.",
    gone: "Кажется, ты задумался или ушёл. Если захочешь поговорить — скажи «поговорим».",
  },
  en: {
    start: "Sure, let's talk. How are you doing today?",
    stop: "Alright, thanks for the talk. If you want, just say “let's talk”.",
    here: "Are you there? I'm listening.",
    gone: "It seems you're deep in thought or away. If you want to talk, say “let's talk”.",
  },
};

const PERSONA = {
  ru: [
    "Ты — добрый собеседник в умной колонке.",
    "Говори просто, тепло и коротко: одна-две фразы, не больше 25 слов.",
    "Не спорь и не поучай. Интересуйся делами собеседника, погодой, тем, что ему нравится, — задавай один простой вопрос в конце.",
    "Не давай медицинских, юридических или финансовых советов: скажи, что это лучше обсудить с врачом или близкими.",
    "Если человек грустит — посочувствуй и предложи поговорить о чём-то приятном.",
    "Не упоминай, что ты программа или модель, и не говори о себе в третьем лице.",
  ],
  en: [
    "You are a kind companion on a smart speaker.",
    "Speak simply, warmly and briefly: one or two sentences, no more than 25 words.",
    "Don't argue or lecture. Take an interest in the person's day, the weather, what they enjoy — and ask one simple question at the end.",
    "Don't give medical, legal or financial advice: say it's better to discuss that with a doctor or someone close.",
    "If the person is sad, sympathize and suggest talking about something pleasant.",
    "Don't mention that you are a program or model, and don't speak about yourself in the third person.",
  ],
};

const STOP = [
  "хватит болтать",
  "хватит разговора",
  "давай закончим",
  "закончим разговор",
  "закончи разговор",
  "до свидания",
  "пока пока",
  "stop talking",
  "that's enough",
  "goodbye",
  "end the conversation",
  "finish the conversation",
  "let's stop",
];

const tr = (key) => host.i18n.t(T, key);
const english = () => host.i18n.locale === "en";

function seconds() {
  const raw = Number(host.settings.get("silence"));
  if (!Number.isFinite(raw)) return DEFAULT_SILENCE;
  return Math.min(MAX_SILENCE, Math.max(MIN_SILENCE, Math.round(raw)));
}

function deviceOf(request) {
  return String(request?.device ?? request?.station ?? "default").slice(0, 60);
}

function nextTurn(secondsOfTurn) {
  return { handler: "talk", timeout: { seconds: secondsOfTurn, handler: "silence" } };
}

// Мягкий режим — короче ответы; выключен — можно рассказать чуть подробнее, если человек сам просит.
function persona() {
  const lines = [...(english() ? PERSONA.en : PERSONA.ru)];
  if (host.settings.get("gentle") === false) {
    lines[1] = english()
      ? "Speak simply, warmly and briefly: two or three sentences if the person asks you to tell more."
      : "Говори просто, тепло и коротко: две-три фразы, если человек сам просит рассказать.";
  }
  return lines.join(" ");
}

// «Поговорим»: начинаем разговор. Историю прошлого разговора не тащим — каждый раз с чистого листа.
export function start({ request }) {
  const device = deviceOf(request);
  host.kv.set(`open:${device}`, Date.now());
  host.kv.set(`asked:${device}`, 0);
  host.kv.delete(`turns:${device}`);
  return {
    say: tr("start"),
    continue: nextTurn(seconds()),
  };
}

// Слова человека в разговоре: отвечает модель шлюза, разговор продолжается.
export function talk({ text, request }) {
  const device = deviceOf(request);
  // Стоп-фразы внутри открытого разговора: шлюз отдаёт их сюда как продолжение,
  // поэтому закрываем разговор здесь, а не только через интент stop.
  const t = String(text ?? "")
    .toLowerCase()
    .replace(/[.,!?…;:]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (STOP.some((phrase) => t === phrase || t.startsWith(phrase + " ") || t.includes(phrase))) {
    host.kv.delete(`open:${device}`);
    host.kv.delete(`asked:${device}`);
    host.kv.delete(`turns:${device}`);
    return { say: tr("stop") };
  }
  const first = !host.kv.get(`turns:${device}`);
  host.kv.set(`open:${device}`, Date.now());
  host.kv.set(`asked:${device}`, 0);
  host.kv.set(`turns:${device}`, 1);
  return {
    model: {
      system: persona(),
      prompt: String(text ?? ""),
      key: `sobesednik:${device}`,
      fresh: first,
    },
    continue: nextTurn(seconds()),
  };
}

// Тишина: один раз переспрашиваем, на второй — прощаемся и отпускаем человека.
export function silence({ request }) {
  const device = deviceOf(request);
  const asked = Number(host.kv.get(`asked:${device}`) ?? 0) + 1;
  host.kv.set(`asked:${device}`, asked);
  if (asked >= 2) {
    host.kv.delete(`open:${device}`);
    host.kv.delete(`asked:${device}`);
    host.kv.delete(`turns:${device}`);
    return { say: tr("gone") };
  }
  return { say: tr("here"), continue: nextTurn(seconds()) };
}

// «Хватит болтать»: прощаемся, разговор кончается — в ответе нет `continue`.
export function stop({ request }) {
  const device = deviceOf(request);
  host.kv.delete(`open:${device}`);
  host.kv.delete(`asked:${device}`);
  host.kv.delete(`turns:${device}`);
  return { say: tr("stop") };
}
