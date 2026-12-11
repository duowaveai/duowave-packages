// «3D-модели» — the app's program on Node (runtime: node, docs/plans/models-3d.md in the gateway's repository). The
// gateway runs it with its own Node and calls its functions as POST /call/<function> with the app's token: the brain's
// tools (voice, chat, agents over MCP), the window (contributes.panel.calls) and the desk card. The engine is forma
// (GPL-3.0-or-later, engine/), compiled to WASM from a pinned commit (SOURCE.md): it gets no imports, so it cannot touch
// a file or the network — every byte in and out passes through this program.

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { findBlender, openInBlender, saveBlend } from './blender.mjs';
import { APP, L, asTask, decimalMark, letter, log, refreshLocale, settings, touched } from './host.mjs';
import { FORMATS, Library, evaluate, spec } from './models.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const RECIPES = readFileSync(join(HERE, 'recipes.md'), 'utf8');
/** Files of a version: the turning model, the four views, the blueprint. */
const PICTURES = ['glb', 'png', 'svg'];

const library = new Library(APP.files || join(HERE, '.files'), APP.data || join(HERE, '.data'));

/** One change at a time: two quick requests do not write the same model at once. */
let queue = Promise.resolve();
function serial(work) {
    const next = queue.then(work, work);
    queue = next.catch(() => {});
    return next;
}

const mm = (size) => size.map((value) => String(value).replace('.', decimalMark())).join(' × ');

/** The facts of a saved version, for the model (English, short) — it answers the person from them. */
function factsForModel(meta, result, shown) {
    const lines = [
        `SAVED «${meta.title}» version ${meta.version} (model ${meta.slug}): size ${meta.size.join(' x ')} mm, volume ${meta.volumeCm3} cm3 (~${meta.grams} g of PLA), closed solid, ${meta.pieces} piece${meta.pieces === 1 ? '' : 's'}, ${meta.holes} through-hole${meta.holes === 1 ? '' : 's'}.`,
        shown ? 'Shown on the computer screen and in the app window «3D-модели».' : 'Open it in the app window «3D-модели».',
    ];
    if (result.warnings?.length) lines.push(`forma warnings: ${result.warnings.join('; ').slice(0, 400)}`);
    lines.push('Tell the person in one short sentence: what it is and its size in their units.');
    return lines.join('\n');
}

function refusal(error) {
    return `NOT SAVED. forma: ${error}\nFix the script (model_3d_guide has the rules) and call again with the whole script.`;
}

/**
 * The current model on the computer's screen (device/screen): a window with it turning. An older gateway does not know
 * 3D windows — its four views as a picture instead; no screen (a speaker alone) — nothing, quietly.
 */
async function showOnScreen(meta) {
    try {
        const open = async (name, kind) => {
            const media = await letter(`files/app/${APP.id}/${library.path(meta.slug, name)}`, 'media', {});
            return letter('device/screen', 'open', { items: [{ kind, title: meta.title, file: media.file, from: `files/app/${APP.id}/${library.path(meta.slug, name)}` }] });
        };
        try {
            await open('model.glb', 'model');
        } catch (error) {
            if (!/kind/i.test(String(error.message))) throw error;
            await open('views.png', 'image');
        }
        return true;
    } catch (error) {
        log('info', `not shown on the screen: ${error.message}`);
        return false;
    }
}

async function saveVersion({ slug, title, script, words }) {
    const result = await evaluate(script, { exports: PICTURES });
    if (!result.ok) return { ok: false, text: refusal(result.error) };
    const meta = library.save({ slug, title, script, result, words });
    touched('saved');
    const shown = await showOnScreen(meta);
    return { ok: true, meta, text: factsForModel(meta, result, shown) };
}

/**
 * A wish in words, designed by the brain's agent with this app's tools as a long task: a model script is far longer
 * than a spoken answer may be (the gateway cuts a voice turn at a few hundred tokens), so voice, chat and the window
 * hand the wish over and the agent writes the script with room of its own. The model opens on the computer when saved.
 */
