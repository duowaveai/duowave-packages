// «Лента» на главном экране (docs/plans/feed.md): виджет стола прямо под колонкой (`under`), его можно передвинуть.
// Вид — по макету «Лента — макет экранов» (язык DuoWave: белые карточки с тонкой линией, лаймовое главное действие,
// чёрное второе, крупные лёгкие заголовки Inter Tight) на токенах темы пульта — светлой и тёмной.
//
// Пока лента не начата — знакомство одним экраном: история, голос, как снимать, кто пишет, память и все «да» одним
// листом, — и «Начать». Потом — лента: сериалы, ролик 9:16 с меткой «Ваш выбор», развилка, «Нравится» / «Не нравится»
// с причинами, «Далее» с ценой и поле команд — те же слова, что колонке («Лента, дальше»). Пока серия снимается —
// процесс создания: первая серия — светлая карточка с «Миром сериала» и шагами, следующая — тёмная панель с кадром
// прошлой серии и теми же шагами (сценарий → голос → картинка → проверка). Отправка идёт своей дорожкой рядом.
//
// Ролики и кадры окно играет из папки приложения (useMedia — движок показа шлюза: перемотка, ключ за «Ленту»), во весь
// экран открывает просмотрщиком пульта (openMedia) с той же секунды, ход работы видит задачами шлюза (useTask),
// отправляет через пульт (share), записывает свой голос через пульт (record). Само окно в сеть не ходит.
import { h } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { Switch, ask, askRights, definePlugin, icons, openMedia, record, rights, share, t, useApi, useLocale, useMedia, usePanelState, useTask } from "@duowave/panel-sdk";

const ID = "p-8711b037a2db"; // id пакета — случайный (README, «Правила каталога»)

