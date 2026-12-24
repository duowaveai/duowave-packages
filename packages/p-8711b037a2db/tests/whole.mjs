// Whole ways through the app with a pretend model, drawing included: what tests/*.test.mjs cannot see without Remotion.
// Each way takes a minute or less; they can go side by side.
//
//   node tests/whole.mjs --app <the app with node_modules> --out <folder> --way own | later | code | broken | voice | tongues | helper | helper-code
//
// own     a person's own story, begun by words, written by the model, then a copy to send and a card
// later   the second episode: both ways after a fork, THE END, the rewind, a wish, the taste
// code    an episode by code, with a scene, music and sounds of the skill
// broken  a director who cannot do it: the episode is shot the usual way, and the next one is not in danger
// voice   a silent draft of a home without voices, then a voice comes and the episode is voiced
// tongues only a voice of another language: subtitles; then one of the story's language comes and reads by itself
// helper  the picture is drawn by another computer (engine/render-server.mjs); helper-code: an episode by code
//
// With --bare the computer has no ffmpeg of its own, as most people's: only the one that comes with Remotion.

import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import http from 'node:http';
import { join, resolve } from 'node:path';

import { parts, pretendHome } from './home.mjs';

const arg = (name, or) => (process.argv.includes(`--${name}`) ? process.argv[process.argv.indexOf(`--${name}`) + 1] : or);
const [app, out, way] = [resolve(arg('app', '.')), resolve(arg('out', 'whole-out')), arg('way', 'own')];
const files = join(out, process.argv.includes('--bare') ? `${way}-bare` : way);
rmSync(files, { recursive: true, force: true });
mkdirSync(files, { recursive: true });

