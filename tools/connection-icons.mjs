#!/usr/bin/env node
/**
 * Знаки карточек подключений (docs/plans/connections.md шлюза, решение 8). Каталог берёт знак сервиса из закреплённой
 * библиотеки по `connection.brand` и кладёт его в манифест карточки, в `connection.icon`. Так знак едет внутри пакета,
 * подпись ленты его покрывает, а шлюз и пульт сами в библиотеки не ходят.
 *
 * Скрипт скачивает закреплённые SVG из Simple Icons и LobeHub Icons и берёт из них только контур, цвет бренда и имя.
 * Цвет бренда пишется для той темы, где он даёт на значке строки пульта не меньше 3:1 (WCAG 2.2, 1.4.11, графика):
 * `dark` на «ночи» (#2F3135), `light` на «тумане» (#FDFEFD). Где меньше, цвета нет, и пульт рисует знак цветом текста.
 * Те же входы всегда дают те же манифесты: версии закреплены, дат в выводе нет.
 *
 *   node tools/connection-icons.mjs                скачать и записать знаки в манифесты карточек
 *   node tools/connection-icons.mjs --cache DIR    скачанное держать в DIR и в следующий раз брать оттуда, без сети
 *   node tools/connection-icons.mjs --check        сверить знаки в манифестах и ничего не писать (код 1: устарели)
 *
 * Бренда нет в MARKS: знак карточки скрипт не трогает. Без знака пульт покажет первую букву названия, а знак с
 * пресс-кита сервиса кладут руками и проверяют глазами (source у него свой). Знак с source одной из библиотек при
 * бренде не из MARKS останавливает скрипт: повторить его уже не из чего.
 *
 * Без зависимостей: Node 20+ (глобальный fetch). Скачанное только данные, из него ничего не исполняется: контур, hex и
 * имя проходят строгий шаблон, прежде чем попасть в манифест. Образец: panel/scripts/brand-icons.mjs шлюза.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { ROOT, packageDirs } from './check.mjs';

/** Фон значка строки в пульте (SLOT_FALLBACK в panel/scripts/brand-icons.mjs шлюза): «ночь» и «туман». */
const SLOT = { dark: '#2F3135', light: '#FDFEFD' };
const THEMES = [
  { id: 'dark', name: 'ночь' },
  { id: 'light', name: 'туман' },
];
/** WCAG 2.2, 1.4.11: графика не меньше 3:1 к соседнему цвету. */
const MIN_CONTRAST = 3;
const DEFAULT_VIEWBOX = '0 0 24 24';

const SIMPLE = { title: 'Simple Icons', pkg: 'simple-icons', version: '16.36.0', license: 'CC0-1.0' };
const LOBE = { title: 'LobeHub Icons', pkg: '@lobehub/icons-static-svg', version: '1.102.0', license: 'MIT' };
/**
 * Iconify's JSON sets, for the brands Simple Icons took out at their owners' request (Slack, Canva, monday.com): one
 * icons.json per set; a mark is its `body`. CoreUI Brands has one-colour marks; Logos has colour ones, which `merge`
 * makes one shape (its parts do not overlap) and `pick` gives the brand colour of.
 */
const CIB = { title: 'CoreUI Brands (Iconify)', pkg: '@iconify-json/cib', version: '1.2.3', license: 'CC0-1.0', iconify: true };
const LOGOS = { title: 'Logos (Iconify)', pkg: '@iconify-json/logos', version: '1.2.21', license: 'CC0-1.0', iconify: true };
/**
 * theSVG's colour set (Iconify), for brands no library above carries: `part` names the fill of the one <path> that is
 * the mark, and the rest may only be what frames it (see onlyPart).
 */
const THESVG = { title: 'theSVG Color (Iconify)', pkg: '@iconify-json/thesvg-color', version: '1.2.38', license: 'MIT', iconify: true };
const LIBRARIES = [SIMPLE, LOBE, CIB, LOGOS, THESVG];

/**
 * Бренд карточки (`connection.brand`) и откуда его знак: slug в Simple Icons или имя в LobeHub Icons. pick нужен, если
 * в цветном знаке LobeHub несколько цветов: им выбирают цвет бренда. Slack, Canva и monday.com Simple Icons убрал по
 * просьбе их владельцев: их знаки из наборов Iconify (CC0), а цвет бренда у одноцветного знака CoreUI записан здесь,
 * `hex`, по гайдам бренда.
 */
