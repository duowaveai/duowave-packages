# Радио Garden

Отдельный пакет для Radio Garden: станции голосом и в окне пульта. Встроенное «Радио» на Radio Garden не
опирается — это неофициальный API, и пакет ставит только тот, кому он нужен.

## Что делает

- «Включи радио» — Popular: популярные станции страны выбранного города.
- «Включи местное радио» — Local: сначала то же популярное, затем станции рядом с городом (без повторов).
- «Включи радио <название>» — поиск станции по имени через `/api/search` Radio Garden.
- Помнит последнюю волну и продолжает её; молчащую станцию помечает и играет следующую.
- Окно «Радио Garden»: город, режим, продолжение последней волны и список станций.
- Карточка на столе пульта: что играет и что есть в списке.

## Настройки

- `place` — город или `широта, долгота`. Пусто — город из «Настройки» → «Подключения» → «Погода».
- `gardenMode` — `popular` (по умолчанию) или `local` (сначала популярное, затем рядом).
- `resume` — продолжать последнюю волну (по умолчанию включено).

## Права

- `net:radio.garden` — API и потоки Radio Garden.
- `call:system/home` — город из настроек погоды, если своё поле пустое.

## API (неофициальный, проверено 13.12.2026)

- `GET /api/search?q=<город>` — города и станции; для города берётся первый `place` в выдаче (она отсортирована
  по совпадению), `page.url = /visit/<slug>/<placeId>`. Уточнение через запятую сохраняется: «Varna, Russia».
- `GET /api/ara/content/page/<placeId>` — страница города; `content[].items[].page.country.id` даёт страну.
- `GET /api/ara/content/page/<countryId>` — первый список — `Popular Stations`.
- `GET /api/ara/content/page/<placeId>/channels` — Local, станции рядом.
- `GET /api/ara/content/page/<placeId>/popular` — городской Popular, запасной путь.
- `GET /api/ara/content/listen/<channelId>/channel.mp3` — поток, 302 на станцию.

JSON отдаётся только браузерному `User-Agent`; с `curl/8.x` — 403. Поток, наоборот, отдаётся `duowave-radio/1.0`
или `duowave/<версия>`; поэтому JSON-запросы пакета идут с браузерным UA, а поток забирает плеер шлюза со своим.

## Кэш в `host.kv`

- `rg:place:<город>` — найденный город, 7 дней.
- `rg:list:<режим>:<placeId>` — список станций, 1 час.
- `broken:<id>` — молчащая станция, 7 дней.
- `last`, `queue:<устройство>`, `now` — последняя волна, очередь и что играет.

## Проверка

- `node --check backend.js`, `node --check panel.js`.
- `node tools/check.mjs packages/<id>` и `node tools/build.mjs --check` в каталоге.
- Node-стенд с живым API (13.12.2026), 25 крупных городов: Orenburg, Chelyabinsk, Yekaterinburg, Ufa, Samara,
  Saratov, Kurgan, Tyumen, Perm, Kazan, Nizhny Novgorod, Moscow, Saint Petersburg, Novosibirsk, Krasnoyarsk,
  Rostov-on-Don, Voronezh, Volgograd, Krasnodar, Izhevsk, Omsk, Tolyatti, Sochi, Kaliningrad, Vladivostok.
  Popular — 40 в списке и 30 в окне; Local — 41–80 позиций (популярное страны + станции рядом), очередь 20.
  У Оренбурга Local 48 (12 популярных + 8 рядом), у Yekaterinburg 50 (10 + 10), у Moscow 80 (в очередь — 10 + 10).
- Поиск станции по имени, панель и карточка — на том же стенде; молчание — следующая станция.
  Это проверка кода и API, не запущенного шлюза.

## Ограничения

- API неофициальный: может измениться или закрыться; Cloudflare уже требует браузерный UA.
- Названия городов и стран Radio Garden отдаёт по-английски (`Orenburg`, `Russia`); пакет не переводит их.
- Неоднозначные названия Garden может отнести к другой стране: `Varna` — Болгария, российская — `Varna, Russia`.
  Уточнение через запятую сохраняется и ищется первым.
