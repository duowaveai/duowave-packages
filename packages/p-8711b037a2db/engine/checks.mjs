// The checks of a finished episode: its length, its loudness (−14 ±1 LUFS, peaks no higher than −1), movement in the first
// two seconds (the hook), black pieces, light; and the speech: the hearing of the gateway listens to the finished sound
// (`system/hearing` → `recognize`), and its words are compared with the lines. All of it is counted here from the sound and
// from small frames, so it is the same on every computer, with an ffmpeg of its own or without.

import { existsSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

import { SMALL, decodeToWav, duration, hasAudio, smallFrames } from './ffmpeg.mjs';
import { letter } from './host.mjs';
import { L } from './i18n.mjs';
import { loudnessOf, peakOf } from './master.mjs';
import { RATE, decodeWav } from './sound.mjs';
import { folder } from './state.mjs';

const FPS = 30;
/** A frame is black when all but a fiftieth of it is darker than this (of 255). */
const DARK = 15;

/**
 * What small frames say: how much moves in the first two seconds (the mean change of a pixel from frame to frame, in
 * levels of 255), the black pieces from 0.3 s in seconds, the light in percent as video counts it (its black is 6 %).
 * Grain and dots are too small to be seen here, so they are not taken for movement.
 */
export function pictureOf(frames, fps = FPS) {
    const size = SMALL.width * SMALL.height;
    const count = Math.floor(frames.length / size);
    let [moved, light, from] = [0, 0, null];
    const blacks = [];
    for (let n = 0; n <= count; n++) {
        let [dark, sum, change] = [0, 0, 0];
        for (let k = n * size; n < count && k < (n + 1) * size; k++) {
            sum += frames[k];
            if (frames[k] < DARK) dark++;
            if (n && n < fps * 2) change += Math.abs(frames[k] - frames[k - size]);
        }
        light += sum / size;
        moved += change / size;
        const black = n < count && dark >= size * 0.98;
        if (black) from ??= n;
        else if (from !== null) {
            if ((n - from) / fps >= 0.3) blacks.push([from / fps, n / fps]);
            from = null;
        }
    }
    return { motion: moved / Math.max(1, Math.min(count, fps * 2) - 1), blacks, light: (16 + ((light / Math.max(1, count)) * 219) / 255) / 2.55 };
}

/** Слова для сверки: без регистра, «ё» как «е», без знаков, короче трёх букв — не в счёт. */
function words(text) {
    return String(text ?? '')
        .toLowerCase()
        .replace(/ё/g, 'е')
        .replace(/[^\p{L}\p{N}\s]/gu, ' ')
        .split(/\s+/)
        .filter((word) => word.length > 2);
}

/**
 * Речь: распознать звук готовой серии и сверить слова с репликами. Числа и редкие формы слух пишет по-своему («сорок» →
 * «40»), поэтому допускается десятая доля расхождений; без слуха — пропуск, не провал.
 */
export async function speechCheck(video, lines, lang) {
    const want = lines.flatMap((line) => words(line.text)).filter((word) => !/^\d+$/.test(word));
    if (!want.length) return { name: L('речь', 'speech'), ok: null, text: L('пропущено: реплик нет', 'skipped: no lines') };
    let text;
    try {
        const file = relative(folder(), video).split('\\').join('/');
        text = (await letter('system/hearing', 'recognize', { file, lang }))?.text ?? '';
    } catch (error) {
        return { name: L('речь', 'speech'), ok: null, text: L('пропущено: {message}', 'skipped: {message}', { message: error.message }) };
    }
    const heard = new Set(words(text));
    const missing = [...new Set(want.filter((word) => !heard.has(word)))];
    const share = 1 - missing.length / Math.max(1, new Set(want).size);
    const lost = missing.length ? L('. Не услышал: {value}', '. Not heard: {value}', { value: missing.slice(0, 8).join(', ') }) : '';
    return { name: L('речь', 'speech'), ok: share >= 0.9, text: L('распознано {percent} % слов{lost}', '{percent} % of words recognized{lost}', { percent: Math.round(share * 100), lost }) };
}

/**
 * Проверки серии; с папкой серии и языком — и речь (её реплики — `voice.<язык>.json`). `dark` — секунды, когда чёрный
 * экран задуман («КОНЕЦ»): [[начало, конец]].
 */
export async function check(video, { dir, lang, dark } = {}) {
    const checks = [];
    const length = duration(video);
    checks.push({ name: L('длина', 'length'), ok: length > 0 && length <= 180, text: L('{value} с', '{value} s', { value: length.toFixed(1) }) });
    if (hasAudio(video)) {
        const { channels, rate } = decodeWav(await decodeToWav(video, RATE, 2));
        const [level, peak] = [loudnessOf(channels, rate), peakOf(channels)].map((one) => Number(one.toFixed(2)));
        checks.push({
            name: L('громкость', 'loudness'),
            ok: Math.abs(level + 14) <= 1 && peak <= -1,
            text: L('{level} LUFS, пик {peak} dBTP (цель −14 ±1, пик ≤ −1)', '{level} LUFS, peak {peak} dBTP (target −14 ±1, peak ≤ −1)', { level, peak }),
        });
    } else {
        checks.push({ name: L('громкость', 'loudness'), ok: null, text: L('звука нет, это черновик без озвучки', 'no sound, a draft without a voice') });
    }
    const script = dir && lang ? join(dir, `voice.${lang}.json`) : null;
    if (script && existsSync(script) && hasAudio(video)) {
        const silentDraft = existsSync(join(dir, 'audio', lang)) && /"silent": ?true/.test(readMetaSample(join(dir, 'audio', lang)));
        if (!silentDraft) checks.push(await speechCheck(video, JSON.parse(readFileSync(script, 'utf8')).lines ?? [], lang));
    }
    const { motion, blacks, light } = pictureOf(await smallFrames(video));
    checks.push({ name: L('хук', 'hook'), ok: motion >= 0.5, text: L('движение в первые 2 с: {value} (нужно ≥ 0,5)', 'motion in the first 2 s: {value} (needs ≥ 0.5)', { value: motion.toFixed(2) }) });
    const strange = blacks.filter(([from, to]) => !(dark ?? []).some(([a, b]) => from >= a - 0.2 && to <= b + 0.2)).map(([from, to]) => `${from.toFixed(1)}–${to.toFixed(1)}`);
    checks.push({ name: L('чёрное', 'black'), ok: strange.length === 0, text: strange.length ? L('чёрные куски: {value} с', 'black parts: {value} s', { value: strange.join(', ') }) : L('нет', 'none') });
    checks.push({ name: L('яркость', 'brightness'), ok: light >= 10, text: L('средняя {value} %, а на телефоне видно от 10 %', 'average {value} %, a phone needs 10 % or more', { value: light.toFixed(0) }) });
    return { durationSec: length, ok: checks.every((one) => one.ok !== false), checks };
}

/** Первая реплика озвучки — по ней видно немой черновик (в тишине слушать нечего). */
function readMetaSample(audio) {
    try {
        const first = JSON.parse(readFileSync(join(audio, 'speech.json'), 'utf8'));
        const id = Object.keys(first)[0];
        return id ? readFileSync(join(audio, `${id}.json`), 'utf8') : '';
    } catch {
        return '';
    }
}
