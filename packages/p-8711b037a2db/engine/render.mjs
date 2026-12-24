// Рендер «Ленты» (series-feed tools/render.sh, перенесено на Node): Remotion собирает картинку серии — из данных
// (обычный режим) или из кода режиссёра — и звук; потом громкость −14 LUFS (master.mjs), кадр-обложка.
//
// Сборка (bundle) одна на все серии данными и своя у серии кодом: точка входа пишется в work/ — корень библиотеки
// пакета (remotion/root.tsx, makeRoot) и код этой серии из своей папки. Публичная папка рендера — episodes/ своей
// папки: staticFile('<id>/…') читает реплики, озвучку и звуки серии оттуда.

import { createHash } from 'node:crypto';
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, statSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { depth, depthHere, drawer, keep, learn, noDepth } from './drawer.mjs';
import { episodeSounds } from './effects.mjs';
import { openFast } from './fast.mjs';
import { decodeToWav, hasAudio, run } from './ffmpeg.mjs';
import { log } from './host.mjs';
import { L } from './i18n.mjs';
import { CEILING, HIGHEST_PEAK, master, peakOf } from './master.mjs';
import { atOwnPort } from './port.mjs';
import { SKILL, isDeep, places, skillFolder } from './skill.mjs';
import { RATE, decodeWav, encodeWav } from './sound.mjs';
import { folder } from './state.mjs';

export const PACKAGE = join(dirname(fileURLToPath(import.meta.url)), '..');
const LIBRARY = join(PACKAGE, 'remotion');

let remotion = null;

/** Remotion — из зависимостей пакета (их ставит шлюз по package-lock.json при первом запуске). */
async function engine() {
    if (remotion) return remotion;
    try {
        const [bundler, renderer] = await Promise.all([import('@remotion/bundler'), import('@remotion/renderer')]);
        const { renderMedia, renderStill, selectComposition } = renderer;
        remotion = { bundle: bundler.bundle, ...renderer, renderMedia: atOwnPort(renderMedia), renderStill: atOwnPort(renderStill), selectComposition: atOwnPort(selectComposition) };
        return remotion;
    } catch (error) {
        throw new Error(L('движка картинки нет (Remotion не установлен): {message}', 'no picture engine (Remotion is not installed): {message}', { message: error.message }));
    }
}

/** Where the scenes for an episode by code lie: the copy of the skill in force, and the app's own when it is off the disk. */
const skillHere = () => (existsSync(join(skillFolder(), 'scenes')) ? skillFolder() : SKILL);

/** Псевдоним @feed → библиотека пакета; модули (remotion, react) — из node_modules пакета и для кода из своей папки. */
function webpackOverride(config) {
    const modules = join(PACKAGE, 'node_modules');
    return {
        ...config,
        // People of the looks with depth (assets/people) are files of numbers: they lie beside the bundle as they are.
        module: { ...config.module, rules: [...(config.module?.rules ?? []), { test: /\.(figure|moves)$/, type: 'asset/resource' }] },
        resolve: {
            ...config.resolve,
            alias: { ...(config.resolve?.alias ?? {}), '@feed': LIBRARY, '@feed-skill': skillHere() },
            modules: [...(config.resolve?.modules ?? ['node_modules']), modules],
        },
        resolveLoader: { ...config.resolveLoader, modules: [...(config.resolveLoader?.modules ?? ['node_modules']), modules] },
    };
}

const posix = (path) => path.split('\\').join('/');

/**
 * The entry point of the bundle and its fingerprint. `code` is the id of an episode made by code (episodes/<id>/code):
 * only that one goes in, so a broken or a very old one never stands in the way of the others.
 */