// Тексты окна на языке пульта (docs/plans/i18n.md): берутся при рисовании — tx(ключ, параметры); useLocale в корне
// окна перерисовывает их, когда человек сменил язык. Чего нет на языке пульта — по-английски, затем по-русски. Не здесь
// — данные: слова для движка (api.call), заголовки задач (TASKS) и ASKING; тексты движка показываются как пришли.
const T = {
  ru: {
    appTitle: "Лента",
    // Долгие задачи, пока идут (TASKS)
    taskShooting: "Снимается серия",
    taskShareFile: "Готовим файл к отправке",
    taskCard: "Рисуем карточку",
    taskRevoice: "Переозвучиваем",
    taskOwnVoice: "Ставим вашу запись",
    taskTelegram: "Публикуем в Telegram",
    taskWatch: "Готовим ссылку",
    // Примеры команд в поле
    hint1: "дальше",
    hint2: "мрачнее и короче",
    hint3: "первый",
    hint4: "не нравится, скучно",
    hint5: "про кота-детектива",
    // Общее
    sizeMb: "{n} МБ",
    sizeGb: "{n} ГБ",
    percent: "{n} %",
    seconds: "{n} с",
    priceCredits: "≈ 700 кредитов",
    priceFree: "бесплатно",
    timeDirector: "10–25 мин",
    timeUsual: "≈ 2 мин",
    busyWait: "Сейчас идёт: {what}. Дождитесь — или нажмите «Отменить».",
    afterAllow: "покажу после «Разрешить»",
    allow: "Разрешить",
    connect: "Подключить",
    cloud: "облако",
    inCloud: "в облаке",
    back: "Назад",
    cancel: "Отменить",
    cancelling: "Отменяю…",
    close: "Закрыть",
    done: "Готово",
    episodeOf: "«{title}», серия {n}",
    episodeN: "Серия {n}",
    modeDirector: "режиссёр",
    modeUsual: "обычный режим",
    howToShoot: "Как снимать",
    whoWrites: "Кто пишет сценарий",
    memoryToggle: "учитывать интересы из памяти дома",
    newSeries: "Новый сериал",
    shootFirst: "Снять первую серию",
    settingsTitle: "Настройки «Ленты»",
    rightsTitle: "«Ленте» нужно ваше «да»",
    // Модель
    modelNone: "моделей пока нет — серию писать некому",
    modelAria: "Модель, которая пишет серии",
    modelSmart: "Как у «Мозга»: «Умная»",
    modelFast: "«Быстрая» «Мозга»",
    modelGone: "{model} — нет среди подключённых",
    // Голоса
    voiceNone: "Голосов на компьютере пока нет",
    voiceAdd: "Установить голос",
    voiceKeyHint: "Там же — ключ ElevenLabs («Облачные голоса»): голоса из облака без сервера голоса, серия — около 650 знаков тарифа.",
    voiceGone: "«{name}» на этом компьютере нет — выберите голос",
    voiceOnComputer: "на компьютере",
    voicePublish: "можно публиковать",
    voiceSelfOnly: "только для себя",
    voiceMore: { one: "Ещё {count} голос", few: "Ещё {count} голоса", many: "Ещё {count} голосов" },
    // Как снимать
    modeDataTitle: "Обычно",
    modeDataText: "Готовые облики и декорации, серия — за пару минут.",
    modeDataMeta: "пишет ваш «Мозг» · шесть обликов",
    modeDirectorTitle: "Режиссёр",
    modeDirectorText: "Модель рисует каждую серию кодом: свои декорации, свет, камера.",
    modeDirectorMeta: "10–25 мин · нужна сильная модель",
    modeDirectorBadge: "картинка богаче",
    // Знакомство
    storyLabel: "О чём история",
    storyLanguage: "Язык истории",
    storyMore: "Ещё три",
    storyOwnPlaceholder: "Или своя завязка: «про кота, который ищет дом»",
    storyOwnAria: "Своя завязка",
    setupNeedYes: "без «да» «Лента» не сможет писать и озвучивать",
    setupLabel: "Лента · знакомство",
    setupTitle: "Ваш первый сериал",
    setupLead: "Мини-сериалы, которые снимает ваш компьютер: вы выбираете развилку — история идёт дальше.",
    setupVoice: "Чей голос рассказывает",
    setupNoModel: "Без модели серию не написать: подключите её — «Подключить» выше.",
    setupBusy: "Сейчас идёт: {what}. Новый сериал начнётся после неё.",
    setupStarting: "Начинаю…",
    setupStart: "Начать",
    setupVoiceHint: "Голосом: «Лента, начни» · «Лента, история про…» · «Лента, режиссёр»",
    // Шаги съёмки
    stepScriptDirector: "Режиссёр пишет серию",
    stepScript: "Сценарий",
    stepScriptDoneNext: "учёл ваш выбор и оценки",
    stepScriptDoneFirst: "реплики и развилка",
    stepVoice: "Голос",
    stepVoiceBy: "читает {name}",
    stepVoiceDone: "реплики озвучены",
    stepRender: "Рендер",
    stepPicture: "Картинка",
    stepPictureDone: "кадры готовы",
    stepCheck: "Проверка",
    stepCheckWhat: "длина, звук, кадр",
    // Первая серия
    buildingLabel: "Лента · первая серия",
    buildingTitle: "Снимаю «{title}», серию 1",
    buildingSeries: "сериал",
    buildingWorld: "Мир сериала",
    buildingWorldPending: "Модель придумывает мир…",
    buildingAway: "Можно заниматься своим — серия появится здесь, колонка скажет, когда готово.",
    buildingHere: "собирает этот компьютер",
    buildingVoice: "голос — {name}",
    // Следующая серия
    nextFork: "обе ветки серии {n}",
    nextPicked: "выбрали {mark} {title}",
    nextLiked: "нравится",
    nextDisliked: "не нравится",
    nextPrevious: "прошлая серия",
    nextTitleDirector: "Режиссёр снимает следующую серию",
    nextTitle: "Снимаю следующую серию",
    nextElapsed: "идёт {time}",
    nextUsualDirector: "обычно 10–25 мин",
    nextUsual: "обычно 1,5–2 мин",
    // Плеер
    playerArchived: "Ролик удалён: хранится только текст",
    playerNone: "Ролика нет",
    playerMine: "ВАШ ВЫБОР",
    playerFull: "Во весь экран",
    // Отправка
    shareLine: "Реплика {n} из {total}",
    shareTitle: "Поделиться серией {n}",
    shareWhat: "Что отправить",
    shareVideo: "Ролик",
    shareCard: "Карточка",
    shareVideoTitle: "Копия ролика для отправки",
    shareCardTitle: "Карточка серии",
    shareVideoSub: "«{title}», серия {n} · 720p, пройдёт и в Telegram",
    shareCardSub: "Одна картинка 1080×1920: кадр развилки, название, ДиВи",
    shareSelfOnly: "Голос «{name}» — только для себя ({license}): для роликов с монетизацией он не подходит. Отправить можно — решать вам.",
    shareThisVoice: "этот",
    shareNoLicense: "лицензия не выяснена",
    shareRevoice: "Переозвучить: {name}",
    shareOwnVoice: "Своим голосом",
    shareAsIs: "Отправить как есть",
    sharePrepareVideo: "Приготовить ролик",
    sharePrepareCard: "Приготовить карточку",
    sharePrepareThen: "потом — куда отправить",
    shareTelegram: "В Telegram-канал",
    shareWatch: "Ссылка «смотри и выбирай»",
    shareBusy: "Сейчас идёт: {what} — отправить можно после неё.",
    shareWatchExists: "Ссылка уже есть: адрес шлюза + {path}",
    // ElevenLabs
    elevenNoKey: "ключа ElevenLabs в шлюзе пока нет",
    elevenNoAnswer: "ElevenLabs не ответил: {problem}",
    elevenOn: "ElevenLabs подключён",
    elevenVoices: { one: "{count} голос — в списке выше", few: "{count} голоса — в списке выше", many: "{count} голосов — в списке выше" },
    elevenLoading: "загружаю голоса…",
    elevenLeft: {
      one: "Остался {left} знак из {limit} · серия — около 650",
      few: "Осталось {left} знака из {limit} · серия — около 650",
      many: "Осталось {left} знаков из {limit} · серия — около 650",
    },
    elevenAbout: " — голоса по вашему ключу, без сервера голоса на компьютере. Серия — около 650 знаков тарифа.",
    elevenWhere: "Ключ хранит шлюз, «Лента» его не видит: вставьте его в пульте — «Персонаж» → «Голос» → «Облачные голоса».",
    elevenOpenVoice: "Открыть «Голос»",
    elevenChecking: "Проверяю…",
    elevenCheck: "Проверить",
    // Голоса сериала
    castGone: "{name} — нет сейчас",
    castSelf: "для себя",
    castTitle: "Голоса сериала «{title}»",
    castNarrator: "Рассказчик",
    castSecond: "Второй голос",
    castSecondAuto: "пара рассказчику",
    castCharacter: "«{name}»",
    castByNarrator: "рассказчик",
    castFromNext: "Со следующей серии; готовые серии — «Переозвучить».",
    castNone: "Персонажей с голосами модель подбирает в первой серии; можно и словами: «Лента, голос рации Адам».",
    // Настройки
    settingsForgetAllQ: "Забыть всё о вкусе?",
    settingsForgetWishesQ: "Забыть пожелания?",
    settingsForgetRatingsQ: "Забыть оценки?",
    settingsForgetText: "Вернуть нельзя: лента начнёт подбирать заново.",
    settingsForget: "Забыть",
    settingsVoice: "Голос",
    settingsMemory: "Память",
    settingsMemoryCloud: "модель в облаке: интересы уйдут туда вместе с просьбой",
    settingsAhead: "Заранее",
    settingsAheadText: "снимать следующую сразу после выбора",
    settingsNight: "К утру",
    settingsNightText: "ночью снять серию, если развилка выбрана",
    settingsKeep: "Хранить",
    settingsKeepAria: "Сколько серий хранить роликами",
    settingsKeepText: { one: "серию роликами · сейчас {size}", few: "серии роликами · сейчас {size}", many: "серий роликами · сейчас {size}" },
    settingsTaste: "Что лента о вас знает",
    settingsTasteNone: "Пока ничего: оцените пару серий.",
    settingsForgetRatings: "Забыть оценки",
    settingsForgetWishes: "Забыть пожелания",
    settingsForgetAll: "Забыть всё",
    settingsTasteWhere: "Хранится в папке «Ленты», в память DuoWave не попадает, пока вы не включите это сами.",
    settingsSpent: {
      one: "Потрачено: ~{credits} кредит ElevenLabs · токенов модели {tokensIn} → {tokensOut}",
      few: "Потрачено: ~{credits} кредита ElevenLabs · токенов модели {tokensIn} → {tokensOut}",
      many: "Потрачено: ~{credits} кредитов ElevenLabs · токенов модели {tokensIn} → {tokensOut}",
    },
    settingsNewStory: "Новая история",
    // Лента
    feedDoneTelegram: "Опубликовано в Telegram: {to}",
    feedDoneWatch: "Ссылка «смотри и выбирай»: адрес шлюза + {path} — 30 дней; голоса придут сюда.",
    feedSeries: "Сериалы",
    feedFailed: "{title}: не получилось — {error}",
    feedInterrupted: "{title}: прервалась — {error}",
    feedRestarted: "шлюз перезапустился",
    feedSilent: "немой черновик",
    feedVoiceIt: "Озвучить",
    feedFork: "Развилка — угадайте верный вариант",
    feedYourChoice: "Ваш выбор",
    feedVotes: "Голоса по ссылке: ① {a} · ② {b}",
    feedLike: "Нравится",
    feedDislike: "Не нравится",
    feedWhatsWrong: "Что не так",
    feedPrev: "Прошлая серия",
    feedNext: "Следующая серия",
    feedPosition: "{n} из {total}",
    feedEmpty: "Серий пока нет: «Снять первую серию» — и через пару минут она будет здесь.",
    feedSeasonEnd: "Сезон окончен",
    feedGuessed: "угадано {right} из {total}",
    feedSeason2: "Второй сезон",
    feedSeason2Sub: "Тот же мир и облик, новая загадка.",
    feedOtherStory: "Другая история",
    feedOtherStorySub: "Три новых варианта — по вашему вкусу.",
    feedAsk: "Напишите или скажите колонке: «Лента, {hint}»",
    feedAskAria: "Команда или пожелание «Ленте»",
    feedSend: "Отправить",
    feedShare: "Поделиться",
    feedGo: "Далее",
    feedShooting: "снимается",
    feedChooseFirst: "сначала выбор",
    feedOpenFull: "Открыть во весь экран",
    feedCapShooting: "Колонка скажет, когда серия будет готова.",
    feedCapWaiting: "Угадайте вариант, оцените серию — и жмите «Далее». Сама лента дальше не идёт.",
    feedCapChosen: "Серия {n} покажет обе ветки — узнаете, угадали ли.",
    feedCapWish: "Пожелание к следующей серии — в поле выше.",
    feedNoAnswer: "«Лента» не отвечает: {problem}",
  },
  en: {
    appTitle: "Feed",
    // Long tasks while they run (TASKS)
    taskShooting: "Shooting an episode",
    taskShareFile: "Preparing the file to send",
    taskCard: "Drawing the card",
    taskRevoice: "Re-voicing",
    taskOwnVoice: "Adding your recording",
    taskTelegram: "Publishing to Telegram",
    taskWatch: "Preparing the link",
    // Command examples in the field
    hint1: "next",
    hint2: "darker and shorter",
    hint3: "first",
    hint4: "don't like it, boring",
    hint5: "about a detective cat",
    // Common
    sizeMb: "{n} MB",
    sizeGb: "{n} GB",
    percent: "{n}%",
    seconds: "{n} s",
    priceCredits: "≈ 700 credits",
    priceFree: "free",
    timeDirector: "10–25 min",
    timeUsual: "≈ 2 min",
    busyWait: "Now running: {what}. Wait for it — or press “Cancel”.",
    afterAllow: "shown after “Allow”",
    allow: "Allow",
    connect: "Connect",
    cloud: "cloud",
    inCloud: "in the cloud",
    back: "Back",
    cancel: "Cancel",
    cancelling: "Cancelling…",
    close: "Close",
    done: "Done",
    episodeOf: "“{title}”, episode {n}",
    episodeN: "Episode {n}",
    modeDirector: "director",
    modeUsual: "normal mode",
    howToShoot: "How to shoot",
    whoWrites: "Who writes the script",
    memoryToggle: "use interests from the home memory",
    newSeries: "New series",
    shootFirst: "Shoot the first episode",
    settingsTitle: "“Feed” settings",
    rightsTitle: "“Feed” needs your “yes”",
    // Model
    modelNone: "no models yet — nobody to write the episode",
    modelAria: "The model that writes the episodes",
    modelSmart: "Same as “Brain”: “Smart”",
    modelFast: "“Fast” from “Brain”",
    modelGone: "{model} — not connected",
    // Voices
    voiceNone: "No voices on this computer yet",
    voiceAdd: "Add a voice",
    voiceKeyHint: "The ElevenLabs key is there too (“Cloud voices”): voices from the cloud without a voice server, about 650 plan characters per episode.",
    voiceGone: "“{name}” isn't on this computer — choose a voice",
    voiceOnComputer: "on this computer",
    voicePublish: "OK to publish",
    voiceSelfOnly: "for yourself only",
    voiceMore: { one: "{count} more voice", other: "{count} more voices" },
    // How to shoot
    modeDataTitle: "Normal",
    modeDataText: "Ready-made looks and sets, an episode in a couple of minutes.",
    modeDataMeta: "written by your “Brain” · six looks",
    modeDirectorTitle: "Director",
    modeDirectorText: "The model draws each episode in code: its own sets, light, camera.",
    modeDirectorMeta: "10–25 min · needs a strong model",
    modeDirectorBadge: "richer picture",
    // Getting started
    storyLabel: "What the story is about",
    storyLanguage: "Story language",
    storyMore: "Three more",
    storyOwnPlaceholder: "Or your own premise: “about a cat looking for a home”",
    storyOwnAria: "Your own premise",
    setupNeedYes: "without your “yes”, “Feed” can't write or voice episodes",
    setupLabel: "Feed · getting started",
    setupTitle: "Your first series",
    setupLead: "Mini-series shot by your computer: you choose at the fork — and the story goes on.",
    setupVoice: "Whose voice tells the story",
    setupNoModel: "An episode can't be written without a model: connect one — “Connect” above.",
    setupBusy: "Now running: {what}. The new series will start after it.",
    setupStarting: "Starting…",
    setupStart: "Start",
    setupVoiceHint: "By voice: “Feed, start” · “Feed, a story about…” · “Feed, director”",
    // Shooting steps
    stepScriptDirector: "The director writes the episode",
    stepScript: "Script",
    stepScriptDoneNext: "with your choice and ratings",
    stepScriptDoneFirst: "lines and the fork",
    stepVoice: "Voice",
    stepVoiceBy: "read by {name}",
    stepVoiceDone: "lines voiced",
    stepRender: "Render",
    stepPicture: "Picture",
    stepPictureDone: "frames ready",
    stepCheck: "Check",
    stepCheckWhat: "length, sound, frame",
    // First episode
    buildingLabel: "Feed · first episode",
    buildingTitle: "Shooting “{title}”, episode 1",
    buildingSeries: "series",
    buildingWorld: "The world of the series",
    buildingWorldPending: "The model is making up the world…",
    buildingAway: "You can do other things — the episode will appear here, and the speaker will say when it's ready.",
    buildingHere: "made on this computer",
    buildingVoice: "voice — {name}",
    // Next episode
    nextFork: "both branches of episode {n}",
    nextPicked: "you chose {mark} {title}",
    nextLiked: "liked",
    nextDisliked: "disliked",
    nextPrevious: "previous episode",
    nextTitleDirector: "The director is shooting the next episode",
    nextTitle: "Shooting the next episode",
    nextElapsed: "running {time}",
    nextUsualDirector: "usually 10–25 min",
    nextUsual: "usually 1.5–2 min",
    // Player
    playerArchived: "Video deleted: only the text is kept",
    playerNone: "No video",
    playerMine: "YOUR CHOICE",
    playerFull: "Full screen",
    // Sharing
    shareLine: "Line {n} of {total}",
    shareTitle: "Share episode {n}",
    shareWhat: "What to send",
    shareVideo: "Video",
    shareCard: "Card",
    shareVideoTitle: "A copy of the video to send",
    shareCardTitle: "Episode card",
    shareVideoSub: "“{title}”, episode {n} · 720p, works in Telegram too",
    shareCardSub: "One 1080×1920 picture: the fork frame, the title, Deevi",
    shareSelfOnly: "The voice “{name}” is for yourself only ({license}): it doesn't suit monetized videos. You can still send it — it's up to you.",
    shareThisVoice: "this one",
    shareNoLicense: "license unknown",
    shareRevoice: "Re-voice: {name}",
    shareOwnVoice: "In your own voice",
    shareAsIs: "Send as is",
    sharePrepareVideo: "Prepare the video",
    sharePrepareCard: "Prepare the card",
    sharePrepareThen: "then — where to send it",
    shareTelegram: "To the Telegram channel",
    shareWatch: "“Watch and choose” link",
    shareBusy: "Now running: {what} — you can send after it.",
    shareWatchExists: "The link already exists: gateway address + {path}",
    // ElevenLabs
    elevenNoKey: "no ElevenLabs key in the gateway yet",
    elevenNoAnswer: "ElevenLabs didn't answer: {problem}",
    elevenOn: "ElevenLabs connected",
    elevenVoices: { one: "{count} voice — in the list above", other: "{count} voices — in the list above" },
    elevenLoading: "loading voices…",
    elevenLeft: "{left} of {limit} characters left · about 650 per episode",
    elevenAbout: " — voices on your own key, without a voice server on this computer. About 650 plan characters per episode.",
    elevenWhere: "The gateway keeps the key, and “Feed” doesn't see it: paste it in the panel — “Character” → “Voice” → “Cloud voices”.",
    elevenOpenVoice: "Open “Voice”",
    elevenChecking: "Checking…",
    elevenCheck: "Check",
    // Series voices
    castGone: "{name} — not available now",
    castSelf: "for yourself",
    castTitle: "Voices of “{title}”",
    castNarrator: "Narrator",
    castSecond: "Second voice",
    castSecondAuto: "the narrator’s pair",
    castCharacter: "“{name}”",
    castByNarrator: "narrator",
    castFromNext: "From the next episode on; for finished episodes — “Re-voice”.",
    castNone: "The model picks voiced characters in the first episode; you can also say it: “Feed, radio voice Adam”.",
    // Settings
    settingsForgetAllQ: "Forget everything about your taste?",
    settingsForgetWishesQ: "Forget your wishes?",
    settingsForgetRatingsQ: "Forget your ratings?",
    settingsForgetText: "This can't be undone: the feed will start picking from scratch.",
    settingsForget: "Forget",
    settingsVoice: "Voice",
    settingsMemory: "Memory",
    settingsMemoryCloud: "the model is in the cloud: your interests will go there with the request",
    settingsAhead: "Ahead",
    settingsAheadText: "shoot the next one right after you choose",
    settingsNight: "By morning",
    settingsNightText: "shoot an episode at night if the fork is chosen",
    settingsKeep: "Keep",
    settingsKeepAria: "How many episodes to keep as videos",
    settingsKeepText: { one: "episode as video · now {size}", other: "episodes as videos · now {size}" },
    settingsTaste: "What the feed knows about you",
    settingsTasteNone: "Nothing yet: rate a couple of episodes.",
    settingsForgetRatings: "Forget ratings",
    settingsForgetWishes: "Forget wishes",
    settingsForgetAll: "Forget everything",
    settingsTasteWhere: "Kept in the “Feed” folder; it doesn't go into DuoWave memory unless you turn that on yourself.",
    settingsSpent: {
      one: "Spent: ~{credits} ElevenLabs credit · model tokens {tokensIn} → {tokensOut}",
      other: "Spent: ~{credits} ElevenLabs credits · model tokens {tokensIn} → {tokensOut}",
    },
    settingsNewStory: "New story",
    // Feed
    feedDoneTelegram: "Published to Telegram: {to}",
    feedDoneWatch: "“Watch and choose” link: gateway address + {path} — for 30 days; votes will come here.",
    feedSeries: "Series",
    feedFailed: "{title}: failed — {error}",
    feedInterrupted: "{title}: interrupted — {error}",
    feedRestarted: "the gateway restarted",
    feedSilent: "silent draft",
    feedVoiceIt: "Voice it",
    feedFork: "Fork — guess the right option",
    feedYourChoice: "Your choice",
    feedVotes: "Votes from the link: ① {a} · ② {b}",
    feedLike: "Like",
    feedDislike: "Dislike",
    feedWhatsWrong: "What's wrong",
    feedPrev: "Previous episode",
    feedNext: "Next episode",
    feedPosition: "{n} of {total}",
    feedEmpty: "No episodes yet: press “Shoot the first episode” — it will be here in a couple of minutes.",
    feedSeasonEnd: "Season over",
    feedGuessed: "{right} of {total} guessed",
    feedSeason2: "Second season",
    feedSeason2Sub: "The same world and look, a new mystery.",
    feedOtherStory: "Another story",
    feedOtherStorySub: "Three new options — to your taste.",
    feedAsk: "Type it or tell the speaker: “Feed, {hint}”",
    feedAskAria: "A command or a wish for “Feed”",
    feedSend: "Send",
    feedShare: "Share",
    feedGo: "Next",
    feedShooting: "shooting",
    feedChooseFirst: "choose first",
    feedOpenFull: "Open full screen",
    feedCapShooting: "The speaker will say when the episode is ready.",
    feedCapWaiting: "Guess the option, rate the episode — then press “Next”. The feed doesn't move on by itself.",
    feedCapChosen: "Episode {n} will show both branches — you'll see if you guessed right.",
    feedCapWish: "Wishes for the next episode go in the field above.",
    feedNoAnswer: "“Feed” isn't answering: {problem}",
  },
  de: {
    appTitle: "Feed",
    taskShooting: "Folge wird gedreht",
    taskShareFile: "Datei wird zum Senden vorbereitet",
    taskCard: "Karte wird gezeichnet",
    taskRevoice: "Wird neu vertont",
    taskOwnVoice: "Ihre Aufnahme wird eingefügt",
    taskTelegram: "Wird in Telegram veröffentlicht",
    taskWatch: "Link wird vorbereitet",
    hint1: "weiter",
    hint2: "düsterer und kürzer",
    hint3: "erste",
    hint4: "gefällt mir nicht, langweilig",
    hint5: "über einen Detektivkater",
    sizeMb: "{n} MB",
    sizeGb: "{n} GB",
    percent: "{n} %",
    seconds: "{n} s",
    priceCredits: "≈ 700 Credits",
    priceFree: "kostenlos",
    timeDirector: "10–25 Min.",
    timeUsual: "≈ 2 Min.",
    busyWait: "Gerade läuft: {what}. Warten Sie, bis es fertig ist, oder drücken Sie „Abbrechen“.",
    afterAllow: "sichtbar nach „Erlauben“",
    allow: "Erlauben",
    connect: "Verbinden",
    cloud: "Cloud",
    inCloud: "in der Cloud",
    back: "Zurück",
    cancel: "Abbrechen",
    cancelling: "Wird abgebrochen…",
    close: "Schließen",
    done: "Fertig",
    episodeOf: "„{title}“, Folge {n}",
    episodeN: "Folge {n}",
    modeDirector: "Regie",
    modeUsual: "normaler Modus",
    howToShoot: "Wie gedreht wird",
    whoWrites: "Wer das Drehbuch schreibt",
    memoryToggle: "Interessen aus dem Gedächtnis des Zuhauses nutzen",
    newSeries: "Neue Serie",
    shootFirst: "Erste Folge drehen",
    settingsTitle: "Einstellungen von „Feed“",
    rightsTitle: "„Feed“ braucht Ihr „Ja“",
    modelNone: "noch keine Modelle, niemand kann die Folge schreiben",
    modelAria: "Das Modell, das die Folgen schreibt",
    modelSmart: "Wie im „Gehirn“: „Schlau“",
    modelFast: "„Schnell“ aus dem „Gehirn“",
    modelGone: "{model} ist nicht verbunden",
    voiceNone: "Noch keine Stimmen auf diesem Computer",
    voiceAdd: "Stimme hinzufügen",
    voiceKeyHint: "Dort ist auch der ElevenLabs-Schlüssel („Cloud-Stimmen“): Stimmen aus der Cloud ohne Stimmserver, etwa 650 Tarifzeichen pro Folge.",
    voiceGone: "„{name}“ ist nicht auf diesem Computer. Wählen Sie eine Stimme",
    voiceOnComputer: "auf diesem Computer",
    voicePublish: "darf veröffentlicht werden",
    voiceSelfOnly: "nur für Sie selbst",
    voiceMore: {"one":"{count} weitere Stimme","other":"{count} weitere Stimmen"},
    modeDataTitle: "Normal",
    modeDataText: "Fertige Looks und Kulissen, eine Folge in ein paar Minuten.",
    modeDataMeta: "schreibt Ihr „Gehirn“ · sechs Looks",
    modeDirectorTitle: "Regie",
    modeDirectorText: "Das Modell zeichnet jede Folge in Code: eigene Kulissen, eigenes Licht, eigene Kamera.",
    modeDirectorMeta: "10–25 Min. · braucht ein starkes Modell",
    modeDirectorBadge: "reicheres Bild",
    storyLabel: "Worum es in der Geschichte geht",
    storyLanguage: "Sprache der Geschichte",
    storyMore: "Drei weitere",
    storyOwnPlaceholder: "Oder eine eigene Idee: „über eine Katze, die ein Zuhause sucht“",
    storyOwnAria: "Eigene Idee",
    setupNeedYes: "ohne Ihr „Ja“ kann „Feed“ keine Folgen schreiben oder vertonen",
    setupLabel: "Feed · erste Schritte",
    setupTitle: "Ihre erste Serie",
    setupLead: "Miniserien, die Ihr Computer dreht: Sie wählen an der Gabelung, und die Geschichte geht weiter.",
    setupVoice: "Wessen Stimme erzählt",
    setupNoModel: "Ohne Modell lässt sich keine Folge schreiben: Verbinden Sie eines über „Verbinden“ oben.",
    setupBusy: "Gerade läuft: {what}. Die neue Serie beginnt danach.",
    setupStarting: "Wird gestartet…",
    setupStart: "Starten",
    setupVoiceHint: "Per Stimme: „Feed, starte“ · „Feed, eine Geschichte über…“ · „Feed, Regie“",
    stepScriptDirector: "Die Regie schreibt die Folge",
    stepScript: "Drehbuch",
    stepScriptDoneNext: "mit Ihrer Wahl und Ihren Bewertungen",
    stepScriptDoneFirst: "Sätze und die Gabelung",
    stepVoice: "Stimme",
    stepVoiceBy: "gelesen von {name}",
    stepVoiceDone: "Sätze vertont",
    stepRender: "Rendern",
    stepPicture: "Bild",
    stepPictureDone: "Bilder fertig",
    stepCheck: "Prüfung",
    stepCheckWhat: "Länge, Ton, Bild",
    buildingLabel: "Feed · erste Folge",
    buildingTitle: "„{title}“ wird gedreht, Folge 1",
    buildingSeries: "Serie",
    buildingWorld: "Die Welt der Serie",
    buildingWorldPending: "Das Modell denkt sich die Welt aus…",
    buildingAway: "Sie können sich anderen Dingen widmen. Die Folge erscheint hier, und der Lautsprecher sagt Bescheid, wenn sie fertig ist.",
    buildingHere: "entsteht auf diesem Computer",
    buildingVoice: "Stimme: {name}",
    nextFork: "beide Zweige von Folge {n}",
    nextPicked: "Sie haben {mark} {title} gewählt",
    nextLiked: "gefällt",
    nextDisliked: "gefällt nicht",
    nextPrevious: "vorige Folge",
    nextTitleDirector: "Die Regie dreht die nächste Folge",
    nextTitle: "Die nächste Folge wird gedreht",
    nextElapsed: "läuft seit {time}",
    nextUsualDirector: "meist 10–25 Min.",
    nextUsual: "meist 1,5–2 Min.",
    playerArchived: "Video gelöscht: Nur der Text ist noch da",
    playerNone: "Kein Video",
    playerMine: "IHRE WAHL",
    playerFull: "Vollbild",
    shareLine: "Satz {n} von {total}",
    shareTitle: "Folge {n} teilen",
    shareWhat: "Was gesendet wird",
    shareVideo: "Video",
    shareCard: "Karte",
    shareVideoTitle: "Eine Kopie des Videos zum Senden",
    shareCardTitle: "Karte zur Folge",
    shareVideoSub: "„{title}“, Folge {n} · 720p, klappt auch in Telegram",
    shareCardSub: "Ein Bild in 1080×1920: das Bild der Gabelung, der Titel, Deevi",
    shareSelfOnly: "Die Stimme „{name}“ ist nur für Sie selbst ({license}): Für monetarisierte Videos taugt sie nicht. Senden können Sie trotzdem, die Entscheidung liegt bei Ihnen.",
    shareThisVoice: "diese",
    shareNoLicense: "Lizenz unbekannt",
    shareRevoice: "Neu vertonen: {name}",
    shareOwnVoice: "Mit eigener Stimme",
    shareAsIs: "So senden",
    sharePrepareVideo: "Video vorbereiten",
    sharePrepareCard: "Karte vorbereiten",
    sharePrepareThen: "danach: wohin senden",
    shareTelegram: "In den Telegram-Kanal",
    shareWatch: "Link „Schauen und wählen“",
    shareBusy: "Gerade läuft: {what}. Senden können Sie danach.",
    shareWatchExists: "Den Link gibt es schon: Adresse des Gateways + {path}",
    elevenNoKey: "noch kein ElevenLabs-Schlüssel im Gateway",
    elevenNoAnswer: "ElevenLabs hat nicht geantwortet: {problem}",
    elevenOn: "ElevenLabs verbunden",
    elevenVoices: {"one":"{count} Stimme in der Liste oben","other":"{count} Stimmen in der Liste oben"},
    elevenLoading: "Stimmen werden geladen…",
    elevenLeft: "Noch {left} von {limit} Zeichen · etwa 650 pro Folge",
    elevenAbout: ": Stimmen mit Ihrem eigenen Schlüssel, ohne Stimmserver auf diesem Computer. Etwa 650 Tarifzeichen pro Folge.",
    elevenWhere: "Den Schlüssel verwahrt das Gateway, „Feed“ sieht ihn nicht: Fügen Sie ihn im Panel ein, unter „Charakter“ → „Stimme“ → „Cloud-Stimmen“.",
    elevenOpenVoice: "„Stimme“ öffnen",
    elevenChecking: "Wird geprüft…",
    elevenCheck: "Prüfen",
    castGone: "{name} ist gerade nicht verfügbar",
    castSelf: "für Sie selbst",
    castTitle: "Stimmen von „{title}“",
    castNarrator: "Erzähler",
    castSecond: "Zweite Stimme",
    castSecondAuto: "passend zum Erzähler",
    castCharacter: "„{name}“",
    castByNarrator: "Erzähler",
    castFromNext: "Ab der nächsten Folge; fertige Folgen über „Neu vertonen“.",
    castNone: "Figuren mit eigener Stimme wählt das Modell in der ersten Folge. Sie können es auch sagen: „Feed, Funkgerät Stimme Adam“.",
    settingsForgetAllQ: "Alles über Ihren Geschmack vergessen?",
    settingsForgetWishesQ: "Ihre Wünsche vergessen?",
    settingsForgetRatingsQ: "Ihre Bewertungen vergessen?",
    settingsForgetText: "Das lässt sich nicht rückgängig machen: Der Feed fängt mit der Auswahl von vorn an.",
    settingsForget: "Vergessen",
    settingsVoice: "Stimme",
    settingsMemory: "Gedächtnis",
    settingsMemoryCloud: "das Modell ist in der Cloud: Ihre Interessen gehen mit der Anfrage dorthin",
    settingsAhead: "Im Voraus",
    settingsAheadText: "die nächste Folge gleich nach Ihrer Wahl drehen",
    settingsNight: "Bis zum Morgen",
    settingsNightText: "nachts eine Folge drehen, wenn an der Gabelung gewählt wurde",
    settingsKeep: "Behalten",
    settingsKeepAria: "Wie viele Folgen als Video behalten werden",
    settingsKeepText: {"one":"Folge als Video · jetzt {size}","other":"Folgen als Video · jetzt {size}"},
    settingsTaste: "Was der Feed über Sie weiß",
    settingsTasteNone: "Noch nichts: Bewerten Sie ein paar Folgen.",
    settingsForgetRatings: "Bewertungen vergessen",
    settingsForgetWishes: "Wünsche vergessen",
    settingsForgetAll: "Alles vergessen",
    settingsTasteWhere: "Liegt im Ordner von „Feed“ und gelangt nicht ins DuoWave-Gedächtnis, solange Sie das nicht selbst einschalten.",
    settingsSpent: {"one":"Verbraucht: ~{credits} ElevenLabs-Credit · Modell-Tokens {tokensIn} → {tokensOut}","other":"Verbraucht: ~{credits} ElevenLabs-Credits · Modell-Tokens {tokensIn} → {tokensOut}"},
    settingsNewStory: "Neue Geschichte",
    feedDoneTelegram: "In Telegram veröffentlicht: {to}",
    feedDoneWatch: "Link „Schauen und wählen“: Adresse des Gateways + {path}, 30 Tage gültig; die Stimmen landen hier.",
    feedSeries: "Serien",
    feedFailed: "{title}: hat nicht geklappt: {error}",
    feedInterrupted: "{title}: abgebrochen: {error}",
    feedRestarted: "das Gateway wurde neu gestartet",
    feedSilent: "stummer Entwurf",
    feedVoiceIt: "Vertonen",
    feedFork: "Gabelung: Raten Sie die richtige Option",
    feedYourChoice: "Ihre Wahl",
    feedVotes: "Stimmen über den Link: ① {a} · ② {b}",
    feedLike: "Gefällt mir",
    feedDislike: "Gefällt mir nicht",
    feedWhatsWrong: "Was stört",
    feedPrev: "Vorige Folge",
    feedNext: "Nächste Folge",
    feedPosition: "{n} von {total}",
    feedEmpty: "Noch keine Folgen: Drücken Sie „Erste Folge drehen“, in ein paar Minuten ist sie hier.",
    feedSeasonEnd: "Staffel zu Ende",
    feedGuessed: "{right} von {total} erraten",
    feedSeason2: "Zweite Staffel",
    feedSeason2Sub: "Dieselbe Welt, derselbe Look, ein neues Rätsel.",
    feedOtherStory: "Andere Geschichte",
    feedOtherStorySub: "Drei neue Vorschläge nach Ihrem Geschmack.",
    feedAsk: "Schreiben Sie es oder sagen Sie dem Lautsprecher: „Feed, {hint}“",
    feedAskAria: "Ein Befehl oder ein Wunsch an „Feed“",
    feedSend: "Senden",
    feedShare: "Teilen",
    feedGo: "Weiter",
    feedShooting: "wird gedreht",
    feedChooseFirst: "erst wählen",
    feedOpenFull: "Im Vollbild öffnen",
    feedCapShooting: "Der Lautsprecher sagt Bescheid, wenn die Folge fertig ist.",
    feedCapWaiting: "Raten Sie die Option, bewerten Sie die Folge und drücken Sie dann „Weiter“. Von selbst geht der Feed nicht weiter.",
    feedCapChosen: "Folge {n} zeigt beide Zweige, dann sehen Sie, ob Sie richtig lagen.",
    feedCapWish: "Wünsche für die nächste Folge gehören ins Feld oben.",
    feedNoAnswer: "„Feed“ antwortet nicht: {problem}",
  },
  es: {
    appTitle: "Feed",
    taskShooting: "Rodando un episodio",
    taskShareFile: "Preparando el archivo para enviar",
    taskCard: "Dibujando la tarjeta",
    taskRevoice: "Cambiando la voz",
    taskOwnVoice: "Añadiendo tu grabación",
    taskTelegram: "Publicando en Telegram",
    taskWatch: "Preparando el enlace",
    hint1: "siguiente",
    hint2: "más oscuro y más corto",
    hint3: "la primera",
    hint4: "no me gusta, aburrido",
    hint5: "sobre un gato detective",
    sizeMb: "{n} MB",
    sizeGb: "{n} GB",
    percent: "{n} %",
    seconds: "{n} s",
    priceCredits: "≈ 700 créditos",
    priceFree: "gratis",
    timeDirector: "10–25 min",
    timeUsual: "≈ 2 min",
    busyWait: "Ahora en curso: {what}. Espera a que termine o pulsa «Cancelar».",
    afterAllow: "se muestra tras «Permitir»",
    allow: "Permitir",
    connect: "Conectar",
    cloud: "nube",
    inCloud: "en la nube",
    back: "Atrás",
    cancel: "Cancelar",
    cancelling: "Cancelando…",
    close: "Cerrar",
    done: "Listo",
    episodeOf: "«{title}», episodio {n}",
    episodeN: "Episodio {n}",
    modeDirector: "director",
    modeUsual: "modo normal",
    howToShoot: "Cómo rodar",
    whoWrites: "Quién escribe el guion",
    memoryToggle: "usar los intereses de la memoria de la casa",
    newSeries: "Serie nueva",
    shootFirst: "Rodar el primer episodio",
    settingsTitle: "Ajustes del «Feed»",
    rightsTitle: "El «Feed» necesita tu «sí»",
    modelNone: "aún no hay modelos: nadie puede escribir el episodio",
    modelAria: "El modelo que escribe los episodios",
    modelSmart: "El mismo que en «Cerebro»: «Listo»",
    modelFast: "«Rápido» de «Cerebro»",
    modelGone: "{model}: no conectado",
    voiceNone: "Aún no hay voces en esta computadora",
    voiceAdd: "Añadir una voz",
    voiceKeyHint: "Ahí también está la clave de ElevenLabs («Voces en la nube»): voces desde la nube sin servidor de voz, unos 650 caracteres del plan por episodio.",
    voiceGone: "«{name}» no está en esta computadora: elige una voz",
    voiceOnComputer: "en esta computadora",
    voicePublish: "se puede publicar",
    voiceSelfOnly: "solo para ti",
    voiceMore: {"one":"{count} voz más","other":"{count} voces más"},
    modeDataTitle: "Normal",
    modeDataText: "Estilos y escenarios ya hechos, un episodio en un par de minutos.",
    modeDataMeta: "lo escribe tu «Cerebro» · seis estilos",
    modeDirectorTitle: "Director",
    modeDirectorText: "El modelo dibuja cada episodio en código: sus propios escenarios, luz y cámara.",
    modeDirectorMeta: "10–25 min · necesita un modelo potente",
    modeDirectorBadge: "imagen más rica",
    storyLabel: "De qué va la historia",
    storyLanguage: "Idioma de la historia",
    storyMore: "Tres más",
    storyOwnPlaceholder: "O tu propia idea: «sobre un gato que busca un hogar»",
    storyOwnAria: "Tu propia idea",
    setupNeedYes: "sin tu «sí», el «Feed» no puede escribir ni poner voz a los episodios",
    setupLabel: "Feed · primeros pasos",
    setupTitle: "Tu primera serie",
    setupLead: "Miniseries que rueda tu computadora: tú eliges en la encrucijada y la historia sigue.",
    setupVoice: "Qué voz cuenta la historia",
    setupNoModel: "Sin un modelo no se puede escribir un episodio: conecta uno con «Conectar», arriba.",
    setupBusy: "Ahora en curso: {what}. La serie nueva empezará después.",
    setupStarting: "Empezando…",
    setupStart: "Empezar",
    setupVoiceHint: "Por voz: «Feed, empieza» · «Feed, una historia sobre…» · «Feed, director»",
    stepScriptDirector: "El director escribe el episodio",
    stepScript: "Guion",
    stepScriptDoneNext: "con tu elección y tus valoraciones",
    stepScriptDoneFirst: "diálogos y encrucijada",
    stepVoice: "Voz",
    stepVoiceBy: "lo lee {name}",
    stepVoiceDone: "diálogos con voz",
    stepRender: "Render",
    stepPicture: "Imagen",
    stepPictureDone: "fotogramas listos",
    stepCheck: "Revisión",
    stepCheckWhat: "duración, sonido, encuadre",
    buildingLabel: "Feed · primer episodio",
    buildingTitle: "Rodando «{title}», episodio 1",
    buildingSeries: "serie",
    buildingWorld: "El mundo de la serie",
    buildingWorldPending: "El modelo está inventando el mundo…",
    buildingAway: "Puedes hacer otras cosas: el episodio aparecerá aquí y el altavoz avisará cuando esté listo.",
    buildingHere: "hecho en esta computadora",
    buildingVoice: "voz: {name}",
    nextFork: "las dos ramas del episodio {n}",
    nextPicked: "elegiste {mark} {title}",
    nextLiked: "te gustó",
    nextDisliked: "no te gustó",
    nextPrevious: "episodio anterior",
    nextTitleDirector: "El director está rodando el siguiente episodio",
    nextTitle: "Rodando el siguiente episodio",
    nextElapsed: "en curso desde hace {time}",
    nextUsualDirector: "suele tardar 10–25 min",
    nextUsual: "suele tardar 1,5–2 min",
    playerArchived: "Video borrado: solo se guarda el texto",
    playerNone: "Sin video",
    playerMine: "TU ELECCIÓN",
    playerFull: "Pantalla completa",
    shareLine: "Línea {n} de {total}",
    shareTitle: "Compartir el episodio {n}",
    shareWhat: "Qué enviar",
    shareVideo: "Video",
    shareCard: "Tarjeta",
    shareVideoTitle: "Una copia del video para enviar",
    shareCardTitle: "Tarjeta del episodio",
    shareVideoSub: "«{title}», episodio {n} · 720p, también funciona en Telegram",
    shareCardSub: "Una imagen de 1080×1920: el fotograma de la encrucijada, el título, Deevi",
    shareSelfOnly: "La voz «{name}» es solo para ti ({license}): no sirve para videos monetizados. Aun así puedes enviarlo, tú decides.",
    shareThisVoice: "esta",
    shareNoLicense: "licencia desconocida",
    shareRevoice: "Cambiar la voz: {name}",
    shareOwnVoice: "Con tu propia voz",
    shareAsIs: "Enviar tal cual",
    sharePrepareVideo: "Preparar el video",
    sharePrepareCard: "Preparar la tarjeta",
    sharePrepareThen: "después, a dónde enviarlo",
    shareTelegram: "Al canal de Telegram",
    shareWatch: "Enlace «Mira y elige»",
    shareBusy: "Ahora en curso: {what}. Podrás enviar después.",
    shareWatchExists: "El enlace ya existe: dirección de la pasarela + {path}",
    elevenNoKey: "aún no hay clave de ElevenLabs en la pasarela",
    elevenNoAnswer: "ElevenLabs no respondió: {problem}",
    elevenOn: "ElevenLabs conectado",
    elevenVoices: {"one":"{count} voz, en la lista de arriba","other":"{count} voces, en la lista de arriba"},
    elevenLoading: "cargando voces…",
    elevenLeft: "Quedan {left} de {limit} caracteres · unos 650 por episodio",
    elevenAbout: ": voces con tu propia clave, sin servidor de voz en esta computadora. Unos 650 caracteres del plan por episodio.",
    elevenWhere: "La clave la guarda la pasarela y el «Feed» no la ve: pégala en el panel, en «Personaje» → «Voz» → «Voces en la nube».",
    elevenOpenVoice: "Abrir «Voz»",
    elevenChecking: "Comprobando…",
    elevenCheck: "Comprobar",
    castGone: "{name}: no disponible ahora",
    castSelf: "para ti",
    castTitle: "Voces de «{title}»",
    castNarrator: "Narrador",
    castSecond: "Segunda voz",
    castSecondAuto: "la pareja del narrador",
    castCharacter: "«{name}»",
    castByNarrator: "narrador",
    castFromNext: "A partir del siguiente episodio; para los episodios ya hechos, «Cambiar la voz».",
    castNone: "El modelo elige los personajes con voz en el primer episodio; también puedes decirlo: «Feed, voz de la radio Adam».",
    settingsForgetAllQ: "¿Olvidar todo sobre tus gustos?",
    settingsForgetWishesQ: "¿Olvidar tus deseos?",
    settingsForgetRatingsQ: "¿Olvidar tus valoraciones?",
    settingsForgetText: "No se puede deshacer: el Feed empezará a elegir desde cero.",
    settingsForget: "Olvidar",
    settingsVoice: "Voz",
    settingsMemory: "Memoria",
    settingsMemoryCloud: "el modelo está en la nube: tus intereses irán allí con la petición",
    settingsAhead: "Por adelantado",
    settingsAheadText: "rodar el siguiente justo después de que elijas",
    settingsNight: "Para la mañana",
    settingsNightText: "rodar un episodio de noche si la encrucijada está elegida",
    settingsKeep: "Guardar",
    settingsKeepAria: "Cuántos episodios guardar como video",
    settingsKeepText: {"one":"episodio como video · ahora {size}","other":"episodios como video · ahora {size}"},
    settingsTaste: "Lo que el Feed sabe de ti",
    settingsTasteNone: "Nada todavía: valora un par de episodios.",
    settingsForgetRatings: "Olvidar valoraciones",
    settingsForgetWishes: "Olvidar deseos",
    settingsForgetAll: "Olvidar todo",
    settingsTasteWhere: "Se guarda en la carpeta del «Feed»; no pasa a la memoria de DuoWave a menos que tú lo actives.",
    settingsSpent: {"one":"Gastado: ~{credits} crédito de ElevenLabs · tokens del modelo {tokensIn} → {tokensOut}","other":"Gastado: ~{credits} créditos de ElevenLabs · tokens del modelo {tokensIn} → {tokensOut}"},
    settingsNewStory: "Historia nueva",
    feedDoneTelegram: "Publicado en Telegram: {to}",
    feedDoneWatch: "Enlace «Mira y elige»: dirección de la pasarela + {path}, durante 30 días; los votos llegarán aquí.",
    feedSeries: "Series",
    feedFailed: "{title}: falló, {error}",
    feedInterrupted: "{title}: interrumpido, {error}",
    feedRestarted: "la pasarela se reinició",
    feedSilent: "borrador sin sonido",
    feedVoiceIt: "Poner voz",
    feedFork: "Encrucijada: adivina la opción correcta",
    feedYourChoice: "Tu elección",
    feedVotes: "Votos del enlace: ① {a} · ② {b}",
    feedLike: "Me gusta",
    feedDislike: "No me gusta",
    feedWhatsWrong: "Qué falla",
    feedPrev: "Episodio anterior",
    feedNext: "Episodio siguiente",
    feedPosition: "{n} de {total}",
    feedEmpty: "Aún no hay episodios: pulsa «Rodar el primer episodio» y en un par de minutos estará aquí.",
    feedSeasonEnd: "Fin de la temporada",
    feedGuessed: "Acertaste {right} de {total}",
    feedSeason2: "Segunda temporada",
    feedSeason2Sub: "El mismo mundo y el mismo estilo, un misterio nuevo.",
    feedOtherStory: "Otra historia",
    feedOtherStorySub: "Tres opciones nuevas, a tu gusto.",
    feedAsk: "Escríbelo o díselo al altavoz: «Feed, {hint}»",
    feedAskAria: "Un comando o un deseo para el «Feed»",
    feedSend: "Enviar",
    feedShare: "Compartir",
    feedGo: "Siguiente",
    feedShooting: "rodando",
    feedChooseFirst: "primero elige",
    feedOpenFull: "Abrir en pantalla completa",
    feedCapShooting: "El altavoz avisará cuando el episodio esté listo.",
    feedCapWaiting: "Adivina la opción, valora el episodio y luego pulsa «Siguiente». El Feed no avanza solo.",
    feedCapChosen: "El episodio {n} mostrará las dos ramas: verás si acertaste.",
    feedCapWish: "Los deseos para el siguiente episodio van en el campo de arriba.",
    feedNoAnswer: "El «Feed» no responde: {problem}",
  },
  fr: {
    appTitle: "Fil",
    taskShooting: "Tournage d’un épisode",
    taskShareFile: "Préparation du fichier à envoyer",
    taskCard: "Dessin de la carte",
    taskRevoice: "Nouveau doublage",
    taskOwnVoice: "Ajout de votre enregistrement",
    taskTelegram: "Publication sur Telegram",
    taskWatch: "Préparation du lien",
    hint1: "la suite",
    hint2: "plus sombre et plus court",
    hint3: "la première",
    hint4: "pas aimé, ennuyeux",
    hint5: "sur un chat détective",
    sizeMb: "{n} Mo",
    sizeGb: "{n} Go",
    percent: "{n} %",
    seconds: "{n} s",
    priceCredits: "≈ 700 crédits",
    priceFree: "gratuit",
    timeDirector: "10 à 25 min",
    timeUsual: "≈ 2 min",
    busyWait: "En cours : {what}. Attendez la fin, ou appuyez sur « Annuler ».",
    afterAllow: "visible après « Autoriser »",
    allow: "Autoriser",
    connect: "Connecter",
    cloud: "cloud",
    inCloud: "dans le cloud",
    back: "Retour",
    cancel: "Annuler",
    cancelling: "Annulation…",
    close: "Fermer",
    done: "Terminé",
    episodeOf: "« {title} », épisode {n}",
    episodeN: "Épisode {n}",
    modeDirector: "réalisateur",
    modeUsual: "mode normal",
    howToShoot: "Comment tourner",
    whoWrites: "Qui écrit le scénario",
    memoryToggle: "tenir compte des centres d’intérêt de la mémoire de la maison",
    newSeries: "Nouvelle série",
    shootFirst: "Tourner le premier épisode",
    settingsTitle: "Réglages du « Fil »",
    rightsTitle: "Le « Fil » a besoin de votre accord",
    modelNone: "aucun modèle pour l’instant, personne pour écrire l’épisode",
    modelAria: "Le modèle qui écrit les épisodes",
    modelSmart: "Comme le « Cerveau » : « Intelligent »",
    modelFast: "« Rapide » du « Cerveau »",
    modelGone: "{model} n’est pas connecté",
    voiceNone: "Aucune voix sur cet ordinateur pour l’instant",
    voiceAdd: "Ajouter une voix",
    voiceKeyHint: "La clé ElevenLabs se trouve au même endroit (« Voix cloud ») : des voix dans le cloud sans serveur vocal, environ 650 caractères du forfait par épisode.",
    voiceGone: "« {name} » n’est pas sur cet ordinateur : choisissez une voix",
    voiceOnComputer: "sur cet ordinateur",
    voicePublish: "publiable",
    voiceSelfOnly: "pour vous seulement",
    voiceMore: {"one":"{count} autre voix","other":"{count} autres voix"},
    modeDataTitle: "Normal",
    modeDataText: "Des styles et des décors prêts à l’emploi, un épisode en quelques minutes.",
    modeDataMeta: "écrit par votre « Cerveau » · six styles",
    modeDirectorTitle: "Réalisateur",
    modeDirectorText: "Le modèle dessine chaque épisode en code : ses propres décors, sa lumière, sa caméra.",
    modeDirectorMeta: "10 à 25 min · demande un modèle puissant",
    modeDirectorBadge: "image plus riche",
    storyLabel: "De quoi parle l’histoire",
    storyLanguage: "Langue de l’histoire",
    storyMore: "Trois autres",
    storyOwnPlaceholder: "Ou votre propre point de départ : « un chat qui cherche une maison »",
    storyOwnAria: "Votre propre point de départ",
    setupNeedYes: "sans votre accord, le « Fil » ne peut ni écrire ni doubler les épisodes",
    setupLabel: "Fil · premiers pas",
    setupTitle: "Votre première série",
    setupLead: "Des mini-séries tournées par votre ordinateur : vous choisissez à l’embranchement, et l’histoire continue.",
    setupVoice: "Quelle voix raconte l’histoire",
    setupNoModel: "Impossible d’écrire un épisode sans modèle : connectez-en un avec « Connecter » ci-dessus.",
    setupBusy: "En cours : {what}. La nouvelle série commencera ensuite.",
    setupStarting: "Démarrage…",
    setupStart: "Commencer",
    setupVoiceHint: "À la voix : « Fil, commence » · « Fil, une histoire sur… » · « Fil, réalisateur »",
    stepScriptDirector: "Le réalisateur écrit l’épisode",
    stepScript: "Scénario",
    stepScriptDoneNext: "avec votre choix et vos notes",
    stepScriptDoneFirst: "répliques et embranchement",
    stepVoice: "Voix",
    stepVoiceBy: "lu par {name}",
    stepVoiceDone: "répliques doublées",
    stepRender: "Rendu",
    stepPicture: "Image",
    stepPictureDone: "images prêtes",
    stepCheck: "Vérification",
    stepCheckWhat: "durée, son, image",
    buildingLabel: "Fil · premier épisode",
    buildingTitle: "Tournage de « {title} », épisode 1",
    buildingSeries: "série",
    buildingWorld: "L’univers de la série",
    buildingWorldPending: "Le modèle invente l’univers…",
    buildingAway: "Vous pouvez faire autre chose : l’épisode apparaîtra ici, et l’enceinte vous dira quand il sera prêt.",
    buildingHere: "fabriqué sur cet ordinateur",
    buildingVoice: "voix : {name}",
    nextFork: "les deux branches de l’épisode {n}",
    nextPicked: "vous avez choisi {mark} {title}",
    nextLiked: "aimé",
    nextDisliked: "pas aimé",
    nextPrevious: "épisode précédent",
    nextTitleDirector: "Le réalisateur tourne l’épisode suivant",
    nextTitle: "Tournage de l’épisode suivant",
    nextElapsed: "depuis {time}",
    nextUsualDirector: "en général 10 à 25 min",
    nextUsual: "en général 1,5 à 2 min",
    playerArchived: "Vidéo supprimée : seul le texte est conservé",
    playerNone: "Pas de vidéo",
    playerMine: "VOTRE CHOIX",
    playerFull: "Plein écran",
    shareLine: "Réplique {n} sur {total}",
    shareTitle: "Partager l’épisode {n}",
    shareWhat: "Quoi envoyer",
    shareVideo: "Vidéo",
    shareCard: "Carte",
    shareVideoTitle: "Une copie de la vidéo à envoyer",
    shareCardTitle: "Carte de l’épisode",
    shareVideoSub: "« {title} », épisode {n} · 720p, passe aussi sur Telegram",
    shareCardSub: "Une image 1080×1920 : l’image de l’embranchement, le titre, Deevi",
    shareSelfOnly: "La voix « {name} » est pour vous seulement ({license}) : elle ne convient pas aux vidéos monétisées. Vous pouvez quand même l’envoyer, c’est à vous de voir.",
    shareThisVoice: "celle-ci",
    shareNoLicense: "licence inconnue",
    shareRevoice: "Redoubler : {name}",
    shareOwnVoice: "Avec votre propre voix",
    shareAsIs: "Envoyer tel quel",
    sharePrepareVideo: "Préparer la vidéo",
    sharePrepareCard: "Préparer la carte",
    sharePrepareThen: "ensuite, où l’envoyer",
    shareTelegram: "Vers la chaîne Telegram",
    shareWatch: "Lien « Regarde et choisis »",
    shareBusy: "En cours : {what}. Vous pourrez envoyer ensuite.",
    shareWatchExists: "Le lien existe déjà : adresse de la passerelle + {path}",
    elevenNoKey: "pas encore de clé ElevenLabs dans la passerelle",
    elevenNoAnswer: "ElevenLabs n’a pas répondu : {problem}",
    elevenOn: "ElevenLabs connecté",
    elevenVoices: {"one":"{count} voix, dans la liste ci-dessus","other":"{count} voix, dans la liste ci-dessus"},
    elevenLoading: "chargement des voix…",
    elevenLeft: "Il reste {left} caractères sur {limit} · environ 650 par épisode",
    elevenAbout: " : des voix avec votre propre clé, sans serveur vocal sur cet ordinateur. Environ 650 caractères du forfait par épisode.",
    elevenWhere: "La clé est gardée par la passerelle, le « Fil » ne la voit pas : collez-la dans le panneau, « Personnage » → « Voix » → « Voix cloud ».",
    elevenOpenVoice: "Ouvrir « Voix »",
    elevenChecking: "Vérification…",
    elevenCheck: "Vérifier",
    castGone: "{name} n’est pas disponible",
    castSelf: "pour vous",
    castTitle: "Les voix de « {title} »",
    castNarrator: "Narrateur",
    castSecond: "Deuxième voix",
    castSecondAuto: "en duo avec le narrateur",
    castCharacter: "« {name} »",
    castByNarrator: "narrateur",
    castFromNext: "À partir de l’épisode suivant ; pour les épisodes terminés, utilisez « Redoubler ».",
    castNone: "Le modèle choisit les personnages qui parlent dans le premier épisode ; vous pouvez aussi le dire : « Fil, voix de la radio Adam ».",
    settingsForgetAllQ: "Oublier tout ce qui concerne vos goûts ?",
    settingsForgetWishesQ: "Oublier vos souhaits ?",
    settingsForgetRatingsQ: "Oublier vos notes ?",
    settingsForgetText: "Impossible d’annuler : le fil recommencera à choisir de zéro.",
    settingsForget: "Oublier",
    settingsVoice: "Voix",
    settingsMemory: "Mémoire",
    settingsMemoryCloud: "le modèle est dans le cloud : vos centres d’intérêt y partiront avec la demande",
    settingsAhead: "En avance",
    settingsAheadText: "tourner l’épisode suivant dès votre choix",
    settingsNight: "Pour le matin",
    settingsNightText: "tourner un épisode la nuit si l’embranchement est choisi",
    settingsKeep: "Garder",
    settingsKeepAria: "Combien d’épisodes garder en vidéo",
    settingsKeepText: {"one":"épisode en vidéo · actuellement {size}","other":"épisodes en vidéo · actuellement {size}"},
    settingsTaste: "Ce que le fil sait de vous",
    settingsTasteNone: "Rien pour l’instant : notez deux ou trois épisodes.",
    settingsForgetRatings: "Oublier les notes",
    settingsForgetWishes: "Oublier les souhaits",
    settingsForgetAll: "Tout oublier",
    settingsTasteWhere: "Conservé dans le dossier du « Fil » ; rien ne va dans la mémoire de DuoWave, sauf si vous l’activez vous-même.",
    settingsSpent: {"one":"Dépensé : ~{credits} crédit ElevenLabs · jetons du modèle {tokensIn} → {tokensOut}","other":"Dépensé : ~{credits} crédits ElevenLabs · jetons du modèle {tokensIn} → {tokensOut}"},
    settingsNewStory: "Nouvelle histoire",
    feedDoneTelegram: "Publié sur Telegram : {to}",
    feedDoneWatch: "Lien « Regarde et choisis » : adresse de la passerelle + {path}, valable 30 jours ; les votes arriveront ici.",
    feedSeries: "Séries",
    feedFailed: "{title} : échec, {error}",
    feedInterrupted: "{title} : interrompu, {error}",
    feedRestarted: "la passerelle a redémarré",
    feedSilent: "brouillon muet",
    feedVoiceIt: "Doubler",
    feedFork: "Embranchement : devinez la bonne option",
    feedYourChoice: "Votre choix",
    feedVotes: "Votes depuis le lien : ① {a} · ② {b}",
    feedLike: "J’aime",
    feedDislike: "Je n’aime pas",
    feedWhatsWrong: "Qu’est-ce qui ne va pas",
    feedPrev: "Épisode précédent",
    feedNext: "Épisode suivant",
    feedPosition: "{n} sur {total}",
    feedEmpty: "Pas encore d’épisode : appuyez sur « Tourner le premier épisode », il sera là dans quelques minutes.",
    feedSeasonEnd: "Fin de la saison",
    feedGuessed: "{right} sur {total} devinés",
    feedSeason2: "Deuxième saison",
    feedSeason2Sub: "Le même univers et le même style, un nouveau mystère.",
    feedOtherStory: "Une autre histoire",
    feedOtherStorySub: "Trois nouvelles options, selon vos goûts.",
    feedAsk: "Écrivez-le ou dites à l’enceinte : « Fil, {hint} »",
    feedAskAria: "Une commande ou un souhait pour le « Fil »",
    feedSend: "Envoyer",
    feedShare: "Partager",
    feedGo: "Suivant",
    feedShooting: "tournage en cours",
    feedChooseFirst: "choisissez d’abord",
    feedOpenFull: "Ouvrir en plein écran",
    feedCapShooting: "L’enceinte vous dira quand l’épisode sera prêt.",
    feedCapWaiting: "Devinez l’option, notez l’épisode, puis appuyez sur « Suivant ». Le fil n’avance pas tout seul.",
    feedCapChosen: "L’épisode {n} montrera les deux branches : vous saurez si vous avez deviné juste.",
    feedCapWish: "Vos souhaits pour l’épisode suivant vont dans le champ ci-dessus.",
    feedNoAnswer: "Le « Fil » ne répond pas : {problem}",
  },
  pt: {
    appTitle: "Feed",
    taskShooting: "Gravando um episódio",
    taskShareFile: "Preparando o arquivo para enviar",
    taskCard: "Desenhando o cartão",
    taskRevoice: "Dublando de novo",
    taskOwnVoice: "Adicionando a sua gravação",
    taskTelegram: "Publicando no Telegram",
    taskWatch: "Preparando o link",
    hint1: "próximo",
    hint2: "mais sombrio e mais curto",
    hint3: "primeira",
    hint4: "não gostei, chato",
    hint5: "sobre um gato detetive",
    sizeMb: "{n} MB",
    sizeGb: "{n} GB",
    percent: "{n}%",
    seconds: "{n} s",
    priceCredits: "≈ 700 créditos",
    priceFree: "grátis",
    timeDirector: "10–25 min",
    timeUsual: "≈ 2 min",
    busyWait: "Em andamento: {what}. Espere terminar ou toque em “Cancelar”.",
    afterAllow: "aparece depois de “Permitir”",
    allow: "Permitir",
    connect: "Conectar",
    cloud: "nuvem",
    inCloud: "na nuvem",
    back: "Voltar",
    cancel: "Cancelar",
    cancelling: "Cancelando…",
    close: "Fechar",
    done: "Pronto",
    episodeOf: "“{title}”, episódio {n}",
    episodeN: "Episódio {n}",
    modeDirector: "diretor",
    modeUsual: "modo normal",
    howToShoot: "Como gravar",
    whoWrites: "Quem escreve o roteiro",
    memoryToggle: "usar os interesses da memória da casa",
    newSeries: "Nova série",
    shootFirst: "Gravar o primeiro episódio",
    settingsTitle: "Configurações do “Feed”",
    rightsTitle: "O “Feed” precisa do seu “sim”",
    modelNone: "ainda não há modelos, ninguém para escrever o episódio",
    modelAria: "O modelo que escreve os episódios",
    modelSmart: "O mesmo do “Cérebro”: “Inteligente”",
    modelFast: "“Rápido” do “Cérebro”",
    modelGone: "{model}: não conectado",
    voiceNone: "Ainda não há vozes neste computador",
    voiceAdd: "Adicionar uma voz",
    voiceKeyHint: "A chave da ElevenLabs também fica lá (“Vozes na nuvem”): vozes da nuvem sem servidor de voz, cerca de 650 caracteres do plano por episódio.",
    voiceGone: "“{name}” não está neste computador: escolha uma voz",
    voiceOnComputer: "neste computador",
    voicePublish: "pode publicar",
    voiceSelfOnly: "só para você",
    voiceMore: {"one":"mais {count} voz","other":"mais {count} vozes"},
    modeDataTitle: "Normal",
    modeDataText: "Estilos e cenários prontos, um episódio em poucos minutos.",
    modeDataMeta: "escrito pelo seu “Cérebro” · seis estilos",
    modeDirectorTitle: "Diretor",
    modeDirectorText: "O modelo desenha cada episódio em código: cenários, luz e câmera próprios.",
    modeDirectorMeta: "10–25 min · precisa de um modelo forte",
    modeDirectorBadge: "imagem mais rica",
    storyLabel: "Sobre o que é a história",
    storyLanguage: "Idioma da história",
    storyMore: "Mais três",
    storyOwnPlaceholder: "Ou a sua própria ideia: “sobre um gato procurando um lar”",
    storyOwnAria: "A sua própria ideia",
    setupNeedYes: "sem o seu “sim”, o “Feed” não consegue escrever nem dublar episódios",
    setupLabel: "Feed · primeiros passos",
    setupTitle: "A sua primeira série",
    setupLead: "Minisséries gravadas pelo seu computador: você escolhe na encruzilhada e a história continua.",
    setupVoice: "De quem é a voz que conta a história",
    setupNoModel: "Sem um modelo não dá para escrever um episódio: conecte um em “Conectar”, lá em cima.",
    setupBusy: "Em andamento: {what}. A nova série começa depois.",
    setupStarting: "Começando…",
    setupStart: "Começar",
    setupVoiceHint: "Por voz: “Feed, começar” · “Feed, uma história sobre…” · “Feed, diretor”",
    stepScriptDirector: "O diretor escreve o episódio",
    stepScript: "Roteiro",
    stepScriptDoneNext: "com a sua escolha e avaliações",
    stepScriptDoneFirst: "falas e a encruzilhada",
    stepVoice: "Voz",
    stepVoiceBy: "narrado por {name}",
    stepVoiceDone: "falas dubladas",
    stepRender: "Renderização",
    stepPicture: "Imagem",
    stepPictureDone: "quadros prontos",
    stepCheck: "Verificação",
    stepCheckWhat: "duração, som, quadro",
    buildingLabel: "Feed · primeiro episódio",
    buildingTitle: "Gravando “{title}”, episódio 1",
    buildingSeries: "série",
    buildingWorld: "O mundo da série",
    buildingWorldPending: "O modelo está inventando o mundo…",
    buildingAway: "Pode fazer outras coisas: o episódio vai aparecer aqui, e a caixa de som avisa quando estiver pronto.",
    buildingHere: "feito neste computador",
    buildingVoice: "voz: {name}",
    nextFork: "os dois caminhos do episódio {n}",
    nextPicked: "você escolheu {mark} {title}",
    nextLiked: "gostou",
    nextDisliked: "não gostou",
    nextPrevious: "episódio anterior",
    nextTitleDirector: "O diretor está gravando o próximo episódio",
    nextTitle: "Gravando o próximo episódio",
    nextElapsed: "em andamento há {time}",
    nextUsualDirector: "normalmente 10–25 min",
    nextUsual: "normalmente 1,5–2 min",
    playerArchived: "Vídeo apagado: só o texto foi guardado",
    playerNone: "Sem vídeo",
    playerMine: "SUA ESCOLHA",
    playerFull: "Tela cheia",
    shareLine: "Fala {n} de {total}",
    shareTitle: "Compartilhar o episódio {n}",
    shareWhat: "O que enviar",
    shareVideo: "Vídeo",
    shareCard: "Cartão",
    shareVideoTitle: "Uma cópia do vídeo para enviar",
    shareCardTitle: "Cartão do episódio",
    shareVideoSub: "“{title}”, episódio {n} · 720p, funciona também no Telegram",
    shareCardSub: "Uma imagem 1080×1920: o quadro da encruzilhada, o título, Deevi",
    shareSelfOnly: "A voz “{name}” é só para você ({license}): não serve para vídeos monetizados. Você ainda pode enviar, a decisão é sua.",
    shareThisVoice: "esta",
    shareNoLicense: "licença desconhecida",
    shareRevoice: "Dublar de novo: {name}",
    shareOwnVoice: "Com a sua própria voz",
    shareAsIs: "Enviar como está",
    sharePrepareVideo: "Preparar o vídeo",
    sharePrepareCard: "Preparar o cartão",
    sharePrepareThen: "depois, para onde enviar",
    shareTelegram: "Para o canal do Telegram",
    shareWatch: "Link “Assista e escolha”",
    shareBusy: "Em andamento: {what}. Dá para enviar depois.",
    shareWatchExists: "O link já existe: endereço do gateway + {path}",
    elevenNoKey: "ainda não há chave da ElevenLabs no gateway",
    elevenNoAnswer: "A ElevenLabs não respondeu: {problem}",
    elevenOn: "ElevenLabs conectada",
    elevenVoices: {"one":"{count} voz, na lista acima","other":"{count} vozes, na lista acima"},
    elevenLoading: "carregando vozes…",
    elevenLeft: "restam {left} de {limit} caracteres · cerca de 650 por episódio",
    elevenAbout: ": vozes com a sua própria chave, sem servidor de voz neste computador. Cerca de 650 caracteres do plano por episódio.",
    elevenWhere: "Quem guarda a chave é o gateway, e o “Feed” não a vê: cole-a no painel em “Personagem” → “Voz” → “Vozes na nuvem”.",
    elevenOpenVoice: "Abrir “Voz”",
    elevenChecking: "Verificando…",
    elevenCheck: "Verificar",
    castGone: "{name}: indisponível agora",
    castSelf: "só para você",
    castTitle: "Vozes de “{title}”",
    castNarrator: "Narrador",
    castSecond: "Segunda voz",
    castSecondAuto: "o par do narrador",
    castCharacter: "“{name}”",
    castByNarrator: "narrador",
    castFromNext: "A partir do próximo episódio; para os episódios prontos, use “Dublar de novo”.",
    castNone: "O modelo escolhe os personagens com voz no primeiro episódio; você também pode dizer: “Feed, voz do rádio Adam”.",
    settingsForgetAllQ: "Esquecer tudo sobre o seu gosto?",
    settingsForgetWishesQ: "Esquecer os seus pedidos?",
    settingsForgetRatingsQ: "Esquecer as suas avaliações?",
    settingsForgetText: "Não dá para desfazer: o Feed vai começar a escolher do zero.",
    settingsForget: "Esquecer",
    settingsVoice: "Voz",
    settingsMemory: "Memória",
    settingsMemoryCloud: "o modelo está na nuvem: os seus interesses vão junto com o pedido",
    settingsAhead: "Com antecedência",
    settingsAheadText: "gravar o próximo logo depois da sua escolha",
    settingsNight: "Até de manhã",
    settingsNightText: "gravar um episódio à noite se a encruzilhada já foi escolhida",
    settingsKeep: "Guardar",
    settingsKeepAria: "Quantos episódios guardar como vídeo",
    settingsKeepText: {"one":"episódio como vídeo · agora {size}","other":"episódios como vídeo · agora {size}"},
    settingsTaste: "O que o Feed sabe sobre você",
    settingsTasteNone: "Nada ainda: avalie alguns episódios.",
    settingsForgetRatings: "Esquecer avaliações",
    settingsForgetWishes: "Esquecer pedidos",
    settingsForgetAll: "Esquecer tudo",
    settingsTasteWhere: "Fica guardado na pasta do “Feed”; não vai para a memória do DuoWave, a não ser que você mesmo ative isso.",
    settingsSpent: {"one":"Gasto: ~{credits} crédito da ElevenLabs · tokens do modelo {tokensIn} → {tokensOut}","other":"Gasto: ~{credits} créditos da ElevenLabs · tokens do modelo {tokensIn} → {tokensOut}"},
    settingsNewStory: "Nova história",
    feedDoneTelegram: "Publicado no Telegram: {to}",
    feedDoneWatch: "Link “Assista e escolha”: endereço do gateway + {path}, válido por 30 dias; os votos chegam aqui.",
    feedSeries: "Séries",
    feedFailed: "{title}: falhou ({error})",
    feedInterrupted: "{title}: interrompido ({error})",
    feedRestarted: "o gateway reiniciou",
    feedSilent: "rascunho sem som",
    feedVoiceIt: "Dublar",
    feedFork: "Encruzilhada: adivinhe a opção certa",
    feedYourChoice: "Sua escolha",
    feedVotes: "Votos pelo link: ① {a} · ② {b}",
    feedLike: "Gostei",
    feedDislike: "Não gostei",
    feedWhatsWrong: "O que não agradou",
    feedPrev: "Episódio anterior",
    feedNext: "Próximo episódio",
    feedPosition: "{n} de {total}",
    feedEmpty: "Ainda não há episódios: toque em “Gravar o primeiro episódio” e em poucos minutos ele aparece aqui.",
    feedSeasonEnd: "Fim da temporada",
    feedGuessed: "{right} de {total} acertos",
    feedSeason2: "Segunda temporada",
    feedSeason2Sub: "O mesmo mundo e estilo, um novo mistério.",
    feedOtherStory: "Outra história",
    feedOtherStorySub: "Três novas opções, do seu gosto.",
    feedAsk: "Digite ou diga à caixa de som: “Feed, {hint}”",
    feedAskAria: "Um comando ou um pedido para o “Feed”",
    feedSend: "Enviar",
    feedShare: "Compartilhar",
    feedGo: "Próximo",
    feedShooting: "gravando",
    feedChooseFirst: "escolha primeiro",
    feedOpenFull: "Abrir em tela cheia",
    feedCapShooting: "A caixa de som avisa quando o episódio estiver pronto.",
    feedCapWaiting: "Adivinhe a opção, avalie o episódio e depois toque em “Próximo”. O Feed não avança sozinho.",
    feedCapChosen: "O episódio {n} vai mostrar os dois caminhos: você vai ver se acertou.",
    feedCapWish: "Pedidos para o próximo episódio vão no campo acima.",
    feedNoAnswer: "O “Feed” não está respondendo: {problem}",
  },
  uk: {
    appTitle: "Стрічка",
    taskShooting: "Знімаю серію",
    taskShareFile: "Готую файл до надсилання",
    taskCard: "Малюю картку",
    taskRevoice: "Переозвучую",
    taskOwnVoice: "Додаю ваш запис",
    taskTelegram: "Публікую в Telegram",
    taskWatch: "Готую посилання",
    hint1: "далі",
    hint2: "темніше й коротше",
    hint3: "перший",
    hint4: "не подобається, нудно",
    hint5: "про кота-детектива",
    sizeMb: "{n} МБ",
    sizeGb: "{n} ГБ",
    percent: "{n}%",
    seconds: "{n} с",
    priceCredits: "≈ 700 кредитів",
    priceFree: "безплатно",
    timeDirector: "10–25 хв",
    timeUsual: "≈ 2 хв",
    busyWait: "Зараз триває: {what}. Дочекайтеся або натисніть «Скасувати».",
    afterAllow: "з’явиться після «Дозволити»",
    allow: "Дозволити",
    connect: "Підключити",
    cloud: "хмара",
    inCloud: "у хмарі",
    back: "Назад",
    cancel: "Скасувати",
    cancelling: "Скасовую…",
    close: "Закрити",
    done: "Готово",
    episodeOf: "«{title}», серія {n}",
    episodeN: "Серія {n}",
    modeDirector: "режисер",
    modeUsual: "звичайний режим",
    howToShoot: "Як знімати",
    whoWrites: "Хто пише сценарій",
    memoryToggle: "враховувати інтереси з пам’яті дому",
    newSeries: "Новий серіал",
    shootFirst: "Зняти першу серію",
    settingsTitle: "Налаштування «Стрічки»",
    rightsTitle: "«Стрічці» потрібне ваше «так»",
    modelNone: "моделей ще немає, серію нікому написати",
    modelAria: "Модель, яка пише серії",
    modelSmart: "Як у «Мозку»: «Розумна»",
    modelFast: "«Швидка» з «Мозку»",
    modelGone: "{model} не підключено",
    voiceNone: "На цьому комп’ютері ще немає голосів",
    voiceAdd: "Додати голос",
    voiceKeyHint: "Там само й ключ ElevenLabs («Хмарні голоси»): голоси з хмари без голосового сервера, близько 650 символів тарифу на серію.",
    voiceGone: "«{name}» немає на цьому комп’ютері, виберіть голос",
    voiceOnComputer: "на цьому комп’ютері",
    voicePublish: "можна публікувати",
    voiceSelfOnly: "лише для себе",
    voiceMore: {"one":"ще {count} голос","few":"ще {count} голоси","many":"ще {count} голосів"},
    modeDataTitle: "Звичайний",
    modeDataText: "Готові стилі й декорації, серія за кілька хвилин.",
    modeDataMeta: "пише ваш «Мозок» · шість стилів",
    modeDirectorTitle: "Режисер",
    modeDirectorText: "Модель малює кожну серію кодом: свої декорації, світло, камера.",
    modeDirectorMeta: "10–25 хв · потрібна сильна модель",
    modeDirectorBadge: "багатша картинка",
    storyLabel: "Про що історія",
    storyLanguage: "Мова історії",
    storyMore: "Ще три",
    storyOwnPlaceholder: "Або своя зав’язка: «про кота, що шукає дім»",
    storyOwnAria: "Своя зав’язка",
    setupNeedYes: "без вашого «так» «Стрічка» не може писати й озвучувати серії",
    setupLabel: "Стрічка · перші кроки",
    setupTitle: "Ваш перший серіал",
    setupLead: "Міні-серіали, які знімає ваш комп’ютер: ви обираєте на розвилці, і історія триває.",
    setupVoice: "Чий голос розповідає історію",
    setupNoModel: "Без моделі серію не написати: підключіть її кнопкою «Підключити» вгорі.",
    setupBusy: "Зараз триває: {what}. Новий серіал почнеться після цього.",
    setupStarting: "Запускаю…",
    setupStart: "Почати",
    setupVoiceHint: "Голосом: «Стрічко, почни» · «Стрічко, історія про…» · «Стрічко, режисер»",
    stepScriptDirector: "Режисер пише серію",
    stepScript: "Сценарій",
    stepScriptDoneNext: "з вашим вибором і оцінками",
    stepScriptDoneFirst: "репліки й розвилка",
    stepVoice: "Голос",
    stepVoiceBy: "читає {name}",
    stepVoiceDone: "репліки озвучено",
    stepRender: "Рендеринг",
    stepPicture: "Картинка",
    stepPictureDone: "кадри готові",
    stepCheck: "Перевірка",
    stepCheckWhat: "тривалість, звук, кадр",
    buildingLabel: "Стрічка · перша серія",
    buildingTitle: "Знімаю «{title}», серія 1",
    buildingSeries: "серіал",
    buildingWorld: "Світ серіалу",
    buildingWorldPending: "Модель вигадує світ…",
    buildingAway: "Можна займатися іншим: серія з’явиться тут, а колонка скаже, коли вона буде готова.",
    buildingHere: "зроблено на цьому комп’ютері",
    buildingVoice: "голос: {name}",
    nextFork: "обидві гілки серії {n}",
    nextPicked: "ви обрали {mark} {title}",
    nextLiked: "сподобалася",
    nextDisliked: "не сподобалася",
    nextPrevious: "попередня серія",
    nextTitleDirector: "Режисер знімає наступну серію",
    nextTitle: "Знімаю наступну серію",
    nextElapsed: "триває {time}",
    nextUsualDirector: "зазвичай 10–25 хв",
    nextUsual: "зазвичай 1,5–2 хв",
    playerArchived: "Відео видалено, залишився лише текст",
    playerNone: "Немає відео",
    playerMine: "ВАШ ВИБІР",
    playerFull: "На весь екран",
    shareLine: "Репліка {n} з {total}",
    shareTitle: "Поділитися серією {n}",
    shareWhat: "Що надіслати",
    shareVideo: "Відео",
    shareCard: "Картку",
    shareVideoTitle: "Копія відео для надсилання",
    shareCardTitle: "Картка серії",
    shareVideoSub: "«{title}», серія {n} · 720p, підходить і для Telegram",
    shareCardSub: "Одна картинка 1080×1920: кадр розвилки, назва, Deevi",
    shareSelfOnly: "Голос «{name}» лише для себе ({license}): для монетизованих відео він не годиться. Надіслати все одно можна, вирішувати вам.",
    shareThisVoice: "цей",
    shareNoLicense: "ліцензія невідома",
    shareRevoice: "Переозвучити: {name}",
    shareOwnVoice: "Своїм голосом",
    shareAsIs: "Надіслати як є",
    sharePrepareVideo: "Підготувати відео",
    sharePrepareCard: "Підготувати картку",
    sharePrepareThen: "потім оберете, куди надіслати",
    shareTelegram: "У Telegram-канал",
    shareWatch: "Посилання «дивись і обирай»",
    shareBusy: "Зараз триває: {what}. Надіслати можна після цього.",
    shareWatchExists: "Посилання вже є: адреса шлюзу + {path}",
    elevenNoKey: "у шлюзі ще немає ключа ElevenLabs",
    elevenNoAnswer: "ElevenLabs не відповів: {problem}",
    elevenOn: "ElevenLabs підключено",
    elevenVoices: {"one":"{count} голос у списку вище","few":"{count} голоси у списку вище","many":"{count} голосів у списку вище"},
    elevenLoading: "завантажую голоси…",
    elevenLeft: "залишилося {left} з {limit} символів · близько 650 на серію",
    elevenAbout: ": голоси на вашому ключі, без голосового сервера на цьому комп’ютері. Близько 650 символів тарифу на серію.",
    elevenWhere: "Ключ зберігає шлюз, і «Стрічка» його не бачить: вставте його в пульті — «Персонаж» → «Голос» → «Хмарні голоси».",
    elevenOpenVoice: "Відкрити «Голос»",
    elevenChecking: "Перевіряю…",
    elevenCheck: "Перевірити",
    castGone: "{name} зараз недоступний",
    castSelf: "для себе",
    castTitle: "Голоси «{title}»",
    castNarrator: "Оповідач",
    castSecond: "Другий голос",
    castSecondAuto: "пара до оповідача",
    castCharacter: "«{name}»",
    castByNarrator: "оповідач",
    castFromNext: "З наступної серії. Для готових серій є «Переозвучити».",
    castNone: "Персонажів із голосом модель обирає в першій серії. Можна й сказати: «Стрічко, голос рації Адам».",
    settingsForgetAllQ: "Забути все про ваш смак?",
    settingsForgetWishesQ: "Забути ваші побажання?",
    settingsForgetRatingsQ: "Забути ваші оцінки?",
    settingsForgetText: "Цього не скасувати: стрічка почне добирати з нуля.",
    settingsForget: "Забути",
    settingsVoice: "Голос",
    settingsMemory: "Пам’ять",
    settingsMemoryCloud: "модель у хмарі: ваші інтереси підуть туди разом із запитом",
    settingsAhead: "Заздалегідь",
    settingsAheadText: "знімати наступну одразу після вашого вибору",
    settingsNight: "До ранку",
    settingsNightText: "знімати серію вночі, якщо варіант на розвилці обрано",
    settingsKeep: "Зберігати",
    settingsKeepAria: "Скільки серій зберігати як відео",
    settingsKeepText: {"one":"серію як відео · зараз {size}","few":"серії як відео · зараз {size}","many":"серій як відео · зараз {size}"},
    settingsTaste: "Що стрічка знає про вас",
    settingsTasteNone: "Поки нічого: оцініть кілька серій.",
    settingsForgetRatings: "Забути оцінки",
    settingsForgetWishes: "Забути побажання",
    settingsForgetAll: "Забути все",
    settingsTasteWhere: "Зберігається в теці «Стрічки» і не потрапляє в пам’ять DuoWave, якщо ви самі цього не ввімкнете.",
    settingsSpent: {"one":"Витрачено: ~{credits} кредит ElevenLabs · токени моделі {tokensIn} → {tokensOut}","few":"Витрачено: ~{credits} кредити ElevenLabs · токени моделі {tokensIn} → {tokensOut}","many":"Витрачено: ~{credits} кредитів ElevenLabs · токени моделі {tokensIn} → {tokensOut}"},
    settingsNewStory: "Нова історія",
    feedDoneTelegram: "Опубліковано в Telegram: {to}",
    feedDoneWatch: "Посилання «дивись і обирай»: адреса шлюзу + {path}. Діє 30 днів, голоси надходитимуть сюди.",
    feedSeries: "Серіали",
    feedFailed: "{title}: не вдалося ({error})",
    feedInterrupted: "{title}: перервано ({error})",
    feedRestarted: "шлюз перезапустився",
    feedSilent: "німа чернетка",
    feedVoiceIt: "Озвучити",
    feedFork: "Розвилка: вгадайте правильний варіант",
    feedYourChoice: "Ваш вибір",
    feedVotes: "Голоси за посиланням: ① {a} · ② {b}",
    feedLike: "Подобається",
    feedDislike: "Не подобається",
    feedWhatsWrong: "Що не так",
    feedPrev: "Попередня серія",
    feedNext: "Наступна серія",
    feedPosition: "{n} з {total}",
    feedEmpty: "Серій ще немає: натисніть «Зняти першу серію», і за кілька хвилин вона буде тут.",
    feedSeasonEnd: "Сезон завершено",
    feedGuessed: "Вгадано {right} з {total}",
    feedSeason2: "Другий сезон",
    feedSeason2Sub: "Той самий світ і стиль, нова загадка.",
    feedOtherStory: "Інша історія",
    feedOtherStorySub: "Три нові варіанти на ваш смак.",
    feedAsk: "Напишіть або скажіть колонці: «Стрічко, {hint}»",
    feedAskAria: "Команда або побажання для «Стрічки»",
    feedSend: "Надіслати",
    feedShare: "Поділитися",
    feedGo: "Далі",
    feedShooting: "знімається",
    feedChooseFirst: "спершу оберіть",
    feedOpenFull: "Відкрити на весь екран",
    feedCapShooting: "Колонка скаже, коли серія буде готова.",
    feedCapWaiting: "Вгадайте варіант, оцініть серію, потім натисніть «Далі». Сама стрічка далі не йде.",
    feedCapChosen: "Серія {n} покаже обидві гілки, і ви побачите, чи вгадали.",
    feedCapWish: "Побажання до наступної серії пишіть у полі вище.",
    feedNoAnswer: "«Стрічка» не відповідає: {problem}",
  },
  tr: {
    appTitle: "Akış",
    taskShooting: "Bölüm çekiliyor",
    taskShareFile: "Gönderilecek dosya hazırlanıyor",
    taskCard: "Kart çiziliyor",
    taskRevoice: "Yeniden seslendiriliyor",
    taskOwnVoice: "Kaydın ekleniyor",
    taskTelegram: "Telegram’da yayımlanıyor",
    taskWatch: "Bağlantı hazırlanıyor",
    hint1: "sonraki",
    hint2: "daha karanlık ve daha kısa",
    hint3: "birinci",
    hint4: "beğenmedim, sıkıcı",
    hint5: "dedektif bir kedi hakkında",
    sizeMb: "{n} MB",
    sizeGb: "{n} GB",
    percent: "%{n}",
    seconds: "{n} sn",
    priceCredits: "≈ 700 kredi",
    priceFree: "ücretsiz",
    timeDirector: "10–25 dk",
    timeUsual: "≈ 2 dk",
    busyWait: "Şu an çalışıyor: {what}. Bitmesini bekle ya da “İptal”e bas.",
    afterAllow: "“İzin ver”den sonra görünür",
    allow: "İzin ver",
    connect: "Bağla",
    cloud: "bulut",
    inCloud: "bulutta",
    back: "Geri",
    cancel: "İptal",
    cancelling: "İptal ediliyor…",
    close: "Kapat",
    done: "Tamam",
    episodeOf: "“{title}”, {n}. bölüm",
    episodeN: "{n}. bölüm",
    modeDirector: "yönetmen",
    modeUsual: "normal mod",
    howToShoot: "Nasıl çekilsin",
    whoWrites: "Senaryoyu kim yazsın",
    memoryToggle: "ev hafızasındaki ilgi alanlarını kullan",
    newSeries: "Yeni dizi",
    shootFirst: "İlk bölümü çek",
    settingsTitle: "“Akış” ayarları",
    rightsTitle: "“Akış” senden “evet” bekliyor",
    modelNone: "henüz model yok, bölümü yazacak kimse yok",
    modelAria: "Bölümleri yazan model",
    modelSmart: "“Beyin” ile aynı: “Akıllı”",
    modelFast: "“Beyin” bölümünden “Hızlı”",
    modelGone: "{model} bağlı değil",
    voiceNone: "Bu bilgisayarda henüz ses yok",
    voiceAdd: "Ses ekle",
    voiceKeyHint: "ElevenLabs anahtarı da orada (“Bulut sesleri”): ses sunucusu olmadan buluttan sesler, bölüm başına yaklaşık 650 plan karakteri.",
    voiceGone: "“{name}” bu bilgisayarda yok, bir ses seç",
    voiceOnComputer: "bu bilgisayarda",
    voicePublish: "yayımlanabilir",
    voiceSelfOnly: "yalnızca kişisel kullanım",
    voiceMore: {"one":"{count} ses daha","other":"{count} ses daha"},
    modeDataTitle: "Normal",
    modeDataText: "Hazır görünümler ve dekorlar, birkaç dakikada bir bölüm.",
    modeDataMeta: "senin “Beyin” modelin yazar · altı görünüm",
    modeDirectorTitle: "Yönetmen",
    modeDirectorText: "Model her bölümü kodla çizer: kendi dekorları, ışığı, kamerası.",
    modeDirectorMeta: "10–25 dk · güçlü bir model gerekir",
    modeDirectorBadge: "daha zengin görüntü",
    storyLabel: "Hikâye ne hakkında",
    storyLanguage: "Hikâyenin dili",
    storyMore: "Üç tane daha",
    storyOwnPlaceholder: "Ya da kendi fikrin: “yuva arayan bir kedi hakkında”",
    storyOwnAria: "Kendi fikrin",
    setupNeedYes: "“evet” demezsen “Akış” bölüm yazamaz ve seslendiremez",
    setupLabel: "Akış · başlarken",
    setupTitle: "İlk dizin",
    setupLead: "Bilgisayarının çektiği mini diziler: yol ayrımında sen seçersin ve hikâye devam eder.",
    setupVoice: "Hikâyeyi kimin sesi anlatsın",
    setupNoModel: "Model olmadan bölüm yazılamaz: yukarıdaki “Bağla” ile bir model bağla.",
    setupBusy: "Şu an çalışıyor: {what}. Yeni dizi ondan sonra başlayacak.",
    setupStarting: "Başlatılıyor…",
    setupStart: "Başlat",
    setupVoiceHint: "Sesle: “Akış, başla” · “Akış, … hakkında bir hikâye” · “Akış, yönetmen”",
    stepScriptDirector: "Yönetmen bölümü yazıyor",
    stepScript: "Senaryo",
    stepScriptDoneNext: "seçimin ve puanlarınla",
    stepScriptDoneFirst: "replikler ve yol ayrımı",
    stepVoice: "Ses",
    stepVoiceBy: "okuyan: {name}",
    stepVoiceDone: "replikler seslendirildi",
    stepRender: "Çizim",
    stepPicture: "Görüntü",
    stepPictureDone: "kareler hazır",
    stepCheck: "Kontrol",
    stepCheckWhat: "süre, ses, kare",
    buildingLabel: "Akış · ilk bölüm",
    buildingTitle: "“{title}” çekiliyor, 1. bölüm",
    buildingSeries: "dizi",
    buildingWorld: "Dizinin dünyası",
    buildingWorldPending: "Model dünyayı kuruyor…",
    buildingAway: "Başka işlerine bakabilirsin: bölüm burada görünecek, hazır olunca hoparlör haber verecek.",
    buildingHere: "bu bilgisayarda yapıldı",
    buildingVoice: "ses: {name}",
    nextFork: "{n}. bölümün iki kolu da",
    nextPicked: "seçimin: {mark} {title}",
    nextLiked: "beğenildi",
    nextDisliked: "beğenilmedi",
    nextPrevious: "önceki bölüm",
    nextTitleDirector: "Yönetmen sonraki bölümü çekiyor",
    nextTitle: "Sonraki bölüm çekiliyor",
    nextElapsed: "{time} geçti",
    nextUsualDirector: "genelde 10–25 dk",
    nextUsual: "genelde 1,5–2 dk",
    playerArchived: "Video silindi: yalnızca metin kaldı",
    playerNone: "Video yok",
    playerMine: "SENİN SEÇİMİN",
    playerFull: "Tam ekran",
    shareLine: "Replik {n}/{total}",
    shareTitle: "{n}. bölümü paylaş",
    shareWhat: "Ne gönderilsin",
    shareVideo: "Video",
    shareCard: "Kart",
    shareVideoTitle: "Gönderilecek video kopyası",
    shareCardTitle: "Bölüm kartı",
    shareVideoSub: "“{title}”, {n}. bölüm · 720p, Telegram’da da açılır",
    shareCardSub: "Tek bir 1080×1920 resim: yol ayrımı karesi, başlık, Deevi",
    shareSelfOnly: "“{name}” sesi yalnızca kişisel kullanım için ({license}): para kazanılan videolara uygun değil. Yine de gönderebilirsin, karar senin.",
    shareThisVoice: "bu ses",
    shareNoLicense: "lisans bilinmiyor",
    shareRevoice: "Yeniden seslendir: {name}",
    shareOwnVoice: "Kendi sesinle",
    shareAsIs: "Olduğu gibi gönder",
    sharePrepareVideo: "Videoyu hazırla",
    sharePrepareCard: "Kartı hazırla",
    sharePrepareThen: "sonra nereye gönderileceğini seç",
    shareTelegram: "Telegram kanalına",
    shareWatch: "“İzle ve seç” bağlantısı",
    shareBusy: "Şu an çalışıyor: {what}. Bitince gönderebilirsin.",
    shareWatchExists: "Bağlantı zaten var: ağ geçidi adresi + {path}",
    elevenNoKey: "ağ geçidinde henüz ElevenLabs anahtarı yok",
    elevenNoAnswer: "ElevenLabs yanıt vermedi: {problem}",
    elevenOn: "ElevenLabs bağlı",
    elevenVoices: {"one":"{count} ses, yukarıdaki listede","other":"{count} ses, yukarıdaki listede"},
    elevenLoading: "sesler yükleniyor…",
    elevenLeft: "{limit} karakterden {left} kaldı · bölüm başına yaklaşık 650",
    elevenAbout: " — kendi anahtarınla sesler, bu bilgisayarda ses sunucusu olmadan. Bölüm başına yaklaşık 650 plan karakteri.",
    elevenWhere: "Anahtarı ağ geçidi saklar, “Akış” onu görmez: panele yapıştır, “Karakter” → “Ses” → “Bulut sesleri”.",
    elevenOpenVoice: "“Ses” bölümünü aç",
    elevenChecking: "Kontrol ediliyor…",
    elevenCheck: "Kontrol et",
    castGone: "{name} şu an kullanılamıyor",
    castSelf: "kişisel",
    castTitle: "“{title}” sesleri",
    castNarrator: "Anlatıcı",
    castSecond: "İkinci ses",
    castSecondAuto: "anlatıcının eşi",
    castCharacter: "“{name}”",
    castByNarrator: "anlatıcı",
    castFromNext: "Sonraki bölümden itibaren; bitmiş bölümler için “Yeniden seslendir”.",
    castNone: "Seslendirilen karakterleri model ilk bölümde seçer; sen de söyleyebilirsin: “Akış, telsiz sesi Adam”.",
    settingsForgetAllQ: "Zevkinle ilgili her şey unutulsun mu?",
    settingsForgetWishesQ: "Dileklerin unutulsun mu?",
    settingsForgetRatingsQ: "Puanların unutulsun mu?",
    settingsForgetText: "Bu geri alınamaz: Akış seçmeye sıfırdan başlayacak.",
    settingsForget: "Unut",
    settingsVoice: "Ses",
    settingsMemory: "Hafıza",
    settingsMemoryCloud: "model bulutta: ilgi alanların istekle birlikte oraya gider",
    settingsAhead: "Önceden",
    settingsAheadText: "seçimden hemen sonra sonrakini çek",
    settingsNight: "Sabaha",
    settingsNightText: "yol ayrımı seçildiyse gece bir bölüm çek",
    settingsKeep: "Sakla",
    settingsKeepAria: "Kaç bölüm video olarak saklansın",
    settingsKeepText: {"one":"bölüm video olarak · şu an {size}","other":"bölüm video olarak · şu an {size}"},
    settingsTaste: "Akış senin hakkında ne biliyor",
    settingsTasteNone: "Henüz bir şey yok: birkaç bölümü puanla.",
    settingsForgetRatings: "Puanları unut",
    settingsForgetWishes: "Dilekleri unut",
    settingsForgetAll: "Her şeyi unut",
    settingsTasteWhere: "“Akış” klasöründe saklanır; sen açmadıkça DuoWave hafızasına girmez.",
    settingsSpent: {"one":"Harcanan: ~{credits} ElevenLabs kredisi · model token’ları {tokensIn} → {tokensOut}","other":"Harcanan: ~{credits} ElevenLabs kredisi · model token’ları {tokensIn} → {tokensOut}"},
    settingsNewStory: "Yeni hikâye",
    feedDoneTelegram: "Telegram’da yayımlandı: {to}",
    feedDoneWatch: "“İzle ve seç” bağlantısı: ağ geçidi adresi + {path}, 30 gün geçerli; oylar buraya gelecek.",
    feedSeries: "Dizi",
    feedFailed: "{title}: başarısız oldu. {error}",
    feedInterrupted: "{title}: yarıda kesildi. {error}",
    feedRestarted: "ağ geçidi yeniden başladı",
    feedSilent: "sessiz taslak",
    feedVoiceIt: "Seslendir",
    feedFork: "Yol ayrımı: doğru seçeneği tahmin et",
    feedYourChoice: "Senin seçimin",
    feedVotes: "Bağlantıdan gelen oylar: ① {a} · ② {b}",
    feedLike: "Beğendim",
    feedDislike: "Beğenmedim",
    feedWhatsWrong: "Sorun ne",
    feedPrev: "Önceki bölüm",
    feedNext: "Sonraki bölüm",
    feedPosition: "{n}/{total}",
    feedEmpty: "Henüz bölüm yok: “İlk bölümü çek”e bas, birkaç dakikada burada olur.",
    feedSeasonEnd: "Sezon bitti",
    feedGuessed: "{total} tahminden {right} doğru",
    feedSeason2: "İkinci sezon",
    feedSeason2Sub: "Aynı dünya ve görünüm, yeni bir gizem.",
    feedOtherStory: "Başka bir hikâye",
    feedOtherStorySub: "Zevkine göre üç yeni seçenek.",
    feedAsk: "Yaz ya da hoparlöre söyle: “Akış, {hint}”",
    feedAskAria: "“Akış” için bir komut ya da dilek",
    feedSend: "Gönder",
    feedShare: "Paylaş",
    feedGo: "Sonraki",
    feedShooting: "çekiliyor",
    feedChooseFirst: "önce seç",
    feedOpenFull: "Tam ekran aç",
    feedCapShooting: "Bölüm hazır olunca hoparlör haber verecek.",
    feedCapWaiting: "Seçeneği tahmin et, bölümü puanla, sonra “Sonraki”ye bas. Akış kendiliğinden ilerlemez.",
    feedCapChosen: "{n}. bölüm iki kolu da gösterecek: doğru tahmin edip etmediğini göreceksin.",
    feedCapWish: "Sonraki bölüm için dileklerini yukarıdaki alana yaz.",
    feedNoAnswer: "“Akış” yanıt vermiyor: {problem}",
  },
  bn: {
    appTitle: "ফিড",
    taskShooting: "এপিসোড শুট হচ্ছে",
    taskShareFile: "পাঠানোর ফাইল তৈরি হচ্ছে",
    taskCard: "কার্ড আঁকা হচ্ছে",
    taskRevoice: "নতুন করে কণ্ঠ দেওয়া হচ্ছে",
    taskOwnVoice: "আপনার রেকর্ডিং যোগ হচ্ছে",
    taskTelegram: "Telegram-এ প্রকাশ হচ্ছে",
    taskWatch: "লিংক তৈরি হচ্ছে",
    hint1: "পরেরটা",
    hint2: "আরও অন্ধকার আর ছোট",
    hint3: "প্রথম",
    hint4: "ভালো লাগেনি, বিরক্তিকর",
    hint5: "নতুন গল্প যেখানে বিড়াল গোয়েন্দা",
    sizeMb: "{n} MB",
    sizeGb: "{n} GB",
    percent: "{n}%",
    seconds: "{n} সে",
    priceCredits: "≈ 700 ক্রেডিট",
    priceFree: "বিনামূল্যে",
    timeDirector: "10–25 মিনিট",
    timeUsual: "≈ 2 মিনিট",
    busyWait: "এখন চলছে: {what}। শেষ হওয়া পর্যন্ত অপেক্ষা করুন, বা “বাতিল” চাপুন।",
    afterAllow: "“অনুমতি দিন” চাপার পরে দেখা যাবে",
    allow: "অনুমতি দিন",
    connect: "যুক্ত করুন",
    cloud: "ক্লাউড",
    inCloud: "ক্লাউডে",
    back: "পেছনে",
    cancel: "বাতিল",
    cancelling: "বাতিল হচ্ছে…",
    close: "বন্ধ করুন",
    done: "হয়ে গেছে",
    episodeOf: "“{title}”, এপিসোড {n}",
    episodeN: "এপিসোড {n}",
    modeDirector: "ডিরেক্টর",
    modeUsual: "সাধারণ মোড",
    howToShoot: "কীভাবে শুট হবে",
    whoWrites: "স্ক্রিপ্ট কে লিখবে",
    memoryToggle: "বাড়ির মেমরি থেকে আগ্রহগুলো কাজে লাগান",
    newSeries: "নতুন সিরিজ",
    shootFirst: "প্রথম এপিসোড শুট করুন",
    settingsTitle: "“ফিড” সেটিংস",
    rightsTitle: "“ফিড”-এর জন্য আপনার “হ্যাঁ” দরকার",
    modelNone: "এখনও কোনো মডেল নেই, এপিসোড লেখার কেউ নেই",
    modelAria: "যে মডেল এপিসোড লেখে",
    modelSmart: "“মস্তিষ্ক”-এর মতোই: “স্মার্ট”",
    modelFast: "“মস্তিষ্ক”-এর “দ্রুত”",
    modelGone: "{model} যুক্ত নেই",
    voiceNone: "এই কম্পিউটারে এখনও কোনো কণ্ঠ নেই",
    voiceAdd: "কণ্ঠ যোগ করুন",
    voiceKeyHint: "ElevenLabs কী-ও সেখানেই আছে (“ক্লাউড কণ্ঠ”): ভয়েস সার্ভার ছাড়াই ক্লাউড থেকে কণ্ঠ, প্রতি এপিসোডে প্ল্যানের প্রায় 650 অক্ষর।",
    voiceGone: "“{name}” এই কম্পিউটারে নেই, একটি কণ্ঠ বেছে নিন",
    voiceOnComputer: "এই কম্পিউটারে",
    voicePublish: "প্রকাশ করা যায়",
    voiceSelfOnly: "শুধু নিজের জন্য",
    voiceMore: {"one":"আরও {count}টি কণ্ঠ","other":"আরও {count}টি কণ্ঠ"},
    modeDataTitle: "সাধারণ",
    modeDataText: "তৈরি লুক আর সেট, কয়েক মিনিটে একটি এপিসোড।",
    modeDataMeta: "লেখে আপনার “মস্তিষ্ক” · ছয়টি লুক",
    modeDirectorTitle: "ডিরেক্টর",
    modeDirectorText: "মডেল প্রতিটি এপিসোড কোডে আঁকে: নিজস্ব সেট, আলো, ক্যামেরা।",
    modeDirectorMeta: "10–25 মিনিট · শক্তিশালী মডেল লাগে",
    modeDirectorBadge: "আরও সমৃদ্ধ ছবি",
    storyLabel: "গল্পটা কী নিয়ে",
    storyLanguage: "গল্পের ভাষা",
    storyMore: "আরও তিনটি",
    storyOwnPlaceholder: "বা নিজের ভাবনা: “একটা বিড়াল ঘর খুঁজছে”",
    storyOwnAria: "আপনার নিজের ভাবনা",
    setupNeedYes: "আপনার “হ্যাঁ” ছাড়া “ফিড” এপিসোড লিখতে বা কণ্ঠ দিতে পারে না",
    setupLabel: "ফিড · শুরু",
    setupTitle: "আপনার প্রথম সিরিজ",
    setupLead: "আপনার কম্পিউটারের বানানো মিনি-সিরিজ: মোড়ে আপনি বেছে নেন, আর গল্প এগিয়ে চলে।",
    setupVoice: "কার কণ্ঠে গল্প বলা হবে",
    setupNoModel: "মডেল ছাড়া এপিসোড লেখা যায় না: ওপরে “যুক্ত করুন” চেপে একটি মডেল যুক্ত করুন।",
    setupBusy: "এখন চলছে: {what}। এটা শেষ হলে নতুন সিরিজ শুরু হবে।",
    setupStarting: "শুরু হচ্ছে…",
    setupStart: "শুরু করুন",
    setupVoiceHint: "কণ্ঠে বলুন: “ফিড, শুরু করো” · “ফিড, এমন গল্প যেখানে…” · “ফিড, ডিরেক্টর”",
    stepScriptDirector: "ডিরেক্টর এপিসোড লিখছেন",
    stepScript: "স্ক্রিপ্ট",
    stepScriptDoneNext: "আপনার পছন্দ আর রেটিং মেনে",
    stepScriptDoneFirst: "লাইন আর মোড়",
    stepVoice: "কণ্ঠ",
    stepVoiceBy: "পড়ছেন {name}",
    stepVoiceDone: "লাইনে কণ্ঠ দেওয়া হয়েছে",
    stepRender: "রেন্ডার",
    stepPicture: "ছবি",
    stepPictureDone: "ফ্রেম তৈরি",
    stepCheck: "যাচাই",
    stepCheckWhat: "দৈর্ঘ্য, শব্দ, ফ্রেম",
    buildingLabel: "ফিড · প্রথম এপিসোড",
    buildingTitle: "“{title}”, এপিসোড 1 শুট হচ্ছে",
    buildingSeries: "সিরিজ",
    buildingWorld: "সিরিজের জগৎ",
    buildingWorldPending: "মডেল জগৎটা কল্পনা করছে…",
    buildingAway: "আপনি অন্য কাজ করতে পারেন: এপিসোড এখানে আসবে, আর তৈরি হলে স্পিকার জানাবে।",
    buildingHere: "এই কম্পিউটারে তৈরি",
    buildingVoice: "কণ্ঠ: {name}",
    nextFork: "এপিসোড {n}-এর দুটো পথই",
    nextPicked: "আপনি বেছেছেন {mark} {title}",
    nextLiked: "ভালো লেগেছে",
    nextDisliked: "ভালো লাগেনি",
    nextPrevious: "আগের এপিসোড",
    nextTitleDirector: "ডিরেক্টর পরের এপিসোড শুট করছেন",
    nextTitle: "পরের এপিসোড শুট হচ্ছে",
    nextElapsed: "চলছে {time}",
    nextUsualDirector: "সাধারণত 10–25 মিনিট",
    nextUsual: "সাধারণত 1.5–2 মিনিট",
    playerArchived: "ভিডিও মুছে ফেলা হয়েছে: শুধু লেখা রাখা আছে",
    playerNone: "ভিডিও নেই",
    playerMine: "আপনার পছন্দ",
    playerFull: "পূর্ণ স্ক্রিন",
    shareLine: "{total}টির মধ্যে {n} নম্বর লাইন",
    shareTitle: "এপিসোড {n} শেয়ার করুন",
    shareWhat: "কী পাঠাবেন",
    shareVideo: "ভিডিও",
    shareCard: "কার্ড",
    shareVideoTitle: "পাঠানোর জন্য ভিডিওর একটি কপি",
    shareCardTitle: "এপিসোড কার্ড",
    shareVideoSub: "“{title}”, এপিসোড {n} · 720p, Telegram-এও চলে",
    shareCardSub: "1080×1920-এর একটি ছবি: মোড়ের ফ্রেম, শিরোনাম, Deevi",
    shareSelfOnly: "“{name}” কণ্ঠটি শুধু নিজের জন্য ({license}): আয়ের ভিডিওতে এটা চলে না। তবু পাঠাতে পারেন, সিদ্ধান্ত আপনার।",
    shareThisVoice: "এটাই",
    shareNoLicense: "লাইসেন্স অজানা",
    shareRevoice: "নতুন করে কণ্ঠ: {name}",
    shareOwnVoice: "নিজের কণ্ঠে",
    shareAsIs: "যেমন আছে পাঠান",
    sharePrepareVideo: "ভিডিও তৈরি করুন",
    sharePrepareCard: "কার্ড তৈরি করুন",
    sharePrepareThen: "তারপর ঠিক করুন কোথায় পাঠাবেন",
    shareTelegram: "Telegram চ্যানেলে",
    shareWatch: "“দেখুন আর বেছে নিন” লিংক",
    shareBusy: "এখন চলছে: {what}। এটা শেষ হলে পাঠাতে পারবেন।",
    shareWatchExists: "লিংক আগেই আছে: গেটওয়ের ঠিকানা + {path}",
    elevenNoKey: "গেটওয়েতে এখনও ElevenLabs কী নেই",
    elevenNoAnswer: "ElevenLabs সাড়া দেয়নি: {problem}",
    elevenOn: "ElevenLabs যুক্ত হয়েছে",
    elevenVoices: {"one":"{count}টি কণ্ঠ, ওপরের তালিকায়","other":"{count}টি কণ্ঠ, ওপরের তালিকায়"},
    elevenLoading: "কণ্ঠ লোড হচ্ছে…",
    elevenLeft: "{limit}টির মধ্যে {left}টি অক্ষর বাকি · প্রতি এপিসোডে প্রায় 650",
    elevenAbout: ": আপনার নিজের কী-তে কণ্ঠ, এই কম্পিউটারে ভয়েস সার্ভার ছাড়াই। প্রতি এপিসোডে প্ল্যানের প্রায় 650 অক্ষর।",
    elevenWhere: "কী-টা গেটওয়ে রাখে, “ফিড” তা দেখতে পায় না: প্যানেলে বসান, “চরিত্র” → “কণ্ঠ” → “ক্লাউড কণ্ঠ”।",
    elevenOpenVoice: "“কণ্ঠ” খুলুন",
    elevenChecking: "যাচাই হচ্ছে…",
    elevenCheck: "যাচাই করুন",
    castGone: "{name} এখন পাওয়া যাচ্ছে না",
    castSelf: "নিজের জন্য",
    castTitle: "“{title}”-এর কণ্ঠগুলো",
    castNarrator: "কথক",
    castSecond: "দ্বিতীয় কণ্ঠ",
    castSecondAuto: "কথকের জুড়ি",
    castCharacter: "“{name}”",
    castByNarrator: "কথক",
    castFromNext: "পরের এপিসোড থেকে; তৈরি এপিসোডের জন্য “নতুন করে কণ্ঠ” ব্যবহার করুন।",
    castNone: "প্রথম এপিসোডে মডেল নিজেই কণ্ঠের চরিত্র বাছে; আপনিও বলতে পারেন: “ফিড, রেডিওর কণ্ঠ Adam”।",
    settingsForgetAllQ: "আপনার রুচি সম্পর্কে সব ভুলে যাবে?",
    settingsForgetWishesQ: "আপনার ইচ্ছাগুলো ভুলে যাবে?",
    settingsForgetRatingsQ: "আপনার রেটিংগুলো ভুলে যাবে?",
    settingsForgetText: "এটা আর ফেরানো যাবে না: ফিড একদম শুরু থেকে বাছাই শুরু করবে।",
    settingsForget: "ভুলে যান",
    settingsVoice: "কণ্ঠ",
    settingsMemory: "মেমরি",
    settingsMemoryCloud: "মডেলটি ক্লাউডে: অনুরোধের সঙ্গে আপনার আগ্রহগুলোও সেখানে যাবে",
    settingsAhead: "আগে থেকে",
    settingsAheadText: "আপনি বেছে নেওয়ার সঙ্গে সঙ্গেই পরেরটা শুট করা",
    settingsNight: "সকালের মধ্যে",
    settingsNightText: "মোড়ে বেছে নেওয়া থাকলে রাতে একটি এপিসোড শুট করা",
    settingsKeep: "রাখুন",
    settingsKeepAria: "কটি এপিসোড ভিডিও হিসেবে রাখা হবে",
    settingsKeepText: {"one":"এপিসোড ভিডিও হিসেবে · এখন {size}","other":"এপিসোড ভিডিও হিসেবে · এখন {size}"},
    settingsTaste: "ফিড আপনার সম্পর্কে কী জানে",
    settingsTasteNone: "এখনও কিছু না: কয়েকটা এপিসোডে রেটিং দিন।",
    settingsForgetRatings: "রেটিং ভুলে যান",
    settingsForgetWishes: "ইচ্ছা ভুলে যান",
    settingsForgetAll: "সব ভুলে যান",
    settingsTasteWhere: "“ফিড” ফোল্ডারে রাখা থাকে; আপনি নিজে চালু না করলে DuoWave-এর মেমরিতে যায় না।",
    settingsSpent: {"one":"খরচ: ~{credits} ElevenLabs ক্রেডিট · মডেলের টোকেন {tokensIn} → {tokensOut}","other":"খরচ: ~{credits} ElevenLabs ক্রেডিট · মডেলের টোকেন {tokensIn} → {tokensOut}"},
    settingsNewStory: "নতুন গল্প",
    feedDoneTelegram: "Telegram-এ প্রকাশ হয়েছে: {to}",
    feedDoneWatch: "“দেখুন আর বেছে নিন” লিংক: গেটওয়ের ঠিকানা + {path}, 30 দিনের জন্য; ভোটগুলো এখানে আসবে।",
    feedSeries: "সিরিজ",
    feedFailed: "{title}: ব্যর্থ, {error}",
    feedInterrupted: "{title}: থেমে গেছে, {error}",
    feedRestarted: "গেটওয়ে আবার চালু হয়েছে",
    feedSilent: "নিঃশব্দ খসড়া",
    feedVoiceIt: "কণ্ঠ দিন",
    feedFork: "মোড়: সঠিক বিকল্পটা আন্দাজ করুন",
    feedYourChoice: "আপনার পছন্দ",
    feedVotes: "লিংক থেকে ভোট: ① {a} · ② {b}",
    feedLike: "ভালো লেগেছে",
    feedDislike: "ভালো লাগেনি",
    feedWhatsWrong: "কী সমস্যা",
    feedPrev: "আগের এপিসোড",
    feedNext: "পরের এপিসোড",
    feedPosition: "{total}টির মধ্যে {n}",
    feedEmpty: "এখনও কোনো এপিসোড নেই: “প্রথম এপিসোড শুট করুন” চাপুন, কয়েক মিনিটে এখানে আসবে।",
    feedSeasonEnd: "সিজন শেষ",
    feedGuessed: "{total}টির মধ্যে {right}টি ঠিক আন্দাজ",
    feedSeason2: "দ্বিতীয় সিজন",
    feedSeason2Sub: "একই জগৎ আর লুক, নতুন রহস্য।",
    feedOtherStory: "অন্য গল্প",
    feedOtherStorySub: "আপনার রুচি মেনে তিনটি নতুন বিকল্প।",
    feedAsk: "লিখুন বা স্পিকারকে বলুন: “ফিড, {hint}”",
    feedAskAria: "“ফিড”-এর জন্য কমান্ড বা ইচ্ছা",
    feedSend: "পাঠান",
    feedShare: "শেয়ার করুন",
    feedGo: "পরেরটা",
    feedShooting: "শুট হচ্ছে",
    feedChooseFirst: "আগে বেছে নিন",
    feedOpenFull: "পূর্ণ স্ক্রিনে খুলুন",
    feedCapShooting: "এপিসোড তৈরি হলে স্পিকার জানাবে।",
    feedCapWaiting: "বিকল্পটা আন্দাজ করুন, এপিসোডে রেটিং দিন, তারপর “পরেরটা” চাপুন। ফিড নিজে থেকে এগোয় না।",
    feedCapChosen: "এপিসোড {n}-এ দুটো পথই দেখানো হবে, দেখবেন ঠিক আন্দাজ করেছিলেন কি না।",
    feedCapWish: "পরের এপিসোডের ইচ্ছা ওপরের ঘরে লিখুন।",
    feedNoAnswer: "“ফিড” সাড়া দিচ্ছে না: {problem}",
  },
  hi: {
    appTitle: "फ़ीड",
    taskShooting: "एपिसोड शूट हो रहा है",
    taskShareFile: "भेजने के लिए फ़ाइल तैयार हो रही है",
    taskCard: "कार्ड बन रहा है",
    taskRevoice: "दोबारा डबिंग",
    taskOwnVoice: "आपकी रिकॉर्डिंग जुड़ रही है",
    taskTelegram: "Telegram पर पब्लिश",
    taskWatch: "लिंक तैयार हो रहा है",
    hint1: "आगे",
    hint2: "थोड़ा डार्क और छोटा",
    hint3: "पहला",
    hint4: "पसंद नहीं आया, बोरिंग",
    hint5: "कहानी जिसमें बिल्ली जासूस है",
    sizeMb: "{n} MB",
    sizeGb: "{n} GB",
    percent: "{n}%",
    seconds: "{n} से.",
    priceCredits: "≈ 700 क्रेडिट",
    priceFree: "मुफ़्त",
    timeDirector: "10–25 मिनट",
    timeUsual: "≈ 2 मिनट",
    busyWait: "अभी चल रहा है: {what}। इसके पूरा होने तक रुकिए या “रद्द करें” दबाइए।",
    afterAllow: "“इजाज़त दें” के बाद दिखेगा",
    allow: "इजाज़त दें",
    connect: "जोड़ें",
    cloud: "क्लाउड",
    inCloud: "क्लाउड में",
    back: "वापस",
    cancel: "रद्द करें",
    cancelling: "रद्द हो रहा है…",
    close: "बंद करें",
    done: "हो गया",
    episodeOf: "“{title}”, एपिसोड {n}",
    episodeN: "एपिसोड {n}",
    modeDirector: "डायरेक्टर",
    modeUsual: "सामान्य मोड",
    howToShoot: "कैसे शूट करें",
    whoWrites: "स्क्रिप्ट कौन लिखेगा",
    memoryToggle: "घर की मेमोरी से रुचियाँ लें",
    newSeries: "नई सीरीज़",
    shootFirst: "पहला एपिसोड शूट करें",
    settingsTitle: "“फ़ीड” की सेटिंग्स",
    rightsTitle: "“फ़ीड” को आपकी “हाँ” चाहिए",
    modelNone: "अभी कोई मॉडल नहीं — एपिसोड लिखने वाला कोई नहीं",
    modelAria: "एपिसोड लिखने वाला मॉडल",
    modelSmart: "“दिमाग़” जैसा ही: “स्मार्ट”",
    modelFast: "“दिमाग़” का “तेज़”",
    modelGone: "{model} — जुड़ा नहीं है",
    voiceNone: "इस कंप्यूटर पर अभी कोई आवाज़ नहीं",
    voiceAdd: "आवाज़ जोड़ें",
    voiceKeyHint: "ElevenLabs की key भी वहीं है (“क्लाउड आवाज़ें”): वॉइस सर्वर के बिना क्लाउड से आवाज़ें, हर एपिसोड पर प्लान के लगभग 650 अक्षर।",
    voiceGone: "“{name}” इस कंप्यूटर पर नहीं है — कोई आवाज़ चुनें",
    voiceOnComputer: "इस कंप्यूटर पर",
    voicePublish: "पब्लिश कर सकते हैं",
    voiceSelfOnly: "सिर्फ़ अपने लिए",
    voiceMore: {"one":"{count} और आवाज़","other":"{count} और आवाज़ें"},
    modeDataTitle: "सामान्य",
    modeDataText: "तैयार लुक और सेट, एपिसोड कुछ ही मिनट में।",
    modeDataMeta: "आपका “दिमाग़” लिखता है · छह लुक",
    modeDirectorTitle: "डायरेक्टर",
    modeDirectorText: "मॉडल हर एपिसोड को कोड में बनाता है: अपने सेट, रोशनी, कैमरा।",
    modeDirectorMeta: "10–25 मिनट · दमदार मॉडल चाहिए",
    modeDirectorBadge: "बेहतर तस्वीर",
    storyLabel: "कहानी किस बारे में है",
    storyLanguage: "कहानी की भाषा",
    storyMore: "तीन और",
    storyOwnPlaceholder: "या अपनी कहानी: “एक बिल्ली जो घर ढूँढ रही है”",
    storyOwnAria: "अपनी कहानी का आइडिया",
    setupNeedYes: "आपकी “हाँ” के बिना “फ़ीड” एपिसोड न लिख सकता है, न डब कर सकता है",
    setupLabel: "फ़ीड · शुरुआत",
    setupTitle: "आपकी पहली सीरीज़",
    setupLead: "आपका कंप्यूटर मिनी-सीरीज़ शूट करता है: दोराहे पर आप चुनते हैं, और कहानी आगे बढ़ती है।",
    setupVoice: "कहानी किसकी आवाज़ में",
    setupNoModel: "मॉडल के बिना एपिसोड नहीं लिखा जा सकता: ऊपर “जोड़ें” से कोई मॉडल जोड़ें।",
    setupBusy: "अभी चल रहा है: {what}। नई सीरीज़ इसके बाद शुरू होगी।",
    setupStarting: "शुरू हो रहा है…",
    setupStart: "शुरू करें",
    setupVoiceHint: "बोलकर: “फ़ीड, शुरू करो” · “फ़ीड, कहानी जिसमें…” · “फ़ीड, डायरेक्टर”",
    stepScriptDirector: "डायरेक्टर एपिसोड लिख रहा है",
    stepScript: "स्क्रिप्ट",
    stepScriptDoneNext: "आपके चुनाव और रेटिंग के साथ",
    stepScriptDoneFirst: "डायलॉग और दोराहा",
    stepVoice: "आवाज़",
    stepVoiceBy: "{name} की आवाज़ में",
    stepVoiceDone: "डायलॉग डब हो गए",
    stepRender: "रेंडर",
    stepPicture: "तस्वीर",
    stepPictureDone: "फ़्रेम तैयार",
    stepCheck: "जाँच",
    stepCheckWhat: "लंबाई, आवाज़, फ़्रेम",
    buildingLabel: "फ़ीड · पहला एपिसोड",
    buildingTitle: "“{title}” का पहला एपिसोड शूट हो रहा है",
    buildingSeries: "सीरीज़",
    buildingWorld: "सीरीज़ की दुनिया",
    buildingWorldPending: "मॉडल दुनिया गढ़ रहा है…",
    buildingAway: "आप दूसरे काम कर सकते हैं: एपिसोड यहीं आ जाएगा, और तैयार होने पर स्पीकर बता देगा।",
    buildingHere: "इसी कंप्यूटर पर बना",
    buildingVoice: "आवाज़: {name}",
    nextFork: "एपिसोड {n} की दोनों राहें",
    nextPicked: "आपने चुना {mark} {title}",
    nextLiked: "पसंद आया",
    nextDisliked: "पसंद नहीं आया",
    nextPrevious: "पिछला एपिसोड",
    nextTitleDirector: "डायरेक्टर अगला एपिसोड शूट कर रहा है",
    nextTitle: "अगला एपिसोड शूट हो रहा है",
    nextElapsed: "{time} से चल रहा है",
    nextUsualDirector: "आम तौर पर 10–25 मिनट",
    nextUsual: "आम तौर पर 1.5–2 मिनट",
    playerArchived: "वीडियो हटा दिया गया: सिर्फ़ टेक्स्ट बचा है",
    playerNone: "वीडियो नहीं है",
    playerMine: "आपका चुनाव",
    playerFull: "फ़ुल स्क्रीन",
    shareLine: "डायलॉग {n}, कुल {total}",
    shareTitle: "एपिसोड {n} शेयर करें",
    shareWhat: "क्या भेजना है",
    shareVideo: "वीडियो",
    shareCard: "कार्ड",
    shareVideoTitle: "भेजने के लिए वीडियो की कॉपी",
    shareCardTitle: "एपिसोड कार्ड",
    shareVideoSub: "“{title}”, एपिसोड {n} · 720p, Telegram में भी चलता है",
    shareCardSub: "1080×1920 की एक तस्वीर: दोराहे का फ़्रेम, नाम, Deevi",
    shareSelfOnly: "आवाज़ “{name}” सिर्फ़ अपने लिए है ({license}): कमाई वाले वीडियो के लिए ठीक नहीं। फिर भी भेज सकते हैं, फ़ैसला आपका।",
    shareThisVoice: "यही वाली",
    shareNoLicense: "लाइसेंस पता नहीं",
    shareRevoice: "दोबारा डब करें: {name}",
    shareOwnVoice: "अपनी आवाज़ में",
    shareAsIs: "जैसा है वैसा भेजें",
    sharePrepareVideo: "वीडियो तैयार करें",
    sharePrepareCard: "कार्ड तैयार करें",
    sharePrepareThen: "फिर चुनें कि कहाँ भेजना है",
    shareTelegram: "Telegram चैनल पर",
    shareWatch: "“देखो और चुनो” लिंक",
    shareBusy: "अभी चल रहा है: {what} — इसके बाद भेज सकते हैं।",
    shareWatchExists: "लिंक पहले से है: गेटवे का पता + {path}",
    elevenNoKey: "गेटवे में अभी ElevenLabs की key नहीं है",
    elevenNoAnswer: "ElevenLabs ने जवाब नहीं दिया: {problem}",
    elevenOn: "ElevenLabs जुड़ गया",
    elevenVoices: {"one":"{count} आवाज़ — ऊपर सूची में","other":"{count} आवाज़ें — ऊपर सूची में"},
    elevenLoading: "आवाज़ें लोड हो रही हैं…",
    elevenLeft: "{limit} में से {left} अक्षर बचे · हर एपिसोड पर लगभग 650",
    elevenAbout: " — आपकी अपनी key पर आवाज़ें, इस कंप्यूटर पर वॉइस सर्वर के बिना। हर एपिसोड पर प्लान के लगभग 650 अक्षर।",
    elevenWhere: "Key गेटवे रखता है, “फ़ीड” उसे नहीं देखता: इसे पैनल में डालें, “किरदार” → “आवाज़” → “क्लाउड आवाज़ें”।",
    elevenOpenVoice: "“आवाज़” खोलें",
    elevenChecking: "जाँच हो रही है…",
    elevenCheck: "जाँचें",
    castGone: "{name} — अभी उपलब्ध नहीं",
    castSelf: "अपने लिए",
    castTitle: "“{title}” की आवाज़ें",
    castNarrator: "सूत्रधार",
    castSecond: "दूसरी आवाज़",
    castSecondAuto: "सूत्रधार की जोड़ी",
    castCharacter: "“{name}”",
    castByNarrator: "सूत्रधार",
    castFromNext: "अगले एपिसोड से। तैयार एपिसोड के लिए “दोबारा डब करें”।",
    castNone: "बोलने वाले किरदार मॉडल पहले एपिसोड में चुनता है। आप ख़ुद भी कह सकते हैं: “फ़ीड, रेडियो की आवाज़ एडम”।",
    settingsForgetAllQ: "आपकी पसंद के बारे में सब भूल जाएँ?",
    settingsForgetWishesQ: "आपकी इच्छाएँ भूल जाएँ?",
    settingsForgetRatingsQ: "आपकी रेटिंग भूल जाएँ?",
    settingsForgetText: "यह वापस नहीं होगा: फ़ीड शुरू से पसंद समझना शुरू करेगा।",
    settingsForget: "भूल जाएँ",
    settingsVoice: "आवाज़",
    settingsMemory: "मेमोरी",
    settingsMemoryCloud: "मॉडल क्लाउड में है: आपकी रुचियाँ अनुरोध के साथ वहाँ जाएँगी",
    settingsAhead: "पहले से",
    settingsAheadText: "आपके चुनते ही अगला एपिसोड शूट करें",
    settingsNight: "सुबह तक",
    settingsNightText: "दोराहा चुना हो तो रात में एपिसोड शूट करें",
    settingsKeep: "रखें",
    settingsKeepAria: "कितने एपिसोड वीडियो के रूप में रखें",
    settingsKeepText: {"one":"एपिसोड वीडियो के रूप में · अभी {size}","other":"एपिसोड वीडियो के रूप में · अभी {size}"},
    settingsTaste: "फ़ीड आपके बारे में क्या जानता है",
    settingsTasteNone: "अभी कुछ नहीं: दो-एक एपिसोड को रेटिंग दें।",
    settingsForgetRatings: "रेटिंग भूल जाएँ",
    settingsForgetWishes: "इच्छाएँ भूल जाएँ",
    settingsForgetAll: "सब भूल जाएँ",
    settingsTasteWhere: "“फ़ीड” फ़ोल्डर में रखा जाता है। DuoWave की मेमोरी में तभी जाता है, जब आप ख़ुद इसे चालू करें।",
    settingsSpent: {"one":"ख़र्च: ~{credits} ElevenLabs क्रेडिट · मॉडल टोकन {tokensIn} → {tokensOut}","other":"ख़र्च: ~{credits} ElevenLabs क्रेडिट · मॉडल टोकन {tokensIn} → {tokensOut}"},
    settingsNewStory: "नई कहानी",
    feedDoneTelegram: "Telegram पर पब्लिश हुआ: {to}",
    feedDoneWatch: "“देखो और चुनो” लिंक: गेटवे का पता + {path}। 30 दिन तक चलेगा, वोट यहीं आएँगे।",
    feedSeries: "सीरीज़",
    feedFailed: "{title}: नहीं हो पाया — {error}",
    feedInterrupted: "{title}: बीच में रुक गया — {error}",
    feedRestarted: "गेटवे दोबारा शुरू हुआ",
    feedSilent: "बिना आवाज़ का ड्राफ़्ट",
    feedVoiceIt: "डब करें",
    feedFork: "दोराहा: सही विकल्प का अंदाज़ा लगाइए",
    feedYourChoice: "आपका चुनाव",
    feedVotes: "लिंक से वोट: ① {a} · ② {b}",
    feedLike: "पसंद आया",
    feedDislike: "पसंद नहीं आया",
    feedWhatsWrong: "क्या गड़बड़ है",
    feedPrev: "पिछला एपिसोड",
    feedNext: "अगला एपिसोड",
    feedPosition: "{n} / {total}",
    feedEmpty: "अभी कोई एपिसोड नहीं: “पहला एपिसोड शूट करें” दबाइए, कुछ ही मिनट में यहाँ आ जाएगा।",
    feedSeasonEnd: "सीज़न ख़त्म",
    feedGuessed: "{total} में से {right} सही",
    feedSeason2: "दूसरा सीज़न",
    feedSeason2Sub: "वही दुनिया और लुक, नया रहस्य।",
    feedOtherStory: "दूसरी कहानी",
    feedOtherStorySub: "तीन नए विकल्प, आपकी पसंद के हिसाब से।",
    feedAsk: "लिखें या स्पीकर से कहें: “फ़ीड, {hint}”",
    feedAskAria: "“फ़ीड” के लिए कमांड या इच्छा",
    feedSend: "भेजें",
    feedShare: "शेयर करें",
    feedGo: "आगे",
    feedShooting: "शूट हो रहा है",
    feedChooseFirst: "पहले चुनें",
    feedOpenFull: "फ़ुल स्क्रीन में खोलें",
    feedCapShooting: "एपिसोड तैयार होने पर स्पीकर बता देगा।",
    feedCapWaiting: "विकल्प का अंदाज़ा लगाइए, एपिसोड को रेटिंग दीजिए, फिर “आगे” दबाइए। फ़ीड अपने आप आगे नहीं बढ़ता।",
    feedCapChosen: "एपिसोड {n} में दोनों राहें दिखेंगी: पता चल जाएगा कि आपका अंदाज़ा सही था या नहीं।",
    feedCapWish: "अगले एपिसोड के लिए इच्छाएँ ऊपर वाले बॉक्स में लिखें।",
    feedNoAnswer: "“फ़ीड” जवाब नहीं दे रहा: {problem}",
  },
  id: {
    appTitle: "Feed",
    taskShooting: "Membuat episode",
    taskShareFile: "Menyiapkan file untuk dikirim",
    taskCard: "Menggambar kartu",
    taskRevoice: "Mengisi suara ulang",
    taskOwnVoice: "Menambahkan rekamanmu",
    taskTelegram: "Memublikasikan ke Telegram",
    taskWatch: "Menyiapkan tautan",
    hint1: "lanjut",
    hint2: "lebih gelap dan lebih pendek",
    hint3: "pertama",
    hint4: "tidak suka, membosankan",
    hint5: "tentang kucing detektif",
    sizeMb: "{n} MB",
    sizeGb: "{n} GB",
    percent: "{n}%",
    seconds: "{n} dtk",
    priceCredits: "≈ 700 kredit",
    priceFree: "gratis",
    timeDirector: "10–25 menit",
    timeUsual: "≈ 2 menit",
    busyWait: "Sedang berjalan: {what}. Tunggu sampai selesai atau tekan “Batal”.",
    afterAllow: "muncul setelah “Izinkan”",
    allow: "Izinkan",
    connect: "Hubungkan",
    cloud: "cloud",
    inCloud: "di cloud",
    back: "Kembali",
    cancel: "Batal",
    cancelling: "Membatalkan…",
    close: "Tutup",
    done: "Selesai",
    episodeOf: "“{title}”, episode {n}",
    episodeN: "Episode {n}",
    modeDirector: "sutradara",
    modeUsual: "mode biasa",
    howToShoot: "Cara membuat",
    whoWrites: "Siapa yang menulis naskah",
    memoryToggle: "pakai minat dari memori rumah",
    newSeries: "Serial baru",
    shootFirst: "Buat episode pertama",
    settingsTitle: "Pengaturan “Feed”",
    rightsTitle: "“Feed” butuh “ya” darimu",
    modelNone: "belum ada model, jadi belum ada yang menulis episode",
    modelAria: "Model yang menulis episode",
    modelSmart: "Sama seperti “Otak”: “Pintar”",
    modelFast: "“Cepat” dari “Otak”",
    modelGone: "{model} tidak terhubung",
    voiceNone: "Belum ada suara di komputer ini",
    voiceAdd: "Tambah suara",
    voiceKeyHint: "Kunci ElevenLabs juga ada di sana (“Suara cloud”): suara dari cloud tanpa server suara, sekitar 650 karakter paket per episode.",
    voiceGone: "“{name}” tidak ada di komputer ini, pilih suara lain",
    voiceOnComputer: "di komputer ini",
    voicePublish: "boleh dipublikasikan",
    voiceSelfOnly: "hanya untuk diri sendiri",
    voiceMore: {"other":"{count} suara lagi"},
    modeDataTitle: "Biasa",
    modeDataText: "Gaya dan latar siap pakai, satu episode dalam beberapa menit.",
    modeDataMeta: "ditulis oleh “Otak” · enam gaya",
    modeDirectorTitle: "Sutradara",
    modeDirectorText: "Model menggambar tiap episode dengan kode: latar, cahaya, dan kamera sendiri.",
    modeDirectorMeta: "10–25 menit · perlu model yang kuat",
    modeDirectorBadge: "gambar lebih kaya",
    storyLabel: "Tentang apa ceritanya",
    storyLanguage: "Bahasa cerita",
    storyMore: "Tiga lagi",
    storyOwnPlaceholder: "Atau idemu sendiri: “tentang kucing yang mencari rumah”",
    storyOwnAria: "Idemu sendiri",
    setupNeedYes: "tanpa “ya” darimu, “Feed” tidak bisa menulis atau mengisi suara episode",
    setupLabel: "Feed · mulai",
    setupTitle: "Serial pertamamu",
    setupLead: "Mini-serial yang dibuat komputermu: kamu memilih di percabangan, dan ceritanya berlanjut.",
    setupVoice: "Suara siapa yang bercerita",
    setupNoModel: "Episode tidak bisa ditulis tanpa model: hubungkan satu lewat “Hubungkan” di atas.",
    setupBusy: "Sedang berjalan: {what}. Serial baru dimulai setelah itu.",
    setupStarting: "Memulai…",
    setupStart: "Mulai",
    setupVoiceHint: "Dengan suara: “Feed, mulai” · “Feed, cerita tentang…” · “Feed, sutradara”",
    stepScriptDirector: "Sutradara menulis episode",
    stepScript: "Naskah",
    stepScriptDoneNext: "dengan pilihan dan penilaianmu",
    stepScriptDoneFirst: "dialog dan percabangan",
    stepVoice: "Suara",
    stepVoiceBy: "dibacakan oleh {name}",
    stepVoiceDone: "dialog sudah diisi suara",
    stepRender: "Render",
    stepPicture: "Gambar",
    stepPictureDone: "bingkai siap",
    stepCheck: "Pemeriksaan",
    stepCheckWhat: "durasi, suara, bingkai",
    buildingLabel: "Feed · episode pertama",
    buildingTitle: "Membuat “{title}”, episode 1",
    buildingSeries: "serial",
    buildingWorld: "Dunia serial ini",
    buildingWorldPending: "Model sedang merancang dunianya…",
    buildingAway: "Kamu bisa mengerjakan hal lain. Episodenya akan muncul di sini, dan speaker akan memberi tahu kalau sudah siap.",
    buildingHere: "dibuat di komputer ini",
    buildingVoice: "suara: {name}",
    nextFork: "kedua cabang episode {n}",
    nextPicked: "kamu memilih {mark} {title}",
    nextLiked: "disukai",
    nextDisliked: "tidak disukai",
    nextPrevious: "episode sebelumnya",
    nextTitleDirector: "Sutradara sedang membuat episode berikutnya",
    nextTitle: "Membuat episode berikutnya",
    nextElapsed: "berjalan {time}",
    nextUsualDirector: "biasanya 10–25 menit",
    nextUsual: "biasanya 1,5–2 menit",
    playerArchived: "Video dihapus: hanya teksnya yang disimpan",
    playerNone: "Tidak ada video",
    playerMine: "PILIHANMU",
    playerFull: "Layar penuh",
    shareLine: "Baris {n} dari {total}",
    shareTitle: "Bagikan episode {n}",
    shareWhat: "Apa yang dikirim",
    shareVideo: "Video",
    shareCard: "Kartu",
    shareVideoTitle: "Salinan video untuk dikirim",
    shareCardTitle: "Kartu episode",
    shareVideoSub: "“{title}”, episode {n} · 720p, bisa juga di Telegram",
    shareCardSub: "Satu gambar 1080×1920: bingkai percabangan, judul, Deevi",
    shareSelfOnly: "Suara “{name}” hanya untuk diri sendiri ({license}): tidak cocok untuk video yang dimonetisasi. Kamu tetap bisa mengirimnya, keputusannya ada padamu.",
    shareThisVoice: "suara ini",
    shareNoLicense: "lisensi tidak diketahui",
    shareRevoice: "Isi suara ulang: {name}",
    shareOwnVoice: "Dengan suaramu sendiri",
    shareAsIs: "Kirim apa adanya",
    sharePrepareVideo: "Siapkan video",
    sharePrepareCard: "Siapkan kartu",
    sharePrepareThen: "lalu pilih ke mana dikirim",
    shareTelegram: "Ke kanal Telegram",
    shareWatch: "Tautan “Tonton dan pilih”",
    shareBusy: "Sedang berjalan: {what}. Kamu bisa mengirim setelah itu.",
    shareWatchExists: "Tautannya sudah ada: alamat gateway + {path}",
    elevenNoKey: "belum ada kunci ElevenLabs di gateway",
    elevenNoAnswer: "ElevenLabs tidak menjawab: {problem}",
    elevenOn: "ElevenLabs terhubung",
    elevenVoices: {"other":"{count} suara ada di daftar atas"},
    elevenLoading: "memuat suara…",
    elevenLeft: "Sisa {left} dari {limit} karakter · sekitar 650 per episode",
    elevenAbout: " — suara dengan kuncimu sendiri, tanpa server suara di komputer ini. Sekitar 650 karakter paket per episode.",
    elevenWhere: "Gateway yang menyimpan kuncinya, dan “Feed” tidak melihatnya: tempel di panel, di “Karakter” → “Suara” → “Suara cloud”.",
    elevenOpenVoice: "Buka “Suara”",
    elevenChecking: "Memeriksa…",
    elevenCheck: "Periksa",
    castGone: "{name} sedang tidak tersedia",
    castSelf: "untuk diri sendiri",
    castTitle: "Suara di “{title}”",
    castNarrator: "Narator",
    castSecond: "Suara kedua",
    castSecondAuto: "pasangan narator",
    castCharacter: "“{name}”",
    castByNarrator: "narator",
    castFromNext: "Mulai episode berikutnya; untuk episode yang sudah jadi, pakai “Isi suara ulang”.",
    castNone: "Model memilih tokoh yang bersuara di episode pertama; kamu juga bisa bilang: “Feed, suara radio Adam”.",
    settingsForgetAllQ: "Lupakan semua tentang seleramu?",
    settingsForgetWishesQ: "Lupakan keinginanmu?",
    settingsForgetRatingsQ: "Lupakan penilaianmu?",
    settingsForgetText: "Ini tidak bisa dibatalkan: Feed akan mulai memilih dari nol.",
    settingsForget: "Lupakan",
    settingsVoice: "Suara",
    settingsMemory: "Memori",
    settingsMemoryCloud: "model ada di cloud: minatmu akan ikut terkirim bersama permintaan",
    settingsAhead: "Lebih dulu",
    settingsAheadText: "buat episode berikutnya begitu kamu memilih",
    settingsNight: "Sebelum pagi",
    settingsNightText: "buat episode di malam hari kalau percabangan sudah dipilih",
    settingsKeep: "Simpan",
    settingsKeepAria: "Berapa episode yang disimpan sebagai video",
    settingsKeepText: {"other":"episode sebagai video · sekarang {size}"},
    settingsTaste: "Apa yang Feed tahu tentangmu",
    settingsTasteNone: "Belum ada: nilai dulu beberapa episode.",
    settingsForgetRatings: "Lupakan penilaian",
    settingsForgetWishes: "Lupakan keinginan",
    settingsForgetAll: "Lupakan semuanya",
    settingsTasteWhere: "Disimpan di folder “Feed”; tidak masuk ke memori DuoWave kecuali kamu sendiri yang menyalakannya.",
    settingsSpent: {"other":"Terpakai: ~{credits} kredit ElevenLabs · token model {tokensIn} → {tokensOut}"},
    settingsNewStory: "Cerita baru",
    feedDoneTelegram: "Dipublikasikan ke Telegram: {to}",
    feedDoneWatch: "Tautan “Tonton dan pilih”: alamat gateway + {path}, berlaku 30 hari; hasil suaranya masuk ke sini.",
    feedSeries: "Serial",
    feedFailed: "{title}: gagal, {error}",
    feedInterrupted: "{title}: terputus, {error}",
    feedRestarted: "gateway dimulai ulang",
    feedSilent: "draf tanpa suara",
    feedVoiceIt: "Isi suara",
    feedFork: "Percabangan: tebak opsi yang benar",
    feedYourChoice: "Pilihanmu",
    feedVotes: "Suara dari tautan: ① {a} · ② {b}",
    feedLike: "Suka",
    feedDislike: "Tidak suka",
    feedWhatsWrong: "Apa yang kurang",
    feedPrev: "Episode sebelumnya",
    feedNext: "Episode berikutnya",
    feedPosition: "{n} dari {total}",
    feedEmpty: "Belum ada episode: tekan “Buat episode pertama”, dan dalam beberapa menit episodenya muncul di sini.",
    feedSeasonEnd: "Musim selesai",
    feedGuessed: "{right} dari {total} tertebak",
    feedSeason2: "Musim kedua",
    feedSeason2Sub: "Dunia dan gaya yang sama, misteri baru.",
    feedOtherStory: "Cerita lain",
    feedOtherStorySub: "Tiga pilihan baru sesuai seleramu.",
    feedAsk: "Ketik atau bilang ke speaker: “Feed, {hint}”",
    feedAskAria: "Perintah atau keinginan untuk “Feed”",
    feedSend: "Kirim",
    feedShare: "Bagikan",
    feedGo: "Lanjut",
    feedShooting: "sedang dibuat",
    feedChooseFirst: "pilih dulu",
    feedOpenFull: "Buka layar penuh",
    feedCapShooting: "Speaker akan memberi tahu kalau episodenya sudah siap.",
    feedCapWaiting: "Tebak opsinya, nilai episodenya, lalu tekan “Lanjut”. Feed tidak berlanjut sendiri.",
    feedCapChosen: "Episode {n} akan menampilkan kedua cabang, jadi kamu akan tahu tebakanmu benar atau tidak.",
    feedCapWish: "Tulis keinginan untuk episode berikutnya di kolom atas.",
    feedNoAnswer: "“Feed” tidak menjawab: {problem}",
  },
  tl: {
    appTitle: "Feed",
    taskShooting: "Kinukunan ang episode",
    taskShareFile: "Inihahanda ang file na ipapadala",
    taskCard: "Ginuguhit ang card",
    taskRevoice: "Binobosesan ulit",
    taskOwnVoice: "Idinadagdag ang recording mo",
    taskTelegram: "Pag-publish sa Telegram",
    taskWatch: "Inihahanda ang link",
    hint1: "susunod",
    hint2: "mas madilim at mas maikli",
    hint3: "una",
    hint4: "hindi ko gusto, boring",
    hint5: "tungkol sa pusang detektib",
    sizeMb: "{n} MB",
    sizeGb: "{n} GB",
    percent: "{n}%",
    seconds: "{n} s",
    priceCredits: "≈ 700 credit",
    priceFree: "libre",
    timeDirector: "10–25 min",
    timeUsual: "≈ 2 min",
    busyWait: "Tumatakbo ngayon: {what}. Hintayin ito, o pindutin ang “Kanselahin”.",
    afterAllow: "lalabas pagkatapos ng “Payagan”",
    allow: "Payagan",
    connect: "Ikonekta",
    cloud: "cloud",
    inCloud: "sa cloud",
    back: "Bumalik",
    cancel: "Kanselahin",
    cancelling: "Kinakansela…",
    close: "Isara",
    done: "Tapos na",
    episodeOf: "“{title}”, episode {n}",
    episodeN: "Episode {n}",
    modeDirector: "direktor",
    modeUsual: "normal mode",
    howToShoot: "Paano kukunan",
    whoWrites: "Sino ang susulat ng script",
    memoryToggle: "gamitin ang mga hilig mula sa memorya ng bahay",
    newSeries: "Bagong serye",
    shootFirst: "Kunan ang unang episode",
    settingsTitle: "Settings ng “Feed”",
    rightsTitle: "Kailangan ng “Feed” ang “oo” mo",
    modelNone: "wala pang modelo, walang susulat ng episode",
    modelAria: "Ang modelong sumusulat ng mga episode",
    modelSmart: "Pareho sa “Utak”: “Matalino”",
    modelFast: "“Mabilis” mula sa “Utak”",
    modelGone: "{model}: hindi nakakonekta",
    voiceNone: "Wala pang boses sa computer na ito",
    voiceAdd: "Magdagdag ng boses",
    voiceKeyHint: "Nandoon din ang ElevenLabs key (“Mga boses sa cloud”): mga boses mula sa cloud nang walang voice server, mga 650 character ng plan kada episode.",
    voiceGone: "Wala sa computer na ito ang “{name}”, pumili ng ibang boses",
    voiceOnComputer: "sa computer na ito",
    voicePublish: "puwedeng i-publish",
    voiceSelfOnly: "para sa iyo lang",
    voiceMore: {"one":"{count} pang boses","other":"{count} pang boses"},
    modeDataTitle: "Normal",
    modeDataText: "Handa nang itsura at mga set, isang episode sa loob ng ilang minuto.",
    modeDataMeta: "isinusulat ng “Utak” mo · anim na itsura",
    modeDirectorTitle: "Direktor",
    modeDirectorText: "Iginuguhit ng modelo ang bawat episode sa code: sariling mga set, ilaw at camera.",
    modeDirectorMeta: "10–25 min · kailangan ng malakas na modelo",
    modeDirectorBadge: "mas magandang larawan",
    storyLabel: "Tungkol saan ang kuwento",
    storyLanguage: "Wika ng kuwento",
    storyMore: "Tatlo pa",
    storyOwnPlaceholder: "O sarili mong ideya: “tungkol sa pusang naghahanap ng tahanan”",
    storyOwnAria: "Sarili mong ideya",
    setupNeedYes: "kung wala ang “oo” mo, hindi makakasulat o makakapagboses ng episode ang “Feed”",
    setupLabel: "Feed · pagsisimula",
    setupTitle: "Ang una mong serye",
    setupLead: "Mga mini-series na kinukunan ng computer mo: pipili ka sa sangandaan, at tuloy ang kuwento.",
    setupVoice: "Kaninong boses ang magkukuwento",
    setupNoModel: "Hindi maisusulat ang episode kung walang modelo: magkonekta ng isa gamit ang “Ikonekta” sa itaas.",
    setupBusy: "Tumatakbo ngayon: {what}. Magsisimula ang bagong serye pagkatapos nito.",
    setupStarting: "Sinisimulan…",
    setupStart: "Simulan",
    setupVoiceHint: "Sa boses: “Feed, simulan” · “Feed, kuwento tungkol sa…” · “Feed, direktor”",
    stepScriptDirector: "Isinusulat ng direktor ang episode",
    stepScript: "Script",
    stepScriptDoneNext: "kasama ang pinili mo at mga rating",
    stepScriptDoneFirst: "mga linya at ang sangandaan",
    stepVoice: "Boses",
    stepVoiceBy: "binabasa ni {name}",
    stepVoiceDone: "nabosesan na ang mga linya",
    stepRender: "Render",
    stepPicture: "Larawan",
    stepPictureDone: "handa na ang mga frame",
    stepCheck: "Pagsusuri",
    stepCheckWhat: "haba, tunog, frame",
    buildingLabel: "Feed · unang episode",
    buildingTitle: "Kinukunan ang “{title}”, episode 1",
    buildingSeries: "serye",
    buildingWorld: "Ang mundo ng serye",
    buildingWorldPending: "Binubuo ng modelo ang mundo…",
    buildingAway: "Puwede kang gumawa ng ibang bagay. Lalabas dito ang episode, at sasabihin ng speaker kapag handa na ito.",
    buildingHere: "ginawa sa computer na ito",
    buildingVoice: "boses: {name}",
    nextFork: "parehong landas ng episode {n}",
    nextPicked: "pinili mo ang {mark} {title}",
    nextLiked: "nagustuhan",
    nextDisliked: "hindi nagustuhan",
    nextPrevious: "nakaraang episode",
    nextTitleDirector: "Kinukunan ng direktor ang susunod na episode",
    nextTitle: "Kinukunan ang susunod na episode",
    nextElapsed: "tumatakbo nang {time}",
    nextUsualDirector: "karaniwang 10–25 min",
    nextUsual: "karaniwang 1.5–2 min",
    playerArchived: "Binura ang video: text na lang ang natira",
    playerNone: "Walang video",
    playerMine: "PINILI MO",
    playerFull: "Full screen",
    shareLine: "Linya {n} sa {total}",
    shareTitle: "Ibahagi ang episode {n}",
    shareWhat: "Ano ang ipapadala",
    shareVideo: "Video",
    shareCard: "Card",
    shareVideoTitle: "Kopya ng video na ipapadala",
    shareCardTitle: "Card ng episode",
    shareVideoSub: "“{title}”, episode {n} · 720p, gumagana rin sa Telegram",
    shareCardSub: "Isang larawang 1080×1920: ang frame ng sangandaan, ang pamagat, si Deevi",
    shareSelfOnly: "Para sa iyo lang ang boses na “{name}” ({license}): hindi ito bagay sa mga video na may kita. Puwede mo pa rin itong ipadala, ikaw ang bahala.",
    shareThisVoice: "ito",
    shareNoLicense: "hindi alam ang lisensya",
    shareRevoice: "Bosesan ulit: {name}",
    shareOwnVoice: "Sa sarili mong boses",
    shareAsIs: "Ipadala nang ganito",
    sharePrepareVideo: "Ihanda ang video",
    sharePrepareCard: "Ihanda ang card",
    sharePrepareThen: "tapos pipiliin kung saan ipapadala",
    shareTelegram: "Sa Telegram channel",
    shareWatch: "Link na “Manood at pumili”",
    shareBusy: "Tumatakbo ngayon: {what}. Makakapagpadala ka pagkatapos nito.",
    shareWatchExists: "May link na: address ng gateway + {path}",
    elevenNoKey: "wala pang ElevenLabs key sa gateway",
    elevenNoAnswer: "Hindi sumagot ang ElevenLabs: {problem}",
    elevenOn: "Nakakonekta ang ElevenLabs",
    elevenVoices: {"one":"{count} boses, nasa listahan sa itaas","other":"{count} boses, nasa listahan sa itaas"},
    elevenLoading: "nilo-load ang mga boses…",
    elevenLeft: "{left} sa {limit} character ang natitira · mga 650 kada episode",
    elevenAbout: ": mga boses gamit ang sarili mong key, nang walang voice server sa computer na ito. Mga 650 character ng plan kada episode.",
    elevenWhere: "Ang gateway ang nag-iingat ng key, at hindi ito nakikita ng “Feed”: i-paste ito sa panel, sa “Karakter” → “Boses” → “Mga boses sa cloud”.",
    elevenOpenVoice: "Buksan ang “Boses”",
    elevenChecking: "Sinusuri…",
    elevenCheck: "Suriin",
    castGone: "{name}: hindi available ngayon",
    castSelf: "para sa iyo",
    castTitle: "Mga boses ng “{title}”",
    castNarrator: "Narrator",
    castSecond: "Pangalawang boses",
    castSecondAuto: "kapares ng narrator",
    castCharacter: "“{name}”",
    castByNarrator: "narrator",
    castFromNext: "Simula sa susunod na episode. Para sa mga tapos nang episode, gamitin ang “Bosesan ulit”.",
    castNone: "Ang modelo ang pipili ng mga karakter na may boses sa unang episode. Puwede mo rin itong sabihin: “Feed, boses ng radyo Adam”.",
    settingsForgetAllQ: "Kalimutan ang lahat tungkol sa panlasa mo?",
    settingsForgetWishesQ: "Kalimutan ang mga hiling mo?",
    settingsForgetRatingsQ: "Kalimutan ang mga rating mo?",
    settingsForgetText: "Hindi na ito maibabalik: magsisimula ulit sa simula ang pagpili ng feed.",
    settingsForget: "Kalimutan",
    settingsVoice: "Boses",
    settingsMemory: "Memorya",
    settingsMemoryCloud: "nasa cloud ang modelo: kasama sa request na ipapadala roon ang mga hilig mo",
    settingsAhead: "Nang maaga",
    settingsAheadText: "kunan agad ang susunod pagkapili mo",
    settingsNight: "Pagdating ng umaga",
    settingsNightText: "kumuha ng episode sa gabi kung napili na ang sangandaan",
    settingsKeep: "Itago",
    settingsKeepAria: "Ilang episode ang itatago bilang video",
    settingsKeepText: {"one":"episode bilang video · ngayon {size}","other":"episode bilang video · ngayon {size}"},
    settingsTaste: "Ano ang alam ng feed tungkol sa iyo",
    settingsTasteNone: "Wala pa: mag-rate ng ilang episode.",
    settingsForgetRatings: "Kalimutan ang mga rating",
    settingsForgetWishes: "Kalimutan ang mga hiling",
    settingsForgetAll: "Kalimutan lahat",
    settingsTasteWhere: "Nakatago sa folder ng “Feed”. Hindi ito napupunta sa memorya ng DuoWave maliban kung ikaw mismo ang mag-on nito.",
    settingsSpent: {"one":"Nagastos: ~{credits} credit ng ElevenLabs · token ng modelo {tokensIn} → {tokensOut}","other":"Nagastos: ~{credits} credit ng ElevenLabs · token ng modelo {tokensIn} → {tokensOut}"},
    settingsNewStory: "Bagong kuwento",
    feedDoneTelegram: "Na-publish sa Telegram: {to}",
    feedDoneWatch: "Link na “Manood at pumili”: address ng gateway + {path}, sa loob ng 30 araw. Dito darating ang mga boto.",
    feedSeries: "Serye",
    feedFailed: "{title}: pumalya, {error}",
    feedInterrupted: "{title}: naantala, {error}",
    feedRestarted: "nag-restart ang gateway",
    feedSilent: "tahimik na draft",
    feedVoiceIt: "Bosesan",
    feedFork: "Sangandaan: hulaan ang tamang option",
    feedYourChoice: "Pinili mo",
    feedVotes: "Mga boto mula sa link: ① {a} · ② {b}",
    feedLike: "Gusto ko",
    feedDislike: "Ayoko",
    feedWhatsWrong: "Ano ang mali",
    feedPrev: "Nakaraang episode",
    feedNext: "Susunod na episode",
    feedPosition: "{n} sa {total}",
    feedEmpty: "Wala pang episode: pindutin ang “Kunan ang unang episode” at lalabas ito rito sa loob ng ilang minuto.",
    feedSeasonEnd: "Tapos na ang season",
    feedGuessed: "{right} sa {total} ang nahulaan",
    feedSeason2: "Ikalawang season",
    feedSeason2Sub: "Parehong mundo at itsura, bagong misteryo.",
    feedOtherStory: "Ibang kuwento",
    feedOtherStorySub: "Tatlong bagong pagpipilian, ayon sa panlasa mo.",
    feedAsk: "I-type o sabihin sa speaker: “Feed, {hint}”",
    feedAskAria: "Utos o hiling para sa “Feed”",
    feedSend: "Ipadala",
    feedShare: "Ibahagi",
    feedGo: "Susunod",
    feedShooting: "kinukunan",
    feedChooseFirst: "pumili muna",
    feedOpenFull: "Buksan nang full screen",
    feedCapShooting: "Sasabihin ng speaker kapag handa na ang episode.",
    feedCapWaiting: "Hulaan ang option at i-rate ang episode, tapos pindutin ang “Susunod”. Hindi kusang tumutuloy ang feed.",
    feedCapChosen: "Ipapakita ng episode {n} ang parehong landas, at makikita mo kung tama ang hula mo.",
    feedCapWish: "Isulat sa field sa itaas ang mga hiling para sa susunod na episode.",
    feedNoAnswer: "Hindi sumasagot ang “Feed”: {problem}",
  },
  ur: {
    appTitle: "فیڈ",
    taskShooting: "قسط بن رہی ہے",
    taskShareFile: "بھیجنے کے لیے فائل تیار ہو رہی ہے",
    taskCard: "کارڈ بن رہا ہے",
    taskRevoice: "دوبارہ آواز دی جا رہی ہے",
    taskOwnVoice: "آپ کی ریکارڈنگ شامل ہو رہی ہے",
    taskTelegram: "ٹیلی گرام پر شائع ہو رہی ہے",
    taskWatch: "لنک تیار ہو رہا ہے",
    hint1: "آگے",
    hint2: "زیادہ تاریک اور چھوٹی",
    hint3: "پہلا",
    hint4: "پسند نہیں آئی، بورنگ",
    hint5: "ایک جاسوس بلی کی کہانی",
    sizeMb: "{n} MB",
    sizeGb: "{n} GB",
    percent: "{n}%",
    seconds: "{n} سیکنڈ",
    priceCredits: "≈ 700 کریڈٹ",
    priceFree: "مفت",
    timeDirector: "10–25 منٹ",
    timeUsual: "≈ 2 منٹ",
    busyWait: "ابھی چل رہا ہے: {what}۔ اس کا انتظار کریں یا “منسوخ” دبائیں۔",
    afterAllow: "“اجازت دیں” کے بعد نظر آئے گا",
    allow: "اجازت دیں",
    connect: "جوڑیں",
    cloud: "کلاؤڈ",
    inCloud: "کلاؤڈ میں",
    back: "واپس",
    cancel: "منسوخ",
    cancelling: "منسوخ ہو رہا ہے…",
    close: "بند کریں",
    done: "ہو گیا",
    episodeOf: "“{title}”، قسط {n}",
    episodeN: "قسط {n}",
    modeDirector: "ڈائریکٹر",
    modeUsual: "عام موڈ",
    howToShoot: "کیسے بنائیں",
    whoWrites: "اسکرپٹ کون لکھے",
    memoryToggle: "گھر کی میموری سے دلچسپیاں استعمال کریں",
    newSeries: "نئی سیریز",
    shootFirst: "پہلی قسط بنائیں",
    settingsTitle: "“فیڈ” کی ترتیبات",
    rightsTitle: "“فیڈ” کو آپ کی “ہاں” چاہیے",
    modelNone: "ابھی کوئی ماڈل نہیں — قسط لکھنے والا کوئی نہیں",
    modelAria: "قسطیں لکھنے والا ماڈل",
    modelSmart: "“دماغ” والا ہی: “ذہین”",
    modelFast: "“دماغ” کا “تیز”",
    modelGone: "{model} جڑا ہوا نہیں",
    voiceNone: "اس کمپیوٹر پر ابھی کوئی آواز نہیں",
    voiceAdd: "آواز شامل کریں",
    voiceKeyHint: "ElevenLabs کی کلید بھی وہیں ہے (“کلاؤڈ آوازیں”): آواز سرور کے بغیر کلاؤڈ سے آوازیں، فی قسط پلان کے تقریباً 650 حروف۔",
    voiceGone: "“{name}” اس کمپیوٹر پر نہیں ہے، کوئی آواز چنیں",
    voiceOnComputer: "اس کمپیوٹر پر",
    voicePublish: "شائع کی جا سکتی ہے",
    voiceSelfOnly: "صرف اپنے لیے",
    voiceMore: {"one":"{count} اور آواز","other":"{count} اور آوازیں"},
    modeDataTitle: "عام",
    modeDataText: "تیار انداز اور سیٹ، قسط چند منٹ میں۔",
    modeDataMeta: "آپ کا “دماغ” لکھتا ہے · چھ انداز",
    modeDirectorTitle: "ڈائریکٹر",
    modeDirectorText: "ماڈل ہر قسط کوڈ میں بناتا ہے: اپنے سیٹ، روشنی، کیمرا۔",
    modeDirectorMeta: "10–25 منٹ · طاقتور ماڈل چاہیے",
    modeDirectorBadge: "زیادہ بھرپور تصویر",
    storyLabel: "کہانی کس بارے میں ہے",
    storyLanguage: "کہانی کی زبان",
    storyMore: "تین اور",
    storyOwnPlaceholder: "یا اپنا خیال: “ایک بلی جو گھر ڈھونڈ رہی ہے”",
    storyOwnAria: "اپنا خیال",
    setupNeedYes: "آپ کی “ہاں” کے بغیر “فیڈ” قسطیں نہ لکھ سکتی ہے نہ آواز دے سکتی ہے",
    setupLabel: "فیڈ · آغاز",
    setupTitle: "آپ کی پہلی سیریز",
    setupLead: "چھوٹی سیریز جو آپ کا کمپیوٹر بناتا ہے: دوراہے پر آپ چنتے ہیں اور کہانی آگے بڑھتی ہے۔",
    setupVoice: "کہانی کس کی آواز میں",
    setupNoModel: "ماڈل کے بغیر قسط نہیں لکھی جا سکتی: اوپر “جوڑیں” سے ایک ماڈل جوڑیں۔",
    setupBusy: "ابھی چل رہا ہے: {what}۔ نئی سیریز اس کے بعد شروع ہو گی۔",
    setupStarting: "شروع ہو رہی ہے…",
    setupStart: "شروع کریں",
    setupVoiceHint: "آواز سے: “فیڈ، شروع کرو” · “فیڈ، ایک کہانی … کے بارے میں” · “فیڈ، ڈائریکٹر”",
    stepScriptDirector: "ڈائریکٹر قسط لکھ رہا ہے",
    stepScript: "اسکرپٹ",
    stepScriptDoneNext: "آپ کے انتخاب اور ریٹنگ کے ساتھ",
    stepScriptDoneFirst: "مکالمے اور دوراہا",
    stepVoice: "آواز",
    stepVoiceBy: "{name} پڑھ رہا ہے",
    stepVoiceDone: "مکالموں کو آواز مل گئی",
    stepRender: "رینڈر",
    stepPicture: "تصویر",
    stepPictureDone: "فریم تیار",
    stepCheck: "جانچ",
    stepCheckWhat: "دورانیہ، آواز، فریم",
    buildingLabel: "فیڈ · پہلی قسط",
    buildingTitle: "“{title}” بن رہی ہے، قسط 1",
    buildingSeries: "سیریز",
    buildingWorld: "سیریز کی دنیا",
    buildingWorldPending: "ماڈل دنیا بنا رہا ہے…",
    buildingAway: "آپ دوسرے کام کر سکتے ہیں: قسط یہیں آئے گی اور تیار ہونے پر اسپیکر بتا دے گا۔",
    buildingHere: "اسی کمپیوٹر پر بنی",
    buildingVoice: "آواز: {name}",
    nextFork: "قسط {n} کی دونوں راہیں",
    nextPicked: "آپ نے چنا {mark} {title}",
    nextLiked: "پسند آئی",
    nextDisliked: "پسند نہیں آئی",
    nextPrevious: "پچھلی قسط",
    nextTitleDirector: "ڈائریکٹر اگلی قسط بنا رہا ہے",
    nextTitle: "اگلی قسط بن رہی ہے",
    nextElapsed: "{time} سے جاری",
    nextUsualDirector: "عموماً 10–25 منٹ",
    nextUsual: "عموماً 1.5–2 منٹ",
    playerArchived: "ویڈیو حذف ہو گئی: صرف متن محفوظ ہے",
    playerNone: "ویڈیو نہیں",
    playerMine: "آپ کا انتخاب",
    playerFull: "پوری اسکرین",
    shareLine: "مکالمہ {n} از {total}",
    shareTitle: "قسط {n} شیئر کریں",
    shareWhat: "کیا بھیجنا ہے",
    shareVideo: "ویڈیو",
    shareCard: "کارڈ",
    shareVideoTitle: "بھیجنے کے لیے ویڈیو کی کاپی",
    shareCardTitle: "قسط کا کارڈ",
    shareVideoSub: "“{title}”، قسط {n} · 720p، ٹیلی گرام میں بھی چلتی ہے",
    shareCardSub: "ایک 1080×1920 تصویر: دوراہے کا فریم، عنوان، Deevi",
    shareSelfOnly: "آواز “{name}” صرف اپنے لیے ہے ({license}): کمائی والی ویڈیوز کے لیے موزوں نہیں۔ پھر بھی بھیج سکتے ہیں، فیصلہ آپ کا ہے۔",
    shareThisVoice: "یہی",
    shareNoLicense: "لائسنس معلوم نہیں",
    shareRevoice: "دوبارہ آواز: {name}",
    shareOwnVoice: "اپنی آواز میں",
    shareAsIs: "جیسی ہے ویسی بھیجیں",
    sharePrepareVideo: "ویڈیو تیار کریں",
    sharePrepareCard: "کارڈ تیار کریں",
    sharePrepareThen: "پھر چنیں کہاں بھیجنا ہے",
    shareTelegram: "ٹیلی گرام چینل پر",
    shareWatch: "“دیکھو اور چنو” لنک",
    shareBusy: "ابھی چل رہا ہے: {what}۔ اس کے بعد بھیج سکتے ہیں۔",
    shareWatchExists: "لنک پہلے سے موجود ہے: گیٹ وے کا پتا + {path}",
    elevenNoKey: "گیٹ وے میں ابھی ElevenLabs کی کلید نہیں",
    elevenNoAnswer: "ElevenLabs نے جواب نہیں دیا: {problem}",
    elevenOn: "ElevenLabs جڑ گیا",
    elevenVoices: {"one":"{count} آواز، اوپر فہرست میں","other":"{count} آوازیں، اوپر فہرست میں"},
    elevenLoading: "آوازیں لوڈ ہو رہی ہیں…",
    elevenLeft: "{limit} میں سے {left} حروف باقی · فی قسط تقریباً 650",
    elevenAbout: " — آپ کی اپنی کلید پر آوازیں، اس کمپیوٹر پر آواز سرور کے بغیر۔ فی قسط پلان کے تقریباً 650 حروف۔",
    elevenWhere: "کلید گیٹ وے رکھتا ہے اور “فیڈ” اسے نہیں دیکھتی: اسے پینل میں ڈالیں، “کردار” → “آواز” → “کلاؤڈ آوازیں”۔",
    elevenOpenVoice: "“آواز” کھولیں",
    elevenChecking: "جانچ ہو رہی ہے…",
    elevenCheck: "جانچیں",
    castGone: "{name} ابھی دستیاب نہیں",
    castSelf: "اپنے لیے",
    castTitle: "“{title}” کی آوازیں",
    castNarrator: "راوی",
    castSecond: "دوسری آواز",
    castSecondAuto: "راوی کی جوڑی",
    castCharacter: "“{name}”",
    castByNarrator: "راوی",
    castFromNext: "اگلی قسط سے؛ تیار قسطوں کے لیے “دوبارہ آواز” استعمال کریں۔",
    castNone: "ماڈل پہلی قسط میں بولنے والے کردار چنتا ہے؛ آپ خود بھی کہہ سکتے ہیں: “فیڈ، ریڈیو کی آواز آدم”۔",
    settingsForgetAllQ: "آپ کی پسند کے بارے میں سب کچھ بھلا دیں؟",
    settingsForgetWishesQ: "آپ کی خواہشیں بھلا دیں؟",
    settingsForgetRatingsQ: "آپ کی ریٹنگز بھلا دیں؟",
    settingsForgetText: "یہ واپس نہیں ہو سکتا: فیڈ شروع سے پسند سیکھے گی۔",
    settingsForget: "بھلا دیں",
    settingsVoice: "آواز",
    settingsMemory: "میموری",
    settingsMemoryCloud: "ماڈل کلاؤڈ میں ہے: آپ کی دلچسپیاں درخواست کے ساتھ وہاں جائیں گی",
    settingsAhead: "پہلے سے",
    settingsAheadText: "انتخاب کے فوراً بعد اگلی قسط بنائیں",
    settingsNight: "صبح تک",
    settingsNightText: "اگر دوراہے پر انتخاب ہو چکا ہو تو رات کو قسط بنائیں",
    settingsKeep: "رکھیں",
    settingsKeepAria: "کتنی قسطیں ویڈیو کی شکل میں رکھنی ہیں",
    settingsKeepText: {"one":"قسط ویڈیو کی شکل میں · ابھی {size}","other":"قسطیں ویڈیو کی شکل میں · ابھی {size}"},
    settingsTaste: "فیڈ آپ کے بارے میں کیا جانتی ہے",
    settingsTasteNone: "ابھی کچھ نہیں: دو ایک قسطوں کو ریٹ کریں۔",
    settingsForgetRatings: "ریٹنگز بھلا دیں",
    settingsForgetWishes: "خواہشیں بھلا دیں",
    settingsForgetAll: "سب بھلا دیں",
    settingsTasteWhere: "“فیڈ” کے فولڈر میں محفوظ ہے؛ DuoWave کی میموری میں تب ہی جاتا ہے جب آپ خود یہ آن کریں۔",
    settingsSpent: {"one":"خرچ: ~{credits} ElevenLabs کریڈٹ · ماڈل ٹوکن {tokensIn} → {tokensOut}","other":"خرچ: ~{credits} ElevenLabs کریڈٹس · ماڈل ٹوکن {tokensIn} → {tokensOut}"},
    settingsNewStory: "نئی کہانی",
    feedDoneTelegram: "ٹیلی گرام پر شائع ہو گئی: {to}",
    feedDoneWatch: "“دیکھو اور چنو” لنک: گیٹ وے کا پتا + {path}، 30 دن کے لیے؛ ووٹ یہیں آئیں گے۔",
    feedSeries: "سیریز",
    feedFailed: "{title}: ناکام ({error})",
    feedInterrupted: "{title}: رک گئی ({error})",
    feedRestarted: "گیٹ وے دوبارہ شروع ہوا",
    feedSilent: "خاموش مسودہ",
    feedVoiceIt: "آواز دیں",
    feedFork: "دوراہا: صحیح آپشن کا اندازہ لگائیں",
    feedYourChoice: "آپ کا انتخاب",
    feedVotes: "لنک سے ووٹ: ① {a} · ② {b}",
    feedLike: "پسند",
    feedDislike: "ناپسند",
    feedWhatsWrong: "کیا کمی ہے",
    feedPrev: "پچھلی قسط",
    feedNext: "اگلی قسط",
    feedPosition: "{n} از {total}",
    feedEmpty: "ابھی کوئی قسط نہیں: “پہلی قسط بنائیں” دبائیں، چند منٹ میں یہاں آ جائے گی۔",
    feedSeasonEnd: "سیزن ختم",
    feedGuessed: "{total} میں سے {right} صحیح اندازے",
    feedSeason2: "دوسرا سیزن",
    feedSeason2Sub: "وہی دنیا اور انداز، نیا راز۔",
    feedOtherStory: "دوسری کہانی",
    feedOtherStorySub: "تین نئے آپشن، آپ کی پسند کے۔",
    feedAsk: "لکھیں یا اسپیکر سے کہیں: “فیڈ، {hint}”",
    feedAskAria: "“فیڈ” کے لیے کمانڈ یا خواہش",
    feedSend: "بھیجیں",
    feedShare: "شیئر کریں",
    feedGo: "آگے",
    feedShooting: "بن رہی ہے",
    feedChooseFirst: "پہلے انتخاب کریں",
    feedOpenFull: "پوری اسکرین پر کھولیں",
    feedCapShooting: "قسط تیار ہونے پر اسپیکر بتا دے گا۔",
    feedCapWaiting: "آپشن کا اندازہ لگائیں، قسط کو ریٹ کریں، پھر “آگے” دبائیں۔ فیڈ خود آگے نہیں بڑھتی۔",
    feedCapChosen: "قسط {n} دونوں راہیں دکھائے گی، آپ دیکھ لیں گے کہ اندازہ صحیح تھا یا نہیں۔",
    feedCapWish: "اگلی قسط کے لیے خواہشیں اوپر والے خانے میں لکھیں۔",
    feedNoAnswer: "“فیڈ” جواب نہیں دے رہی: {problem}",
  },
  vi: {
    appTitle: "Bảng tin",
    taskShooting: "Đang quay một tập",
    taskShareFile: "Đang chuẩn bị tệp để gửi",
    taskCard: "Đang vẽ thẻ",
    taskRevoice: "Đang lồng tiếng lại",
    taskOwnVoice: "Đang thêm bản ghi âm của bạn",
    taskTelegram: "Đang đăng lên Telegram",
    taskWatch: "Đang chuẩn bị liên kết",
    hint1: "tiếp",
    hint2: "u tối hơn và ngắn hơn",
    hint3: "thứ nhất",
    hint4: "không thích, chán",
    hint5: "câu chuyện về chú mèo thám tử",
    sizeMb: "{n} MB",
    sizeGb: "{n} GB",
    percent: "{n}%",
    seconds: "{n} giây",
    priceCredits: "≈ 700 tín dụng",
    priceFree: "miễn phí",
    timeDirector: "10–25 phút",
    timeUsual: "≈ 2 phút",
    busyWait: "Đang chạy: {what}. Hãy chờ xong hoặc bấm “Hủy”.",
    afterAllow: "hiện sau khi bấm “Cho phép”",
    allow: "Cho phép",
    connect: "Kết nối",
    cloud: "đám mây",
    inCloud: "trên đám mây",
    back: "Quay lại",
    cancel: "Hủy",
    cancelling: "Đang hủy…",
    close: "Đóng",
    done: "Xong",
    episodeOf: "“{title}”, tập {n}",
    episodeN: "Tập {n}",
    modeDirector: "đạo diễn",
    modeUsual: "chế độ thường",
    howToShoot: "Cách quay",
    whoWrites: "Ai viết kịch bản",
    memoryToggle: "dùng sở thích từ bộ nhớ của gia đình",
    newSeries: "Loạt phim mới",
    shootFirst: "Quay tập đầu tiên",
    settingsTitle: "Cài đặt “Bảng tin”",
    rightsTitle: "“Bảng tin” cần bạn đồng ý",
    modelNone: "chưa có mô hình nào, không ai viết được tập phim",
    modelAria: "Mô hình viết các tập phim",
    modelSmart: "Giống “Bộ não”: “Thông minh”",
    modelFast: "“Nhanh” trong “Bộ não”",
    modelGone: "{model}: chưa kết nối",
    voiceNone: "Máy tính này chưa có giọng nào",
    voiceAdd: "Thêm giọng",
    voiceKeyHint: "Khóa ElevenLabs cũng nằm ở đó (“Giọng đám mây”): giọng từ đám mây, không cần máy chủ giọng nói, mỗi tập tốn khoảng 650 ký tự của gói.",
    voiceGone: "Máy tính này không có “{name}”, hãy chọn giọng khác",
    voiceOnComputer: "trên máy tính này",
    voicePublish: "được phép đăng",
    voiceSelfOnly: "chỉ dùng riêng",
    voiceMore: {"other":"Thêm {count} giọng"},
    modeDataTitle: "Thường",
    modeDataText: "Phong cách và bối cảnh có sẵn, mỗi tập chỉ vài phút.",
    modeDataMeta: "“Bộ não” của bạn viết · sáu phong cách",
    modeDirectorTitle: "Đạo diễn",
    modeDirectorText: "Mô hình vẽ từng tập bằng mã: bối cảnh, ánh sáng, máy quay riêng.",
    modeDirectorMeta: "10–25 phút · cần mô hình mạnh",
    modeDirectorBadge: "hình ảnh phong phú hơn",
    storyLabel: "Câu chuyện nói về gì",
    storyLanguage: "Ngôn ngữ câu chuyện",
    storyMore: "Thêm ba gợi ý",
    storyOwnPlaceholder: "Hoặc ý tưởng của riêng bạn: “về một chú mèo đi tìm nhà”",
    storyOwnAria: "Ý tưởng của riêng bạn",
    setupNeedYes: "nếu bạn chưa đồng ý, “Bảng tin” không thể viết hay lồng tiếng các tập",
    setupLabel: "Bảng tin · bắt đầu",
    setupTitle: "Loạt phim đầu tiên của bạn",
    setupLead: "Phim ngắn nhiều tập do máy tính của bạn quay: bạn chọn ở ngã rẽ và câu chuyện tiếp tục.",
    setupVoice: "Giọng ai kể chuyện",
    setupNoModel: "Không có mô hình thì không viết được tập phim: hãy kết nối một mô hình bằng nút “Kết nối” ở trên.",
    setupBusy: "Đang chạy: {what}. Loạt phim mới sẽ bắt đầu sau đó.",
    setupStarting: "Đang bắt đầu…",
    setupStart: "Bắt đầu",
    setupVoiceHint: "Bằng giọng nói: “Bảng tin, bắt đầu” · “Bảng tin, câu chuyện về…” · “Bảng tin, đạo diễn”",
    stepScriptDirector: "Đạo diễn viết tập phim",
    stepScript: "Kịch bản",
    stepScriptDoneNext: "theo lựa chọn và đánh giá của bạn",
    stepScriptDoneFirst: "lời thoại và ngã rẽ",
    stepVoice: "Lồng tiếng",
    stepVoiceBy: "{name} đọc",
    stepVoiceDone: "đã lồng tiếng lời thoại",
    stepRender: "Dựng hình",
    stepPicture: "Hình ảnh",
    stepPictureDone: "khung hình đã xong",
    stepCheck: "Kiểm tra",
    stepCheckWhat: "độ dài, âm thanh, khung hình",
    buildingLabel: "Bảng tin · tập đầu tiên",
    buildingTitle: "Đang quay “{title}”, tập 1",
    buildingSeries: "loạt phim",
    buildingWorld: "Thế giới của loạt phim",
    buildingWorldPending: "Mô hình đang nghĩ ra thế giới…",
    buildingAway: "Bạn cứ làm việc khác: tập phim sẽ hiện ở đây, và loa sẽ báo khi xong.",
    buildingHere: "làm trên máy tính này",
    buildingVoice: "giọng: {name}",
    nextFork: "cả hai nhánh của tập {n}",
    nextPicked: "bạn đã chọn {mark} {title}",
    nextLiked: "đã thích",
    nextDisliked: "không thích",
    nextPrevious: "tập trước",
    nextTitleDirector: "Đạo diễn đang quay tập tiếp theo",
    nextTitle: "Đang quay tập tiếp theo",
    nextElapsed: "đã chạy {time}",
    nextUsualDirector: "thường mất 10–25 phút",
    nextUsual: "thường mất 1,5–2 phút",
    playerArchived: "Video đã xóa: chỉ còn giữ phần chữ",
    playerNone: "Không có video",
    playerMine: "LỰA CHỌN CỦA BẠN",
    playerFull: "Toàn màn hình",
    shareLine: "Câu {n} trên {total}",
    shareTitle: "Chia sẻ tập {n}",
    shareWhat: "Gửi gì",
    shareVideo: "Video",
    shareCard: "Thẻ",
    shareVideoTitle: "Bản sao video để gửi",
    shareCardTitle: "Thẻ tập phim",
    shareVideoSub: "“{title}”, tập {n} · 720p, xem được cả trên Telegram",
    shareCardSub: "Một ảnh 1080×1920: khung hình ngã rẽ, tên phim, Deevi",
    shareSelfOnly: "Giọng “{name}” chỉ được dùng riêng ({license}): không hợp với video kiếm tiền. Bạn vẫn có thể gửi, tùy bạn.",
    shareThisVoice: "giọng này",
    shareNoLicense: "chưa rõ giấy phép",
    shareRevoice: "Lồng tiếng lại: {name}",
    shareOwnVoice: "Bằng giọng của bạn",
    shareAsIs: "Gửi nguyên bản",
    sharePrepareVideo: "Chuẩn bị video",
    sharePrepareCard: "Chuẩn bị thẻ",
    sharePrepareThen: "sau đó chọn nơi gửi",
    shareTelegram: "Lên kênh Telegram",
    shareWatch: "Liên kết “Xem và chọn”",
    shareBusy: "Đang chạy: {what}. Bạn có thể gửi sau khi xong.",
    shareWatchExists: "Liên kết đã có: địa chỉ cổng + {path}",
    elevenNoKey: "cổng chưa có khóa ElevenLabs",
    elevenNoAnswer: "ElevenLabs không trả lời: {problem}",
    elevenOn: "Đã kết nối ElevenLabs",
    elevenVoices: {"other":"{count} giọng, có trong danh sách ở trên"},
    elevenLoading: "đang tải giọng…",
    elevenLeft: "còn {left} trên {limit} ký tự · khoảng 650 mỗi tập",
    elevenAbout: ": giọng dùng khóa của riêng bạn, không cần máy chủ giọng nói trên máy tính này. Mỗi tập tốn khoảng 650 ký tự của gói.",
    elevenWhere: "Cổng giữ khóa, “Bảng tin” không nhìn thấy nó: hãy dán khóa trong bảng điều khiển, mục “Tính cách” → “Giọng nói” → “Giọng đám mây”.",
    elevenOpenVoice: "Mở “Giọng nói”",
    elevenChecking: "Đang kiểm tra…",
    elevenCheck: "Kiểm tra",
    castGone: "{name}: hiện không dùng được",
    castSelf: "dùng riêng",
    castTitle: "Giọng trong “{title}”",
    castNarrator: "Người kể chuyện",
    castSecond: "Giọng thứ hai",
    castSecondAuto: "giọng đi cặp với người kể",
    castCharacter: "“{name}”",
    castByNarrator: "người kể chuyện",
    castFromNext: "Áp dụng từ tập sau; với các tập đã xong, hãy dùng “Lồng tiếng lại”.",
    castNone: "Mô hình chọn các nhân vật có giọng trong tập đầu tiên; bạn cũng có thể nói: “Bảng tin, giọng bộ đàm Adam”.",
    settingsForgetAllQ: "Quên mọi thứ về gu của bạn?",
    settingsForgetWishesQ: "Quên các mong muốn của bạn?",
    settingsForgetRatingsQ: "Quên các đánh giá của bạn?",
    settingsForgetText: "Không thể hoàn tác: Bảng tin sẽ chọn lại từ đầu.",
    settingsForget: "Quên",
    settingsVoice: "Giọng nói",
    settingsMemory: "Bộ nhớ",
    settingsMemoryCloud: "mô hình ở trên đám mây: sở thích của bạn sẽ được gửi kèm yêu cầu",
    settingsAhead: "Quay sẵn",
    settingsAheadText: "quay tập tiếp theo ngay sau khi bạn chọn",
    settingsNight: "Trước sáng mai",
    settingsNightText: "quay một tập vào ban đêm nếu bạn đã chọn ở ngã rẽ",
    settingsKeep: "Giữ",
    settingsKeepAria: "Giữ bao nhiêu tập dưới dạng video",
    settingsKeepText: {"other":"tập dưới dạng video · hiện tại {size}"},
    settingsTaste: "Bảng tin biết gì về bạn",
    settingsTasteNone: "Chưa có gì: hãy đánh giá vài tập.",
    settingsForgetRatings: "Quên đánh giá",
    settingsForgetWishes: "Quên mong muốn",
    settingsForgetAll: "Quên tất cả",
    settingsTasteWhere: "Lưu trong thư mục “Bảng tin”; không đưa vào bộ nhớ DuoWave trừ khi bạn tự bật.",
    settingsSpent: {"other":"Đã dùng: ~{credits} tín dụng ElevenLabs · token mô hình {tokensIn} → {tokensOut}"},
    settingsNewStory: "Câu chuyện mới",
    feedDoneTelegram: "Đã đăng lên Telegram: {to}",
    feedDoneWatch: "Liên kết “Xem và chọn”: địa chỉ cổng + {path}, dùng được 30 ngày; phiếu bầu sẽ về đây.",
    feedSeries: "Loạt phim",
    feedFailed: "{title}: thất bại, {error}",
    feedInterrupted: "{title}: bị gián đoạn, {error}",
    feedRestarted: "cổng đã khởi động lại",
    feedSilent: "bản nháp không tiếng",
    feedVoiceIt: "Lồng tiếng",
    feedFork: "Ngã rẽ: đoán phương án đúng",
    feedYourChoice: "Lựa chọn của bạn",
    feedVotes: "Phiếu từ liên kết: ① {a} · ② {b}",
    feedLike: "Thích",
    feedDislike: "Không thích",
    feedWhatsWrong: "Chưa ổn ở đâu",
    feedPrev: "Tập trước",
    feedNext: "Tập sau",
    feedPosition: "{n} trên {total}",
    feedEmpty: "Chưa có tập nào: bấm “Quay tập đầu tiên”, vài phút nữa tập phim sẽ có ở đây.",
    feedSeasonEnd: "Hết mùa",
    feedGuessed: "Đoán đúng {right} trên {total}",
    feedSeason2: "Mùa thứ hai",
    feedSeason2Sub: "Vẫn thế giới và phong cách ấy, một bí ẩn mới.",
    feedOtherStory: "Câu chuyện khác",
    feedOtherStorySub: "Ba gợi ý mới, hợp gu của bạn.",
    feedAsk: "Gõ vào đây hoặc nói với loa: “Bảng tin, {hint}”",
    feedAskAria: "Lệnh hoặc mong muốn cho “Bảng tin”",
    feedSend: "Gửi",
    feedShare: "Chia sẻ",
    feedGo: "Tiếp",
    feedShooting: "đang quay",
    feedChooseFirst: "hãy chọn trước",
    feedOpenFull: "Mở toàn màn hình",
    feedCapShooting: "Loa sẽ báo khi tập phim xong.",
    feedCapWaiting: "Đoán phương án, đánh giá tập phim, rồi bấm “Tiếp”. Bảng tin không tự chuyển tiếp.",
    feedCapChosen: "Tập {n} sẽ chiếu cả hai nhánh, bạn sẽ biết mình đoán đúng không.",
    feedCapWish: "Mong muốn cho tập sau hãy ghi vào ô ở trên.",
    feedNoAnswer: "“Bảng tin” không trả lời: {problem}",
  },};
