// Shoots trials as a person gets them, by the whole path of the app but in a pretend home (home.mjs): the choice, our
// text, a voice of this computer, sounds, music, the picture, the loudness, the checks. Prints where the time went.
// Without --stories the page is opened and the camera goes on by itself: every film is watched, so the next one is shot.
//
//   node tests/shoot.mjs --app <the package with its node_modules> --out <folder> --lang ru \
//     --piper <the program piper> --voices <folder with <name>/*.onnx> --voice piper-irina [--stories a,b [--look night] | --count 5 [--seed x]]
//
// Without --piper the episodes are silent drafts: with subtitles and no sound.
// With --zero the way begins with nothing, as after the installation: a bare copy of --app in <out>/app downloads its
// parts and the browser anew (about 200 MB, 650 MB on the disk).

import { execFileSync, spawn } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { parts, pretendHome } from './home.mjs';

const arg = (name, otherwise) => {
    const at = process.argv.indexOf(`--${name}`);
    return at > 0 ? process.argv[at + 1] : otherwise;
};
let app = resolve(arg('app', '.'));
const out = resolve(arg('out', 'trials'));
const lang = arg('lang', 'ru');
const piper = arg('piper');
const names = arg('stories')?.split(',') ?? null;
const count = Number(arg('count', names?.length ?? 5));

const speaker = piper
    ? ({ text, file }) => {
          mkdirSync(join(file, '..'), { recursive: true });
          const folder = join(arg('voices'), arg('voice'));
          const model = join(folder, readdirSync(folder).find((name) => name.endsWith('.onnx')));
          return new Promise((done, fail) => {
              const program = spawn(piper, ['-m', model, '-f', file], { stdio: ['pipe', 'ignore', 'pipe'] });
              let said = '';
              program.stderr.on('data', (chunk) => (said += chunk));
              program.on('exit', (code) => (code ? fail(new Error(said.slice(-400))) : done(null)));
              program.stdin.end(text);
          });
      }
    : null;
const id = `piper/${String(arg('voice', 'none')).replace(/^piper-/, '')}`;
const voices = piper ? [{ id, voice: arg('title', arg('voice')), title: arg('voice'), provider: 'computer', license: 'CC0', publish: true }] : [];

if (process.argv.includes('--zero')) {
    const [bare, started] = [join(out, 'app'), Date.now()];
    cpSync(app, bare, { recursive: true, filter: (path) => !/[\\/]node_modules$/.test(path) });
    execFileSync('npm', ['ci', '--ignore-scripts', '--omit=dev', '--no-audit', '--no-fund', '--cache', join(out, 'npm')], { cwd: bare, stdio: 'ignore', shell: process.platform === 'win32' });
    app = bare;
    console.log(`the parts of the app are here: ${((Date.now() - started) / 1000).toFixed(1)} s`);
}

// The home's own number for the choice: the same one gives the same five.
if (arg('seed') && !existsSync(join(out, 'home', 'feed.json'))) {
    mkdirSync(join(out, 'home'), { recursive: true });
    writeFileSync(join(out, 'home', 'feed.json'), JSON.stringify({ seed: arg('seed') }));
}
const home = await pretendHome({ app, files: join(out, 'home'), lang, voices, speak: speaker, quiet: !process.stderr.isTTY });
const report = [];
/** The task of the n-th film: one of the named stories, or what the camera takes by itself. */
const shooting = async (n) => {
    if (names) return (await home.call('intro', { story: names[n], lang, look: arg('look'), ...(piper ? { voice: { id, kind: 'computer', title: arg('voice'), publish: true } } : {}) })).task;
    if (!n) await home.call('open');
    for (let i = 0; home.tasks.size <= n; i++) {
        const { trials, halted } = await home.call('status');
        if (halted || trials.over || i > 600) throw new Error(`the camera stands: ${JSON.stringify({ halted, over: trials.over })}`);
        await new Promise((done) => setTimeout(done, 100));
    }
    return [...home.tasks.keys()][n];
};
try {
    for (let n = 0; n < count; n++) {
        const done = await home.wait(await shooting(n));
        const status = await home.call('status');
        const episode = status.episodes.find((one) => one.id === done.result.id);
        const seconds = (done.endedAt - done.startedAt) / 1000;
        const { story } = status.series.find((one) => one.id === episode.series);
        const film = join(out, `${String(n + 1).padStart(2, '0')}-${story}.mp4`);
        cpSync(join(home.files, episode.file), film);
        report.push({ story, look: episode.look, film, seconds, length: episode.durationSec, fork: episode.choiceAt, checks: episode.checks, parts: parts(done) });
        console.log(`${story} (${episode.look}): ${seconds.toFixed(1)} s to shoot ${episode.durationSec.toFixed(1)} s, the fork at ${episode.choiceAt?.toFixed(1)}`);
        for (const part of parts(done)) if (part.seconds >= 0.3) console.log(`    ${part.seconds.toFixed(1).padStart(5)} s  ${part.name}`);
        for (const check of episode.checks) if (check.ok === false) console.log(`    NO  ${check.name}: ${check.text}`);
        if (!names) for (const what of ['seen', 'ended']) await home.call('sign', { id: episode.id, what });
    }
} finally {
    await home.stop();
    writeFileSync(join(out, 'report.json'), `${JSON.stringify({ report, log: home.log, asked: home.letters.map((one) => one.name) }, null, 1)}\n`);
}
