// «Радио Garden»: станции Radio Garden голосом и в окне пульта.
//
// Radio Garden — неофициальный JSON API: он отвечает только на браузерный User-Agent и Referer, публичного
// договора нет. Пакет отдельный именно поэтому; встроенное «Радио» на него не опирается.
//
// Шлюз зовёт эти функции:
// - playGarden — фраза «включи радио …»: находит станции по названию или берёт список Radio Garden и отдаёт
//   очередь плееру шлюза;
// - playLocal — «включи местное радио»: популярное, затем станции рядом;
// - refreshLists — the schedule (every hour, and once right after install): the lists of the home's city are read in
//   the background and kept in kv, so a voice request never waits for Radio Garden;
// - onPlayer — что колонка сказала о станции: запоминает последнюю волну, помечает молчащую и играет следующую;
// - panelState — окно «Радио Garden»: город, режим и список станций;
// - gardenCard — карточка на столе пульта: что играет и что есть рядом.
//
// Time: the gateway gives a voice request and a window call 2 seconds, a schedule and an event 30. A list is read
// from kv however old it is (up to three days); only a city never asked before is read from Radio Garden while the
// person waits, and when that does not fit, the app says it is gathering the stations and asks the schedule to read
// them in a minute.

const GARDEN = "https://radio.garden";
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const PLACE_MS = 7 * 24 * 60 * 60 * 1000;
const LIST_MS = 60 * 60 * 1000;
const LIST_KEEP_MS = 3 * 24 * 60 * 60 * 1000;
const BROKEN_MS = 7 * 24 * 60 * 60 * 1000;
const PLACE_CACHE_MAX = 24;
const LIST_CACHE_MAX = 24;
const LIMIT = 40;
const QUEUE_LIMIT = 20;
const VOICE_MS = 1700;
const BACKGROUND_MS = 25000;
const WARM_AFTER_S = 60;