const tx = (key, params) => t(T, key, params);

/**
 * Долгие задачи движка по видам: заголовок на обоих языках (движок называет задачу на языке дома), дорожка и слова,
 * пока задача идёт. Дорожки — съёмка и отправка: идут сразу, на каждой — одна работа.
 */
const TASKS = {
  shoot: { ru: "Снять серию", en: "Shoot an episode", de: "Folge drehen", es: "Rodar un episodio", fr: "Tourner un épisode", pt: "Gravar um episódio", uk: "Зняти серію", tr: "Bölüm çek", bn: "এপিসোড শুট করুন", hi: "एपिसोड शूट करें", id: "Buat episode", tl: "Kunan ang episode", ur: "قسط بنائیں", vi: "Quay một tập", lane: "shoot", running: "taskShooting" },
  shareFile: { ru: "Файл для отправки", en: "File to send", de: "Datei zum Senden", es: "Archivo para enviar", fr: "Fichier à envoyer", pt: "Arquivo para enviar", uk: "Файл для надсилання", tr: "Gönderilecek dosya", bn: "পাঠানোর ফাইল", hi: "भेजने के लिए फ़ाइल", id: "File untuk dikirim", tl: "File na ipapadala", ur: "بھیجنے کے لیے فائل", vi: "Tệp để gửi", lane: "share", running: "taskShareFile" },
  card: { ru: "Карточка серии", en: "Episode card", de: "Karte zur Folge", es: "Tarjeta del episodio", fr: "Carte de l’épisode", pt: "Cartão do episódio", uk: "Картка серії", tr: "Bölüm kartı", bn: "এপিসোড কার্ড", hi: "एपिसोड कार्ड", id: "Kartu episode", tl: "Card ng episode", ur: "قسط کا کارڈ", vi: "Thẻ tập phim", lane: "share", running: "taskCard" },
  revoice: { ru: "Переозвучить серию", en: "Re-voice the episode", de: "Folge neu vertonen", es: "Cambiar la voz del episodio", fr: "Redoubler l’épisode", pt: "Dublar o episódio de novo", uk: "Переозвучити серію", tr: "Bölümü yeniden seslendir", bn: "এপিসোডে নতুন করে কণ্ঠ দিন", hi: "एपिसोड दोबारा डब करें", id: "Isi ulang suara episode", tl: "Bosesan ulit ang episode", ur: "قسط کو دوبارہ آواز دیں", vi: "Lồng tiếng lại tập phim", lane: "shoot", running: "taskRevoice" },
  ownVoice: { ru: "Свой голос в серии", en: "Your voice in the episode", de: "Ihre Stimme in der Folge", es: "Tu voz en el episodio", fr: "Votre voix dans l’épisode", pt: "A sua voz no episódio", uk: "Свій голос у серії", tr: "Bölümde senin sesin", bn: "এপিসোডে আপনার কণ্ঠ", hi: "एपिसोड में आपकी आवाज़", id: "Suaramu di episode", tl: "Boses mo sa episode", ur: "قسط میں اپنی آواز", vi: "Giọng bạn trong tập phim", lane: "shoot", running: "taskOwnVoice" },
  telegram: { ru: "Публикация в Telegram", en: "Publishing to Telegram", de: "Veröffentlichung in Telegram", es: "Publicación en Telegram", fr: "Publication sur Telegram", pt: "Publicando no Telegram", uk: "Публікація в Telegram", tr: "Telegram’da yayımlanıyor", bn: "Telegram-এ প্রকাশ হচ্ছে", hi: "Telegram पर पब्लिश", id: "Memublikasikan ke Telegram", tl: "Pag-publish sa Telegram", ur: "ٹیلی گرام پر شائع کرنا", vi: "Đang đăng lên Telegram", lane: "share", running: "taskTelegram" },
  watch: { ru: "Ссылка «смотри и выбирай»", en: "“Watch and choose” link", de: "Link „Schauen und wählen“", es: "Enlace «Mira y elige»", fr: "Lien « Regarde et choisis »", pt: "Link “Assista e escolha”", uk: "Посилання «дивись і обирай»", tr: "“İzle ve seç” bağlantısı", bn: "“দেখুন আর বেছে নিন” লিংক", hi: "“देखो और चुनो” लिंक", id: "Tautan “Tonton dan pilih”", tl: "Link na “Manood at pumili”", ur: "“دیکھو اور چنو” لنک", vi: "Liên kết “Xem và chọn”", lane: "share", running: "taskWatch" },
};
/** A task's kind by its title in any language the engine may speak (every key but `lane` and `running`). */
const kindOf = (title) => Object.keys(TASKS).find((kind) => Object.entries(TASKS[kind]).some(([key, value]) => key !== "lane" && key !== "running" && value === title)) ?? null;
const laneOf = (title) => TASKS[kindOf(title)]?.lane ?? "shoot";
const runningText = (title) => (kindOf(title) ? tx(TASKS[kindOf(title)].running) : title);
/** Примеры команд для поля ввода — на языке пульта (движок понимает команды и по-английски). */
const hints = () => [tx("hint1"), tx("hint2"), tx("hint3"), tx("hint4"), tx("hint5")];
const ASKING = /«да»|разреш|“yes”/i;