function entry(code) {
    const work = join(folder(), 'work');
    mkdirSync(work, { recursive: true });
    const own = code ? join(folder(), 'episodes', code, 'code') : null;
    if (own && !existsSync(join(own, 'Episode.tsx'))) throw new Error(`there is no episodes/${code}/code/Episode.tsx`);
    const text = [
        '// Written by the engine (engine/render.mjs) before the bundling.',
        "import { registerRoot } from 'remotion';",
        `import { makeRoot } from '${posix(join(LIBRARY, 'root'))}';`,
        ...(own ? [`import * as made from '${posix(join(own, 'Episode'))}';`] : []),
        `registerRoot(makeRoot([${own ? 'made' : ''}]));`,
        '',
    ].join('\n');
    const file = join(work, own ? 'entry-code.tsx' : 'entry.tsx');
    if (!existsSync(file) || readFileSync(file, 'utf8') !== text) writeFileSync(file, text);
    const hash = createHash('sha256').update(text).update(readFileSync(join(PACKAGE, 'package.json')));
    // An episode by code draws the skill's scenes from the bundle; one of data carries its own.
    const drawn = own ? [LIBRARY, own, join(skillHere(), 'scenes')] : [LIBRARY];
    for (const name of drawn.flatMap(libraryFiles)) hash.update(`${name}:${statSync(name).mtimeMs}`);
    return { file, work, key: `${own ? 'code-' : ''}${hash.digest('hex').slice(0, 16)}` };
}

function libraryFiles(dir) {
    if (!existsSync(dir)) return [];
    const out = [];
    for (const name of readdirSync(dir)) {
        if (name === 'dev' || name.startsWith('.')) continue;
        const path = join(dir, name);
        if (statSync(path).isDirectory()) out.push(...libraryFiles(path));
        else if (/\.(tsx?|mjs|json|css)$/.test(name)) out.push(path);
    }
    return out.sort();
}

/** Bundles being made now, by their key: shooting and sending wait for one, not make two. */
const bundling = new Map();

/**
 * Рисование Remotion — по одному: две дорожки «Ленты» (съёмка и отправка) идут вместе, но Chrome на всех ядрах дважды
 * в память приложения не уложится. Кто ждёт своей очереди — говорит об этом (`waiting`); лёгкое (ffmpeg) идёт без неё.
 */
let drawing = Promise.resolve();
let drawers = 0;

export async function inTurn(job, waiting = () => {}) {
    const before = drawing;
    let release;
    drawing = new Promise((resolve) => (release = resolve));
    if (drawers > 0) waiting();
    drawers += 1;
    try {
        await before;
        return await job();
    } finally {
        drawers -= 1;
        release();
    }
}

/** The picture's bundle, the same one while its code is the same; `code`: with this episode made by code inside. */
export async function bundleOnce(progress = () => {}, code = null) {
    const { file, work, key } = entry(code);
    const out = join(work, `bundle-${key}`);
    // The link is made last: with it the bundle is whole. A home that was copied or moved has links into the former one.
    if (existsSync(join(out, 'index.html')) && leadsTo(join(out, 'public'), join(folder(), 'episodes')) && !bundling.has(key)) return out;
    if (!bundling.has(key)) bundling.set(key, bundleNow({ file, work, out, progress, code }).finally(() => bundling.delete(key)));
    return bundling.get(key);
}

function leadsTo(link, dir) {
    try {
        return realpathSync(link) === realpathSync(dir);
    } catch {
        return false;
    }
}

/** Removes a bundle, but first the link to the episodes in it: nothing may go after that link into the episodes. */
function dropBundle(dir) {
    const link = join(dir, 'public');
    if (lstatSync(link, { throwIfNoEntry: false })?.isSymbolicLink()) unlinkSync(link);
    if (!lstatSync(link, { throwIfNoEntry: false })?.isSymbolicLink()) rmSync(dir, { recursive: true, force: true });
}

/** Old bundles go. Of those with an episode by code a few stay: one may still be drawn while the next is checked. */
function tidyBundles(work, code) {
    const mine = readdirSync(work).filter((name) => name.startsWith('bundle-') && name.startsWith('bundle-code-') === !!code);
    const old = mine.map((name) => [join(work, name), statSync(join(work, name)).mtimeMs]).sort((a, b) => b[1] - a[1]).slice(code ? 2 : 0);
    for (const [dir] of old) dropBundle(dir);
}

function dropCache() {
    try {
        rmSync(join(PACKAGE, 'node_modules', '.cache', 'webpack'), { recursive: true, force: true });
    } catch (error) {
        log(`the old cache of the picture's builder stays: ${error.message}`);
    }
}

