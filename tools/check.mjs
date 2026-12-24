#!/usr/bin/env node
// Проверка пакетов каталога: всё, что сборка обещает шлюзу, проверяется здесь, до упаковки.
//
//   node tools/check.mjs                  все пакеты из packages/
//   node tools/check.mjs packages/p-0123456789ab  только эти
//
// Сборка (tools/build.mjs) вызывает ту же проверку и без неё ничего не собирает. Правила — docs/plans/characters.md
// шлюза, разделы 1, 2, 8 и «Контракт API»; где шлюз строже или мягче — сказано рядом.
//
// Пакеты с кодом — плагины и приложения (этап 9 docs/plans/feed.md шлюза): манифест — по правилам шлюза
// (`gateway/src/plugins/manifest.rs`, их же повторяет schemas/app-manifest.schema.json), файлы кода на месте
// (`node.entry`, сборки `targets` с их SHA-256, backend.js плагина), без node_modules/: зависимости приложения на Node
// шлюз ставит сам по package-lock.json (`npm ci --ignore-scripts --omit=dev`) — и каждая из них должна прийти из
// registry.npmjs.org с integrity. Проверка принимает такие пакеты всегда; в ленту они идут только подписанными
// (tools/build.mjs --signed).
//
// Карточка подключения и набор тоже данные (docs/plans/connections.md шлюза, §1 и §4). Карточка это один manifest.json
// с полем connection, правила у неё те же, что у шлюза (`Card::check` в mcp_cards.rs). Набор несёт только текст:
// скиллы в skills/<имя>/ по правилам шлюза (sets/mod.rs и agent_skills.rs), приложения и карточки он называет по id.