// ——— Вид ———

const STYLE = `
.fd { display: flex; flex-direction: column; gap: 14px; font-size: 14px; line-height: 20px; color: var(--text); min-width: 0; }
.fd-display { margin: 0; font-family: 'Inter Tight', 'Inter', system-ui, sans-serif; font-weight: 300; font-size: 28px; line-height: 1.16; letter-spacing: -0.02em; }
.fd-label { font-size: 12px; line-height: 18px; color: var(--sub); }
.fd-lead { margin: 0; color: var(--sub); }
.fd-h { font-size: 16px; line-height: 24px; font-weight: 500; }
.fd-cap { font-size: 12px; line-height: 16px; color: var(--sub); }
.fd-section { display: flex; flex-direction: column; gap: 8px; }
.fd-card { background: var(--field-bg, #fff); border-radius: 16px; box-shadow: 0 0 0 1px var(--glass-border); padding: 12px; }
.fd-soft { background: var(--chip-bg); border-radius: 16px; padding: 10px 14px; display: flex; flex-direction: column; gap: 8px; }
.fd-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.fd-grow { flex: 1; min-width: 0; }

.fd-btn { height: 44px; padding: 0 16px; border-radius: 999px; display: inline-flex; align-items: center; justify-content: center; gap: 8px; font: inherit; font-size: 14px; font-weight: 500; cursor: pointer; background: var(--field-bg, #fff); color: var(--text); border: 1px solid var(--glass-border); text-decoration: none; white-space: nowrap; }
.fd-btn:hover:not(:disabled) { background: var(--hover-bg); }
.fd-btn:disabled { opacity: 0.5; cursor: default; }
.fd-btn.is-small { height: 32px; padding: 0 12px; font-size: 13px; }
.fd-btn.is-ink { background: var(--ink-bg); color: var(--ink-fg); border-color: transparent; }
.fd-btn.is-ink:hover:not(:disabled) { background: var(--ink-hi); }
.fd-btn.is-danger { color: #b91c1c; }
html[data-theme='dark'] .fd-btn.is-danger { color: #f87171; }
.fd-btn[aria-pressed='true'].is-like { background: #15803d; border-color: #15803d; color: #fff; }
.fd-btn[aria-pressed='true'].is-dislike { background: #b91c1c; border-color: #b91c1c; color: #fff; }
.fd-round { width: 44px; height: 44px; padding: 0; border-radius: 999px; border: 1px solid var(--glass-border); background: var(--field-bg, #fff); color: var(--text); display: inline-flex; align-items: center; justify-content: center; cursor: pointer; flex: none; }
.fd-round:hover:not(:disabled) { background: var(--hover-bg); }
.fd-round:disabled { opacity: 0.4; cursor: default; }
.fd-round.is-small { width: 32px; height: 32px; }
.fd-go { width: 100%; height: 48px; border-radius: 999px; border: 0; background: var(--accent); color: var(--on-accent); box-shadow: var(--talk-shadow); font: inherit; font-size: 15px; font-weight: 500; display: flex; align-items: center; justify-content: center; gap: 8px; cursor: pointer; }
.fd-go:hover:not(:disabled) { background: var(--accent-hi); box-shadow: var(--talk-shadow-hi); }
.fd-go:disabled { background: var(--track); color: var(--sub); box-shadow: none; cursor: default; }
.fd-go small { font-size: 13px; font-weight: 400; opacity: 0.72; }

.fd-chips { display: flex; gap: 6px; overflow-x: auto; scrollbar-width: none; padding: 1px; }
.fd-chips::-webkit-scrollbar { display: none; }
.fd-chips.is-wrap { flex-wrap: wrap; overflow: visible; }
.fd-chip { flex: none; height: 32px; padding: 0 12px; border-radius: 999px; border: 0; background: var(--chip-bg); color: var(--text); font: inherit; font-size: 13px; cursor: pointer; white-space: nowrap; display: inline-flex; align-items: center; gap: 6px; }
.fd-chip:hover { box-shadow: 0 0 0 1px var(--glass-border); }
.fd-chip[aria-pressed='true'] { background: var(--ink-bg); color: var(--ink-fg); }
.fd-badge { font-size: 11px; line-height: 14px; padding: 3px 8px; border-radius: 999px; background: var(--chip-bg); color: var(--text); white-space: nowrap; flex: none; }
.fd-badge.is-ok { background: var(--pill-own-bg); color: var(--pill-own-fg); }
.fd-badge.is-warn { background: var(--pill-yandex-bg); color: var(--pill-yandex-fg); }
.fd-badge.is-agent { background: var(--pill-agent-bg); color: var(--pill-agent-fg); }
.fd-badge.is-ink { background: var(--ink-bg); color: var(--ink-fg); }

.fd-option { width: 100%; text-align: left; cursor: pointer; padding: 10px 14px; border-radius: 16px; background: var(--field-bg, #fff); color: var(--text); border: 1px solid var(--glass-border); margin: 1px 0; font: inherit; display: flex; flex-direction: column; gap: 2px; }
.fd-option:hover:not(:disabled) { background: var(--hover-bg); }
.fd-option:disabled { opacity: 0.5; cursor: default; }
.fd-option[aria-pressed='true'] { border: 2px solid var(--ink-bg); margin: 0; }
.fd-option-head { display: flex; align-items: center; gap: 8px; }
.fd-option-title { font-size: 15px; line-height: 22px; font-weight: 500; flex: 1; min-width: 0; }
.fd-option-sub { font-size: 13px; line-height: 18px; color: var(--sub); }
.fd-modes { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }

.fd-field { height: 44px; box-sizing: border-box; padding: 0 14px; border-radius: 999px; border: 1px solid var(--glass-border); background: var(--field-bg, #fff); color: var(--text); font: inherit; font-size: 14px; min-width: 0; flex: 1 1 160px; }
select.fd-field { padding-right: 10px; }
.fd-ask { position: relative; }
.fd-ask input { width: 100%; box-sizing: border-box; height: 48px; border-radius: 16px; border: 1px solid var(--glass-border); background: var(--field-bg, #fff); color: var(--text); font: inherit; font-size: 14px; padding: 0 56px 0 14px; }
.fd-ask button { position: absolute; right: 6px; top: 6px; width: 36px; height: 36px; border-radius: 999px; border: 0; background: var(--accent); color: var(--on-accent); display: flex; align-items: center; justify-content: center; cursor: pointer; }
.fd-ask button:disabled { background: var(--track); color: var(--sub); cursor: default; }

.fd-stories { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.fd-story { position: relative; aspect-ratio: 4 / 5; border-radius: 14px; overflow: hidden; border: 0; padding: 0; margin: 0; cursor: pointer; background: #111; color: #fff; text-align: left; font: inherit; outline: 2px solid transparent; outline-offset: 2px; transition: outline-color 0.15s, transform 0.15s; }
.fd-story img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 50% 0%; }
.fd-story::after { content: ''; position: absolute; inset: 0; background: linear-gradient(180deg, rgba(0, 0, 0, 0) 35%, rgba(0, 0, 0, 0.8)); }
.fd-story-text { position: absolute; left: 10px; right: 10px; bottom: 9px; z-index: 1; display: flex; flex-direction: column; gap: 1px; }
.fd-story-title { font-weight: 500; font-size: 14px; line-height: 18px; }
.fd-story-sub { font-size: 11px; line-height: 14px; opacity: 0.8; }
.fd-story[aria-pressed='true'] { outline-color: var(--ink-bg); }
.fd-story:hover { transform: translateY(-1px); }
.fd-voice { width: 100%; display: flex; align-items: center; gap: 10px; padding: 8px 12px; border-radius: 16px; background: var(--field-bg, #fff); color: var(--text); border: 1px solid var(--glass-border); margin: 1px 0; cursor: pointer; font: inherit; text-align: left; }
.fd-voice:hover { background: var(--hover-bg); }
.fd-voice[aria-pressed='true'] { border: 2px solid var(--ink-bg); margin: 0; }
.fd-play { width: 32px; height: 32px; border-radius: 999px; background: var(--ink-bg); color: var(--ink-fg); display: flex; align-items: center; justify-content: center; flex: none; }
.fd-ask-rights { display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: 16px; background: var(--pill-own-bg); color: var(--text); }
.fd-ask-rights > span { flex: 1; min-width: 0; }
.fd-note { margin: 0; font-size: 13px; line-height: 18px; padding: 10px 12px; border-radius: 14px; background: var(--chip-bg); }
.fd-note.is-warn { background: var(--pill-yandex-bg); color: var(--text); }
.fd-said { margin: 0; padding: 10px 14px; border-radius: 16px; background: var(--chip-bg); font-size: 13px; line-height: 18px; }

.fd-main { display: flex; gap: 16px; align-items: flex-start; flex-wrap: wrap; }
.fd-player { position: relative; flex: 0 0 196px; aspect-ratio: 9 / 16; border-radius: 16px; overflow: hidden; background: #000; color: #fff; }
.fd.is-page .fd-player { flex-basis: 320px; }
.fd-player video { width: 100%; height: 100%; object-fit: cover; display: block; }
.fd-player-empty { position: absolute; inset: 0; display: grid; place-items: center; padding: 16px; text-align: center; font-size: 12px; opacity: 0.8; }
.fd-mine { position: absolute; top: 14%; left: 50%; transform: translateX(-50%); padding: 4px 10px; border-radius: 6px; background: #ffd400; color: #000; font-weight: 800; font-size: 11px; letter-spacing: 0.05em; white-space: nowrap; pointer-events: none; }
.fd-full { position: absolute; top: 8px; right: 8px; width: 32px; height: 32px; display: grid; place-items: center; padding: 0; border: 0; border-radius: 999px; background: rgb(0 0 0 / 0.5); color: #fff; cursor: pointer; }
.fd-full:hover { background: rgb(0 0 0 / 0.72); }
.fd-full:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
.fd-info { flex: 1 1 240px; min-width: 220px; display: flex; flex-direction: column; gap: 14px; }
.fd-logline { margin: 4px 0 0; }
.fd-nav { display: flex; align-items: center; gap: 6px; color: var(--sub); font-size: 12px; }
.fd-foot { display: flex; gap: 8px; align-items: center; }
.fd-foot .fd-go { flex: 1; width: auto; height: 44px; }

.fd-steps { padding: 4px 14px; }
.fd-step { display: flex; flex-direction: column; gap: 6px; padding: 9px 0; }
.fd-step + .fd-step { border-top: 1px solid var(--row-line, var(--divider)); }
.fd-step-head { display: flex; align-items: center; gap: 10px; }
.fd-step-mark { width: 18px; height: 18px; display: flex; align-items: center; justify-content: center; flex: none; color: var(--bar-own); }
.fd-dot { width: 10px; height: 10px; border-radius: 999px; background: var(--bar-own); }
.fd-dot.is-agent { background: var(--bar-agent); }
.fd-ring { width: 10px; height: 10px; border-radius: 999px; border: 1.5px solid var(--mute, rgba(0, 0, 0, 0.38)); box-sizing: border-box; }
.fd-step.is-todo { color: var(--sub); }
.fd-step.is-now .fd-step-title { font-weight: 500; }
.fd-step-title { flex: 1; min-width: 0; }
.fd-step-time { font-size: 12px; color: var(--sub); font-variant-numeric: tabular-nums; white-space: nowrap; }
.fd-step-detail { font-size: 12px; line-height: 16px; color: var(--sub); margin-left: 28px; }
.fd-step .fd-bar { margin-left: 28px; }
.fd-bar { height: 6px; border-radius: 999px; background: var(--track); overflow: hidden; }
.fd-bar > span { display: block; width: 100%; height: 100%; border-radius: 999px; background: var(--ink-bg); transform-origin: left center; transition: transform 0.4s linear; }
@keyframes fd-pulse { 0%, 100% { transform: scale(1); opacity: 1; } 50% { transform: scale(0.65); opacity: 0.55; } }
.fd-step.is-now .fd-dot { animation: fd-pulse 1.4s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) { .fd-step.is-now .fd-dot { animation: none; } }
.fd-world { display: flex; gap: 12px; }
.fd-world img { width: 84px; height: 150px; object-fit: cover; border-radius: 10px; flex: none; background: #111; }
.fd-world-facts { display: flex; flex-direction: column; gap: 6px; font-size: 13px; line-height: 18px; min-width: 0; }
.fd-world-key { color: var(--sub); }
.fd-next { position: relative; border-radius: 16px; overflow: hidden; background: #0f2a2d; color: #f5f3f1; }
.fd-next-bg { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: 0.28; filter: blur(6px); transform: scale(1.08); }
.fd-next-body { position: relative; padding: 18px; display: flex; flex-direction: column; gap: 12px; }
.fd-next .fd-label, .fd-next .fd-step-time, .fd-next .fd-step-detail { color: rgba(245, 243, 241, 0.7); }
.fd-next .fd-steps { padding: 0; }
.fd-next .fd-step + .fd-step { border-top-color: rgba(245, 243, 241, 0.12); }
.fd-next .fd-step.is-todo { color: rgba(245, 243, 241, 0.6); }
.fd-next .fd-step-mark { color: #b6f36a; }
.fd-next .fd-dot { background: #b6f36a; }
.fd-next .fd-dot.is-agent { background: #a78bfa; }
.fd-next .fd-ring { border-color: rgba(245, 243, 241, 0.6); }
.fd-next .fd-bar { background: rgba(245, 243, 241, 0.16); }
.fd-next .fd-bar > span { background: #b6f36a; }
.fd-next .fd-btn { background: transparent; color: #f5f3f1; border-color: rgba(245, 243, 241, 0.3); }
.fd-next .fd-btn:hover:not(:disabled) { background: rgba(245, 243, 241, 0.08); }
.fd-next .fd-btn.is-danger { color: #fca5a5; }
.fd-prev { display: flex; gap: 10px; align-items: center; padding: 8px; }
.fd-prev img { width: 40px; height: 71px; object-fit: cover; border-radius: 8px; background: #111; flex: none; }
.fd-seg { display: flex; padding: 4px; border-radius: 999px; background: var(--track); gap: 4px; }
.fd-seg button { flex: 1; height: 36px; border-radius: 999px; border: 0; background: transparent; color: var(--seg-off-fg, var(--sub)); font: inherit; font-size: 14px; font-weight: 500; cursor: pointer; }
.fd-seg button[aria-pressed='true'] { background: var(--seg-on-bg, #fff); color: var(--seg-on-fg, var(--text)); box-shadow: var(--seg-shadow); }
.fd-preview { display: flex; gap: 12px; align-items: center; }
.fd-preview img { width: 54px; height: 96px; object-fit: cover; border-radius: 10px; background: #111; flex: none; }
.fd-amber { background: var(--pill-yandex-bg); border-radius: 16px; padding: 10px 12px; display: flex; flex-direction: column; gap: 8px; }
.fd-amber-dot { width: 8px; height: 8px; border-radius: 999px; background: #d97706; margin-top: 5px; flex: none; }
.fd-head { display: flex; align-items: center; gap: 8px; }
.fd-head > b { flex: 1; font-size: 16px; line-height: 24px; font-weight: 500; }
.fd-rows { display: flex; flex-direction: column; }
.fd-set { display: flex; align-items: center; gap: 10px; min-height: 48px; padding: 6px 0; flex-wrap: wrap; }
.fd-rows > .fd-set + .fd-set { border-top: 1px solid var(--row-line, var(--divider)); }
.fd-set-name { width: 84px; flex: none; color: var(--sub); }
.fd-set-value { flex: 1; min-width: 0; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.fd-switch-text { flex: 1; min-width: 0; color: var(--sub); font-size: 13px; line-height: 18px; cursor: pointer; }
.fd-taste { margin: 0; padding-left: 18px; display: flex; flex-direction: column; gap: 2px; }
@media (max-width: 460px) {
  .fd-player { flex-basis: 100%; max-width: 300px; margin: 0 auto; }
  .fd-info { min-width: 0; flex-basis: 100%; }
  .fd-modes { grid-template-columns: 1fr; }
  .fd-set-name { width: 70px; }
  .fd-display { font-size: 26px; }
}
`;

