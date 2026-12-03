// The package's tests, without the gateway: the engine, units, the library and the program's tools by HTTP.
//   node tests/run.mjs            all of it
//   node tests/run.mjs --record   write the regression facts (tests/regression-facts.json) from this engine
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { Library, evaluate, lastPart, measure, slugOf, spec } from '../models.mjs';
import { blueprintInMm, zipText } from '../units.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');
const regression = JSON.parse(readFileSync(join(HERE, 'regression.json'), 'utf8'));
const factsFile = join(HERE, 'regression-facts.json');
let failed = 0;
const test = async (name, work) => {
    try {
        await work();
        console.log(`ok    ${name}`);
    } catch (error) {
        failed += 1;
        console.log(`FAIL  ${name}\n      ${String(error?.stack ?? error).split('\n').slice(0, 4).join('\n      ')}`);
    }
};

await test('the engine asks the system for nothing', async () => {
    const module = await WebAssembly.compile(readFileSync(join(ROOT, 'engine', 'forma.wasm')));
    assert.deepEqual(WebAssembly.Module.imports(module), []);
});

await test('the reference comes from the engine, in millimetres', async () => {
    const text = await spec();
    assert.match(text, /1 unit = 1 mm/);
    assert.match(text, /box\(sx,sy,sz/);
});

await test('the last assignment is the model', () => {
    assert.equal(lastPart('a = box(1,1,1)\nb = a | move(1,0,0)\n'), 'b');
    assert.equal(lastPart('x = box(1,1,1) | cut(cyl(1, 2))'), 'x');
    assert.equal(slugOf('Подставка под телефон'), 'podstavka-pod-telefon');
});

await test('files are in millimetres', async () => {
    const result = await evaluate('stand = box(80, 100, 120, z0=0)', { exports: ['3mf', 'step', 'glb', 'svg', 'stl'] });
    assert.ok(result.ok, result.error);
    assert.deepEqual(measure(result.facts).size, [80, 100, 120]);
    assert.match(zipText(result.files['3mf'], '3D/3dmodel.model'), /unit="millimeter"/);
    assert.match(result.files.step.toString('latin1'), /SI_UNIT\(\.MILLI\.,\.METRE\.\)/);
    assert.doesNotMatch(result.files.step.toString('latin1'), /SI_UNIT\(\$,\.METRE\.\)/);
    const glb = result.files.glb;
    const json = JSON.parse(glb.toString('utf8', 20, 20 + glb.readUInt32LE(12)));
    assert.deepEqual(json.nodes[0].scale, [0.001, 0.001, 0.001]);
    assert.equal(glb.readUInt32LE(8), glb.length, 'the glb says its whole length');
    assert.match(result.files.svg.toString('utf8'), /80 mm</);
    assert.equal(blueprintInMm('<t>VOL:  960000.0000 m^3  |</t>'), '<t>VOL: 960 cm^3  |</t>');
});

await test('a broken script answers in forma words, not a crash', async () => {
    const broken = await evaluate('a = box(10,10,10) | cut(box(10,10,10))');
    assert.equal(broken.ok, false);
    assert.match(broken.error, /volume/);
    const unknown = await evaluate('a = boks(1,2,3)');
    assert.equal(unknown.ok, false);
    assert.ok(unknown.error.length > 5);
});

const record = process.argv.includes('--record');
const known = existsSync(factsFile) ? JSON.parse(readFileSync(factsFile, 'utf8')) : {};
const facts = {};
await test(`the regression set builds (${regression.models.length} models)`, async () => {
    const problems = [];
    for (const model of regression.models) {
        const result = await evaluate(model.script, { exports: ['glb', 'png'] });
        if (!result.ok) {
            problems.push(`${model.id}: ${result.error}`);
            continue;
        }
        const now = measure(result.facts);
        facts[model.id] = now;
        const before = known[model.id];
        if (!record && before) {
            const off = (a, b) => Math.abs(a - b) > Math.max(0.01 * Math.abs(b), 0.05);
            if (now.size.some((value, at) => off(value, before.size[at])) || off(now.volumeCm3, before.volumeCm3) || now.pieces !== before.pieces) {
                problems.push(`${model.id}: was ${JSON.stringify(before)}, now ${JSON.stringify(now)}`);
            }
        }
    }
    assert.deepEqual(problems, []);
});
if (record) writeFileSync(factsFile, `${JSON.stringify(facts, null, 2)}\n`);

await test('the library keeps versions, undo goes back, restart keeps the current model', async () => {
    const files = mkdtempSync(join(tmpdir(), 'models3d-files-'));
    const data = mkdtempSync(join(tmpdir(), 'models3d-data-'));
    try {
        const library = new Library(files, data);
        const one = await evaluate('stand = box(80, 100, 8, z0=0)', { exports: ['glb', 'png', 'svg'] });
        const meta = library.save({ slug: null, title: 'Подставка', script: 'stand = box(80, 100, 8, z0=0)', result: one });
        assert.equal(meta.slug, 'podstavka');
        const two = await evaluate('stand = box(80, 100, 12, z0=0)', { exports: ['glb', 'png', 'svg'] });
        library.save({ slug: meta.slug, title: null, script: 'stand = box(80, 100, 12, z0=0)', result: two });
        assert.equal(library.meta('podstavka').version, 2);
        assert.ok(existsSync(join(files, 'models/podstavka/model.glb')));
        const again = new Library(files, data);
        assert.equal(again.current, 'podstavka', 'after a restart');
        const back = again.dropLast('podstavka');
        assert.equal(back.version, 1);
        const restored = again.restore('podstavka', 1, await evaluate(again.script('podstavka', 1), { exports: ['glb', 'png', 'svg'] }));
        assert.deepEqual(restored.size, [80, 100, 8]);
        assert.equal(again.dropLast('podstavka'), null, 'nothing before the first version');
        assert.throws(() => again.folder('../etc'), /no such model/);
    } finally {
        rmSync(files, { recursive: true, force: true });
        rmSync(data, { recursive: true, force: true });
    }
});

await test('the program answers its tools by HTTP (as the gateway calls them)', async () => {
    const files = mkdtempSync(join(tmpdir(), 'models3d-files-'));
    const data = mkdtempSync(join(tmpdir(), 'models3d-data-'));
    const port = 20_000 + Math.floor(Math.random() * 20_000);
    const token = 'test-token';
    const child = spawn(process.execPath, [join(ROOT, 'server.mjs')], {
        env: { PATH: process.env.PATH, PORT: String(port), DUOWAVE_APP_TOKEN: token, DUOWAVE_APP_FILES: files, DUOWAVE_APP_DATA: data, DUOWAVE_CARD_PARTS: 'big,cap,picture,model3d,buttons,say,empty' },
        stdio: ['ignore', 'pipe', 'pipe'],
    });
    const call = async (name, input = {}) => {
        const answer = await fetch(`http://127.0.0.1:${port}/call/${name}`, { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: JSON.stringify(input) });
        return { status: answer.status, body: await answer.text() };
    };
    try {
        for (let tries = 0; tries < 50; tries += 1) {
            try {
                if ((await fetch(`http://127.0.0.1:${port}/health`)).ok) break;
            } catch {
                await new Promise((resolve) => setTimeout(resolve, 100));
            }
        }
        assert.equal((await fetch(`http://127.0.0.1:${port}/call/guide`, { method: 'POST' })).status, 401, 'no token, no call');
        assert.match(JSON.parse((await call('guide')).body), /RECIPES/);
        const made = JSON.parse((await call('make', { title: 'Подставка', script: 'stand = box(80, 100, 120, z0=0)' })).body);
        assert.match(made, /^SAVED «Подставка» version 1/);
        assert.match(made, /80 x 100 x 120 mm/);
        const refused = JSON.parse((await call('change', { script: 'stand = box(80,100,120) | cut(box(80,100,120))' })).body);
        assert.match(refused, /^NOT SAVED/);
        const changed = JSON.parse((await call('change', { script: 'stand = box(80, 100, 60, z0=0)' })).body);
        assert.match(changed, /version 2/);
        const card = JSON.parse((await call('card')).body);
        assert.equal(card.model3d.name, 'models/podstavka/model.glb');
        assert.equal(card.model3d.poster.name, 'models/podstavka/views.png');
        assert.match(JSON.parse((await call('back')).body), /^BACK to version 1/);
        const exported = JSON.parse((await call('exportTool', { format: '3mf' })).body);
        assert.match(exported, /^FILE models\/podstavka\/podstavka\.3mf/);
        assert.ok(existsSync(join(files, 'models/podstavka/podstavka.3mf')));
        const shown = JSON.parse((await call('show', {})).body);
        assert.match(shown, /stand = box\(80, 100, 120, z0=0\)/);
        const state = JSON.parse((await call('state')).body);
        assert.equal(state.current.version, 1);
        assert.equal(state.current.exports['3mf'], 'models/podstavka/podstavka.3mf');
        assert.match(JSON.parse((await call('blueprint', { slug: 'podstavka' })).body), /<svg/);
    } finally {
        child.kill();
        rmSync(files, { recursive: true, force: true });
        rmSync(data, { recursive: true, force: true });
    }
});

if (failed) {
    console.log(`\n${failed} failed`);
    process.exit(1);
}
console.log('\nall passed');