import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, lstatSync, existsSync } from 'node:fs';
import { join, dirname, basename, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export const LIMITS = {
  promptChars: 4000, // промт персонажа
  avatarBytes: 256 * 1024, // аватар, WebP или PNG
  sampleBytes: 64 * 1024, // одна фраза-пробник, Opus
  samples: 3, // фраз-пробников у персонажа
  packageBytes: 1024 * 1024, // пакет без кода целиком (распакованный) — меньше 1 МБ
  characterBytes: 8 * 1024 * 1024, // a character's package: it carries voices and words for every language of its own
  files: 500, // файлов в архиве (предел установщика шлюза)
  pathBytes: 100, // путь в архиве: поле name заголовка ustar
  manifestBytes: 256 * 1024, // manifest.json (MAX_MANIFEST реестра шлюза)
  oldManifestBytes: 64 * 1024, // the same before KITS_GATEWAY: a bigger manifest needs a minGateway that reads it
  titleChars: 80,
  descriptionChars: 500,
  licenseChars: 200,
  authorChars: 80,
  lineChars: 300, // строка регулятора тона
  sampleTextChars: 200,
  wordChars: 40, // a word that wakes the home, as people say it (MAX_WORD in contributes.rs)
  wordHeard: 12, // ways recognition may write it (MAX_HEARD in ear/word.rs)
  wordBytes: 1024 * 1024, // its model (MAX_WORD_MODEL)
};

/** Пределы пакета с кодом: установщик и манифест шлюза (install.rs, manifest.rs), «Лимиты» docs/plugins/AUTHORING.md. */
export const CODE_LIMITS = {
  unpackedBytes: 32 * 1024 * 1024, // MAX_UNPACKED: распакованный архив; у приложения со сборками — архив одной платформы
  backendJsBytes: 1024 * 1024,
  backendWasmBytes: 4 * 1024 * 1024,
  memoryMb: 64, // MAX_MEMORY_MB
  nodeMemoryMb: 1024, // MAX_NODE_MEMORY_MB: сам Node держит 40–60 МБ
  storageMb: 64,
  filesMb: 4096,
  tasks: 4, // tasks::MAX_AT_ONCE
  settings: 30,
  tools: 20,
  phrases: 50,
  phraseChars: 160,
  slots: 4,
  rhythms: 10,
  rhythmTitleChars: 40,
};
/** Бюджет, когда манифест его не называет (manifest.rs, bus/providers/files.rs APP_FOLDER_MB, tasks DEFAULT_AT_ONCE). */
export const BUDGET_DEFAULTS = { memoryMb: 4, storageMb: 1, filesMb: 64, tasks: 1 };

/**
 * The first gateway that reads a character in several languages, the word it is called by, and a manifest over 64 KB
 * (docs/plans/catalog-before-launch.md, stage 1).
 */
export const KITS_GATEWAY = '0.44.0';
/**
 * The languages a character's package speaks as itself: its source, then those with a kit (`prompt` in
 * `locales.<code>.characters.<id>`). `languages` also names those its card is only translated into.
 */
export function speaksOf(manifest) {
  const source = manifest.languages?.[0] ?? 'ru';
  const kits = Object.entries(manifest.locales ?? {})
    .filter(([code, texts]) => code !== source && Object.values(texts?.characters ?? {}).some((kit) => typeof kit?.prompt === 'string'))
    .map(([code]) => code);
  return [source, ...kits];
}

/** Whether a character needs `KITS_GATEWAY`: it speaks several languages, or brings the word it is called by. */
export function needsKits(manifest) {
  const kits = Object.values(manifest.locales ?? {}).flatMap((texts) => Object.values(texts?.characters ?? {}));
  const words = [...(Array.isArray(manifest.contributes?.characters) ? manifest.contributes.characters : []), ...kits];
  return speaksOf(manifest).length > 1 || words.some((c) => c?.word !== undefined);
}
/**
 * The words that wake the home for a package, by language, as people say them: of a character (`word`, its kits') or of an
 * app (`contributes.activators`, the first one). The catalog names them, so the panel need not look for them in titles.
 */
export function wordsOf(manifest) {
  const source = manifest.languages?.[0] ?? 'ru';
  const first = manifest.kind === 'character' ? manifest.contributes?.characters?.[0] : manifest.contributes?.activators?.[0];
  const words = { [source]: manifest.kind === 'character' ? first?.word?.title : first?.title };
  for (const [code, texts] of Object.entries(manifest.locales ?? {})) {
    words[code] = manifest.kind === 'character' ? texts?.characters?.[first?.id]?.word?.title : texts?.activators?.[first?.id]?.title;
  }
  return Object.fromEntries(Object.entries(words).filter(([, title]) => typeof title === 'string' && title.trim()));
}

/**
 * Виды пакетов шлюза (`gateway/src/plugins/manifest.rs`). Карточка подключения (`connection`) и набор (`set`) тоже
 * данные (docs/plans/connections.md шлюза, §1 и §4): шлюз читает их из ленты с версии 0.37.0. Тексты приложения
 * (`content`, «Тексты, которые обновляются сами» в docs/plugins/AUTHORING.md шлюза) приходят вместе с приложением и
 * обновляются без вопроса, людям отдельным пакетом не видны.
 */
export const KINDS = ['plugin', 'app', 'character', 'theme', 'agent', 'connection', 'set', 'content'];
/** Виды с кодом: шлюз ставит их из каталога только из подписанной ленты (`entry_state` в catalog.rs). */
export const CODE_KINDS = ['plugin', 'app'];
/**
 * Что шлюз ставит только из подписанной основной ленты: код — и карточку агента (docs/plans/router-and-works.md шлюза,
 * 7б): кода в ней нет, но она называет программу, которую шлюз запустит на компьютере. Карточки подключений и наборов
 * здесь нет: шлюз судит каждую карточку по тому, откуда она пришла (`Card::check` в mcp_cards.rs), а набор несёт
 * только текст. Тексты приложения здесь есть: они приходят без вопроса, и модель может читать их как указания.
 */
export const SIGNED_KINDS = ['plugin', 'app', 'agent', 'content'];
/**
 * Программы, которые карточка агента назвать не может (`NOT_AGENTS` в manifest.rs шлюза): оболочки, интерпретаторы и
 * то, что запускает данное ему. Карточка называет только агента, которого человек поставил сам.
 */
export const NOT_AGENTS = [
  'sh', 'bash', 'zsh', 'fish', 'dash', 'ksh', 'csh', 'tcsh', 'cmd', 'cmd.exe', 'powershell', 'pwsh', 'python',
  'python3', 'node', 'deno', 'bun', 'perl', 'ruby', 'php', 'osascript', 'env', 'sudo', 'su', 'doas', 'npx', 'bunx',
  'pnpx', 'pnpm', 'npm', 'yarn', 'uvx', 'uv', 'pipx', 'pip', 'curl', 'wget', 'git', 'rm', 'mv', 'cp', 'dd', 'find',
  'xargs', 'open', 'launchctl', 'systemctl', 'ssh', 'scp', 'nc', 'awk', 'sed', 'tee', 'chmod', 'chown',
];
/** Что каталог принимает: все виды; код — только в подписанную ленту (tools/build.mjs --signed). */
export const CATALOG_KINDS = KINDS;
/** Размещения шлюза (`gateway/src/core/availability.rs`, `Placement::as_str`). */
export const PLACEMENTS = ['pc', 'station', 'stationServer'];
/** Host API шлюза (`HOST_API` в manifest.rs): `api` плагина и приложения — требование к нему. */
export const HOST_API = [2, 0, 0];
/**
 * Персонаж и тема — данные: шлюз с Host API 2 читает любую их версию, а шлюзы постарше сверяли `api` и с данными —
 * поэтому пакет без кода по-прежнему подходит к Host API 1.
 */
export const DATA_HOST_API = [1, 0, 0];
/**
 * С какой версии шлюза ставится пакет с кодом, если манифест не скажет сам, — и ниже чего его `minGateway` в ленте не
 * опустится: Host API 2 (права — связи шины) вошёл в шлюз 0.7.0; `runtime: node` — в 0.9.0 (выпуски 0.7.x и 0.8.x
 * вышли без него).
 */
export function codeMinGateway(manifest) {
  // Приложения на Node шлюз запускает с 0.9.0 (в 0.7–0.8 их ещё не было): ниже лента их не покажет.
  return manifest?.kind === 'app' && runtimeOf(manifest) === 'node' ? '0.9.0' : '0.7.0';
}
/** С какой версии шлюз держит приложение с `resident` запущенным (и знает `system/player`). */
export const RESIDENT_MIN_GATEWAY = '0.13.0';
/** Платформы сборок `targets`, которые называет шлюз (`manifest::platform()`, сборки Node в src/apps/node.rs). */
export const PLATFORMS = ['darwin-arm64', 'darwin-x86_64', 'linux-aarch64', 'linux-x86_64', 'windows-x86_64'];
/** Модели голоса, под которые пакет может нести снимки; неизвестные шлюз пропускает. */
export const ENGINES = {
  voxtream3: { title: 'VoXtream3', diskMb: 3800 },
  omnivoice: { title: 'OmniVoice', diskMb: 4000 },
  cosyvoice3: { title: 'CosyVoice 3', diskMb: 10000 },
  voxcpm: { title: 'VoxCPM 2', diskMb: 9500 },
};
/**
 * The gateway's ready voices a character can stand in with where its own cannot be, and their gender: the Russian ones
 * (`showcase.json`), then those of the Piper registry (`piper-<locale>-<name>-<quality>`). `any`: its language has no
 * ready voice of the other gender, so there is nothing better to name.
 */
export const FALLBACK_VOICES = {
  'pokka-mini/ru': 'male',
  'pokka-mini/ru-f': 'female',
  'pokka-mini/en-us-f': 'female',
  'pokka-mini/en-us-m2': 'male',
  'pokka-mini/en-gb-m3': 'male',
  'supertonic-3/uk-f5': 'female',
  'supertonic-3/uk-m1': 'male',
  'supertonic-3/uk-m4': 'male',
  'supertonic-3/uk-m5': 'male',
  'piper-denis': 'male',
  'piper-dmitri': 'male',
  'piper-ruslan': 'male',
  'piper-irina': 'female',
  'piper-en_GB-alba-medium': 'female',
  'piper-en_GB-cori-medium': 'female',
  'piper-en_GB-northern_english_male-medium': 'male',
  'piper-en_US-bryce-medium': 'male',
  'piper-en_US-kathleen-medium': 'female',
  'piper-en_US-mike-medium': 'male',
  'piper-en_US-norman-medium': 'male',
  'piper-bn_BD-google-medium': 'any',
  'piper-de_DE-kerstin-medium': 'female',
  'piper-de_DE-thorsten-medium': 'male',
  'piper-es_AR-daniela-high': 'female',
  'piper-es_ES-davefx-medium': 'male',
  'piper-fr_FR-gilles-low': 'male',
  'piper-fr_FR-siwis-medium': 'female',
  'piper-hi_IN-priyamvada-medium': 'female',
  'piper-hi_IN-rohan-medium': 'male',
  'piper-id_ID-news_tts-medium': 'any',
  'piper-pt_BR-cadu-medium': 'any',
  'piper-pt_BR-faber-medium': 'any',
  'piper-tr_TR-dfki-medium': 'any',
  'piper-uk_UA-mykyta-high': 'male',
  'piper-uk_UA-oleksa-high': 'male',
  'piper-uk_UA-tetiana-high': 'female',
  'piper-ur_PK-aegis_female-medium': 'female',
  'piper-ur_PK-fasih-medium': 'male',
  'piper-vi_VN-vais1000-medium': 'any',
};
/** Languages with no ready voice of their own: an English one reads them (`default_voice_for` in models_service.rs). */
const READ_BY_ENGLISH = ['tl'];
export const GENDERS = ['male', 'female', 'any'];
export const VOICE_ORIGINS = ['synthetic', 'consent'];

/**
 * Разделы карточек подключений в порядке MagicPlace (`CATEGORIES` в mcp_cards.rs шлюза). Набор называет те же в
 * `worksWith`.
 */
export const CONNECTION_CATEGORIES = [
  'tasks', 'notes', 'mail', 'calendar', 'files', 'chat', 'design', 'code', 'sales', 'meetings', 'search', 'home', 'music',
  'other',
];
/** Пределы карточки подключения: те же, что у шлюза (mcp_cards.rs). Байты там, где шлюз считает `len()`. */
export const CONNECTION_LIMITS = {
  fields: 8, // MAX_FIELDS
  names: 64, // MAX_NAMES: имён в long, paid, enable.names
  nameBytes: 128, // MAX_NAME
  noteChars: 1000, // MAX_NOTE
  steps: 8, // MAX_STEPS: шагов «Своего ключа»
  stepChars: 300, // MAX_STEP
  iconPathBytes: 16 * 1024, // MAX_ICON_PATH
  fieldTitleChars: 120,
  clientIdBytes: 256,
  addressTitle: 120, // MAX_TITLE of mcp_address.rs
  addressPlaceholder: 200, // MAX_PLACEHOLDER
  addressHint: 300, // MAX_HINT
  addressHosts: 12, // MAX_HOSTS
  args: 32, // правило каталога: аргументов программы
};
/** Программы, которые карточка может запустить (`RUNNERS`): первый запуск скачивает закреплённый пакет. */
const CONNECTION_RUNNERS = ['npx', 'uvx'];
/** Поля карточки (`Connection` в mcp_cards.rs, camelCase). Других шлюз не читает, а каталог не пропускает. */
const CONNECTION_KEYS = [
  'brand', 'category', 'transport', 'url', 'address', 'command', 'args', 'auth', 'fields', 'install', 'enable', 'long', 'paid',
  'outside', 'capability', 'note', 'webSearch', 'register', 'scopes', 'client', 'ownKey', 'replaces', 'checked', 'order', 'icon',
  'locales', 'builtIn',
];
/** Серверы внутри шлюза (`BUILT_IN_SERVERS` в mcp_cards.rs): карточка такого сервера не открывает ни программы, ни чужого адреса. */
const CONNECTION_BUILT_IN = ['microsoft365'];
/** С какой версии шлюз читает карточки подключений и наборы из ленты: старые пропускают такие пакеты. */
export const CONNECTIONS_GATEWAY = '0.37.0';
/**
 * The first gateway that reads the catalog in pages (catalog/index.json, docs/plans/catalog-pages.md of the gateway).
 * A package whose minGateway is this or newer goes only to the pages: catalog.json keeps the rest for the gateways
 * before it, under the 1 MiB they read.
 */
export const PAGES_GATEWAY = '0.38.0';
/** The first gateway that brings an app its texts (the kind `content`). Those before it skip such an entry with a line in the log. */
export const CONTENT_GATEWAY = '0.43.0';
/** Texts of an app (`check` in the gateway's plugins/content.rs): files, bytes of one, bytes of all, endings, what may lie beside. */
export const CONTENT_LIMITS = { files: 400, fileBytes: 1024 * 1024, bytes: 8 * 1024 * 1024 };
const CONTENT_EXTENSIONS = ['.json', '.md', '.txt', '.csv', '.tsv', '.yaml', '.yml'];
const CONTENT_BESIDE = ['manifest.json', 'LICENSE', 'NOTICE', 'README.md'];
/**
 * The first gateway that asks the person for their own address at a service (`connection.address`) and keeps the secret a
 * service gives when it registers the hub (docs/plans/connections.md of the gateway, «The seventh wave»). Older ones
 * refuse a card whose url begins with `{ADDRESS}`, so such a card needs this version, and the build stops without it.
 */
export const ADDRESS_GATEWAY = '0.42.0';
/** Пределы набора (sets/mod.rs): приложений, разделов «Работает с» (раздел один раз), карточек в разделе, скиллов, слов `~~`, своих серверов. */
export const SET_LIMITS = { apps: 16, worksWith: 14, cards: 16, skills: 64, connectors: 32, servers: 24 };
/**
 * Поля набора (`SetList`): `connectors` связывает слова вроде «~~project tracker» в скиллах с разделом карточек,
 * `servers` — серверы плагина Claude, которых нет ни в одной карточке, шлюз предлагает их «Своим сервером».
 */
const SET_KEYS = ['skills', 'apps', 'worksWith', 'connectors', 'servers'];
/** Скилл набора: те же правила, что у шлюза (`check_package` в agent_skills.rs). */
export const SKILL_LIMITS = { nameChars: 64, descriptionChars: 60, aboutChars: 1000, files: 40, bytes: 512 * 1024, pathChars: 200 };
/** Что лежит в скилле набора: только текст. */
const SET_TEXT_EXTENSIONS = ['.md', '.txt', '.csv', '.json', '.yaml', '.yml', '.tsv'];
/** Файлы набора рядом с папкой skills/: те же, что принимает шлюз (`TOP` в sets/mod.rs). */
const SET_FILES = ['manifest.json', 'CONNECTORS.md', 'LICENSE', 'LICENSE.md', 'LICENSE.txt', 'NOTICE', 'NOTICE.md', 'NOTICE.txt', 'README.md'];
/** Папки плагинов Claude, которых в наборе нет: хуки, агенты и сценарии. Команды (commands/) переносят скиллами. */
const SET_REFUSED_FOLDERS = ['hooks', 'agents', 'scripts'];

/**
 * Настройки ленты — feed.config.json в корне (нет файла — всё по умолчанию):
 * - `own` — лента для своих источников шлюза (их добавляют по ссылке, docs/plans/custom-feeds.md шлюза): голос
 *   неизвестного происхождения (`voiceOrigin: unknown`) можно, отметки `verified` нет. В нашем каталоге и магазине — нет.
 * - `hidden` — id пакетов, которые шлюз скрывает (шлюз 0.6.0 и новее): в каталоге их нет, а поставленные из этой ленты
 *   пропадают с экрана у всех. В catalog.json такой пакет — только `{ "id", "hidden": true }`.
 * - `unlisted` — id пакетов, которые лента держит скрытыми (шлюз новее 0.11.1): пакет целиком в ленте и ставится, но
 *   в MagicPlace, каталоге персонажей и голосом его не видно, пока администратор не включил скрытую возможность
 *   разработчика «Показывать скрытые пакеты»; поставленный остаётся на виду. В catalog.json — `unlisted: true`. Старые
 *   шлюзы поле пропускают и показывают пакет как обычно. Не `hidden`: тот убирает пакет у всех.
 * - `hideInApp` — id пакетов, которых нет в приложении на телефоне (шлюз новее 0.37.3, docs/plans/mobile-app.md шлюза):
 *   хаб не показывает их приложению ни в каталоге, ни среди поставленных, ни в «Подключениях» и не ставит оттуда. Пульт
 *   видит их как обычно. В catalog.json — `hideInApp: true`. Старые шлюзы поле пропускают.
 * - `recommended` — id пакетов, которые мы рекомендуем (MagicPlace шлюза 0.9.0: ряд «Рекомендуем» и шаг первого
 *   запуска). Рекомендует каталог, а не автор пакета: в манифесте такого поля нет. В catalog.json — `recommended: true`.
 * - `recommends` — пакеты чужих лент, которые мы посмотрели и рекомендуем: `[{ feed, id, sha256 }]` — адрес той ленты,
 *   id пакета и sha256 его архива (из её catalog.json). Только в главной ленте каталога: шлюз читает его только там. Шлюз
 *   метит пакет «рекомендуем» и «проверен», только если человек этот источник добавил и хеш тот же: поменяли архив —
 *   пометки нет. В catalog.json — поле `recommends` верхнего уровня. Без `feed` (шлюз новее 0.11.0) — один архив, в
 *   какой бы добавленной ленте он ни был: адрес ленты, которую не раскрываем (демо), в открытый каталог не попадает.
 * - `pinnedCode` — лента, которую главная называет проверенной (store.duowave.app), несёт код без подписи: шлюз ставит
 *   его, только когда подписанная главная закрепила этот архив по хешу (`recommends`, у приложения со сборками — архив
 *   своей платформы). Отметка «проверено» у пакетов ленты остаётся — в отличие от `own`.
 */
export function feedConfig() {
  const file = join(ROOT, 'feed.config.json');
  if (!existsSync(file)) return { own: false, pinnedCode: false, hidden: [], unlisted: [], hideInApp: [], recommended: [], recommends: [] };
  let value;
  try {
    value = JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    throw new Error(`feed.config.json: не JSON — ${error.message}`);
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new Error('feed.config.json: нужен объект');
  const own = value.own ?? false;
  if (typeof own !== 'boolean') throw new Error('feed.config.json: own — true или false');
  // Лента, которую главная называет проверенной (store), а код в ней — только закреплённый главной по хешу архива.
  const pinnedCode = value.pinnedCode ?? false;
  if (typeof pinnedCode !== 'boolean') throw new Error('feed.config.json: pinnedCode — true или false');
  if (pinnedCode && own) throw new Error('feed.config.json: pinnedCode — для ленты, которую называет главная; своя лента (own) несёт код и так');
  const hidden = value.hidden ?? [];
  if (!Array.isArray(hidden) || hidden.some((id) => !isPackageId(id))) {
    throw new Error('feed.config.json: hidden — список id пакетов');
  }
  const recommended = value.recommended ?? [];
  if (!Array.isArray(recommended) || recommended.some((id) => !isPackageId(id))) {
    throw new Error('feed.config.json: recommended — список id пакетов');
  }
  const both = recommended.filter((id) => hidden.includes(id));
  if (both.length) throw new Error(`feed.config.json: ${both.join(', ')} — и в hidden, и в recommended`);
  const unlisted = value.unlisted ?? [];
  if (!Array.isArray(unlisted) || unlisted.some((id) => !isPackageId(id))) {
    throw new Error('feed.config.json: unlisted — список id пакетов');
  }
  for (const [list, name] of [[hidden, 'hidden'], [recommended, 'recommended']]) {
    const twice = unlisted.filter((id) => list.includes(id));
    if (twice.length) throw new Error(`feed.config.json: ${twice.join(', ')} — и в unlisted, и в ${name}`);
  }
  const hideInApp = value.hideInApp ?? [];
  if (!Array.isArray(hideInApp) || hideInApp.some((id) => !isPackageId(id))) {
    throw new Error('feed.config.json: hideInApp — список id пакетов');
  }
  const hiddenToo = hideInApp.filter((id) => hidden.includes(id));
  if (hiddenToo.length) throw new Error(`feed.config.json: ${hiddenToo.join(', ')} — и в hidden, и в hideInApp: hidden и так убирает пакет у всех`);
  const recommends = pinnedRecommendations(value.recommends ?? [], own);
  return {
    own,
    pinnedCode,
    hidden: [...new Set(hidden)],
    unlisted: [...new Set(unlisted)],
    hideInApp: [...new Set(hideInApp)],
    recommended: [...new Set(recommended)],
    recommends,
  };
}

/** Сколько пакетов чужих лент каталог может рекомендовать: столько же читает шлюз. */
export const MAX_RECOMMENDS = 32;

/**
 * `recommends` из feed.config.json: `{ feed, id, sha256 }` — адрес чужой ленты (HTTPS; HTTP — только localhost и
 * 127.0.0.1), id пакета и sha256 архива, который мы посмотрели; `feed` можно не писать — тогда это один архив, где бы он
 * ни был. Строка — один архив: у приложения со сборками под платформы строк столько, сколько закреплённых платформ.
 * Своя лента (`own`) рекомендовать чужое не может.
 */
function pinnedRecommendations(list, own) {
  if (!Array.isArray(list)) throw new Error('feed.config.json: recommends — список { feed, id, sha256 }');
  if (list.length > 0 && own) throw new Error('feed.config.json: recommends — только в главной ленте каталога, не в своей');
  if (list.length > MAX_RECOMMENDS) throw new Error(`feed.config.json: recommends — не больше ${MAX_RECOMMENDS}`);
  const seen = new Set();
  return list.map((item, i) => {
    const at = `feed.config.json: recommends[${i}]`;
    if (!isObject(item)) throw new Error(`${at}: объект { feed, id, sha256 }`);
    // Без адреса — архив сам по себе: ленту, которую не раскрываем, открытый каталог не называет.
    let url = null;
    if (item.feed !== undefined) {
      try {
        url = new URL(item.feed);
      } catch {
        throw new Error(`${at}.feed: адрес чужой ленты (…/catalog.json) или ничего`);
      }
      const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
      if (url.protocol !== 'https:' && !(url.protocol === 'http:' && local)) throw new Error(`${at}.feed: только HTTPS`);
    }
    if (!isPackageId(item.id)) throw new Error(`${at}.id: id пакета`);
    if (url === null && !isRandomPackageId(item.id)) {
      throw new Error(`${at}.id: строка без адреса — пакет закрытой ленты, его id только случайный («p-» и 12 знаков 0–9 a–f): «${item.id}» говорит, что в ней`);
    }
    const sha256 = typeof item.sha256 === 'string' ? item.sha256.trim().toLowerCase() : '';
    if (!/^[0-9a-f]{64}$/.test(sha256)) throw new Error(`${at}.sha256: 64 шестнадцатеричных знака — sha256 архива из её catalog.json`);
    for (const key of Object.keys(item)) {
      if (!['feed', 'id', 'sha256'].includes(key)) throw new Error(`${at}.${key}: такого поля нет (feed, id, sha256)`);
    }
    // Строка — один архив: у приложения со сборками под платформы — по строке на архив каждой платформы (шлюз ставит
    // свою платформу, если закреплён хоть один из них: recommends.iter().any в catalog.rs). Повтор — тот же архив.
    const key = `${url?.href ?? '—'} ${item.id} ${sha256}`;
    if (seen.has(key)) throw new Error(`${at}: ${url ? 'этот архив этого пакета этой ленты' : 'этот архив этого пакета без адреса'} уже есть`);
    seen.add(key);
    return url ? { feed: url.href, id: item.id, sha256 } : { id: item.id, sha256 };
  });
}

/** Коронные фразы: строк у одного персонажа, знаков в строке, «раз в сколько ответов» — столько же берёт шлюз. */
export const PHRASE_LIMITS = { lines: 24, chars: 120, every: 50 };

/**
 * Коронные фразы персонажей — phrases.json в корне (нет файла — фраз нет), шлюз новее 0.13.0
 * (src/characters/catchphrases.rs): `{ "<id пакета>": { "<id персонажа>": { "every": 4, "lines": [...] } } }`, строка —
 * текст (говорится в конце ответа) или `{ "text", "at": "start" | "end" }`. Шлюз говорит одну изредка — в среднем в
 * одном ответе из `every` (по умолчанию 4), не два ответа подряд и не ту же, что в прошлый раз, — слово в слово, модели
 * их не передаёт. Фразы — не в пакете, а в ленте: их меняют и убирают без новой версии пакета, закреплённый хеш архива
 * не меняется. Шлюз берёт фразы только у ленты, из которой пакет поставлен. `characters` — id пакета → id его
 * персонажей в этой ленте. В catalog.json — поле `phrases` верхнего уровня.
 */
export function feedPhrases(characters) {
  const file = join(ROOT, 'phrases.json');
  if (!existsSync(file)) return {};
  let value;
  try {
    value = JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    throw new Error(`phrases.json: не JSON — ${error.message}`);
  }
  if (!isObject(value)) throw new Error('phrases.json: объект «id пакета → id персонажа → фразы»');
  const out = {};
  for (const [pkg, byCharacter] of Object.entries(value)) {
    if (!(pkg in characters)) throw new Error(`phrases.json: «${pkg}» — нет такого пакета в этой ленте`);
    if (!isObject(byCharacter)) throw new Error(`phrases.json: ${pkg} — объект «id персонажа → фразы»`);
    for (const [character, given] of Object.entries(byCharacter)) {
      const at = `phrases.json: ${pkg}.${character}`;
      if (!characters[pkg].includes(character)) throw new Error(`${at}: в пакете нет такого персонажа (есть: ${characters[pkg].join(', ')})`);
      if (!isObject(given)) throw new Error(`${at}: объект { every, lines }`);
      for (const key of Object.keys(given)) {
        if (!['every', 'lines'].includes(key)) throw new Error(`${at}.${key}: такого поля нет (every, lines)`);
      }
      if (given.every !== undefined && !(Number.isInteger(given.every) && given.every >= 1 && given.every <= PHRASE_LIMITS.every)) {
        throw new Error(`${at}.every: целое от 1 до ${PHRASE_LIMITS.every} — в среднем раз в столько ответов`);
      }
      if (!Array.isArray(given.lines) || given.lines.length === 0) throw new Error(`${at}.lines: список фраз`);
      if (given.lines.length > PHRASE_LIMITS.lines) throw new Error(`${at}.lines: не больше ${PHRASE_LIMITS.lines}`);
      const seen = new Set();
      const lines = given.lines.map((line, i) => {
        const where = `${at}.lines[${i}]`;
        const item = typeof line === 'string' ? { text: line } : line;
        if (!isObject(item) || typeof item.text !== 'string') throw new Error(`${where}: текст или { text, at }`);
        for (const key of Object.keys(item)) {
          if (!['text', 'at'].includes(key)) throw new Error(`${where}.${key}: такого поля нет (text, at)`);
        }
        const text = item.text.trim();
        if (!text) throw new Error(`${where}: пустая фраза`);
        if ([...text].length > PHRASE_LIMITS.chars) throw new Error(`${where}: длиннее ${PHRASE_LIMITS.chars} знаков`);
        if (/[\u0000-\u001f\u007f]/.test(text)) throw new Error(`${where}: в одну строку, без управляющих знаков`);
        if (item.at !== undefined && !['start', 'end'].includes(item.at)) throw new Error(`${where}.at: start или end`);
        // После ответа, кончающегося вопросом, колонка слушает без слова-активатора: вопрос — только в начало.
        if (item.at !== 'start' && /\?[»"')\s]*$/.test(text)) {
          throw new Error(`${where}: в конце ответа фраза с вопросом — колонка станет ждать ответа; поставьте её в начало ("at": "start")`);
        }
        if (seen.has(text)) throw new Error(`${where}: такая фраза уже есть`);
        seen.add(text);
        return item.at === 'start' ? { text, at: 'start' } : text;
      });
      out[pkg] ??= {};
      out[pkg][character] = { ...(given.every !== undefined ? { every: given.every } : {}), lines };
    }
  }
  return out;
}

/** Чей голос может быть у персонажа этой ленты: у своей ленты — и неизвестно чей (`unknown`). */
export function voiceOrigins() {
  return feedConfig().own ? [...VOICE_ORIGINS, 'unknown'] : VOICE_ORIGINS;
}

/** Что может лежать в assets/: картинки, звук, снимки голоса, модель слова. SVG — нет (скрипт в пульте). */
const ASSET_EXTENSIONS = new Set(['.webp', '.png', '.opus', '.wav', '.pt', '.bin']);
/** Файлы кода: бывают только у приложений и плагинов. */
const CODE_EXTENSIONS = new Set(['.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx', '.json', '.wasm']);
/** Картинки пакета с кодом: внутри не должно оказаться SVG под чужим расширением. */
const IMAGE_EXTENSIONS = new Set(['.webp', '.png', '.jpg', '.jpeg', '.gif', '.avif']);
/** Мусор файловых менеджеров: не ошибка, но и в архив не идёт. */
export const IGNORED_FILES = new Set(['.DS_Store', 'Thumbs.db']);

/** Чужие названия, которых нет ни в промтах, ни в описаниях: имя слова-активации шлюз добавляет сам. */
const FOREIGN_NAMES = [
  { re: /(?<!\p{L})алис/iu, name: '«Алиса»' },
  { re: /(?<!\p{L})яндекс/iu, name: '«Яндекс»' },
  { re: /\b(alice|alisa)\b/i, name: '«Alice»' },
  { re: /\byandex\b/i, name: '«Yandex»' },
];

/** Нет ли в тексте чужого названия (FOREIGN_NAMES): ошибка в errors с местом `at`. */
function foreignIn(text, at, errors) {
  if (typeof text !== 'string') return;
  for (const { re, name } of FOREIGN_NAMES) if (re.test(text)) errors.push(`${at}: ${name} — чужих названий в пакете нет, имя слова-активации шлюз добавит сам`);
}

const SEMVER =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\+([0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*))?$/;

export const isSemver = (text) => typeof text === 'string' && SEMVER.test(text);

/** id пакета, как его понимает шлюз: строчные латинские, цифры и «-», с буквы, до 32 знаков. */
export const isPackageId = (id) => typeof id === 'string' && /^[a-z][a-z0-9-]{0,31}$/.test(id) && !id.endsWith('-');

/**
 * Случайный id пакета: «p-» и 12 знаков 0–9 a–f. Такой id у каждого пакета, открытого и закрытого (владелец
 * 20.11.2026; старые читаемые переименованы в тот же день): id ничего о пакете не говорит, имя — в `title`. Сначала
 * правило было только у закрытой ленты (17.11): её каталог закрепляет без адреса, а список `recommends` открытый —
 * говорящий id рассказал бы, что в ней. Новый id: `node -e "console.log('p-' + require('crypto').randomBytes(6).toString('hex'))"`.
 */
export const isRandomPackageId = (id) => typeof id === 'string' && /^p-[0-9a-f]{12}$/.test(id);

/** id персонажа: он же часть папки голоса `c-<пакет>-<персонаж>-<модель>` — только [a-z0-9-]. */
const isCharacterId = (id) => typeof id === 'string' && /^[a-z][a-z0-9-]{0,31}$/.test(id) && !id.endsWith('-');

const chars = (text) => [...text].length;

/** «1 файл», «2 файла», «5 файлов». */
export function plural(n, [one, few, many]) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return `${n} ${one}`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${n} ${few}`;
  return `${n} ${many}`;
}

/** Сравнение версий без пререлизов: -1, 0, 1. */
function compare(a, b) {
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] < b[i] ? -1 : 1;
  return 0;
}

/**
 * Подходит ли версия под требование вида `^1`, `~1.2`, `>=1.0.0`, `1.2.3`, `*` (через запятую — все сразу), как у
 * crate semver в шлюзе: без оператора — то же, что `^`.
 */
export function requirementMatches(requirement, version) {
  if (typeof requirement !== 'string' || !requirement.trim()) return null;
  const parts = requirement.split(',').map((part) => part.trim());
  let all = true;
  for (const part of parts) {
    if (part === '*') continue;
    const m = /^(\^|~|>=|<=|>|<|=)?\s*(\d+)(?:\.(\d+|\*))?(?:\.(\d+|\*))?$/.exec(part);
    if (!m) return null;
    const op = m[1] || '^';
    const major = Number(m[2]);
    const minor = m[3] === undefined || m[3] === '*' ? null : Number(m[3]);
    const patch = m[4] === undefined || m[4] === '*' ? null : Number(m[4]);
    const low = [major, minor ?? 0, patch ?? 0];
    let ok;
    switch (op) {
      case '^': {
        let high;
        if (major > 0 || minor === null) high = [major + 1, 0, 0];
        else if (minor > 0 || patch === null) high = [0, minor + 1, 0];
        else high = [0, 0, patch + 1];
        ok = compare(version, low) >= 0 && compare(version, high) < 0;
        break;
      }
      case '~': {
        const high = minor === null ? [major + 1, 0, 0] : [major, minor + 1, 0];
        ok = compare(version, low) >= 0 && compare(version, high) < 0;
        break;
      }
      case '=': {
        const high = minor === null ? [major + 1, 0, 0] : patch === null ? [major, minor + 1, 0] : [major, minor, patch + 1];
        ok = compare(version, low) >= 0 && compare(version, high) < 0;
        break;
      }
      case '>=':
        ok = compare(version, low) >= 0;
        break;
      case '>':
        ok = compare(version, low) > 0;
        break;
      case '<=':
        ok = compare(version, low) <= 0;
        break;
      case '<':
        ok = compare(version, low) < 0;
        break;
    }
    all = all && ok;
  }
  return all;
}

/** Путь файла внутри assets/: относительный, прямыми слешами, без `..`, `.` и пустых частей. */
export function assetPath(path) {
  if (typeof path !== 'string' || !path) return null;
  if (path.startsWith('/') || path.includes('\\') || /^[a-zA-Z]:/.test(path)) return null;
  const segments = path.split('/');
  if (segments.some((s) => s === '' || s === '.' || s === '..')) return null;
  return `assets/${path}`;
}

// ---- что внутри файлов ----

const startsWith = (buf, text, at = 0) => buf.length >= at + text.length && buf.toString('latin1', at, at + text.length) === text;

/** WebP или PNG и их размер в точках; иначе null. */
export function imageInfo(buf) {
  if (buf.length >= 24 && buf.readUInt32BE(0) === 0x89504e47 && buf.readUInt32BE(4) === 0x0d0a1a0a && startsWith(buf, 'IHDR', 12)) {
    return { type: 'png', width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  if (startsWith(buf, 'RIFF') && startsWith(buf, 'WEBP', 8) && buf.length >= 30) {
    const chunk = buf.toString('latin1', 12, 16);
    if (chunk === 'VP8X') return { type: 'webp', width: buf.readUIntLE(24, 3) + 1, height: buf.readUIntLE(27, 3) + 1 };
    if (chunk === 'VP8L' && buf[20] === 0x2f) {
      const bits = buf.readUInt32LE(21);
      return { type: 'webp', width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
    }
    if (chunk === 'VP8 ' && buf[23] === 0x9d && buf[24] === 0x01 && buf[25] === 0x2a) {
      return { type: 'webp', width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
    }
    return { type: 'webp', width: 0, height: 0 };
  }
  return null;
}

const isOpus = (buf) => startsWith(buf, 'OggS') && buf.subarray(0, 128).includes(Buffer.from('OpusHead'));
const isWav = (buf) => startsWith(buf, 'RIFF') && startsWith(buf, 'WAVE', 8);
/** torch.save пишет zip: шлюз читает снимок с weights_only=True — он не выполнит код. */
const isZip = (buf) => buf.length >= 4 && buf.readUInt32BE(0) === 0x504b0304;
const looksLikeSvg = (buf) => /<svg[\s>]/i.test(buf.subarray(0, 4096).toString('latin1'));

// ---- обход папки пакета ----

function walk(dir, base, out, problems) {
  for (const name of readdirSync(dir).sort()) {
    const abs = join(dir, name);
    const rel = base ? `${base}/${name}` : name;
    const stat = lstatSync(abs);
    if (IGNORED_FILES.has(name)) continue;
    if (stat.isSymbolicLink()) {
      problems.push(`${rel}: ссылка — в пакете только обычные файлы`);
    } else if (stat.isDirectory()) {
      if (name.startsWith('.')) problems.push(`${rel}: скрытая папка`);
      else if (name === 'node_modules') {
        // Внутрь не идём: тысячи файлов, ссылки .bin — одна ошибка вместо них.
        problems.push(
          `${rel}/: зависимости в пакет не кладут — шлюз ставит их сам по package-lock.json (npm ci --ignore-scripts --omit=dev)`,
        );
      } else walk(abs, rel, out, problems);
    } else if (stat.isFile()) {
      if (name.startsWith('.')) problems.push(`${rel}: скрытый файл`);
      else out.push({ path: rel, abs, size: stat.size });
    } else {
      problems.push(`${rel}: не обычный файл`);
    }
  }
}

/**
 * Проверяет папку пакета. Возвращает манифест, файлы для архива (manifest.json первым, дальше по алфавиту), ошибки и
 * предупреждения. Ошибка — пакет в каталог не идёт; предупреждение — идёт, но стоит посмотреть.
 */
export function checkPackage(dir) {
  const errors = [];
  const warnings = [];
  const folder = basename(dir);
  const result = { dir, folder, manifest: null, kind: null, code: false, files: [], bytes: 0, errors, warnings };

  const files = [];
  walk(dir, '', files, errors);
  files.sort((a, b) => (a.path === 'manifest.json' ? -1 : b.path === 'manifest.json' ? 1 : a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  result.files = files;
  result.bytes = files.reduce((sum, file) => sum + file.size, 0);

  // Манифест читается до правил файлов: что может лежать в пакете, решает его вид. Не прочёлся — только общие правила.
  const manifestFile = files.find((file) => file.path === 'manifest.json');
  let manifest = null;
  let manifestProblem = null;
  if (!manifestFile) manifestProblem = 'нет manifest.json';
  else if (manifestFile.size > LIMITS.manifestBytes) manifestProblem = `manifest.json больше ${LIMITS.manifestBytes / 1024} КБ`;
  else {
    try {
      manifest = JSON.parse(readFileSync(manifestFile.abs, 'utf8'));
      if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) {
        manifest = null;
        manifestProblem = 'manifest.json должен быть объектом';
      }
    } catch (error) {
      manifestProblem = `manifest.json не читается как JSON: ${error.message}`;
    }
  }
  const kind = manifest ? (manifest.kind ?? 'plugin') : null;
  const code = CODE_KINDS.includes(kind);
  result.kind = kind;
  result.code = code;

  for (const file of files) {
    if (Buffer.byteLength(file.path) > LIMITS.pathBytes) errors.push(`${file.path}: путь длиннее ${LIMITS.pathBytes} байт`);
    const ext = extname(file.path).toLowerCase();
    if (code || !manifest) {
      // Код: файлы любые, кроме SVG — его шлюз не распакует (браузер выполнил бы его на адресе пульта).
      if (ext === '.svg' || ext === '.svgz') errors.push(`${file.path}: SVG в пакете нельзя — переведите в WebP или PNG`);
      else if (IMAGE_EXTENSIONS.has(ext) && looksLikeSvg(readFileSync(file.abs))) errors.push(`${file.path}: внутри SVG`);
      continue;
    }
    // Карточка подключения: один manifest.json, её знак записан в нём самом (connection.icon).
    if (kind === 'connection') {
      if (file.path !== 'manifest.json') {
        errors.push(`${file.path}: в карточке подключения только manifest.json, её знак записан в нём (connection.icon)`);
      }
      continue;
    }
    // Набор: только текст (manifest.json, skills/<имя>/…, CONNECTORS.md, LICENSE, NOTICE).
    if (kind === 'set') {
      const problem = setFileProblem(file.path);
      if (problem) errors.push(`${file.path}: ${problem}`);
      continue;
    }
    // Тексты приложения: manifest.json и content/ с текстовыми файлами, те же правила, что у шлюза.
    if (kind === 'content') {
      const problem = contentFileProblem(file);
      if (problem) errors.push(`${file.path}: ${problem}`);
      continue;
    }
    if (file.path !== 'manifest.json' && !file.path.startsWith('assets/')) {
      errors.push(
        CODE_EXTENSIONS.has(ext)
          ? `${file.path}: код бывает только у приложений и плагинов — в пакете без кода только manifest.json и assets/`
          : `${file.path}: в пакете без кода только manifest.json и assets/`,
      );
    }
    if (file.path.startsWith('assets/')) {
      if (ext === '.svg' || ext === '.svgz') errors.push(`${file.path}: SVG в пакете нельзя — переведите в WebP или PNG`);
      else if (!ASSET_EXTENSIONS.has(ext)) errors.push(`${file.path}: такой файл в assets/ не нужен (есть .webp .png .opus .wav .pt .bin)`);
      else if (looksLikeSvg(readFileSync(file.abs))) errors.push(`${file.path}: внутри SVG`);
    }
  }
  if (kind === 'content') {
    const texts = files.filter((file) => file.path.startsWith('content/'));
    if (!texts.length) errors.push('content/: нет ни одного файла');
    if (texts.length > CONTENT_LIMITS.files) errors.push(`content/: файлов ${texts.length}, а можно до ${CONTENT_LIMITS.files}`);
    const bytes = texts.reduce((sum, file) => sum + file.size, 0);
    if (bytes > CONTENT_LIMITS.bytes) errors.push(`content/: ${(bytes / 1024 / 1024).toFixed(1)} МБ, а можно до ${CONTENT_LIMITS.bytes / 1024 / 1024} МБ`);
  } else if (manifest && !code) {
    const most = kind === 'character' ? LIMITS.characterBytes : LIMITS.packageBytes;
    if (result.bytes >= most) errors.push(`пакет весит ${(result.bytes / 1024).toFixed(0)} КБ — должен быть меньше ${most / 1024} КБ`);
  }
  if (files.length > LIMITS.files) errors.push(`файлов ${files.length} — не больше ${LIMITS.files}`);

  if (manifestProblem) {
    errors.push(manifestProblem);
    return result;
  }
  result.manifest = manifest;
  checkCompanions(manifest, errors);
  checkContentNeed(manifest, kind, errors);

  const assets = new Set(files.filter((f) => f.path.startsWith('assets/')).map((f) => f.path));
  const used = new Set();
  const fileOf = (path) => files.find((f) => f.path === path);
  const readAsset = (path) => readFileSync(fileOf(path).abs);
  /** Файл из assets/, на который ссылается манифест: путь, существование; вернёт путь в пакете или null. */
  const asset = (value, at) => {
    const path = assetPath(value);
    if (!path) {
      errors.push(`${at}: путь внутри assets/ — относительный, без «..» (сейчас ${JSON.stringify(value)})`);
      return null;
    }
    if (!assets.has(path)) {
      errors.push(`${at}: нет файла ${path}`);
      return null;
    }
    used.add(path);
    return path;
  };
  const foreign = (text, at) => foreignIn(text, at, errors);
  const text = (value, at, max, required = true) => {
    if (typeof value !== 'string' || !value.trim()) {
      if (required) errors.push(`${at}: нужна непустая строка`);
      return false;
    }
    if (chars(value) > max) errors.push(`${at}: длиннее ${max} знаков (${chars(value)})`);
    return true;
  };

  // ---- общее для всех видов ----
  if (manifest.schema !== 1) errors.push('schema: нужно 1');
  if (!KINDS.includes(kind)) errors.push(`kind «${kind}»: такого вида нет; есть ${KINDS.join(', ')}`);
  else if (!CATALOG_KINDS.includes(kind)) errors.push(`kind «${kind}»: такие пакеты каталог не принимает — есть ${CATALOG_KINDS.join(', ')}`);
  if (!isPackageId(manifest.id)) errors.push('id: строчные латинские буквы, цифры и «-», с буквы, до 32 знаков');
  else if (manifest.id !== folder) errors.push(`id «${manifest.id}» не совпадает с папкой packages/${folder}`);
  else if (!isRandomPackageId(manifest.id)) {
    errors.push(
      `id «${manifest.id}»: id пакета случайный — «p-» и 12 знаков 0–9 a–f, ничего о пакете не говорит; имя — в title. ` +
        "Новый id: node -e \"console.log('p-' + require('crypto').randomBytes(6).toString('hex'))\" (папка packages/<id> — так же)",
    );
  }
  if (!isSemver(manifest.version)) errors.push('version: номер версии вида 1.2.0 (semver)');
  if (code) {
    // Код работает с Host API шлюза: приложение под Host API 1 шлюз не включит (manifest.rs).
    const apiOk = requirementMatches(manifest.api, HOST_API);
    const api = typeof manifest.api === 'string' ? manifest.api.trim() : manifest.api;
    if (apiOk === null) errors.push('api: требование к Host API, например «^2»');
    else if (!apiOk && /^(\^1|1|>=1)/.test(api)) {
      errors.push(`api «${api}»: это приложение для Host API 1, а у шлюза ${HOST_API.join('.')} — переделайте его («api»: «^2», права — связи шины)`);
    } else if (!apiOk) errors.push(`api «${api}»: нужен Host API ${api}, а у шлюза ${HOST_API.join('.')}`);
  } else {
    const apiOk = requirementMatches(manifest.api, DATA_HOST_API);
    if (apiOk === null) errors.push('api: требование к Host API, например «^1»');
    else if (!apiOk) errors.push(`api «${manifest.api}» не подходит к Host API шлюза ${DATA_HOST_API.join('.')}`);
  }
  text(manifest.title, 'title', LIMITS.titleChars);
  text(manifest.description, 'description', LIMITS.descriptionChars);
  foreign(manifest.title, 'title');
  foreign(manifest.description, 'description');
  if (!Array.isArray(manifest.runs) || manifest.runs.length === 0) {
    errors.push(`runs: список размещений (${PLACEMENTS.join(', ')})`);
  } else {
    for (const run of manifest.runs) if (!PLACEMENTS.includes(run)) errors.push(`runs: «${run}» — нет такого размещения; есть ${PLACEMENTS.join(', ')}`);
    if (new Set(manifest.runs).size !== manifest.runs.length) errors.push('runs: повторы');
  }
  text(manifest.license, 'license', LIMITS.licenseChars);
  // Автор пакета сообщества: имя или {name, url}; страница — только https (пульт и сайт делают из неё ссылку).
  if (manifest.author !== undefined) {
    const author = typeof manifest.author === 'string' ? { name: manifest.author } : manifest.author;
    if (typeof author !== 'object' || author === null || Array.isArray(author)) errors.push('author: имя строкой или объект с name и url');
    else {
      const extra = Object.keys(author).filter((key) => key !== 'name' && key !== 'url');
      if (extra.length) errors.push(`author: лишние поля ${extra.join(', ')} — только name и url`);
      if (typeof author.name !== 'string' || !author.name.trim() || author.name.length > LIMITS.authorChars || /[\r\n]/.test(author.name)) {
        errors.push(`author.name: одна строка до ${LIMITS.authorChars} знаков`);
      }
      if (author.url !== undefined && !(typeof author.url === 'string' && /^https:\/\/[^\s/]+/.test(author.url) && author.url.length <= 300)) {
        errors.push('author.url: адрес https');
      }
    }
  }
  if (manifest.minGateway !== undefined && !isSemver(manifest.minGateway)) errors.push('minGateway: версия шлюза вида 0.2.0');
  else if (manifestFile.size > LIMITS.oldManifestBytes && compareSemver(manifest.minGateway ?? '0.0.0', KITS_GATEWAY) < 0) {
    errors.push(`minGateway: manifest.json больше ${LIMITS.oldManifestBytes / 1024} КБ читают шлюзы с ${KITS_GATEWAY}, назовите эту версию`);
  }
  const contributes = manifest.contributes;
  if (contributes !== undefined && (typeof contributes !== 'object' || contributes === null || Array.isArray(contributes))) {
    errors.push('contributes: объект');
  }

  // ---- значок приложения, плагина или карточки агента: картинка в assets/; сборка кладёт её превью — MagicPlace, ярлык стола, окно «Приложения» ----
  if (manifest.icon !== undefined) {
    if (kind === 'connection') errors.push('icon: знак карточки подключения записан в connection.icon, его пишет tools/connection-icons.mjs');
    else if (kind !== 'app' && kind !== 'plugin' && kind !== 'agent' && kind !== 'set') errors.push('icon: значок — у приложения, плагина, набора и карточки агента; у персонажа картинка — его avatar');
    else {
      const icon = asset(manifest.icon, 'icon');
      if (icon) {
        const buf = readAsset(icon);
        const info = imageInfo(buf);
        if (!info) errors.push('icon: только WebP или PNG');
        else {
          if (buf.length > LIMITS.avatarBytes) errors.push(`icon: ${(buf.length / 1024).toFixed(0)} КБ — не больше ${LIMITS.avatarBytes / 1024} КБ`);
          if (info.width !== info.height) errors.push(`icon: картинка квадратная (сейчас ${info.width}×${info.height})`);
          else if (info.width < 128 || info.width > 1024) errors.push(`icon: от 128 до 1024 точек (сейчас ${info.width})`);
        }
        result.icon = icon;
      }
    }
  }

  // ---- плагин и приложение: код ----
  if (code) {
    if (isSemver(manifest.minGateway) && compareSemver(manifest.minGateway, codeMinGateway(manifest)) < 0) {
      warnings.push(`minGateway ${manifest.minGateway}: такой код шлюзы раньше ${codeMinGateway(manifest)} не запустят — в ленте будет ${codeMinGateway(manifest)}`);
    }
    checkCode(manifest, kind, files, result, foreign);
    return result;
  }

  for (const key of ['runtime', 'permissions', 'budget', 'settings', 'downloads']) {
    if (manifest[key] !== undefined && !(Array.isArray(manifest[key]) && manifest[key].length === 0)) {
      errors.push(`${key}: у пакета вида ${kind} нет кода — это поле плагина`);
    }
  }
  for (const key of ['intents', 'tools', 'media', 'events', 'schedules']) {
    if (contributes?.[key] !== undefined) errors.push(`contributes.${key}: у пакета вида ${kind} нет кода, это дело плагина`);
  }

  // ---- карточка подключения и набор (docs/plans/connections.md шлюза, §1 и §4): всё своё в поле своего вида ----
  if (kind === 'connection' || kind === 'set') {
    if (contributes !== undefined) {
      errors.push(kind === 'set' ? 'contributes: у набора его нет, состав набора в поле set' : 'contributes: у карточки подключения его нет, она вся в поле connection');
    }
    if (isSemver(manifest.minGateway) && compareSemver(manifest.minGateway, CONNECTIONS_GATEWAY) < 0) {
      warnings.push(`minGateway ${manifest.minGateway}: шлюзы раньше ${CONNECTIONS_GATEWAY} таких пакетов не знают, в ленте будет ${CONNECTIONS_GATEWAY}`);
    }
    checkLanguages(manifest, errors, warnings);
  }
  if (kind === 'content') {
    if (contributes !== undefined) errors.push('contributes: у текстов приложения его нет, они ничего не добавляют сами');
    if (isSemver(manifest.minGateway) && compareSemver(manifest.minGateway, CONTENT_GATEWAY) < 0) {
      warnings.push(`minGateway ${manifest.minGateway}: шлюзы раньше ${CONTENT_GATEWAY} таких пакетов не знают и пропустят`);
    }
  }
  if (kind === 'connection') checkConnection(manifest, errors, warnings, { own: feedConfig().own });
  if (kind === 'set') result.skillTexts = checkSet(manifest, files, errors);

  // ---- персонаж ----
  if (kind === 'character' && needsKits(manifest) && isSemver(manifest.minGateway) && compareSemver(manifest.minGateway, KITS_GATEWAY) < 0) {
    warnings.push(`minGateway ${manifest.minGateway}: шлюзы раньше ${KITS_GATEWAY} знают только язык источника и не знают слов персонажа, в ленте будет ${KITS_GATEWAY}`);
  }
  if (kind === 'character') {
    /** What a character and its kit in another language are both made of: phrases to listen to, voices, a recording. */
    const checkSamples = (c, where) => {
      if (!Array.isArray(c.samples)) errors.push(`${where}.samples: список фраз-пробников (может быть пустым)`);
      else {
        if (c.samples.length > LIMITS.samples) errors.push(`${where}.samples: не больше ${LIMITS.samples}`);
        c.samples.forEach((sample, s) => {
          const sat = `${where}.samples[${s}]`;
          if (!sample || typeof sample !== 'object') return errors.push(`${sat}: объект`);
          if (text(sample.text, `${sat}.text`, LIMITS.sampleTextChars)) foreign(sample.text, `${sat}.text`);
          const path = asset(sample.file, `${sat}.file`);
          if (path) {
            const buf = readAsset(path);
            if (!isOpus(buf)) errors.push(`${sat}.file: только Opus (Ogg)`);
            if (buf.length > LIMITS.sampleBytes) errors.push(`${sat}.file: ${(buf.length / 1024).toFixed(0)} КБ — не больше ${LIMITS.sampleBytes / 1024} КБ`);
          }
        });
      }
    };
    /** `code`: the language of these texts. A voice of another language would read them with its own sounds. */
    const checkFallback = (c, where, gender, code) => {
      const voice = c.fallbackVoice;
      const speaks = typeof voice === 'string' ? (/^(?:piper-([a-z]{2,3})_[A-Z]{2}-|(?:pokka-mini|supertonic-3)\/([a-z]{2})(?:-|$))/.exec(voice)?.slice(1).find(Boolean) ?? 'ru') : null;
      const other = FALLBACK_VOICES[voice];
      if (typeof voice !== 'string' || !voice.trim()) {
        errors.push(`${where}.fallbackVoice: id готового голоса шлюза, например pokka-mini/ru или piper-en_GB-alba-medium`);
      } else if (speaks !== code && !(speaks === 'en' && READ_BY_ENGLISH.includes(code))) {
        errors.push(`${where}.fallbackVoice «${voice}»: голос говорит на «${speaks}», а тексты на «${code}»`);
      } else if (!other) {
        warnings.push(`${where}.fallbackVoice «${voice}»: такого готового голоса не знаю — без него шлюз возьмёт обычный голос языка`);
      } else if (other !== 'any' && gender !== 'any' && other !== gender) {
        warnings.push(`${where}.fallbackVoice «${voice}»: голос другого пола, чем gender`);
      }
    };
    /** The word that wakes the home for the character (`word` in contributes.rs): the home's word app hears it. */
    const checkWord = (c, where) => {
      if (c.word === undefined) return;
      const at = `${where}.word`;
      if (!isObject(c.word)) return errors.push(`${at}: объект {title, heard, model}`);
      unknownKeys(c.word, ['title', 'heard', 'model'], at, errors);
      if (text(c.word.title, `${at}.title`, LIMITS.wordChars)) foreign(c.word.title, `${at}.title`);
      checkHeard(c.word.heard, at, errors);
      const path = asset(c.word.model, `${at}.model`);
      if (!path) return;
      const model = readAsset(path);
      if (extname(path) !== '.bin' || model.toString('latin1', 0, 4) !== 'KWB1') errors.push(`${at}.model: модель слова — файл .bin (KWB1)`);
      if (model.length > LIMITS.wordBytes) errors.push(`${at}.model: ${(model.length / 1024).toFixed(0)} КБ — не больше ${LIMITS.wordBytes / 1024} КБ`);
    };
    const checkVoices = (c, where) => {
      const voices = c.voices;
      if (!voices || typeof voices !== 'object' || Array.isArray(voices)) errors.push(`${where}.voices: объект по id модели (может быть пустым)`);
      else {
        for (const [engine, voice] of Object.entries(voices)) {
          const vat = `${where}.voices.${engine}`;
          if (!/^[a-z0-9][a-z0-9-]{0,31}$/.test(engine)) errors.push(`${vat}: id модели — [a-z0-9-]`);
          else if (!(engine in ENGINES)) warnings.push(`${vat}: модель не знаю — шлюзы, которые тоже не знают, её пропустят`);
          if (!voice || typeof voice !== 'object') {
            errors.push(`${vat}: объект {file, model}`);
            continue;
          }
          text(voice.model, `${vat}.model`, 64);
          const path = asset(voice.file, `${vat}.file`);
          if (path) {
            if (extname(path) !== '.pt') errors.push(`${vat}.file: снимок — файл .pt`);
            else if (!isZip(readAsset(path))) errors.push(`${vat}.file: не zip torch.save — шлюз читает снимки только с weights_only=True`);
          }
        }
      }
    };
    const checkRef = (c, where) => {
      if (c.ref !== undefined) {
        if (!c.ref || typeof c.ref !== 'object') errors.push(`${where}.ref: объект {file, text}`);
        else {
          const path = asset(c.ref.file, `${where}.ref.file`);
          if (path && !isWav(readAsset(path))) errors.push(`${where}.ref.file: только WAV`);
          if (text(c.ref.text, `${where}.ref.text`, 500)) foreign(c.ref.text, `${where}.ref.text`);
        }
      } else if (Object.keys(c.voices ?? {}).length > 0) {
        warnings.push(`${where}: снимки есть, а ref нет — под новую ревизию модели шлюз голос не переснимет`);
      }
    };
    /**
     * The character in the package's other languages (`locales.<code>.characters.<id>`). With a `prompt` it is a kit:
     * the character speaks that language as itself, with its own lines, phrases and voice. Without one the entry only
     * translates what the panel shows.
     */
    const checkKits = (c, where) => {
      for (const [code, texts] of Object.entries(manifest.locales ?? {})) {
        const kit = texts?.characters?.[c.id];
        if (!kit || typeof kit !== 'object') continue;
        const at = `${where}, locales.${code}`;
        if (kit.prompt === undefined) {
          const extra = ['samples', 'voices', 'ref', 'fallbackVoice', 'word'].filter((key) => kit[key] !== undefined);
          if (extra.length) errors.push(`${at}: ${extra.join(', ')} без prompt — персонаж говорит на языке, только когда у языка свой характер`);
          continue;
        }
        if (text(kit.prompt, `${at}.prompt`, LIMITS.promptChars)) foreign(kit.prompt, `${at}.prompt`);
        for (const tone of Array.isArray(c.tones) ? c.tones : []) {
          const lines = kit.tones?.[tone?.id]?.lines;
          const tat = `${at}.tones.${tone?.id}.lines`;
          if (!Array.isArray(lines) || lines.length !== tone?.options?.length) {
            errors.push(`${tat}: строка для каждого положения, по порядку (их ${tone?.options?.length ?? 0})`);
            continue;
          }
          lines.forEach((line, l) => {
            if (text(line, `${tat}[${l}]`, LIMITS.lineChars)) {
              foreign(line, `${tat}[${l}]`);
              if (/\n/.test(line)) errors.push(`${tat}[${l}]: одна строка`);
            }
          });
        }
        if (kit.samples !== undefined) checkSamples(kit, at);
        else if (c.samples?.length) warnings.push(`${at}: нет samples — до установки прозвучат фразы на языке источника`);
        if (kit.fallbackVoice !== undefined) checkFallback(kit, at, c.gender, code);
        checkWord(kit, at);
        if (kit.voices !== undefined) checkVoices(kit, at);
        if (kit.ref !== undefined) checkRef(kit, at);
        const silent = Object.keys(c.voices ?? {}).filter((engine) => !kit.voices?.[engine]);
        if (silent.length) warnings.push(`${at}: нет снимка голоса для ${silent.join(', ')} — фразы скажет голос источника`);
      }
    };
    const characters = contributes?.characters;
    if (!Array.isArray(characters) || characters.length === 0) {
      errors.push('contributes.characters: список персонажей, хотя бы один');
    } else {
      const ids = new Set();
      characters.forEach((character, index) => {
        const at = `characters[${index}]`;
        if (!character || typeof character !== 'object' || Array.isArray(character)) {
          errors.push(`${at}: объект`);
          return;
        }
        const c = character;
        const name = isCharacterId(c.id) ? c.id : null;
        const where = name ? `персонаж ${manifest.id}:${name}` : at;
        if (!name) errors.push(`${at}.id: строчные латинские буквы, цифры и «-», с буквы, до 32 знаков`);
        else if (ids.has(name)) errors.push(`${where}: id повторяется`);
        if (name) ids.add(name);

        if (!GENDERS.includes(c.gender)) errors.push(`${where}.gender: ${GENDERS.join(' | ')}`);
        if (typeof c.color !== 'string' || !/^#[0-9A-Fa-f]{6}$/.test(c.color)) errors.push(`${where}.color: цвет вида #7A8CA5`);

        const avatar = asset(c.avatar, `${where}.avatar`);
        if (avatar) {
          const buf = readAsset(avatar);
          const info = imageInfo(buf);
          if (!info) errors.push(`${where}.avatar: только WebP или PNG`);
          else {
            if (buf.length > LIMITS.avatarBytes) errors.push(`${where}.avatar: ${(buf.length / 1024).toFixed(0)} КБ — не больше ${LIMITS.avatarBytes / 1024} КБ`);
            if (info.width !== info.height) errors.push(`${where}.avatar: картинка квадратная (сейчас ${info.width}×${info.height})`);
            else if (info.width < 128 || info.width > 1024) errors.push(`${where}.avatar: от 128 до 1024 точек (сейчас ${info.width})`);
            else if (info.width !== 512) warnings.push(`${where}.avatar: лучше 512×512 (сейчас ${info.width})`);
          }
        }

        if (text(c.prompt, `${where}.prompt`, LIMITS.promptChars)) foreign(c.prompt, `${where}.prompt`);

        if (!Array.isArray(c.tones)) errors.push(`${where}.tones: список регуляторов (может быть пустым)`);
        else {
          const toneIds = new Set();
          c.tones.forEach((tone, t) => {
            const tat = `${where}.tones[${t}]`;
            if (!tone || typeof tone !== 'object') return errors.push(`${tat}: объект`);
            if (typeof tone.id !== 'string' || !/^[a-z][a-z0-9-]{0,31}$/.test(tone.id)) errors.push(`${tat}.id: строчные латинские буквы, цифры и «-»`);
            else if (toneIds.has(tone.id)) errors.push(`${tat}.id: «${tone.id}» повторяется`);
            else toneIds.add(tone.id);
            if (text(tone.title, `${tat}.title`, 40)) foreign(tone.title, `${tat}.title`);
            if (!Array.isArray(tone.options) || tone.options.length < 2 || tone.options.length > 5) {
              errors.push(`${tat}.options: от 2 до 5 положений`);
            } else {
              tone.options.forEach((option, o) => {
                const oat = `${tat}.options[${o}]`;
                if (!option || typeof option !== 'object') return errors.push(`${oat}: объект`);
                if (text(option.label, `${oat}.label`, 30)) foreign(option.label, `${oat}.label`);
                if (text(option.line, `${oat}.line`, LIMITS.lineChars)) {
                  foreign(option.line, `${oat}.line`);
                  if (/\n/.test(option.line)) errors.push(`${oat}.line: одна строка`);
                }
              });
              if (!Number.isInteger(tone.default) || tone.default < 0 || tone.default >= tone.options.length) {
                errors.push(`${tat}.default: номер положения от 0 до ${tone.options.length - 1}`);
              }
            }
          });
        }

        checkSamples(c, where);
        checkFallback(c, where, c.gender, manifest.languages?.[0] ?? 'ru');
        checkWord(c, where);
        checkVoices(c, where);
        checkRef(c, where);
        if (name) checkKits(c, where);

        if (!voiceOrigins().includes(c.voiceOrigin)) {
          errors.push(
            feedConfig().own
              ? `${where}.voiceOrigin: synthetic, consent или unknown (происхождение не проверено — только в своей ленте)`
              : `${where}.voiceOrigin: synthetic (голос по описанию) или consent (диктор с письменным согласием) — другого каталог не принимает`,
          );
        }
      });
    }
  }

  // ---- карточка агента (docs/plans/router-and-works.md шлюза, 7б): только данные — программа, команда ACP, вход ----
  if (kind === 'agent') checkAgent(manifest, errors);

  // ---- тема: формат вклада ещё не описан, проверяем только, что он есть ----
  if (kind === 'theme' && (!Array.isArray(contributes?.themes) || contributes.themes.length === 0)) {
    errors.push('contributes.themes: список тем, хотя бы одна');
  }

  for (const path of assets) if (!used.has(path)) warnings.push(`${path}: манифест на него не ссылается — лишний вес в архиве`);
  return result;
}