const T = {
  ru: {
    popularOn: "Включаю популярное в Radio Garden.",
    localOn: "Включаю популярное и станции рядом: {place}.",
    searchOn: "Включаю {title}.",
    resume: "Продолжаю: {title}.",
    nothing: "Radio Garden ничего не нашёл по запросу «{query}».",
    noPlace: "Не знаю город. Укажите его в окне «Радио Garden».",
    failed: "Radio Garden не ответил. Попробуйте ещё раз.",
    preparing: "Собираю станции Radio Garden. Скажите ещё раз через минуту.",
    playingCap: "Играет",
    popularCap: "Популярное: {country}",
    localCap: "Рядом: {place}",
    hint: "Скажите «включи радио Garden». Город и режим выбираются в окне «Радио Garden».",
    sayPlaying: "Играет {title}.",
    sayIdle: "Radio Garden сейчас не играет.",
    justNow: "только что",
    min: "{n} мин",
  },
  en: {
    popularOn: "Playing popular stations from Radio Garden.",
    localOn: "Playing popular stations and stations nearby: {place}.",
    searchOn: "Playing {title}.",
    resume: "Resuming {title}.",
    nothing: "Radio Garden found nothing for “{query}”.",
    noPlace: "I don't know the city. Set it in the Radio Garden window.",
    failed: "Radio Garden did not answer. Try again.",
    preparing: "Gathering Radio Garden stations. Ask again in a minute.",
    playingCap: "Playing",
    popularCap: "Popular: {country}",
    localCap: "Nearby: {place}",
    hint: "Say “play garden radio”. The city and mode are in the Radio Garden window.",
    sayPlaying: "Playing {title}.",
    sayIdle: "Radio Garden is not playing now.",
    justNow: "just now",
    min: "{n} min",
  },
  de: {
    popularOn: "Ich spiele beliebte Sender von Radio Garden.",
    localOn: "Ich spiele beliebte Sender und Sender in der Nähe: {place}.",
    searchOn: "Ich spiele {title}.",
    resume: "Weiter mit {title}.",
    nothing: "Radio Garden hat zu „{query}“ nichts gefunden.",
    noPlace: "Ich kenne die Stadt nicht. Gib sie im Fenster „Radio Garden“ an.",
    failed: "Radio Garden hat nicht geantwortet. Versuch es noch einmal.",
    preparing: "Ich sammle Sender von Radio Garden. Frag in einer Minute noch einmal.",
    playingCap: "Läuft",
    popularCap: "Beliebt: {country}",
    localCap: "In der Nähe: {place}",
    hint: "Sag „spiel Garden Radio“. Stadt und Modus stehen im Fenster „Radio Garden“.",
    sayPlaying: "Es läuft {title}.",
    sayIdle: "Radio Garden läuft gerade nicht.",
    justNow: "gerade eben",
    min: "{n} Min.",
  },
  es: {
    popularOn: "Pongo emisoras populares de Radio Garden.",
    localOn: "Pongo emisoras populares y cercanas: {place}.",
    searchOn: "Pongo {title}.",
    resume: "Sigo con {title}.",
    nothing: "Radio Garden no encontró nada para «{query}».",
    noPlace: "No sé la ciudad. Indícala en la ventana «Radio Garden».",
    failed: "Radio Garden no respondió. Inténtalo de nuevo.",
    preparing: "Estoy reuniendo emisoras de Radio Garden. Pídelo otra vez en un minuto.",
    playingCap: "Suena",
    popularCap: "Populares: {country}",
    localCap: "Cerca: {place}",
    hint: "Di «pon radio Garden». La ciudad y el modo están en la ventana «Radio Garden».",
    sayPlaying: "Suena {title}.",
    sayIdle: "Radio Garden no está sonando.",
    justNow: "ahora mismo",
    min: "{n} min",
  },
  fr: {
    popularOn: "Je mets les stations populaires de Radio Garden.",
    localOn: "Je mets les stations populaires et proches : {place}.",
    searchOn: "Je mets {title}.",
    resume: "Je reprends {title}.",
    nothing: "Radio Garden n’a rien trouvé pour « {query} ».",
    noPlace: "Je ne connais pas la ville. Indiquez-la dans la fenêtre « Radio Garden ».",
    failed: "Radio Garden n’a pas répondu. Réessayez.",
    preparing: "Je rassemble les stations de Radio Garden. Redemandez dans une minute.",
    playingCap: "En cours",
    popularCap: "Populaires : {country}",
    localCap: "À proximité : {place}",
    hint: "Dites « mets radio Garden ». La ville et le mode sont dans la fenêtre « Radio Garden ».",
    sayPlaying: "En cours : {title}.",
    sayIdle: "Radio Garden ne joue pas en ce moment.",
    justNow: "à l’instant",
    min: "{n} min",
  },
  pt: {
    popularOn: "Vou tocar as rádios populares do Radio Garden.",
    localOn: "Vou tocar as rádios populares e as próximas: {place}.",
    searchOn: "Vou tocar {title}.",
    resume: "Continuando: {title}.",
    nothing: "O Radio Garden não encontrou nada para “{query}”.",
    noPlace: "Não sei a cidade. Indique-a na janela “Radio Garden”.",
    failed: "O Radio Garden não respondeu. Tente de novo.",
    preparing: "Estou reunindo as rádios do Radio Garden. Peça de novo daqui a um minuto.",
    playingCap: "Tocando",
    popularCap: "Populares: {country}",
    localCap: "Perto: {place}",
    hint: "Diga “toca rádio Garden”. A cidade e o modo ficam na janela “Radio Garden”.",
    sayPlaying: "Tocando {title}.",
    sayIdle: "O Radio Garden não está tocando agora.",
    justNow: "agora mesmo",
    min: "{n} min",
  },
  uk: {
    popularOn: "Вмикаю популярне з Radio Garden.",
    localOn: "Вмикаю популярне і станції поруч: {place}.",
    searchOn: "Вмикаю {title}.",
    resume: "Продовжую: {title}.",
    nothing: "Radio Garden нічого не знайшов за запитом «{query}».",
    noPlace: "Не знаю місто. Вкажіть його у вікні «Радіо Garden».",
    failed: "Radio Garden не відповів. Спробуйте ще раз.",
    preparing: "Збираю станції Radio Garden. Скажіть ще раз за хвилину.",
    playingCap: "Грає",
    popularCap: "Популярне: {country}",
    localCap: "Поруч: {place}",
    hint: "Скажіть «увімкни радіо Garden». Місто і режим вибирають у вікні «Радіо Garden».",
    sayPlaying: "Грає {title}.",
    sayIdle: "Radio Garden зараз не грає.",
    justNow: "щойно",
    min: "{n} хв",
  },
  tr: {
    popularOn: "Radio Garden'dan popüler istasyonları açıyorum.",
    localOn: "Popüler ve yakındaki istasyonları açıyorum: {place}.",
    searchOn: "{title} açıyorum.",
    resume: "Devam ediyorum: {title}.",
    nothing: "Radio Garden “{query}” için bir şey bulamadı.",
    noPlace: "Şehri bilmiyorum. “Radio Garden” penceresinde belirtin.",
    failed: "Radio Garden yanıt vermedi. Tekrar deneyin.",
    preparing: "Radio Garden istasyonlarını topluyorum. Bir dakika sonra tekrar sorun.",
    playingCap: "Çalıyor",
    popularCap: "Popüler: {country}",
    localCap: "Yakında: {place}",
    hint: "“Garden radyo aç” deyin. Şehir ve mod “Radio Garden” penceresinde.",
    sayPlaying: "{title} çalıyor.",
    sayIdle: "Radio Garden şu an çalmıyor.",
    justNow: "az önce",
    min: "{n} dk",
  },
  bn: {
    popularOn: "Radio Garden থেকে জনপ্রিয় স্টেশন চালাচ্ছি।",
    localOn: "জনপ্রিয় আর কাছের স্টেশন চালাচ্ছি: {place}।",
    searchOn: "{title} চালাচ্ছি।",
    resume: "আবার চালাচ্ছি: {title}।",
    nothing: "“{query}”-এর জন্য Radio Garden কিছু পায়নি।",
    noPlace: "শহরটা জানি না। “Radio Garden” উইন্ডোতে শহর দিন।",
    failed: "Radio Garden সাড়া দেয়নি। আবার চেষ্টা করুন।",
    preparing: "Radio Garden-এর স্টেশন জোগাড় করছি। এক মিনিট পরে আবার বলুন।",
    playingCap: "চলছে",
    popularCap: "জনপ্রিয়: {country}",
    localCap: "কাছে: {place}",
    hint: "বলুন “গার্ডেন রেডিও চালাও”। শহর আর মোড “Radio Garden” উইন্ডোতে।",
    sayPlaying: "{title} চলছে।",
    sayIdle: "Radio Garden এখন চলছে না।",
    justNow: "এইমাত্র",
    min: "{n} মিনিট",
  },
  hi: {
    popularOn: "Radio Garden के लोकप्रिय स्टेशन चला रहा हूँ।",
    localOn: "लोकप्रिय और पास के स्टेशन चला रहा हूँ: {place}।",
    searchOn: "{title} चला रहा हूँ।",
    resume: "फिर से चला रहा हूँ: {title}।",
    nothing: "“{query}” के लिए Radio Garden को कुछ नहीं मिला।",
    noPlace: "मुझे शहर नहीं पता। “Radio Garden” विंडो में शहर बताइए।",
    failed: "Radio Garden ने जवाब नहीं दिया। फिर से कोशिश कीजिए।",
    preparing: "Radio Garden के स्टेशन जुटा रहा हूँ। एक मिनट बाद फिर कहिए।",
    playingCap: "चल रहा है",
    popularCap: "लोकप्रिय: {country}",
    localCap: "पास में: {place}",
    hint: "कहिए “गार्डन रेडियो चलाओ”। शहर और मोड “Radio Garden” विंडो में हैं।",
    sayPlaying: "{title} चल रहा है।",
    sayIdle: "Radio Garden अभी नहीं चल रहा।",
    justNow: "अभी-अभी",
    min: "{n} मिनट",
  },
  id: {
    popularOn: "Memutar stasiun populer dari Radio Garden.",
    localOn: "Memutar stasiun populer dan yang terdekat: {place}.",
    searchOn: "Memutar {title}.",
    resume: "Melanjutkan {title}.",
    nothing: "Radio Garden tidak menemukan apa pun untuk “{query}”.",
    noPlace: "Saya tidak tahu kotanya. Atur di jendela “Radio Garden”.",
    failed: "Radio Garden tidak menjawab. Coba lagi.",
    preparing: "Sedang mengumpulkan stasiun Radio Garden. Coba lagi semenit lagi.",
    playingCap: "Diputar",
    popularCap: "Populer: {country}",
    localCap: "Terdekat: {place}",
    hint: "Ucapkan “putar radio Garden”. Kota dan mode ada di jendela “Radio Garden”.",
    sayPlaying: "Sedang diputar {title}.",
    sayIdle: "Radio Garden sedang tidak diputar.",
    justNow: "baru saja",
    min: "{n} mnt",
  },
  tl: {
    popularOn: "Pinapatugtog ang mga sikat na istasyon ng Radio Garden.",
    localOn: "Pinapatugtog ang mga sikat at malapit na istasyon: {place}.",
    searchOn: "Pinapatugtog ang {title}.",
    resume: "Itinutuloy ang {title}.",
    nothing: "Walang nahanap ang Radio Garden para sa “{query}”.",
    noPlace: "Hindi ko alam ang lungsod. Ilagay ito sa window na “Radio Garden”.",
    failed: "Hindi sumagot ang Radio Garden. Subukan ulit.",
    preparing: "Iniipon ko ang mga istasyon ng Radio Garden. Ulitin pagkalipas ng isang minuto.",
    playingCap: "Tumutugtog",
    popularCap: "Sikat: {country}",
    localCap: "Malapit: {place}",
    hint: "Sabihin ang “buksan ang radyo Garden”. Nasa window na “Radio Garden” ang lungsod at mode.",
    sayPlaying: "Tumutugtog ang {title}.",
    sayIdle: "Hindi tumutugtog ang Radio Garden ngayon.",
    justNow: "ngayon lang",
    min: "{n} min",
  },
  ur: {
    popularOn: "Radio Garden کے مقبول اسٹیشن چلا رہا ہوں۔",
    localOn: "مقبول اور قریب کے اسٹیشن چلا رہا ہوں: {place}۔",
    searchOn: "{title} چلا رہا ہوں۔",
    resume: "دوبارہ چلا رہا ہوں: {title}۔",
    nothing: "“{query}” کے لیے Radio Garden کو کچھ نہیں ملا۔",
    noPlace: "مجھے شہر معلوم نہیں۔ “Radio Garden” ونڈو میں شہر بتائیں۔",
    failed: "Radio Garden نے جواب نہیں دیا۔ دوبارہ کوشش کریں۔",
    preparing: "Radio Garden کے اسٹیشن جمع کر رہا ہوں۔ ایک منٹ بعد دوبارہ کہیں۔",
    playingCap: "چل رہا ہے",
    popularCap: "مقبول: {country}",
    localCap: "قریب: {place}",
    hint: "کہیں “گارڈن ریڈیو چلاؤ”۔ شہر اور موڈ “Radio Garden” ونڈو میں ہیں۔",
    sayPlaying: "{title} چل رہا ہے۔",
    sayIdle: "Radio Garden ابھی نہیں چل رہا۔",
    justNow: "ابھی ابھی",
    min: "{n} منٹ",
  },
  vi: {
    popularOn: "Đang mở các đài phổ biến trên Radio Garden.",
    localOn: "Đang mở các đài phổ biến và đài gần: {place}.",
    searchOn: "Đang mở {title}.",
    resume: "Tiếp tục {title}.",
    nothing: "Radio Garden không tìm thấy gì cho “{query}”.",
    noPlace: "Tôi chưa biết thành phố. Hãy đặt trong cửa sổ “Radio Garden”.",
    failed: "Radio Garden không phản hồi. Hãy thử lại.",
    preparing: "Đang thu thập đài từ Radio Garden. Hãy hỏi lại sau một phút.",
    playingCap: "Đang phát",
    popularCap: "Phổ biến: {country}",
    localCap: "Gần đây: {place}",
    hint: "Hãy nói “mở đài Garden”. Thành phố và chế độ nằm trong cửa sổ “Radio Garden”.",
    sayPlaying: "Đang phát {title}.",
    sayIdle: "Radio Garden hiện không phát.",
    justNow: "vừa xong",
    min: "{n} phút",
  },
};

