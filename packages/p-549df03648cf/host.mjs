// The gateway for «3D-модели»: the app's Host API (/api/v1/apps/host/…) with its token, letters on the bus, long tasks,
// the home's language. All the program knows of the gateway is in its environment: PORT, DUOWAVE_URL,
// DUOWAVE_APP_TOKEN, DUOWAVE_APP_ID, DUOWAVE_APP_DATA (its own data), DUOWAVE_APP_FILES (its folder on the bus — the
// window and the media engine see it), DUOWAVE_CARD_PARTS (the card parts this gateway's panel draws).

import { WORDS } from './words.mjs';

const env = process.env;

export const APP = {
    id: env.DUOWAVE_APP_ID ?? 'p-549df03648cf',
    port: Number(env.PORT ?? 0),
    url: env.DUOWAVE_URL ?? '',
    token: env.DUOWAVE_APP_TOKEN ?? '',
    data: env.DUOWAVE_APP_DATA ?? '',
    files: env.DUOWAVE_APP_FILES ?? env.DUOWAVE_APP_DATA ?? '',
    /** Card parts of this gateway; an older one does not say — and has no `model3d`. */
    parts: new Set(String(env.DUOWAVE_CARD_PARTS ?? '').split(',').filter(Boolean)),
};

/** A request to the gateway: its status and parsed JSON (or null). */
export async function host(method, path, body, signal) {
    if (!APP.url) throw new Error('no gateway: the program was not started by DuoWave (no DUOWAVE_URL)');
    const answer = await fetch(`${APP.url}${path}`, {
        method,
        headers: { authorization: `Bearer ${APP.token}`, 'content-type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal,
    });
    const text = await answer.text();
    let parsed = null;
    try {
        parsed = text ? JSON.parse(text) : null;
    } catch {
        parsed = text;
    }
    return { status: answer.status, ok: answer.ok, body: parsed };
}

/** A letter on the bus from the app; a refusal is an error with the addressee's words. */
export async function letter(to, handle, input = {}, signal) {
    const answer = await host('POST', '/api/v1/apps/host/call/bus.call', { to, handle, input }, signal);
    if (!answer.ok) throw new Error(answer.body?.error ?? (typeof answer.body === 'string' ? answer.body : `${to} ${handle}: HTTP ${answer.status}`));
    return answer.body;
}

/** A line in the app's log (stdout — info, stderr — warn). */
export function log(level, message) {
    const line = String(message).slice(0, 900);
    if (level === 'info') console.log(line);
    else console.error(line);
}

/** The window and the desk card read again: a value in the app's kv changed. */
export function touched(what) {
    if (!APP.url) return;
    host('PUT', '/api/v1/apps/host/kv/changed', { what, at: Date.now() }).catch(() => {});
}

/** The app's settings. */
export async function settings() {
    if (!APP.url) return {};
    const answer = await host('GET', '/api/v1/apps/host/settings').catch(() => null);
    return answer?.ok && answer.body && typeof answer.body === 'object' ? answer.body : {};
}

// ——— The home's language, read again at most every 20 s: Russian and English in the code, the others in words.mjs ———

let locale = 'ru';
let readAt = 0;

export async function refreshLocale() {
    if (!APP.url || Date.now() - readAt < 20_000) return locale;
    try {
        const answer = await host('GET', '/api/v1/apps/host/locale');
        const code = String(answer?.body?.locale ?? '').toLowerCase().split(/[-_]/)[0];
        if (answer?.ok && code) locale = code;
        readAt = Date.now();
    } catch {
        // the old language
    }
    return locale;
}

/** The home's language now: `ru`, `en`, `de`… */
export const homeLocale = () => locale;

/**
 * Words in the home's language: `L('Готово', 'Done')`, `L('Модель «{title}»', 'The model “{title}”', { title })`. A
 * language other than Russian and English takes its words from words.mjs by the English text, else English.
 */
export function L(ru, en, params) {
    const text = locale === 'ru' ? ru : locale === 'en' ? en : (WORDS[locale]?.[en] ?? en);
    return params ? text.replace(/\{(\w+)\}/g, (all, name) => (Object.hasOwn(params, name) ? String(params[name]) : all)) : text;
}

/** The decimal mark of the home's language: «3,5» or «3.5». */
export function decimalMark() {
    try {
        return new Intl.NumberFormat(locale).formatToParts(1.5).find((part) => part.type === 'decimal')?.value ?? '.';
    } catch {
        return '.';
    }
}

// ——— A long task of the gateway: the window follows it (useTask) ———

export async function asTask(title, text, work) {
    const started = await host('POST', '/api/v1/apps/host/tasks', { title, text, percent: 0 });
    if (!started.ok) throw new Error(started.body?.error ?? `the task did not start: HTTP ${started.status}`);
    const id = started.body.id;
    const step = (percent, words) => host('POST', `/api/v1/apps/host/tasks/${id}/progress`, { percent, text: words }).catch(() => null);
    (async () => {
        try {
            const result = await work(step);
            await host('POST', `/api/v1/apps/host/tasks/${id}/done`, { result: result ?? null });
        } catch (error) {
            log('warn', `${title}: ${error?.stack ?? error}`);
            await host('POST', `/api/v1/apps/host/tasks/${id}/fail`, { error: String(error?.message ?? error).slice(0, 500) });
        }
    })();
    return { task: id };
}
