// Look at the trials without voice and video: a still of every shot of our own scripts, one row a story, and the fork.
//
//   node remotion/dev/storyboard.mjs --out <folder> [--stories a,b | --from 0 --count 4] [--lang ru] [--look ink] [--scale 0.25]
//
// Each still stands at three quarters of its shot: what an event changes has changed by then. Prints what the library
// does not accept and how long each trial is by the length of its text.

import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundle } from '@remotion/bundler';
import * as renderer from '@remotion/renderer';
import { atOwnPort } from '../../engine/port.mjs';
import { pictured, scriptOf, storyIndex } from '../../engine/skill.mjs';

const { openBrowser } = renderer;
const [renderStill, selectComposition] = [renderer.renderStill, renderer.selectComposition].map(atOwnPort);

const REMOTION = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const arg = (name, or) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : or;
};
const out = path.resolve(arg('out', 'storyboard-out'));
const lang = arg('lang', 'ru');
const scale = Number(arg('scale', 0.25));
const all = storyIndex().filter((one) => one.script);
const from = Number(arg('from', 0));
const wanted = arg('stories') ? arg('stories').split(',').map((id) => all.find((one) => one.id === id)) : all.slice(from, from + Number(arg('count', all.length)));

rmSync(out, { recursive: true, force: true });
const episodes = path.join(out, 'episodes');
mkdirSync(episodes, { recursive: true });
const cases = wanted.map((story) => {
  const written = scriptOf(story.id, lang);
  const id = `${story.id}-01`;
  mkdirSync(path.join(episodes, id), { recursive: true });
  writeFileSync(path.join(episodes, id, `voice.${lang}.json`), JSON.stringify({ lang, lines: written.lines }));
  return { story, episode: { id, series: story.id, n: 1, lang, ...pictured(written.data, arg('look', story.looks[0]), story.id) } };
});

const entry = path.join(out, 'entry.tsx');
writeFileSync(entry, `import { registerRoot } from 'remotion';\nimport { makeRoot } from '${path.join(REMOTION, 'root')}';\nregisterRoot(makeRoot([]));\n`);
const { webpackOverride } = await import('../webpack.ts');
const serveUrl = await bundle({ entryPoint: entry, webpackOverride, enableCaching: false, outDir: path.join(out, 'bundle'), publicDir: episodes });
const chromiumOptions = { gl: 'angle' };
const browser = await openBrowser('chrome', { chromiumOptions });
const jobs = [];
for (const [row, { story, episode }] of cases.entries()) {
  try {
    const composition = await selectComposition({ serveUrl, id: 'data', inputProps: { episode }, puppeteerInstance: browser, chromiumOptions });
    const { shotTimes, choiceAt } = composition.props;
    console.log(`${story.id} (${episode.look}): ${(composition.durationInFrames / 30).toFixed(1)} s, ${shotTimes.length} shots, the fork at ${choiceAt.toFixed(1)}`);
    const moments = shotTimes.map(([a, b]) => a + (Math.min(b, choiceAt) - a) * 0.75);
    [...moments, composition.durationInFrames / 30 - 0.8].forEach((t, i) => jobs.push({ composition, episode, frame: Math.round(t * 30), file: path.join(out, `${String(row).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}.png`) }));
  } catch (error) {
    console.log(`${story.id}: ${String(error.message).slice(0, 600)}`);
  }
}
await Promise.all(Array.from({ length: 5 }, async () => {
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    await renderStill({ serveUrl, composition: job.composition, inputProps: { episode: job.episode }, frame: job.frame, output: job.file, scale, puppeteerInstance: browser, chromiumOptions, onBrowserLog: (l) => { if (l.type === 'error') console.log(l.text.slice(0, 300)); } });
  }
}));
await browser.close({ silent: true });