/**
 * Карточка агента: те же правила, что у шлюза (`agent_card` в manifest.rs). Программа — имя, не путь и не оболочка;
 * аргументы — списки до 16 строк; ссылки — https; `resume` — с {session}; `model.via` — agent или duowave.
 */
export function checkAgent(manifest, errors) {
  const args = (value, at) => {
    if (value === undefined) return;
    if (!Array.isArray(value) || value.length > 16 || value.some((item) => typeof item !== 'string' || !item || item.length > 100 || item.includes('\n'))) {
      errors.push(`${at}: список аргументов — до 16 строк по 100 знаков`);
    }
  };
  for (const key of ['site', 'terms']) {
    if (manifest[key] !== undefined && (typeof manifest[key] !== 'string' || !manifest[key].startsWith('https://'))) errors.push(`${key}: ссылка https://`);
  }
  if (typeof manifest.terms !== 'string') errors.push('terms: ссылка на условия агента — каталог показывает её до установки');
  const name = manifest.program?.name;
  if (typeof name !== 'string' || !/^[A-Za-z0-9_-][A-Za-z0-9._-]{0,63}$/.test(name)) errors.push('program.name: имя программы агента — латиница, цифры, «-», «_», «.»');
  else if (NOT_AGENTS.includes(name.toLowerCase())) errors.push(`program.name: «${name}» — не агент: карточка называет только программу агента`);
  if (typeof manifest.program?.install !== 'string' || !manifest.program.install.trim()) errors.push('program.install: команда, которой человек ставит программу сам');
  args(manifest.program?.check, 'program.check');
  if (!Array.isArray(manifest.acp?.command)) errors.push('acp.command: аргументы, с которыми программа говорит по ACP');
  else args(manifest.acp.command, 'acp.command');
  if (manifest.acp?.protocol !== undefined && manifest.acp.protocol !== 1) errors.push('acp.protocol: шлюз знает версию 1');
  args(manifest.signin?.check, 'signin.check');
  if (manifest.model?.via !== undefined && !['agent', 'duowave'].includes(manifest.model.via)) errors.push('model.via: agent или duowave');
  if (manifest.resume !== undefined && (typeof manifest.resume !== 'string' || !manifest.resume.includes('{session}'))) {
    errors.push('resume: команда с {session} на месте номера сессии');
  }
  if (manifest.asks !== undefined && typeof manifest.asks !== 'boolean') errors.push('asks: true или false');
}

