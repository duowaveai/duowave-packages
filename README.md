# Каталог пакетов DuoWave

> Как сделать своего персонажа — коротко, с примерами: [docs/character.md](docs/character.md).

Общий каталог пакетов для голосового шлюза DuoWave: персонажи, приложения и плагины, карточки подключений и наборы,
а со временем и темы пульта. Вид
пакета — поле `kind`; в каталоге только то, что проверено нами (`verified`). Пакеты с кодом — приложения и плагины —
идут только в подписанную ленту (ниже, «Приложения» и «Подпись»).

Каталог — статика, сервера нет: лента `catalog.json`, архивы пакетов `.vgp`, превью (картинка и фразы) и страница-
галерея. Шлюз скачивает ленту, показывает каталог в пульте и ставит пакет только по кнопке человека с правом — сам
ничего не ставит и не обновляет. Замысел и формат — `docs/plans/characters.md` в репозитории шлюза (разделы 1–3, 7 и
«Контракт API»); этот репозиторий — его этапы 1 и 6.

## Что внутри

```
packages/<id>/            пакет: то, что попадёт в архив
  manifest.json           кто это, характер, регуляторы тона, голос
  assets/                 аватар, фразы-пробники, снимки голоса, образец голоса
art/<id>.svg              исходник аватара (в пакет не идёт: SVG в пакетах нельзя)
voices.json               описание голоса каждого персонажа для tools/design.py
schemas/                  JSON Schema: ленты (catalog.schema.json), манифеста персонажа и приложения
tools/
  check.mjs               проверка пакетов (её же вызывает сборка)
  build.mjs               сборка dist/: архивы, превью, хеши, catalog.json, сайт
  tar.mjs                 tar.gz без зависимостей, одинаковый от сборки к сборке
  avatars.mjs             art/<id>.svg → packages/<id>/assets/avatar.webp
  design.py               голоса по описанию (OmniVoice) → снимки и фразы в пакет
  pin.mjs                 рекомендовать пакет чужой ленты: хеш его архива → feed.config.json
  connection-icons.mjs    знаки карточек подключений из закреплённых библиотек → connection.icon в манифестах
  probe.mjs               probe the published catalog: signatures, every archive's sha256, connection servers
site/                     страница каталога (HTML, CSS, JS без фреймворков); сборка кладёт её в dist/
dist/                     результат сборки, в git не хранится
work/                     черновики голосов (варианты, отпечатки), архивы из tools/pin.mjs; в git не хранится
```

## Персонажи

One package holds a character for every language it speaks: its nature, its lines, its voice and the word that calls it.

| id пакета | Персонаж | По-русски и по-английски | Кто это |
|---|---|---|---|
| `p-401d9b3a0ef6` | `palych` | Кузьмич / Rusty | ворчливый мастер на все руки |
| `p-6dbdfc39330b` | `arthur` | Альфред / Alfred | дворецкий с туманным прошлым |
| `p-c6f8c56befc2` | `kovcheg` | Ева / Eve | бортовой компьютер, для которого дом это звёздный корабль |
| `p-e1d3a85be838` | `bublik` | Бублик / Catsby | кот, который назначил себя директором |

All four speak the 14 languages of the panel, with a name that is at home in each, by the gateway's ready voices, and
answer to the home's own word («Эй ДиВи», `p-71c6c1e45cbf`). Version 2.0.0 takes the place of the Russian-only 1.x that
left the catalog on 19.12.2026: the package's id and the character's id inside stayed, so a copy already installed becomes
the new one with an update. Their portraits are drawn by scripts:
`Blender -b -P art/characters/<персонаж>.py -- <out.png> 1024 64`, then `cwebp -q 90` at 512×512. All four are Deevi's
kin: a capsule for a body and two dark capsules for eyes (`art/characters/kin.py`).

Полный id персонажа в шлюзе — `<пакет>:<персонаж>`, например `p-0123456789ab:arthur` (id пакета случайный, id
персонажа внутри — читаемый). Персонаж без голоса (`voices: {}`, `samples: []`) говорит запасным встроенным голосом
шлюза; голоса делает владелец, `tools/design.py` ниже.

## Пакет персонажа

Обычный пакет шлюза без кода: `manifest.json` и `assets/`. Схема — `schemas/character-manifest.schema.json`, пример —
любой из `packages/*/manifest.json`. Коротко:

- `schema: 1`, `kind: "character"`, `id` (как папка), `version` (semver), `api: "^1"`, `title`, `description`,
  `runs` (`pc`, `station`, `stationServer`), `license`;
- `contributes.characters` — список (обычно один персонаж): `id`, `gender` (`male` | `female` | `any`), `color`,
  `avatar`, `prompt`, `tones`, `samples`, `fallbackVoice`, `voices`, `ref`, `voiceOrigin` (`synthetic` | `consent`);
- `tones` — регуляторы: у каждого 2–5 положений, каждое подставляет в промт одну строку `line`; `default` — номер
  положения с нуля;
- `voices` — снимки голоса по id модели (`omnivoice`, `cosyvoice3`): `{file, model}`, где `model` — ревизия весов;
  `ref` — образец WAV и его слова, из которых шлюз переснимет голос под другую ревизию.

Персонаж говорит на нескольких языках, когда у языка свой характер: `locales.<код>.characters.<id>` с полем `prompt`.
Рядом с ним `tones.<id>.lines` (строка для каждого положения, по порядку), `samples`, `fallbackVoice`, `voices`, `ref`.
Голос нужен для тех же моделей, что и у языка источника, иначе фразы скажет голос источника. Без `prompt` запись только
переводит карточку. Сборка пишет языки персонажа в поле `speaks` ленты, по нему пульт решает, кому его предложить.
Такой пакет ставят шлюзы с версии `KITS_GATEWAY` (`tools/check.mjs`).

Слово персонажа (`word`: `title`, `heard`, `model`) лежит в том же пакете, на каждый язык своё. Слышит его приложение слова
дома, поэтому второй программы персонажу не нужно. Нет своего слова, и персонажа зовут словом дома. Подробно —
[docs/character.md](docs/character.md), «Языки» и «Слово».

Пределы (проверяет `tools/check.mjs`): промт — до 4000 знаков; аватар — WebP или PNG, квадрат, до 256 КБ; фраз-
пробников — не больше трёх на язык, Opus до 64 КБ каждая; модель слова — до 1 МБ; пакет целиком — до 8 МБ, манифест — до
256 КБ (больше 64 КБ, только если `minGateway` не ниже `KITS_GATEWAY`); все пути — внутри `assets/`, без `..` и ссылок; SVG нельзя; только `manifest.json` и `assets/` — никакого кода; в текстах нет «Алисы» и «Яндекса».

Промт описывает только персонажа: кто он, как говорит, в каком роде, чего никогда не делает. Строку про слово-
активацию колонки и правила речи (коротко, без списков, числа словами) шлюз добавляет сам.

## Коронные фразы персонажей — `phrases.json`