if (typeof document !== "undefined" && !document.getElementById("fd-style")) {
  const style = document.createElement("style");
  style.id = "fd-style";
  style.textContent = STYLE;
  document.head.appendChild(style);
}

// ——— Значки (линия 1,8, как в макете) ———

const PATHS = {
  gear: [
    "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
    "M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z",
  ],
  heart: ["M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"],
  x: ["M18 6L6 18M6 6l12 12"],
  share: ["M12 3v12M7 8l5-5 5 5M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"],
  check: ["M20 6L9 17l-5-5"],
  prev: ["M15 18l-6-6 6-6"],
  next: ["M9 6l6 6-6 6"],
  expand: ["M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"],
  send: ["M5 12h14M13 6l6 6-6 6"],
  refresh: ["M3 12a9 9 0 0 1 15.5-6.2L21 8M21 3v5h-5M21 12a9 9 0 0 1-15.5 6.2L3 16M3 21v-5h5"],
  plus: ["M12 5v14M5 12h14"],
};

function icon(name, size = 16, width = 1.8) {
  return h(
    "svg",
    { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": width, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" },
    PATHS[name].map((d) => h("path", { key: d, d })),
  );
}

const playIcon = () => h("svg", { width: 12, height: 12, viewBox: "0 0 24 24", fill: "currentColor", "aria-hidden": "true" }, h("path", { d: "M7 4v16l13-8z" }));

