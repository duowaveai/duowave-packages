// Blender as an extra step (docs/plans/models-3d.md, stage 5): find it on the computer, open a model in it, save a
// `.blend` with it in the background. Only on a press in the window — it starts another program. Blender MCP stays a
// separate thing in «Подключения» for art and scenes.

import { spawn } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { delimiter, join } from 'node:path';

/** Where Blender usually is; `BLENDER_BIN` or the app's setting goes first. */
export function findBlender(setting) {
    const given = [setting, process.env.BLENDER_BIN].map((value) => String(value ?? '').trim()).filter(Boolean);
    for (const path of given) if (existsSync(path)) return path;
    const candidates = [];
    if (process.platform === 'darwin') {
        candidates.push('/Applications/Blender.app/Contents/MacOS/Blender');
        const home = process.env.HOME;
        if (home) candidates.push(join(home, 'Applications/Blender.app/Contents/MacOS/Blender'));
    } else if (process.platform === 'win32') {
        for (const root of [process.env.ProgramFiles, process.env['ProgramFiles(x86)']].filter(Boolean)) {
            const foundation = join(root, 'Blender Foundation');
            if (!existsSync(foundation)) continue;
            // The newest version first: «Blender 4.5», «Blender 4.2»…
            const versions = readdirSync(foundation).filter((name) => /^Blender/i.test(name)).sort().reverse();
            for (const version of versions) candidates.push(join(foundation, version, 'blender.exe'));
        }
    } else {
        candidates.push('/usr/bin/blender', '/usr/local/bin/blender', '/snap/bin/blender');
    }
    for (const folder of String(process.env.PATH ?? '').split(delimiter).filter(Boolean)) {
        candidates.push(join(folder, process.platform === 'win32' ? 'blender.exe' : 'blender'));
    }
    return candidates.find((path) => existsSync(path)) ?? null;
}

/** Python for Blender: import a glTF into an empty scene. The path goes as JSON — no quoting games. */
function importScript(glb) {
    return [
        'import bpy',
        'bpy.ops.wm.read_factory_settings(use_empty=True)',
        `bpy.ops.import_scene.gltf(filepath=${JSON.stringify(glb)})`,
    ].join('\n');
}

/** Open the model in Blender's window: Blender goes on by itself, we do not wait for it. */
export function openInBlender(blender, glb) {
    const child = spawn(blender, ['--python-expr', importScript(glb)], { detached: true, stdio: 'ignore' });
    child.on('error', () => {});
    child.unref();
}

/** Save a `.blend` beside the model, Blender in the background; answers when it is written (or why not). */
export function saveBlend(blender, glb, blend, { timeoutMs = 120_000 } = {}) {
    const script = `${importScript(glb)}\nbpy.ops.wm.save_as_mainfile(filepath=${JSON.stringify(blend)})`;
    return new Promise((resolve, reject) => {
        const child = spawn(blender, ['--background', '--factory-startup', '--python-expr', script], { stdio: ['ignore', 'ignore', 'pipe'] });
        let errors = '';
        child.stderr.on('data', (chunk) => {
            errors = `${errors}${chunk}`.slice(-2000);
        });
        const timer = setTimeout(() => child.kill(), timeoutMs);
        child.on('error', (error) => {
            clearTimeout(timer);
            reject(error);
        });
        child.on('close', (code) => {
            clearTimeout(timer);
            if (code === 0 && existsSync(blend)) resolve(blend);
            else reject(new Error(errors.trim().split('\n').slice(-3).join(' ') || `Blender ended with ${code}`));
        });
    });
}
