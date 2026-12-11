// «Лента» говорит на языке дома (docs/plugins/AUTHORING.md, «Языки»). Тексты для людей — парами прямо там, где их
// говорят: `L(ru, en, params)`. Русский и английский — в коде; остальные языки — в lang/<код>/words.json по английскому
// тексту («Episode ready: “{title}”, episode {n}.» → перевод с теми же {местами}). Нет перевода — по-английски. Язык
// дома шлюз даёт по `GET /api/v1/apps/host/locale`; его меняют в «Настройках» пульта — перечитывается перед ответом,
// не чаще раза в 20 секунд.

import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { APP, host } from './host.mjs';

const PACKAGE = join(dirname(fileURLToPath(import.meta.url)), '..');

/** The languages the feed speaks: the command packs' ones; each has lang/<code>/ (stories, writing rules, words). */
export const LANGUAGES = ['ru', 'en', 'de', 'es', 'fr', 'pt', 'uk', 'tr', 'bn', 'hi', 'id', 'tl', 'ur', 'vi'];

/** A language's own name, for the model's prompt and the window's choice. */
export const LANGUAGE_NAMES = {
    ru: 'Русский',
    en: 'English',
    de: 'Deutsch',
    es: 'Español',
    fr: 'Français',
    pt: 'Português',
    uk: 'Українська',
    tr: 'Türkçe',
    bn: 'বাংলা',
    hi: 'हिन्दी',
    id: 'Bahasa Indonesia',
    tl: 'Tagalog',
    ur: 'اردو',
    vi: 'Tiếng Việt',
};

let now = 'ru';
let readAt = 0;

/** Язык дома — перечитать, если прочитан давно; шлюз молчит — прежний. */
export async function refreshLocale({ force = false } = {}) {
    if (!APP.url || (!force && Date.now() - readAt < 20_000)) return now;
    try {
        const answer = await host('GET', '/api/v1/apps/host/locale');
        const code = String(answer?.body?.locale ?? '')
            .toLowerCase()
            .split(/[-_]/)[0];
        if (answer?.ok && code) now = code;
        readAt = Date.now();
    } catch {
        // прежний язык
    }
    return now;
}

/** Язык дома сейчас: `ru`, `en`, `de`… */
export const locale = () => now;

/** A language the feed has (lang/<code>/): the code itself, else English. */
export const known = (code) => (LANGUAGES.includes(code) ? code : 'en');

/** Говорим ли не по-русски. */
export const english = () => now !== 'ru';

const cache = new Map();

/** A language's file in lang/<code>/ as JSON (words.json, commands.json); none — {}. Read once. */
export function langFile(code, name) {
    const key = `${code}/${name}`;
    if (!cache.has(key)) {
        const file = join(PACKAGE, 'lang', code, name);
        let value = {};
        try {
            if (existsSync(file)) value = JSON.parse(readFileSync(file, 'utf8'));
        } catch {
            value = {};
        }
        cache.set(key, value);
    }
    return cache.get(key);
}

/** `{name}` in a text → params.name. */
export function fill(text, params) {
    if (!params) return text;
    return String(text).replace(/\{(\w+)\}/g, (all, name) => (Object.hasOwn(params, name) ? String(params[name] ?? '') : all));
}

/** A text in a language: Russian and English as given, the others from lang/<code>/words.json by the English text. */
export function inLanguage(code, ru, en, params) {
    const text = code === 'ru' ? ru : code === 'en' || !LANGUAGES.includes(code) ? en : (langFile(code, 'words.json')[en] ?? en);
    return fill(text, params);
}

/** Текст на языке дома: `L('Готово', 'Done')`, `L('Серия {n}', 'Episode {n}', { n })`. */
export const L = (ru, en, params) => inLanguage(now, ru, en, params);

/** Текст на языке дома из вариантов `{ ru, en, de… }`: нет его языка — английский, затем русский. */
export function pick(variants) {
    return variants[now] ?? (now === 'ru' ? variants.ru ?? variants.en : variants.en ?? variants.ru);
}

/** Quotes of a language around a title: «…» in ru/uk/fr, „…“ in de, “…” elsewhere. */
export function quote(text, code = now) {
    if (code === 'ru' || code === 'uk') return `«${text}»`;
    if (code === 'fr') return `« ${text} »`;
    if (code === 'de') return `„${text}“`;
    return `“${text}”`;
}