const MARKS = [
  { brand: 'linear', source: SIMPLE, name: 'linear' },
  { brand: 'atlassian', source: SIMPLE, name: 'atlassian' },
  { brand: 'supabase', source: SIMPLE, name: 'supabase' },
  { brand: 'clickup', source: SIMPLE, name: 'clickup' },
  { brand: 'hubspot', source: SIMPLE, name: 'hubspot' },
  { brand: 'asana', source: SIMPLE, name: 'asana' },
  { brand: 'gmail', source: SIMPLE, name: 'gmail' },
  { brand: 'googlecalendar', source: SIMPLE, name: 'googlecalendar' },
  { brand: 'googledrive', source: SIMPLE, name: 'googledrive' },
  { brand: 'slack', source: CIB, name: 'slack', hex: '#4A154B' },
  { brand: 'canva', source: CIB, name: 'canva', hex: '#00C4CC' },
  { brand: 'monday', source: LOGOS, name: 'monday-icon', merge: true, pick: '#F62B54' },
  // The second wave (17.12).
  { brand: 'github', source: SIMPLE, name: 'github' },
  { brand: 'dropbox', source: SIMPLE, name: 'dropbox' },
  { brand: 'miro', source: SIMPLE, name: 'miro' },
  { brand: 'vercel', source: SIMPLE, name: 'vercel' },
  { brand: 'zapier', source: SIMPLE, name: 'zapier' },
  { brand: 'shopify', source: SIMPLE, name: 'shopify' },
  { brand: 'figma', source: SIMPLE, name: 'figma' },
  { brand: 'zoom', source: SIMPLE, name: 'zoom' },
  { brand: 'firecrawl', source: LOBE, name: 'firecrawl' },
  { brand: 'adobe', source: LOBE, name: 'adobe' },
  // Granola's spiral and Context7's mark, from theSVG. Context7's is white on its green tile, as its own icon
  // (context7.com/context7-icon-green.svg) is: the panel draws the tile, so `viewBox` frames the mark without the tile's
  // margin, and `hex` is that tile's green.
  { brand: 'granola', source: THESVG, name: 'granola-light', part: '#1e1e1e' },
  { brand: 'context7', source: THESVG, name: 'context7-light', part: '#fff', hex: '#059669', viewBox: '5 5 18 18' },
  // The third wave (17.12). Kiwi.com, Gamma, Jotform, Smartsheet and Fireflies are in no library: their marks come from
  // the services' own sites, laid in by hand (each card's `source` names the file).
  { brand: 'stripe', source: SIMPLE, name: 'stripe' },
  { brand: 'paypal', source: SIMPLE, name: 'paypal' },
  { brand: 'intercom', source: SIMPLE, name: 'intercom' },
  { brand: 'airtable', source: SIMPLE, name: 'airtable' },
  { brand: 'lucid', source: SIMPLE, name: 'lucid' },
  { brand: 'wix', source: SIMPLE, name: 'wix' },
  { brand: 'webflow', source: SIMPLE, name: 'webflow' },
  { brand: 'semrush', source: SIMPLE, name: 'semrush' },
  { brand: 'sentry', source: SIMPLE, name: 'sentry' },
  { brand: 'gitlab', source: SIMPLE, name: 'gitlab' },
  { brand: 'huggingface', source: SIMPLE, name: 'huggingface' },
  { brand: 'cloudflare', source: SIMPLE, name: 'cloudflare' },
  { brand: 'posthog', source: SIMPLE, name: 'posthog' },
  { brand: 'postman', source: SIMPLE, name: 'postman' },
  { brand: 'neon', source: SIMPLE, name: 'neon' },
  { brand: 'netlify', source: SIMPLE, name: 'netlify' },
  { brand: 'box', source: SIMPLE, name: 'box' },
  { brand: 'render', source: SIMPLE, name: 'render' },
  // DocuSign's arrow, one colour in CoreUI Brands (theSVG has only the wordmark): `hex` is the yellow of that mark.
  { brand: 'docusign', source: CIB, name: 'docusign', hex: '#FFCC22' },
  // Otter's ring and bars, one colour in Logos: framed square, centred, as the panel's slot is.
  { brand: 'otter', source: LOGOS, name: 'otter-ai', merge: true, viewBox: '0 -156.5 512 512' },
  // The fourth wave.
  { brand: 'buffer', source: SIMPLE, name: 'buffer' },
  { brand: 'square', source: SIMPLE, name: 'square' },
  { brand: 'mixpanel', source: SIMPLE, name: 'mixpanel' },
  { brand: 'plane', source: SIMPLE, name: 'plane' },
  { brand: 'shortcut', source: SIMPLE, name: 'shortcut' },
  { brand: 'make', source: SIMPLE, name: 'make' },
  { brand: 'datadog', source: SIMPLE, name: 'datadog' },
  { brand: 'pagerduty', source: SIMPLE, name: 'pagerduty' },
  { brand: 'sanity', source: SIMPLE, name: 'sanity' },
  { brand: 'prisma', source: SIMPLE, name: 'prisma' },
  { brand: 'planetscale', source: SIMPLE, name: 'planetscale' },
  { brand: 'railway', source: SIMPLE, name: 'railway' },
  { brand: 'digitalocean', source: SIMPLE, name: 'digitalocean' },
  { brand: 'socket', source: SIMPLE, name: 'socket' },
  { brand: 'replicate', source: SIMPLE, name: 'replicate' },
  { brand: 'mapbox', source: SIMPLE, name: 'mapbox' },
  { brand: 'googlemaps', source: SIMPLE, name: 'googlemaps' },
  // Attio's mark in theSVG has no fill of its own, so the panel's own colour draws it.
  { brand: 'attio', source: THESVG, name: 'attio-light' },
  { brand: 'ramp', source: THESVG, name: 'ramp', part: '#1f1f1f' },
  { brand: 'ahrefs', source: THESVG, name: 'ahrefs', part: '#f80' },
  // Amplitude's circle with the A, one colour in Logos.
  { brand: 'amplitude', source: LOGOS, name: 'amplitude-icon', part: '#10069f' },
  // AWS's word and smile as one shape, in the smile's orange.
  { brand: 'aws', source: LOGOS, name: 'aws', merge: true, pick: '#FF9900' },
  // Microsoft's four squares, one colour in CoreUI Brands, drawn in the panel's own colour.
  { brand: 'microsoft', source: CIB, name: 'microsoft' },
  // DeepWiki's page shows only its name and credits Devin, its maker: Devin's mark (Logos, one colour) in Devin's blue.
  { brand: 'deepwiki', source: LOGOS, name: 'devin', hex: '#0294DE' },
  // The fifth wave (17.12).
  { brand: 'strava', source: SIMPLE, name: 'strava' },
  { brand: 'vimeo', source: SIMPLE, name: 'vimeo' },
  { brand: 'wordpress', source: SIMPLE, name: 'wordpress' },
  { brand: 'wise', source: SIMPLE, name: 'wise' },
  { brand: 'mailchimp', source: SIMPLE, name: 'mailchimp' },
  { brand: 'typeform', source: SIMPLE, name: 'typeform' },
  { brand: 'surveymonkey', source: SIMPLE, name: 'surveymonkey' },
  { brand: 'coda', source: SIMPLE, name: 'coda' },
  { brand: 'basecamp', source: SIMPLE, name: 'basecamp' },
  { brand: 'helpscout', source: SIMPLE, name: 'helpscout' },
  { brand: 'dovetail', source: SIMPLE, name: 'dovetail' },
  { brand: 'newrelic', source: SIMPLE, name: 'newrelic' },
  { brand: 'grafana', source: SIMPLE, name: 'grafana' },
  { brand: 'mongodb', source: SIMPLE, name: 'mongodb' },
  { brand: 'upstash', source: SIMPLE, name: 'upstash' },
  { brand: 'algolia', source: SIMPLE, name: 'algolia' },
  { brand: 'cloudinary', source: SIMPLE, name: 'cloudinary' },
  { brand: 'resend', source: SIMPLE, name: 'resend' },
  { brand: 'elastic', source: SIMPLE, name: 'elastic' },
  // LaunchDarkly's mark in Logos has no fill of its own, so the panel's own colour draws it.
  { brand: 'launchdarkly', source: LOGOS, name: 'launchdarkly-icon' },
  { brand: 'pinecone', source: LOGOS, name: 'pinecone-icon', part: '#201d1e' },
  { brand: 'apollo', source: THESVG, name: 'apollodotio', part: '#f8ff2c' },
  // The sixth wave (23.12).
  { brand: 'googledocs', source: SIMPLE, name: 'googledocs' },
  { brand: 'googlesheets', source: SIMPLE, name: 'googlesheets' },
  { brand: 'googleslides', source: SIMPLE, name: 'googleslides' },
  { brand: 'googletasks', source: SIMPLE, name: 'googletasks' },
  { brand: 'googlechat', source: SIMPLE, name: 'googlechat' },
  { brand: 'pocketcasts', source: SIMPLE, name: 'pocketcasts' },
  { brand: 'alltrails', source: SIMPLE, name: 'alltrails' },
  { brand: 'trivago', source: SIMPLE, name: 'trivago' },
  { brand: 'wolfram', source: SIMPLE, name: 'wolfram' },
  { brand: 'wikidata', source: SIMPLE, name: 'wikidata' },
  { brand: 'excalidraw', source: SIMPLE, name: 'excalidraw' },
  { brand: 'evernote', source: SIMPLE, name: 'evernote' },
  { brand: 'instapaper', source: SIMPLE, name: 'instapaper' },
  { brand: 'trello', source: SIMPLE, name: 'trello' },
  { brand: 'ticktick', source: SIMPLE, name: 'ticktick' },
  { brand: 'calendly', source: SIMPLE, name: 'calendly' },
  { brand: 'framer', source: SIMPLE, name: 'framer' },
  { brand: 'sonos', source: SIMPLE, name: 'sonos' },
  { brand: 'ifttt', source: SIMPLE, name: 'ifttt' },
  { brand: 'philipshue', source: SIMPLE, name: 'philipshue' },
  { brand: 'perplexity', source: SIMPLE, name: 'perplexity' },
  { brand: 'quickbooks', source: SIMPLE, name: 'quickbooks' },
  { brand: 'xero', source: SIMPLE, name: 'xero' },
  { brand: 'expensify', source: SIMPLE, name: 'expensify' },
  { brand: 'fal', source: LOBE, name: 'fal' },
  { brand: 'runway', source: LOBE, name: 'runway' },
  { brand: 'lovable', source: LOBE, name: 'lovable', pick: '#FE4230' },
  { brand: 'toggl', source: SIMPLE, name: 'toggltrack' },
  { brand: 'akiflow', source: SIMPLE, name: 'akiflow' },
  { brand: 'outline', source: SIMPLE, name: 'outline' },
  { brand: 'kit', source: SIMPLE, name: 'kit' },
  { brand: 'brevo', source: SIMPLE, name: 'brevo' },
  { brand: 'tiktok', source: SIMPLE, name: 'tiktok' },
  { brand: 'elevenlabs', source: SIMPLE, name: 'elevenlabs' },
  { brand: 'picsart', source: SIMPLE, name: 'picsart' },
  { brand: 'mermaid', source: SIMPLE, name: 'mermaid' },
  { brand: 'hostinger', source: SIMPLE, name: 'hostinger' },
  { brand: 'revenuecat', source: SIMPLE, name: 'revenuecat' },
  { brand: 'expo', source: SIMPLE, name: 'expo' },
  { brand: 'clerk', source: SIMPLE, name: 'clerk' },
  { brand: 'betterstack', source: SIMPLE, name: 'betterstack' },
  { brand: 'contentful', source: SIMPLE, name: 'contentful' },
  { brand: 'storyblok', source: SIMPLE, name: 'storyblok' },
  { brand: 'replit', source: SIMPLE, name: 'replit' },
  { brand: 'mdn', source: SIMPLE, name: 'mdnwebdocs' },
  { brand: 'svelte', source: SIMPLE, name: 'svelte' },
  { brand: 'nuxt', source: SIMPLE, name: 'nuxt' },
  { brand: 'greenhouse', source: SIMPLE, name: 'greenhouse' },
  { brand: 'bigquery', source: SIMPLE, name: 'googlebigquery' },
  { brand: 'clickhouse', source: SIMPLE, name: 'clickhouse' },
  { brand: 'cockroachdb', source: SIMPLE, name: 'cockroachlabs' },
  { brand: 'similarweb', source: SIMPLE, name: 'similarweb' },
  { brand: 'myob', source: SIMPLE, name: 'myob' },
  { brand: 'coursera', source: SIMPLE, name: 'coursera' },
  { brand: 'indeed', source: SIMPLE, name: 'indeed' },
  { brand: 'pubmed', source: SIMPLE, name: 'pubmed' },
  { brand: 'tomtom', source: SIMPLE, name: 'tomtom' },
  { brand: 'turkishairlines', source: SIMPLE, name: 'turkishairlines' },
  { brand: 'snowflake', source: SIMPLE, name: 'snowflake' },
  { brand: 'databricks', source: SIMPLE, name: 'databricks' },
  { brand: 'n8n', source: SIMPLE, name: 'n8n' },
  { brand: 'metabase', source: SIMPLE, name: 'metabase' },
  { brand: 'gusto', source: SIMPLE, name: 'gusto' },
  { brand: 'openai', source: LOBE, name: 'openai' },
];

