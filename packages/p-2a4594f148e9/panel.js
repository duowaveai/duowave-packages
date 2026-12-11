// VPN — окно приложения и виджет стола (docs/plans/own-server.md шлюза, этап 3).
// С 0.1.2 (образец владельца 16.11 — телефонный VPN, «одно место»): всё о VPN — в разделе пульта «VPN»
// (`go("egress")`): большой переключатель, локации, кто идёт через сервер, подписки, страна дома. Его функции
// (`status`, `select`, `check`, `refresh`, `add`, `remove`, `rename`) пульт зовёт сам. Окно открывает этот раздел
// сразу; задерживает только одно — «да» на «VPN → Сеть шлюза»: спросить его может лишь само приложение.
// Ссылки и пароли окно не видит никогда: программа отдаёт только имена, страны, состояние и хост подписки.
import { h } from "preact";
import { useCallback, useEffect, useState } from "preact/hooks";
import { Action, Note, askRights, definePlugin, icons, rights, t as translate, useApi, usePanelState, useT } from "@duowave/panel-sdk";

const ID = "p-2a4594f148e9"; // id пакета — случайный (README, «Правила каталога»)
/** The panel's section of the VPN: the switch, locations, settings, subscriptions. */
const SCREEN = "egress";

const T = {
  ru: {
    title: "VPN",
    source: "приложение",
    opening: "Открываю VPN…",
    about: "Свой сервер для DuoWave: переключатель, локации, кто идёт через сервер и подписки — в разделе «VPN».",
    open: "Открыть VPN",
    rightsWait: "Шлюз ещё не пускает VPN: нужно ваше «да» на «VPN → Сеть шлюза». Пока его нет, всё ходит напрямую.",
    allow: "Разрешить",
    widgetNone: "Не подключено",
    up: "работает",
    down: "не отвечает",
    starting: "запускается",
  },
  en: {
    title: "VPN",
    source: "app",
    opening: "Opening the VPN…",
    about: "Your own server for DuoWave: the switch, locations, who goes through the server and subscriptions — in the “VPN” section.",
    open: "Open the VPN",
    rightsWait: "The gateway does not let the VPN in yet: it needs your “yes” to “VPN → Gateway network”. Until then everything goes directly.",
    allow: "Allow",
    widgetNone: "Not connected",
    up: "works",
    down: "not answering",
    starting: "starting",
  },
  de: {
    title: "VPN",
    source: "App",
    opening: "VPN wird geöffnet…",
    about: "Ihr eigener Server für DuoWave: der Schalter, Standorte, wer über den Server geht, und Abos finden Sie im Bereich „VPN“.",
    open: "VPN öffnen",
    rightsWait: "Das Gateway lässt das VPN noch nicht zu: Es braucht Ihr „Ja“ zu „VPN → Gateway-Netzwerk“. Bis dahin geht alles direkt.",
    allow: "Erlauben",
    widgetNone: "Nicht verbunden",
    up: "läuft",
    down: "antwortet nicht",
    starting: "startet",
  },
  es: {
    title: "VPN",
    source: "aplicación",
    opening: "Abriendo la VPN…",
    about: "Tu propio servidor para DuoWave: el interruptor, las ubicaciones, qué pasa por el servidor y las suscripciones, en la sección «VPN».",
    open: "Abrir la VPN",
    rightsWait: "La pasarela todavía no deja entrar a la VPN: necesita tu «sí» en «VPN → Red de la pasarela». Hasta entonces todo va directo.",
    allow: "Permitir",
    widgetNone: "No conectada",
    up: "funciona",
    down: "no responde",
    starting: "iniciando",
  },
  fr: {
    title: "VPN",
    source: "application",
    opening: "Ouverture du VPN…",
    about: "Votre propre serveur pour DuoWave : l’interrupteur, les emplacements, qui passe par le serveur et les abonnements se trouvent dans la section « VPN ».",
    open: "Ouvrir le VPN",
    rightsWait: "La passerelle ne laisse pas encore passer le VPN : il faut votre accord pour « VPN → Réseau de la passerelle ». En attendant, tout passe en direct.",
    allow: "Autoriser",
    widgetNone: "Non connecté",
    up: "fonctionne",
    down: "ne répond pas",
    starting: "démarrage",
  },
  pt: {
    title: "VPN",
    source: "aplicativo",
    opening: "Abrindo a VPN…",
    about: "Seu próprio servidor para o DuoWave: o interruptor, os locais, quem passa pelo servidor e as assinaturas ficam na seção “VPN”.",
    open: "Abrir a VPN",
    rightsWait: "O gateway ainda não deixa a VPN entrar: precisa do seu “sim” em “VPN → Rede do gateway”. Até lá, tudo vai direto.",
    allow: "Permitir",
    widgetNone: "Não conectada",
    up: "funcionando",
    down: "sem resposta",
    starting: "iniciando",
  },
  uk: {
    title: "VPN",
    source: "застосунок",
    opening: "Відкриваю VPN…",
    about: "Ваш власний сервер для DuoWave: перемикач, локації, хто йде через сервер і підписки — у розділі «VPN».",
    open: "Відкрити VPN",
    rightsWait: "Шлюз поки не пускає VPN: потрібне ваше «так» для «VPN → Мережа шлюзу». Доти все йде напряму.",
    allow: "Дозволити",
    widgetNone: "Не підключено",
    up: "працює",
    down: "не відповідає",
    starting: "запускається",
  },
  tr: {
    title: "VPN",
    source: "uygulama",
    opening: "VPN açılıyor…",
    about: "DuoWave için kendi sunucun: anahtar, konumlar, kimin sunucudan geçeceği ve abonelikler “VPN” bölümünde.",
    open: "VPN’i aç",
    rightsWait: "Ağ geçidi VPN’e henüz izin vermiyor: “VPN → Ağ geçidi ağı” için senin “evet” demen gerekiyor. O zamana kadar her şey doğrudan gider.",
    allow: "İzin ver",
    widgetNone: "Bağlı değil",
    up: "çalışıyor",
    down: "yanıt vermiyor",
    starting: "başlıyor",
  },
  bn: {
    title: "VPN",
    source: "অ্যাপ",
    opening: "VPN খুলছে…",
    about: "DuoWave-এর জন্য আপনার নিজের সার্ভার: সুইচ, লোকেশন, কে সার্ভার দিয়ে যাবে আর সাবস্ক্রিপশন, সবই “VPN” অংশে।",
    open: "VPN খুলুন",
    rightsWait: "গেটওয়ে এখনও VPN-কে ঢুকতে দিচ্ছে না: “VPN → গেটওয়ের নেটওয়ার্ক”-এ আপনার “হ্যাঁ” দরকার। ততক্ষণ সব সরাসরি যায়।",
    allow: "অনুমতি দিন",
    widgetNone: "যুক্ত নেই",
    up: "চলছে",
    down: "সাড়া দিচ্ছে না",
    starting: "চালু হচ্ছে",
  },
  hi: {
    title: "VPN",
    source: "ऐप",
    opening: "VPN खुल रहा है…",
    about: "DuoWave के लिए आपका अपना सर्वर: स्विच, लोकेशन, कौन सर्वर से होकर जाएगा और सब्सक्रिप्शन, सब “VPN” सेक्शन में।",
    open: "VPN खोलें",
    rightsWait: "गेटवे अभी VPN को अंदर नहीं आने देता: “VPN → गेटवे नेटवर्क” के लिए आपकी “हाँ” चाहिए। तब तक सब सीधे चलता है।",
    allow: "इजाज़त दें",
    widgetNone: "जुड़ा नहीं है",
    up: "चल रहा है",
    down: "जवाब नहीं दे रहा",
    starting: "शुरू हो रहा है",
  },
  id: {
    title: "VPN",
    source: "aplikasi",
    opening: "Membuka VPN…",
    about: "Server milikmu sendiri untuk DuoWave: sakelar, lokasi, apa yang lewat server, dan langganan ada di bagian “VPN”.",
    open: "Buka VPN",
    rightsWait: "Gateway belum mengizinkan VPN masuk: perlu “ya” darimu untuk “VPN → Jaringan gateway”. Sampai saat itu semuanya lewat jalur langsung.",
    allow: "Izinkan",
    widgetNone: "Tidak terhubung",
    up: "berjalan",
    down: "tidak menjawab",
    starting: "memulai",
  },
  tl: {
    title: "VPN",
    source: "app",
    opening: "Binubuksan ang VPN…",
    about: "Sarili mong server para sa DuoWave: ang switch, mga lokasyon, kung ano ang dadaan sa server, at mga subscription. Nasa seksyong “VPN” ang lahat ng ito.",
    open: "Buksan ang VPN",
    rightsWait: "Hindi pa pinapapasok ng gateway ang VPN: kailangan nito ang “oo” mo sa “VPN → Network ng gateway”. Hanggang doon, direkta ang lahat.",
    allow: "Payagan",
    widgetNone: "Hindi nakakonekta",
    up: "gumagana",
    down: "hindi sumasagot",
    starting: "nagsisimula",
  },
  ur: {
    title: "VPN",
    source: "ایپ",
    opening: "VPN کھل رہا ہے…",
    about: "DuoWave کے لیے آپ کا اپنا سرور: سوئچ، مقامات، کون سرور سے جائے اور سبسکرپشنز، سب “VPN” کے حصے میں۔",
    open: "VPN کھولیں",
    rightsWait: "گیٹ وے ابھی VPN کو اندر نہیں آنے دیتا: “VPN → گیٹ وے نیٹ ورک” کے لیے آپ کی “ہاں” چاہیے۔ تب تک سب کچھ سیدھا جاتا ہے۔",
    allow: "اجازت دیں",
    widgetNone: "جڑا ہوا نہیں",
    up: "چل رہا ہے",
    down: "جواب نہیں دے رہا",
    starting: "شروع ہو رہا ہے",
  },
  vi: {
    title: "VPN",
    source: "ứng dụng",
    opening: "Đang mở VPN…",
    about: "Máy chủ riêng của bạn cho DuoWave: công tắc, vị trí, phần nào đi qua máy chủ và các gói đăng ký nằm trong mục “VPN”.",
    open: "Mở VPN",
    rightsWait: "Cổng chưa cho VPN vào: cần bạn đồng ý với “VPN → Mạng của cổng”. Trước đó mọi thứ đều đi thẳng.",
    allow: "Cho phép",
    widgetNone: "Chưa kết nối",
    up: "đang chạy",
    down: "không phản hồi",
    starting: "đang khởi động",
  },};

