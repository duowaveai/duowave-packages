// «Радио Garden» в окне пульта: город, режим (популярное или рядом) и список станций.
// Станции играют голосом — «включи радио Garden»; окно только выбирает город и режим. A section with nav: "link":
// no place in the panel's menu, it opens from the app («Открыть»), as the built-in «Радио» does.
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
    sourceNote: "Источник: неофициальный API Radio Garden. Он может измениться или перестать работать.",
    city: "Город",
    cityHint: "Если пусто, берётся город из «Настройки» → «Подключения» → «Погода». Сейчас: {place}. Если город есть в разных странах, уточните: «Varna, Russia».",
    cityPlaceholder: "Оренбург",
    mode: "Что играть",
    modeHint: "Популярное: станции, которые слушают в стране города. Популярное и рядом: сначала популярное, затем станции около города.",
    popular: "Популярное",
    local: "Популярное и рядом",
    resume: "Продолжать последнюю волну",
    resumeHint: "«Включи радио» после выключения играет ту же станцию.",
    save: "Сохранить",
    saved: "Сохранено.",
    saveFailed: "Не сохранилось. Попробуйте ещё раз.",
    stations: "Станции",
    empty: "Станций нет. Проверьте город и сеть.",
    loading: "Читаю список…",
    preparing: "Собираю станции Radio Garden. Откройте окно ещё раз через минуту.",
    silent: "колонка молчала",
    now: "Сейчас играет: {title}",
    where: "{place} · {country}",
    howToPlay: "Включить станцию: «включи радио Garden» или «включи радио {station}».",
    meta: "Станций: {n}",
  },
  en: {
    title: "Radio Garden",
    sourceNote: "The source is Radio Garden's unofficial API. It may change or stop working.",
    city: "City",
    cityHint: "When empty, the city from Settings → Connections → Weather is used. Now: {place}. If the name exists in several countries, add the country: “Varna, Russia”.",
    cityPlaceholder: "Manchester",
    mode: "What to play",
    modeHint: "Popular: stations people listen to in the city's country. Popular and nearby: popular first, then stations around the city.",
    popular: "Popular",
    local: "Popular and nearby",
    resume: "Resume the last station",
    resumeHint: "“Play radio” after the radio was off plays the same station.",
    save: "Save",
    saved: "Saved.",
    saveFailed: "Not saved. Try again.",
    stations: "Stations",
    empty: "No stations. Check the city and the network.",
    loading: "Reading the list…",
    preparing: "Gathering Radio Garden stations. Open the window again in a minute.",
    silent: "the speaker was silent",
    now: "Now playing: {title}",
    where: "{place} · {country}",
    howToPlay: "To play: “play garden radio” or “play radio {station}”.",
    meta: "Stations: {n}",
  },
  de: {
    title: "Radio Garden",
    sourceNote: "Die Quelle ist die inoffizielle API von Radio Garden. Sie kann sich ändern oder ausfallen.",
    city: "Stadt",
    cityHint: "Leer: Es gilt die Stadt aus Settings → Connections → Weather. Jetzt: {place}. Gibt es den Namen in mehreren Ländern, ergänze das Land: „Varna, Russia“.",
    cityPlaceholder: "Leipzig",
    mode: "Was spielen",
    modeHint: "Beliebt: Sender, die im Land der Stadt gehört werden. Beliebt und in der Nähe: erst beliebte, dann Sender rund um die Stadt.",
    popular: "Beliebt",
    local: "Beliebt und in der Nähe",
    resume: "Letzten Sender fortsetzen",
    resumeHint: "„Spiel Radio“ nach dem Ausschalten spielt denselben Sender.",
    save: "Speichern",
    saved: "Gespeichert.",
    saveFailed: "Nicht gespeichert. Versuch es noch einmal.",
    stations: "Sender",
    empty: "Keine Sender. Prüfe die Stadt und das Netz.",
    loading: "Lese die Liste…",
    preparing: "Ich sammle Sender von Radio Garden. Öffne das Fenster in einer Minute noch einmal.",
    silent: "der Lautsprecher blieb stumm",
    now: "Es läuft: {title}",
    where: "{place} · {country}",
    howToPlay: "Zum Abspielen: „spiel Garden Radio“ oder „spiel Radio {station}“.",
    meta: "Sender: {n}",
  },
  es: {
    title: "Radio Garden",
    sourceNote: "La fuente es la API no oficial de Radio Garden. Puede cambiar o dejar de funcionar.",
    city: "Ciudad",
    cityHint: "Si está vacío, se usa la ciudad de Settings → Connections → Weather. Ahora: {place}. Si el nombre existe en varios países, añade el país: «Varna, Russia».",
    cityPlaceholder: "Valencia",
    mode: "Qué poner",
    modeHint: "Populares: emisoras que se escuchan en el país de la ciudad. Populares y cercanas: primero las populares, luego las de alrededor.",
    popular: "Populares",
    local: "Populares y cercanas",
    resume: "Seguir con la última emisora",
    resumeHint: "«Pon la radio» después de apagarla pone la misma emisora.",
    save: "Guardar",
    saved: "Guardado.",
    saveFailed: "No se guardó. Inténtalo de nuevo.",
    stations: "Emisoras",
    empty: "No hay emisoras. Revisa la ciudad y la red.",
    loading: "Leyendo la lista…",
    preparing: "Estoy reuniendo emisoras de Radio Garden. Abre la ventana otra vez en un minuto.",
    silent: "el altavoz no sonó",
    now: "Suena: {title}",
    where: "{place} · {country}",
    howToPlay: "Para escuchar: «pon radio Garden» o «pon la radio {station}».",
    meta: "Emisoras: {n}",
  },
  fr: {
    title: "Radio Garden",
    sourceNote: "La source est l’API non officielle de Radio Garden. Elle peut changer ou cesser de fonctionner.",
    city: "Ville",
    cityHint: "Si vide, la ville de Settings → Connections → Weather est utilisée. Maintenant : {place}. Si le nom existe dans plusieurs pays, ajoutez le pays : « Varna, Russia ».",
    cityPlaceholder: "Lyon",
    mode: "Quoi écouter",
    modeHint: "Populaires : stations écoutées dans le pays de la ville. Populaires et proches : d’abord les populaires, puis les stations autour de la ville.",
    popular: "Populaires",
    local: "Populaires et proches",
    resume: "Reprendre la dernière station",
    resumeHint: "« Mets la radio » après l’arrêt reprend la même station.",
    save: "Enregistrer",
    saved: "Enregistré.",
    saveFailed: "Pas enregistré. Réessayez.",
    stations: "Stations",
    empty: "Aucune station. Vérifiez la ville et le réseau.",
    loading: "Lecture de la liste…",
    preparing: "Je rassemble les stations de Radio Garden. Rouvrez la fenêtre dans une minute.",
    silent: "l’enceinte est restée muette",
    now: "En cours : {title}",
    where: "{place} · {country}",
    howToPlay: "Pour écouter : « mets radio Garden » ou « mets la radio {station} ».",
    meta: "Stations : {n}",
  },
  pt: {
    title: "Radio Garden",
    sourceNote: "A fonte é a API não oficial do Radio Garden. Ela pode mudar ou deixar de funcionar.",
    city: "Cidade",
    cityHint: "Se estiver vazio, é usada a cidade de Settings → Connections → Weather. Agora: {place}. Se o nome existir em vários países, acrescente o país: “Varna, Russia”.",
    cityPlaceholder: "Curitiba",
    mode: "O que tocar",
    modeHint: "Populares: rádios ouvidas no país da cidade. Populares e próximas: primeiro as populares, depois as rádios ao redor da cidade.",
    popular: "Populares",
    local: "Populares e próximas",
    resume: "Continuar a última rádio",
    resumeHint: "“Liga o rádio” depois de desligar toca a mesma rádio.",
    save: "Salvar",
    saved: "Salvo.",
    saveFailed: "Não foi salvo. Tente de novo.",
    stations: "Rádios",
    empty: "Nenhuma rádio. Verifique a cidade e a rede.",
    loading: "Lendo a lista…",
    preparing: "Estou reunindo as rádios do Radio Garden. Abra a janela de novo daqui a um minuto.",
    silent: "a caixa ficou em silêncio",
    now: "Tocando: {title}",
    where: "{place} · {country}",
    howToPlay: "Para tocar: “toca rádio Garden” ou “toca a rádio {station}”.",
    meta: "Rádios: {n}",
  },
  uk: {
    title: "Радіо Garden",
    sourceNote: "Джерело: неофіційний API Radio Garden. Він може змінитися або перестати працювати.",
    city: "Місто",
    cityHint: "Якщо порожньо, береться місто з Settings → Connections → Weather. Зараз: {place}. Якщо місто є в різних країнах, уточніть: «Varna, Russia».",
    cityPlaceholder: "Львів",
    mode: "Що грати",
    modeHint: "Популярне: станції, які слухають у країні міста. Популярне й поруч: спершу популярне, потім станції біля міста.",
    popular: "Популярне",
    local: "Популярне й поруч",
    resume: "Продовжувати останню хвилю",
    resumeHint: "«Увімкни радіо» після вимкнення грає ту саму станцію.",
    save: "Зберегти",
    saved: "Збережено.",
    saveFailed: "Не збереглося. Спробуйте ще раз.",
    stations: "Станції",
    empty: "Станцій немає. Перевірте місто й мережу.",
    loading: "Читаю список…",
    preparing: "Збираю станції Radio Garden. Відкрийте вікно ще раз за хвилину.",
    silent: "колонка мовчала",
    now: "Зараз грає: {title}",
    where: "{place} · {country}",
    howToPlay: "Увімкнути станцію: «увімкни радіо Garden» або «увімкни радіо {station}».",
    meta: "Станцій: {n}",
  },
  tr: {
    title: "Radio Garden",
    sourceNote: "Kaynak, Radio Garden'ın resmî olmayan API'si. Değişebilir ya da çalışmayı bırakabilir.",
    city: "Şehir",
    cityHint: "Boşsa Settings → Connections → Weather bölümündeki şehir kullanılır. Şu an: {place}. İsim birkaç ülkede varsa ülkeyi ekleyin: “Varna, Russia”.",
    cityPlaceholder: "İzmir",
    mode: "Ne çalsın",
    modeHint: "Popüler: şehrin ülkesinde dinlenen istasyonlar. Popüler ve yakın: önce popüler, sonra şehrin çevresindeki istasyonlar.",
    popular: "Popüler",
    local: "Popüler ve yakın",
    resume: "Son istasyondan devam et",
    resumeHint: "Kapattıktan sonra “radyo aç” aynı istasyonu çalar.",
    save: "Kaydet",
    saved: "Kaydedildi.",
    saveFailed: "Kaydedilmedi. Tekrar deneyin.",
    stations: "İstasyonlar",
    empty: "İstasyon yok. Şehri ve ağı kontrol edin.",
    loading: "Liste okunuyor…",
    preparing: "Radio Garden istasyonlarını topluyorum. Pencereyi bir dakika sonra yeniden açın.",
    silent: "hoparlör sessiz kaldı",
    now: "Şimdi çalıyor: {title}",
    where: "{place} · {country}",
    howToPlay: "Çalmak için: “Garden radyo aç” ya da “radyo {station} aç”.",
    meta: "İstasyon: {n}",
  },
  bn: {
    title: "Radio Garden",
    sourceNote: "উৎস হলো Radio Garden-এর অনানুষ্ঠানিক API। এটি বদলে যেতে বা বন্ধ হয়ে যেতে পারে।",
    city: "শহর",
    cityHint: "ফাঁকা থাকলে Settings → Connections → Weather-এর শহর নেওয়া হয়। এখন: {place}। নামটি একাধিক দেশে থাকলে দেশও লিখুন: “Varna, Russia”।",
    cityPlaceholder: "Dhaka",
    mode: "কী চলবে",
    modeHint: "জনপ্রিয়: শহরের দেশে যে স্টেশন শোনা হয়। জনপ্রিয় ও কাছের: আগে জনপ্রিয়, তারপর শহরের আশেপাশের স্টেশন।",
    popular: "জনপ্রিয়",
    local: "জনপ্রিয় ও কাছের",
    resume: "শেষ স্টেশন থেকে চালাও",
    resumeHint: "বন্ধ করার পর “রেডিও চালাও” বললে একই স্টেশন চলে।",
    save: "সংরক্ষণ",
    saved: "সংরক্ষিত।",
    saveFailed: "সংরক্ষণ হয়নি। আবার চেষ্টা করুন।",
    stations: "স্টেশন",
    empty: "কোনো স্টেশন নেই। শহর আর নেটওয়ার্ক দেখুন।",
    loading: "তালিকা পড়ছি…",
    preparing: "Radio Garden-এর স্টেশন জোগাড় করছি। এক মিনিট পরে উইন্ডোটি আবার খুলুন।",
    silent: "স্পিকার চুপ ছিল",
    now: "এখন চলছে: {title}",
    where: "{place} · {country}",
    howToPlay: "চালাতে বলুন: “গার্ডেন রেডিও চালাও” বা “রেডিও {station} চালাও”।",
    meta: "স্টেশন: {n}",
  },
  hi: {
    title: "Radio Garden",
    sourceNote: "स्रोत Radio Garden का अनौपचारिक API है। यह बदल सकता है या बंद हो सकता है।",
    city: "शहर",
    cityHint: "खाली हो तो Settings → Connections → Weather वाला शहर लिया जाता है। अभी: {place}। अगर नाम कई देशों में है, तो देश भी लिखिए: “Varna, Russia”।",
    cityPlaceholder: "जयपुर",
    mode: "क्या चलाएँ",
    modeHint: "लोकप्रिय: शहर के देश में सुने जाने वाले स्टेशन। लोकप्रिय और पास के: पहले लोकप्रिय, फिर शहर के आसपास के स्टेशन।",
    popular: "लोकप्रिय",
    local: "लोकप्रिय और पास के",
    resume: "आख़िरी स्टेशन से चलाओ",
    resumeHint: "बंद करने के बाद “रेडियो चलाओ” वही स्टेशन चलाता है।",
    save: "सहेजें",
    saved: "सहेज लिया।",
    saveFailed: "सहेजा नहीं गया। फिर से कोशिश कीजिए।",
    stations: "स्टेशन",
    empty: "कोई स्टेशन नहीं। शहर और नेटवर्क जाँचिए।",
    loading: "सूची पढ़ रहा हूँ…",
    preparing: "Radio Garden के स्टेशन जुटा रहा हूँ। एक मिनट बाद विंडो फिर खोलिए।",
    silent: "स्पीकर चुप रहा",
    now: "अभी चल रहा है: {title}",
    where: "{place} · {country}",
    howToPlay: "चलाने के लिए: “गार्डन रेडियो चलाओ” या “रेडियो {station} चलाओ”।",
    meta: "स्टेशन: {n}",
  },
  id: {
    title: "Radio Garden",
    sourceNote: "Sumbernya adalah API tidak resmi Radio Garden. Bisa berubah atau berhenti bekerja.",
    city: "Kota",
    cityHint: "Jika kosong, dipakai kota dari Settings → Connections → Weather. Sekarang: {place}. Jika nama itu ada di beberapa negara, tambahkan negaranya: “Varna, Russia”.",
    cityPlaceholder: "Bandung",
    mode: "Apa yang diputar",
    modeHint: "Populer: stasiun yang didengar di negara kota itu. Populer dan terdekat: yang populer dulu, lalu stasiun di sekitar kota.",
    popular: "Populer",
    local: "Populer dan terdekat",
    resume: "Lanjutkan stasiun terakhir",
    resumeHint: "“Putar radio” setelah dimatikan memutar stasiun yang sama.",
    save: "Simpan",
    saved: "Tersimpan.",
    saveFailed: "Tidak tersimpan. Coba lagi.",
    stations: "Stasiun",
    empty: "Tidak ada stasiun. Periksa kota dan jaringan.",
    loading: "Membaca daftar…",
    preparing: "Sedang mengumpulkan stasiun Radio Garden. Buka jendela lagi semenit lagi.",
    silent: "speaker diam",
    now: "Sedang diputar: {title}",
    where: "{place} · {country}",
    howToPlay: "Untuk memutar: “putar radio Garden” atau “putar radio {station}”.",
    meta: "Stasiun: {n}",
  },
  tl: {
    title: "Radio Garden",
    sourceNote: "Ang pinagmulan ay ang hindi opisyal na API ng Radio Garden. Maaari itong magbago o tumigil.",
    city: "Lungsod",
    cityHint: "Kapag walang laman, ginagamit ang lungsod sa Settings → Connections → Weather. Ngayon: {place}. Kung ang pangalan ay nasa ilang bansa, idagdag ang bansa: “Varna, Russia”.",
    cityPlaceholder: "Cebu",
    mode: "Ano ang patutugtugin",
    modeHint: "Sikat: mga istasyong pinakikinggan sa bansa ng lungsod. Sikat at malapit: sikat muna, saka ang mga istasyon sa paligid ng lungsod.",
    popular: "Sikat",
    local: "Sikat at malapit",
    resume: "Ituloy ang huling istasyon",
    resumeHint: "Ang “buksan ang radyo” matapos itong patayin ay tutugtog ng parehong istasyon.",
    save: "I-save",
    saved: "Na-save.",
    saveFailed: "Hindi na-save. Subukan ulit.",
    stations: "Mga istasyon",
    empty: "Walang istasyon. Tingnan ang lungsod at ang network.",
    loading: "Binabasa ang listahan…",
    preparing: "Iniipon ko ang mga istasyon ng Radio Garden. Buksan ulit ang window pagkalipas ng isang minuto.",
    silent: "tahimik ang speaker",
    now: "Tumutugtog: {title}",
    where: "{place} · {country}",
    howToPlay: "Para tumugtog: “buksan ang radyo Garden” o “buksan ang radyo {station}”.",
    meta: "Mga istasyon: {n}",
  },
  ur: {
    title: "Radio Garden",
    sourceNote: "ذریعہ Radio Garden کا غیر سرکاری API ہے۔ یہ بدل سکتا ہے یا کام کرنا چھوڑ سکتا ہے۔",
    city: "شہر",
    cityHint: "خالی ہو تو Settings → Connections → Weather والا شہر لیا جاتا ہے۔ ابھی: {place}۔ اگر نام کئی ملکوں میں ہو تو ملک بھی لکھیں: “Varna, Russia”۔",
    cityPlaceholder: "لاہور",
    mode: "کیا چلائیں",
    modeHint: "مقبول: شہر کے ملک میں سنے جانے والے اسٹیشن۔ مقبول اور قریب: پہلے مقبول، پھر شہر کے آس پاس کے اسٹیشن۔",
    popular: "مقبول",
    local: "مقبول اور قریب",
    resume: "آخری اسٹیشن سے جاری رکھیں",
    resumeHint: "بند کرنے کے بعد “ریڈیو چلاؤ” وہی اسٹیشن چلاتا ہے۔",
    save: "محفوظ کریں",
    saved: "محفوظ ہو گیا۔",
    saveFailed: "محفوظ نہیں ہوا۔ دوبارہ کوشش کریں۔",
    stations: "اسٹیشن",
    empty: "کوئی اسٹیشن نہیں۔ شہر اور نیٹ ورک دیکھیں۔",
    loading: "فہرست پڑھ رہا ہوں…",
    preparing: "Radio Garden کے اسٹیشن جمع کر رہا ہوں۔ ایک منٹ بعد ونڈو دوبارہ کھولیں۔",
    silent: "اسپیکر خاموش رہا",
    now: "ابھی چل رہا ہے: {title}",
    where: "{place} · {country}",
    howToPlay: "چلانے کے لیے: “گارڈن ریڈیو چلاؤ” یا “ریڈیو {station} چلاؤ”۔",
    meta: "اسٹیشن: {n}",
  },
  vi: {
    title: "Radio Garden",
    sourceNote: "Nguồn là API không chính thức của Radio Garden. Nó có thể thay đổi hoặc ngừng hoạt động.",
    city: "Thành phố",
    cityHint: "Nếu để trống, dùng thành phố trong Settings → Connections → Weather. Hiện tại: {place}. Nếu tên có ở nhiều nước, hãy thêm nước: “Varna, Russia”.",
    cityPlaceholder: "Đà Nẵng",
    mode: "Phát gì",
    modeHint: "Phổ biến: các đài được nghe ở nước của thành phố. Phổ biến và gần: đài phổ biến trước, rồi đến các đài quanh thành phố.",
    popular: "Phổ biến",
    local: "Phổ biến và gần",
    resume: "Tiếp tục đài cuối cùng",
    resumeHint: "“Mở đài” sau khi tắt sẽ phát lại đài đó.",
    save: "Lưu",
    saved: "Đã lưu.",
    saveFailed: "Chưa lưu được. Hãy thử lại.",
    stations: "Đài",
    empty: "Không có đài. Hãy kiểm tra thành phố và mạng.",
    loading: "Đang đọc danh sách…",
    preparing: "Đang thu thập đài từ Radio Garden. Hãy mở lại cửa sổ sau một phút.",
    silent: "loa không phát",
    now: "Đang phát: {title}",
    where: "{place} · {country}",
    howToPlay: "Để phát: “mở đài Garden” hoặc “mở đài {station}”.",
    meta: "Số đài: {n}",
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
      : data.resolved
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
      ? h(Note, null, data.preparing ? tr("preparing") : tr("empty"))
      : h(
          "div",
          { class: "rg-list" },
          data.items.map((item) =>
            h(
              "div",
              { class: "rg-row", key: item.id },
              h("div", { class: "rg-title" }, item.title),
              item.subtitle || item.silent
                ? h("div", { class: "rg-sub" }, [item.subtitle, item.silent ? tr("silent") : ""].filter(Boolean).join(" · "))
                : null,
            ),
          ),
        ),
    h("div", { class: "rg-hint rg-gap" }, tr("howToPlay", { station: data.items[0]?.title || "" })),
  );
}

export default definePlugin({
  id: ID,
  sections: [{ id: ID, title: translate(T, "title"), icon: icons.globe, Screen, nav: "link" }],
});
