// Models on disk and the engine (docs/plans/models-3d.md, «How a model lives»). The script is the truth: each model is
// a folder `models/<slug>/` of the app's own files with `v1.forma`, `v2.forma`, … and the latest `model.glb`,
// `views.png`, `blueprint.svg` and `meta.json`. A version is evaluated by forma from its script alone, strictly, in a
// fresh session: a restart loses nothing, «верни как было» is the previous script. Sizes are millimetres.

import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { loadForma } from './engine/forma.mjs';
import { inMillimetres } from './units.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
/** PLA's density, g/cm³: the estimate of plastic a print takes (solid; a slicer's infill takes less). */
export const PLA = 1.24;
/** A script longer than this is no model a person asked for by voice. */
export const SCRIPT_MOST = 20_000;
/** Versions kept per model; older scripts go. */
export const VERSIONS_MOST = 50;
export const FORMATS = ['3mf', 'stl', 'glb', 'obj', 'step'];

let engine = null;

/** forma, loaded once: the module gets no imports at all — it cannot read a file or reach the network. */
export async function forma() {
    if (!engine) engine = await loadForma(readFileSync(join(HERE, 'engine', 'forma.wasm')));
    return engine;
}

/** The language reference, as the engine itself prints it, with our unit: 1 unit = 1 mm. */
export async function spec() {
    const text = (await forma()).spec();
    return text.replace(/Z-up meters/i, 'Z-up, 1 unit = 1 mm in this app');
}

/** The part a script exports: its last assignment, as forma exports «the last assigned part». */
export function lastPart(script) {
    const names = [...String(script).matchAll(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=(?!=)/gm)].map((match) => match[1]);
    return names.at(-1) ?? null;
}

/**
 * Evaluate a script strictly in a fresh session. Answers what forma found — `{ok: true, part, facts, text, warnings}`
 * — or `{ok: false, error}` in forma's own words (the model fixes its script by them). A part that is not one closed
 * solid is refused too: a print of it fails.
 */
export async function evaluate(script, { exports = [] } = {}) {
    const code = String(script ?? '').trim();
    if (!code) return { ok: false, error: 'empty script' };
    if (code.length > SCRIPT_MOST) return { ok: false, error: `script longer than ${SCRIPT_MOST} characters` };
    const session = (await forma()).createSession();
    try {
        let observed;
        try {
            observed = session.eval(code, { strict: true });
        } catch (error) {
            return { ok: false, error: String(error?.message ?? error).slice(0, 1500) };
        }
        if (!observed?.ok) return { ok: false, error: String(observed?.text ?? 'forma refused the script').slice(0, 1500) };
        const name = lastPart(code);
        const facts = (name && observed.parts?.[name]) ?? Object.values(observed.parts ?? {}).at(-1);
        if (!facts) return { ok: false, error: 'the script makes no part: end it with an assignment, e.g. `stand = …`' };
        if (!facts.watertight || facts.non_manifold_edges > 0 || facts.boundary_edges > 0) {
            return {
                ok: false,
                error: `part ${name}: not one closed solid (watertight=${facts.watertight}, non-manifold edges=${facts.non_manifold_edges}, open edges=${facts.boundary_edges}). Overlap joins by 0.5 mm, make cutters taller than the part.`,
            };
        }
        const files = {};
        for (const format of exports) {
            const options = format === 'png' ? { part: name ?? '', size: 768 } : { part: name ?? '' };
            files[format] = inMillimetres(format, session.exportBytes(format, options));
        }
        return { ok: true, part: name, facts, text: String(observed.text ?? ''), warnings: observed.warnings ?? [], files };
    } finally {
        session.free();
    }
}

/** Size, volume and plastic in words for the model and the person: «80 × 100 × 120 mm, 96 cm³, ~119 g PLA». */
export function measure(facts) {
    const size = (facts.size ?? []).map((value) => Number(Number(value).toFixed(1)));
    const cm3 = Math.abs(Number(facts.volume ?? 0)) / 1000;
    return {
        size,
        volumeCm3: Number(cm3.toFixed(1)),
        grams: Math.round(cm3 * PLA),
        holes: Number(facts.genus ?? 0),
        pieces: Number(facts.components ?? 1),
    };
}

// ——— The folder of models ———

/** A slug of a title: Latin letters, digits and «-»; Cyrillic spelled in Latin. */
export function slugOf(title) {
    const table = {
        а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm',
        н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sch',
        ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya',
    };
    const latin = [...String(title ?? '').toLowerCase()].map((char) => table[char] ?? char).join('');
    const slug = latin.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
    return slug || 'model';
}

export class Library {
    /** `files` — the app's own folder (the window and the media engine see it); `data` — its private data. */
    constructor(files, data) {
        this.files = files;
        this.data = data;
        this.root = join(files, 'models');
        mkdirSync(this.root, { recursive: true });
        mkdirSync(data, { recursive: true });
    }

    folder(slug) {
        if (!/^[a-z0-9-]+$/.test(String(slug ?? ''))) throw new Error(`no such model: ${slug}`);
        return join(this.root, slug);
    }