async function bundleNow({ file, work, out, progress, code }) {
    const { bundle } = await engine();
    tidyBundles(work, code);
    // Half a bundle of a run that was cut short.
    dropBundle(out);
    const [empty, episodes] = [join(work, 'empty'), join(folder(), 'episodes')];
    for (const dir of [empty, episodes]) mkdirSync(dir, { recursive: true });
    // Without webpack's cache: it saves no time here (3 s either way) and every episode by code left 220 MB of it on the
    // person's disk. What earlier versions of the Feed have left there goes too.
    dropCache();
    await bundle({ entryPoint: file, outDir: out, publicDir: empty, enableCaching: false, webpackOverride, onProgress: (percent) => progress(percent / 100) });
    // The episodes come into the bundle by a link of our own: Remotion copies them on Windows, and then it is gigabytes
    // of films, and the next episode is not there. A junction needs no rights on Windows, elsewhere it is a usual link.
    rmSync(join(out, 'public'), { recursive: true, force: true });
    symlinkSync(episodes, join(out, 'public'), 'junction');
    return out;
}

let browser = null;

/** The browser Remotion draws with (about 150 MB): it downloads it itself, once for both lanes. */
export function browserReady(progress = () => {}) {
    browser ??= (async () => {
        const { ensureBrowser } = await engine();
        if (typeof ensureBrowser !== 'function') return;
        await ensureBrowser({
            onBrowserDownload: () => ({
                version: null,
                onProgress: ({ percent }) => progress(percent ?? 0, L('Скачиваю то, чем рисую: около 150 МБ, один раз', 'Downloading what I draw with: about 150 MB, once')),
            }),
        });
    })().catch((error) => {
        browser = null;
        throw error;
    });
    return browser;
}

async function select(serveUrl, id, inputProps) {
    const { selectComposition } = await engine();
    return selectComposition({ serveUrl, id, inputProps });
}

/** Состав композиции и её свойства после calculateMetadata (choiceAt, branchTimes). В очереди рисования. */
export async function composition(serveUrl, id, inputProps, { waiting } = {}) {
    return inTurn(() => select(serveUrl, id, inputProps), waiting);
}

/**
 * Рендер ролика композиции: ход долей 0…1; отмена — по `cancelled()`; ждёт своей очереди — `waiting()`. `sounds` is the
 * episode's folder: its sounds and its music are made there right before the drawing, when the seconds of the episode
 * are known, and removed after it.
 */
export async function renderVideo(serveUrl, id, inputProps, output, { progress = () => {}, cancelled = () => false, scale = 1, waiting, sounds = null } = {}) {
    const comp = await inTurn(() => renderVideoNow(serveUrl, id, inputProps, output, { progress, cancelled, scale, sounds }), waiting);
    // Nobody knows yet whether this computer can draw depth: it is tried once, when the first film is already there.
    if (depthHere(VERSION) === undefined) void inTurn(() => depth(VERSION, () => sampleDepth(serveUrl))).catch((error) => log('info', String(error.message ?? error)));
    return comp;
}

/** The version of Remotion, for the note of what this computer draws with. */
const VERSION = JSON.parse(readFileSync(join(PACKAGE, 'package.json'), 'utf8')).dependencies.remotion;

/** A second of one of the looks, to see what draws faster here (drawer.mjs): the time without the browser's start. */
export async function sample(serveUrl, card) {
    const { openBrowser, renderMedia, renderStill, selectComposition } = await engine();
    const chromiumOptions = { gl: card };
    const browserHere = await openBrowser('chrome', { chromiumOptions });
    const film = join(folder(), 'work', `sample-${card ?? 'plain'}.mp4`);
    try {
        const common = { serveUrl, puppeteerInstance: browserHere, chromiumOptions };
        const comp = await selectComposition({ ...common, id: 'look-papercut' });
        const { buffer } = await renderStill({ ...common, composition: comp, frame: 90, scale: 0.25, imageFormat: 'png', output: null });
        const started = Date.now();
        await renderMedia({ ...common, composition: comp, codec: 'h264', outputLocation: film, frameRange: [84, 107], imageFormat: 'jpeg', muted: true });
        return { picture: buffer, seconds: (Date.now() - started) / 1000 };
    } finally {
        rmSync(film, { force: true });
        await browserHere.close({ silent: true });
    }
}

/**
 * A dozen pictures of a place with depth, of 4 drawings and of 16: how long one takes once the place stands, in milliseconds.
 * The quicker half of them counts: whatever else the computer does, it does not do it all the time.
 */