/** What a model answers with, in the form of skill/writing/format.md; short, so it is drawn soon. */
const first = {
    title: 'Hotel Umbrella', logline: 'A cat takes in lost umbrellas.', genre: 'fairy tale', tone: 'tender',
    series: { title: 'Hotel Umbrella', world: ['Law: an umbrella stays one night.', 'Runs out: free hooks.', 'The main thing: a guest book.', 'The second voice: the rain.', '- The secret: the cat was lost too.'] },
    lines: [
        { id: '01', text: 'My cat runs a hotel for lost umbrellas.' },
        { id: '02', text: 'Tonight a red one knocked, all wet.' },
        { id: '03', text: 'It has a name inside. Mine.' },
        { id: '04', text: 'Keep it or give it back?' },
    ],
    shots: [
        { at: '01', set: 'home/corridor', spot: 'all' },
        { at: '02', word: 'red', set: 'house/stairs', spot: 'door', state: { ajar: 1 } },
        { at: '03', set: 'house/stairs', spot: 'bulb', s: [1.6, 2] },
    ],
    events: [{ at: '02', word: 'knocked', sfx: 'knock' }, { at: '03', word: 'Mine', sfx: 'spark', change: { blink: 1 } }],
    hud: ['NIGHT 1', 'HOOKS 3'], music: 'gentle', bed: ['room'], fork: 'light', large: [{ id: '03', words: ['Mine'] }],
    choice: { q: 'WHAT NOW?', a: { title: 'KEEP IT', price: 'Somebody is out in the rain.', spot: 'door' }, b: { title: 'GIVE IT BACK', price: 'It may never return.', spot: 'steps' } },
};
const second = {
    title: 'Hotel Umbrella', logline: 'The red umbrella opens by itself.',
    lines: [
        { id: '01', text: 'You kept it.' },
        { id: '02', text: 'By morning it rained in the hall.' },
        { id: '03', text: 'Back to the door.' },
        { id: '04', text: 'You gave it back, and the rain stopped.' },
        { id: '05', text: 'Follow it or go to sleep?' },
    ],
    shots: [{ at: '01', set: 'house/stairs', spot: 'door' }, { at: '02', set: 'home/corridor', spot: 'all' }, { at: '03', set: 'house/stairs', spot: 'steps' }, { at: '04', word: 'rain', set: 'city/windows', spot: 'all' }],
    events: [{ at: '02', word: 'rained', sfx: 'drop' }, { at: '02', fx: 'end' }, { at: '03', fx: 'rewind' }, { at: '04', sfx: 'creak', hud: ['NIGHT 2', 'HOOKS 4'] }],
    hud: ['NIGHT 2', 'HOOKS 3'], music: 'gentle', bed: ['room'], fork: 'light',
    choice: { q: 'FOLLOW IT?', a: { title: 'FOLLOW', price: 'It is dark.' }, b: { title: 'SLEEP', price: 'You will never know.' } },
    branches: { wrong: 'a', wrongLines: ['01', '02'], rightLines: ['04', '04'] },
    worldAdd: ['The umbrella brings rain where it is not wanted.'],
};
const lines = [{ id: '01', text: 'The lamp blinks twice.' }, { id: '02', text: 'Somebody answers from the stairs.' }, { id: '03', text: 'Answer back?' }];
const codeOf = (id, name = 'creak') => `
import React from 'react';
import { AbsoluteFill, interpolate } from 'remotion';
import { Film, Music, Sfx, Subtitles, Voice, ramp, useTime } from '@feed/lib/kit';
import type { EpisodeMeta, EpisodeProps } from '@feed/lib/episode';
import { cues } from '@feed/lib/timeline';
import { Card } from '@feed/lib/stage';
import { LOOKS } from '@feed/looks';
import { Scene } from '@feed/scenes';

export const meta: EpisodeMeta = { id: '${id}', lang: 'en', pacing: { defaultPre: 0.3, pre: {}, endHold: 2 }, choiceLine: '03' };
export const Episode: React.FC<EpisodeProps> = ({ tl }) => {
  const t = useTime();
  if (!tl) return <AbsoluteFill style={{ background: '#000' }} />;
  const c = cues(tl);
  const [door, cards] = [c.s('02') - 0.15, c.s('03') - 0.1];
  const speech = tl.lines.map((l) => [l.start, l.end] as [number, number]);
  const show = ramp(t, cards, cards + 0.3);
  return (
    <AbsoluteFill>
      {t < door
        ? <Scene id="house/stairs" look="pixel" t={t} spot="bulb" s={interpolate(t, [0, door], [1.4, 2])} state={{ blink: 1 }} lang="en" />
        : <Scene id="house/stairs" look="pixel" t={t} spot="door" s={1.5} state={{ ajar: ramp(t, door, door + 1) }} lang="en" />}
      <Film grain={0.02} />
      {t >= cards && ['OPEN', 'WAIT'].map((title, i) => (
        <Card key={title} top={i ? 880 : 250} color={i ? LOOKS.pixel.ui.b : LOOKS.pixel.ui.a} bg="#000" ink="#fff" show={show} item={{ n: String(i + 1), title, price: 'It costs something.' }}>{null}</Card>
      ))}
      <Subtitles tl={tl} hideFrom={cards} look={LOOKS.pixel.sub} />
      <Voice tl={tl} />
      <Sfx at={door + 0.2} src={\`\${meta.id}/sfx/${name}.wav\`} volume={0.6} />
      <Music src={\`\${meta.id}/sfx/music.wav\`} speech={speech} lift={cards} />
    </AbsoluteFill>
  );
};
`;