// ---- карточка подключения и набор (docs/plans/connections.md шлюза, §1 и §4) ----

/** Поле с полями, которых шлюз не знает: ошибка с их списком. */
function unknownKeys(value, keys, at, errors) {
  const extra = Object.keys(value).filter((key) => !keys.includes(key));
  if (extra.length) errors.push(`${at}: шлюз не знает ${extra.length === 1 ? 'поля' : 'полей'} ${extra.join(', ')}`);
}

/**
 * Языки карточки подключения и набора: `languages` называет языки, первый из них у title и description. У каждого
 * другого языка в `locales.<код>` есть название и описание: каталог отдаёт шлюзу только их (`catalogLocales` в
 * build.mjs). Остальные тексты карточки на других языках лежат в `connection.locales`.
 */
function checkLanguages(manifest, errors, warnings) {
  const codes = manifest.languages;
  if (!Array.isArray(codes) || codes.length === 0 || !codes.every((code) => typeof code === 'string' && /^[a-z]{2,3}$/.test(code))) {
    errors.push('languages: список кодов языков, например ["ru", "en"]. Первый из них у title и description');
    return;
  }
  if (new Set(codes).size !== codes.length) errors.push('languages: повторы');
  if (!codes.includes('en')) warnings.push('languages: нет английского, человек с другим языком увидит тексты на языке манифеста');
  const locales = manifest.locales ?? {};
  if (!isObject(locales)) {
    errors.push('locales: объект, его ключи это коды языков');
    return;
  }
  const elsewhere = manifest.kind === 'connection' ? ', остальные тексты карточки лежат в connection.locales' : '';
  for (const [code, texts] of Object.entries(locales)) {
    const at = `locales.${code}`;
    if (!codes.includes(code)) errors.push(`${at}: такого языка нет в languages`);
    else if (code === codes[0]) errors.push(`${at}: это язык самого манифеста, его тексты в title и description`);
    else if (!isObject(texts)) errors.push(`${at}: объект {title, description}`);
    else if (Object.keys(texts).some((key) => key !== 'title' && key !== 'description')) {
      errors.push(`${at}: здесь только title и description${elsewhere}`);
    }
  }
  for (const code of codes.slice(1)) {
    const texts = isObject(locales[code]) ? locales[code] : {};
    for (const [key, max] of [['title', LIMITS.titleChars], ['description', LIMITS.descriptionChars]]) {
      const at = `locales.${code}.${key}`;
      const value = texts[key];
      if (typeof value !== 'string' || !value.trim()) errors.push(`${at}: нужен текст на этом языке, он назван в languages`);
      else if (chars(value) > max) errors.push(`${at}: длиннее ${max} знаков (${chars(value)})`);
      else foreignIn(value, at, errors);
    }
  }
}

/** Что не так с адресом сервера или страницы, или null. Нужен https, обычный http только на этом же компьютере. */
function addressProblem(text, homeAssistant = false) {
  if (typeof text !== 'string' || !text) return 'нужен адрес';
  if (/\s/.test(text)) return 'в адресе нет пробелов';
  let url;
  try {
    url = new URL(text);
  } catch {
    return `«${text}» не адрес`;
  }
  if (url.username || url.password) return 'в адресе нет имени и пароля, ключ человек вводит сам';
  if (url.protocol === 'https:') return null;
  if (url.protocol !== 'http:') return 'нужен адрес https://';
  if (homeAssistant || ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) return null;
  return 'нужен адрес https://, обычный http бывает только на этом же компьютере';
}

/** Where the person's own address goes in a card's `url` (`ADDRESS` in the gateway's mcp_address.rs). */
const OWN_ADDRESS = '{ADDRESS}';

/**
 * The address a card asks the person for: the rules of `OwnAddress::check` in the gateway's mcp_address.rs. The url begins
 * with `{ADDRESS}`, so what the person types goes nowhere but their own service; a service with hosts of its own names
 * their endings; the example in the field is itself taken.
 */
function checkOwnAddress(address, url, errors) {
  const at = 'connection.address';
  if (!isObject(address)) return errors.push(`${at}: an object {title, placeholder, hint, hosts, path}`);
  unknownKeys(address, ['title', 'placeholder', 'hint', 'hosts', 'path'], at, errors);
  const { addressTitle, addressPlaceholder, addressHint, addressHosts } = CONNECTION_LIMITS;
  const line = (text, max) => typeof text === 'string' && text.trim() && chars(text) <= max && !/\p{Cc}/u.test(text);
  if (!line(address.title, addressTitle)) errors.push(`${at}.title: the field's name, one line up to ${addressTitle} characters`);
  else foreignIn(address.title, `${at}.title`, errors);
  if (!line(address.placeholder, addressPlaceholder)) errors.push(`${at}.placeholder: an example, one line up to ${addressPlaceholder} characters`);
  if (address.hint !== undefined) {
    if (!line(address.hint, addressHint)) errors.push(`${at}.hint: where the person finds it, one line up to ${addressHint} characters`);
    else foreignIn(address.hint, `${at}.hint`, errors);
  }
  const hosts = address.hosts ?? [];
  const ending = (text) =>
    typeof text === 'string' && text.length <= 100 && /^(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?){2,}$/.test(text);
  if (!Array.isArray(hosts) || hosts.length > addressHosts || !hosts.every(ending)) {
    errors.push(`${at}.hosts: up to ${addressHosts} endings of the service's hosts, like .azuredatabricks.net`);
    return;
  }
  const tail = typeof url === 'string' && url.startsWith(OWN_ADDRESS) ? url.slice(OWN_ADDRESS.length) : null;
  if (tail === null || /[{}]/.test(tail) || (tail && !tail.startsWith('/'))) {
    errors.push(`connection.url: with ${at} it begins with ${OWN_ADDRESS}, and a path or nothing follows`);
    return;
  }
  // The whole address from a person, of any host, would be «Свой сервер».
  if (!tail && !hosts.length) errors.push(`${at}.hosts: needed where the person gives the whole address (the url is ${OWN_ADDRESS} alone)`);
  if (address.path !== undefined && !(typeof address.path === 'string' && address.path.startsWith('/') && !tail)) {
    errors.push(`${at}.path: how the path begins, only where the whole address is asked`);
  }
  if (!ownAddressTakes(address, tail)) errors.push(`${at}.placeholder: the hub would not take this example`);
}

/** Whether the hub takes the card's own example (`OwnAddress::read`). */
function ownAddressTakes(address, tail) {
  const given = typeof address.placeholder === 'string' ? address.placeholder.trim() : '';
  const hosts = address.hosts ?? [];
  if (tail && hosts.length === 1 && /^[A-Za-z0-9]([A-Za-z0-9_-]{0,61}[A-Za-z0-9])?$/.test(given)) return true;
  if (!given || /\s/.test(given)) return false;
  let url;
  try {
    url = new URL(given.includes('://') ? given : `https://${given}`);
  } catch {
    return false;
  }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return false;
  if (hosts.length && !hosts.some((host) => url.hostname.length > host.length && url.hostname.endsWith(host))) return false;
  return Boolean(tail) || (url.pathname.replace(/\/+$/, '') !== '' && url.pathname.startsWith(address.path ?? '/'));
}

