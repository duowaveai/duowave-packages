// «Собеседник»: разговор по кодовой фразе.
//
// Как это устроено (Host API 2):
// - start   — на «поговорим»: короткая речь и `continue` — дальше слова человека идут сюда, в talk;
// - talk    — слова человека в разговоре: отвечает модель шлюза (`model`), и `continue` держит разговор;
// - silence — человек молчит `silence` секунд: переспрашиваем один раз, на второй тишине прощаемся;
// - stop    — «хватит болтать» вне разговора, который шлюз уже закрыл: прощаемся. Разговора нет — «не моё» (null).
//
// Что делает шлюз, а не мы:
// - без «Алиса» колонка слушает около 5 секунд после своей речи; дальше человек отвечает с «Алиса», слова всё равно
//   идут сюда;
// - разговор живёт 3 минуты после последних слов человека, речь по таймеру их не продлевает. Две тишины и ответ
//   должны уложиться в эти 3 минуты, поэтому тишина — не больше 60 секунд;
// - пока идёт разговор, все фразы идут сюда, кроме управления колонкой («стоп», «громче», таймеры, будильники).
//   У модели в разговоре нет инструментов: погода, радио и остальное — после «хватит болтать»;
// - таймер тишины говорит только колонка. На компьютере разговор идёт, но «ты здесь?» не звучит.

const DEFAULT_SILENCE = 30;
const MIN_SILENCE = 10;
const MAX_SILENCE = 60;
// Шлюз держит разговор столько после последних слов человека (plugins/skill.rs, GOING_MS).
const GOING_MS = 3 * 60_000;

const T = {
  ru: {
    start: "Конечно, давай поговорим. Как у тебя сегодня дела?",
    stop: "Хорошо, спасибо за разговор. Если захочешь, просто скажи «поговорим».",
    here: "Ты здесь? Я слушаю.",
    gone: "Кажется, ты задумался или ушёл. Если захочешь поговорить, скажи «поговорим».",
  },
  en: {
    start: "Sure, let's talk. How are you doing today?",
    stop: "Alright, thanks for the talk. Whenever you like, just say “let's talk”.",
    here: "Are you there? I'm listening.",
    gone: "It seems you're deep in thought or away. If you want to talk, say “let's talk”.",
  },
  de: {
    start: "Gern, lass uns reden. Wie geht es dir heute?",
    stop: "Gut, danke fürs Gespräch. Wenn du magst, sag einfach „lass uns reden“.",
    here: "Bist du noch da? Ich höre zu.",
    gone: "Du bist wohl in Gedanken oder weg. Wenn du reden möchtest, sag „lass uns reden“.",
  },
  es: {
    start: "Claro, hablemos. ¿Qué tal tu día?",
    stop: "Vale, gracias por la charla. Cuando quieras, di «hablemos».",
    here: "¿Sigues ahí? Te escucho.",
    gone: "Parece que estás pensando o te has ido. Si quieres hablar, di «hablemos».",
  },
  fr: {
    start: "Bien sûr, parlons. Comment se passe ta journée ?",
    stop: "D'accord, merci pour la discussion. Quand tu veux, dis « parlons ».",
    here: "Tu es là ? Je t'écoute.",
    gone: "On dirait que tu réfléchis ou que tu es parti. Si tu veux parler, dis « parlons ».",
  },
  pt: {
    start: "Claro, vamos conversar. Como está o seu dia?",
    stop: "Tudo bem, obrigado pela conversa. Quando quiser, diga «vamos conversar».",
    here: "Você ainda está aí? Estou ouvindo.",
    gone: "Parece que você está pensando ou saiu. Se quiser conversar, diga «vamos conversar».",
  },
  uk: {
    start: "Звісно, давай поговоримо. Як у тебе сьогодні справи?",
    stop: "Добре, дякую за розмову. Якщо захочеш, просто скажи «поговоримо».",
    here: "Ти тут? Я слухаю.",
    gone: "Здається, ти замислився або пішов. Якщо захочеш поговорити, скажи «поговоримо».",
  },
  tr: {
    start: "Tabii, konuşalım. Bugün nasılsın?",
    stop: "Peki, sohbet için teşekkürler. İstediğinde «konuşalım» demen yeterli.",
    here: "Orada mısın? Dinliyorum.",
    gone: "Galiba düşüncelisin ya da gittin. Konuşmak istersen «konuşalım» de.",
  },
  hi: {
    start: "ज़रूर, चलो बात करते हैं। आज तुम्हारा दिन कैसा रहा?",
    stop: "ठीक है, बातचीत के लिए धन्यवाद। जब चाहो, बस «चलो बात करते हैं» कहना।",
    here: "क्या तुम वहाँ हो? बोलो, मैं यहीं हूँ।",
    gone: "लगता है तुम सोच में हो या कहीं चले गए। बात करनी हो तो «चलो बात करते हैं» कहना।",
  },
  bn: {
    start: "অবশ্যই, চলো কথা বলি। আজ তোমার দিন কেমন কাটছে?",
    stop: "ঠিক আছে, কথা বলার জন্য ধন্যবাদ। চাইলে শুধু বলো «চলো কথা বলি»।",
    here: "তুমি কি আছ? বলো, আমি শুনছি।",
    gone: "মনে হচ্ছে তুমি ভাবছ বা চলে গেছ। কথা বলতে চাইলে বলো «চলো কথা বলি»।",
  },
  id: {
    start: "Tentu, ayo ngobrol. Bagaimana harimu?",
    stop: "Baik, terima kasih sudah ngobrol. Kalau mau, bilang saja «ayo ngobrol».",
    here: "Kamu masih di sana? Aku mendengarkan.",
    gone: "Sepertinya kamu sedang berpikir atau pergi. Kalau mau ngobrol, bilang «ayo ngobrol».",
  },
  tl: {
    start: "Sige, mag-usap tayo. Kumusta ang araw mo?",
    stop: "Sige, salamat sa kuwentuhan. Kapag gusto mo, sabihin lang ang «mag-usap tayo».",
    here: "Nandiyan ka pa ba? Nakikinig ako.",
    gone: "Mukhang nag-iisip ka o umalis ka na. Kung gusto mong mag-usap, sabihin ang «mag-usap tayo».",
  },
  ur: {
    start: "ضرور، آؤ بات کرتے ہیں۔ آج تمہارا دن کیسا گزرا؟",
    stop: "ٹھیک ہے، بات چیت کا شکریہ۔ جب چاہو، بس «آؤ بات کرتے ہیں» کہنا۔",
    here: "کیا تم وہاں ہو؟ بولو، میں یہیں ہوں۔",
    gone: "لگتا ہے تم سوچ میں ہو یا کہیں چلے گئے۔ بات کرنی ہو تو «آؤ بات کرتے ہیں» کہنا۔",
  },
  vi: {
    start: "Được chứ, mình nói chuyện nhé. Hôm nay của bạn thế nào?",
    stop: "Được rồi, cảm ơn vì cuộc trò chuyện. Khi nào muốn, cứ nói «nói chuyện nhé».",
    here: "Bạn còn đó không? Mình đang nghe.",
    gone: "Có vẻ bạn đang suy nghĩ hoặc đã đi. Nếu muốn nói chuyện, hãy nói «nói chuyện nhé».",
  },
};