// ——— Мелкое ———

/** Кнопка в языке макета: `kind` — "ink", "danger", "like", "dislike"; `small` — 32 точки. */
const btn = (label, onClick, extra = {}) =>
  h(
    "button",
    {
      type: "button",
      class: `fd-btn${extra.kind ? ` is-${extra.kind}` : ""}${extra.small ? " is-small" : ""}`,
      onClick,
      disabled: extra.disabled,
      "aria-pressed": extra.pressed,
      "aria-label": extra.aria,
      title: extra.aria,
    },
    extra.icon && icon(extra.icon),
    label,
  );
const round = (name, onClick, aria, extra = {}) =>
  h("button", { type: "button", class: `fd-round${extra.small ? " is-small" : ""}`, onClick, disabled: extra.disabled, "aria-label": aria, title: aria }, icon(name, extra.small ? 14 : 18));
const note = (text, warn) => text && h("p", { class: `fd-note${warn ? " is-warn" : ""}` }, text);
const set = (name, ...value) => h("div", { class: "fd-set" }, h("span", { class: "fd-set-name" }, name), h("div", { class: "fd-set-value" }, ...value));
/** Переключатель с видимой подписью (у Switch она только для чтения с экрана); подпись тоже переключает. */
const toggle = (on, text, onChange) => [h(Switch, { on, label: text, onChange }), h("span", { class: "fd-switch-text", onClick: () => onChange(!on) }, text)];

