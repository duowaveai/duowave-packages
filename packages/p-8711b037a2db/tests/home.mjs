// A pretend home: the gateway's side of the talk with «Лента» (its Host API, tasks, the voice, the model), so the app
// runs whole without a gateway. For tests and for shooting real episodes on a developer's computer (shoot.mjs).

import { spawn } from 'node:child_process';
import http from 'node:http';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const TOKEN = 'a pretend home';
const NO_VOICES = 'keine Computerstimmen: der Stimm-Server ist nicht eingerichtet';
/** What the real gateway takes at most, in characters (gateway/src/links/plugins.rs); a longer letter comes back. */
const MOST = { 'system/brain write': { system: 20_000, prompt: 100_000 }, 'system/brain agent': { task: 100_000 }, 'system/voice synth': { text: 4000 } };

/**
 * The gateway alone, without the app: for the engine's own functions, called right here. `files` is the app's own folder;
 * `lang` the home's language; `voices` the cards of the voices and `speak({ text, voice, file, lang })` what says them into `file`.wav (none: a home
 * without a voice); `think(input)` answers for the model (none: a home without a model), `act(input, home)` for an agent
 * with the app's tools; `settings` of the app; `allowed` false: a person has not said «да» to the model and the voice yet.
 *
 * Whatever the home's language, it refuses in German: the app must understand a refusal by the state of the home, not
 * by its words, which come in fourteen languages.
 *
 * `content`: the texts it has brought for the app, as `/content` answers (engine/texts.mjs); none: a gateway that brings no texts.
 */
export async function pretendGateway({ files, lang = 'en', voices = [], speak = null, think = null, act = null, settings = {}, quiet = true, allowed = true, home = () => null, content = null }) {
    mkdirSync(files, { recursive: true });
    const tasks = new Map();
    const letters = [];
    /** The counts at the app's name in the menu, as they came. */
    const badges = [];

    const answers = {
        'system/voice voices': () => voices,
        'system/voice providers': () => [{ id: 'computer', title: 'Computer', ready: !!speak && voices.length > 0 }, { id: 'elevenlabs', title: 'ElevenLabs', ready: false }],
        'system/voice synth': async ({ text, voice, to, lang: language }) => {
            if (!voices.length) throw new Error(NO_VOICES);
            const file = `${to.replace(/\.(wav|mp3)$/, '')}.wav`;
            const words = await speak({ text, voice, file: join(files, file), lang: language });
            return { file, paid: false, ...(words ? { words, timing: 'hearing' } : {}) };
        },
        'system/voice say': () => true,
        'system/notify send': () => true,
        'system/memory interests': () => ({ interests: [] }),
        'system/brain models': () => ({ models: [], fast: null, smart: think ? { provider: 'pretend', model: 'pretend' } : null, ready: !!think }),
        'system/brain write': (input) => think(input),
        'system/brain agent': (input) => act(input, home()),
    };
    const refuse = (response, status, error) => response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify({ error }));

    const gateway = http.createServer(async (request, response) => {
        let raw = '';
        for await (const chunk of request) raw += chunk;
        const body = raw ? JSON.parse(raw) : {};
        const send = (value) => response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(value ?? null));
        if (request.headers.authorization !== `Bearer ${TOKEN}`) return refuse(response, 401, 'token');
        const path = request.url.replace('/api/v1/apps/host/', '');
        if (path === 'locale') return send({ locale: lang });
        if (path === 'settings') return send({ announce: false, ...settings });
        if (path.startsWith('kv/')) return send({});
        if (path === 'content') {
            if (!content) return refuse(response, 404, 'diese App nennt keine Texte');
            if (request.method === 'PUT') content.auto = body.auto;
            return send(content);
        }
        if (path === 'badge') {
            badges.push(body.count);
            return response.writeHead(204).end();
        }
        if (path === 'call/bus.call') {
            const name = `${body.to} ${body.handle}`;
            letters.push({ name, input: body.input, at: Date.now() });
            if (!allowed && /^system\/(voice|brain) /.test(name)) return refuse(response, 403, `wartet auf Ihr „Ja“: ${name}`);
            if (name.startsWith('system/voice') && name !== 'system/voice providers' && !speak) return refuse(response, 403, NO_VOICES);
            if ((name === 'system/brain write' && !think) || (name === 'system/brain agent' && !act)) return refuse(response, 403, 'kein Modell ist verbunden');
            if (!answers[name]) return refuse(response, 403, `niemand antwortet auf ${name}`);
            for (const [field, most] of Object.entries(MOST[name] ?? {})) if ([...String(body.input?.[field] ?? '')].length > most) return refuse(response, 403, `${name}: ${field} hat mehr als ${most} Zeichen`);
            try {
                return send(await answers[name](body.input ?? {}));
            } catch (error) {
                return refuse(response, 403, String(error.message ?? error));
            }
        }
        if (path === 'tasks') {
            const id = `task-${tasks.size + 1}`;
            tasks.set(id, { id, title: body.title, status: 'running', steps: [{ at: Date.now(), percent: 0, text: body.text }], startedAt: Date.now() });
            return send({ id });
        }
        const step = /^tasks\/([^/]+)\/(progress|done|fail|cancelled)$/.exec(path);
        const task = step && tasks.get(step[1]);
        if (!task) return refuse(response, 404, path);
        if (step[2] === 'progress') {
            task.steps.push({ at: Date.now(), percent: body.percent, text: body.text });
            if (!quiet) process.stderr.write(`\r${String(Math.round(body.percent)).padStart(3)} % ${String(body.text ?? '').padEnd(70)}`);
            return send({ cancelRequested: !!task.stop });
        }
        Object.assign(task, { status: { done: 'done', fail: 'failed', cancelled: 'cancelled' }[step[2]], result: body.result ?? null, error: body.error ?? null, endedAt: Date.now() });
        return send({});
    });
    await new Promise((resolve) => gateway.listen(0, '127.0.0.1', resolve));
    const url = `http://127.0.0.1:${gateway.address().port}`;
    return {
        tasks, letters, badges,
        /** What the app is told of its gateway. */
        env: { DUOWAVE_URL: url, DUOWAVE_APP_TOKEN: TOKEN, DUOWAVE_APP_ID: 'feed', DUOWAVE_APP_DATA: files, DUOWAVE_APP_FILES: files },
        close() {
            gateway.close();
            gateway.closeAllConnections?.();
        },
    };
}