/** Данные пути в SVG источника: команды, числа и пробелы. */
const PATH_DATA = /^[MmLlHhVvCcSsQqTtAaZz0-9eE.,+\-\s]+$/;
/** Контур, каким его принимает шлюз (`check_icon` в mcp_cards.rs): пробелы только обычные, до 16 КБ. */
const ICON_PATH = /^[0-9 ,.+\-eEMmLlHhVvCcSsQqTtAaZz]+$/;
const MAX_ICON_PATH = 16 * 1024;
const TITLE = /^[\p{L}\p{N}][\p{L}\p{N} .&+'’-]{0,59}$/u;
const BRAND = /^[a-z0-9][a-z0-9-]{0,39}$/;

const options = parseArgs(process.argv.slice(2));
try {
  await main();
} catch (error) {
  fail(error.message);
}

async function main() {
  for (const mark of MARKS) {
    if (!BRAND.test(mark.brand)) throw new Error(`MARKS: странный бренд «${mark.brand}»`);
  }
  const cards = readCards();
  const used = new Set(cards.map((card) => card.brand).filter(Boolean));
  const needed = MARKS.filter((mark) => used.has(mark.brand));
  const simple = needed.some((mark) => mark.source === SIMPLE) ? brandsBySlug(JSON.parse(await need(SIMPLE, 'data/simple-icons.json'))) : new Map();
  const sets = new Map();
  for (const source of new Set(needed.filter((mark) => mark.source.iconify).map((mark) => mark.source))) sets.set(source, JSON.parse(await need(source, 'icons.json')));
  const marks = new Map();
  for (const mark of needed) marks.set(mark.brand, mark.source.iconify ? await readIconify(mark, sets.get(mark.source)) : await readMark(mark, simple));

  const stale = [];
  const problems = [];
  for (const card of cards) {
    const now = card.manifest.connection.icon;
    const mark = marks.get(card.brand);
    if (mark) {
      if (JSON.stringify(now) !== JSON.stringify(mark.icon)) stale.push({ card, icon: mark.icon });
    } else if (now !== undefined && LIBRARIES.some((library) => typeof now?.source === 'string' && now.source.startsWith(`${library.pkg}@`))) {
      problems.push(`${card.where}: знак из ${now.source}, а бренда «${card.brand ?? ''}» нет в MARKS. Добавьте его в MARKS или уберите connection.icon`);
    }
  }
  if (problems.length) throw new Error(problems.join('\n'));

  if (options.check) {
    for (const { card } of stale) console.error(`устарел знак: ${card.where} (${card.brand}). Запустите node tools/connection-icons.mjs`);
    if (!stale.length) console.log(`Знаки карточек подключений совпадают с источниками: ${marks.size} из библиотек, карточек ${cards.length}.`);
    process.exit(stale.length ? 1 : 0);
  }
  for (const { card, icon } of stale) {
    card.manifest.connection.icon = icon;
    writeFileSync(card.file, `${pretty(card.manifest)}\n`);
  }
  report(cards, marks, stale);
}

// ---- карточки ----

/** Карточки подключений из packages/: манифест, бренд и где лежит. Нечитаемый манифест пропускаем, его ругает check.mjs. */
function readCards() {
  const cards = [];
  for (const dir of packageDirs(join(ROOT, 'packages'))) {
    const file = join(dir, 'manifest.json');
    if (!existsSync(file)) continue;
    let manifest;
    try {
      manifest = JSON.parse(readFileSync(file, 'utf8'));
    } catch {
      continue;
    }
    if (manifest?.kind !== 'connection' || !manifest.connection || typeof manifest.connection !== 'object') continue;
    const brand = typeof manifest.connection.brand === 'string' && BRAND.test(manifest.connection.brand) ? manifest.connection.brand : null;
    cards.push({ file, manifest, brand, where: relative(ROOT, file) });
  }
  return cards;
}

/** JSON как у build.mjs: короткие списки простых значений в одну строку, остальное по строке на поле. */
function pretty(value, indent = '') {
  const inner = indent + '  ';
  if (Array.isArray(value)) {
    if (value.length === 0) return '[]';
    if (value.every((item) => item === null || typeof item !== 'object')) {
      const line = `[${value.map((item) => JSON.stringify(item)).join(', ')}]`;
      if (line.length <= 100) return line;
    }
    return `[\n${value.map((item) => inner + pretty(item, inner)).join(',\n')}\n${indent}]`;
  }
  if (value && typeof value === 'object') {
    const keys = Object.keys(value).filter((key) => value[key] !== undefined);
    if (keys.length === 0) return '{}';
    return `{\n${keys.map((key) => `${inner}${JSON.stringify(key)}: ${pretty(value[key], inner)}`).join(',\n')}\n${indent}}`;
  }
  return JSON.stringify(value);
}

// ---- загрузка ----

function parseArgs(argv) {
  const out = { cache: null, check: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--check') out.check = true;
    else if (argv[i] === '--cache' && argv[i + 1]) out.cache = resolve(argv[++i]);
    else fail(`непонятный аргумент: ${argv[i]} (есть --cache DIR и --check)`);
  }
  return out;
}

function fail(message) {
  console.error(`connection-icons: ${message}`);
  process.exit(2);
}

/** Закреплённый файл: из кэша, если он там есть, иначе с CDN (и в кэш). null: такого файла в пакете нет. */
async function load(source, path) {
  const url = `https://cdn.jsdelivr.net/npm/${source.pkg}@${source.version}/${path}`;
  const file = options.cache && join(options.cache, `${source.pkg}@${source.version}`, path);
  if (file && existsSync(file)) return readFileSync(file, 'utf8');
  if (file && existsSync(`${file}.missing`)) return null;
  const response = await fetch(url);
  if (response.status === 404) {
    if (file) save(`${file}.missing`, '');
    return null;
  }
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  const text = await response.text();
  const limit = path.endsWith('.json') ? 16 << 20 : 512 << 10;
  if (text.length > limit) throw new Error(`${url}: подозрительно большой файл (${text.length} байт)`);
  if (file) save(file, text);
  return text;
}

async function need(source, path) {
  const text = await load(source, path);
  if (text === null) throw new Error(`${source.pkg}@${source.version}/${path}: нет в пакете`);
  return text;
}

function save(file, text) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
}