Персонаж изредка говорит свою узнаваемую фразу: «Как пожелаете, сэр.» после доклада, «Вабба-лабба-даб-даб!» перед
ответом. Фразы лежат не в пакете, а в ленте — `phrases.json` в корне, сборка кладёт их в `catalog.json` полем
`phrases`. Поэтому их добавляют, меняют и убирают без новой версии пакета: архив тот же, закреплённый хеш
(`tools/pin.mjs`) не слетает. Шлюзы видят перемену при следующем чтении ленты (раз в 6 часов или по «проверить»).

```json
{
  "storyteller": {
    "teller": {
      "every": 4,
      "lines": [
        "А вот так дела и делаются!",
        { "text": "Слушай сюда.", "at": "start" }
      ]
    }
  }
}
```

- `every` — в среднем в одном ответе из стольких (1–50, по умолчанию 4). Два ответа подряд с фразой не бывает, и та же
  фраза не повторяется следующей, пока есть другая.
- Строка — текст до 120 знаков: говорится после последней фразы ответа. `{ "text", "at": "start" }` — перед первой.
  У персонажа до 24 строк.
- Шлюз (новее 0.13.0) говорит фразу слово в слово и модели её не передаёт; при ошибке ответа — не говорит. Фразы
  берутся только у ленты, из которой пакет поставлен, и только для её пакетов и их персонажей — это сборка проверяет.
- Обращение во фразе не подстраивается под тон «на ты / на вы» — лучше фразы без обращения к человеку или в том
  обращении, что у персонажа по умолчанию.
- Фраза с вопросом — только в начало (`"at": "start"`): после ответа, кончающегося вопросом, колонка слушает без
  слова-активатора, будто ждёт ответа. Сборка такую фразу в конце не пропустит.
- Убрать все — удалить файл или оставить `{}`.

## Как добавить персонажа

1. Возьмите случайный id — `node -e "console.log('p-' + require('crypto').randomBytes(6).toString('hex'))"` (ниже,
   «Правила каталога»), скопируйте папку любого персонажа в `packages/<id>/` и перепишите `manifest.json`: id, имя в
   `title`, тексты, цвет, регуляторы, запасной голос подходящего пола. Голоса — пустые: `"samples": []`,
   `"voices": {}`, без `ref`.
2. Нарисуйте аватар в `art/<id>.svg` (512×512, своя графика — никаких чужих персонажей и реальных людей) и
   переведите в WebP: `node tools/avatars.mjs <id>`. ImageMagick рисует обводки, только если у них явно указано
   `stroke-opacity="1"`.
3. Опишите голос в `voices.json`: `instruct`, фраза образца `reference`, три фразы `samples`.
4. Проверьте и соберите: `node tools/build.mjs`. Ошибки названы словами — поправьте и повторите.
5. Pull request. Голос делается отдельно (ниже) — пакет без голоса тоже годен.

## Приложения

Приложение (`kind: "app"`) — своя программа рядом со шлюзом: шлюз запускает её под надзором, зовёт её функции по HTTP
и даёт ей Host API 2. Как его писать — `docs/plugins/AUTHORING.md` в репозитории шлюза, разделы «Приложения» и
«Приложение на Node»; пример — `docs/plugins/apps/hello-node/` там же. Схема манифеста —
`schemas/app-manifest.schema.json`, точнее схемы — `tools/check.mjs`: он повторяет правила шлюза
(`gateway/src/plugins/manifest.rs`) и проверяет файлы.

Что несёт пакет приложения на Node (`"runtime": "node"`):

```
packages/<id>/
  manifest.json        kind: app, runtime: node, api: "^2", runs: ["pc"], права, бюджет, вклады
  server.mjs           скрипт, который запускает шлюз (node.entry; по умолчанию index.js) — и остальной код
  package.json         если есть зависимости
  package-lock.json    по нему шлюз ставит их сам: npm ci --ignore-scripts --omit=dev
  panel.js, assets/…   окно в пульте, картинки, шрифты — по желанию
```

- **Манифест** — по правилам шлюза: `api: "^2"`; `runs` у приложения на Node — только `pc` (на колонке Node нет);
  `budget.memoryMb` — до 1024 у Node (до 64 у остальных), `budget.filesMb` — до 4096, `budget.tasks` — от 1 до 4;
  права — только `net:<хост>` и связи шины `see:`/`listen:`/`call:`/`edit:<адрес>` (слова Host API 1 — ошибка с
  подсказкой, чем они стали); `health`, `settings` (ключ API — с `"secret": true`; без которой приложение работает — с
  `"optional": true`: пульт пишет «можно не заполнять»), `contributes` (фразы, инструменты,
  источники, события, ритмы, шина, пульт), `prefer: "home"`. Плюс правила каталога: `title`, `description` и
  `license` обязательны, в текстах нет «Алисы» и «Яндекса».
- **Код на месте**: файл `node.entry` есть в пакете.
- **Без `node_modules/`.** Зависимости шлюз ставит сам — по `package-lock.json`, без сценариев установки. Поэтому: если
  `package.json` называет зависимости, рядом обязательно `package-lock.json` (npm 7+, `lockfileVersion` 2 или 3), он
  сходится с `package.json`, и каждый пакет в нём — из `https://registry.npmjs.org/` с `integrity`; ссылок на папки и
  рабочих областей нет. Пакет со сценарием установки (`hasInstallScript`) проверка называет предупреждением: сценарий
  не запустится, годится такой пакет, только если у него готовые сборки под все системы.
- **Пределы**: распакованный пакет — до 32 МБ, архив — до 16 МБ, файлов — до 500, путь — до 100 байт, `manifest.json` —
  до 64 КБ; SVG нельзя (и под другим расширением); ссылок, скрытых файлов и папок нет.

Приложение со своими сборками (`"runtime": "process"`) несёт `targets` — файл и SHA-256 под каждую платформу
(`darwin-arm64`, `linux-aarch64`, `linux-x86_64`); проверка сверяет хеши с файлами. В ленте у него архив под каждую
платформу (`platforms`, в архиве только её сборка) — шлюз берёт архив своей; общий архив со всеми сборками — если
влезает в пределы. Плагин (`kind: "plugin"`, код в шлюзе: `backend.js`, `backend.wasm` или MCP) проверяется и
собирается по тем же правилам. `"resident": true` — программа работает всё время, пока приложение включено (приёмник,
которого телефон находит сам); шлюзы до 0.13.0 поля не знают, поэтому с ним — `minGateway` не ниже 0.13.0.

Первое такое приложение — «AirPlay 2», `packages/p-4db294c19645/` (AirPlay на колонке, `runs: ["station"]`). Его исходник — не здесь, а
в репозитории шлюза (`apps/airplay/`: программа говорит протоколом шлюза и меняется вместе с ним); здесь — собранный
файл, лицензии, `NOTICE` и `SOURCE.md` (где исходники и как пересобрать, этого требует LGPL декодера AAC). Новая сборка
— `sh apps/airplay/build.sh <этот каталог>/packages/p-4db294c19645` в репозитории шлюза: файл, версия и SHA-256 в
манифесте обновятся сами. Каждая версия добавляет в историю git около 11 МБ. Значок — `art/p-4db294c19645.svg` (знак
AirPlay из Simple Icons, CC0), `node tools/avatars.mjs p-4db294c19645` кладёт его в `assets/avatar.webp`.