/** Starts the app of the folder `app` in this home; the rest is for its gateway. `env` is added to what the app is told. */
export async function pretendHome({ app, env = {}, ...rest }) {
    const log = [];
    let home = null;
    const gateway = await pretendGateway({ ...rest, home: () => home });
    const { tasks, letters, badges } = gateway;

    // A free port for the app: taken for a moment and let go.
    const port = await new Promise((resolve) => {
        const probe = http.createServer().listen(0, '127.0.0.1', () => {
            const free = probe.address().port;
            probe.close(() => resolve(free));
        });
    });
    const program = spawn(process.execPath, [join(app, 'engine', 'server.mjs')], {
        cwd: app,
        // FEED_SKILL: a version of the texts that is being checked before it comes out (engine/skill.mjs).
        env: { PATH: process.env.PATH, HOME: process.env.HOME, TMPDIR: process.env.TMPDIR, PORT: String(port), ...(process.env.FEED_SKILL && { FEED_SKILL: resolve(process.env.FEED_SKILL) }), ...gateway.env, ...env },
        stdio: ['ignore', 'pipe', 'pipe'],
    });
    for (const stream of [program.stdout, program.stderr]) stream.on('data', (chunk) => log.push(...String(chunk).split('\n').filter(Boolean)));
    let ended = false;
    program.on('exit', () => (ended = true));
    const started = Date.now();
    for (;;) {
        if (ended) throw new Error(`the app did not start:\n${log.join('\n')}`);
        if (await fetch(`http://127.0.0.1:${port}/health`).then((answer) => answer.ok, () => false)) break;
        if (Date.now() - started > 20_000) throw new Error('the app does not answer');
        await new Promise((resolve) => setTimeout(resolve, 50));
    }

    home = {
        files: rest.files, tasks, letters, badges, log,
        /** A function of the app, as the window calls it. */
        async call(name, input = {}) {
            const answer = await fetch(`http://127.0.0.1:${port}/call/${name}`, { method: 'POST', headers: { authorization: `Bearer ${TOKEN}`, 'content-type': 'application/json' }, body: JSON.stringify(input) });
            const text = await answer.text();
            if (!answer.ok) throw new Error(`${name}: ${text}`);
            return JSON.parse(text);
        },
        /** Waits for a task to end; a failed one is an error. */
        async wait(id) {
            const task = tasks.get(id);
            while (task.status === 'running') {
                if (ended) throw new Error(`the app ended:\n${log.slice(-20).join('\n')}`);
                await new Promise((resolve) => setTimeout(resolve, 100));
            }
            if (task.status !== 'done') throw new Error(`${task.title}: ${task.status} ${task.error ?? ''}`);
            return task;
        },
        async stop() {
            program.kill();
            gateway.close();
            if (!ended) await new Promise((resolve) => program.on('exit', resolve));
        },
    };
    return home;
}

/** How long each part of a task took: the texts of its progress without their numbers. */
export function parts(task) {
    const out = [];
    for (const step of task.steps) {
        const name = String(step.text ?? '').replace(/[\d.,]+/g, '#').replace(/ ?[—·].*$/, '').trim();
        if (out.at(-1)?.name !== name) out.push({ name, at: step.at });
    }
    return out.map((one, i) => ({ name: one.name, seconds: ((out[i + 1]?.at ?? task.endedAt) - one.at) / 1000 }));
}
