// Packs people and their movements for the looks with depth out of the FBX files of Microsoft Rocketbox (MIT). See assets/people/README.md.
//
//   node remotion/dev/people.mjs --from <folder> --figure Male_Adult_03_facial.fbx --to assets/people/man.figure
//   node remotion/dev/people.mjs --from <folder> --moves walk=m_walk_slow_01.fbx,stand=m_idle_breathe_01.fbx --to assets/people/men.moves

import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundle } from '@remotion/bundler';
import * as renderer from '@remotion/renderer';
import { atOwnPort } from '../../engine/port.mjs';

const { openBrowser } = renderer;
const [renderStill, selectComposition] = [renderer.renderStill, renderer.selectComposition].map(atOwnPort);

const arg = (name) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const [from, figure, moves, to] = ['from', 'figure', 'moves', 'to'].map(arg);
if (!from || !to || !(figure || moves)) throw new Error('--from <folder with the FBX files> (--figure <file> | --moves name=file,…) --to <file>');

const work = mkdtempSync(path.join(tmpdir(), 'feed-people-'));
const { webpackOverride } = await import('../webpack.ts');
const serveUrl = await bundle({ entryPoint: path.join(path.dirname(fileURLToPath(import.meta.url)), 'person.tsx'), publicDir: path.resolve(from), webpackOverride, enableCaching: false, outDir: path.join(work, 'bundle') });
const pieces = [];
const common = {
  serveUrl, chromiumOptions: { gl: 'angle' }, puppeteerInstance: await openBrowser('chrome', { chromiumOptions: { gl: 'angle' } }), timeoutInMilliseconds: 90000,
  inputProps: figure ? { figure } : { moves: Object.fromEntries(moves.split(',').map((one) => one.split('='))) },
  onBrowserLog: ({ text }) => {
    const piece = text.match(/^FILE (\d+) (\S+)$/);
    if (piece) pieces[Number(piece[1])] = piece[2];
  },
};
const composition = await selectComposition({ ...common, id: 'person' });
await renderStill({ ...common, composition, output: path.join(work, 'nothing.png') });
await common.puppeteerInstance.close({ silent: true });
rmSync(work, { recursive: true, force: true });
if (!pieces.length) throw new Error('the page packed nothing');
const file = Buffer.from(pieces.join(''), 'base64');
writeFileSync(path.resolve(to), file);
console.log(`${to}: ${file.length} bytes`);