«Эй ДиВи» — `packages/p-71c6c1e45cbf/` (своя программа, `runs: ["station", "pc"]`): слово, которым зовут дом. С
`characterWords: true` она же слышит слова персонажей, одно слово за раз: модель приходит из пакета персонажа, который
отвечает. Исходник закрыт, данные для обучения свободные (`NOTICE`), на чём проверено — `README.md` пакета.

«3D-модели» — `packages/p-549df03648cf/` (Node, `runs: ["pc"]`, GPL-3.0-or-later): модели по словам на движке
forma, который пакет везёт собранным в WASM (`engine/`, без импортов: ни файлов, ни сети). Откуда движок и как его
пересобрать — `SOURCE.md`; новая версия forma — `tools/update.sh <тег>` в пакете (сборка, сверка с npm, тесты и набор
из 15 моделей); тесты — `node tests/run.mjs`. План — `docs/plans/models-3d.md` в репозитории шлюза.

Значок приложения, плагина, набора или карточки агента (`art/<id>.svg`: у Junie, Codex CLI, OpenCode, AirPlay и YouTube — знаки их владельцев из LobeHub Icons, MIT, и
Simple Icons, CC0, на тёмной стеклянной плитке; у Factory Droid и у наборов — свои знаки; пути в SVG — с пробелами между числами,
иначе ImageMagick (MSVG) их не читает; у «Ленты» значок рисует `art/apps/feed.py` в Blender) — `"icon": "avatar.webp"` в манифесте: квадратная WebP или PNG в `assets/` (128–1024
точек, до 256 КБ). Сборка кладёт её превью пакета (`preview.image`) — MagicPlace показывает её на карточке, а стол
пульта — на ярлыке. Без значка — цветная плитка с первой буквой.

**Проверка — как у персонажей: pull request и наша проверка кода.** Читаем код целиком: куда он ходит (права `net:`),
до чего в доме дотягивается (связи шины), что ставит из `package-lock.json`. Принятое в `main` попадает в ленту с
`verified: true` — но только подписанной: песочницы у программ приложений нет, приложение на Node работает с правами
пользователя компьютера, поэтому шлюз ставит код из каталога, лишь если подпись ленты сошлась с его ключом каталога
(ниже, «Подпись»).

Страница приложения в каталоге — «Подписано DuoWave» (лента подписана, подпись сошлась), его права до установки и
«собирает компьютер» у приложения, которое работает только на компьютере (`runs: ["pc"]`, все приложения на Node):
работу делает компьютер, а не колонка. Данные для неё — в записи ленты: `runtime`, `runs`, `budget`, `permissions`;
саму страницу рисуют пульт шлюза и сайт каталога (этап 9 плана «Ленты» в шлюзе — `docs/plans/feed.md`).

## Texts that update apart from their app — `kind: "content"`

An app that works by texts (stories, rules, lists) may keep them in a package of their own: a new text then weighs
kilobytes, and nobody has to update the app. Such a package holds a `manifest.json` and text files under `content/`,
no code (`packages/p-aa8f8b11480e` is one: the stories of «Лента»). The app names it in its manifest:
`"content": { "id": "p-<12 hex>", "version": "^1" }`.

- Only for the signed feed, only `verified`, no `place`, no pictures: people see the app, never its texts.
- Files: json, md, txt, csv, tsv, yaml, yml; up to 400 of them, 1 MB each, 8 MB together (`tools/check.mjs`).
- `minGateway` is at least 0.43.0: an older DuoWave does not know the kind and leaves the entry out. The app must
  therefore carry a copy of its own and work by it where nobody brings a newer one.
- A new version: change `content/`, raise `version` (a minor one while the app in people's homes can still read it, a
  major one when it cannot), and refresh the app's own copy.
- How a DuoWave takes it, and how an app asks where it lies: «Тексты, которые обновляются сами» in the gateway's
  `docs/plugins/AUTHORING.md`.

## Подключения и наборы

Замысел и формат описаны в `docs/plans/connections.md` шлюза, §1, §2, §4 и §9. Шлюз читает оба вида с 0.35.3,
сборка ставит им такой `minGateway`. Это данные без кода, они идут и в неподписанную ленту.

**Карточка подключения** (`kind: "connection"`) это готовое подключение к серверу MCP, записанное данными. В пакете
только `manifest.json`, всё о сервере лежит в его поле `connection`. Сборка кладёт это поле в ленту целиком, и шлюз
читает карточку прямо из ленты, архив ему не нужен.

```
packages/<id>/
  manifest.json   kind: connection, api: "^1", languages, locales.<код> {title, description}, connection
```

- `connection`: `brand`, `category` (один из 14 разделов: tasks, notes, mail, calendar, files, chat, design, code,
  sales, meetings, search, home, music, other), `transport` (`http` или `stdio`), `url`, `auth` (`none`, `token`,
  `oauth`), `enable` (что включено сразу), `outside`. Для «Своего ключа» ещё `register: false` и `ownKey`: где
  человек заводит своё приложение у сервиса, до 8 шагов по 300 знаков и нужен ли секрет. Шаги и другие тексты на
  других языках лежат в `connection.locales`.
- У сервиса каждой фирме дают свой адрес, или сервер держит сам человек: `url` начинается с `{ADDRESS}`, а `address`
  говорит, что спросить: `title`, пример `placeholder`, где взять `hint`, окончания адресов сервиса `hosts` (без них
  годится любой адрес) и `path`, если человек даёт адрес целиком. Такой карточке нужен `minGateway` не ниже 0.42.0
  (`ADDRESS_GATEWAY` в `tools/check.mjs`): старые шлюзы такой адрес не читают и карточку не поставят.
- Правила те же, что у шлюза (`Card::check` в `mcp_cards.rs`), их повторяет `tools/check.mjs` и проверяет строже:
  полей только те, что шлюз читает, раздел обязателен, адрес https, программа закреплена по версии.
- Своя лента (`feed.config.json` с `own`) не несёт `client`, `replaces`, `capability`, `{HA_URL}` и программ
  (`stdio`): из своих источников шлюз их не берёт.
- Знак (`connection.icon`) пишет `tools/connection-icons.mjs`: по `connection.brand` он берёт контур и цвет бренда из
  Simple Icons 16.36.0 или LobeHub Icons 1.102.0 (таблица `MARKS` в скрипте); Slack, Canva и monday.com Simple Icons
  убрал, их знаки из наборов Iconify CoreUI Brands 1.2.3 и Logos 1.2.21 (CC0). Знаки Granola и Context7 из набора
  Iconify theSVG Color 1.2.38 (MIT): из цветного знака скрипт берёт один контур (`part`), у Context7 без поля плитки
  (`viewBox`). Цвет бренда остаётся для темы, где он даёт на значке строки пульта не меньше 3:1, иначе пульт рисует знак
  цветом текста. Бренда нет в библиотеках: контур берут с сайта или из пресс-кита сервиса и кладут в манифест руками,
  `source` говорит, откуда и что изменено. Нет и его: пульт показывает первую букву названия.

