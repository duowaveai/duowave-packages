// «Режиссёр»: a strong model writes the picture of an episode as code, with sets, light and a camera of its own. It is an
// agent of the Brain (`system/brain` → `agent`) with the files of the app's folder and the app's tool `feed_check_episode`
// (put the episode together and draw three frames; the answer is text: does it build, what broke). The model does not
// see the frames: the gateway passes only text to models so far. Failed twice: we say so and shoot the episode the usual
// way. The rules are the skill's (skill/), the same as for the usual way.
//
// The same guide goes to one's own Claude Code through the apps' MCP server (`feed_guide`).

import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { BED_NAMES, EFFECT_NAMES } from './effects.mjs';
import { letter, log } from './host.mjs';
import { LANGUAGE_NAMES } from './i18n.mjs';
import { MOOD_NAMES } from './music.mjs';
import { seasonText } from './queue.mjs';
import { bundleOnce, composition, renderPicture } from './render.mjs';
import { limits, looks, recordFormat, scenesFor, writingRules } from './skill.mjs';
import { episodeDir, load } from './state.mjs';
import { readRecord, recordOf, truth } from './world.mjs';

const PACKAGE = join(dirname(fileURLToPath(import.meta.url)), '..');
const STEPS = 30;
const MINUTES = 20;

/** The sounds an episode by code plays and there are none such: the drawing would stop at them. */
function wrongSounds(dir) {
    const code = readdirSync(join(dir, 'code')).filter((name) => /\.[jt]sx?$/.test(name)).map((name) => read(join(dir, 'code', name), 200_000)).join('\n');
    const mood = JSON.parse(read(join(dir, 'episode.json')) || '{}').music;
    const there = new Set([...BED_NAMES, ...EFFECT_NAMES, ...(MOOD_NAMES.includes(mood) ? ['music'] : [])]);
    return [...new Set([...code.matchAll(/\/([A-Za-z0-9_-]+)\.wav/g)].map((one) => one[1]))].filter((name) => !there.has(name));
}

/**
 * What an episode by code brings into the record of its series (`record` of its episode.json), what in it does not fit
 * together, and its lines with the speakers named as the record names them. No series or no lines yet: null.
 */
export function recordOfCode(id) {
    const file = (name) => JSON.parse(read(join(episodeDir(id), name), 200_000) || 'null');
    const info = file('episode.json') ?? {};
    const lang = info.lang ?? load().lang;
    const voice = file(`voice.${lang}.json`);
    if (!info.series || !Number.isInteger(info.n) || !Array.isArray(voice?.lines)) return null;
    const aloud = [...(info.radio ?? []), ...(info.deep ?? [])];
    return { series: info.series, voice: { ...voice, lang }, ...recordOf(info.record, { state: truth(readRecord(info.series), info.n), n: info.n, lines: voice.lines, aloud }) };
}

/** Puts an episode by code together and draws three frames of it: `{ ok, text }`, the text is for the one who wrote it. */
export async function tryEpisode(id) {
    const dir = episodeDir(id);
    const missing = ['episode.json', join('code', 'Episode.tsx')].filter((name) => !existsSync(join(dir, name)));
    if (missing.length) return { ok: false, text: missing.map((name) => `there is no episodes/${id}/${name}`).join('; ') };
    try {
        const wrong = wrongSounds(dir);
        if (wrong.length) throw new Error(`there are no sounds ${wrong.join(', ')}${wrong.includes('music') ? ' (music needs "music": "<mood>" in episode.json)' : ''}`);
        const serveUrl = await bundleOnce(undefined, id);
        const comp = await composition(serveUrl, id, {});
        const shots = join(dir, 'check');
        mkdirSync(shots, { recursive: true });
        const frames = [0.1, 0.5, 0.9].map((share) => Math.floor(share * (comp.durationInFrames - 1)));
        for (const frame of frames) await renderPicture(serveUrl, id, {}, join(shots, `frame-${frame}.jpg`), { frame, scale: 0.25 });
        const cards = comp.props?.choiceAt ? `the cards of the fork from ${comp.props.choiceAt.toFixed(1)} s` : 'there are no cards of the fork (meta.choiceLine)';
        const wrongs = recordOfCode(id)?.problems ?? [];
        const record = wrongs.length ? `. The story does not fit together, put it right in \`lines\` or \`record\`: ${wrongs.join('; ')}` : '';
        return { ok: true, text: `put together: ${comp.durationInFrames} frames (${(comp.durationInFrames / comp.fps).toFixed(1)} s), frames ${frames.join(', ')} are drawn without errors, ${cards}${record}` };
    } catch (error) {
        return { ok: false, text: `not put together: ${String(error.message ?? error).slice(0, 3000)}` };
    }
}

function read(path, max = 24_000) {
    return existsSync(path) ? readFileSync(path, 'utf8').slice(0, max) : '';
}

/** An episode by code for the model to look at: from the library (remotion/examples/<id>/). */
function example() {
    const root = join(PACKAGE, 'remotion', 'examples');
    if (!existsSync(root)) return '';
    const id = readdirSync(root).sort()[0];
    if (!id) return '';
    return ['Episode.tsx', 'parts.tsx']
        .map((name) => {
            const text = read(join(root, id, name), 14_000);
            return text ? `### ${id}/${name}\n\n\`\`\`tsx\n${text}\n\`\`\`` : '';
        })
        .filter(Boolean)
        .join('\n\n');
}