const asked = [];
const think = (input) => {
    asked.push(input);
    return { json: /episode 2\./.test(input.prompt) || /, episode \d+\./.test(input.prompt) ? second : first, model: 'pretend/one', tokens: { input: 1000, output: 500 } };
};
const tried = [];
/** An agent who writes the files of an episode and asks the tool, as «Режиссёр» does; `broken`: his code never works. */
const act = async ({ task }, home) => {
    const id = /Make episode (\S+):/.exec(task)[1];
    const dir = join(files, 'episodes', id);
    const write = (name, text) => (mkdirSync(join(dir, name, '..'), { recursive: true }), writeFileSync(join(dir, name), text));
    write('voice.en.json', JSON.stringify({ lang: 'en', lines }));
    write('episode.json', JSON.stringify({ id, title: 'The lamp', logline: 'A lamp talks.', direction: 'mystery', music: 'strange', fork: 'light', choice: { q: 'ANSWER?', a: { title: 'OPEN', price: 'x' }, b: { title: 'WAIT', price: 'y' } } }));
    write('code/Episode.tsx', codeOf(id, 'trombone'));
    tried.push(await home.call('checkEpisode', { id }));
    write('code/Episode.tsx', way === 'broken' ? codeOf(id).replace('export const Episode', 'export const Nothing') : codeOf(id));
    tried.push(await home.call('checkEpisode', { id }), task);
    return { text: 'done', steps: 5 };
};

/** A voice that hums: a syllable for every three letters. */
const spoken = [];
const speak = async ({ text, voice, file }) => {
    spoken.push({ text, voice });
    const [rate, seconds] = [22050, 0.2 + text.length * 0.06];
    const wav = Buffer.alloc(44 + Math.round(rate * seconds) * 2);
    wav.write('RIFF', 0), wav.writeUInt32LE(wav.length - 8, 4), wav.write('WAVEfmt ', 8), wav.writeUInt32LE(16, 16), wav.writeUInt16LE(1, 20), wav.writeUInt16LE(1, 22);
    wav.writeUInt32LE(rate, 24), wav.writeUInt32LE(rate * 2, 28), wav.writeUInt16LE(2, 32), wav.writeUInt16LE(16, 34), wav.write('data', 36), wav.writeUInt32LE(wav.length - 44, 40);
    for (let i = 0; 44 + i * 2 < wav.length; i++) wav.writeInt16LE(Math.round(9000 * Math.abs(Math.sin((Math.PI * i) / rate / 0.18)) * Math.sin((2 * Math.PI * 180 * i) / rate)), 44 + i * 2);
    writeFileSync(file, wav);
};

/** Another computer that draws, with its own folder. */
async function helper() {
    const port = await new Promise((done) => {
        const probe = http.createServer().listen(0, '127.0.0.1', () => {
            const free = probe.address().port;
            probe.close(() => done(free));
        });
    });
    const [key, dir] = [randomBytes(16).toString('hex'), join(out, `${way}-computer`)];
    rmSync(dir, { recursive: true, force: true });
    const program = spawn(process.execPath, [join(app, 'engine', 'render-server.mjs')], { env: { ...process.env, FEED_RENDER_KEY: key, FEED_RENDER_DIR: dir, PORT: String(port) }, stdio: 'ignore' });
    const url = `http://127.0.0.1:${port}`;
    for (let i = 0; !(await fetch(`${url}/health`).then((answer) => answer.ok, () => false)); i++) {
        if (i > 200) throw new Error('the helper does not answer');
        await new Promise((done) => setTimeout(done, 50));
    }
    return { program, dir, settings: { renderServer: url, renderKey: key } };
}