```bash
node tools/connection-icons.mjs --cache work/icons   # записать знаки, скачанное держать в work/icons
node tools/connection-icons.mjs --check              # сверить знаки с библиотеками и ничего не писать (CI)
```

Первые карточки. Перед выпуском каждую проверяют руками на пробном хабе, тогда у неё появляется `checked`.

| id пакета | Сервис | Раздел | Вход |
|---|---|---|---|
| `p-2d5b61016f21` | Linear | tasks | аккаунтом сервиса |
| `p-aad291fb278a` | Jira и Confluence (Atlassian) | tasks | аккаунтом сервиса |
| `p-34b10ff87781` | Supabase | code | аккаунтом сервиса |
| `p-2ee41c2836f6` | monday.com | tasks | аккаунтом сервиса |
| `p-02ef1e1af8ea` | ClickUp | tasks | аккаунтом сервиса |
| `p-425becf4b6aa` | Slack | chat | свой ключ |
| `p-d6e87415c902` | HubSpot | sales | свой ключ |
| `p-5fce898df8a8` | Asana | tasks | свой ключ |
| `p-e71823dd6709` | Canva | design | свой ключ |
| `p-b82ed41cc757` | Gmail | mail | свой ключ |
| `p-192ff2419059` | Google Календарь | calendar | свой ключ |
| `p-41de51cc31d8` | Google Диск | files | свой ключ |

**Набор** (`kind: "set"`) несёт скиллы для агентов дома, называет приложения, которые он поставит, и разделы
«Работает с» с подходящими карточками.

```
packages/<id>/
  manifest.json               kind: set, set: {skills, apps, worksWith, connectors, servers}
  skills/<имя>/SKILL.md       скилл: front matter с name, как у папки, и description до 60 знаков
  skills/<имя>/…              его файлы, только текст: .md .txt .csv .json .yaml .yml .tsv
  CONNECTORS.md, README.md, LICENSE, NOTICE   если они есть у источника (LICENSE и NOTICE бывают и .md, .txt)
```

- `skills` называет все папки в `skills/`, от 1 до 64. `apps` до 16 id приложений, `worksWith` до 14 разделов, в
  каждом до 16 id карточек. `connectors` связывает слова вроде `~~project tracker` в тексте скиллов с разделом.
  Раздел слова тот же, что у карточки сервиса, который плагин для него называет: по нему шлюз находит подключение дома.
  `~~product analytics` это `code`, там Amplitude, `~~data warehouse` тоже `code`, там BigQuery, `~~SEO` это `sales`, там
  Ahrefs. Сервисы рассылок (Mailchimp, Brevo, Kit) стоят в `sales`: `mail` это почтовый ящик человека, его и ищет `~~email`.
- `servers` до 24 серверов `{name, url}`, которых нет ни в одной карточке (из `.mcp.json` плагина Claude). Шлюз
  предлагает их «Своим сервером», человек видит каждый и добавляет или нет. В каталоге только адреса https, программ
  в наборе нет. Появилась карточка такого сервиса: сервер убирают, а карточку называют в `worksWith`. Карточка пока
  только для следующего шлюза: сервер оставляют, шлюз новее 0.41.0 сам покажет вместо него карточку с тем же адресом.
- Кода в наборе нет: `hooks/`, `agents/`, `scripts/` и любые другие файлы проверка не пропускает. Скилл проходит те же
  правила, что у шлюза (`check_package` в `agent_skills.rs`): до 40 файлов и 512 КБ, пути из латинских букв и цифр.
- Если приложение или карточка набора есть в этой же ленте, проверка смотрит, что это приложение и карточка.
- В ленту сборка кладёт `set` и `skillTexts`: имена и описания скиллов из их SKILL.md, чтобы MagicPlace показал их
  до установки.

Набор из плагина Claude делает команда шлюза `duowave set-from-plugin`: она читает плагин так же, как его читает
импорт в хабе, сервер плагина становится подходящей карточкой (из `--cards` и встроенных), остальные идут в `servers`.
Плагин без лицензии с текстом она не берёт. В NOTICE набора она пишет, откуда он и что DuoWave в нём изменил.
Название и описание по-русски ставят руками, английские остаются в `locales.en`. Чужие работы в каталоге перечислены в
`THIRD_PARTY.md`.

```bash
duowave set-from-plugin <папка плагина> <папка набора> --id p-<12 hex> --cards cards.json \
  --repo anthropics/knowledge-work-plugins --path sales --commit <sha>
```

Описание скилла (`description` в начале SKILL.md) в наборе стоит одной строкой: шлюзы до 0.40.1 включительно не читают
описание на несколько строк (`description: >`). `set-from-plugin` новее 0.40.1 приводит его к одной строке сама, до неё
строки склеивают руками.