// Роль для модели — по-английски при любом языке дома: модель её понимает и отвечает на языке человека.
const PERSONA = [
  "You are a kind companion, the home's voice assistant.",
  "Speak simply, warmly and briefly: one or two sentences, no more than 25 words.",
  "Don't argue or lecture. Take an interest in the person's day, the weather, what they enjoy, and ask one simple question at the end.",
  "Don't give medical, legal or financial advice: say it's better to discuss that with a doctor or someone close.",
  "If the person is sad, sympathize and suggest talking about something pleasant.",
  "Don't speak about yourself in the third person. If asked directly whether you are a program, say honestly that you are a voice assistant.",
  "Always reply in the language the person speaks.",
];
const LONGER = "Speak simply and warmly: two or three sentences if the person asks you to tell more.";

// Конец разговора внутри него: фраза целиком или её начало («хватит болтать, мне пора»).
const STOP = [
  "хватит болтать", "хватит разговора", "давай закончим", "закончим разговор", "закончи разговор",
  "stop talking", "end the conversation", "that's enough talking", "let's stop talking",
  "hör auf zu reden", "beende das gespräch", "genug geredet",
  "deja de hablar", "termina la conversación", "basta de charla",
  "arrête de parler", "termine la conversation", "assez parlé",
  "pare de conversar", "termine a conversa", "chega de conversa",
  "досить балакати", "закінчимо розмову", "закінчи розмову",
  "konuşmayı bitir", "sohbeti bitir", "yeter bu kadar",
  "बात खत्म करो", "बातचीत बंद करो", "बस बहुत हुआ",
  "কথা বন্ধ করো", "কথা শেষ করো", "যথেষ্ট কথা হয়েছে",
  "berhenti ngobrol", "akhiri percakapan", "cukup ngobrolnya",
  "tama na ang usapan", "tapusin ang usapan", "itigil ang usapan",
  "بات ختم کرو", "گفتگو بند کرو", "بس بہت ہو گیا",
  "dừng nói chuyện", "kết thúc cuộc trò chuyện", "nói chuyện đủ rồi",
];
// Прощание — только фразой целиком: «пока не знаю» разговор не кончает.
const GOODBYE = [
  "до свидания", "пока", "пока пока",
  "goodbye", "bye", "bye bye",
  "tschüss", "auf wiedersehen",
  "adiós", "hasta luego",
  "au revoir",
  "tchau", "adeus",
  "до побачення", "бувай",
  "görüşürüz", "hoşça kal",
  "अलविदा", "फिर मिलेंगे",
  "বিদায়", "আবার দেখা হবে",
  "sampai jumpa", "dadah",
  "paalam",
  "خدا حافظ", "اللہ حافظ",
  "tạm biệt",
];