const tr = (key, params) => host.i18n.t(T, key, params);
const lang = () => String(host.i18n.locale ?? "en").toLowerCase().split(/[-_]/)[0] || "en";

// Where a station plays: the computer's player takes AAC, the speaker only MP3 and HLS. A station the speaker kept
// silent on (an AAC stream, mostly: Radio Garden does not say the codec) is skipped on the speaker only.
const whereOf = (device) => (String(device ?? "") === "computer" ? "computer" : "speaker");

function normalize(text) {
  return String(text ?? "")
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim();
}

function cleanPlace(value) {
  let text = String(value ?? "").replace(/\s+/g, " ").trim();
  text = text.replace(/^(в|во|для|около|возле|под)\s+/i, "").trim();
  return text.split(",")[0].trim() || text;
}

function coordsOf(place) {
  const match = String(place ?? "").match(/^\s*(-?\d+(?:[.,]\d+)?)\s*[,;]\s*(-?\d+(?:[.,]\d+)?)\s*$/);
  if (!match) return null;
  const latitude = Number(match[1].replace(",", "."));
  const longitude = Number(match[2].replace(",", "."));
  return Number.isFinite(latitude) && Number.isFinite(longitude) ? { name: place, latitude, longitude } : null;
}

function distanceKm(lat1, lon1, lat2, lon2) {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function lastSegment(url) {
  return String(url ?? "").split(/[?#]/)[0].split("/").filter(Boolean).pop() || "";
}

function trimCache(prefix, max) {
  const keys = host.kv.keys(prefix);
  if (keys.length <= max) return;
  keys.sort((a, b) => Number(host.kv.get(a)?.at ?? 0) - Number(host.kv.get(b)?.at ?? 0));
  for (const key of keys.slice(0, keys.length - max)) host.kv.delete(key);
}

// What is left of the time for one more request; none left — no request at all (a voice call has 2 s in all).
function timeoutFor(until, cap) {
  const left = until - Date.now() - 50;
  if (left < 150) throw new Error("Radio Garden: no time left");
  return Math.min(cap, left);
}

async function gardenJson(path, timeoutMs = 1200) {
  const left = Math.max(150, Number(timeoutMs) || 1200);
  const answer = await host.http.fetch(`${GARDEN}${path}`, {
    timeoutMs: left,
    headers: {
      "User-Agent": UA,
      Accept: "application/json",
      "Accept-Language": lang(),
      Referer: `${GARDEN}/`,
    },
  });
  if (!answer.ok) throw new Error(`Radio Garden: ${answer.status}`);
  const payload = await answer.json();
  if (payload?.error) throw new Error(`Radio Garden: ${payload.error}`);
  return payload?.data ?? payload;
}

// Город из настроек «Погода» — тот же, что у встроенного радио; своё поле `place` перекрывает его.
async function placeForRadio(request) {
  const ownPlace = String(host.settings.get("place") ?? "").trim();
  if (ownPlace) return ownPlace;
  const panel = await host.bus.call("system/home", "weather-place").catch(() => null);
  if (typeof panel === "string" && panel.trim()) return panel.trim();
  const zone = String(request?.timezone ?? "").split("/").pop();
  return zone ? zone.replace(/_/g, " ") : "";
}

function siteOf(page, at) {
  const url = String(page?.url ?? "");
  const parts = url.split(/[?#]/)[0].split("/").filter(Boolean);
  const id = parts.pop() || "";
  const slug = parts.pop() || "";
  if (!id) return null;
  return {
    id,
    slug,
    title: String(page?.title ?? "").trim(),
    subtitle: String(page?.subtitle ?? "").trim(),
    count: Number(page?.count) || 0,
    at,
  };
}

// A place found before is used as it is; only the schedule (fresh) asks Radio Garden again after a week.
const usable = (known, fresh, maxAge) => Boolean(known?.at) && (!fresh || Date.now() - Number(known.at) < maxAge);

async function nearestPlace(coords, until, fresh) {
  const key = `rg:place:${coords.latitude.toFixed(2)},${coords.longitude.toFixed(2)}`;
  const known = host.kv.get(key);
  if (usable(known, fresh, PLACE_MS)) return known;
  const data = await gardenJson("/api/ara/content/places-core-columnar", timeoutFor(until, 1600));
  const ids = Array.isArray(data?.ids) ? data.ids : [];
  const lats = Array.isArray(data?.lats) ? data.lats : [];
  const lngs = Array.isArray(data?.lngs) ? data.lngs : [];
  const sizes = Array.isArray(data?.sizes) ? data.sizes : [];
  let best = null;
  for (let index = 0; index < ids.length; index += 1) {
    if (Number(sizes[index]) <= 0) continue;
    const km = distanceKm(coords.latitude, coords.longitude, Number(lats[index]), Number(lngs[index]));
    if (!Number.isFinite(km) || km > 120) continue;
    if (!best || km < best.km) best = { id: String(ids[index]), km };
  }
  if (!best) return known ?? null;
  const found = { id: best.id, slug: "", title: String(coords.name ?? ""), subtitle: "", count: 0, at: Date.now() };
  host.kv.set(key, found);
  trimCache("rg:place:", PLACE_CACHE_MAX);
  return found;
}

// Поиск города у самого Radio Garden: его /api/search знает и города, и станции, без стороннего геокодера.
// Берём первый город в выдаче (она отсортирована по совпадению), а не самый крупный: иначе «Orsk» превращается
// в Jerusalem, а «Nizhny Tagil» — в Nizhny Novgorod. Если в строке есть уточнение («Varna, Russia»), сначала
// ищем его целиком и только потом — первое слово.
async function findPlace(place, until, fresh = false) {
  const direct = coordsOf(place);
  if (direct) return await nearestPlace(direct, until, fresh);
  const full = String(place ?? "").replace(/\s+/g, " ").trim();
  if (!full) return null;
  const short = cleanPlace(full);
  const queries = [full];
  if (short && normalize(short) !== normalize(full)) queries.push(short);
  for (const query of queries) {
    const key = `rg:place:${normalize(query).slice(0, 80)}`;
    const known = host.kv.get(key);
    if (usable(known, fresh, PLACE_MS)) return known;
    let data;
    try {
      data = await gardenJson(`/api/search?q=${encodeURIComponent(query)}`, timeoutFor(until, 1400));
    } catch (error) {
      if (known) return known;
      throw error;
    }
    const hits = Array.isArray(data?.hits?.hits) ? data.hits.hits : [];
    for (const hit of hits) {
      const source = hit?._source;
      const page = source?.page;
      if (source?.type !== "place" || page?.type !== "page") continue;
      const site = siteOf(page, Date.now());
      if (!site) continue;
      host.kv.set(key, site);
      trimCache("rg:place:", PLACE_CACHE_MAX);
      return site;
    }
    if (known) return known;
  }
  return null;
}

function countryOf(data) {
  const lists = Array.isArray(data?.content) ? data.content : [];
  for (const list of lists) {
    for (const entry of list?.items ?? []) {
      const country = entry?.page?.country;
      if (country?.id) return { id: String(country.id), title: String(country.title ?? "") };
    }
  }
  return null;
}

function itemOf(page) {
  const id = lastSegment(page?.url);
  if (!id || !page?.title) return null;
  return {
    id: `rg-${id}`,
    title: String(page.title).trim(),
    url: `${GARDEN}/api/ara/content/listen/${encodeURIComponent(id)}/channel.mp3`,
    format: "MP3",
    subtitle: String(page.place?.title ?? page.subtitle ?? page.country?.title ?? "Radio Garden"),
  };
}

function gardenItems(data, limit) {
  const lists = Array.isArray(data?.content) ? data.content : [];
  const items = [];
  const seen = new Set();
  for (const list of lists) {
    for (const entry of list?.items ?? []) {
      const page = entry?.page;
      if (!page || page.type !== "channel") continue;
      const item = itemOf(page);
      if (!item || seen.has(item.id)) continue;
      seen.add(item.id);
      items.push(item);
      if (items.length >= limit) return items;
    }
  }
  return items;
}

function gardenMode() {
  return String(host.settings.get("gardenMode") ?? "popular").trim() === "local" ? "local" : "popular";
}

const listKey = (mode, siteId) => `rg:list:${mode}:${siteId}`;

// What Radio Garden has for a city: the popular stations of its country and, when asked, the stations around it.
async function readGarden(site, until, withNearby) {
  let cityItems = [];
  let popularItems = [];
  let country = site.subtitle;
  let failed = false;
  if (withNearby) {
    try {
      const data = await gardenJson(`/api/ara/content/page/${encodeURIComponent(site.id)}/channels`, timeoutFor(until, 1400));
      cityItems = gardenItems(data, LIMIT);
    } catch (error) {
      failed = true;
      console.warn(`Radio Garden: ${error.message}`);
    }
  }
  let countryId = "";
  try {
    const city = await gardenJson(`/api/ara/content/page/${encodeURIComponent(site.id)}`, timeoutFor(until, 1200));
    const found = countryOf(city);
    if (found) {
      countryId = found.id;
      country = found.title || country;
    }
  } catch (error) {
    failed = true;
    console.warn(`Radio Garden: ${error.message}`);
  }
  if (countryId) {
    try {
      const data = await gardenJson(`/api/ara/content/page/${encodeURIComponent(countryId)}`, timeoutFor(until, 1600));
      popularItems = gardenItems(data, LIMIT);
    } catch (error) {
      failed = true;
      console.warn(`Radio Garden: ${error.message}`);
    }
  }
  if (popularItems.length === 0) {
    for (const path of [`${site.id}/popular`, `${site.id}/channels`]) {
      try {
        const data = await gardenJson(`/api/ara/content/page/${path}`, timeoutFor(until, 1200));
        popularItems = gardenItems(data, LIMIT);
        if (popularItems.length > 0) break;
      } catch (error) {
        failed = true;
        console.warn(`Radio Garden: ${error.message}`);
      }
    }
  }
  // Nothing, and not because the city has no stations: the network or the time ran out — the caller says it is gathering.
  if (failed && popularItems.length === 0 && cityItems.length === 0) throw new Error("Radio Garden: no answer");
  return { cityItems, popularItems, country };
}

// Popular — первый список страны выбранного города (у Radio Garden это Popular Stations). Local — сначала то же
// популярное, затем станции рядом с городом: у города их бывает слишком мало, а очередь не должна обрываться.
function listOf(site, mode, { cityItems, popularItems, country }) {
  let items;
  let queue;
  if (mode === "local") {
    const seen = new Set(popularItems.map((one) => one.id));
    const nearby = cityItems.filter((one) => !seen.has(one.id));
    items = [...popularItems, ...nearby];
    const nearbyTake = Math.min(nearby.length, Math.floor(QUEUE_LIMIT / 2));
    const popularTake = QUEUE_LIMIT - nearbyTake;
    queue = [...popularItems.slice(0, popularTake), ...nearby.slice(0, nearbyTake)].slice(0, QUEUE_LIMIT);
    if (items.length === 0) {
      items = cityItems;
      queue = cityItems;
    }
  } else {
    items = popularItems;
    queue = popularItems;
  }
  return { at: Date.now(), items, queue, place: site.title || site.id, country, mode, siteId: site.id };
}

function keepList(answer) {
  if (answer.items.length === 0) return;
  host.kv.set(listKey(answer.mode, answer.siteId), answer);
  trimCache("rg:list:", LIST_CACHE_MAX);
}

// The list for a voice request or the window: from kv whenever there is one (up to three days old); read from Radio
// Garden only when there is none, within `until`.
async function listFor(place, mode, until) {
  const site = await findPlace(place, until);
  if (!site) return { at: Date.now(), items: [], queue: [], place, country: "", mode, siteId: "" };
  const known = host.kv.get(listKey(mode, site.id));
  if (known?.at && Date.now() - Number(known.at) < LIST_KEEP_MS) return known;
  try {
    const answer = listOf(site, mode, await readGarden(site, until, mode === "local"));
    keepList(answer);
    return answer;
  } catch (error) {
    if (known) return known;
    throw error;
  }
}

// The schedule: both lists of the home's city, read anew when older than an hour.
export async function refreshLists() {
  const place = await placeForRadio({});
  if (!place) return null;
  const until = Date.now() + BACKGROUND_MS;
  const site = await findPlace(place, until, true);
  if (!site) return null;
  const fresh = ["popular", "local"].every((mode) => {
    const known = host.kv.get(listKey(mode, site.id));
    return known?.at && Date.now() - Number(known.at) < LIST_MS;
  });
  if (fresh) return null;
  const parts = await readGarden(site, until, true);
  keepList(listOf(site, "popular", parts));
  keepList(listOf(site, "local", parts));
  return null;
}

// A list that did not fit into a voice request or a window call: the schedule reads it in a minute.
async function warmSoon() {
  await host.bus
    .call("system/schedule", "set", { id: "warm", after: WARM_AFTER_S, handler: "refreshLists" })
    .catch((error) => console.warn(`Radio Garden: ${error?.message ?? error}`));
}

// Что человек назвал: «Garden» — это не станция, а название пакета (в любом языке и письме).
const GARDEN_WORDS = new Set([
  "garden", "гарден", "гардэн", "ґарден", "गार्डन", "گارڈن", "গার্ডেন",
  "radio", "радио", "радіо", "rádio", "radyo", "radyosu", "रेडियो", "ریڈیو", "রেডিও", "đài",
]);

function cleanQuery(value) {
  const text = String(value ?? "").replace(/\s+/g, " ").trim();
  const words = normalize(text).split(" ").filter(Boolean);
  if (words.length === 0 || words.every((word) => GARDEN_WORDS.has(word))) return "";
  return text;
}

async function searchStations(query, until) {
  const data = await gardenJson(`/api/search?q=${encodeURIComponent(query)}`, timeoutFor(until, 1600));
  const hits = Array.isArray(data?.hits?.hits) ? data.hits.hits : [];
  const items = [];
  const seen = new Set();
  for (const hit of hits) {
    const source = hit?._source;
    const page = source?.page;
    if (source?.type !== "channel" || page?.type !== "channel") continue;
    const item = itemOf(page);
    if (!item || seen.has(item.id)) continue;
    seen.add(item.id);
    items.push(item);
    if (items.length >= LIMIT) break;
  }
  return items;
}

const brokenKey = (where, id) => `broken:${where}:${id}`;

function brokenAt(where, id) {
  const broken = host.kv.get(brokenKey(where, id));
  return Boolean(broken?.at) && Date.now() - Number(broken.at) < BROKEN_MS;
}

function playable(items, where) {
  return (Array.isArray(items) ? items : []).filter((one) => one?.url && !brokenAt(where, one.id));
}

function brief(item) {
  return {
    id: item.id,
    title: item.title,
    url: item.url,
    format: item.format,
    subtitle: item.subtitle,
  };
}

const queueKey = (device) => `queue:${String(device || "any").slice(0, 80)}`;

function remember(device, first, queue) {
  host.kv.set("last", brief(first));
  host.kv.set(queueKey(device), { at: Date.now(), items: queue.map(brief) });
}

function lastStation() {
  const last = host.kv.get("last");
  return last?.id && last?.url ? last : null;
}

export async function playGarden({ station, request } = {}) {
  return await play({ station, request, mode: gardenMode(), resume: true });
}

// «Включи местное радио»: Local у Radio Garden — станции рядом с городом, независимо от режима в настройках.
export async function playLocal({ request } = {}) {
  return await play({ request, mode: "local", resume: false });
}

async function play({ station, request, mode, resume: allowResume = false } = {}) {
  const query = cleanQuery(station);
  const device = String(request?.device ?? "");
  const where = whereOf(device);
  const until = Date.now() + VOICE_MS;
  let items = [];
  let list = null;
  let say;
  if (query) {
    try {
      items = playable(await searchStations(query, until), where);
    } catch (error) {
      console.warn(`Radio Garden: ${error.message}`);
    }
    if (items.length === 0) {
      const place = await placeForRadio(request);
      if (place) {
        list = await listFor(place, mode, until).catch(() => null);
        items = playable(list?.queue ?? list?.items, where);
      }
    }
    if (items.length === 0) return { say: tr("nothing", { query }) };
    say = tr("searchOn", { title: items[0].title });
  } else {
    const place = await placeForRadio(request);
    if (!place) return { say: tr("noPlace") };
    try {
      list = await listFor(place, mode, until);
    } catch (error) {
      console.warn(`Radio Garden: ${error.message}`);
      await warmSoon();
      return { say: tr("preparing") };
    }
    items = playable(list.queue ?? list.items, where);
    if (items.length === 0) return { say: tr("nothing", { query: place }) };
    const last = allowResume ? lastStation() : null;
    const resume = last && host.settings.get("resume") !== false && !brokenAt(where, last.id) ? last : null;
    if (resume) {
      const known = items.find((one) => one.id === resume.id) ?? resume;
      items = [known, ...items.filter((one) => one.id !== resume.id)];
      say = tr("resume", { title: known.title });
    } else {
      say = list.mode === "local" ? tr("localOn", { place: list.place || place }) : tr("popularOn");
    }
  }
  const queue = items.slice(0, QUEUE_LIMIT);
  remember(device, queue[0], queue);
  return { play: queue, say };
}

// Молчащую станцию запоминаем и играем следующую из той же очереди; вернувшаяся — снимаем пометку. Silence is kept
// for the speaker or for the computer, apart: a stream the speaker cannot play still plays on the computer.
export function onPlayer({ name, payload } = {}) {
  const item = payload?.item;
  const id = String(item?.id ?? "");
  if (!id.startsWith("rg-")) return null;
  const device = String(payload?.device ?? "");
  const where = whereOf(device);
  if (name === "player.started") {
    if (brokenAt(where, id)) host.kv.delete(brokenKey(where, id));
    host.kv.set("now", { id, title: item.title ?? id, url: item.url, since: Date.now() });
    host.kv.set("last", brief({ ...item, id }));
    return null;
  }
  if (name === "player.stopped") {
    const now = host.kv.get("now");
    if (now?.id === id) host.kv.delete("now");
    return null;
  }
  if (name !== "player.silent" && name !== "player.failed") return null;
  if (payload?.retrying) return null;
  host.kv.set(brokenKey(where, id), { at: Date.now() });
  const queue = host.kv.get(queueKey(device)) ?? host.kv.get(queueKey(""));
  const items = Array.isArray(queue?.items) ? queue.items : [];
  const index = items.findIndex((one) => one.id === id);
  const next = index >= 0 ? items.slice(index + 1).filter((one) => !brokenAt(where, one.id)) : [];
  return next.length > 0 ? { play: next } : null;
}

function liveNow() {
  const now = host.kv.get("now");
  if (!now?.id) return null;
  return now;
}

function latestList() {
  let best = null;
  for (const key of host.kv.keys("rg:list:")) {
    const data = host.kv.get(key);
    if (!Array.isArray(data?.items) || data.items.length === 0) continue;
    if (Date.now() - Number(data.at) >= LIST_KEEP_MS) continue;
    if (!best || Number(data.at) > Number(best.at)) best = data;
  }
  return best;
}

function minutesOf(since) {
  const minutes = Math.max(0, Math.round((Date.now() - Number(since)) / 60000));
  return minutes < 1 ? tr("justNow") : tr("min", { n: minutes });
}

export function gardenCard() {
  const now = liveNow();
  const list = latestList();
  const rows = [];
  if (now) rows.push({ text: now.title, value: minutesOf(now.since), mark: "on" });
  for (const one of list?.queue ?? list?.items ?? []) {
    if (rows.length >= 8) break;
    if (now && one.id === now.id) continue;
    rows.push({ text: one.title, mark: brokenAt("speaker", one.id) ? "warn" : "off" });
  }
  return {
    cap: now
      ? tr("playingCap")
      : list?.place
        ? list.mode === "local"
          ? tr("localCap", { place: list.place })
          : tr("popularCap", { country: list.country || list.place })
        : tr("hint"),
    rows,
    look: now
      ? { scene: "waves", colors: ["#0b3b2e", "#1c7a52", "#58c98a"] }
      : { scene: "aurora", colors: ["#071d18", "#0e3a2c"] },
    say: now ? tr("sayPlaying", { title: now.title }) : tr("sayIdle"),
  };
}

export async function panelState() {
  const place = await placeForRadio({});
  const mode = gardenMode();
  const answer = {
    place,
    mode,
    resume: host.settings.get("resume") !== false,
    resolved: "",
    country: "",
    items: [],
    now: liveNow(),
    preparing: false,
    error: null,
  };
  if (!place) return answer;
  try {
    const list = await listFor(place, mode, Date.now() + VOICE_MS);
    answer.resolved = list.place || place;
    answer.country = list.country || "";
    answer.items = (list.queue ?? list.items ?? []).slice(0, 30).map((one) => ({
      id: one.id,
      title: one.title,
      subtitle: one.subtitle,
      silent: brokenAt("speaker", one.id),
    }));
  } catch (error) {
    console.warn(`Radio Garden: ${error.message}`);
    await warmSoon();
    answer.preparing = true;
  }
  return answer;
}