Наборы. Первые девять: скиллы плагинов Anthropic из
[knowledge-work-plugins](https://github.com/anthropics/knowledge-work-plugins), Apache-2.0, коммит `f25a35d97b8f`.
Шестая волна (23.12): «Операции», «Финансы», «Поиск по рабочим данным», «Голос бренда» (автор Tribe AI, MIT) и два набора
«Малый бизнес» оттуда же, коммит `cda82fc85302`; четыре набора «Маркетинг: …» из
[marketingskills](https://github.com/coreyhaines31/marketingskills) Кори Хейнса, MIT, коммит `52e78c716af7`; два набора
«Продукт: …» из [pm-skills](https://github.com/phuryn/pm-skills) Павла Хурина, MIT, коммит `9af7bfd0bc47`. «Дом и быт»
написан в DuoWave. Седьмая волна: «Данные», тоже из knowledge-work-plugins, коммит `cda82fc85302`.

Два набора с одним скиллом внутри не спорят: шлюз берёт первый, второй молча прячет. Поэтому имя скилла, которое уже есть в
другом наборе, меняют в наборе новом (`smb-…`, `marketing-…`, `product-…`), а общий скилл двух частей одного плагина
(`smb-shared`, `product-marketing`) везде одинаков до байта.

| id пакета | Набор | Скиллов | Работает с | Своих серверов |
|---|---|---|---|---|
| `p-47ddd6c34de5` | Продуктивность | 4 | chat, mail, calendar, notes, tasks, files | 0 |
| `p-50a170732939` | Управление продуктом | 9 | calendar, chat, search, design, mail, notes, meetings, tasks, code | 3 |
| `p-9fc5ed6e2d2a` | Маркетинг | 8 | chat, design, notes, mail, calendar, sales, code | 2 |
| `p-95b21e0b618c` | Продажи | 36 | sales, mail, calendar, chat, notes, meetings, search, tasks, files | 6 |
| `p-309c0c14ae7f` | Разработка | 10 | chat, code, tasks, notes, calendar, mail | 0 |
| `p-5642680b9e3d` | Поддержка клиентов | 5 | chat, mail, files, sales, notes, tasks, calendar | 0 |
| `p-1b794cf663fe` | Дизайн | 7 | chat, design, notes, tasks, calendar, mail, code | 0 |
| `p-9a2fbd37fe54` | Юристы | 9 | calendar, chat, files, sales, mail, tasks | 0 |
| `p-9d7e2045b14d` | Кадры | 9 | calendar, chat, mail, notes, tasks, other | 0 |
| `p-614081ab0908` | Операции | 9 | calendar, chat, mail, tasks, notes, files | 0 |
| `p-187b4fe36624` | Финансы | 8 | mail, files, chat, calendar, code, other | 0 |
| `p-f28dc2f4e323` | Поиск по рабочим данным | 5 | chat, mail, files, notes, tasks, sales, calendar | 0 |
| `p-51aad93f0349` | Голос бренда | 3 | notes, files, tasks, mail, chat, meetings, design | 0 |
| `p-4878e21e1985` | Малый бизнес: деньги и дела | 21 | sales, mail, calendar, chat, files, notes, design, tasks, other | 1 |
| `p-18ef36884e4a` | Малый бизнес: клиенты и реклама | 21 | sales, design, mail, calendar, chat, notes, tasks, meetings, files, other | 0 |
| `p-269b32f9c682` | Маркетинг: тексты и соцсети | 14 | sales, mail, design, notes, files, code | 0 |
| `p-23ba6bf4b528` | Маркетинг: сайт и поиск | 18 | sales, design, notes, code, search, tasks, other | 0 |
| `p-b893755e0bb4` | Маркетинг: реклама и рост | 12 | sales, calendar, code, chat, design, notes, other | 0 |
| `p-0047b9399c21` | Маркетинг: план и продажи | 10 | sales, mail, calendar, search, code, chat, tasks, notes, meetings, design, other | 0 |
| `p-e1a95ca13df3` | Продукт: стратегия и рынок | 38 | нет | 0 |
| `p-8cf90c15526e` | Продукт: от идеи до релиза | 44 | code | 0 |
| `p-bbb620028a11` | Дом и быт | 4 | calendar, tasks, notes, files, home, search, other | 0 |
| `p-57b2da95120c` | Данные | 10 | code, files, tasks | 0 |

## Голоса персонажей: `tools/design.py`

Голоса синтетические — по описанию, ничьи. Модель — OmniVoice в режиме voice design: описание вида
`male, elderly, low pitch` (пол, возраст, высота голоса, шёпот, акцент) → десяток вариантов одной фразы → лучший на
слух становится образцом → `clone-server/imprint.py` шлюза снимает с него снимки под каждую модель.

Нужно: шлюз рядом (`../voice-gateway-server`) с установленной моделью OmniVoice (пульт шлюза → «Модели» → «Голос»);
для снимка под CosyVoice 3 — и она; `ffmpeg` с libopus. Работает на видеокарте Мака (MPS) или NVIDIA, занимает минуты
и несколько гигабайт памяти. Запускается окружением модели — своих зависимостей у скрипта нет:

```bash
CS=../voice-gateway-server/clone-server          # или --clone-server / CLONE_SERVER
PY=$CS/runtime/omnivoice/env/bin/python

# 1. варианты: 10 штук фразы образца из voices.json → work/<id>/candidates/ (p-0123456789ab — id пакета-персонажа)
$PY tools/design.py candidates p-0123456789ab
$PY tools/design.py candidates p-0123456789ab --instruct "male, elderly, moderate pitch" --count 5   # ещё, с другим описанием
open work/p-0123456789ab/index.html              # послушать; у каждого — длина и годится ли он в образец

# 2. выбранный вариант → пакет
$PY tools/design.py adopt p-0123456789ab 7

# 3. послушать packages/p-0123456789ab/assets/samples/*.opus, собрать, закоммитить
node tools/build.mjs
```

`adopt` делает:

- снимки `imprint.py` под каждую установленную модель (`omnivoice`, `cosyvoice3`; `--engines` — выбрать самому), на
  процессоре — так вдвое меньше памяти (`--imprint-device`); образцом берётся весь вариант целиком, его слова уже
  известны — распознавание не нужно (imprint.py спрашивает их у маленького сервера слов внутри design.py);
- `assets/voices/ref.wav` — тот кусок, с которого сняты снимки, `assets/voices/<модель>.pt` — снимки;
- до трёх фраз-пробников голосом первой модели → `assets/samples/N.opus`;
- в манифесте — `voices` (файл и ревизия весов: OmniVoice — из кеша HuggingFace, CosyVoice 3 — коммит его
  репозитория), `ref` (файл и слова), `samples`; в `voices.json` — `adopted`: номер, зерно и описание варианта.

Модели, которой нет на этом компьютере, в пакете не будет — шлюз снимет снимок сам из `ref.wav`, когда она встанет.
Варианты повторяемы: у каждого своё зерно (`--seed`), разнообразие — `--temperature`, темп — `--speed`. Уже
опубликованному пакету с новым голосом — новая `version`.

## Сборка

```bash
node tools/build.mjs            # проверить пакеты и собрать dist/ — без пакетов с кодом
node tools/build.mjs --signed   # то же с приложениями и плагинами: только когда ленту подпишут (CI)
node tools/build.mjs --check    # только проверить
node tools/check.mjs            # то же, с выбором пакетов: node tools/check.mjs packages/p-0123456789ab
node tools/connection-icons.mjs --check   # знаки карточек подключений совпадают с библиотеками (нужна сеть)
```

Нужен только Node 18+ — зависимостей нет. Пакет с ошибкой не собирается, и каталог целиком тоже. Пакеты с кодом
проверяются всегда, а в ленту идут только с `--signed`: без него сборка называет каждый, что оставила за бортом. Своя
лента (`feed.config.json` с `own`) кода не несёт никогда — из своих источников шлюз его не ставит. Результат:

```
dist/
  catalog.json                       лента (схема — schemas/catalog.schema.json)
  packages/<id>-<version>.vgp        tar.gz: в корне manifest.json и файлы пакета
  packages/<id>-<version>-<платформа>.vgp   у приложения со сборками — архив под каждую платформу
  previews/<id>/<version>/image.webp картинка для галереи (папка по версии: новая версия — новый адрес)
  previews/<id>/<version>/1.opus …   фразы, если есть
  catalog/index.json                 the catalog in pages, for gateways from 0.38.0 (below)
  catalog/pages/<sha256>.json        packages with their own language's texts
  catalog/texts/<code>/<sha256>.json one language's texts of one page
  index.html, site.css, site.js      страница каталога
```

**The catalog in pages** (the gateway's `docs/plans/catalog-pages.md`). A gateway reads at most 1 MiB of a feed, and
every package carries its texts in all languages, so one `catalog.json` stops fitting. Gateways from 0.38.0
(`PAGES_GATEWAY` in `tools/check.mjs`) read `catalog/index.json` first: it names the pages and each page's texts by
language with their sha256 (schemas `catalog-index`, `catalog-page`, `catalog-texts`), and CI signs it as it signs
`catalog.json`. A gateway downloads every page and only the languages its home holds, and takes a file only when its
hash is the one the signed index names. A file's name is its hash, so a publish that adds a package changes the index
and the last page with its texts, nothing else. `catalog.json` stays for the gateways before 0.38.0 with the packages
whose `minGateway` is below it, and the build fails when it passes 1 MiB: give a new package `minGateway` 0.38.0 in
its manifest, and it goes only to the pages. The build prints each file's size against its limit. The page of the
site reads the pages too.

В ленте у каждого пакета — `sha256` и `size` архива (шлюз сверяет их до распаковки), `needs` — модели, под которые
у персонажа есть снимки (`optional: true`: без них он говорит запасным голосом), `minGateway` — с какой версии шлюза
(по умолчанию `0.1.0` — каталог вошёл в шлюз этой версии; пакет может задать свой в манифесте, если ему нужно
то, чего старый шлюз не понимает), `verified: true`. У пакета с кодом ещё `runtime`, `budget` (`memoryMb` — шлюз
сверяет его со свободной памятью колонки, `filesMb` — место его папки), `permissions` и у приложения со сборками
`platforms`; `minGateway` — не ниже 0.7.0 (Host API 2), у приложения на Node — не ниже 0.9.0 (выпуск, где появился
`runtime: node`). Адреса — относительные, от самой ленты. Архивы одинаковы от сборки к сборке; `updatedAt` —
время последнего коммита, если рабочая копия чистая (или `SOURCE_DATE_EPOCH`), иначе — время сборки.

Для MagicPlace — магазина в пульте шлюза 0.9.0 (старые шлюзы эти поля пропускают, `format` остаётся `1`):

- `faces` — лица приложения, сборка выводит их из манифеста: `widget` (карточки `contributes.panel.cards`, слот
  `desk.widgets` в манифесте или в `panel.js`), `skill` (фразы `intents` или инструменты `tools`), `window`
  (`contributes.panel.sections`), `schedule` (`contributes.schedules`). У персонажа и темы поля нет.
- `recommended: true` — у пакетов из списка `recommended` в `feed.config.json`: ряд «Рекомендуем» и шаг первого
  запуска. Рекомендует каталог, а не автор пакета; из своих источников шлюз пометку не берёт.
- `unlisted: true` — у пакетов из списка `unlisted` в `feed.config.json`: лента держит пакет скрытым (шлюз новее
  0.11.1). Он целиком в ленте и ставится, но в MagicPlace, каталоге персонажей, голосом и на странице каталога его не
  видно, пока администратор не включил в пульте скрытую возможность «Показывать скрытые пакеты» (восемь нажатий на
  «Для разработчиков»); поставленный остаётся на виду. Не вместе с `recommended` и `hidden`: `hidden` убирает пакет у
  всех и выключает поставленный. Старые шлюзы поле пропускают.
- `addedAt` — когда пакет появился в каталоге: время первого коммита его `manifest.json`. Нужна вся история git
  (в CI — `fetch-depth: 0`); без неё поля нет, и ряд «Новое» пуст.
- `downloads` — что приложение скачает само, кроме архива: `[{ id, title, mb, when }]`, `when` — `install` или
  `first-use`, переводы названий — `locales.<код>.downloads.<id>`. Берётся из такого же поля манифеста. Node шлюза
  туда не пишется: шлюз сам знает, есть ли он у него.

Рекомендовать пакет чужой ленты — своего источника, который человек добавляет по ссылке, или ленты партнёра — можно
только отсюда, из главной ленты: сама чужая лента себя не рекомендует, шлюз это поле у неё пропускает. В
`feed.config.json` — список `recommends`: адрес той ленты, `id` пакета и `sha256` его архива, который мы посмотрели
(из её `catalog.json`):

```json
{ "recommends": [{ "feed": "https://example.org/catalog.json", "id": "storyteller", "sha256": "…64 знака…" }] }
```

Сборка кладёт список в ленту полем `recommends` верхнего уровня. Шлюз метит такой пакет «рекомендуем» и «проверен»,
только если человек этот источник у себя добавил и хеш архива тот же: поменяли архив — пометки нет, пока мы не
посмотрим новый и не впишем его хеш. Код (плагин, приложение одним архивом — например YouTube демо-ленты) из чужой
ленты шлюз ставит **только так**: подписанный каталог закрепил этот самый архив, а мы прочитали его код. Новый архив
без нового хеша не ставится. Приложение со сборками под платформы закрепляется по архивам платформ: строка на архив,
`--platform` в `tools/pin.mjs`, по команде на платформу — шлюз ставит свою сборку, только если закреплён её архив
(DuoGram из store: `linux-aarch64` для колонки и `darwin-arm64` для Mac). Повтором проверка считает только тот же
архив — ту же ленту, id и `sha256`. В своей ленте (`own`) поля нет. Лента, которой
мы доверяем целиком, называется в `feeds.json` с `verified: true` — тогда её собственные `recommended` действуют сами.

Хеш руками не переписывают — строку вписывает `tools/pin.mjs`. Он скачивает ту ленту и архив пакета, сверяет хеш,
кладёт архив в `work/pins/` (что внутри — `tar -tzf`) и называет пакет, версию и чей голос у персонажа; пакет с кодом
не закрепляет. Без адреса он проверяет все закреплённые: поменялся архив в той ленте — скажет, и после просмотра
пакет закрепляют заново той же командой. Потом каталог публикуется как обычно; новый выпуск шлюза не нужен — шлюзы
берут список при следующем чтении ленты.

Адрес ленты, которую не раскрываем (демо, которое показываем лично), в открытый каталог не пишут: `--no-feed`
закрепляет пакет без него — в строке только `id` и `sha256`. Такая строка — один архив: шлюз (новее 0.11.0) метит его в
любой добавленной ленте, если хеш тот же; старые шлюзы строку пропускают. Адрес остаётся здесь, в
`work/pins/feeds.json` (не в git), — по нему `node tools/pin.mjs` проверяет и такие строки. Сам список `recommends`
открытый, поэтому id пакета закрытой ленты — только случайный, как у любого нового пакета («Правила каталога»): `p-` и
12 знаков 0–9 a–f (новый — `node -e "console.log('p-' + require('crypto').randomBytes(6).toString('hex'))"`, в той
ленте папка пакета зовётся так же). Строку без адреса с говорящим id не впишет `pin.mjs` и не пропустит проверка
сборки — даже старый читаемый id из списка до миграции.

```bash
node tools/pin.mjs https://example.org/catalog.json storyteller            # закрепить (или обновить хеш)
node tools/pin.mjs --no-feed https://example.org/d-…/catalog.json p-0123456789ab  # без адреса ленты в каталоге
node tools/pin.mjs --platform linux-aarch64 https://store.duowave.app/catalog.json p-045b69c5df81  # сборка колонки
node tools/pin.mjs --platform darwin-arm64 https://store.duowave.app/catalog.json p-045b69c5df81   # сборка Mac
node tools/pin.mjs                                                         # закреплённые: тот ли архив сейчас
node tools/pin.mjs --remove https://example.org/catalog.json storyteller   # убрать (все строки пакета)
```

## Probing the published catalog

`node tools/probe.mjs` meets the live site the way a hub does, without signing in anywhere and without changing
anything: both signatures (pages and the old catalog.json) against `packages.pub`, the old catalog.json's size against
the 1 MiB a gateway reads and its archives against the pages', every archive of the main catalog, its extra feeds and
the pinned feeds downloaded and its sha256 compared, every preview asked for, and each connection's server asked one
plain MCP `initialize` with no key: an OAuth server must refuse with 401 and publish where to sign in and how the hub
gets a client (registration, client document, or the card's own key); a key server must answer at all; a server with
no sign-in must answer `initialize`; a program card's npm or PyPI version must exist. About a minute.

```sh
node tools/probe.mjs                     # everything; exit 1 when anything failed
node tools/probe.mjs --quick --no-servers  # archives' sizes only
node tools/probe.mjs --only linear       # some packages
node tools/probe.mjs --json work/probe.json
```

The report decides nothing: a failed card is hidden by hand (`unlisted` in feed.config.json). Run it before handing a
batch over and before a release.

## Посмотреть локально

```bash
node tools/build.mjs
python3 -m http.server 8780 --bind 127.0.0.1 -d dist
# http://127.0.0.1:8780/
```

Из файла (`file://`) страница ленту не прочтёт — нужен веб-сервер. Страница ничего не грузит извне; адрес шлюза для
кнопки «Установить в свой шлюз» спрашивает один раз и хранит только в этом браузере (по умолчанию
`http://localhost`). Кнопка ведёт в пульт: `<адрес шлюза>/panel/#/mind/characters/<id>?install` — пульт откроет
карточку персонажа и окно установки (ссылки внутрь пульта — этап 5 плана персонажей).

## Шлюз и этот каталог

Шлюз берёт ленту по ссылке, вшитой при сборке выпуска (`DUOWAVE_PACKAGES_FEED`), или из `.env`:

```bash
PACKAGES_FEED_URL=http://127.0.0.1:8780/catalog.json   # свой каталог — для проверки локальной сборки
PACKAGES_FEED_URL=off                                  # не ходить в сеть за каталогом
```

Адрес — HTTPS; HTTP — только `localhost` и `127.0.0.1` (для разработки). Архивы и превью шлюз берёт только с того же
источника, что и лента (схема, хост, порт), — поэтому всё лежит рядом. Чтение каталога и установка в шлюзе — этап 2
плана персонажей.

## Публикация (ещё не сделана)

Пока каталог только локальный. Когда владелец решит:

1. Отдельный открытый репозиторий `duowave-packages` на GitHub, ветка `main`.
2. GitHub Pages из Actions (Settings → Pages → Source: GitHub Actions) и файл `.github/workflows/pages.yml`:

   ```yaml
   name: pages
   on:
     push:
       branches: [main]
   permissions:
     contents: read
     pages: write
     id-token: write
   concurrency:
     group: pages
     cancel-in-progress: true
   jobs:
     build:
       runs-on: ubuntu-latest
       steps:
         - uses: actions/checkout@v4
         - uses: actions/setup-node@v4
           with:
             node-version: 22
         - run: node tools/build.mjs
         - uses: actions/upload-pages-artifact@v3
           with:
             path: dist
     deploy:
       needs: build
       runs-on: ubuntu-latest
       environment:
         name: github-pages
         url: ${{ steps.deployment.outputs.page_url }}
       steps:
         - id: deployment
           uses: actions/deploy-pages@v4
   ```

3. Свой домен: Settings → Pages → Custom domain — `packages.duowave.app`, затем Enforce HTTPS. В DNS duowave.app —
   запись `CNAME packages → <владелец>.github.io`.
4. Адрес ленты — **`https://packages.duowave.app/catalog.json`**, навсегда: он вшит в выпуски шлюза, и колонки, которые
   не обновились, ходят по нему. Если каталог когда-нибудь переедет, старый адрес должен отдавать 301 с тем же путём,
   а ссылки в `catalog.json` — оставаться относительными (их проверяют «с того же адреса»). Вшивается он при
   сборке выпуска шлюза: `DUOWAVE_PACKAGES_FEED` в `.github/workflows/release.yml`.

## Два источника пакетов: сообщества и наши (на будущее)

Решено 11.11.2026, пока ничего из этого не сделано. Шлюз знает **один** вшитый адрес ленты, и он не меняется: два
источника складываются в одну ленту, а не в две ссылки.

- **Сообщество** — этот открытый репозиторий: пакеты приходят pull request'ами, мы проверяем и принимаем.
- **Наши** — отдельный закрытый репозиторий, когда в нём появятся пакеты. Сборка каталога берёт пакеты из обоих и
  выкладывает **одну** ленту и все архивы на `packages.duowave.app`. Шлюз при этом не меняется.
- Закрытым у «наших» остаются только исходники и работа над пакетом: опубликованный архив может скачать любой —
  шлюзу его нужно скачать без входа.
- В ленте у пакета можно будет пометить, чей он (например, поле `publisher`: DuoWave или сообщество), чтобы пульт
  показывал это человеку. Шлюз пропускает незнакомые поля ленты, так что старые выпуски это не ломает.

Что соблюдать уже сейчас, чтобы потом ничего не переделывать:

- **`id` пакетов — один на оба источника.** Два разных пакета с одним `id` шлюз не различит. Перед приёмом пакета
  проверять, что `id` не занят и не зарезервирован под наш.
- **`format: 1` в ленте не менять.** Шлюз читает только `format: 1`: лента другого формата у старых выпусков
  перестанет открываться целиком. Новое — только новыми необязательными полями.
- **Все архивы и превью — на том же адресе, что и лента** (`packages.duowave.app`). Шлюз не скачает их с другого
  хоста; чтобы разрешить другой хост, нужна доработка шлюза, и старые выпуски её не получат.
- **Код — только после подписи (этап 8)**, неважно, наш пакет или чужой.

Если понадобится отдельная лента (другой хост, другой владелец), в главную ленту добавляется необязательное поле со
ссылками на дополнительные ленты. Новые выпуски шлюза пойдут и туда, старые его пропустят и останутся с главной.
Вшитый адрес при этом не меняется.

**Закрытые и платные пакеты**, которые ставит не каждый, — отдельная задача, её пока не закладываем. Для них нужны
учётные записи и проверка доступа (шлюз представляется, сервер решает, отдать ли архив), а это пересекается с будущими
`my.` и `auth.`. Шлюз под это дорабатывается в любом случае, поэтому заранее угадывать формат смысла нет.

## Правила каталога

- **Голоса — только синтетические** (`voiceOrigin: "synthetic"`, голос по описанию — ничей) **или дикторов с
  письменным согласием** (`"consent"`; само согласие передаётся нам отдельно и в репозиторий не кладётся). Клонов
  реальных людей — актёров, знаменитостей, персонажей фильмов — в каталоге нет и не будет. Записей чужих голосов в
  репозитории нет.
- **Своя графика и свои персонажи**: никаких чужих героев, логотипов и отсылок к фильмам.
- **Без Яндекса и Алисы** — ни в промтах, ни в описаниях, ни на картинках, ни на сайте. Имя слова-активации шлюз
  подставляет сам. Проверка сборки ищет эти названия в текстах пакета.
- **Код — только в подписанной ленте.** Приложения и плагины сборка кладёт в ленту только с `--signed`, а CI зовёт её
  так, только когда подпишет `catalog.json` (ниже, «Подпись»). Код проходит нашу проверку, как персонажи, — pull
  request (выше, «Приложения»).
- **Всё — через pull request и нашу проверку.** Смотрим промт внимательно: у «Мозга» шлюза есть инструменты (умный
  дом, MCP), и подложить через персонажа можно только промт. Слушаем голос, смотрим картинку. Принятое в `main`
  попадает в ленту с `verified: true`; пакеты не из нашего каталога пульт помечает «не из каталога».
- **id пакета — случайный**: `p-` и 12 знаков 0–9 a–f, у каждого пакета — персонажа, приложения, плагина, темы,
  карточки агента, в открытой ленте и в закрытой (владелец 20.11.2026). id ничего о пакете не говорит: имя —
  в `title`, переводы — в `locales`. Говорящий id выдаёт, что в закрытой ленте, и может совпасть с похожим чужим
  пакетом. Новый id — `node -e "console.log('p-' + require('crypto').randomBytes(6).toString('hex'))"` (перед тем
  убедитесь, что такого нет здесь, в закрытой ленте и в `packages/` шлюза); папка `packages/<id>/` и `art/<id>.svg` —
  под ним же. Проверка сборки отказывает пакету с читаемым id. Пакеты, появившиеся до правила, переименованы в тот же
  день — таблица «было → стало» в `docs/plans/random-package-ids.md` шлюза; людей с ними ещё не было, переносить
  было нечего.
- **Изменили пакет — поднимите `version`.** Шлюз предлагает обновление по версии и перед обновлением показывает, что
  поменялось в характере.
- **Лицензия пакетов — CC BY-NC 4.0, некоммерчески** (поле `license` в манифесте и в ленте): веса OmniVoice — CC BY-NC
  4.0, у CosyVoice 3 — «для академических целей».
- **Автор пакета сообщества** — поле `author`: имя строкой или `{ "name", "url" }`, имя до 80 знаков, страница только
  https. Лента несёт его как `{name, url?}`, карточка на сайте и в пульте пишет «Автор» со ссылкой. Наши пакеты его не
  называют. Шлюзы до поддержки поля его просто не замечают.

## Где что работает — `reach.json`

Для «Выхода в интернет» шлюза (приложение «VPN»): из каких стран сервис не работает. `services` — поставщики «Мозга»,
слуха и голоса, MCP-инструменты и Алиса по id (`provider:openai`, `system:alice`) с их адресами (`hosts`) — уходят
файлом `dist/reach.json` рядом с лентой; `apps` — по id пакета — ложатся в запись пакета ленты полем `reach`. Только
`blocked` (откуда не работает) или `only` (откуда только), коды стран ISO, без слов. Сверяем руками раз в месяц и по
жалобам, `updatedAt` — дата сверки. Подписывается тем же ключом, что лента:
`scripts/sign-catalog.sh dist/reach.json` (шлюз с ключами без подписи файл не берёт — работает на своей копии).

## Speech language packs — `site/packs`

The words a gateway hears and says in each language (the gateway's docs/plans/multilingual-speech.md): four kinds,
`commands`, `talk`, `sense` and `thinking`, one file per language, and `packs/index.json` with each pack's version,
format, status and sha256. They are not written here: the gateway's `node scripts/packs/bundle-language.mjs <this
repository>/site` writes `site/packs/` from its `gateway/locales/`, and the build puts it in `dist/packs/`. `pages.yml`
signs `dist/packs/index.json` with the catalog's key. A gateway takes a pack only when that signature holds against
`packages.pub` and the pack's hash is the one the index names, and only a newer version than the one it has. Russian
and English are also built into the gateway; the other languages come only from here, as drafts written by a model
until someone who speaks the language checks them.

## Установка на колонку одной командой — `station.sh`

Сайт держит и файлы установки DuoWave прямо с колонки. Человек зашёл на колонку по SSH и вводит там
`wget -qO- http://get.duowave.app/station.sh | sh` (скрипт шлюза `station-client/station.sh`). Адрес по HTTP: в
busybox колонки нет TLS. Сам сайт остаётся только по HTTPS («Enforce HTTPS» включён), а по HTTP эти файлы отдаёт
`get.duowave.app`: Cloudflare Worker, который берёт с сайта только `/station.sh` и `/station/…`, а на остальное
отвечает 404 (шлюз, `scripts/release/cloudflare`).

`tools/station.sh dist` (шаг в `pages.yml`) берёт из последнего выпуска шлюза `station.sh` и сборку для колонки и
кладёт их в `dist/station.sh` и `dist/station/<версия>/`, только если подпись сборки сходится с ключами
`gateway-updates.pub` (копия `gateway/updates.pub` шлюза), а версия и SHA-256 совпадают с теми, что выпуск вписал в
скрипт. Выпуск без `station.sh` пропускается с предупреждением.

После каждого опубликованного выпуска шлюза: Actions → pages → Run workflow, чтобы сайт взял новый скрипт. Новый ключ
обновлений шлюза (смена ключа) — сюда же, в `gateway-updates.pub`.

## Подпись

Ленту подписывает CI этого репозитория (`.github/workflows/pages.yml`, сервера по-прежнему нет): с ключом каталога в
секретах репозитория (`PACKAGES_SECRET_KEY` — файл секретного ключа minisign, `PACKAGES_KEY_PASSWORD` — его пароль)
он собирает ленту с `--signed`, кладёт рядом `catalog.json.minisig` и сверяет подпись с `packages.pub`. В
`packages.pub` — открытые ключи каталога, те же, что встроены в каждый выпуск шлюза (`gateway/packages.pub`):
выпускной и запасной, который хранится офлайн на день, когда выпускной потерян или утёк. Подпись любым из них годится —
и здесь, и в шлюзе, поэтому переход на запасной — это смена секретов, а не нового шлюза. Ключ каталога — свой,
отдельно от ключа выпусков шлюза.

Подпись не сошлась ни с одним ключом — сборка падает и прежняя лента остаётся. Секретов нет — лента собирается без
пакетов с кодом и без подписи, с предупреждением в журнале CI; персонажи и темы ставятся и из неё. Целостность архивов
— как и прежде, через `sha256` и `size` в ленте, а их саму держит подпись. Формат ленты и архивов от подписи не
меняется.

## Лицензия

Содержимое каталога — CC BY-NC 4.0, подробнее — [LICENSE](LICENSE).