    meta(slug) {
        const file = join(this.folder(slug), 'meta.json');
        return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
    }

    /** All models, newest first. */
    list() {
        if (!existsSync(this.root)) return [];
        return readdirSync(this.root)
            .filter((name) => /^[a-z0-9-]+$/.test(name))
            .map((slug) => this.meta(slug))
            .filter(Boolean)
            .sort((a, b) => String(b.changedAt).localeCompare(String(a.changedAt)));
    }

    get current() {
        const file = join(this.data, 'state.json');
        const slug = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')).current ?? null : null;
        return slug && this.meta(slug) ? slug : (this.list()[0]?.slug ?? null);
    }

    set current(slug) {
        writeJson(join(this.data, 'state.json'), { current: slug });
    }

    /** The script of a version (the last one by default). */
    script(slug, version) {
        const meta = this.meta(slug);
        const n = version ?? meta?.version;
        const file = join(this.folder(slug), `v${n}.forma`);
        return existsSync(file) ? readFileSync(file, 'utf8') : null;
    }

    /** A new slug for a title: `stand`, `stand-2`, … */
    freeSlug(title) {
        const base = slugOf(title);
        let slug = base;
        for (let n = 2; existsSync(join(this.root, slug)); n += 1) slug = `${base}-${n}`;
        return slug;
    }

    /**
     * Save a version evaluated by `evaluate` (with glb, png, svg exports): its script, the pictures and the facts.
     * `slug` null — a new model.
     */
    save({ slug, title, script, result, words }) {
        const fresh = !slug;
        const id = slug ?? this.freeSlug(title);
        const dir = this.folder(id);
        mkdirSync(dir, { recursive: true });
        const before = fresh ? null : this.meta(id);
        const version = (before?.version ?? 0) + 1;
        writeFileSync(join(dir, `v${version}.forma`), `${String(script).trim()}\n`);
        for (const [format, name] of [['glb', 'model.glb'], ['png', 'views.png'], ['svg', 'blueprint.svg']]) {
            if (result.files[format]) writeAtomic(join(dir, name), result.files[format]);
        }
        const now = new Date().toISOString();
        const meta = {
            slug: id,
            title: String(title ?? before?.title ?? id).slice(0, 80),
            version,
            part: result.part,
            ...measure(result.facts),
            words: words ? String(words).slice(0, 300) : (before?.words ?? null),
            createdAt: before?.createdAt ?? now,
            changedAt: now,
            stale: false,
        };
        writeJson(join(dir, 'meta.json'), meta);
        // Old exports describe the old shape: they go.
        for (const format of FORMATS) rmSync(join(dir, `${id}.${format}`), { force: true });
        rmSync(join(dir, `${id}.blend`), { force: true });
        for (let old = version - VERSIONS_MOST; old >= 1; old -= 1) rmSync(join(dir, `v${old}.forma`), { force: true });
        this.current = id;
        return meta;
    }

    /** Forget the last version: the one before becomes the model again (its files are made anew by the caller). */
    dropLast(slug) {
        const meta = this.meta(slug);
        if (!meta || meta.version <= 1 || !this.script(slug, meta.version - 1)) return null;
        rmSync(join(this.folder(slug), `v${meta.version}.forma`), { force: true });
        return { ...meta, version: meta.version - 1 };
    }

    /** Write the meta of an undo: the version number back, the rest as `save` makes it. */
    restore(slug, version, result) {
        const dir = this.folder(slug);
        for (const [format, name] of [['glb', 'model.glb'], ['png', 'views.png'], ['svg', 'blueprint.svg']]) {
            if (result.files[format]) writeAtomic(join(dir, name), result.files[format]);
        }
        const before = this.meta(slug);
        const meta = { ...before, version, part: result.part, ...measure(result.facts), changedAt: new Date().toISOString(), stale: false };
        writeJson(join(dir, 'meta.json'), meta);
        for (const format of FORMATS) rmSync(join(dir, `${slug}.${format}`), { force: true });
        rmSync(join(dir, `${slug}.blend`), { force: true });
        this.current = slug;
        return meta;
    }

    /** A script that no longer evaluates (a new forma changed its words): the last files stay, the model is marked. */
    markStale(slug, why) {
        const meta = this.meta(slug);
        if (meta) writeJson(join(this.folder(slug), 'meta.json'), { ...meta, stale: String(why).slice(0, 300) });
    }

    remove(slug) {
        rmSync(this.folder(slug), { recursive: true, force: true });
        if (this.current === slug) this.current = this.list()[0]?.slug ?? null;
    }

    /** Path of a model's file inside the app's own folder, as the window and the media engine name it. */
    path(slug, name) {
        return `models/${slug}/${name}`;
    }
}

function writeAtomic(file, bytes) {
    const temporary = `${file}.part`;
    writeFileSync(temporary, bytes);
    renameSync(temporary, file);
}

function writeJson(file, value) {
    writeAtomic(file, Buffer.from(`${JSON.stringify(value, null, 2)}\n`));
}