const tr = (key) => host.i18n.t(T, key);

// Без знаков и лишних пробелов, строчными: так сравниваются и слова человека, и фразы выше.
function plain(text) {
  return String(text ?? "")
    .toLowerCase()
    .replace(/[.,!?…;:¡¿«»"“”„'’()\-–—।॥۔،؟]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
const STOP_PLAIN = STOP.map(plain);
const GOODBYE_PLAIN = GOODBYE.map(plain);

function ends(text) {
  const words = plain(text);
  if (!words) return false;
  return GOODBYE_PLAIN.includes(words) || STOP_PLAIN.some((phrase) => words === phrase || words.startsWith(phrase + " "));
}

function seconds() {
  const raw = Number(host.settings.get("silence"));
  if (!Number.isFinite(raw) || raw <= 0) return DEFAULT_SILENCE;
  return Math.min(MAX_SILENCE, Math.max(MIN_SILENCE, Math.round(raw)));
}

function deviceOf(request) {
  return String(request?.device ?? request?.station ?? "default").slice(0, 60);
}

function nextTurn() {
  return { handler: "talk", timeout: { seconds: seconds(), handler: "silence" } };
}

function close(device) {
  host.kv.delete(`open:${device}`);
  host.kv.delete(`asked:${device}`);
  host.kv.delete(`turns:${device}`);
}

// Идёт ли разговор на этом устройстве: открыт и шлюз его ещё держит.
function open(device) {
  const since = Number(host.kv.get(`open:${device}`) ?? 0);
  return since > 0 && Date.now() - since < GOING_MS;
}

// Мягкий режим — короче ответы; выключен — можно рассказать чуть подробнее, если человек сам просит.
function persona() {
  const lines = [...PERSONA];
  if (host.settings.get("gentle") === false) lines[1] = LONGER;
  return lines.join(" ");
}

// «Поговорим»: начинаем разговор. Историю прошлого разговора не тащим — каждый раз с чистого листа.
export function start({ request }) {
  const device = deviceOf(request);
  host.kv.set(`open:${device}`, Date.now());
  host.kv.set(`asked:${device}`, 0);
  host.kv.delete(`turns:${device}`);
  return { say: tr("start"), continue: nextTurn() };
}

// Слова человека в разговоре: отвечает модель шлюза, разговор продолжается.
export function talk({ text, request }) {
  const device = deviceOf(request);
  // Стоп-фразы в разговоре шлюз отдаёт сюда как продолжение: закрываем разговор здесь.
  if (ends(text)) {
    close(device);
    return { say: tr("stop") };
  }
  const first = !host.kv.get(`turns:${device}`);
  host.kv.set(`open:${device}`, Date.now());
  host.kv.set(`asked:${device}`, 0);
  host.kv.set(`turns:${device}`, 1);
  return {
    model: { system: persona(), prompt: String(text ?? ""), key: `sobesednik:${device}`, fresh: first },
    continue: nextTurn(),
  };
}

// Тишина: один раз переспрашиваем, на второй — прощаемся и отпускаем человека.
export function silence({ request }) {
  const device = deviceOf(request);
  const asked = Number(host.kv.get(`asked:${device}`) ?? 0) + 1;
  if (asked >= 2) {
    close(device);
    return { say: tr("gone") };
  }
  host.kv.set(`asked:${device}`, asked);
  return { say: tr("here"), continue: nextTurn() };
}

// «Хватит болтать», когда шлюз разговор уже не держит: прощаемся, если он был. Не было — «не моё».
export function stop({ request }) {
  const device = deviceOf(request);
  if (!open(device)) return null;
  close(device);
  return { say: tr("stop") };
}