async function sampleDepth(serveUrl) {
    const { makeCancelSignal, openBrowser, renderMedia, selectComposition } = await engine();
    const chromiumOptions = { gl: 'angle' };
    const browserHere = await openFast(() => openBrowser('chrome', { chromiumOptions }));
    const film = join(folder(), 'work', 'sample-depth.mp4');
    const place = places()['house/stairs'];
    const time = async (drawings) => {
        const inputProps = { quick: true, place, look: 'night', state: { bulb: 1, fixer: 1 }, n: drawings, seconds: 0.5 };
        const common = { serveUrl, puppeteerInstance: browserHere, chromiumOptions, inputProps };
        const comp = await selectComposition({ ...common, id: 'place' });
        const at = [];
        // Drawn by the processor in place of a card it would take minutes: that is an answer too.
        const { cancelSignal, cancel } = makeCancelSignal();
        const bell = setTimeout(cancel, 25_000);
        try {
            await renderMedia({ ...common, composition: comp, codec: 'h264', outputLocation: film, imageFormat: 'jpeg', muted: true, concurrency: 1, cancelSignal, onProgress: ({ renderedFrames }) => void (at[renderedFrames] ??= performance.now()) });
        } finally {
            clearTimeout(bell);
        }
        const marks = at.map((ms, n) => [n, ms]).filter(([n, ms]) => n > 3 && ms);
        const each = marks.slice(1).map(([n, ms], i) => (ms - marks[i][1]) / (n - marks[i][0])).sort((a, b) => a - b);
        const quick = each.slice(0, Math.ceil(each.length / 2));
        return quick.reduce((sum, ms) => sum + ms, 0) / quick.length;
    };
    try {
        const few = await time(4);
        return { few, many: few > 400 ? few * 3 : Math.max(few, await time(16)) };
    } finally {
        rmSync(film, { force: true });
        await browserHere.close({ silent: true });
    }
}

/** Whether the looks with depth may be offered here: known from a sample, or from the kind of the computer. */
export const depthReady = () => !!depthHere(VERSION);

/** The same script in the flat look the episode has for this case. */
const flattened = ({ episode, quick: _quick, drawings: _drawings, ...rest }) => ({ ...rest, episode: { ...episode, look: episode.flat ?? 'ink', places: undefined } });

/**
 * An episode in a look with depth is drawn by the card, by one page of a browser of its own: the page draws a picture
 * while the one before it is being taken. Every other film is drawn by as many pages as Remotion finds right.
 */