async function designInBackground(text, { fresh = false } = {}) {
    const words = String(text ?? '').trim().slice(0, 1000);
    if (!words) throw new Error(L('Напишите, что сделать', 'Write what to do'));
    const slug = fresh ? null : library.current;
    const meta = slug ? library.meta(slug) : null;
    const system = [
        'You make and change 3D models in DuoWave\'s app «3D-модели» with its tools. Sizes are millimetres.',
        'The wish may be speech in any language: numbers and units may come as words. Turn every size into millimetres.',
        'Call model_3d_guide before your first script. Send the WHOLE script each time.',
        meta
            ? `The current model is «${meta.title}», ${meta.size.join(' x ')} mm. Its script:\n${library.script(slug)}\nTo change it call model_3d_change; for a new object call model_3d_make.`
            : 'Make a new object: call model_3d_make.',
        'If forma refuses a script, fix it and call again. When done, answer in one short sentence in the language of the request.',
    ].join('\n');
    return asTask(L('3D-модель', '3D model'), words.slice(0, 120), async () => {
        const answer = await letter('system/brain', 'agent', {
            task: words,
            system,
            tools: ['model_3d_guide', 'model_3d_make', 'model_3d_change', 'model_3d_undo'],
            maxSteps: 10,
            maxMinutes: 5,
        });
        return { text: String(answer?.text ?? '').slice(0, 1000) };
    });
}

/** The model a call names (`model`: its slug or words of its title), or the current one. */
function pick(model) {
    const wanted = String(model ?? '').trim().toLowerCase();
    if (!wanted) return library.current;
    const all = library.list();
    return (all.find((one) => one.slug === wanted) ?? all.find((one) => one.title.toLowerCase().includes(wanted)))?.slug ?? null;
}

/** Undo: the version before, evaluated again from its script. */
async function undo() {
    const slug = library.current;
    if (!slug) return { ok: false, text: 'There is no model yet.' };
    const back = library.dropLast(slug);
    if (!back) return { ok: false, text: 'This is the first version: there is nothing to go back to.' };
    const script = library.script(slug, back.version);
    const result = await evaluate(script, { exports: PICTURES });
    if (!result.ok) {
        library.markStale(slug, result.error);
        touched('stale');
        return { ok: false, text: `The previous version no longer evaluates with this forma: ${result.error}` };
    }
    const meta = library.restore(slug, back.version, result);
    touched('undo');
    const shown = await showOnScreen(meta);
    return { ok: true, meta, text: `BACK to version ${meta.version} of «${meta.title}»: ${meta.size.join(' x ')} mm.${shown ? ' Shown on the computer.' : ''}` };
}

/** A file to print or to open elsewhere, in the model's folder; its path in the app's folder. */
async function exportFile(slug, format) {
    if (!FORMATS.includes(format)) throw new Error(`format: one of ${FORMATS.join(', ')}`);
    const meta = library.meta(slug);
    if (!meta) throw new Error('no such model');
    const result = await evaluate(library.script(slug), { exports: [format] });
    if (!result.ok) throw new Error(result.error);
    const name = `${slug}.${format}`;
    writeFileSync(join(library.folder(slug), name), result.files[format]);
    touched('exported');
    return { file: library.path(slug, name), bytes: result.files[format].length, title: meta.title };
}

/** The window's view of everything: models, the current one with its files. */
function stateOf() {
    const current = library.current;
    const meta = current ? library.meta(current) : null;
    const file = (name) => (meta && existsSync(join(library.folder(meta.slug), name)) ? library.path(meta.slug, name) : null);
    return {
        current: meta && {
            ...meta,
            glb: file('model.glb'),
            views: file('views.png'),
            blueprint: file('blueprint.svg'),
            script: library.script(meta.slug),
            exports: Object.fromEntries([...FORMATS, 'blend'].map((format) => [format, file(`${meta.slug}.${format}`)]).filter(([, path]) => path)),
        },
        models: library.list().map(({ slug, title, version, size, changedAt, stale }) => ({ slug, title, version, size, changedAt, stale, views: library.path(slug, 'views.png') })),
        model3d: APP.parts.has('model3d'),
    };
}