/** The flag emoji of a country code: two regional indicator letters. */
function flag(code) {
  if (!code || !/^[A-Za-z]{2}$/.test(code)) return "";
  return String.fromCodePoint(...[...code.toUpperCase()].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

/** A name starts with its flag already — no second one. */
function withFlag(name, country) {
  if (!name) return "";
  if (/^\p{Regional_Indicator}{2}/u.test(name)) return name;
  const mark = flag(country);
  return mark ? `${mark} ${name}` : name;
}

/** Whether the owner still has to say «да» to «VPN → Сеть шлюза»: null — not known yet. */
function useRightsPending() {
  const [pending, setPending] = useState(null);
  const look = useCallback(async () => {
    try {
      const state = await rights();
      setPending(state.asked.some((one) => one.right === "call:system/network" && !one.allowed));
    } catch {
      setPending(false);
    }
  }, []);
  useEffect(() => {
    look();
  }, [look]);
  return { pending, look };
}

/** The window: straight to the panel's «VPN»; only the «да» to «Сеть шлюза» keeps it here. */
function Screen() {
  const tr = useT(T);
  const panel = usePanelState();
  const { pending, look } = useRightsPending();
  useEffect(() => {
    if (pending === false) panel.go(SCREEN);
    // Once the answer is known: the window opens the section, not again on every redraw.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending]);
  return h(
    "section",
    { class: "card glass os-card" },
    h("h2", { class: "t-title-xs m-0" }, tr("title")),
    pending
      ? h(Note, { tone: "warning" }, tr("rightsWait"))
      : h(Note, null, pending === null ? tr("opening") : tr("about")),
    h(
      "div",
      { class: "os-actions" },
      pending &&
        h(Action, {
          label: tr("allow"),
          tone: "on",
          onClick: async () => {
            await askRights();
            look();
          },
        }),
      h(Action, { label: tr("open"), tone: pending ? undefined : "on", onClick: () => panel.go(SCREEN) }),
    ),
  );
}

/** On the desk: how the connections are; «Открыть» — the panel's «VPN». */
function Tile() {
  const tr = useT(T);
  const panel = usePanelState();
  const api = useApi(ID);
  const [status, setStatus] = useState(null);
  useEffect(() => {
    let alive = true;
    const read = () =>
      api.call("status").then(
        (answer) => alive && setStatus(answer),
        () => undefined,
      );
    read();
    const timer = setInterval(read, 15000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [api]);
  const connections = status?.connections ?? [];
  return h(
    "div",
    { class: "w-rows" },
    connections.length === 0 && h("div", { class: "w-row" }, h("span", { class: "w-cap" }, tr("widgetNone"))),
    connections.slice(0, 3).map((one) =>
      h(
        "div",
        { class: "w-row", key: one.id },
        h("span", null, withFlag(one.current || one.name, one.country)),
        h("span", { class: `w-cap${one.state === "down" ? " os-dead" : ""}` }, tr(one.state)),
      ),
    ),
    h("button", { type: "button", class: "w-btn", onClick: () => panel.go(SCREEN) }, tr("open")),
  );
}

export default definePlugin({
  id: ID,
  sections: [{ id: ID, title: translate(T, "title"), icon: icons.globe, Screen, nav: "link" }],
  slots: {
    "desk.widgets": [
      { id: "state", title: translate(T, "title"), icon: icons.globe, size: "small", source: translate(T, "source"), Component: Tile },
    ],
  },
});