async function renderVideoNow(serveUrl, id, inputProps, output, { progress, cancelled, scale, sounds }) {
    if (cancelled()) throw new Error(L('отменено', 'cancelled'));
    const { renderMedia, makeCancelSignal, openBrowser } = await engine();
    const card = await drawer(VERSION, (one) => sample(serveUrl, one));
    let props = inputProps;
    let pace = null;
    if (isDeep(inputProps.episode?.look)) {
        pace = await depth(VERSION, () => sampleDepth(serveUrl));
        props = pace ? { ...inputProps, quick: true, drawings: pace.drawings } : flattened(inputProps);
    }
    if (cancelled()) throw new Error(L('отменено', 'cancelled'));
    let comp = await select(serveUrl, id, props);
    const { cancelSignal, cancel } = makeCancelSignal();
    const watch = setInterval(() => cancelled() && cancel(), 300);
    const part = `${output}.part.mp4`;
    const made = sounds ? episodeSounds(sounds, { cards: comp.props?.choiceAt ?? null, total: comp.durationInFrames / comp.fps }) : [];
    const draw = (gl, own = {}) =>
        renderMedia({
            composition: comp,
            serveUrl,
            codec: 'h264',
            outputLocation: part,
            inputProps: props,
            crf: 20,
            // A whole picture every second: a finger led through the film sees it at once. Left to itself the encoder puts one
            // at a cut only, nine seconds apart at times, and a phone shows two pictures on the way from one end to the other.
            gopSize: 30,
            // Grain and dots cost a lot of bytes and show nothing: half a minute of ink was 65 MB without a ceiling.
            encodingMaxRate: '8M',
            encodingBufferSize: '16M',
            imageFormat: 'jpeg',
            jpegQuality: 92,
            scale,
            cancelSignal,
            chromiumOptions: { gl },
            onProgress: ({ progress: share }) => progress(share),
            ...own,
        });
    const drawDeep = async () => {
        const chromiumOptions = { gl: 'angle' };
        const browserHere = await openFast(() => openBrowser('chrome', { chromiumOptions }));
        // The time of its pictures once the first place stands: more is known after a film than after a sample.
        const seen = [];
        const onProgress = ({ progress: share, renderedFrames }) => {
            progress(share);
            if (renderedFrames > 5 && renderedFrames !== seen.at(-1)?.[0]) seen.push([renderedFrames, performance.now()]);
        };
        try {
            await draw('angle', { puppeteerInstance: browserHere, concurrency: 1, onProgress });
        } finally {
            await browserHere.close({ silent: true });
        }
        const [first, last] = [seen[0], seen.at(-1)];
        if (scale === 1 && last?.[0] - first?.[0] > 200) learn(VERSION, { drawings: pace.drawings, picture: (last[1] - first[1]) / (last[0] - first[0]) });
    };
    try {
        if (pace) {
            try {
                await drawDeep();
            } catch (error) {
                if (cancelled()) throw error;
                log('warn', `видеокарта не нарисовала серию с глубиной, рисую плоской: ${String(error.message ?? error).slice(0, 300)}`);
                props = flattened(props);
                comp = await select(serveUrl, id, props);
                pace = null;
                // The card or this one place? When the sample still comes out, the card is sound and other stories keep their depth.
                if (!(await sampleDepth(serveUrl).catch(() => null))) noDepth(VERSION);
            }
        }
        if (!pace) {
            try {
                await draw(card);
            } catch (error) {
                if (!card || cancelled()) throw error;
                log('warn', `видеокарта не нарисовала серию, рисует процессор: ${String(error.message ?? error).slice(0, 300)}`);
                await draw(null);
                // The processor did it, so the card was to blame and not the episode.
                keep(VERSION, null);
            }
        }
    } finally {
        clearInterval(watch);
        sweep(made, sounds);
    }
    renameSync(part, output);
    return comp;
}

/**
 * The sound of an episode without its picture, a WAV: for the same words at the same seconds by another voice. Some seconds
 * instead of a minute.
 */
export async function renderSound(serveUrl, id, inputProps, output, { progress = () => {}, cancelled = () => false, waiting, sounds }) {
    return inTurn(async () => {
        if (cancelled()) throw new Error(L('отменено', 'cancelled'));
        const { renderMedia, makeCancelSignal } = await engine();
        const props = { ...inputProps, soundOnly: true };
        const comp = await select(serveUrl, id, props);
        const { cancelSignal, cancel } = makeCancelSignal();
        const watch = setInterval(() => cancelled() && cancel(), 300);
        const made = episodeSounds(sounds, { cards: comp.props?.choiceAt ?? null, total: comp.durationInFrames / comp.fps });
        try {
            await renderMedia({ composition: comp, serveUrl, codec: 'wav', outputLocation: output, inputProps: props, cancelSignal, onProgress: ({ progress: share }) => progress(share) });
        } finally {
            clearInterval(watch);
            sweep(made, sounds);
        }
        return comp;
    }, waiting);
}

/** Only what was made here is ours to remove: the folder of sounds goes when nothing is left in it. */
function sweep(made, sounds) {
    for (const file of made) rmSync(file, { force: true });
    const folderOfSounds = sounds && join(sounds, 'sfx');
    if (made.length && existsSync(folderOfSounds) && !readdirSync(folderOfSounds).length) rmSync(folderOfSounds, { recursive: true });
}

/**
 * Рендер на своём сервере рендера (engine/render-server.mjs, другой компьютер или облако): файлы серии — туда, ролик —
 * сюда. Ответ — как у renderVideo: свойства композиции (choiceAt, branchTimes).
 */
