// Look at the scenes while drawing them: a still of every wanted scene, spot, state and look.
//
//   node remotion/dev/scenes.mjs --scenes home/kitchen,house/stairs --looks ink,riso --spots all --out <folder> [--state '{"open":1}'] [--t 1.2] [--lang de] [--scale 0.3] [--more <file>]
//   node remotion/dev/scenes.mjs --samples
//
// Without --looks: all seven. --spots all: every spot of the scene, otherwise the first or the named one. A scene made of
// code (remotion/sets/catalog.json) has a look of its own. --samples draws the samples of the looks for the window,
// assets/looks/<look>.jpg: each look in another scene, without a single word, they are shown in fourteen languages.

import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundle } from '@remotion/bundler';
import * as renderer from '@remotion/renderer';
import { problemsOf } from '../scenes/geometry.mjs';
import { atOwnPort } from '../../engine/port.mjs';

const { openBrowser } = renderer;
const [renderStill, selectComposition] = [renderer.renderStill, renderer.selectComposition].map(atOwnPort);

const REMOTION = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const arg = (name, or) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : or;
};
const FOLDER = path.join(REMOTION, '..', 'skill', 'scenes');
const all = Object.fromEntries(readdirSync(FOLDER).filter((f) => f.endsWith('.json')).flatMap((f) => {
  const one = JSON.parse(readFileSync(path.join(FOLDER, f), 'utf8'));
  return (Array.isArray(one.scenes) ? one.scenes : [one]).map((scene) => [scene.id, scene]);
}));
// --more <file>: scenes from a file outside the skill, to try something that will not stay.
if (arg('more')) for (const scene of JSON.parse(readFileSync(path.resolve(arg('more')), 'utf8')).scenes) all[scene.id] = scene;
const sets = JSON.parse(readFileSync(path.join(REMOTION, 'sets', 'catalog.json'), 'utf8'));
const samples = process.argv.includes('--samples');
const SAMPLES = {
  papercut: ['town/bakery', { fire: 1 }], riso: ['field/balloon', { up: 0.6 }], ink: ['city/windows', {}],
  glass: ['tale/forest', { girl: 1 }], pixel: ['home/kitchen', { open: 1, cat: 1 }], ascii: ['mars/porch', {}],
  toon: ['field/farm', {}],
};
const wanted = samples ? [] : (arg('scenes') ?? Object.keys(all).join(',')).split(',');
const looks = (arg('looks') ?? 'papercut,riso,ink,glass,pixel,ascii,toon').split(',');
const spots = arg('spots', '');
const state = JSON.parse(arg('state', '{}'));
const texts = JSON.parse(arg('texts', '{}'));
const t = Number(arg('t', 1.2));
const lang = arg('lang', 'ru');
const scale = Number(arg('scale', 0.34));
const out = path.resolve(arg('out', 'scenes-out'));
mkdirSync(out, { recursive: true });

for (const id of wanted) {
  if (!all[id] && !sets[id]) throw new Error(`no scene ${id}`);
  const problems = all[id] ? problemsOf(all[id]) : [];
  if (problems.length) console.log(problems.join('\n'));
}

const entry = path.join(out, 'entry.tsx');
writeFileSync(entry, `import { registerRoot } from 'remotion';\nimport { makeRoot } from '${path.join(REMOTION, 'root')}';\nregisterRoot(makeRoot([]));\n`);
const { webpackOverride } = await import('../webpack.ts');
const serveUrl = await bundle({ entryPoint: entry, webpackOverride, enableCaching: false, outDir: path.join(out, 'bundle') });
const browser = await openBrowser('chrome');
// --list <file>: [[scene, spot, look, state, language], …], when every still is its own case.
const jobs = arg('list') ? JSON.parse(readFileSync(path.resolve(arg('list')), 'utf8')).map(([id, spot, look, own, lang]) => ({ id, spot, look, own, lang })) : wanted.flatMap((id) => {
  const has = Object.keys((all[id] ?? sets[id]).spots);
  return (all[id] ? looks : [sets[id].look]).flatMap((look) => (spots === 'all' ? has : spots ? spots.split(',') : [has[0]]).map((spot) => ({ id, look, spot })));
});
if (samples) jobs.push(...looks.map((look) => ({ sample: true, look, id: SAMPLES[look][0], spot: 'all', own: SAMPLES[look][1] })));
const started = Date.now();
const files = [];
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    const inputProps = { id: job.id, scene: all[job.id], look: job.look, spot: job.spot, state: { ...state, ...job.own }, texts, t, lang: job.lang ?? lang };
    const file = job.sample ? path.join(REMOTION, '..', 'assets', 'looks', `${job.look}.jpg`) : path.join(out, `${job.id.replace('/', '-')}.${job.spot}.${job.look}${(job.lang ?? lang) === 'ru' ? '' : `.${job.lang ?? lang}`}.png`);
    const as = job.sample ? { scale: 0.5, imageFormat: 'jpeg', jpegQuality: 86 } : { scale };
    const composition = await selectComposition({ serveUrl, id: 'set', inputProps, puppeteerInstance: browser });
    await renderStill({ serveUrl, composition, output: file, inputProps, ...as, puppeteerInstance: browser, onBrowserLog: (l) => { if (l.type === 'error') console.log(l.text.slice(0, 400)); } });
    files.push(file);
  }
}));
await browser.close({ silent: true });
rmSync(path.join(out, 'bundle'), { recursive: true, force: true });
console.log(`${files.length} stills in ${((Date.now() - started) / 1000).toFixed(1)} s`);