const computer = way.startsWith('helper') ? await helper() : null;
const hum = (id, title) => ({ id, voice: id.split('/')[1], title, provider: 'computer', license: 'CC0', publish: true });
const voices = [];
const env = process.argv.includes('--bare') ? { PATH: '/usr/bin:/bin' } : {};
const home = await pretendHome({ app, files, lang: 'en', think, act, voices, speak: ['voice', 'tongues'].includes(way) ? speak : null, settings: computer?.settings ?? {}, env, quiet: !process.stderr.isTTY });
const started = Date.now();
const last = async () => (await home.call('status')).episodes.at(-1);
const shot = async (answer) => {
    assert.ok(answer.task, `no task: ${JSON.stringify(answer)}`);
    const task = await home.wait(answer.task);
    console.log(`  ${((task.endedAt - task.startedAt) / 1000).toFixed(1)} s: ${parts(task).filter((one) => one.seconds > 0.5).map((one) => `${one.name} ${one.seconds.toFixed(1)}`).join(', ')}`);
    return task;
};
/** What is wrong with a film of a home without a voice: its music is there, so only the speech is not checked. */
const good = (episode) => {
    assert.ok(statSync(join(files, episode.file)).size > 100_000);
    assert.deepEqual(episode.checks.filter((one) => one.ok === false), []);
    const dir = join(files, 'episodes', episode.id);
    assert.ok(!existsSync(join(dir, 'sfx')) && !existsSync(join(dir, 'raw.mp4')), readdirSync(dir).join());
    // Two pictures: the last one of the film with its fork, and one out of the story for the lists.
    const [last, story] = [episode.poster, episode.still].map((file) => readFileSync(join(files, file)));
    assert.ok(episode.still !== episode.poster && last.length > 5000 && story.length > 5000 && !last.equals(story), `${last.length} ${story.length}`);
};
/** A home that has seen the first episode already: made of files, so the way does not draw it again. */
const seen = () => {
    const dir = join(files, 'episodes', 'hotel-01');
    mkdirSync(dir, { recursive: true });
    mkdirSync(join(files, 'series', 'hotel'), { recursive: true });
    writeFileSync(join(files, 'series', 'hotel', 'world.md'), first.series.world.join('\n'));
    const { title, logline, choice } = first;
    const marks = { genre: 'fairy tale', tone: 'tender', reads: 'I', tempo: 'calm' };
    writeFileSync(join(files, 'feed.json'), JSON.stringify({
        // The next episode is shot when it is asked for, not right after the choice: each way asks in its own words.
        seed: 'x', introduced: true, ahead: false, lang: 'en', series: [{ id: 'hotel', title, story: null, pitch: 'x', look: 'papercut', direction: 'fairy tale', marks }], current: 'hotel', events: [],
        episodes: [{ id: 'hotel-01', series: 'hotel', n: 1, lang: 'en', title, logline, look: 'papercut', direction: 'fairy tale', mode: 'data', choice: { q: choice.q, a: choice.a, b: choice.b }, linesText: first.lines.map((line) => line.text).join(' '), builtAt: '2026-12-01T00:00:00Z' }],
    }));
};