// ---- разбор источников ----

/** Знак бренда: контур, имя и цвет из источника и готовый `connection.icon`. */
async function readMark(mark, simple) {
  const where = `${mark.source.pkg}@${mark.source.version}/icons/${mark.name}.svg`;
  const shape = readShape(await need(mark.source, `icons/${mark.name}.svg`), where);
  let found;
  if (mark.source === SIMPLE) {
    const brand = simple.get(mark.name);
    if (!brand) throw new Error(`simple-icons.json: нет записи для «${mark.name}»`);
    const at = `simple-icons.json «${mark.name}»`;
    found = { ...mark, ...shape, title: checkedTitle(brand.title, at), hex: hexOf(brand.hex, at) };
  } else {
    // LobeHub: одноцветный знак в <name>.svg, цвет бренда в <name>-color.svg, если он есть.
    const colour = await load(LOBE, `icons/${mark.name}-color.svg`);
    found = { ...mark, ...shape, hex: colour === null ? null : brandColour(colour, where.replace(/\.svg$/, '-color.svg'), mark.pick) };
  }
  const icon = { path: found.path };
  if (found.viewBox) icon.viewBox = found.viewBox;
  if (found.fillRule) icon.fillRule = found.fillRule;
  found.ratios = {};
  for (const theme of THEMES) {
    const ratio = found.hex === null ? null : contrast(rgbOf(found.hex), rgbOf(SLOT[theme.id]));
    found.ratios[theme.id] = ratio;
    if (ratio !== null && ratio >= MIN_CONTRAST) icon[theme.id] = found.hex;
  }
  icon.source = `${mark.source.pkg}@${mark.source.version}`;
  if (!ICON_PATH.test(icon.path) || Buffer.byteLength(icon.path) > MAX_ICON_PATH) throw new Error(`${where}: контур не годится для карточки`);
  found.icon = icon;
  return found;
}