const lookImage = (look) => `/media/packages/${ID}/looks/${look}.jpg`;
/** Имя голоса с большой буквы: голоса компьютера приходят именем файла («denis»). */
const cap = (text) => (text ? String(text)[0].toUpperCase() + String(text).slice(1) : text);

function bytes(n) {
  if (!n) return tx("sizeMb", { n: 0 });
  return n > 1024 ** 3 ? tx("sizeGb", { n: (n / 1024 ** 3).toFixed(1) }) : tx("sizeMb", { n: Math.round(n / 1024 ** 2) });
}

function clock(ms) {
  const seconds = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/** Цена на «Далее»: что стоит следующая серия. */
function price(status) {
  const voice = status.voice ?? {};
  return [voice.kind === "elevenlabs" ? tx("priceCredits") : tx("priceFree"), status.mode === "director" ? tx("timeDirector") : tx("timeUsual")].join(" · ");
}

/** Ответ движка «уже идёт другая работа» — словами. */
const busyText = (answer) => (answer?.busy ? tx("busyWait", { what: runningText(answer.busy).toLowerCase() }) : null);

const modelValue = (pick) => (!pick ? "" : pick === "fast" ? "fast" : `${pick.provider}|${pick.model}`);
const modelOf = (value) => {
  if (!value) return null;
  if (value === "fast") return "fast";
  const [provider, ...rest] = value.split("|");
  return { provider, model: rest.join("|") };
};

/** Секунды для живого «идёт 1:10»: тикает, пока `active`. */
function useNow(active) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [active]);
  return now;
}

// ——— Данные ———

function useFeed() {
  const api = useApi(ID);
  const { version, go } = usePanelState();
  const { task, tasks, ready } = useTask();
  const [status, setStatus] = useState(null);
  const [problem, setProblem] = useState(null);
  const reload = () =>
    api
      .call("status")
      .then((next) => {
        setStatus(next);
        setProblem(null);
      })
      .catch((error) => setProblem(error.message));
  // Перемена любой своей задачи (их может идти две) и новый шаг съёмки (мир сериала готов после сценария) —
  // данные перечитываются.
  const tasksKey = (tasks ?? []).map((one) => `${one.id}:${one.state}:${one.state === "running" ? Math.floor((one.percent ?? 0) / 24) : ""}`).join(",");
  useEffect(() => {
    reload();
  }, [version, tasksKey]);
  return { api, go, task, tasks: tasks ?? [], ready, status, setStatus, problem, reload };
}

/** Модели пульта, голоса и «да» приложения — для знакомства и настроек. */
function useChoices(api) {
  const [models, setModels] = useState(null);
  const [voices, setVoices] = useState(null);
  const [access, setAccess] = useState(null);
  const load = () => {
    api.call("models").then(setModels).catch((error) => setModels({ models: [], problem: error.message }));
    api.call("voices").then(setVoices).catch((error) => setVoices([{ problem: error.message }]));
    rights().then(setAccess).catch(() => setAccess(null));
  };
  useEffect(() => {
    load();
  }, []);
  return { models, voices, access, setAccess, load };
}

// ——— Выбор: модель, голос, как снимать, память, «да» ———

function ModelPick({ models, pick, onPick, go }) {
  if (!models) return h("span", { class: "fd-cap" }, "…");
  const list = models.models ?? [];
  if (!list.length && !models.ready) {
    const asking = ASKING.test(models.problem ?? "");
    return h("div", { class: "fd-row" }, h("span", { class: "fd-cap fd-grow" }, asking ? tx("afterAllow") : tx("modelNone")), !asking && btn(tx("connect"), () => go("character", "brain"), { small: true, kind: "ink" }));
  }
  const find = (one) => one && list.find((model) => model.provider === one.provider && model.model === one.model);
  const active = pick === "fast" ? find(models.fast) : pick ? find(pick) : find(models.smart);
  return h(
    "div",
    { class: "fd-row" },
    h(
      "select",
      { class: "fd-field", value: modelValue(pick), onChange: (event) => onPick(modelOf(event.target.value)), "aria-label": tx("modelAria") },
      h("option", { value: "" }, `${tx("modelSmart")}${models.smart ? ` — ${models.smart.model}` : ""}`),
      h("option", { value: "fast" }, `${tx("modelFast")}${models.fast ? ` — ${models.fast.model}` : ""}`),
      pick && pick !== "fast" && !find(pick) && h("option", { value: modelValue(pick) }, tx("modelGone", { model: pick.model })),
      list.map((one) => h("option", { key: `${one.provider}|${one.model}`, value: `${one.provider}|${one.model}` }, `${one.model} · ${one.title}${one.cloud ? ` · ${tx("cloud")}` : ""}`)),
    ),
    active?.cloud && h("span", { class: "fd-badge is-warn" }, tx("inCloud")),
  );
}

/** Голоса карточками, как в макете: нажали — выбран и читает начало истории; лицензия — бейджем. */
function VoicePick({ api, voices, voice, onPick, pitch, go, withKey = true }) {
  const [sample, setSample] = useState(null);
  const [more, setMore] = useState(false);
  const [problem, setProblem] = useState(null);
  const src = useMedia(sample);
  if (!voices) return h("span", { class: "fd-cap" }, "…");
  const list = voices.filter((one) => !one.problem);
  const trouble = voices.find((one) => one.problem)?.problem;
  if (!list.length) {
    const asking = ASKING.test(trouble ?? "");
    if (asking) return h("span", { class: "fd-cap" }, tx("afterAllow"));
    return h(
      "div",
      { class: "fd-soft" },
      h("div", { class: "fd-row" }, h("span", { class: "fd-grow" }, tx("voiceNone")), btn(tx("voiceAdd"), () => go("character", "voice"), { small: true, kind: "ink" })),
      // Ключ ElevenLabs — у шлюза, на той же странице «Голос» пульта («Облачные голоса»): «Лента» его не видит.
      withKey && h("span", { class: "fd-cap" }, problem ?? tx("voiceKeyHint")),
    );
  }
  const current = list.find((one) => one.id === voice?.id) ?? null;
  const gone = voice?.id && !current;
  const pickVoice = (one) => {
    onPick(one);
    if (one.kind !== "computer") return;
    setSample(null);
    setProblem(null);
    api.call("sample", { voice: one, text: (pitch || "").slice(0, 200) }).then((answer) => setSample(answer?.file ?? null)).catch((error) => setProblem(error.message));
  };
  const shown = more ? list : list.slice(0, 3);
  const rest = list.length - shown.length;
  return h(
    "div",
    { class: "fd-section", style: { gap: "6px" } },
    gone && h("span", { class: "fd-badge is-warn", style: { alignSelf: "flex-start" } }, tx("voiceGone", { name: cap(voice.title ?? voice.id) })),
    shown.map((one) =>
      h(
        "button",
        { type: "button", key: one.id, class: "fd-voice", "aria-pressed": current?.id === one.id, onClick: () => pickVoice(one) },
        h("span", { class: "fd-play" }, playIcon()),
        h(
          "span",
          { class: "fd-grow", style: { display: "flex", flexDirection: "column" } },
          h("span", { style: { fontWeight: 500 } }, cap(one.title ?? one.id)),
          h("span", { class: "fd-cap" }, [one.kind === "computer" ? tx("voiceOnComputer") : one.kind === "cloud" ? tx("cloud") : "ElevenLabs", one.license].filter(Boolean).join(" · ")),
        ),
        h("span", { class: `fd-badge ${one.publish ? "is-ok" : "is-warn"}` }, one.publish ? tx("voicePublish") : tx("voiceSelfOnly")),
      ),
    ),
    rest > 0 && h("button", { type: "button", class: "fd-voice", onClick: () => setMore(true) }, h("span", { class: "fd-grow", style: { fontWeight: 500 } }, tx("voiceMore", { count: rest })), icon("next")),
    src && h("audio", { key: src, src, autoPlay: true, style: { display: "none" } }),
    problem && h("span", { class: "fd-cap" }, problem),
  );
}

function ModePick({ mode, onPick }) {
  const card = (id, title, text, meta, badge) =>
    h(
      "button",
      { type: "button", class: "fd-option", "aria-pressed": (mode === "director") === (id === "director"), onClick: () => onPick(id) },
      h("span", { class: "fd-option-head" }, h("span", { class: "fd-option-title" }, title), badge && h("span", { class: "fd-badge is-agent" }, badge)),
      h("span", { style: { fontSize: "13px", lineHeight: "18px" } }, text),
      h("span", { class: "fd-option-sub", style: { fontSize: "12px" } }, meta),
    );
  return h(
    "div",
    { class: "fd-modes" },
    card("data", tx("modeDataTitle"), tx("modeDataText"), tx("modeDataMeta")),
    card("director", tx("modeDirectorTitle"), tx("modeDirectorText"), tx("modeDirectorMeta"), tx("modeDirectorBadge")),
  );
}

/** Все «да» приложения одним листом: модель, голос, сообщения, память… */
function RightsBar({ access, onAsked }) {
  const [problem, setProblem] = useState(null);
  if (!access?.pending) return null;
  const words = access.asked
    .filter((one) => !one.allowed)
    .map((one) => one.words)
    .join(", ");
  const allow = () =>
    askRights()
      .then((next) => onAsked(next))
      .catch((error) => setProblem(error.message));
  return h(
    "div",
    { class: "fd-ask-rights" },
    h("span", null, h("b", null, tx("rightsTitle")), h("br"), h("span", { class: "fd-cap" }, problem ?? words)),
    btn(tx("allow"), allow, { kind: "ink", small: true }),
  );
}

// ——— Знакомство одним экраном ———

function Stories({ api, lang, languages, onLang, story, onPick, own, onOwn }) {
  const [stories, setStories] = useState(null);
  const more = () =>
    api
      .call("stories", { lang })
      .then((list) => {
        setStories(list ?? []);
        if (list?.[0] && !own.trim()) onPick(list[0]);
      })
      .catch(() => setStories([]));
  // Another language — its own stories.
  useEffect(() => {
    more();
  }, [lang]);
  const picked = stories?.find((one) => one.id === story?.id);
  return h(
    "div",
    { class: "fd-section" },
    h(
      "div",
      { class: "fd-row" },
      h("span", { class: "fd-label fd-grow" }, tx("storyLabel")),
      languages?.length > 1 &&
        h(
          "select",
          { class: "fd-field", style: { flex: "none", height: "32px" }, value: lang, onChange: (event) => onLang(event.target.value), "aria-label": tx("storyLanguage") },
          languages.map((one) => h("option", { key: one.code, value: one.code }, one.title)),
        ),
      btn(tx("storyMore"), more, { small: true, icon: "refresh" }),
    ),
    h(
      "div",
      { class: "fd-stories" },
      (stories ?? [null, null, null]).map((one, index) =>
        one
          ? h(
              "button",
              { type: "button", key: one.id, class: "fd-story", "aria-pressed": !own.trim() && story?.id === one.id, onClick: () => (onPick(one), onOwn("")) },
              h("img", { src: `/media/packages/${ID}/${one.frame.replace(/^assets\//, "")}`, alt: "" }),
              h("span", { class: "fd-story-text" }, h("span", { class: "fd-story-title" }, one.title), h("span", { class: "fd-story-sub" }, `${one.genre} · ${one.lookTitle}`)),
            )
          : h("div", { key: index, class: "fd-story", "aria-hidden": "true" }),
      ),
    ),
    !own.trim() &&
      picked &&
      h("div", { class: "fd-card", style: { display: "flex", flexDirection: "column", gap: "6px" } }, h("div", { class: "fd-row" }, h("span", { class: "fd-badge" }, `${picked.genre} · ${picked.lookTitle}`)), h("span", null, picked.pitch)),
    h("input", { class: "fd-field", style: { flex: "none" }, type: "text", placeholder: tx("storyOwnPlaceholder"), value: own, onInput: (event) => onOwn(event.target.value), "aria-label": tx("storyOwnAria") }),
  );
}

function Setup({ feed, again, busy, onDone, onBack }) {
  const { api, go, status } = feed;
  const choices = useChoices(api);
  const [story, setStory] = useState(null);
  const [own, setOwn] = useState("");
  // The story's language: the home's by default; the voice reads it, a language without a voice plays with subtitles.
  const [lang, setLang] = useState(status.lang);
  const [mode, setMode] = useState(status.mode ?? "data");
  const [model, setModel] = useState(status.model ?? null);
  const [voice, setVoice] = useState(null);
  const [memory, setMemory] = useState(!!status.memory);
  const [starting, setStarting] = useState(false);
  const [problem, setProblem] = useState(null);
  const voices = choices.voices?.filter((one) => !one.problem) ?? [];
  // Голос по умолчанию — прежний, если он есть на компьютере, иначе первый, который можно публиковать.
  const chosenVoice = voice ?? voices.find((one) => one.id === status.voice?.id) ?? voices.find((one) => one.kind === "computer" && one.publish) ?? voices[0] ?? null;
  const pitch = own.trim() || story?.pitch || "";
  const models = choices.models;
  const noModel = models && !models.ready && !(models.models ?? []).length && !ASKING.test(models.problem ?? "");

  const start = async () => {
    setStarting(true);
    setProblem(null);
    try {
      if (choices.access?.pending) {
        const next = await askRights();
        choices.setAccess(next);
        if (next.pending) throw new Error(tx("setupNeedYes"));
        choices.load();
      }
      const answer = again
        ? await api.call("newStory", { story: own.trim() ? null : story?.id, own, lang })
        : await api.call("intro", { mode, story: own.trim() ? null : story?.id, own, voice: chosenVoice, model, memory, lang });
      if (answer?.busy) throw new Error(busyText(answer));
      onDone();
    } catch (error) {
      setProblem(error.message);
    } finally {
      setStarting(false);
    }
  };

  return h(
    "div",
    { class: "fd" },
    again
      ? h("div", { class: "fd-head" }, h("b", null, tx("newSeries")), btn(tx("back"), onBack, { small: true }))
      : h(
          "div",
          { class: "fd-section", style: { gap: "6px" } },
          h("span", { class: "fd-label" }, tx("setupLabel")),
          h("h2", { class: "fd-display" }, tx("setupTitle")),
          h("p", { class: "fd-lead" }, tx("setupLead")),
        ),
    h(Stories, { api, lang, languages: status.languages, onLang: (code) => (setLang(code), setStory(null)), story, onPick: setStory, own, onOwn: setOwn }),
    !again && h("div", { class: "fd-section" }, h("span", { class: "fd-label" }, tx("setupVoice")), h(VoicePick, { api, voices: choices.voices, voice: chosenVoice, onPick: setVoice, pitch, go })),
    !again && h("div", { class: "fd-section" }, h("span", { class: "fd-label" }, tx("howToShoot")), h(ModePick, { mode, onPick: setMode })),
    !again && h("div", { class: "fd-section" }, h("span", { class: "fd-label" }, tx("whoWrites")), h(ModelPick, { models, pick: model, onPick: setModel, go })),
    !again && h("div", { class: "fd-row" }, ...toggle(memory, tx("memoryToggle"), setMemory)),
    h(RightsBar, { access: choices.access, onAsked: (next) => (choices.setAccess(next), choices.load()) }),
    note(problem, true),
    noModel && note(tx("setupNoModel"), true),
    busy && note(tx("setupBusy", { what: runningText(busy.title).toLowerCase() })),
    h(
      "button",
      { type: "button", class: "fd-go", disabled: starting || !pitch || noModel || !!busy, onClick: start },
      starting ? tx("setupStarting") : again ? tx("shootFirst") : tx("setupStart"),
      !starting && h("small", null, mode === "director" && !again ? tx("timeDirector") : tx("timeUsual")),
    ),
    !again && h("span", { class: "fd-cap", style: { textAlign: "center" } }, tx("setupVoiceHint")),
  );
}

// ——— Процесс создания ———

/** Шаги съёмки по ходу задачи: сценарий (до 24 %), голос (до 45 %), картинка (до 93 %), проверка. */
function stepsOf(task, { director, voiceTitle, n }) {
  const percent = task.percent ?? 0;
  const list = [
    { title: director ? tx("stepScriptDirector") : tx("stepScript"), from: 0, to: 24, done: n > 1 ? tx("stepScriptDoneNext") : tx("stepScriptDoneFirst") },
    { title: tx("stepVoice"), from: 24, to: 45, done: voiceTitle ? tx("stepVoiceBy", { name: cap(voiceTitle) }) : tx("stepVoiceDone") },
    { title: director ? tx("stepRender") : tx("stepPicture"), from: 45, to: 93, done: tx("stepPictureDone") },
    { title: tx("stepCheck"), from: 93, to: 100, done: tx("stepCheckWhat"), todo: tx("stepCheckWhat") },
  ];
  return list.map((step) => {
    const state = percent >= step.to ? "done" : percent >= step.from ? "now" : "todo";
    return { ...step, state, share: Math.max(0, Math.min(1, (percent - step.from) / (step.to - step.from))) };
  });
}

function Steps({ steps, task, director, elapsed }) {
  return h(
    "div",
    { class: "fd-steps" },
    steps.map((step) =>
      h(
        "div",
        { key: step.title, class: `fd-step is-${step.state}` },
        h(
          "div",
          { class: "fd-step-head" },
          h("span", { class: "fd-step-mark" }, step.state === "done" ? icon("check", 18, 2.2) : step.state === "now" ? h("span", { class: `fd-dot${director ? " is-agent" : ""}` }) : h("span", { class: "fd-ring" })),
          h("span", { class: "fd-step-title" }, step.state === "done" ? `${step.title} — ${step.done}` : step.state === "todo" && step.todo ? `${step.title} — ${step.todo}` : step.title),
          step.state === "now" && elapsed && h("span", { class: "fd-step-time" }, elapsed),
        ),
        step.state === "now" && task.text && h("div", { class: "fd-step-detail" }, task.text),
        step.state === "now" && step.share > 0.02 && h("div", { class: "fd-bar" }, h("span", { style: { transform: `scaleX(${step.share.toFixed(3)})` } })),
      ),
    ),
  );
}

/** Первая серия сериала: светлая карточка — «Снимаю «Сторожа», серию 1», мир сериала и шаги. */
function Building({ task, series, world, status, onStop }) {
  const now = useNow(true);
  const director = status.mode === "director";
  const elapsed = task.startedAt ? clock(now - task.startedAt) : null;
  const steps = stepsOf(task, { director, voiceTitle: status.voice?.title, n: 1 });
  return h(
    "div",
    { class: "fd-section", style: { gap: "12px" } },
    h("span", { class: "fd-label" }, tx("buildingLabel")),
    h("h2", { class: "fd-display" }, tx("buildingTitle", { title: series?.title ?? tx("buildingSeries") })),
    h(
      "div",
      { class: "fd-card fd-world" },
      series?.look && h("img", { src: lookImage(series.look), alt: "" }),
      h(
        "div",
        { class: "fd-world-facts" },
        h("b", { style: { fontWeight: 500 } }, tx("buildingWorld")),
        world?.length ? world.map((fact) => h("div", { key: fact.key }, h("span", { class: "fd-world-key" }, `${fact.key}: `), fact.value)) : h("div", null, series?.pitch ?? tx("buildingWorldPending")),
      ),
    ),
    h("div", { class: "fd-card", style: { padding: 0 } }, h(Steps, { steps, task, director, elapsed })),
    h("span", null, tx("buildingAway")),
    h(
      "div",
      { class: "fd-row" },
      h("span", { class: "fd-cap fd-grow" }, [tx("buildingHere"), director ? tx("modeDirector") : tx("modeUsual"), status.voice?.title ? tx("buildingVoice", { name: cap(status.voice.title) }) : null].filter(Boolean).join(" · ")),
      btn(task.cancelRequested ? tx("cancelling") : tx("cancel"), onStop, { kind: "danger", small: true, disabled: task.cancelRequested }),
    ),
  );
}

