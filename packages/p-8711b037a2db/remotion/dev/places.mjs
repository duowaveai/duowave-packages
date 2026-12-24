// Look at the places with depth while building them: stills or a short film.
//
//   node remotion/dev/places.mjs --place house/stairs [--spots all,door | --spots every] [--look night] [--state '{"ajar":1}'] [--k 1] [--at 1.2] [--n 16] [--scale 0.5] [--lang ru] --out <folder>
//   node remotion/dev/places.mjs --place house/stairs --film 3 --then '{"ajar":1}' --out <folder>
//   --list <file>: [[place, spot, state, look, at], …], when every still is its own case. A spot's second eye is written "all:1".
//   --sheet <file.jpg>: all stills side by side (needs ImageMagick).
//   FEED_SKILL=<folder>: the texts of the package beside, while they are being written, and not the app's own copy.

import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundle } from '@remotion/bundler';
import * as renderer from '@remotion/renderer';
import { openFast } from '../../engine/fast.mjs';
import { atOwnPort } from '../../engine/port.mjs';

const { openBrowser } = renderer;
const [renderMedia, renderStill, selectComposition] = [renderer.renderMedia, renderer.renderStill, renderer.selectComposition].map(atOwnPort);

const REMOTION = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const arg = (name, or) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : or;
};
const SKILL = process.env.FEED_SKILL ? path.resolve(process.env.FEED_SKILL) : path.join(REMOTION, '..', 'skill');
const read = (folder, key) => Object.fromEntries(readdirSync(path.join(SKILL, folder)).filter((f) => f.endsWith('.json')).flatMap((f) => JSON.parse(readFileSync(path.join(SKILL, folder, f), 'utf8'))[key].map((one) => [one.id, one])));
const [places, scenes] = [read('places', 'places'), read('scenes', 'scenes')];
const out = path.resolve(arg('out', 'places-out'));
mkdirSync(out, { recursive: true });
const entry = path.join(out, 'entry.tsx');
writeFileSync(entry, `import { registerRoot } from 'remotion';\nimport { makeRoot } from '${path.join(REMOTION, 'root')}';\nregisterRoot(makeRoot([]));\n`);
const { webpackOverride } = await import('../webpack.ts');
const serveUrl = await bundle({ entryPoint: entry, webpackOverride, enableCaching: false, outDir: path.join(out, 'bundle') });
const chromiumOptions = { gl: 'angle' };
const browser = await openFast(() => openBrowser('chrome', { chromiumOptions }));
const id = arg('place', Object.keys(places)[0]);
const spots = arg('spots', '');
const list = arg('list') ? JSON.parse(readFileSync(path.resolve(arg('list')), 'utf8')) : (spots === 'every' ? Object.keys(places[id].eyes) : spots ? spots.split(',') : [Object.keys(places[id].eyes)[0]]).map((spot) => [id, spot]);
const common = { serveUrl, puppeteerInstance: browser, chromiumOptions, onBrowserLog: (l) => { if (l.type === 'error' || arg('loud')) console.log(l.text.slice(0, 1200)); } };
// --patch 'lamps.0.bounce=false;air.k=0': another number for this once, to find out what does what.
const patched = (place) => {
  if (!arg('patch')) return place;
  const copy = structuredClone(place);
  for (const one of arg('patch').split(';')) {
    const [way, value] = one.split('=');
    const steps = way.split('.');
    const last = steps.pop();
    steps.reduce((at, key) => at[key], copy)[last] = JSON.parse(value);
  }
  return copy;
};
const number = (name, or) => Number(arg(name, or));
const names = [];
for (const [i, [which, seen, own = {}, look = arg('look', 'night'), moment = number('at', 1.2)]] of list.entries()) {
  const [spot, turn = 0] = seen.split(':');
  const state = { ...Object.fromEntries(Object.entries(scenes[which]?.states ?? {}).map(([k, v]) => [k, v.default])), ...JSON.parse(arg('state', '{}')), ...own };
  const inputProps = { quick: true, place: patched(places[which]), look, spot, turn: Number(turn), state, then: JSON.parse(arg('then', '{}')), k: arg('k', '1').split(',').map(Number).concat(arg('k', '1').split(',').map(Number)).slice(0, 2), at: moment, n: number('n', 16), seconds: number('film', 1), say: { lang: arg('lang', 'ru'), texts: JSON.parse(arg('texts', 'null')) ?? undefined, own: scenes[which]?.texts } };
  const composition = await selectComposition({ ...common, id: 'place', inputProps, timeoutInMilliseconds: 90000 });
  const name = path.join(out, arg('list') ? String(i).padStart(2, '0') : `${which.replace('/', '-')}.${seen.replace(':', '-')}.${look}`);
  names.push(`${name}.png`);
  const started = Date.now();
  if (arg('film')) {
    // The speed once the place stands: the first frame builds it.
    const at = [];
    await renderMedia({ ...common, composition, inputProps, codec: 'h264', crf: 20, concurrency: 1, outputLocation: `${name}.mp4`, imageFormat: 'jpeg', jpegQuality: 92, muted: true, timeoutInMilliseconds: 90000, scale: number('scale', 1), onProgress: ({ renderedFrames: n }) => { at[n] ??= Date.now(); } });
    const from = Math.max(1, Math.floor(at.length * 0.3));
    const first = at.findIndex((ms, i) => ms && i >= from);
    console.log(`warm ${(((at.length - 1 - first) * 1000) / (at.at(-1) - at[first])).toFixed(1)} frames a second, the first after ${((at.find(Boolean) - started) / 1000).toFixed(1)} s`);
  } else await renderStill({ ...common, composition, inputProps, output: `${name}.png`, scale: number('scale', 1), timeoutInMilliseconds: 90000 });
  console.log(`${name} ${((Date.now() - started) / 1000).toFixed(1)} s`);
}
await browser.close({ silent: true });
if (arg('sheet')) execFileSync('magick', [...names, '-resize', `${arg('wide', '430')}x`, '+append', '-quality', '90', path.resolve(arg('sheet'))]);
rmSync(path.join(out, 'bundle'), { recursive: true, force: true });
