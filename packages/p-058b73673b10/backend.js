// «Радио Garden»: станции Radio Garden голосом и в окне пульта.
//
// Radio Garden — неофициальный JSON API: он отвечает только на браузерный User-Agent и Referer, публичного
// договора нет. Пакет отдельный именно поэтому; встроенное «Радио» на него не опирается.
//
// Шлюз зовёт эти функции:
// - playGarden — фраза «включи радио …»: находит станции по названию или берёт список Radio Garden и отдаёт
//   очередь плееру шлюза;
// - onPlayer — что колонка сказала о станции: запоминает последнюю волну, помечает молчащую и играет следующую;
// - panelState — окно «Радио Garden»: город, режим и список станций;
// - gardenCard — карточка на столе пульта: что играет и что есть рядом.

const GARDEN = "https://radio.garden";
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const PLACE_MS = 7 * 24 * 60 * 60 * 1000;
const LIST_MS = 60 * 60 * 1000;
const BROKEN_MS = 7 * 24 * 60 * 60 * 1000;
const PLACE_CACHE_MAX = 24;
const LIST_CACHE_MAX = 24;
const LIMIT = 40;
const QUEUE_LIMIT = 20;
const BUDGET_MS = 3200;

const T = {
  ru: {
    popularOn: "Включаю популярное (Radio Garden).",
    localOn: "Включаю популярное, затем станции рядом с {place} (Radio Garden).",
    searchOn: "Включаю {title}.",
    resume: "Продолжаю: {title}.",
    nothing: "Radio Garden ничего не нашёл для «{query}».",
    noPlace: "Не знаю город. Укажите его в окне «Радио Garden».",
    failed: "Radio Garden не ответил — попробуйте ещё раз.",
    playingCap: "Играет",
    popularCap: "Популярное в {country}",
    localCap: "Рядом с {place}",
    hint: "Скажите «включи радио Garden»; город и режим — в окне «Радио Garden»",
    sayPlaying: "Играет {title}.",
    sayIdle: "Radio Garden сейчас не играет.",
    justNow: "только что",
    min: "{n} мин",
  },
  en: {
    popularOn: "Playing popular stations (Radio Garden).",
    localOn: "Playing popular stations, then stations around {place} (Radio Garden).",
    searchOn: "Playing {title}.",
    resume: "Resuming: {title}.",
    nothing: "Radio Garden found nothing for “{query}”.",
    noPlace: "I don't know the city. Set it in the Radio Garden window.",
    failed: "Radio Garden did not answer — try again.",
    playingCap: "Playing",
    popularCap: "Popular in {country}",
    localCap: "Around {place}",
    hint: "Say “play garden radio”; the city and mode live in the Radio Garden window",
    sayPlaying: "Playing {title}.",
    sayIdle: "Radio Garden is not playing now.",
    justNow: "just now",
    min: "{n} min",
  },
};

const tr = (key, params) => host.i18n.t(T, key, params);
const english = () => host.i18n.locale === "en";