/** Следующая серия: тёмная панель с кадром прошлой серии — «Снимаю следующую серию» и шаги. */
function NextUp({ task, last, status, onStop }) {
  const now = useNow(true);
  const poster = useMedia(last?.poster);
  const director = status.mode === "director";
  const elapsed = task.startedAt ? clock(now - task.startedAt) : null;
  const steps = stepsOf(task, { director, voiceTitle: status.voice?.title, n: (last?.n ?? 0) + 1 });
  const fork = last?.choice && last?.chosen ? tx("nextFork", { n: last.n }) : null;
  const picked = last?.chosen && last?.choice ? tx("nextPicked", { mark: last.chosen === "a" ? "①" : "②", title: String(last.choice[last.chosen]?.title ?? "").toLowerCase() }) : null;
  const rated = last?.rating === "like" ? tx("nextLiked") : last?.rating === "dislike" ? tx("nextDisliked") : null;
  return h(
    "div",
    { class: "fd-section", style: { gap: "10px" } },
    last &&
      h(
        "div",
        { class: "fd-card fd-prev" },
        poster && h("img", { src: poster, alt: "" }),
        h("div", { class: "fd-grow", style: { display: "flex", flexDirection: "column" } }, h("span", { style: { fontWeight: 500 } }, tx("episodeOf", { title: last.title, n: last.n })), h("span", { class: "fd-cap" }, [picked, rated].filter(Boolean).join(" · ") || tx("nextPrevious"))),
      ),
    h(
      "div",
      { class: "fd-next" },
      poster && h("img", { class: "fd-next-bg", src: poster, alt: "" }),
      h(
        "div",
        { class: "fd-next-body" },
        h("span", { class: "fd-label" }, [tx("episodeN", { n: (last?.n ?? 0) + 1 }), fork].filter(Boolean).join(" · ")),
        h("h2", { class: "fd-display", style: { fontSize: "26px" } }, director ? tx("nextTitleDirector") : tx("nextTitle")),
        h(Steps, { steps, task, director, elapsed }),
        h(
          "div",
          { class: "fd-row" },
          h("span", { class: "fd-label fd-grow" }, [elapsed ? tx("nextElapsed", { time: elapsed }) : null, director ? tx("nextUsualDirector") : tx("nextUsual")].filter(Boolean).join(" · ")),
          btn(task.cancelRequested ? tx("cancelling") : tx("cancel"), onStop, { kind: "danger", small: true, disabled: task.cancelRequested }),
        ),
      ),
    ),
  );
}

/** Отправка — своей дорожкой: строка хода, как в макете «Поделиться». */
function SendRow({ task, onStop }) {
  const percent = Math.round(task.percent ?? 0);
  return h(
    "div",
    { class: "fd-card", style: { display: "flex", flexDirection: "column", gap: "8px", padding: "10px 14px" } },
    h("div", { class: "fd-row" }, h("span", { class: "fd-grow", style: { fontWeight: 500 } }, runningText(task.title)), h("span", { style: { fontWeight: 500, fontVariantNumeric: "tabular-nums" } }, tx("percent", { n: percent }))),
    h("div", { class: "fd-bar", role: "progressbar", "aria-valuenow": percent }, h("span", { style: { transform: `scaleX(${(Math.max(2, percent) / 100).toFixed(3)})` } })),
    h("div", { class: "fd-row" }, h("span", { class: "fd-cap fd-grow" }, task.text || "…"), btn(task.cancelRequested ? tx("cancelling") : tx("cancel"), onStop, { small: true, disabled: task.cancelRequested })),
  );
}

/** Задача дорожки: пульт её знает — «Отменить» отменяет её; пока не знает — просит движок. */
function Lane({ api, task, lane, render, onStopped, onProblem }) {
  const own = useTask(task.id ?? "—");
  const live = own.task ?? task;
  const stop = () => (own.task ? own.cancel() : api.call("cancel", { lane })).then(onStopped).catch((error) => onProblem(error.message));
  return render(live, stop);
}

// ——— Плеер ———

/** Значок «во весь экран»: углы рамки. */
const FULL_ICON = h(
  "svg",
  { width: 16, height: 16, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": 2, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" },
  h("path", { d: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" }),
);

function Player({ episode, previous }) {
  const src = useMedia(episode?.file);
  const video = useRef(null);
  const [time, setTime] = useState(0);
  // «Во весь экран» — просмотрщик пульта, тем же движком показа: с той же секунды; закрыли — ролик здесь идёт оттуда.
  // Пульт постарше просмотрщика не знает — тогда кнопки нет.
  const full = typeof openMedia === "function" && src
    ? () => {
        const element = video.current;
        const at = element?.currentTime ?? 0;
        element?.pause();
        openMedia({ path: episode.file, title: episode.title ? tx("episodeOf", { title: episode.title, n: episode.n }) : undefined }, { at })
          .then((closed) => {
            if (closed?.at != null && video.current) video.current.currentTime = closed.at;
          })
          .catch(() => {});
      }
    : null;
  // «Ваш выбор» — на той ветке прошлой развилки, которую выбрал человек.
  const chosen = previous?.chosen ?? null;
  const times = episode?.branchTimes;
  let mine = null;
  if (chosen && times && episode.wrong) mine = chosen === episode.wrong ? times.wrong : times.right;
  const showMine = mine && time >= mine[0] && time <= mine[1];
  return h(
    "div",
    { class: "fd-player" },
    !episode?.file
      ? h("div", { class: "fd-player-empty" }, episode?.archived ? tx("playerArchived") : tx("playerNone"))
      : src
        ? h("video", { key: src, ref: video, src, controls: true, playsInline: true, preload: "metadata", onTimeUpdate: (event) => setTime(event.target.currentTime) })
        : h("div", { class: "fd-player-empty" }, "…"),
    showMine && h("div", { class: "fd-mine" }, tx("playerMine")),
    full && h("button", { type: "button", class: "fd-full", onClick: full, "aria-label": tx("playerFull"), title: tx("playerFull") }, FULL_ICON),
  );
}

// ——— Отправка ———

function Share({ api, episode, busy, onTask, onBack }) {
  const [problem, setProblem] = useState(null);
  const [voices, setVoices] = useState(null);
  const [tab, setTab] = useState("video");
  const [asIs, setAsIs] = useState(!!episode.voice?.publish);
  const [recording, setRecording] = useState(null);
  const poster = useMedia(episode.poster);
  useEffect(() => {
    api.call("voices").then(setVoices).catch(() => setVoices([]));
  }, []);
  const publishable = (voices ?? []).filter((one) => one.publish && !one.problem);
  const run = (call, input) =>
    api
      .call(call, input)
      .then((answer) => (answer?.busy ? setProblem(busyText(answer)) : onTask(answer?.task)))
      .catch((error) => setProblem(error.message));
  const recordOwn = async () => {
    try {
      const { lines } = await api.call("lines", { id: episode.id });
      const files = {};
      for (const [index, line] of lines.entries()) {
        const title = tx("shareLine", { n: index + 1, total: lines.length });
        setRecording(title);
        const taken = await record({ title, text: line.text, maxSeconds: 30 });
        files[line.id] = taken.file;
      }
      setRecording(null);
      run("ownVoice", { id: episode.id, files });
    } catch (error) {
      setRecording(null);
      setProblem(error.message);
    }
  };
  return h(
    "div",
    { class: "fd" },
    h("div", { class: "fd-head" }, h("b", null, tx("shareTitle", { n: episode.n })), round("x", onBack, tx("close"), { small: true })),
    h(
      "div",
      { class: "fd-seg", role: "group", "aria-label": tx("shareWhat") },
      h("button", { type: "button", "aria-pressed": tab === "video", onClick: () => setTab("video") }, tx("shareVideo")),
      h("button", { type: "button", "aria-pressed": tab === "card", onClick: () => setTab("card") }, tx("shareCard")),
    ),
    h(
      "div",
      { class: "fd-preview" },
      poster && h("img", { src: poster, alt: "" }),
      h(
        "div",
        { style: { display: "flex", flexDirection: "column", gap: "4px", fontSize: "13px", lineHeight: "18px" } },
        h("b", { style: { fontWeight: 500 } }, tab === "video" ? tx("shareVideoTitle") : tx("shareCardTitle")),
        h("span", { class: "fd-cap" }, tab === "video" ? tx("shareVideoSub", { title: episode.title, n: episode.n }) : tx("shareCardSub")),
      ),
    ),
    !asIs &&
      h(
        "div",
        { class: "fd-amber" },
        h(
          "div",
          { style: { display: "flex", gap: "10px" } },
          h("span", { class: "fd-amber-dot" }),
          h("span", { style: { fontSize: "13px", lineHeight: "18px" } }, tx("shareSelfOnly", { name: episode.voice?.title ?? tx("shareThisVoice"), license: episode.voice?.license ?? tx("shareNoLicense") })),
        ),
        h(
          "div",
          { class: "fd-row" },
          publishable.slice(0, 2).map((one) => btn(tx("shareRevoice", { name: one.title ?? one.id }), () => run("revoice", { id: episode.id, voice: one }), { small: true, kind: "ink" })),
          btn(recording ?? tx("shareOwnVoice"), recordOwn, { small: true, disabled: !!recording }),
          btn(
            tx("shareAsIs"),
            () => {
              api.call("shareChoice", { id: episode.id, choice: "как есть" }).catch(() => {});
              setAsIs(true);
            },
            { small: true },
          ),
        ),
      ),
    asIs &&
      h(
        "button",
        { type: "button", class: "fd-go", disabled: !!busy, onClick: () => run("prepareShare", { id: episode.id, kind: tab }) },
        tab === "video" ? tx("sharePrepareVideo") : tx("sharePrepareCard"),
        h("small", null, tx("sharePrepareThen")),
      ),
    asIs &&
      h(
        "div",
        { class: "fd-row" },
        btn(tx("shareTelegram"), () => run("publishTelegram", { id: episode.id }), { small: true, disabled: !!busy }),
        btn(tx("shareWatch"), () => run("watchLink", { id: episode.id }), { small: true, disabled: !!busy }),
      ),
    busy && h("span", { class: "fd-cap" }, tx("shareBusy", { what: runningText(busy.title).toLowerCase() })),
    episode.watch && h("span", { class: "fd-cap" }, tx("shareWatchExists", { path: episode.watch.path })),
    note(problem, true),
  );
}

// ——— Настройки внутри виджета ———

/**
 * ElevenLabs в настройках «Ленты»: ключ хранит шлюз и вставляется в пульте («Персонаж» → «Голос» → «Облачные
 * голоса»), «Лента» его не видит. Нет ключа — что это, куда идти и «Проверить» после возврата: голоса подгружаются
 * сразу, в список выше. Есть ключ — сколько голосов и сколько знаков осталось на тарифе.
 */
function ElevenBlock({ api, go, connected, onConnected }) {
  const locale = useLocale();
  const [info, setInfo] = useState(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(null);
  useEffect(() => {
    if (connected) api.call("eleven").then(setInfo).catch((error) => setProblem(error.message));
  }, [connected]);
  const check = async () => {
    setBusy(true);
    setProblem(null);
    try {
      const next = await api.call("eleven");
      setInfo(next);
      if (!next?.connected) throw new Error(next?.problem ?? tx("elevenNoKey"));
      if (next.problem) throw new Error(tx("elevenNoAnswer", { problem: next.problem }));
      await onConnected(next.voices ?? []);
    } catch (error) {
      setProblem(error.message);
    } finally {
      setBusy(false);
    }
  };
  if (connected || info?.connected) {
    const left = info?.balance?.limit ? Math.max(0, info.balance.limit - info.balance.used) : null;
    return h(
      "div",
      { class: "fd-soft" },
      h("div", { class: "fd-row" }, h("span", { class: "fd-badge is-ok" }, tx("elevenOn")), h("span", { class: "fd-cap fd-grow" }, info?.voices ? tx("elevenVoices", { count: info.voices.length }) : info?.problem ? "" : tx("elevenLoading"))),
      left !== null && h("span", { class: "fd-cap" }, tx("elevenLeft", { count: left, left: left.toLocaleString(locale), limit: info.balance.limit.toLocaleString(locale) })),
      (problem || info?.problem) && h("span", { class: "fd-cap" }, problem ?? info.problem),
    );
  }
  return h(
    "div",
    { class: "fd-soft" },
    h("span", { style: { fontSize: "13px", lineHeight: "18px" } }, h("b", { style: { fontWeight: 500 } }, "ElevenLabs"), tx("elevenAbout")),
    h("span", { class: "fd-cap" }, tx("elevenWhere")),
    h(
      "div",
      { class: "fd-row" },
      btn(tx("elevenOpenVoice"), () => go("character", "voice"), { small: true, kind: "ink" }),
      btn(busy ? tx("elevenChecking") : tx("elevenCheck"), check, { small: true, disabled: busy }),
    ),
    problem && h("span", { class: "fd-cap" }, problem),
  );
}

/**
 * Голоса сериала (engine/cast.mjs): рассказчик, второй голос (рация, телефон, угроза), персонажи. Первую серию модель
 * подбирает их сама; здесь — поменять. Меняется со следующей серии; готовые — «Переозвучить».
 */
function CastBlock({ api, series, voice, voices, onChanged }) {
  const [problem, setProblem] = useState(null);
  const list = (voices ?? []).filter((one) => !one.problem);
  if (!series || !list.length) return null;
  const cast = series.cast ?? {};
  const narrator = cast.narrator ?? voice;
  const set = (role, id) => {
    setProblem(null);
    const chosen = id ? list.find((one) => one.id === id) ?? null : null;
    api.call("cast", { series: series.id, role, voice: chosen }).then(onChanged).catch((error) => setProblem(error.message));
  };
  const pick = (role, current, label, { empty } = {}) =>
    h(
      "div",
      { class: "fd-row", key: role },
      h("span", { class: "fd-cap", style: { minWidth: "112px" } }, label),
      h(
        "select",
        { class: "fd-field fd-grow", value: current?.id ?? "", onChange: (event) => set(role, event.target.value), "aria-label": label },
        empty && h("option", { value: "" }, empty),
        current?.id && !list.some((one) => one.id === current.id) && h("option", { value: current.id }, tx("castGone", { name: cap(current.title ?? current.id) })),
        list.map((one) => h("option", { key: one.id, value: one.id }, `${cap(one.title ?? one.id)}${one.kind !== "computer" ? ` · ${tx("cloud")}` : ""}${one.publish ? "" : ` · ${tx("castSelf")}`}`)),
      ),
    );
  const characters = Object.entries(cast.characters ?? {});
  return h(
    "div",
    { class: "fd-section", style: { gap: "6px" } },
    h("span", { class: "fd-label" }, tx("castTitle", { title: series.title ?? "" })),
    pick("narrator", narrator, tx("castNarrator")),
    pick("second", cast.second, tx("castSecond"), { empty: tx("castSecondAuto") }),
    characters.map(([name, one]) => pick(`character:${name}`, one, tx("castCharacter", { name }), { empty: tx("castByNarrator") })),
    h("span", { class: "fd-cap" }, characters.length ? tx("castFromNext") : tx("castNone")),
    problem && h("span", { class: "fd-cap" }, problem),
  );
}

function Settings({ feed, onNewStory, onBack }) {
  const { api, go, status, setStatus } = feed;
  const choices = useChoices(api);
  const [taste, setTaste] = useState(null);
  const [problem, setProblem] = useState(null);
  useEffect(() => {
    api.call("taste").then(setTaste).catch(() => {});
  }, []);
  const change = (input) => api.call("configure", input).then(setStatus).catch((error) => setProblem(error.message));
  const wipe = async (what) => {
    if (!(await ask({ title: what === "all" ? tx("settingsForgetAllQ") : what === "wishes" ? tx("settingsForgetWishesQ") : tx("settingsForgetRatingsQ"), text: tx("settingsForgetText"), ok: tx("settingsForget"), danger: true }))) return;
    api.call("forget", { what }).then(setTaste).catch((error) => setProblem(error.message));
  };
  return h(
    "div",
    { class: "fd" },
    h("div", { class: "fd-head" }, h("b", null, tx("settingsTitle")), btn(tx("done"), onBack, { kind: "ink", small: true })),
    h(RightsBar, { access: choices.access, onAsked: (next) => (choices.setAccess(next), choices.load()) }),
    h(
      "div",
      { class: "fd-section" },
      h("span", { class: "fd-label" }, tx("settingsVoice")),
      h(VoicePick, { api, voices: choices.voices, voice: status.voice, onPick: (voice) => voice && change({ voice }), pitch: "", go, withKey: false }),
      h(ElevenBlock, {
        api,
        go,
        connected: !!status.keys?.elevenlabs,
        // Ключ вставили: голоса — в список; выбранного голоса на компьютере нет — «Лента» сразу берёт голос ElevenLabs.
        onConnected: async (voices) => {
          choices.load();
          const list = ((await api.call("voices").catch(() => [])) ?? []).filter((one) => !one.problem);
          const here = list.some((one) => one.id === status.voice?.id);
          if (!here && voices[0]) await change({ voice: voices[0] });
          else await feed.reload();
        },
      }),
    ),
    h(CastBlock, {
      api,
      series: (status.series ?? []).find((one) => one.id === status.current) ?? null,
      voice: status.voice,
      voices: choices.voices,
      onChanged: () => feed.reload(),
    }),
    h("div", { class: "fd-section" }, h("span", { class: "fd-label" }, tx("howToShoot")), h(ModePick, { mode: status.mode, onPick: (mode) => change({ mode }) })),
    h("div", { class: "fd-section" }, h("span", { class: "fd-label" }, tx("whoWrites")), h(ModelPick, { models: choices.models, pick: status.model ?? null, onPick: (model) => change({ model }), go })),
    h(
      "div",
      { class: "fd-rows" },
      set(tx("settingsMemory"), ...toggle(!!status.memory, tx("memoryToggle"), (memory) => change({ memory }))),
      status.memory && status.lastModel?.cloud && set("", h("span", { class: "fd-badge is-warn" }, tx("settingsMemoryCloud"))),
      set(tx("settingsAhead"), ...toggle(!!status.ahead, tx("settingsAheadText"), (ahead) => change({ ahead }))),
      set(tx("settingsNight"), ...toggle(!!status.night, tx("settingsNightText"), (night) => change({ night }))),
      set(
        tx("settingsKeep"),
        h("input", { class: "fd-field", type: "number", min: 3, max: 200, value: status.keep, style: { flex: "0 0 84px" }, onChange: (event) => change({ keep: Number(event.target.value) }), "aria-label": tx("settingsKeepAria") }),
        h("span", { class: "fd-cap fd-grow" }, tx("settingsKeepText", { count: Number(status.keep), size: bytes(status.videoBytes) })),
      ),
    ),
    h(
      "div",
      { class: "fd-soft" },
      h("b", { style: { fontWeight: 500, fontSize: "13px" } }, tx("settingsTaste")),
      !taste && h("span", { class: "fd-cap" }, "…"),
      taste && (taste.lines.length ? h("ul", { class: "fd-taste" }, taste.lines.map((line, index) => h("li", { key: index }, line))) : h("span", { class: "fd-cap" }, tx("settingsTasteNone"))),
      taste && h("div", { class: "fd-row" }, btn(tx("settingsForgetRatings"), () => wipe("ratings"), { small: true }), btn(tx("settingsForgetWishes"), () => wipe("wishes"), { small: true }), btn(tx("settingsForgetAll"), () => wipe("all"), { small: true, kind: "danger" })),
      h("span", { class: "fd-cap" }, tx("settingsTasteWhere")),
    ),
    h(
      "span",
      { class: "fd-cap" },
      tx("settingsSpent", { count: Number(status.budget?.spentCredits ?? 0), credits: status.budget?.spentCredits ?? 0, tokensIn: status.budget?.tokensIn ?? 0, tokensOut: status.budget?.tokensOut ?? 0 }),
    ),
    h("div", { class: "fd-row" }, btn(tx("settingsNewStory"), onNewStory, { icon: "plus" })),
    note(problem, true),
  );
}

// ——— Лента ———

/** Сколько развилок угадано: серия после развилки знает неверную ветку (`wrong`). */
function guessed(episodes) {
  let right = 0;
  let total = 0;
  for (const one of episodes) {
    if (!one.choice || !one.chosen) continue;
    const next = episodes.find((other) => other.after?.id === one.id);
    if (!next?.wrong) continue;
    total += 1;
    if (one.chosen !== next.wrong) right += 1;
  }
  return { right, total };
}

function Feed({ feed, page }) {
  const { api, go, task, tasks, ready, status, setStatus, reload } = feed;
  const [index, setIndex] = useState(null);
  const [view, setView] = useState("feed");
  const [text, setText] = useState("");
  const [said, setSaid] = useState(null);
  const [problem, setProblem] = useState(null);
  const [done, setDone] = useState(null);
  /** Законченные задачи, о которых окно уже знает: старые при открытии — не новость. */
  const seen = useRef(null);
  /** Пример команды в поле — номер, текст берётся при рисовании на языке пульта. */
  const hint = useRef(Math.floor(Math.random() * hints().length));
  const lookTitle = (id) => status.looks?.find((one) => one.id === id)?.title ?? id;

  // Задача закончилась (их может идти две): готова копия — сразу меню «Поделиться» пульта с текстом к посту.
  const doneKey = tasks
    .filter((one) => one.state === "done")
    .map((one) => one.id)
    .join(",");
  useEffect(() => {
    if (!ready) return;
    const finished = tasks.filter((one) => one.state === "done");
    if (seen.current === null) {
      seen.current = new Set(finished.map((one) => one.id));
      return;
    }
    for (const one of finished) {
      if (seen.current.has(one.id)) continue;
      seen.current.add(one.id);
      const kind = kindOf(one.title);
      if ((kind === "shareFile" || kind === "card") && one.result?.file && one.result?.id) {
        api
          .call("shareText", { id: one.result.id })
          .then((answer) => share({ file: one.result.file, text: answer?.text }))
          .catch((error) => setProblem(error.message));
      }
      if (kind === "shoot") setIndex(null);
      if (kind === "telegram") setDone(tx("feedDoneTelegram", { to: one.result?.to ?? "" }));
      if (kind === "watch" && one.result?.path) {
        setDone(tx("feedDoneWatch", { path: one.result.path }));
        share({ text: one.result.path }).catch(() => {});
      }
    }
  }, [ready, doneKey]);

  // Что идёт — по дорожкам: задача шлюза; пока пульт о ней не узнал — слово самого движка (status.lanes).
  const lane = (name) =>
    tasks.find((one) => one.state === "running" && laneOf(one.title) === name) ??
    (status.lanes?.[name] ? { id: null, title: status.lanes[name].title, percent: 0, text: "", cancelRequested: false } : null);
  const shooting = lane("shoot");
  const sharing = lane("share");

  if (!status.current || view === "story") return h(Setup, { feed, again: true, busy: shooting, onBack: () => setView("feed"), onDone: () => (setView("feed"), setIndex(null), reload()) });
  if (view === "settings") return h(Settings, { feed, onNewStory: () => setView("story"), onBack: () => setView("feed") });

  const series = status.series.find((one) => one.id === status.current) ?? null;
  const episodes = (status.episodes ?? []).filter((one) => one.series === status.current);
  const shown = Math.min(index ?? episodes.length - 1, episodes.length - 1);
  const episode = shown >= 0 ? episodes[shown] : null;
  const previous = episode ? episodes.find((one) => one.id === episode.after?.id) ?? episodes[shown - 1] : null;
  const last = shown === episodes.length - 1;
  const lastEpisode = episodes.at(-1) ?? null;
  const seasonEnd = status.seasonEnd && last;
  const waiting = last && episode?.choice && !episode.chosen;
  const recent = task && task.state !== "running" ? task : null;
  const score = seasonEnd ? guessed(episodes) : null;

  if (view === "share" && episode) return h(Share, { api, episode, busy: sharing, onBack: () => setView("feed"), onTask: () => (setView("feed"), reload()) });

  const act = (call, input) => api.call(call, input).then(reload).catch((error) => setProblem(error.message));
  const next = () => {
    setProblem(null);
    setSaid(null);
    api
      .call("next", {})
      .then((answer) => {
        if (answer?.busy) setProblem(busyText(answer));
        return reload();
      })
      .catch((error) => setProblem(error.message));
  };
  // Без <form>: окошко приложения — рамка без allow-forms, отправку формы браузер не пускает (и submit не приходит).
  const send = () => {
    const words = text.trim();
    if (!words) return;
    setProblem(null);
    api
      .call("command", { text: words, id: episode?.id })
      .then((answer) => {
        setSaid(answer?.say ?? null);
        setText("");
        if (answer?.did === "series" || answer?.did === "story" || answer?.did === "next") setIndex(null);
        return reload();
      })
      .catch((error) => setProblem(error.message));
  };
  const switchTo = (id) =>
    api
      .call("switchSeries", { id })
      .then((next) => (setIndex(null), setStatus(next)))
      .catch((error) => setProblem(error.message));
  const meta = episode
    ? [episode.durationSec ? tx("seconds", { n: Math.round(episode.durationSec) }) : null, String(lookTitle(episode.look) ?? "").toLowerCase() || null, String(series?.direction ?? "").split(":")[0].trim() || null, episode.mode === "code" ? tx("modeDirector") : tx("modeUsual")].filter(Boolean).join(" · ")
    : "";
  const second = () =>
    api
      .call("season", { action: "second" })
      .then((answer) => (answer?.busy ? setProblem(busyText(answer)) : reload()))
      .catch((error) => setProblem(error.message));

  return h(
    "div",
    { class: `fd${page ? " is-page" : ""}` },
    h(
      "div",
      { class: "fd-chips", role: "group", "aria-label": tx("feedSeries") },
      status.series.map((one) => h("button", { type: "button", key: one.id, class: "fd-chip", "aria-pressed": status.current === one.id, onClick: () => switchTo(one.id) }, `${one.title} · ${one.episodes}`)),
      h("button", { type: "button", class: "fd-chip", onClick: () => setView("story") }, icon("plus", 14), tx("newSeries")),
    ),
    sharing && h(Lane, { api, task: sharing, lane: "share", onStopped: reload, onProblem: setProblem, render: (live, stop) => h(SendRow, { task: live, onStop: stop }) }),
    shooting &&
      h(Lane, {
        api,
        task: shooting,
        lane: "shoot",
        onStopped: reload,
        onProblem: setProblem,
        render: (live, stop) =>
          kindOf(live.title) !== "shoot"
            ? h(SendRow, { task: live, onStop: stop })
            : lastEpisode
              ? h(NextUp, { task: live, last: lastEpisode, status, onStop: stop })
              : h(Building, { task: live, series, world: status.world, status, onStop: stop }),
      }),
    !shooting && !sharing && recent?.state === "failed" && note(tx("feedFailed", { title: recent.title, error: recent.error ?? "" }), true),
    !shooting && !sharing && recent?.state === "interrupted" && note(tx("feedInterrupted", { title: recent.title, error: recent.error ?? tx("feedRestarted") }), true),
    episode &&
      h(
        "div",
        { class: "fd-main" },
        h(Player, { episode, previous }),
        h(
          "div",
          { class: "fd-info" },
          h("div", null, h("div", { class: "fd-h" }, tx("episodeOf", { title: episode.title, n: episode.n })), meta && h("div", { class: "fd-label" }, meta), h("p", { class: "fd-logline" }, episode.logline)),
          episode.silent &&
            h(
              "div",
              { class: "fd-row" },
              h("span", { class: "fd-badge is-warn" }, tx("feedSilent")),
              btn(tx("feedVoiceIt"), () => api.call("revoice", { id: episode.id, voice: status.voice }).then((answer) => (answer?.busy ? setProblem(busyText(answer)) : reload())).catch((error) => setProblem(error.message)), { small: true, kind: "ink", disabled: !!shooting }),
            ),
          episode.note && h("span", { class: "fd-cap" }, episode.note),
          episode.choice &&
            h(
              "div",
              { class: "fd-section" },
              h("div", null, h("div", { class: "fd-label" }, tx("feedFork")), h("div", { class: "fd-h" }, episode.choice.q)),
              ["a", "b"].map((side) =>
                h(
                  "button",
                  { type: "button", key: side, class: "fd-option", "aria-pressed": episode.chosen === side, onClick: () => act("choose", { id: episode.id, value: side }) },
                  h("span", { class: "fd-option-head" }, h("span", { class: "fd-option-title" }, `${side === "a" ? "①" : "②"} ${episode.choice[side].title}`), episode.chosen === side && h("span", { class: "fd-badge is-ink" }, tx("feedYourChoice"))),
                  episode.choice[side].price && h("span", { class: "fd-option-sub" }, episode.choice[side].price),
                ),
              ),
              episode.publicVotes && h("span", { class: "fd-cap" }, tx("feedVotes", { a: episode.publicVotes.a, b: episode.publicVotes.b })),
            ),
          h(
            "div",
            { class: "fd-row" },
            btn(tx("feedLike"), () => act("rate", { id: episode.id, value: "like" }), { kind: "like", icon: "heart", pressed: episode.rating === "like" }),
            btn(tx("feedDislike"), () => act("rate", { id: episode.id, value: "dislike", reasons: episode.reasons ?? [] }), { kind: "dislike", icon: "x", pressed: episode.rating === "dislike" }),
          ),
          episode.rating === "dislike" &&
            h(
              "div",
              { class: "fd-chips is-wrap", role: "group", "aria-label": tx("feedWhatsWrong") },
              (status.reasons ?? []).map((reason) => {
                const on = (episode.reasons ?? []).includes(reason);
                return h(
                  "button",
                  { type: "button", key: reason, class: "fd-chip", "aria-pressed": on, onClick: () => act("rate", { id: episode.id, value: "dislike", reasons: on ? episode.reasons.filter((one) => one !== reason) : [...(episode.reasons ?? []), reason] }) },
                  // Причина — ключ данных (русский), словами — на языке дома, как их дал движок.
                  status.reasonTitles?.[reason] ?? reason,
                );
              }),
            ),
          episodes.length > 1 &&
            h(
              "div",
              { class: "fd-nav" },
              round("prev", () => setIndex(shown - 1), tx("feedPrev"), { small: true, disabled: shown <= 0 }),
              h("span", null, tx("feedPosition", { n: shown + 1, total: episodes.length })),
              round("next", () => setIndex(shown + 1), tx("feedNext"), { small: true, disabled: last }),
            ),
        ),
      ),
    !episode && !shooting && h("p", { class: "fd-lead" }, tx("feedEmpty")),
    seasonEnd &&
      h(
        "div",
        { class: "fd-section", style: { gap: "10px" } },
        h("div", { class: "fd-row" }, h("h2", { class: "fd-display fd-grow" }, tx("feedSeasonEnd")), score?.total ? h("span", { class: "fd-badge is-ok" }, tx("feedGuessed", { right: score.right, total: score.total })) : null),
        h("button", { type: "button", class: "fd-option", "aria-pressed": true, disabled: !!shooting, onClick: second }, h("span", { class: "fd-option-title" }, tx("feedSeason2")), h("span", { class: "fd-option-sub" }, tx("feedSeason2Sub"))),
        h("button", { type: "button", class: "fd-option", onClick: () => setView("story") }, h("span", { class: "fd-option-title" }, tx("feedOtherStory")), h("span", { class: "fd-option-sub" }, tx("feedOtherStorySub"))),
      ),
    h(
      "div",
      { class: "fd-ask" },
      h("input", {
        type: "text",
        enterkeyhint: "send",
        value: text,
        onInput: (event) => setText(event.target.value),
        onKeyDown: (event) => {
          if (event.key === "Enter" && !event.isComposing) {
            event.preventDefault();
            send();
          }
        },
        placeholder: tx("feedAsk", { hint: hints()[hint.current] }),
        "aria-label": tx("feedAskAria"),
      }),
      h("button", { type: "button", disabled: !text.trim(), onClick: send, "aria-label": tx("feedSend") }, icon("send", 16, 2)),
    ),
    said && h("p", { class: "fd-said" }, said),
    h(
      "div",
      { class: "fd-foot" },
      episode && btn(tx("feedShare"), () => setView("share"), { icon: "share" }),
      !seasonEnd && h("button", { type: "button", class: "fd-go", disabled: !!shooting || waiting, onClick: next }, episode ? tx("feedGo") : tx("shootFirst"), h("small", null, shooting ? tx("feedShooting") : waiting ? tx("feedChooseFirst") : price(status))),
      seasonEnd && h("span", { class: "fd-grow" }),
      round("gear", () => setView("settings"), tx("settingsTitle")),
      !page && round("expand", () => go("feed"), tx("feedOpenFull")),
    ),
    !seasonEnd &&
      h(
        "span",
        { class: "fd-cap" },
        shooting
          ? tx("feedCapShooting")
          : waiting
            ? tx("feedCapWaiting")
            : episode?.chosen
              ? tx("feedCapChosen", { n: episode.n + 1 })
              : tx("feedCapWish"),
      ),
    done && note(done),
    note(problem, true),
  );
}

/** Корень окна — и раздела, и виджета стола: useLocale перерисовывает все тексты, когда человек сменил язык пульта. */
function FeedApp({ page }) {
  useLocale();
  const feed = useFeed();
  if (!feed.status) return h("div", { class: "fd" }, h("p", { class: "fd-lead" }, feed.problem ? tx("feedNoAnswer", { problem: feed.problem }) : "…"));
  if (!feed.status.introduced) return h(Setup, { feed, onDone: feed.reload });
  return h(Feed, { feed, page });
}

export default definePlugin({
  id: ID,
  // Подписи раздела и виджета — геттерами: на языке пульта в ту минуту, когда пульт их читает.
  sections: [{ id: "feed", get title() { return tx("appTitle"); }, icon: icons.sparkle, nav: "link", Screen: () => h(FeedApp, { page: true }) }],
  slots: {
    "desk.widgets": [{ id: "feed", get title() { return tx("appTitle"); }, icon: icons.sparkle, size: "large", initial: true, under: true, Component: () => h(FeedApp, {}) }],
  },
});