async function blenderPath() {
    return findBlender((await settings()).blenderPath);
}

const calls = {
    // ——— The brain's tools (English: the model reads them) ———

    async guide() {
        return `${await spec()}\n\n${RECIPES}`;
    },

    /** A wish in words from the conversation: designed in the background, so a spoken answer is never cut. */
    async order({ wish, change }) {
        const changing = change === true && !!library.current;
        const started = await designInBackground(wish, { fresh: !changing });
        const what = changing ? `a change of «${library.meta(library.current).title}»` : 'a new model';
        return `STARTED ${what} (task ${started.task}): the computer designs it now, a minute or two, and it opens on the computer screen and in the app window «3D-модели» when ready. Tell the person in one short sentence that it is being made and will appear on the computer. Do not describe the model yourself.`;
    },

    async make({ title, script }) {
        return serial(async () => (await saveVersion({ slug: null, title: title || 'model', script, words: title })).text);
    },

    async change({ script, model }) {
        return serial(async () => {
            const slug = pick(model);
            if (!slug) return 'There is no model yet: make one with model_3d_make.';
            return (await saveVersion({ slug, title: null, script })).text;
        });
    },

    async back() {
        return serial(async () => (await undo()).text);
    },

    async show({ model } = {}) {
        const slug = pick(model);
        if (!slug) return library.list().length ? `No model «${model}». Models: ${library.list().map((one) => one.title).join(', ')}` : 'There are no models yet.';
        library.current = slug;
        touched('current');
        const meta = library.meta(slug);
        const shown = await showOnScreen(meta);
        const others = library.list().filter((one) => one.slug !== slug).slice(0, 8).map((one) => one.title);
        return [
            `CURRENT «${meta.title}» version ${meta.version}: ${meta.size.join(' x ')} mm, ${meta.volumeCm3} cm3.${shown ? ' Shown on the computer.' : ''}`,
            meta.stale ? `Its script no longer evaluates with this forma: ${meta.stale}` : null,
            `Script:\n${library.script(slug)}`,
            others.length ? `Other models: ${others.join(', ')}` : null,
        ]
            .filter(Boolean)
            .join('\n');
    },

    async exportTool({ format, model }) {
        const slug = pick(model);
        if (!slug) return 'There is no model yet.';
        const wanted = String(format ?? '3mf').toLowerCase().replace(/^\./, '');
        if (wanted === 'blend') return 'A .blend is made by Blender: the person presses «В Blender» in the window «3D-модели».';
        try {
            const done = await serial(() => exportFile(slug, wanted));
            return `FILE ${done.file} (${Math.max(1, Math.round(done.bytes / 1024))} KB, millimetres). The person downloads it in the window «3D-модели».`;
        } catch (error) {
            return `NOT EXPORTED: ${error.message}`;
        }
    },

    // ——— The window ———

    async state() {
        return stateOf();
    },

    async select({ slug }) {
        if (!library.meta(slug)) throw new Error(L('Такой модели нет', 'No such model'));
        library.current = slug;
        touched('current');
        return stateOf();
    },

    async undo() {
        const answer = await serial(undo);
        if (!answer.ok) throw new Error(L('Прошлую версию не вернуть: {why}', 'The previous version cannot come back: {why}', { why: answer.text }));
        return stateOf();
    },

    async remove({ slug }) {
        if (!library.meta(slug)) throw new Error(L('Такой модели нет', 'No such model'));
        await serial(async () => library.remove(slug));
        touched('removed');
        return stateOf();
    },

    async exportFile({ slug, format }) {
        return serial(() => exportFile(slug ?? library.current, String(format)));
    },

    /** The blueprint's text (an SVG): the window draws it as a picture. */
    async blueprint({ slug }) {
        const file = join(library.folder(slug ?? library.current), 'blueprint.svg');
        return existsSync(file) ? readFileSync(file, 'utf8').slice(0, 1_000_000) : null;
    },

    async showScreen() {
        const meta = library.current && library.meta(library.current);
        return { shown: meta ? await showOnScreen(meta) : false };
    },

    async blender() {
        const path = await blenderPath();
        return { found: !!path };
    },

    async openBlender({ slug }) {
        const path = await blenderPath();
        if (!path) throw new Error(L('Blender не найден на этом компьютере', 'Blender is not found on this computer'));
        const id = slug ?? library.current;
        openInBlender(path, join(library.folder(id), 'model.glb'));
        log('info', `opened in Blender: ${id}`);
        return { opened: true };
    },

    async saveBlend({ slug }) {
        const path = await blenderPath();
        if (!path) throw new Error(L('Blender не найден на этом компьютере', 'Blender is not found on this computer'));
        const id = slug ?? library.current;
        const meta = library.meta(id);
        return asTask(L('Файл .blend', 'A .blend file'), L('Blender сохраняет «{title}»', 'Blender saves “{title}”', { title: meta.title }), async () => {
            await saveBlend(path, join(library.folder(id), 'model.glb'), join(library.folder(id), `${id}.blend`));
            touched('exported');
            return { file: library.path(id, `${id}.blend`) };
        });
    },

    /** «Что изменить» in the window: the words go to the brain's agent with this app's tools, as a long task. */
    async ask({ text }) {
        return designInBackground(text);
    },

    // ——— The desk card ———

    async card() {
        const slug = library.current;
        const meta = slug ? library.meta(slug) : null;
        if (!meta) {
            return {
                empty: L('Моделей пока нет. Скажите: «Сделай 3D-модель подставки под телефон»', 'No models yet. Say: “Make a 3D model of a phone stand”'),
                say: L('Моделей пока нет.', 'No models yet.'),
            };
        }
        const folder = library.folder(slug);
        const has = (name) => existsSync(join(folder, name));
        const caption = `${meta.title} · ${mm(meta.size)} ${L('мм', 'mm')}`;
        const card = {
            cap: caption,
            buttons: meta.version > 1 ? [{ text: L('Прошлая версия', 'Previous version'), tap: 'undo' }] : [],
            say: L('Модель «{title}», {x} на {y} на {z} миллиметров.', 'The model “{title}”, {x} by {y} by {z} millimetres.', { title: meta.title, x: meta.size[0], y: meta.size[1], z: meta.size[2] }),
        };
        if (APP.parts.has('model3d') && has('model.glb')) {
            card.model3d = { name: library.path(slug, 'model.glb'), caption: undefined };
            if (has('views.png')) card.model3d.poster = { name: library.path(slug, 'views.png') };
        } else if (has('views.png')) {
            card.picture = { name: library.path(slug, 'views.png') };
        }
        return card;
    },
};

http.createServer(async (request, response) => {
    if (request.method === 'GET' && request.url === '/health') {
        response.writeHead(200).end('ok');
        return;
    }
    const match = request.method === 'POST' ? request.url?.match(/^\/call\/([A-Za-z0-9_]+)$/) : null;
    const call = match && Object.hasOwn(calls, match[1]) ? calls[match[1]] : null;
    if (!call) {
        response.writeHead(404).end();
        return;
    }
    if (request.headers.authorization !== `Bearer ${APP.token}`) {
        response.writeHead(401).end();
        return;
    }
    let body = '';
    for await (const chunk of request) body += chunk;
    try {
        const input = body ? JSON.parse(body) : {};
        await refreshLocale();
        const result = await call(input ?? {});
        response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(result ?? null));
    } catch (error) {
        log('warn', `${match[1]}: ${error.message}`);
        response.writeHead(500).end(String(error.message ?? error));
    }
}).listen(APP.port, '127.0.0.1', () => log('info', `«3D-модели» listens on ${APP.port}`));

// The engine at once: the first request does not wait for it.
spec().catch((error) => log('warn', `forma did not load: ${error.message}`));