/** Пакет программы с точной версией: npm `имя@1.2.3` или `@scope/имя@1.2.3`, PyPI `имя==1.2.3`. */
function pinnedPackage(runner, text) {
  if (typeof text !== 'string') return false;
  if (runner === 'npx') return /^(@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*@\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(text);
  if (runner === 'uvx') return /^[A-Za-z0-9][A-Za-z0-9._-]*==\d+(\.\d+)*([A-Za-z0-9.+-]*)$/.test(text);
  return false;
}

/** Число SVG, как его читает шлюз (`f64` и `is_finite`). */
const isSvgNumber = (text) => /^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(text) && Number.isFinite(Number(text));

/**
 * Знак карточки (`check_icon` в mcp_cards.rs): один контур SVG из команд пути, чисел и пробелов, цвета `#rrggbb`,
 * viewBox из четырёх чисел. Пульт рисует его как данные, поэтому ничего другого в нём нет. Пишет его
 * tools/connection-icons.mjs из закреплённых библиотек знаков.
 */
function checkConnectionIcon(icon, errors) {
  if (!isObject(icon)) {
    errors.push('connection.icon: объект {path, viewBox, fillRule, dark, light, source}');
    return;
  }
  unknownKeys(icon, ['path', 'viewBox', 'fillRule', 'dark', 'light', 'source'], 'connection.icon', errors);
  const path = icon.path;
  if (typeof path !== 'string' || !path || Buffer.byteLength(path) > CONNECTION_LIMITS.iconPathBytes || !/^[0-9 ,.+\-eEMmLlHhVvCcSsQqTtAaZz]+$/.test(path)) {
    errors.push(`connection.icon.path: контур SVG до ${CONNECTION_LIMITS.iconPathBytes / 1024} КБ, в нём только команды пути, числа и пробелы`);
  }
  if (icon.viewBox !== undefined) {
    const parts = typeof icon.viewBox === 'string' ? icon.viewBox.split(/[ ,]/).filter(Boolean) : [];
    if (parts.length !== 4 || !parts.every(isSvgNumber)) errors.push('connection.icon.viewBox: четыре числа, например «0 0 24 24»');
  }
  if (icon.fillRule !== undefined && !['evenodd', 'nonzero'].includes(icon.fillRule)) errors.push('connection.icon.fillRule: evenodd или nonzero');
  for (const key of ['dark', 'light']) {
    if (icon[key] !== undefined && !(typeof icon[key] === 'string' && /^#[0-9A-Fa-f]{6}$/.test(icon[key]))) {
      errors.push(`connection.icon.${key}: цвет вида #5E6AD2`);
    }
  }
  // Откуда знак: библиотека и её версия (simple-icons@16.36.0) или пресс-кит сервиса, его кладут руками.
  if (icon.source !== undefined && !(typeof icon.source === 'string' && icon.source.trim() && chars(icon.source) <= 200 && !/\p{Cc}/u.test(icon.source))) {
    errors.push('connection.icon.source: одна строка до 200 знаков, например simple-icons@16.36.0');
  }
}

/**
 * Карточка подключения (docs/plans/connections.md шлюза, §1): готовое подключение к серверу MCP, записанное данными.
 * Те же правила, что у шлюза (`Card::check` в mcp_cards.rs), и строже там, где каталог видит ошибку раньше: полей
 * только те, что шлюз читает, раздел обязателен, программа закреплена по версии, адрес https. Своя лента
 * (feed.config.json own) несёт то, что шлюз примет из чужого источника: без client, replaces, capability, {HA_URL}
 * и программ.
 */
export function checkConnection(manifest, errors, warnings, { own = false } = {}) {
  const c = manifest.connection;
  if (!isObject(c)) {
    errors.push('connection: объект, в нём адрес сервера, вход и что включено сразу');
    return;
  }
  unknownKeys(c, CONNECTION_KEYS, 'connection', errors);
  const onlyOurs = (key, what) => {
    if (own && c[key] !== undefined) errors.push(`connection.${key}: ${what} бывает только в карточках DuoWave, своя лента его не несёт`);
  };
  onlyOurs('client', 'наше приложение у сервиса');
  onlyOurs('replaces', 'имя старой заготовки');
  onlyOurs('capability', 'возможность шлюза');
  onlyOurs('builtIn', 'сервер внутри шлюза');
  const flag = (value, at) => {
    if (value !== undefined && typeof value !== 'boolean') errors.push(`${at}: true или false`);
  };
  const names = (value, at) => {
    if (value === undefined) return;
    const { names: max, nameBytes } = CONNECTION_LIMITS;
    if (!Array.isArray(value) || value.length > max || value.some((name) => typeof name !== 'string' || !name || Buffer.byteLength(name) > nameBytes || /\s/.test(name))) {
      errors.push(`${at}: список до ${max} имён инструментов, каждое до ${nameBytes} байт и без пробелов`);
    }
  };
  /** Шаги «Своего ключа»: до 8 строк по 300 знаков. */
  const steps = (value, at) => {
    const { steps: max, stepChars } = CONNECTION_LIMITS;
    if (!Array.isArray(value) || value.length > max || value.some((step) => typeof step !== 'string' || !step.trim() || chars(step) > stepChars)) {
      errors.push(`${at}: до ${max} шагов, каждый строкой до ${stepChars} знаков`);
      return;
    }
    value.forEach((step, index) => foreignIn(step, `${at}[${index}]`, errors));
  };

  if (c.brand !== undefined && !(typeof c.brand === 'string' && /^[a-z0-9][a-z0-9-]{0,39}$/.test(c.brand))) {
    errors.push('connection.brand: имя знака из строчных латинских букв, цифр и «-», например linear');
  }
  if (!CONNECTION_CATEGORIES.includes(c.category)) errors.push(`connection.category: один из разделов ${CONNECTION_CATEGORIES.join(', ')}`);
  const auth = c.auth ?? 'none';
  if (!['none', 'token', 'oauth'].includes(auth)) errors.push('connection.auth: none, token или oauth');

  // ---- как дойти до сервера: по адресу или программой ----
  if (c.transport === 'http') {
    const url = c.url;
    if (typeof url !== 'string' || !url.trim() || chars(url) > 500) errors.push('connection.url: адрес сервера, до 500 знаков');
    else {
      const homeAssistant = url.includes('{HA_URL}');
      if (homeAssistant && own) errors.push('connection.url: {HA_URL} бывает только в карточках DuoWave');
      else if (homeAssistant && !url.startsWith('{HA_URL}')) errors.push('connection.url: {HA_URL} стоит в начале адреса');
      const problem = addressProblem(
        url.replaceAll('{HA_URL}', 'http://homeassistant.local:8123').replaceAll(OWN_ADDRESS, 'https://service.example'),
        homeAssistant,
      );
      if (problem) errors.push(`connection.url: ${problem}`);
      if (url.includes(OWN_ADDRESS) && c.address === undefined) errors.push(`connection.address: the url has ${OWN_ADDRESS}, so the card asks for it`);
    }
    if (c.address !== undefined) {
      checkOwnAddress(c.address, url, errors);
      if (!isSemver(manifest.minGateway) || compareSemver(manifest.minGateway, ADDRESS_GATEWAY) < 0) {
        errors.push(`minGateway: a card that asks for an address needs ${ADDRESS_GATEWAY}, older hubs refuse a url with ${OWN_ADDRESS}`);
      }
    }
    for (const key of ['command', 'args', 'install']) {
      if (c[key] !== undefined) errors.push(`connection.${key}: сервер по адресу не запускает программу`);
    }
  } else if (c.transport === 'stdio') {
    if (own) errors.push('connection.transport: программу запускают только карточки DuoWave, в своей ленте только серверы по адресу');
    if (!CONNECTION_RUNNERS.includes(c.command)) errors.push(`connection.command: ${CONNECTION_RUNNERS.join(' или ')}`);
    if (c.url !== undefined) errors.push('connection.url: у программы нет адреса');
    if (c.address !== undefined) errors.push('connection.address: у программы нет адреса');
    if (auth !== 'none') errors.push('connection.auth: программа берёт ключи из fields, здесь none');
    const args = c.args ?? [];
    const argsOk = Array.isArray(args) && args.length <= CONNECTION_LIMITS.args && args.every((arg) => typeof arg === 'string' && arg && chars(arg) <= 300 && !/[\r\n]/.test(arg));
    if (!argsOk) errors.push(`connection.args: список до ${CONNECTION_LIMITS.args} строк`);
    const install = c.install;
    if (!isObject(install)) errors.push('connection.install: {runner, package}, это скачает первый запуск. Пульт говорит это до добавления');
    else {
      unknownKeys(install, ['runner', 'package'], 'connection.install', errors);
      if (install.runner !== c.command) errors.push('connection.install.runner: та же программа, что в command');
      else if (!pinnedPackage(install.runner, install.package)) {
        errors.push('connection.install.package: пакет с точной версией (npm: имя@1.2.3, PyPI: имя==1.2.3)');
      } else if (argsOk && !args.includes(install.package)) {
        errors.push('connection.args: в них нет пакета из install.package, запуск взял бы другую версию');
      }
    }
    if (Array.isArray(manifest.runs) && manifest.runs.some((run) => run !== 'pc')) {
      errors.push('runs: программу шлюз запускает только на компьютере, здесь ["pc"]');
    }
  } else {
    errors.push('connection.transport: http (сервер по адресу) или stdio (программа)');
  }

  // ---- что человек заполняет ----
  const fields = c.fields ?? [];
  const fieldNames = new Set();
  if (!Array.isArray(fields) || fields.length > CONNECTION_LIMITS.fields) errors.push(`connection.fields: список до ${CONNECTION_LIMITS.fields} полей`);
  else {
    fields.forEach((field, index) => {
      const at = `connection.fields[${index}]`;
      if (!isObject(field)) return errors.push(`${at}: объект {name, title}`);
      unknownKeys(field, ['name', 'title', 'secret', 'placeholder', 'url'], at, errors);
      if (c.transport === 'stdio' && !(typeof field.name === 'string' && /^[A-Z_][A-Z0-9_]{0,63}$/.test(field.name))) {
        errors.push(`${at}.name: имя переменной программы, например TAVILY_API_KEY`);
      } else if (c.transport === 'http' && !(field.name === 'token' && auth === 'token')) {
        errors.push(`${at}.name: у сервера по адресу одно поле token, и только при auth token`);
      } else if (fieldNames.has(field.name)) errors.push(`${at}.name: «${field.name}» повторяется`);
      else fieldNames.add(field.name);
      if (typeof field.title !== 'string' || !field.title.trim() || chars(field.title) > CONNECTION_LIMITS.fieldTitleChars) {
        errors.push(`${at}.title: название поля до ${CONNECTION_LIMITS.fieldTitleChars} знаков`);
      } else foreignIn(field.title, `${at}.title`, errors);
      flag(field.secret, `${at}.secret`);
      if (field.placeholder !== undefined && (typeof field.placeholder !== 'string' || chars(field.placeholder) > 120 || /[\r\n]/.test(field.placeholder))) {
        errors.push(`${at}.placeholder: одна строка до 120 знаков`);
      }
      if (field.url !== undefined) {
        const homeAssistant = typeof field.url === 'string' && field.url.includes('{HA_URL}');
        if (homeAssistant && own) errors.push(`${at}.url: {HA_URL} бывает только в карточках DuoWave`);
        const problem = addressProblem(typeof field.url === 'string' ? field.url.replaceAll('{HA_URL}', 'http://homeassistant.local:8123') : null, homeAssistant);
        if (problem) errors.push(`${at}.url: ${problem}`);
      }
    });
  }
  if (auth === 'token' && !fieldNames.has('token')) errors.push('connection.fields: при auth token нужно поле token, в него человек вставит ключ');

  // ---- вход по OAuth: наше приложение у сервиса или «Свой ключ» ----
  if (c.scopes !== undefined) {
    const ok = Array.isArray(c.scopes) && c.scopes.length > 0 && c.scopes.length <= 20
      && c.scopes.every((scope) => typeof scope === 'string' && /^[\x21-\x7e]{1,200}$/.test(scope))
      && new Set(c.scopes).size === c.scopes.length;
    if (!ok) errors.push('connection.scopes: от 1 до 20 разных доступов, о которых просит вход, без пробелов, до 200 знаков');
    if (auth !== 'oauth') errors.push('connection.scopes: только при auth oauth');
  }
  if (c.client !== undefined) {
    if (!isObject(c.client)) errors.push('connection.client: объект {id, exchange, provider}');
    else {
      unknownKeys(c.client, ['id', 'exchange', 'provider'], 'connection.client', errors);
      if (auth !== 'oauth') errors.push('connection.client: только при auth oauth');
      if (typeof c.client.id !== 'string' || !c.client.id.trim() || Buffer.byteLength(c.client.id) > CONNECTION_LIMITS.clientIdBytes) {
        errors.push(`connection.client.id: ID нашего приложения у сервиса, до ${CONNECTION_LIMITS.clientIdBytes} байт`);
      }
      flag(c.client.exchange, 'connection.client.exchange');
      const provider = c.client.provider;
      if ((c.client.exchange === true || provider !== undefined) && !(typeof provider === 'string' && /^[a-z0-9-]{1,32}$/.test(provider))) {
        errors.push('connection.client.provider: имя сервиса в адресах обмена, строчные латинские буквы, цифры и «-», до 32 знаков');
      }
    }
  }
  const ownKey = c.ownKey;
  if (ownKey !== undefined) {
    if (!isObject(ownKey)) errors.push('connection.ownKey: объект {url, steps, secret}');
    else {
      unknownKeys(ownKey, ['url', 'steps', 'secret', 'tenant'], 'connection.ownKey', errors);
      if (auth !== 'oauth') errors.push('connection.ownKey: «Свой ключ» бывает только при auth oauth');
      if (typeof ownKey.url !== 'string' || !ownKey.url.startsWith('https://') || addressProblem(ownKey.url)) {
        errors.push('connection.ownKey.url: адрес https, где человек заводит своё приложение у сервиса');
      }
      steps(ownKey.steps ?? [], 'connection.ownKey.steps');
      if (Array.isArray(ownKey.steps) && ownKey.steps.length === 0) warnings.push('connection.ownKey.steps: шагов нет, человек не узнает, что делать у сервиса');
      flag(ownKey.secret, 'connection.ownKey.secret');
      // Ещё и каталог (tenant) приложения: так спрашивает Microsoft. Только у сервера внутри шлюза.
      flag(ownKey.tenant, 'connection.ownKey.tenant');
      if (ownKey.tenant !== undefined && c.builtIn === undefined) errors.push('connection.ownKey.tenant: только у сервера внутри шлюза (builtIn)');
    }
  }
  flag(c.register, 'connection.register');
  if (auth === 'oauth' && c.register === false && c.client === undefined && ownKey === undefined) {
    errors.push('connection: войти нечем. register false, а нет ни client, ни ownKey');
  }

  // ---- что включено сразу, что долгое, что платное ----
  if (c.enable !== undefined) {
    if (!isObject(c.enable)) errors.push('connection.enable: объект {all, readOnly, names}');
    else {
      unknownKeys(c.enable, ['all', 'readOnly', 'names'], 'connection.enable', errors);
      flag(c.enable.all, 'connection.enable.all');
      flag(c.enable.readOnly, 'connection.enable.readOnly');
      names(c.enable.names, 'connection.enable.names');
    }
  }
  names(c.long, 'connection.long');
  names(c.paid, 'connection.paid');
  flag(c.outside, 'connection.outside');
  flag(c.webSearch, 'connection.webSearch');
  if (c.capability !== undefined && !CAPABILITIES.includes(c.capability)) errors.push(`connection.capability: одна из возможностей шлюза (${CAPABILITIES.join(', ')})`);
  if (c.replaces !== undefined && !(typeof c.replaces === 'string' && /^[a-z0-9][a-z0-9_-]{0,63}$/.test(c.replaces))) {
    errors.push('connection.replaces: имя старой заготовки, например notion');
  }
  if (c.note !== undefined) {
    if (typeof c.note !== 'string' || !c.note.trim() || chars(c.note) > CONNECTION_LIMITS.noteChars) errors.push(`connection.note: подсказка модели до ${CONNECTION_LIMITS.noteChars} знаков`);
    else foreignIn(c.note, 'connection.note', errors);
  }
  if (c.builtIn !== undefined && (!CONNECTION_BUILT_IN.includes(c.builtIn) || c.transport !== 'http' || c.auth !== 'oauth')) {
    errors.push(`connection.builtIn: сервер внутри шлюза (${CONNECTION_BUILT_IN.join(', ')}), при transport http и auth oauth`);
  }
  if (c.order !== undefined && !(Number.isInteger(c.order) && c.order >= 0 && c.order <= 0xffffffff)) errors.push('connection.order: целое число от 0');
  if (c.checked !== undefined) {
    const date = c.checked?.date;
    const day = typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T00:00:00Z`) : null;
    const real = day !== null && !Number.isNaN(day.getTime()) && day.toISOString().startsWith(date);
    if (!isObject(c.checked) || !real || !isSemver(c.checked.gateway)) {
      errors.push('connection.checked: {date: "2026-12-16", gateway: "0.35.3"}, день и версия шлюза последней проверки руками');
    } else unknownKeys(c.checked, ['date', 'gateway'], 'connection.checked', errors);
  }
  if (c.icon !== undefined) checkConnectionIcon(c.icon, errors);

  // ---- свои тексты карточки на других языках ----
  const codes = Array.isArray(manifest.languages) ? manifest.languages : [];
  const locales = c.locales ?? {};
  if (!isObject(locales)) errors.push('connection.locales: объект, его ключи это коды языков');
  else {
    for (const [code, texts] of Object.entries(locales)) {
      const at = `connection.locales.${code}`;
      if (!codes.includes(code) || code === codes[0]) {
        errors.push(`${at}: такого языка нет в languages (первый язык манифеста пишет тексты в самой карточке)`);
        continue;
      }
      if (!isObject(texts)) {
        errors.push(`${at}: объект {note, fields, steps, address}`);
        continue;
      }
      unknownKeys(texts, ['note', 'fields', 'steps', 'address'], at, errors);
      if (texts.address !== undefined) {
        if (!isObject(c.address)) errors.push(`${at}.address: у карточки нет address`);
        else if (!isObject(texts.address)) errors.push(`${at}.address: an object {title, hint}`);
        else {
          unknownKeys(texts.address, ['title', 'hint'], `${at}.address`, errors);
          for (const [key, max] of [['title', CONNECTION_LIMITS.addressTitle], ['hint', CONNECTION_LIMITS.addressHint]]) {
            const text = texts.address[key];
            if (text === undefined) continue;
            if (typeof text !== 'string' || !text.trim() || chars(text) > max || /\p{Cc}/u.test(text)) {
              errors.push(`${at}.address.${key}: one line up to ${max} characters`);
            } else foreignIn(text, `${at}.address.${key}`, errors);
          }
        }
      }
      if (texts.note !== undefined) {
        if (c.note === undefined) errors.push(`${at}.note: у карточки нет note`);
        else if (typeof texts.note !== 'string' || !texts.note.trim() || chars(texts.note) > CONNECTION_LIMITS.noteChars) {
          errors.push(`${at}.note: до ${CONNECTION_LIMITS.noteChars} знаков`);
        } else foreignIn(texts.note, `${at}.note`, errors);
      }
      if (texts.fields !== undefined) {
        if (!isObject(texts.fields)) errors.push(`${at}.fields: объект {имя поля: название}`);
        else {
          for (const [name, title] of Object.entries(texts.fields)) {
            if (!fieldNames.has(name)) errors.push(`${at}.fields.${name}: такого поля нет в connection.fields`);
            else if (typeof title !== 'string' || !title.trim() || chars(title) > CONNECTION_LIMITS.fieldTitleChars) {
              errors.push(`${at}.fields.${name}: название до ${CONNECTION_LIMITS.fieldTitleChars} знаков`);
            } else foreignIn(title, `${at}.fields.${name}`, errors);
          }
        }
      }
      if (texts.steps !== undefined) {
        if (!isObject(ownKey)) errors.push(`${at}.steps: у карточки нет ownKey`);
        else {
          steps(texts.steps, `${at}.steps`);
          if (Array.isArray(texts.steps) && Array.isArray(ownKey.steps) && texts.steps.length !== ownKey.steps.length) {
            warnings.push(`${at}.steps: шагов ${texts.steps.length}, а в ownKey.steps ${ownKey.steps.length}`);
          }
        }
      }
    }
    for (const code of codes.slice(1)) {
      const texts = isObject(locales[code]) ? locales[code] : {};
      const missing = [];
      if (c.note !== undefined && texts.note === undefined) missing.push('note');
      if (Array.isArray(fields) && fields.some((field) => isObject(field) && texts.fields?.[field.name] === undefined)) missing.push('fields');
      if (Array.isArray(ownKey?.steps) && ownKey.steps.length && texts.steps === undefined) missing.push('steps');
      if (isObject(c.address) && ['title', 'hint'].some((key) => c.address[key] !== undefined && texts.address?.[key] === undefined)) missing.push('address');
      if (missing.length) {
        warnings.push(`connection.locales.${code}: нет перевода ${missing.join(', ')}. На этом языке человек увидит их по-английски или на языке манифеста`);
      }
    }
  }
}

/** Имя скилла по Agent Skills (`plain_name` в agent_skills.rs): строчные латинские буквы, цифры и «-», до 64 знаков. */
const isSkillName = (name) =>
  typeof name === 'string' && name.length <= SKILL_LIMITS.nameChars && /^[a-z0-9-]+$/.test(name) && !name.startsWith('-') && !name.endsWith('-');

/** Путь файла в скилле (`plain_path`): простые части без выхода наружу, без скрытых. */
const isSkillPath = (path) =>
  path.length <= SKILL_LIMITS.pathChars &&
  path.split('/').every((part) => part && part !== '.' && part !== '..' && !part.startsWith('.') && /^[A-Za-z0-9._-]+$/.test(part));

/** Текст файла в UTF-8 или null. BOM остаётся в тексте, как у шлюза: с ним front matter не прочтётся и там. */
function utf8(buf) {
  try {
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(buf);
  } catch {
    return null;
  }
}

/**
 * Поля front matter у SKILL.md, как их читает шлюз (`front_matter` в agent_skills.rs): `ключ: значение` до второй
 * строки «---», вложенные под ключом без значения идут как `ключ.вложенный`. Пустой Map, если front matter нет.
 */
export function frontMatter(text) {
  const fields = new Map();
  const rest = text.startsWith('---\n') ? text.slice(4) : text.startsWith('---\r\n') ? text.slice(5) : null;
  if (rest === null) return fields;
  let block = null;
  for (const line of rest.split('\n').map((part) => part.replace(/\r$/, ''))) {
    if (line.trimEnd() === '---') break;
    const nested = line.startsWith(' ') || line.startsWith('\t');
    const plain = line.trim();
    const colon = plain.indexOf(':');
    if (colon === -1) continue;
    const key = plain.slice(0, colon).trim();
    const value = plain.slice(colon + 1).trim().replace(/^"+|"+$/g, '');
    if (nested) {
      if (block !== null) fields.set(`${block}.${key}`, value);
    } else if (!value) block = key;
    else {
      block = null;
      fields.set(key, value);
    }
  }
  return fields;
}

/** Текст SKILL.md после front matter (`body_of` в agent_skills.rs). */
function skillBody(text) {
  if (!text.startsWith('---\n')) return text;
  const rest = text.slice(4);
  const end = rest.indexOf('\n---');
  return end === -1 ? text : rest.slice(end + 4).replace(/^[\r\n]+/, '');
}

/** Что не так с файлом набора (путь в пакете), или null. В наборе только текст: скиллы и файлы SET_FILES рядом. */
function setFileProblem(path) {
  const parts = path.split('/');
  if (parts.length === 1) return SET_FILES.includes(path) ? null : `рядом с папкой skills/ в наборе только ${SET_FILES.join(', ')}`;
  if (parts[0] === 'commands') return 'команды кладут скиллами в skills/<имя>/SKILL.md';
  if (SET_REFUSED_FOLDERS.includes(parts[0])) return `${parts[0]}/ в набор не идёт, в наборе только скиллы, и они только текст`;
  // Its icon (`icon`, WebP or PNG, checked as any icon) beside the skills, as the hub allows (sets/mod.rs).
  if (parts[0] === 'assets') return parts.length === 2 && /\.(webp|png)$/.test(parts[1]) ? null : 'в assets/ набора только его значок, WebP или PNG';
  if (parts[0] !== 'skills') return `в наборе только папки skills/ и assets/ и файлы ${SET_FILES.join(', ')}`;
  if (parts.length === 2) return 'у скилла своя папка skills/<имя>/';
  if (!SET_TEXT_EXTENSIONS.includes(extname(path).toLowerCase())) return `в скилле только текст (${SET_TEXT_EXTENSIONS.join(' ')})`;
  return null;
}

/**
 * Набор (docs/plans/connections.md шлюза, §4): скиллы для агентов дома, приложения, которые он поставит, и разделы
 * «Работает с» с карточками, которые к ним подходят. Те же правила, что у шлюза (`SetList::check` и `check` в
 * sets/mod.rs, `check_package` в agent_skills.rs): каждый скилл в своей папке skills/<имя>/, в его SKILL.md то же
 * имя, что у папки, и короткое описание. Вернёт имена и описания скиллов, сборка кладёт их в ленту (`set.skillTexts`).
 */
export function checkSet(manifest, files, errors) {
  const folders = new Map();
  for (const file of files) {
    const parts = file.path.split('/');
    if (parts[0] !== 'skills' || parts.length < 3) continue;
    if (!folders.has(parts[1])) folders.set(parts[1], []);
    folders.get(parts[1]).push({ ...file, inside: parts.slice(2).join('/') });
  }
  const texts = new Map();
  for (const [name, inside] of folders) {
    const at = `skills/${name}`;
    if (!isSkillName(name)) {
      errors.push(`${at}: имя папки скилла из строчных латинских букв, цифр и «-», до ${SKILL_LIMITS.nameChars} знаков`);
      continue;
    }
    if (inside.length > SKILL_LIMITS.files) errors.push(`${at}: файлов ${inside.length}, в скилле не больше ${SKILL_LIMITS.files}`);
    const bytes = inside.reduce((sum, file) => sum + file.size, 0);
    if (bytes > SKILL_LIMITS.bytes) errors.push(`${at}: ${(bytes / 1024).toFixed(0)} КБ, в скилле не больше ${SKILL_LIMITS.bytes / 1024} КБ`);
    for (const file of inside) {
      if (!isSkillPath(file.inside)) errors.push(`${at}/${file.inside}: в пути скилла только латинские буквы, цифры, «.», «_» и «-», до ${SKILL_LIMITS.pathChars} знаков`);
      else if (utf8(readFileSync(file.abs)) === null) errors.push(`${at}/${file.inside}: не текст в UTF-8`);
    }
    const skill = inside.find((file) => file.inside === 'SKILL.md');
    if (!skill) {
      errors.push(`${at}: нет SKILL.md`);
      continue;
    }
    const text = utf8(readFileSync(skill.abs));
    if (text === null) continue;
    if (!text.startsWith('---\n') && !text.startsWith('---\r\n')) {
      errors.push(`${at}/SKILL.md: в начале front matter: строка «---», name, description и снова «---»`);
      continue;
    }
    const fields = frontMatter(text);
    const named = fields.get('name') ?? '';
    const description = (fields.get('description') ?? '').trim();
    if (named !== name) errors.push(`${at}/SKILL.md: name «${named}», а папка называется ${name}. У скилла и папки одно имя`);
    if (!description || chars(description) > SKILL_LIMITS.descriptionChars) {
      errors.push(`${at}/SKILL.md: description от 1 до ${SKILL_LIMITS.descriptionChars} знаков (сейчас ${chars(description)})`);
    }
    if (!skillBody(text).trim()) errors.push(`${at}/SKILL.md: после front matter нет текста`);
    // The whole of what the skill is for, when its SKILL.md opens with «**When to use:**» (the 60 signs of description
    // cut it): MagicPlace shows it when a person opens the skill's row.
    const about = skillBody(text).match(/^\*\*When to use:\*\*\s*(.+)$/m)?.[1]?.trim();
    texts.set(name, about && chars(about) <= SKILL_LIMITS.aboutChars ? { name, description, about } : { name, description });
  }

  const s = manifest.set;
  if (!isObject(s)) {
    errors.push('set: объект {skills, apps, worksWith}');
    return [...texts.values()];
  }
  const extra = Object.keys(s).filter((key) => !SET_KEYS.includes(key));
  if (extra.length) {
    const why = extra.includes('skillTexts') ? '. skillTexts сборка пишет сама из SKILL.md' : '';
    errors.push(`set: шлюз не знает ${extra.length === 1 ? 'поля' : 'полей'} ${extra.join(', ')}${why}`);
  }
  const listed = s.skills;
  if (!Array.isArray(listed) || listed.length === 0 || listed.length > SET_LIMITS.skills || !listed.every(isSkillName)) {
    errors.push(`set.skills: имена скиллов набора, от 1 до ${SET_LIMITS.skills}, они же имена папок в skills/`);
  } else {
    if (new Set(listed).size !== listed.length) errors.push('set.skills: повторы');
    const missing = listed.filter((name) => !folders.has(name));
    const unnamed = [...folders.keys()].filter((name) => !listed.includes(name));
    if (missing.length) errors.push(`set.skills: нет ${missing.length === 1 ? 'папки' : 'папок'} ${missing.map((name) => `skills/${name}`).join(', ')}`);
    if (unnamed.length) errors.push(`set.skills: не ${unnamed.length === 1 ? 'названа папка' : 'названы папки'} ${unnamed.map((name) => `skills/${name}`).join(', ')}`);
  }
  const ids = (value, max, at, what) => {
    if (value === undefined) return;
    if (!Array.isArray(value) || value.length > max || !value.every(isRandomPackageId)) errors.push(`${at}: до ${max} id ${what} вида p-1a2b3c4d5e6f`);
    else if (new Set(value).size !== value.length) errors.push(`${at}: повторы`);
  };
  ids(s.apps, SET_LIMITS.apps, 'set.apps', 'приложений из каталога');
  if (s.worksWith !== undefined) {
    if (!Array.isArray(s.worksWith) || s.worksWith.length > SET_LIMITS.worksWith) errors.push(`set.worksWith: до ${SET_LIMITS.worksWith} разделов`);
    else {
      const seen = new Set();
      s.worksWith.forEach((works, index) => {
        const at = `set.worksWith[${index}]`;
        if (!isObject(works)) return errors.push(`${at}: объект {category, cards}`);
        unknownKeys(works, ['category', 'cards'], at, errors);
        if (!CONNECTION_CATEGORIES.includes(works.category)) errors.push(`${at}.category: один из разделов ${CONNECTION_CATEGORIES.join(', ')}`);
        else if (seen.has(works.category)) errors.push(`${at}.category: раздел ${works.category} уже есть выше`);
        else seen.add(works.category);
        ids(works.cards, SET_LIMITS.cards, `${at}.cards`, 'карточек подключений');
      });
    }
  }
  // Слова вроде «~~project tracker» в тексте скиллов и раздел, который они значат (`connectors` в sets/mod.rs).
  if (s.connectors !== undefined) {
    if (!Array.isArray(s.connectors) || s.connectors.length > SET_LIMITS.connectors) errors.push(`set.connectors: до ${SET_LIMITS.connectors} слов`);
    else {
      s.connectors.forEach((connector, index) => {
        const at = `set.connectors[${index}]`;
        if (!isObject(connector)) return errors.push(`${at}: объект {placeholder, category}`);
        unknownKeys(connector, ['placeholder', 'category'], at, errors);
        const words = typeof connector.placeholder === 'string' && connector.placeholder.startsWith('~~') ? connector.placeholder.slice(2) : '';
        if (!words.trim() || Buffer.byteLength(words) > 40 || !/^[\p{L}\p{N} &/-]+$/u.test(words)) {
          errors.push(`${at}.placeholder: «~~» и слова до 40 байт, например «~~project tracker»`);
        }
        if (!CONNECTION_CATEGORIES.includes(connector.category)) errors.push(`${at}.category: один из разделов ${CONNECTION_CATEGORIES.join(', ')}`);
      });
    }
  }
  // Свои серверы плагина: в каталоге только адрес https. Программу (`command`) ставят лишь карточки DuoWave.
  if (s.servers !== undefined) {
    if (!Array.isArray(s.servers) || s.servers.length > SET_LIMITS.servers) errors.push(`set.servers: до ${SET_LIMITS.servers} серверов`);
    else {
      const names = new Set();
      s.servers.forEach((server, index) => {
        const at = `set.servers[${index}]`;
        if (!isObject(server)) return errors.push(`${at}: объект {name, url}`);
        unknownKeys(server, ['name', 'url'], at, errors);
        const name = typeof server.name === 'string' ? server.name.trim() : '';
        if (!name || chars(name) > 64 || /\p{Cc}/u.test(name)) errors.push(`${at}.name: имя сервера, одна строка до 64 знаков`);
        else if (names.has(name)) errors.push(`${at}.name: «${name}» уже есть выше`);
        else names.add(name);
        let url = null;
        try {
          url = typeof server.url === 'string' && server.url.length <= 500 ? new URL(server.url) : null;
        } catch {
          url = null;
        }
        if (!url || url.protocol !== 'https:' || url.username || url.password) errors.push(`${at}.url: адрес https до 500 знаков, без логина и пароля`);
      });
    }
  }
  return Array.isArray(listed) ? listed.filter((name) => texts.has(name)).map((name) => texts.get(name)) : [...texts.values()];
}

/**
 * Связи наборов внутри ленты: приложение набора из этой ленты должно быть приложением или плагином, карточка из
 * «Работает с» карточкой подключения. Id других лент и встроенных карточек шлюза каталог не видит и не судит. Тексты
 * приложения лежат в той же ленте, что и оно, в версии, которую оно читает, а тексты без приложения никто не принесёт.
 */
export function checkLinks(results) {
  const kinds = new Map(results.filter((r) => r.manifest).map((r) => [r.manifest.id, r.kind]));
  const read = new Set();
  for (const r of results) {
    const need = r.kind === 'app' && isObject(r.manifest?.content) ? r.manifest.content : null;
    if (need) {
      const texts = results.find((one) => one.manifest?.id === need.id);
      const version = texts?.manifest.version;
      if (!texts || texts.kind !== 'content') r.errors.push(`content: ${need.id} в этой ленте нет или это не тексты (вид content)`);
      else if (isSemver(version) && requirementMatches(need.version, version.split(/[-+]/)[0].split('.').map(Number)) === false) {
        r.errors.push(`content: приложение читает тексты ${need.version}, а в ленте лежат ${version}`);
      }
      read.add(need.id);
    }
  }
  for (const r of results) {
    if (r.kind === 'content' && !read.has(r.manifest?.id)) r.warnings.push('эти тексты не называет ни одно приложение ленты: шлюз их не принесёт');
  }
  for (const r of results) {
    const s = r.kind === 'set' && isObject(r.manifest?.set) ? r.manifest.set : null;
    if (!s) continue;
    for (const id of Array.isArray(s.apps) ? s.apps : []) {
      const kind = kinds.get(id);
      if (kind !== undefined && kind !== 'app' && kind !== 'plugin') r.errors.push(`set.apps: ${id} в этой ленте не приложение, его вид ${kind}`);
    }
    for (const works of Array.isArray(s.worksWith) ? s.worksWith : []) {
      for (const id of Array.isArray(works?.cards) ? works.cards : []) {
        const kind = kinds.get(id);
        if (kind !== undefined && kind !== 'connection') r.errors.push(`set.worksWith: ${id} в этой ленте не карточка подключения, его вид ${kind}`);
      }
    }
  }
  return results;
}

// ---- код: правила манифеста шлюза (gateway/src/plugins/manifest.rs) ----

/** События, которые шлюз отдаёт плагинам (`PLUGIN_EVENTS`). */
const PLUGIN_EVENTS = [
  'station.connected',
  'station.disconnected',
  'mode.changed',
  'homeServer.up',
  'homeServer.down',
  'player.started',
  'player.stopped',
  'player.failed',
  'player.silent',
];
/** Возможности шлюза (`skills/capabilities.rs`); управление колонкой (`STATION_CONTROLS`) — только встроенным навыкам. */
const CAPABILITIES = [
  'chat', 'volume', 'playback', 'radio', 'music', 'tales', 'games', 'skills', 'timers', 'alarms', 'reminders', 'later',
  'weather', 'news', 'morning_show', 'smart_home', 'bluetooth', 'led', 'do_not_disturb', 'calls', 'music_recognition',
  'account', 'plugins', 'memory',
];
const STATION_CONTROLS = ['volume', 'playback', 'bluetooth', 'timers', 'alarms', 'do_not_disturb', 'calls'];
/** Имена встроенных инструментов «Мозга» (`skills/tools.rs`): плагину их не взять, как и `mcp_…`. */
const BUILT_IN_TOOLS = [
  'set_volume', 'control_playback', 'bluetooth', 'set_timer', 'manage_timer', 'set_alarm', 'manage_alarm',
  'do_not_disturb', 'play_music', 'start_game', 'set_reminder', 'get_weather', 'get_news', 'smart_home', 'phone_call',
  'send_voice_message', 'yandex_skill', 'yandex_account', 'play_radio', 'tell_tale', 'recognize_music', 'morning_show',
];
const MEDIA_KINDS = ['radio', 'music', 'tales'];
/** Опасности умений (`bus/danger.rs`). */
const DANGERS = ['money', 'delete', 'outside', 'locks', 'camera', 'access'];
/** Ступени связи на шине (`bus/level.rs`): каждая держит те, что ниже. */
const LEVELS = ['see', 'listen', 'call', 'edit'];
/** Чем стало право Host API 1 (`right_now`). */
const RIGHT_NOW = {
  'voice.intents': 'не нужно — хватает contributes',
  'llm.tools': 'не нужно — хватает contributes',
  'media.source': 'не нужно — хватает contributes',
  events: 'не нужно — хватает contributes',
  kv: 'не нужно — своё хранилище и своя папка без права',
  files: 'не нужно — своё хранилище и своя папка без права',
  'voice.say': 'call:system/voice',
  'llm.chat': 'call:system/brain',
  'tools.call': 'call:app/<id> или call:app/*',
  smart_home: 'call:system/smart-home',
  'content:music': 'call:system/content',
  'content:tales': 'call:system/content',
  notify: 'call:system/notify',
  schedule: 'call:system/schedule',
  midi: 'listen:device/midi',
  'lan.mdns': 'не нужно — своя программа',
};
const WEEK = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
/** Значение в сообщении: строка — как есть, остальное — JSON (как `string_of` шлюза). */
const shown = (value) => (typeof value === 'string' ? value : JSON.stringify(value));
/** Строка без пробелов по краям или null — как `text()` манифеста шлюза. */
const trimmed = (value) => (typeof value === 'string' && value.trim() ? value.trim() : null);

/** Движок пакета, как его понимает шлюз: нет или пустой — `js`. */
export function runtimeOf(manifest) {
  return trimmed(manifest?.runtime) ?? 'js';
}

/** Сравнение версий semver без пререлизов: -1, 0, 1. */
export function compareSemver(a, b) {
  const parts = (text) => text.split(/[-+]/)[0].split('.').map(Number);
  return compare(parts(a), parts(b));
}

/** Имя функции: латинские буквы, цифры, `_` и `$`, не с цифры, до 64 знаков (`identifier`). */
const isIdentifier = (name) => typeof name === 'string' && name.length <= 64 && /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(name);
/** Имя новости: строчные латинские, цифры, `.`, `-`, `_`, с буквы, до 64 знаков (`news_name`). */
const isNewsName = (name) => typeof name === 'string' && name.length <= 64 && /^[a-z][a-z0-9._-]*$/.test(name);
/** Имя инструмента для модели: строчные латинские, цифры и `_`, с буквы, до 48 знаков (`tool_name`). */
const isToolName = (name) => typeof name === 'string' && name.length <= 48 && /^[a-z][a-z0-9_]*$/.test(name);

/** Путь в пакете (`package_path`): части непустые, не с точки, каждая до 80 байт. */
const isPackagePath = (path) =>
  typeof path === 'string' && path !== '' && path.split('/').every((part) => part !== '' && !part.startsWith('.') && Buffer.byteLength(part) <= 80);

/** Хост в правах `net:` (`host_pattern`): строчные латинские, цифры и «-», хотя бы две части; можно `*.` спереди. */
function isHostPattern(host) {
  const name = host.startsWith('*.') ? host.slice(2) : host;
  const labels = name.split('.');
  return (
    name !== '' &&
    name.length <= 253 &&
    labels.length >= 2 &&
    labels.every((label) => label !== '' && label.length <= 63 && !label.startsWith('-') && !label.endsWith('-') && /^[a-z0-9-]+$/.test(label))
  );
}

/** Адрес на шине (`bus/address.rs`): вид — строчные латинские, цифры и «-», с буквы; дальше части пути. */
function isBusAddress(text) {
  text = text.trim();
  if (!text || Buffer.byteLength(text) > 512) return false;
  const [kind, ...segments] = text.split('/');
  if (!/^[a-z][a-z0-9-]{0,31}$/.test(kind)) return false;
  return segments.every(
    (segment) =>
      segment !== '' &&
      segment !== '.' &&
      segment !== '..' &&
      segment.trim() === segment &&
      [...segment].length <= 128 &&
      ![...segment].some((c) => /\p{Cc}/u.test(c) || c === '/' || c === '*' || c === '\\'),
  );
}

/** Узор адресов: `*`, адрес или адрес с `/*` (он и всё под ним); null — не узор. */
function busPattern(text) {
  text = text.trim();
  if (text === '*') return text;
  const base = text.endsWith('/*') ? text.slice(0, -2) : text;
  return isBusAddress(base) ? text : null;
}

/** Подходит ли адрес под узор (`Pattern::matches`). */
function patternMatches(pattern, address) {
  if (pattern === '*') return true;
  if (pattern.endsWith('/*')) {
    const base = pattern.slice(0, -2);
    return address === base || address.startsWith(`${base}/`);
  }
  return pattern === address;
}

/** Покрывает ли узор весь другой узор (`Pattern::covers`). */
function patternCovers(pattern, other) {
  if (pattern === '*' || pattern === other) return true;
  if (!pattern.endsWith('/*') || other === '*') return false;
  const base = pattern.slice(0, -2);
  const theirs = other.endsWith('/*') ? other.slice(0, -2) : other;
  return theirs === base || theirs.startsWith(`${base}/`);
}

/** Право манифеста (`Permission::parse`): `{net}` или `{level, pattern}`; null — такого права нет. */
function parsePermission(text) {
  for (const level of LEVELS) {
    if (text.startsWith(`${level}:`)) {
      const pattern = busPattern(text.slice(level.length + 1));
      return pattern ? { level, pattern } : null;
    }
  }
  if (!text.startsWith('net:')) return null;
  const host = text.slice(4);
  return isHostPattern(host) ? { net: host } : null;
}

/** Достают ли права до адреса хотя бы на этой ступени (`asks`). */
const asks = (permissions, address, level) =>
  permissions.some((p) => p.level && LEVELS.indexOf(p.level) >= LEVELS.indexOf(level) && patternMatches(p.pattern, address));

/** Фраза намерения, нормализованная, как у шлюза: строчные, ё → е, без знаков. */
const normalizeWords = (text) => text.toLowerCase().replace(/ё/g, 'е').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** Что не так с фразой (`Phrase::parse`), или null. */
function phraseProblem(template) {
  if (chars(template) > CODE_LIMITS.phraseChars) return `фраза «${template}» длиннее ${CODE_LIMITS.phraseChars} знаков`;
  const parts = [];
  let rest = template;
  for (let open = rest.indexOf('{'); open !== -1; open = rest.indexOf('{')) {
    const words = normalizeWords(rest.slice(0, open));
    if (words) parts.push({ words });
    const after = rest.slice(open + 1);
    const close = after.indexOf('}');
    if (close === -1) return `фраза «${template}»: нет закрывающей «}»`;
    const name = after.slice(0, close).trim();
    if (!/^[A-Za-z][A-Za-z0-9_]{0,31}$/.test(name)) return `фраза «${template}»: «{${name}}» — имя из латинских букв, цифр и _`;
    if (name === 'request') return `фраза «${template}»: имя «request» занято: под ним функция получает сам запрос`;
    if (parts.at(-1)?.slot) return `фраза «${template}»: два места подряд, между ними нужно слово`;
    parts.push({ slot: name });
    rest = after.slice(close + 1);
  }
  if (rest.includes('}')) return `фраза «${template}»: лишняя «}»`;
  const words = normalizeWords(rest);
  if (words) parts.push({ words });
  if (!parts[0]?.words) return `фраза «${template}» должна начинаться со слова`;
  const slots = parts.filter((part) => part.slot).map((part) => part.slot);
  if (slots.length > CODE_LIMITS.slots) return `фраза «${template}»: больше ${CODE_LIMITS.slots} мест`;
  if (new Set(slots).size !== slots.length) return `фраза «${template}»: одно имя места дважды`;
  return null;
}

/** «ЧЧ:ММ» → [часы, минуты] или null (`clock` расписаний). */
function clock(text) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(text.trim());
  if (!m) return null;
  const [hours, minutes] = [Number(m[1]), Number(m[2])];
  return hours < 24 && minutes < 60 ? [hours, minutes] : null;
}

/** `5m`, `2h`, `1d` → минуты или null. */
function minutesOf(text) {
  const m = /^(\d+)([mhd])$/.exec(text.trim());
  if (!m) return null;
  return Number(m[1]) * { m: 1, h: 60, d: 1440 }[m[2]];
}

/** Подходит ли значение настройке (`SettingSpec::accepts`). */
function settingAccepts(type, options, value) {
  if (type === 'string') return typeof value === 'string' && chars(value) <= 1000 && (!options || options.includes(value));
  if (type === 'number') return typeof value === 'number';
  return typeof value === 'boolean';
}

/** `settings` манифеста (`settings()`): вернёт список `{key, type}` годных настроек. */
function checkSettings(value, errors) {
  if (value === undefined) return [];
  if (!Array.isArray(value)) {
    errors.push('settings: список настроек');
    return [];
  }
  if (value.length > CODE_LIMITS.settings) errors.push(`settings: не больше ${CODE_LIMITS.settings}`);
  const specs = [];
  for (const item of value.slice(0, CODE_LIMITS.settings)) {
    const field = (key) => (isObject(item) ? trimmed(item[key]) : null);
    const key = field('key') ?? '';
    if (!isIdentifier(key) || key.includes('$')) {
      errors.push(`settings: ключ «${key}» — латинские буквы, цифры и _`);
      continue;
    }
    if (specs.some((spec) => spec.key === key)) {
      errors.push(`settings: ключ «${key}» дважды`);
      continue;
    }
    const type = field('type');
    if (!['string', 'number', 'boolean'].includes(type)) {
      errors.push(`settings.${key}: type — string, number или boolean`);
      continue;
    }
    let options = null;
    if (item.options !== undefined) {
      if (Array.isArray(item.options) && type === 'string' && item.options.length > 0) {
        options = item.options.filter((option) => typeof option === 'string');
      } else errors.push(`settings.${key}: options — список строк, только у type string`);
    }
    if (item.secret !== undefined && item.secret !== false) {
      if (item.secret !== true) {
        errors.push(`settings.${key}: secret — true или false`);
        continue;
      }
      if (type !== 'string') {
        errors.push(`settings.${key}: secret — только у type string`);
        continue;
      }
    }
    // Приложение работает и без неё (ключ для добавочного, канал публикации): пульт пишет «можно не заполнять», и
    // такой ключ шлюз не ждёт. Шлюзы постарше поле пропускают.
    if (item.optional !== undefined && typeof item.optional !== 'boolean') {
      errors.push(`settings.${key}: optional — true или false`);
      continue;
    }
    if (item.default !== undefined && !settingAccepts(type, options, item.default)) {
      errors.push(`settings.${key}: default не подходит к type`);
      continue;
    }
    specs.push({ key, type });
  }
  return specs;
}

/**
 * Пакет с кодом: манифест — по правилам шлюза, файлы кода — на месте, у приложения на Node — зависимости. Ошибки и
 * предупреждения — в `result`; там же — `runtime` и `targets` для сборки.
 */
function checkCode(m, kind, files, result, foreign) {
  const { errors, warnings } = result;
  const fileOf = (path) => files.find((file) => file.path === path);
  const sha256Of = (file) => createHash('sha256').update(readFileSync(file.abs)).digest('hex');

  // ---- движок ----
  const given = trimmed(m.runtime);
  let runtime = 'js';
  if (given !== null && given !== 'js') {
    if ((given === 'wasm' || given === 'mcp') && kind === 'plugin') runtime = given;
    else if ((given === 'process' || given === 'node') && kind === 'app') runtime = given;
    else errors.push(`runtime «${given}» не подходит: у плагина js, wasm или mcp, у приложения — process или node`);
  }
  if (kind === 'app' && runtime !== 'process' && runtime !== 'node') {
    errors.push('приложение — это runtime «process» (своя сборка под каждую систему) или «node» (скрипт на Node шлюза)');
  }
  result.runtime = runtime;

  // ---- сборки приложения: targets ----
  const targets = {};
  if (m.targets !== undefined && !isObject(m.targets)) errors.push('targets: объект «платформа → { file, sha256 }»');
  for (const [platform, target] of Object.entries(isObject(m.targets) ? m.targets : {})) {
    const file = trimmed(target?.file) ?? '';
    const sha256 = (trimmed(target?.sha256) ?? '').toLowerCase();
    if (!isPackagePath(file)) errors.push(`targets.${platform}.file: путь внутри пакета, например bin/app-${platform}`);
    else if (!/^[0-9a-f]{64}$/.test(sha256)) errors.push(`targets.${platform}.sha256: 64 шестнадцатеричных знака`);
    else targets[platform] = { file, sha256 };
  }
  if (kind === 'app' && runtime === 'process' && Object.keys(targets).length === 0) {
    errors.push('targets: сборки приложения под платформы (linux-aarch64, darwin-arm64, linux-x86_64)');
  }
  if (runtime === 'process') {
    for (const [platform, target] of Object.entries(targets)) {
      // Имя платформы — часть имени архива в ленте: <id>-<версия>-<платформа>.vgp.
      if (!/^[a-z0-9]+-[a-z0-9_]+$/.test(platform)) errors.push(`targets.${platform}: платформа вида linux-aarch64 (строчные латинские, цифры, «-», «_»)`);
      else if (!PLATFORMS.includes(platform)) warnings.push(`targets.${platform}: такой платформы шлюз не называет (есть ${PLATFORMS.join(', ')}) — эту сборку никто не возьмёт`);
      const file = fileOf(target.file);
      if (!file) errors.push(`targets.${platform}.file: нет файла ${target.file} в пакете`);
      else if (sha256Of(file) !== target.sha256) {
        errors.push(`targets.${platform}.sha256 не сходится с ${target.file} — шлюз сверяет хеш перед каждым запуском и такую сборку не запустит`);
      }
    }
    result.targets = targets;
  } else if (Object.keys(targets).length) {
    warnings.push(`targets: шлюз читает их только у runtime process, а здесь ${runtime}`);
  }

  // ---- скрипт приложения на Node ----
  if (runtime === 'node') {
    const entry = trimmed(m.node?.entry) ?? 'index.js';
    if (!isPackagePath(entry) || !/\.(js|mjs|cjs)$/.test(entry)) errors.push('node.entry: скрипт в пакете, например server.mjs');
    else if (!fileOf(entry)) {
      errors.push(m.node?.entry === undefined ? 'node.entry не задан, а index.js в пакете нет — назовите скрипт, например server.mjs' : `node.entry: нет файла ${entry} в пакете`);
    }
    result.entry = entry;
  } else if (m.node !== undefined) {
    warnings.push(`node: шлюз читает его только у runtime node, а здесь ${runtime}`);
  }

  // ---- плагин: код в шлюзе ----
  if (runtime === 'mcp') {
    let ok = false;
    try {
      const url = new URL(trimmed(m.mcp?.url) ?? '');
      ok = url.protocol === 'https:' || url.protocol === 'http:';
    } catch {
      ok = false;
    }
    if (!ok) errors.push('mcp.url: адрес MCP-сервера (https://…)');
  }
  for (const [file, max] of [['backend.js', CODE_LIMITS.backendJsBytes], ['backend.wasm', CODE_LIMITS.backendWasmBytes]]) {
    const found = fileOf(file);
    if (found && found.size > max) errors.push(`${file}: ${(found.size / 1024 / 1024).toFixed(1)} МБ — не больше ${max / 1024 / 1024} МБ`);
  }

  // ---- здоровье ----
  if (m.health !== undefined) {
    if (!isObject(m.health)) errors.push('health: объект { path, intervalS }');
    else {
      if (m.health.path !== undefined && !(typeof m.health.path === 'string' && m.health.path.startsWith('/'))) {
        warnings.push('health.path: путь с «/» в начале — иначе шлюз спросит /health');
      }
      const interval = m.health.intervalS;
      if (interval !== undefined && !(Number.isInteger(interval) && interval >= 5 && interval <= 300)) {
        warnings.push('health.intervalS: целое от 5 до 300 — иначе шлюз возьмёт ближайшее (или 15)');
      }
    }
  }

  // ---- где работает ----
  const runs = Array.isArray(m.runs) ? m.runs : [];
  if (runtime === 'node' && runs.some((run) => PLACEMENTS.includes(run) && run !== 'pc')) {
    errors.push('runs: Node есть только у шлюза на компьютере — у приложения на Node только pc');
  }
  if (m.covers !== undefined) {
    const kinds = CONNECTION_CATEGORIES.filter((kind) => kind !== 'other');
    if (!Array.isArray(m.covers) || m.covers.length > 4 || !m.covers.every((kind) => kinds.includes(kind))) {
      errors.push(`covers: до 4 разделов подключений (${kinds.join(', ')}): что делает приложение`);
    }
  }
  if (m.dataVersion !== undefined && m.dataVersion !== null && !(Number.isInteger(m.dataVersion) && m.dataVersion >= 0 && m.dataVersion <= 0xffffffff)) {
    errors.push('dataVersion: целое число — вид данных, который хранит плагин');
  }
  // ---- держать запущенным: только приложение (manifest.rs, `resident`) ----
  if (m.resident !== undefined && m.resident !== null && typeof m.resident !== 'boolean') {
    errors.push('resident: true или false — держать ли программу запущенной всё время');
  } else if (m.resident === true && kind !== 'app') {
    errors.push('resident: держать запущенным можно только приложение (kind: app)');
  } else if (m.resident === true && !(isSemver(m.minGateway) && compareSemver(m.minGateway, RESIDENT_MIN_GATEWAY) >= 0)) {
    warnings.push(`resident: шлюзы до ${RESIDENT_MIN_GATEWAY} его не знают и выгрузят программу за простой — поставьте minGateway ${RESIDENT_MIN_GATEWAY}`);
  }
  const prefer = trimmed(m.prefer);
  if (prefer !== null && prefer !== 'home' && prefer !== 'here') errors.push(`prefer «${prefer}»: home (тяжёлое — на компьютере) или here`);

  // ---- бюджет ----
  const budget = { ...BUDGET_DEFAULTS };
  if (m.budget !== undefined && !isObject(m.budget)) errors.push('budget: объект { memoryMb, storageMb, filesMb, tasks }');
  const maxima = {
    memoryMb: runtime === 'node' ? CODE_LIMITS.nodeMemoryMb : CODE_LIMITS.memoryMb,
    storageMb: CODE_LIMITS.storageMb,
    filesMb: CODE_LIMITS.filesMb,
    tasks: CODE_LIMITS.tasks,
  };
  for (const [key, max] of Object.entries(maxima)) {
    const value = isObject(m.budget) ? m.budget[key] : undefined;
    if (value === undefined) continue;
    if (Number.isInteger(value) && value >= 1 && value <= max) budget[key] = value;
    else errors.push(`budget.${key}: целое от 1 до ${max}`);
  }
  // Больше памяти — за то, что программа приложения называет в ответе /health (`uses`): VPN — за WireGuard и AnyTLS
  // (шлюз 0.17.2+, gateway/src/plugins/manifest.rs). memoryMb — тогда её меньшая, обычная.
  const memoryFor = isObject(m.budget) ? m.budget.memoryMbFor : undefined;
  if (memoryFor !== undefined) {
    if (!isObject(memoryFor)) errors.push('budget.memoryMbFor: объект «что использует → МБ», например {"WireGuard": 24}');
    else {
      budget.memoryMbFor = {};
      for (const [name, value] of Object.entries(memoryFor)) {
        if (name.trim() && Number.isInteger(value) && value >= 1 && value <= maxima.memoryMb) budget.memoryMbFor[name.trim()] = value;
        else errors.push(`budget.memoryMbFor.${name}: целое от 1 до ${maxima.memoryMb}`);
      }
    }
  }
  result.budget = budget;

  // ---- права ----
  const permissions = [];
  if (m.permissions !== undefined) {
    if (!Array.isArray(m.permissions)) errors.push('permissions: список прав');
    else {
      for (const name of m.permissions) {
        const permission = typeof name === 'string' ? parsePermission(name) : null;
        if (permission) {
          if (!permissions.some((p) => p.name === name)) permissions.push({ ...permission, name });
          continue;
        }
        const text = shown(name);
        errors.push(
          RIGHT_NOW[text]
            ? `permissions: «${text}» — право Host API 1; теперь: ${RIGHT_NOW[text]}`
            : `permissions: «${text}» — нет такого права: есть net:<хост> и связи see:/listen:/call:/edit:<адрес>`,
        );
      }
    }
  }
  result.permissions = permissions.map((p) => p.name).sort();

  // ---- настройки и вклады ----
  const settings = checkSettings(m.settings, errors);
  checkContributes(m.contributes, permissions, settings, errors);
  checkWordTitles(m, errors);
  checkDownloads(m, errors);

  // MIDI-клавиатура подключается к компьютеру: приложение, что её слушает, работает там.
  const hearsMidi = permissions.some((p) => p.level && LEVELS.indexOf(p.level) >= LEVELS.indexOf('listen') && patternMatches(p.pattern, 'device/midi'));
  if (hearsMidi && !runs.includes('pc')) errors.push('midi: MIDI-клавиатура подключается к компьютеру — добавьте pc в runs');

  // Плагину на JS или WASM нужен его код, если он даёт фразы, инструменты, источники или события (registry.rs).
  const c = isObject(m.contributes) ? m.contributes : {};
  const needsCode = ['intents', 'tools', 'media', 'events'].some((key) => Array.isArray(c[key]) && c[key].length > 0);
  const codeFile = { js: 'backend.js', wasm: 'backend.wasm' }[runtime];
  if (kind === 'plugin' && needsCode && codeFile && !fileOf(codeFile)) errors.push(`нужен ${codeFile}: его функции обслуживают то, что плагин даёт`);

  // ---- размер: распакованный архив; у приложения со сборками — архив каждой платформы ----
  const limit = CODE_LIMITS.unpackedBytes;
  const platforms = Object.keys(result.targets ?? {});
  if (platforms.length) {
    for (const platform of platforms) {
      const others = new Set(platforms.filter((p) => p !== platform).map((p) => result.targets[p].file));
      others.delete(result.targets[platform].file);
      const bytes = files.filter((file) => !others.has(file.path)).reduce((sum, file) => sum + file.size, 0);
      if (bytes > limit) errors.push(`пакет под ${platform} весит ${(bytes / 1024 / 1024).toFixed(1)} МБ — распакованный не больше ${limit / 1024 / 1024} МБ`);
    }
  } else if (result.bytes > limit) {
    errors.push(`пакет весит ${(result.bytes / 1024 / 1024).toFixed(1)} МБ — распакованный не больше ${limit / 1024 / 1024} МБ`);
  }

  // ---- чужие названия: во всех текстах манифеста, кроме адресов и путей ----
  const scan = (value, at) => {
    if (typeof value === 'string') foreign(value, at);
    else if (Array.isArray(value)) value.forEach((item, i) => scan(item, `${at}[${i}]`));
    else if (isObject(value)) for (const [key, item] of Object.entries(value)) scan(item, at ? `${at}.${key}` : key);
  };
  for (const [key, value] of Object.entries(m)) {
    if (!['title', 'description', 'permissions', 'targets', 'node', 'mcp', 'health', 'id', 'runtime'].includes(key)) scan(value, key);
  }

  checkDependencies(files, runtime, result);
}

/** Сколько разных загрузок пакет может назвать. */
const MAX_DOWNLOADS = 8;
/** Когда пакет скачивает своё: при установке или при первом деле. */
const DOWNLOAD_WHEN = ['install', 'first-use'];

/**
 * `downloads` — что приложение скачает само, кроме архива (MagicPlace называет это словами до установки):
 * `[{ id, title, mb, when }]`, переводы названий — `locales.<код>.downloads.<id>`. Шлюз поле не проверяет и не читает
 * из манифеста — его читает лента; ошибка здесь — только чтобы MagicPlace не показал чепуху.
 */
function checkDownloads(m, errors) {
  if (m.downloads === undefined) return;
  if (!Array.isArray(m.downloads)) {
    errors.push('downloads: список { id, title, mb, when }');
    return;
  }
  if (m.downloads.length > MAX_DOWNLOADS) errors.push(`downloads: не больше ${MAX_DOWNLOADS}`);
  const ids = new Set();
  m.downloads.forEach((item, i) => {
    const at = `downloads[${i}]`;
    if (!isObject(item)) {
      errors.push(`${at}: объект { id, title, mb, when }`);
      return;
    }
    if (typeof item.id !== 'string' || !/^[a-z][a-z0-9-]{0,31}$/.test(item.id)) errors.push(`${at}.id: строчные латинские буквы, цифры и «-»`);
    else if (ids.has(item.id)) errors.push(`${at}.id: «${item.id}» дважды`);
    else ids.add(item.id);
    const title = trimmed(item.title);
    if (!title) errors.push(`${at}.title: что скачает, словами`);
    else if (chars(title) > 80) errors.push(`${at}.title: длиннее 80 знаков`);
    if (!Number.isInteger(item.mb) || item.mb < 1 || item.mb > 100000) errors.push(`${at}.mb: сколько примерно, целое число МБ`);
    if (!DOWNLOAD_WHEN.includes(item.when)) errors.push(`${at}.when: ${DOWNLOAD_WHEN.join(' или ')}`);
    for (const key of Object.keys(item)) {
      if (!['id', 'title', 'mb', 'when'].includes(key)) errors.push(`${at}.${key}: такого поля нет (id, title, mb, when)`);
    }
  });
  for (const [code, texts] of Object.entries(isObject(m.locales) ? m.locales : {})) {
    const named = isObject(texts) ? texts.downloads : undefined;
    if (named === undefined) continue;
    if (!isObject(named)) {
      errors.push(`locales.${code}.downloads: объект «id загрузки → название»`);
      continue;
    }
    for (const [id, title] of Object.entries(named)) {
      if (!ids.has(id)) errors.push(`locales.${code}.downloads.${id}: такой загрузки нет в downloads`);
      else if (!trimmed(title) || chars(title) > 80) errors.push(`locales.${code}.downloads.${id}: название до 80 знаков`);
    }
  }
}

/** What is wrong with a file of an app's texts, or null: the same rules as the gateway's (`check` in plugins/content.rs). */
function contentFileProblem({ path, abs, size }) {
  if (!path.startsWith('content/')) return CONTENT_BESIDE.includes(path) ? null : `рядом с content/ только ${CONTENT_BESIDE.join(', ')}`;
  const ext = extname(path).toLowerCase();
  if (!CONTENT_EXTENSIONS.includes(ext)) return `только тексты (${CONTENT_EXTENSIONS.join(' ')})`;
  if (!/^[A-Za-z0-9/_.-]+$/.test(path)) return 'в имени латинские буквы, цифры, «-», «_» и «.»';
  if (size > CONTENT_LIMITS.fileBytes) return `${(size / 1024).toFixed(0)} КБ, а можно до ${CONTENT_LIMITS.fileBytes / 1024} КБ`;
  if (ext === '.json') {
    try {
      JSON.parse(readFileSync(abs, 'utf8'));
    } catch (error) {
      return `не читается как JSON: ${error.message}`;
    }
  }
  return null;
}

/** The texts an app names (`content` in its manifest, `ContentNeed` of the gateway): `{ id, version }`, version being what it can read. */
function checkContentNeed(manifest, kind, errors) {
  const need = manifest.content;
  if (need === undefined) return;
  if (kind !== 'app') return errors.push('content: тексты называет только приложение');
  if (!isObject(need)) return errors.push('content: объект { id, version }');
  unknownKeys(need, ['id', 'version'], 'content', errors);
  if (!isPackageId(need.id) || need.id === manifest.id) errors.push('content.id: id пакета с текстами');
  if (requirementMatches(need.version, [1, 0, 0]) === null) errors.push('content.version: какие версии читает приложение, например «^1»');
}

/**
 * Пакеты-пара (`companions` в корне, `companions()` шлюза): персонаж и его слово, позже — голос. До четырёх, каждый —
 * id другого пакета, один раз; `why` — слова предложения, до 200 знаков.
 */
function checkCompanions(manifest, errors) {
  const list = manifest.companions;
  if (list === undefined || list === null) return;
  if (!Array.isArray(list)) {
    errors.push('companions: список пакетов-пары [{ id, why }]');
    return;
  }
  if (list.length > 4) errors.push('companions: до 4 пакетов');
  const seen = new Set();
  list.slice(0, 4).forEach((item, index) => {
    const id = typeof item?.id === 'string' ? item.id.trim() : '';
    if (!isPackageId(id) || id === manifest.id || seen.has(id)) errors.push(`companions[${index}]: id другого пакета, один раз`);
    seen.add(id);
    if (item?.why !== undefined && (typeof item.why !== 'string' || item.why.length > 200)) errors.push(`companions[${index}].why: строка до 200 знаков`);
  });
}

/** `heard` of a word: how recognition may write it (`heard()` in the gateway's ear/word.rs). */
function checkHeard(heard, at, errors) {
  if (heard === undefined) return;
  const fits = Array.isArray(heard) && heard.every((word) => typeof word === 'string' && chars(word) <= LIMITS.wordChars);
  if (!fits || heard.length > LIMITS.wordHeard) errors.push(`${at}: heard — слова, как их пишет распознавание, до ${LIMITS.wordHeard} по ${LIMITS.wordChars} знаков`);
}

/** The app's words in other languages: `locales.<code>.activators.<id>.title` (`Manifest::word_in` of the gateway). */
function checkWordTitles(manifest, errors) {
  const ids = new Set((Array.isArray(manifest.contributes?.activators) ? manifest.contributes.activators : []).map((word) => word?.id));
  for (const [code, texts] of Object.entries(isObject(manifest.locales) ? manifest.locales : {})) {
    if (texts?.activators === undefined) continue;
    const at = `locales.${code}.activators`;
    if (!isObject(texts.activators)) {
      errors.push(`${at}: объект «id слова → {title}»`);
      continue;
    }
    for (const [id, word] of Object.entries(texts.activators)) {
      if (!ids.has(id)) errors.push(`${at}.${id}: такого слова нет в contributes.activators`);
      else if (!trimmed(word?.title) || chars(word.title) > LIMITS.wordChars) errors.push(`${at}.${id}.title: слово, как его говорят, до ${LIMITS.wordChars} знаков`);
    }
  }
}

/** `contributes` пакета с кодом (`contributes()` и `bus_spec()` шлюза). */
function checkContributes(value, permissions, settings, errors) {
  if (value === undefined || !isObject(value)) return; // «contributes: объект» уже сказано
  const list = (key) => {
    if (value[key] === undefined) return [];
    if (Array.isArray(value[key])) return value[key];
    errors.push(`contributes.${key}: список`);
    return [];
  };

  // Свои слова, что будят колонку (`activators()` шлюза): id, слово как его говорят, как пишет распознавание, персонаж.
  const activators = list('activators');
  // The home's word app: it hears the word of the character who answers in place of its own (src/plugins/words.rs).
  if (value.characterWords !== undefined && (typeof value.characterWords !== 'boolean' || !activators.length)) {
    errors.push('contributes.characterWords: true — у приложения с activators, которое слышит и слова персонажей');
  }
  if (activators.length && !asks(permissions, 'system/activator', 'call')) errors.push('contributes.activators: нужна связь call:system/activator');
  if (activators.length > 4) errors.push('contributes.activators: до 4 слов');
  const words = new Set();
  activators.slice(0, 4).forEach((item, index) => {
    const at = `contributes.activators[${index}]`;
    const id = typeof item?.id === 'string' ? item.id : '';
    if (!isPackageId(id)) errors.push(`${at}: id — строчные латинские буквы, цифры и «-»`);
    else if (words.has(id)) errors.push(`${at}: id «${id}» дважды`);
    words.add(id);
    const title = typeof item?.title === 'string' ? item.title.trim() : '';
    if (!title || [...title].length > 40) errors.push(`${at}: title — слово, как его говорят, до 40 знаков`);
    checkHeard(item?.heard, at, errors);
    if (item?.character !== undefined && (typeof item.character !== 'string' || !/^[a-z][a-z0-9-]*:[a-z0-9_-]+$/.test(item.character))) {
      errors.push(`${at}: character — «<пакет>:<персонаж>»`);
    }
  });
  const handlerOf = (item, fallback, at) => {
    const handler = (typeof item?.handler === 'string' ? item.handler : fallback).trim();
    if (!isIdentifier(handler)) errors.push(`${at}: handler «${handler}» — имя функции: латинские буквы, цифры, _ и $, не с цифры`);
  };
  const capabilityOf = (item, at) => {
    const name = item?.capability;
    if (typeof name !== 'string') return;
    if (!CAPABILITIES.includes(name)) errors.push(`${at}: нет возможности «${name}»`);
    else if (STATION_CONTROLS.includes(name)) errors.push(`${at}: «${name}» — управление колонкой, его ведут встроенные навыки`);
  };

  let phrases = 0;
  list('intents').forEach((item, index) => {
    const at = `contributes.intents[${index}]`;
    handlerOf(item, '', at);
    capabilityOf(item, at);
    const templates = item?.phrases;
    if (!Array.isArray(templates) || templates.length === 0) {
      errors.push(`${at}: phrases — непустой список фраз`);
      return;
    }
    for (const template of templates) {
      phrases += 1;
      if (typeof template !== 'string') errors.push(`${at}: фраза — строка`);
      else {
        const problem = phraseProblem(template);
        if (problem) errors.push(`${at}: ${problem}`);
      }
    }
  });
  if (phrases > CODE_LIMITS.phrases) errors.push(`contributes.intents: не больше ${CODE_LIMITS.phrases} фраз`);

  const tools = list('tools');
  if (tools.length > CODE_LIMITS.tools) errors.push(`contributes.tools: не больше ${CODE_LIMITS.tools}`);
  const toolNames = [];
  tools.slice(0, CODE_LIMITS.tools).forEach((item, index) => {
    const at = `contributes.tools[${index}]`;
    const name = typeof item?.name === 'string' ? item.name : '';
    if (!isToolName(name)) errors.push(`${at}: name — строчные латинские буквы, цифры и _, с буквы, до 48 знаков`);
    else if (BUILT_IN_TOOLS.includes(name) || name.startsWith('mcp_')) errors.push(`${at}: имя «${name}» занято встроенными инструментами`);
    else if (toolNames.includes(name)) errors.push(`${at}: имя «${name}» дважды`);
    toolNames.push(name);
    if (!trimmed(item?.description)) errors.push(`${at}: нужно description — по нему мозг выбирает инструмент`);
    const input = isObject(item) && 'input' in item ? item.input : item?.inputSchema;
    if (input !== undefined && input?.type !== 'object') errors.push(`${at}: input — JSON Schema объекта ("type": "object")`);
    handlerOf(item, name, at);
    capabilityOf(item, at);
  });

  const mediaIds = [];
  list('media').forEach((item, index) => {
    const at = `contributes.media[${index}]`;
    const id = typeof item?.id === 'string' ? item.id : '';
    if (!isPackageId(id.replaceAll('_', '-'))) errors.push(`${at}: id — строчные латинские буквы, цифры, «-» и «_»`);
    else if (mediaIds.includes(id)) errors.push(`${at}: id «${id}» дважды`);
    mediaIds.push(id);
    if (!MEDIA_KINDS.includes(item?.kind)) {
      errors.push(`${at}: kind — radio, music или tales`);
      return;
    }
    handlerOf(item, id, at);
  });

  list('events').forEach((item, index) => {
    const at = `contributes.events[${index}]`;
    const name = typeof item?.name === 'string' ? item.name : '';
    if (!PLUGIN_EVENTS.includes(name)) {
      errors.push(`${at}: событие «${name}» плагинам не отдаётся; есть ${PLUGIN_EVENTS.join(', ')}`);
      return;
    }
    handlerOf(item, '', at);
  });

  // Ритмы: само в срок — по связи с system/schedule (plugins/schedule.rs).
  const schedules = list('schedules');
  if (schedules.length && !asks(permissions, 'system/schedule', 'call')) errors.push('contributes.schedules: нужна связь call:system/schedule');
  if (schedules.length > CODE_LIMITS.rhythms) errors.push(`contributes.schedules: до ${CODE_LIMITS.rhythms} ритмов`);
  const rhythmIds = [];
  schedules.slice(0, CODE_LIMITS.rhythms).forEach((item, index) => {
    const at = `contributes.schedules[${index}]`;
    const before = errors.length;
    const id = typeof item?.id === 'string' ? item.id : '';
    if (!isPackageId(id)) errors.push(`${at}: id — строчные латинские, цифры и «-»`);
    const title = trimmed(item?.title) ?? id;
    if (chars(title) > CODE_LIMITS.rhythmTitleChars) errors.push(`${at}: title — до ${CODE_LIMITS.rhythmTitleChars} знаков`);
    const hasAt = isObject(item) && item.at !== undefined;
    const hasEvery = isObject(item) && item.every !== undefined;
    if (hasAt && !hasEvery) {
      const time = typeof item.at === 'string' ? item.at.trim() : '';
      const setting = time.startsWith('{') && time.endsWith('}') ? time.slice(1, -1) : null;
      if (!setting && !clock(time)) errors.push(`${at}: at «${time}» — ЧЧ:ММ или {ключ} строковой настройки`);
      if (setting && !settings.some((s) => s.key === setting && s.type === 'string')) {
        errors.push(`contributes.schedules «${id}»: at «${time}» — нет строковой настройки «${setting}»`);
      }
      const days = item.days;
      if (days === undefined || ['daily', 'weekdays', 'weekends'].includes(days)) {
        // годится
      } else if (typeof days === 'string') errors.push(`${at}: days «${days}» — daily, weekdays, weekends или список дней`);
      else if (Array.isArray(days)) {
        const wrong = days.find((day) => !WEEK.includes(day));
        if (wrong !== undefined) errors.push(`${at}: день «${typeof wrong === 'string' ? wrong : ''}» — mon … sun`);
        else if (days.length === 0) errors.push(`${at}: days — пустой список`);
      } else errors.push(`${at}: days — строка или список дней`);
    } else if (hasEvery && !hasAt) {
      const minutes = typeof item.every === 'string' ? minutesOf(item.every) : null;
      if (minutes === null || minutes < 5 || minutes > 1440) errors.push(`${at}: every — от 5m до 1d: не чаще раза в 5 минут`);
      const from = typeof item.from === 'string' ? item.from.trim() : '08:00';
      const to = typeof item.to === 'string' ? item.to.trim() : '22:00';
      const start = clock(from);
      const end = to === '24:00' ? 1440 : clock(to) && clock(to)[0] * 60 + clock(to)[1];
      if (!start || end === null || start[0] * 60 + start[1] >= end) errors.push(`${at}: from и to — ЧЧ:ММ, from раньше to (24:00 — конец дня)`);
      if (item.days !== undefined) errors.push(`${at}: days — только у at`);
    } else errors.push(`${at}: ровно одно из at и every`);
    if (isObject(item) && (item.once !== undefined || item.after !== undefined)) errors.push(`${at}: once и after — у задач из кода, не у ритма манифеста`);
    const handler = trimmed(item?.handler);
    const say = trimmed(item?.say);
    const notify = trimmed(item?.notify);
    if (handler && (say || notify)) errors.push(`${at}: ровно одно — handler или готовый ответ (say, notify)`);
    else if (handler && !isIdentifier(handler)) errors.push(`${at}: handler «${handler}» — имя функции: латинские буквы, цифры, _ и $, не с цифры`);
    else if (!handler && !say && !notify) errors.push(`${at}: нужен handler или готовый ответ say (notify)`);
    else if (say && !asks(permissions, 'system/voice', 'call')) errors.push(`${at}: say — речь без запроса, нужна связь call:system/voice`);
    else if (notify && !asks(permissions, 'system/notify', 'call')) errors.push(`${at}: notify — сообщение владельцу, нужна связь call:system/notify`);
    if (errors.length === before) {
      if (rhythmIds.includes(id)) errors.push(`${at}: id «${id}» уже есть`);
      rhythmIds.push(id);
    }
  });

  // Шина: личные и опасные умения, новости, ответ словами (bus_spec).
  const bus = value.bus;
  if (bus === undefined) return;
  if (!isObject(bus)) {
    errors.push('contributes.bus: объект');
    return;
  }
  for (const key of ['private', 'emits']) {
    if (bus[key] === undefined) continue;
    if (!Array.isArray(bus[key])) errors.push(`contributes.bus.${key}: список имён`);
    else for (const item of bus[key]) if (!(isIdentifier(item) || isNewsName(item))) errors.push(`contributes.bus.${key}: «${shown(item)}» — не имя`);
  }
  if (bus.danger !== undefined) {
    if (!isObject(bus.danger)) errors.push('contributes.bus.danger: объект «умение → опасность»');
    else {
      for (const [handle, mark] of Object.entries(bus.danger)) {
        if (!DANGERS.includes(mark)) errors.push(`contributes.bus.danger.${handle}: ${DANGERS.slice(0, -1).join(', ')} или ${DANGERS.at(-1)}`);
      }
    }
  }
  if (bus.ask !== undefined && !isIdentifier(bus.ask)) errors.push('contributes.bus.ask: имя функции, что отвечает словами');
  const heard = permissions.filter((p) => p.level && LEVELS.indexOf(p.level) >= LEVELS.indexOf('listen')).map((p) => p.pattern);
  (Array.isArray(bus.on) ? bus.on : []).forEach((item, index) => {
    const at = `contributes.bus.on[${index}]`;
    const from = typeof item?.from === 'string' ? busPattern(item.from) : null;
    if (!from) {
      errors.push(`${at}: from — чей адрес (app/shopping, files/home/Фото/*)`);
      return;
    }
    if (!isNewsName(item.event)) {
      errors.push(`${at}: event — имя новости`);
      return;
    }
    if (!heard.some((pattern) => patternCovers(pattern, from))) errors.push(`${at}: слушать «${from}» — нужно право listen:${from}`);
    handlerOf(item, '', at);
  });
}

/** Сколько назвать по имени, остальное — числом. */
const NAMED = 10;
const named = (names) => (names.length > NAMED ? `${names.slice(0, NAMED).join(', ')} и ещё ${names.length - NAMED}` : names.join(', '));

/**
 * Зависимости приложения на Node: шлюз ставит их сам — `npm ci --ignore-scripts --omit=dev` по package-lock.json пакета
 * (src/apps/node.rs). Поэтому lock — обязательно, если package.json их называет; каждая — из registry.npmjs.org с
 * integrity; сценарии установки не запустятся.
 */
function checkDependencies(files, runtime, result) {
  const { errors, warnings } = result;
  const fileOf = (path) => files.find((file) => file.path === path);
  const pkgFile = fileOf('package.json');
  const lockFile = fileOf('package-lock.json');
  if (runtime !== 'node') {
    if (lockFile) warnings.push('package-lock.json: зависимости шлюз ставит только приложениям на Node (runtime node) — этот файл он не прочтёт');
    return;
  }
  const read = (file) => {
    try {
      const value = JSON.parse(readFileSync(file.abs, 'utf8'));
      if (isObject(value)) return value;
      errors.push(`${file.path}: должен быть объектом`);
    } catch (error) {
      errors.push(`${file.path} не читается как JSON: ${error.message}`);
    }
    return null;
  };
  const pkg = pkgFile ? read(pkgFile) : null;
  const sections = ['dependencies', 'optionalDependencies', 'devDependencies'];
  const declared = (section) => (isObject(pkg?.[section]) ? pkg[section] : {});
  const runtimeDeps = [...Object.keys(declared('dependencies')), ...Object.keys(declared('optionalDependencies'))];
  if (pkg) {
    if (pkg.workspaces !== undefined) errors.push('package.json: workspaces — шлюз ставит одно приложение, без рабочих областей');
    for (const script of ['preinstall', 'install', 'postinstall', 'prepare']) {
      if (pkg.scripts?.[script] !== undefined) warnings.push(`package.json: scripts.${script} не запустится — шлюз ставит зависимости без сценариев (--ignore-scripts)`);
    }
  }
  if (!lockFile) {
    if (runtimeDeps.length) {
      errors.push(
        `package.json называет зависимости (${named(runtimeDeps)}), а package-lock.json нет — без него шлюз ничего не установит: соберите его (npm install --package-lock-only) и положите в пакет`,
      );
    }
    return;
  }
  if (!pkgFile) {
    errors.push('package-lock.json без package.json — npm ci не пройдёт');
    return;
  }
  const lock = read(lockFile);
  if (!lock || !pkg) return;
  if (lock.lockfileVersion !== 2 && lock.lockfileVersion !== 3) {
    errors.push(`package-lock.json: lockfileVersion ${shown(lock.lockfileVersion)} — нужен 2 или 3 (npm 7 и новее): пересоберите npm install`);
    return;
  }
  if (!isObject(lock.packages)) {
    errors.push('package-lock.json: нет packages — пересоберите npm install');
    return;
  }

  // npm ci откажет, если lock не сходится с package.json.
  const root = isObject(lock.packages['']) ? lock.packages[''] : {};
  for (const section of sections) {
    const want = declared(section);
    const have = isObject(root[section]) ? root[section] : {};
    const differ = [...new Set([...Object.keys(want), ...Object.keys(have)])].filter((name) => want[name] !== have[name]).sort();
    if (differ.length) errors.push(`package-lock.json не сходится с package.json (${section}: ${named(differ)}) — npm ci откажет; пересоберите: npm install`);
  }

  const foreign = [];
  const unchecked = [];
  const linked = [];
  const scripts = [];
  for (const [key, entry] of Object.entries(lock.packages)) {
    if (key === '') continue;
    const at = key.lastIndexOf('node_modules/');
    if (!key.startsWith('node_modules/') || !isObject(entry)) {
      linked.push(key);
      continue;
    }
    const name = `${key.slice(at + 'node_modules/'.length)}${typeof entry.version === 'string' ? `@${entry.version}` : ''}`;
    if (entry.link === true) {
      linked.push(name);
      continue;
    }
    if (entry.hasInstallScript === true && entry.dev !== true) scripts.push(name);
    if (entry.inBundle === true) continue; // приходит внутри архива пакета, что его везёт
    if (typeof entry.resolved !== 'string' || !entry.resolved.startsWith('https://registry.npmjs.org/')) foreign.push(name);
    if (typeof entry.integrity !== 'string' || !/^sha(1|256|384|512)-/.test(entry.integrity)) unchecked.push(name);
  }
  if (linked.length) errors.push(`package-lock.json: ${named(linked)} — не пакет из реестра (рабочая область или ссылка на папку): шлюз такое не установит`);
  if (foreign.length) errors.push(`package-lock.json: не из https://registry.npmjs.org/ — ${named(foreign)}: шлюз ставит зависимости только оттуда`);
  if (unchecked.length) errors.push(`package-lock.json: без integrity — ${named(unchecked)}: npm не сверит, что скачал`);
  for (const name of scripts) warnings.push(`${name}: сценарий установки не запустится: шлюз ставит без сценариев — годится, только если у пакета готовые сборки`);
}

/** Папки пакетов: packages/<id>/, по алфавиту. */
export function packageDirs(src) {
  return readdirSync(src)
    .filter((name) => !name.startsWith('.') && lstatSync(join(src, name)).isDirectory())
    .sort()
    .map((name) => join(src, name));
}

/** Печатает итог проверки; true — ошибок нет. */
export function report(results, { quiet = false } = {}) {
  let ok = true;
  for (const r of results) {
    const id = r.manifest?.id ?? r.folder;
    const version = r.manifest?.version ?? '?';
    if (r.errors.length) ok = false;
    if (!quiet || r.errors.length || r.warnings.length) {
      const mark = r.errors.length ? '✗' : r.warnings.length ? '!' : '✓';
      console.log(`${mark} ${id} ${version} — ${plural(r.files.length, ['файл', 'файла', 'файлов'])}, ${(r.bytes / 1024).toFixed(1)} КБ`);
    }
    for (const e of r.errors) console.log(`    ошибка: ${e}`);
    for (const w of r.warnings) console.log(`    внимание: ${w}`);
  }
  return ok;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const dirs = args.length ? args.map((a) => resolve(a)) : packageDirs(join(ROOT, 'packages'));
  const missing = dirs.filter((d) => !existsSync(d));
  if (missing.length) {
    console.error(`нет папки: ${missing.join(', ')}`);
    process.exit(2);
  }
  const ok = report(checkLinks(dirs.map(checkPackage)));
  console.log(ok ? 'Пакеты в порядке.' : 'Есть ошибки — в каталог такие пакеты не попадут.');
  process.exit(ok ? 0 : 1);
}