const ways = {
    async own() {
        await shot(await home.call('intro', { own: 'My cat runs a hotel for lost umbrellas', lang: 'en' }));
        const episode = await last();
        good(episode);
        const { series } = JSON.parse(readFileSync(join(files, 'feed.json'), 'utf8'));
        assert.deepEqual([series[0].title, series[0].marks.genre, series[0].marks.tone], ['Hotel Umbrella', 'fairy tale', 'tender']);
        assert.ok(episode.silent && episode.note && episode.choiceAt > 3, JSON.stringify(episode));
        assert.match(asked[0].prompt, /the person's own idea/);
        const [copy, card] = [await shot(await home.call('prepareShare', { id: episode.id })), await shot(await home.call('prepareShare', { id: episode.id, kind: 'card' }))];
        for (const file of [copy.result.file, card.result.file]) assert.ok(statSync(join(files, file)).size > 50_000, file);
    },
    async later() {
        seen();
        await home.call('rate', { id: 'hotel-01', value: 'like' });
        await home.call('choose', { id: 'hotel-01', value: 'b' });
        await shot(await home.call('next', { wish: 'more rain' }));
        const episode = await last();
        good(episode);
        assert.equal(episode.n, 2);
        assert.equal(episode.wrong, 'a');
        const { wrong, right } = episode.branchTimes;
        assert.ok(wrong[1] < right[0] && right[1] < episode.choiceAt, JSON.stringify(episode.branchTimes));
        for (const part of [/The viewer chose b/, /wish for this episode: more rain/, /likes and does not/, /one night/]) assert.match(asked[0].prompt, part);
        assert.match(readFileSync(join(files, 'series', 'hotel', 'world.md'), 'utf8'), /- 2: The umbrella brings rain/);
    },
    async code() {
        seen();
        await home.call('configure', { mode: 'director' });
        await home.call('choose', { id: 'hotel-01', value: 'a' });
        await shot(await home.call('next', {}));
        const episode = await last();
        good(episode);
        assert.equal(episode.mode, 'director');
        assert.equal(asked.length, 0, 'the model of the usual way is not asked');
        assert.match(tried[0], /no sounds trombone/);
        assert.match(tried[1], /put together: .* the cards of the fork from/);
        assert.match(tried[2], /Show both ways/);
    },
    async broken() {
        seen();
        await home.call('configure', { mode: 'director' });
        await home.call('choose', { id: 'hotel-01', value: 'a' });
        await shot(await home.call('next', {}));
        const episode = await last();
        good(episode);
        assert.equal(episode.mode, 'data');
        assert.match(episode.note, /normal mode/);
        assert.equal(tried.length, 6, 'the agent had two tries');
        assert.match(tried[5], /Your last try did not come out/);
        assert.ok(!existsSync(join(files, 'episodes', episode.id, 'code')), 'the broken code is gone');
    },
    async voice() {
        await shot(await home.call('intro', { own: 'My cat runs a hotel for lost umbrellas', lang: 'en' }));
        const draft = await last();
        good(draft);
        assert.ok(draft.silent && draft.note, JSON.stringify(draft));
        // A voice of another language is refused, one of the episode's own reads it.
        voices.push(hum('piper/gul', 'Gul'), hum('piper/en_GB-hum-low', 'Hum'));
        await assert.rejects(home.wait((await home.call('revoice', { id: draft.id, voice: voices[0] })).task), /does not speak English/);
        await shot(await home.call('revoice', { id: draft.id, voice: voices[1] }));
        const episode = await last();
        good(episode);
        assert.ok(!episode.silent && !episode.note, JSON.stringify(episode));
        assert.deepEqual(spoken.map((one) => one.text), first.lines.map((line) => line.text));
        assert.match((await home.call('shareText', { id: episode.id })).text, /Voice: Hum, CC0/);
    },
    async tongues() {
        // Only a voice of another language: the episode plays with subtitles, and nobody was asked to read.
        voices.push(hum('piper/gul', 'Gul'));
        await shot(await home.call('intro', { story: 'night-hunter', lang: 'en' }));
        const quiet = await last();
        good(quiet);
        assert.ok(quiet.silent, 'nobody speaks English here');
        assert.match(quiet.note, /no voice for this language yet \(English\)/);
        assert.equal(spoken.length, 0);
        // A voice of the language comes: the next series is read by it, though nobody has chosen it.
        voices.push(hum('piper/en_GB-hum-low', 'Hum'));
        await shot(await home.call('intro', { story: 'window-opposite', lang: 'en' }));
        const episode = await last();
        good(episode);
        assert.ok(!episode.silent && !episode.note, JSON.stringify(episode));
        assert.equal(episode.voice.id, 'piper/en_GB-hum-low');
        assert.equal((await home.call('status')).voice.id, 'piper/en_GB-hum-low', 'the settings show who reads');
    },
    async helper() {
        await ways.later();
        assert.ok(readdirSync(join(computer.dir, 'work')).some((name) => name.startsWith('bundle-')), 'it was drawn there');
        assert.deepEqual(readdirSync(join(computer.dir, 'episodes')), [], 'nothing of the episode stays there');
    },
    async 'helper-code'() {
        await ways.code();
        assert.ok(readdirSync(join(computer.dir, 'work')).some((name) => name.startsWith('bundle-code-')));
        assert.deepEqual(readdirSync(join(computer.dir, 'episodes')), []);
    },
};
try {
    console.log(`${way}:`);
    await ways[way]();
    if (arg('keep')) cpSync(join(files, (await last()).file), resolve(arg('keep')));
    console.log(`${way} is fine, ${((Date.now() - started) / 1000).toFixed(0)} s`);
} catch (error) {
    console.log(`${way} FAILED: ${error.stack}\n${home.log.slice(-15).join('\n')}`);
    process.exitCode = 1;
} finally {
    await home.stop();
    computer?.program.kill();
}