function normalize(text) {
  return String(text ?? "")
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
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

function timeoutFor(until, cap) {
  return Math.min(cap, Math.max(150, until - Date.now() - 50));
}

async function gardenJson(path, timeoutMs = 1200) {
  const left = Math.max(150, Number(timeoutMs) || 1200);
  const answer = await host.http.fetch(`${GARDEN}${path}`, {
    timeoutMs: left,
    headers: {
      "User-Agent": UA,
      Accept: "application/json",
      "Accept-Language": english() ? "en" : "ru",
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

async function nearestPlace(coords, until) {
  const key = `rg:place:${coords.latitude.toFixed(2)},${coords.longitude.toFixed(2)}`;
  const known = host.kv.get(key);
  if (known && Date.now() - Number(known.at) < PLACE_MS) return known;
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
  if (!best) return null;
  const found = { id: best.id, slug: "", title: String(coords.name ?? ""), subtitle: "", count: 0, at: Date.now() };
  host.kv.set(key, found);
  trimCache("rg:place:", PLACE_CACHE_MAX);
  return found;
}

// Поиск города у самого Radio Garden: его /api/search знает и города, и станции, без стороннего геокодера.
// Берём первый город в выдаче (она отсортирована по совпадению), а не самый крупный: иначе «Orsk» превращается
// в Jerusalem, а «Nizhny Tagil» — в Nizhny Novgorod. Если в строке есть уточнение («Varna, Russia»), сначала
// ищем его целиком и только потом — первое слово.
async function findPlace(place, until) {
  const direct = coordsOf(place);
  if (direct) return await nearestPlace(direct, until);
  const full = String(place ?? "").replace(/\s+/g, " ").trim();
  if (!full) return null;
  const short = cleanPlace(full);
  const queries = [full];
  if (short && normalize(short) !== normalize(full)) queries.push(short);
  for (const query of queries) {
    const key = `rg:place:${normalize(query).slice(0, 80)}`;
    const known = host.kv.get(key);
    if (known && Date.now() - Number(known.at) < PLACE_MS) return known;
    const data = await gardenJson(`/api/search?q=${encodeURIComponent(query)}`, timeoutFor(until, 1400));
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

function gardenItems(data, limit) {
  const lists = Array.isArray(data?.content) ? data.content : [];
  const items = [];
  const seen = new Set();
  for (const list of lists) {
    for (const entry of list?.items ?? []) {
      const page = entry?.page;
      if (!page || page.type !== "channel") continue;
      const id = lastSegment(page.url);
      if (!id || seen.has(id) || !page.title) continue;
      seen.add(id);
      items.push({
        id: `rg-${id}`,
        title: String(page.title).trim(),
        url: `${GARDEN}/api/ara/content/listen/${encodeURIComponent(id)}/channel.mp3`,
        format: "MP3",
        subtitle: String(page.place?.title ?? page.subtitle ?? page.country?.title ?? "Radio Garden"),
      });
      if (items.length >= limit) return items;
    }
  }
  return items;
}

function gardenMode() {
  return String(host.settings.get("gardenMode") ?? "popular").trim() === "local" ? "local" : "popular";
}

// Popular — первый список страны выбранного города (у Radio Garden это Popular Stations). Local — сначала то же
// популярное, затем станции рядом с городом: у города их бывает слишком мало, а очередь не должна обрываться.
async function listFor(place, mode, until) {
  const site = await findPlace(place, until);
  if (!site) return { at: Date.now(), items: [], queue: [], place, country: "", mode, siteId: "" };
  const key = `rg:list:${mode}:${site.id}`;
  const known = host.kv.get(key);
  if (known && Date.now() - Number(known.at) < LIST_MS) return known;
  let cityItems = [];
  let popularItems = [];
  let country = site.subtitle;
  if (mode === "local") {
    try {
      const data = await gardenJson(`/api/ara/content/page/${encodeURIComponent(site.id)}/channels`, timeoutFor(until, 1400));
      cityItems = gardenItems(data, LIMIT);
    } catch (error) {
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
    console.warn(`Radio Garden: ${error.message}`);
  }
  if (countryId) {
    try {
      const data = await gardenJson(`/api/ara/content/page/${encodeURIComponent(countryId)}`, timeoutFor(until, 1600));
      popularItems = gardenItems(data, LIMIT);
    } catch (error) {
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
        console.warn(`Radio Garden: ${error.message}`);
      }
    }
  }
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
  const answer = { at: Date.now(), items, queue, place: site.title || site.id, country, mode, siteId: site.id };
  if (items.length > 0) {
    host.kv.set(key, answer);
    trimCache("rg:list:", LIST_CACHE_MAX);
  }
  return answer;
}

// Что человек назвал: «Garden» — это не станция, а название пакета.
function cleanQuery(value) {
  const text = String(value ?? "").replace(/\s+/g, " ").trim();
  const key = normalize(text);
  if (!key || key === "garden" || key === "гарден" || key === "radio garden" || key === "радио гарден") return "";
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
    const id = lastSegment(page.url);
    if (!id || seen.has(id) || !page.title) continue;
    seen.add(id);
    items.push({
      id: `rg-${id}`,
      title: String(page.title).trim(),
      url: `${GARDEN}/api/ara/content/listen/${encodeURIComponent(id)}/channel.mp3`,
      format: "MP3",
      subtitle: String(page.place?.title ?? page.subtitle ?? page.country?.title ?? "Radio Garden"),
    });
    if (items.length >= LIMIT) break;
  }
  return items;
}

function brokenAt(id) {
  const broken = host.kv.get(`broken:${id}`);
  return Boolean(broken?.at) && Date.now() - Number(broken.at) < BROKEN_MS;
}

function playable(items) {
  return (Array.isArray(items) ? items : []).filter((one) => one?.url && !brokenAt(one.id));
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

function remember(device, first, queue) {
  host.kv.set("last", brief(first));
  if (device) host.kv.set(`queue:${device}`, { at: Date.now(), items: queue.map(brief) });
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
  const until = Date.now() + BUDGET_MS;
  try {
    let items = [];
    let list = null;
    let say;
    if (query) {
      items = playable(await searchStations(query, until));
      if (items.length === 0) {
        const place = await placeForRadio(request);
        if (place) {
          list = await listFor(place, mode, until);
          items = playable(list.queue ?? list.items);
        }
      }
      if (items.length === 0) return { say: tr("nothing", { query }) };
      say = tr("searchOn", { title: items[0].title });
    } else {
      const place = await placeForRadio(request);
      if (!place) return { say: tr("noPlace") };
      list = await listFor(place, mode, until);
      items = playable(list.queue ?? list.items);
      if (items.length === 0) return { say: tr("nothing", { query: place }) };
      const last = allowResume ? lastStation() : null;
      const resume = last && host.settings.get("resume") !== false ? last : null;
      if (resume) {
        const known = items.find((one) => one.id === resume.id) ?? resume;
        items = [known, ...items.filter((one) => one.id !== resume.id)];
        say = tr("resume", { title: known.title });
      } else {
        const spokenPlace = /[A-Za-zА-Яа-я]/.test(String(place)) ? place : list.place;
        say =
          list.mode === "local"
            ? tr("localOn", { place: spokenPlace })
            : tr("popularOn");
      }
    }
    const queue = items.slice(0, QUEUE_LIMIT);
    remember(device, queue[0], queue);
    return { play: queue, say };
  } catch (error) {
    console.warn(`Radio Garden: ${error.message}`);
    return { say: tr("failed") };
  }
}

// Молчащую станцию запоминаем и играем следующую из той же очереди; вернувшаяся — снимаем пометку.
export function onPlayer({ name, payload } = {}) {
  const item = payload?.item;
  const id = String(item?.id ?? "");
  if (!id.startsWith("rg-")) return null;
  const device = String(payload?.device ?? "");
  if (name === "player.started") {
    if (brokenAt(id)) host.kv.delete(`broken:${id}`);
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
  host.kv.set(`broken:${id}`, { at: Date.now() });
  const queue = (device ? host.kv.get(`queue:${device}`) : null) ?? host.kv.get("queue:any");
  const items = Array.isArray(queue?.items) ? queue.items : [];
  const index = items.findIndex((one) => one.id === id);
  const next = index >= 0 ? items.slice(index + 1).filter((one) => !brokenAt(one.id)) : [];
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
    if (Date.now() - Number(data.at) >= LIST_MS) continue;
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
    rows.push({ text: one.title });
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
    error: null,
  };
  if (!place) return answer;
  try {
    const list = await listFor(place, mode, Date.now() + BUDGET_MS);
    answer.resolved = list.place || place;
    answer.country = list.country || "";
    answer.items = (list.queue ?? list.items ?? []).slice(0, 30).map((one) => ({
      id: one.id,
      title: one.title,
      subtitle: one.subtitle,
    }));
  } catch (error) {
    answer.error = error.message;
  }
  return answer;
}