/** A mark of an Iconify set: its body as an SVG of its size, read as any other; `merge` first makes its parts one. */
async function readIconify(mark, set) {
  const where = `${mark.source.pkg}@${mark.source.version}/icons.json «${mark.name}»`;
  const icon = set?.icons?.[mark.name];
  if (!icon || typeof icon.body !== 'string') throw new Error(`${where}: нет такого знака`);
  const width = icon.width ?? set.width ?? 16;
  const height = icon.height ?? set.height ?? 16;
  let body = icon.body;
  let hex = mark.hex ? hexOf(mark.hex, `MARKS «${mark.brand}»`) : null;
  if (mark.part) {
    body = onlyPart(body, width, height, mark.part, where);
    if (hex === null && !/^#fff(fff)?$/i.test(mark.part)) hex = hexOf(mark.part, where);
  }
  if (mark.merge) {
    // A part is a <path> or an <ellipse> (drawn as two arcs), with its own fill and nothing else.
    const allowed = { path: ['d', 'fill'], ellipse: ['cx', 'cy', 'rx', 'ry', 'fill'] };
    const parts = tags(body);
    if (!parts.length || parts.some((tag) => !allowed[tag.name] || Object.keys(tag.attributes).some((key) => !allowed[tag.name].includes(key)))) {
      throw new Error(`${where}: соединить можно только <path> с d и fill и <ellipse>`);
    }
    hex = brandColour(body, where, mark.pick);
    const number = (value) => {
      if (!/^-?[\d.]+$/.test(value ?? '')) throw new Error(`${where}: у <ellipse> странное число «${value}»`);
      return Number(value);
    };
    const shapes = parts.map((tag) => {
      if (tag.name === 'path') return tag.attributes.d.trim();
      const [cx, cy, rx, ry] = ['cx', 'cy', 'rx', 'ry'].map((key) => number(tag.attributes[key]));
      return `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0z`;
    });
    body = `<path fill="currentColor" d="${shapes.join(' ')}"/>`;
  }
  const shape = readShape(`<svg viewBox="0 0 ${width} ${height}">${body}</svg>`, where);
  const found = { ...mark, ...shape, hex };
  if (mark.viewBox !== undefined) {
    if (!/^-?[\d.]+ -?[\d.]+ [\d.]+ [\d.]+$/.test(mark.viewBox)) throw new Error(`MARKS «${mark.brand}»: странный viewBox`);
    found.viewBox = mark.viewBox === DEFAULT_VIEWBOX ? undefined : mark.viewBox;
  }
  const out = { path: found.path };
  if (found.viewBox) out.viewBox = found.viewBox;
  if (found.fillRule) out.fillRule = found.fillRule;
  found.ratios = {};
  for (const theme of THEMES) {
    const ratio = hex === null ? null : contrast(rgbOf(hex), rgbOf(SLOT[theme.id]));
    found.ratios[theme.id] = ratio;
    if (ratio !== null && ratio >= MIN_CONTRAST) out[theme.id] = hex;
  }
  out.source = `${mark.source.pkg}@${mark.source.version}`;
  if (!ICON_PATH.test(out.path) || Buffer.byteLength(out.path) > MAX_ICON_PATH) throw new Error(`${where}: контур не годится для карточки`);
  found.icon = out;
  return found;
}

/**
 * The one <path> of a colour mark whose fill is `part`, as a one-colour body. The rest may only frame it: a <g> with no
 * fill or with a clip, <defs>, a <clipPath> of the whole square (dropping it loses nothing), a <rect> tile behind the
 * mark (the panel draws its own). Anything else stops the script rather than being lost.
 */
function onlyPart(body, width, height, part, where) {
  const square = new RegExp(`^M0 0h${width}v${height}H0z$`);
  const clip = /<clipPath\b[^>]*>([\s\S]*?)<\/clipPath>/g;
  for (const [, inner] of body.matchAll(clip)) {
    const shapes = tags(inner);
    if (shapes.length !== 1 || shapes[0].name !== 'path' || !square.test((shapes[0].attributes.d ?? '').trim())) {
      throw new Error(`${where}: <clipPath> вырезает не весь квадрат`);
    }
  }
  let mark = null;
  for (const tag of tags(body.replace(clip, ''))) {
    const keys = Object.keys(tag.attributes);
    const frame =
      (tag.name === 'g' && keys.every((key) => (key === 'fill' && tag.attributes.fill === 'none') || (key === 'clip-path' && /^url\(#[\w-]+\)$/.test(tag.attributes[key])))) ||
      (tag.name === 'defs' && !keys.length) ||
      tag.name === 'rect';
    if (frame) continue;
    if (tag.name === 'path' && tag.attributes.fill?.toLowerCase() === part.toLowerCase()) {
      if (mark) throw new Error(`${where}: два контура цвета ${part}`);
      if (keys.some((key) => !['d', 'fill', 'fill-rule', 'clip-rule'].includes(key))) throw new Error(`${where}: у контура знака лишние атрибуты`);
      mark = tag;
      continue;
    }
    throw new Error(`${where}: <${tag.name}> мешает взять знак цвета ${part}`);
  }
  if (!mark) throw new Error(`${where}: нет контура цвета ${part}`);
  const rule = mark.attributes['fill-rule'] ? ` fill-rule="${mark.attributes['fill-rule']}"` : '';
  return `<path${rule} d="${mark.attributes.d}"/>`;
}

/** Записи Simple Icons по slug: имя и hex. Slug: поле slug или имя, сведённое так же, как это делает сам Simple Icons. */
function brandsBySlug(data) {
  const icons = Array.isArray(data) ? data : data?.icons;
  if (!Array.isArray(icons)) throw new Error('simple-icons.json: неожиданный формат');
  const out = new Map();
  for (const icon of icons) {
    if (typeof icon?.title !== 'string' || typeof icon?.hex !== 'string') continue;
    out.set(typeof icon.slug === 'string' ? icon.slug : titleToSlug(icon.title), { title: icon.title, hex: icon.hex });
  }
  return out;
}

/** titleToSlug из simple-icons/sdk. */
function titleToSlug(title) {
  const replacements = { '+': 'plus', '.': 'dot', '&': 'and', đ: 'd', ħ: 'h', ı: 'i', ĸ: 'k', ŀ: 'l', ł: 'l', ß: 'ss', ŧ: 't', ø: 'o' };
  return title
    .toLowerCase()
    .replace(/[+.&đħıĸŀłßŧø]/g, (char) => replacements[char])
    .normalize('NFD')
    .replace(/[^a-z\d]/g, '');
}

/** Открывающие теги SVG: имя и атрибуты. */
function tags(svg) {
  return [...svg.matchAll(/<([a-zA-Z][\w:-]*)\b([^>]*)>/g)].map(([, name, rest]) => {
    const attributes = {};
    for (const [, key, dq, sq] of rest.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) attributes[key] = dq ?? sq;
    return { name, attributes };
  });
}

/**
 * Одноцветный знак: только <svg>, <title> и один <path> с заливкой текущим цветом. Всё остальное (группы, фигуры,
 * прозрачность, трансформации) останавливает скрипт, а не теряется молча.
 */
function readShape(svg, where) {
  const all = tags(svg);
  const root = all.find((tag) => tag.name === 'svg');
  if (!root) throw new Error(`${where}: нет <svg>`);
  const viewBox = (root.attributes.viewBox ?? DEFAULT_VIEWBOX).trim().replace(/\s+/g, ' ');
  if (!/^-?[\d.]+ -?[\d.]+ [\d.]+ [\d.]+$/.test(viewBox)) throw new Error(`${where}: странный viewBox «${viewBox}»`);
  const paths = [];
  for (const tag of all) {
    if (tag.name === 'svg' || tag.name === 'title') continue;
    if (tag.name !== 'path') throw new Error(`${where}: <${tag.name}> не поддерживается, только <path>`);
    const { d, fill, ...rest } = tag.attributes;
    const extra = Object.keys(rest).filter((key) => key !== 'fill-rule' && key !== 'clip-rule');
    if (extra.length) throw new Error(`${where}: у <path> есть ${extra.join(', ')}, скрипт их не переносит`);
    if (fill !== undefined && fill !== 'currentColor') throw new Error(`${where}: <path fill="${fill}">, а ждали одноцветный знак`);
    if (typeof d !== 'string' || !PATH_DATA.test(d)) throw new Error(`${where}: контур не похож на данные пути`);
    paths.push({ d: d.trim().replace(/\s+/g, ' '), fillRule: tag.attributes['fill-rule'] ?? root.attributes['fill-rule'] ?? 'nonzero' });
  }
  if (!paths.length) throw new Error(`${where}: нет <path>`);
  if (paths.length > 1) throw new Error(`${where}: ${paths.length} контура, а карточка несёт один`);
  if (!['nonzero', 'evenodd'].includes(paths[0].fillRule)) throw new Error(`${where}: странный fill-rule`);
  const title = svg.match(/<title>([^<]*)<\/title>/)?.[1];
  return {
    title: title === undefined ? undefined : checkedTitle(decodeEntities(title), where),
    path: paths[0].d,
    fillRule: paths[0].fillRule === 'evenodd' ? 'evenodd' : undefined,
    viewBox: viewBox === DEFAULT_VIEWBOX ? undefined : viewBox,
  };
}

/** Цвет бренда из цветного файла LobeHub: его единственная сплошная заливка, а если цветов несколько, выбранный в MARKS. */
function brandColour(svg, where, pick) {
  const colours = new Set();
  for (const tag of tags(svg)) {
    for (const value of [tag.attributes.fill, tag.attributes['stop-color']]) {
      if (value === undefined || value === 'none' || value === 'currentColor' || value.startsWith('url(')) continue;
      // Белый в цветном знаке это блик или подложка, не цвет бренда.
      if (/^#fff(fff)?$/i.test(value)) continue;
      colours.add(hexOf(value, where));
    }
  }
  const found = [...colours].join(', ') || 'ни одного';
  if (pick !== undefined) {
    if (!colours.has(pick)) throw new Error(`${where}: выбранного цвета ${pick} в файле нет (есть ${found})`);
    return pick;
  }
  if (colours.size !== 1) throw new Error(`${where}: ждали один цвет бренда, нашли ${found}. Выберите его полем pick в MARKS`);
  return [...colours][0];
}

function decodeEntities(text) {
  const named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
  return text.replace(/&(#\d+|#x[\da-f]+|\w+);/gi, (whole, code) =>
    code[0] !== '#' ? (named[code] ?? whole) : String.fromCodePoint(code[1] === 'x' || code[1] === 'X' ? parseInt(code.slice(2), 16) : +code.slice(1)),
  );
}

function checkedTitle(title, where) {
  const clean = title.trim();
  if (!TITLE.test(clean)) throw new Error(`${where}: странное имя «${clean}»`);
  return clean;
}

function hexOf(value, where) {
  // #RGB is #RRGGBB written short (Iconify's Logos has #fc0).
  const short = value.trim().match(/^#([\da-f])([\da-f])([\da-f])$/i);
  const match = short ? [null, short.slice(1).map((digit) => digit + digit).join('')] : value.trim().match(/^#?([\da-f]{6})$/i);
  if (!match) throw new Error(`${where}: цвет «${value}», а ждали #RRGGBB`);
  return `#${match[1].toUpperCase()}`;
}

// ---- цвет и контраст ----

function rgbOf(hex) {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
}

/** Относительная яркость и контраст по WCAG 2. */
function luminance(rgb) {
  const [r, g, b] = rgb.map((channel) => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Отношение для людей: вниз до сотых, чтобы 2.996 не выглядело как проходные 3.00. */
function ratioText(ratio) {
  return `${(Math.floor(ratio * 100) / 100).toFixed(2)}:1`;
}

// ---- вывод ----

function report(cards, marks, stale) {
  console.log(`значок строки: «ночь» ${SLOT.dark}, «туман» ${SLOT.light}, порог ${MIN_CONTRAST}:1`);
  for (const mark of marks.values()) {
    const cells = THEMES.map((theme) => {
      const ratio = mark.ratios[theme.id];
      return `${(ratio === null ? '—' : ratioText(ratio)).padStart(8)} ${mark.icon[theme.id] ? 'бренд' : 'текст'}`;
    });
    console.log(`  ${mark.brand.padEnd(16)} ${(mark.hex ?? '—').padEnd(8)} ${cells.join('   ')}  ${mark.icon.source}`);
  }
  for (const card of cards) {
    if (marks.has(card.brand)) continue;
    const own = card.manifest.connection.icon?.source;
    console.log(`  ${(card.brand ?? '(без бренда)').padEnd(16)} ${own ? `свой знак: ${own}` : 'знака нет ни в одной библиотеке, пульт покажет букву'}  ${card.where}`);
  }
  const unused = MARKS.filter((mark) => !cards.some((card) => card.brand === mark.brand)).map((mark) => mark.brand);
  if (unused.length) console.log(`  в MARKS без карточек: ${unused.join(', ')}`);
  for (const { card } of stale) console.log(`записан ${card.where}`);
  if (!stale.length) console.log('все знаки уже на месте');
}