/** How to make an episode by code; `look` narrows the scenes to those this look can draw. */
export function instructions(lang, look = null) {
    const chosen = look && looks()[look] ? look : Object.keys(looks())[0];
    const list = scenesFor(chosen);
    const about = looks()[chosen];
    return [
        'You are the director of the Feed. You make one episode of a vertical mini-series (1080x1920, 30 frames a second) as Remotion code.',
        [
            'Your work is the files of the episode in the app’s folder (paths are from its root):',
            '- `episodes/<id>/voice.<language>.json`: `{ "lang", "lines": [{ "id": "01", "text", "speak"?, "speaker"? }] }`, `speaker` is whose words are in quotes there, a name of the record;',
            '- `episodes/<id>/episode.json`: `{ "id", "series", "n", "title", "name", "logline", "direction", "look", "lang", "mode": "code", "choice": { "q", "a": { "title", "price" }, "b": { "title", "price" } }, "radio"?: [], "deep"?: [], "music"?: "<mood>", "fork"?: "light", "record": {} }`, `direction` is the genre in the language of the episode, `radio` and `deep` are ids of lines heard over a radio or a phone and said in a threatening voice, `record` is described below;',
            '- `episodes/<id>/code/Episode.tsx` and files of your own beside it: exports `meta` (`{ id, lang, pacing, choiceLine }`) and `Episode`. The library is `@feed/lib/kit`, `@feed/lib/stage`, `@feed/lib/timeline`, `@feed/lib/episode`, scenes are `@feed/sets` and `@feed/scenes`.',
        ].join('\n'),
        'Times come only from the lines (`cues`), never in seconds. A new shot every 2 to 5 seconds. Do not draw people close by: silhouettes, hands, things. The mark “YOUR CHOICE” is the player’s, do not draw it.',
        `Sounds are there by name for \`<Sfx>\` (\`<id>/sfx/<name>.wav\`): ${[...BED_NAMES, ...EFFECT_NAMES].join(', ')}. The engine makes them right before the drawing, and \`<id>/sfx/music.wav\` for \`<Music>\` if episode.json names a mood: ${MOOD_NAMES.join(', ')}.`,
        'When the files are ready, call `feed_check_episode` with `{ "id" }`: it puts the episode together and draws three frames. Put right what it says and check again. Done: answer with one line about what you have shot.',
        writingRules(lang),
        recordFormat(),
        `# What will be checked\n\nNo more than ${limits().lines.most} lines and ${limits().chars.episode} characters in all of them, up to 180 seconds. Something moves in the first two seconds. No black frames.`,
        `# The look: ${about.title.en}\n\n${about.about} Camera: ${about.camera}. Avoid: ${about.avoid}.`,
        `# Scenes\n\n${list.map((scene) => `- \`${scene.id}\`${scene.data ? ' (data)' : ''}: ${scene.about || scene.title}`).join('\n')}`,
        `# The library\n\n${read(join(PACKAGE, 'remotion', 'README.md'), 16_000)}`,
        `# An episode by code\n\n${example()}`,
    ].join('\n\n');
}

/** An episode by code from the agent; the answer is what it said and how many steps it took. */
export async function directEpisode({ id, series, n, look, lang = 'ru', pitch, world, known, previous, taste, wish, after, wrong, model, signal }) {
    const marks = series.marks ?? {};
    const task = [
        `Make episode ${id}: series “${series.title}” (id ${series.id}), episode ${n}, look ${look}. The language of everything people hear or read: ${lang} (${LANGUAGE_NAMES[lang] ?? lang}).`,
        n === 1 ? `What it begins with: ${pitch ?? 'choose yourself'}` : `${seasonText(n)}\n\nThe world of the series:\n${world ?? ''}\n\n${known ? `The record of the series, what is true now:\n${known}` : 'The series has no record yet: put into `record` everybody and everything there has been so far.'}\n\nEarlier episodes:\n${previous ?? ''}`,
        marks.genre ? `Genre: ${marks.genre}, tone: ${marks.tone}, who tells: ${marks.reads}.` : '',
        after ? `This episode comes after the fork of episode ${after.n}: ${after.q} Show both ways: the wrong one up to its end, the rewind and the right one.` : '',
        taste?.length ? `What the viewer likes and does not:\n${taste.join('\n')}` : '',
        wish ? `The viewer’s wish: ${wish}` : '',
        wrong ? `Your last try did not come out: ${wrong}. The files are where you left them: put them right.` : '',
    ]
        .filter(Boolean)
        .join('\n\n');
    const answer = await letter('system/brain', 'agent', {
        task,
        system: instructions(lang, look),
        model: model ?? 'smart',
        tools: ['feed_check_episode'],
        maxSteps: STEPS,
        maxMinutes: MINUTES,
    }, signal);
    log('info', `режиссёр: ${answer.steps} шагов — ${String(answer.text ?? '').slice(0, 200)}`);
    return answer;
}

export const DIRECTOR_LIMITS = { steps: STEPS, minutes: MINUTES };