export async function renderRemote(server, key, dir, id, mode, output, { progress = () => {} } = {}) {
    const files = {};
    const skip = /(^|\/)(episode\.mp4|raw\.mp4|poster\.jpg|sfx|check)(\/|$)|\.take\./;
    const walk = (at, prefix) => {
        for (const name of readdirSync(at)) {
            const path = join(at, name);
            const relative = prefix ? `${prefix}/${name}` : name;
            if (skip.test(relative) || name.startsWith('.')) continue;
            if (statSync(path).isDirectory()) walk(path, relative);
            else files[relative] = readFileSync(path).toString('base64');
        }
    };
    walk(dir, '');
    progress(0.05, L('Отправляю серию на сервер рендера', 'Sending the episode to the render server'));
    const started = Date.now();
    const timer = setInterval(() => progress(Math.min(0.95, 0.05 + (Date.now() - started) / 180_000), L('Рисую на сервере рендера', 'Drawing on the render server')), 1000);
    try {
        const answer = await fetch(`${server.replace(/\/$/, '')}/render`, {
            method: 'POST',
            headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
            body: JSON.stringify({ id, mode, files }),
        });
        if (!answer.ok) throw new Error(L('сервер рендера: HTTP {status} {value}', 'render server: HTTP {status} {value}', { status: answer.status, value: (await answer.text()).slice(0, 300) }));
        writeFileSync(output, Buffer.from(await answer.arrayBuffer()));
        const props = JSON.parse(Buffer.from(answer.headers.get('x-feed-props') ?? 'e30=', 'base64').toString('utf8'));
        return { props, durationInFrames: props.frames ?? null };
    } finally {
        clearInterval(timer);
    }
}

/** Кадр композиции в PNG (обложки обликов, знак, плашка, карточка серии). В очереди рисования. */
export async function renderPicture(serveUrl, id, inputProps, output, { frame = 0, scale = 1, waiting } = {}) {
    return inTurn(async () => {
        const { renderStill } = await engine();
        const comp = await select(serveUrl, id, inputProps);
        await renderStill({ composition: comp, serveUrl, output, inputProps, frame, imageFormat: output.endsWith('.png') ? 'png' : 'jpeg', scale });
        return output;
    }, waiting);
}

/** The loudness every platform wants and no crackle (master.mjs); a silent one stays as it is. The picture is not packed again. */
export async function finish(raw, output, { picture = raw } = {}) {
    if (!hasAudio(raw)) {
        await run(['-y', '-loglevel', 'error', '-i', raw, '-map', '0:v:0', '-map_metadata', '-1', '-c:v', 'copy', '-movflags', '+faststart', output]);
        return { silent: true };
    }
    const { channels, rate } = decodeWav(await decodeToWav(raw, RATE, 2));
    for (let ceiling = CEILING, pass = 0; pass < 3; pass++) {
        const [left, right] = master(channels, rate, { ceiling });
        await run(
            [
                '-y', '-loglevel', 'error', '-i', picture, '-f', 'wav', '-i', 'pipe:0', '-map', '0:v:0', '-map', '1:a:0', '-map_metadata', '-1', '-map_chapters', '-1',
                '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k',
                '-metadata:s:v:0', 'handler_name=video', '-metadata:s:a:0', 'handler_name=audio', '-movflags', '+faststart', output,
            ],
            { input: encodeWav(left, rate, right) },
        );
        // Packed, a sharp sound may stand higher than it was: then it is packed once more, that much lower.
        const over = peakOf(decodeWav(await decodeToWav(output, RATE, 2)).channels) - HIGHEST_PEAK;
        if (!(over > 0)) break;
        ceiling -= over + 0.1;
    }
    return { silent: false };
}

/** Последний кадр ролика — обложка серии и основа её карточки. */
/**
 * A small picture of the story itself, for lists and for the place where the next episode comes: the most usual frame
 * between the first second and the fork, so neither a flash nor a cut to black.
 */
export async function still(video, output, until) {
    const last = Math.max(3, (until ?? 12) - 1);
    await run(['-y', '-loglevel', 'error', '-ss', '1', '-t', String(last - 1), '-i', video, '-vf', 'fps=3,thumbnail=600,scale=540:-2', '-frames:v', '1', '-q:v', '4', output]);
    return output;
}

export async function poster(video, output) {
    await run(['-y', '-loglevel', 'error', '-sseof', '-0.4', '-i', video, '-frames:v', '1', '-q:v', '3', output]);
    return output;
}

/** Ссылки на библиотеку пакета нет — сказать по-человечески. */
export function libraryReady() {
    if (!existsSync(join(LIBRARY, 'root.tsx'))) throw new Error('the package has no library of the picture (remotion/root.tsx)');
    const require = createRequire(import.meta.url);
    require.resolve('remotion');
}

export function warn(message) {
    log('warn', message);
}
