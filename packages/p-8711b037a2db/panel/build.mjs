// The window of the app is one file: the gateway gives a package's panel.js and nothing beside it. It is written here in
// parts, with its words by language in words/, and joined into one.
//
//   node panel/build.mjs            joins the parts into ../panel.js
//   node panel/build.mjs --check    says whether panel.js is what the parts make
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, '..', 'panel.js');
const IMPORT = /^import\s+(?:([\w$]+)\s*,?\s*)?(?:\{([^}]*)\}\s*)?from\s+["']([^"']+)["'];?[ \t]*\n/gm;

/** The words of the window by language, a file for each. */
export function wordsHere() {
    const at = join(HERE, 'words');
    return Object.fromEntries(readdirSync(at).filter((name) => name.endsWith('.json')).sort().map((name) => [name.slice(0, -5), JSON.parse(readFileSync(join(at, name), 'utf8'))]));
}

/** The parts from the last one back: whatever a part leans on stands before it. */
function parts(entry) {
    const [order, outer, met] = [[], new Map(), new Set()];
    const take = (file) => {
        if (met.has(file)) return;
        met.add(file);
        const code = readFileSync(file, 'utf8');
        for (const [, whole, names, from] of code.matchAll(IMPORT)) {
            if (from.startsWith('.')) {
                take(resolve(dirname(file), from));
                continue;
            }
            const own = outer.get(from) ?? { whole: null, names: new Set() };
            if (whole) own.whole = whole;
            for (const name of (names ?? '').split(',')) if (name.trim()) own.names.add(name.trim());
            outer.set(from, own);
        }
        order.push(file);
    };
    take(entry);
    return { order, outer };
}

export function build() {
    const { order, outer } = parts(join(HERE, 'main.js'));
    const head = [...outer].map(([from, { whole, names }]) => `import ${[whole, names.size && `{ ${[...names].sort().join(', ')} }`].filter(Boolean).join(', ')} from ${JSON.stringify(from)};`);
    const words = Object.entries(wordsHere()).map(([lang, texts]) => `  ${JSON.stringify(lang)}: ${JSON.stringify(texts)},`);
    const style = readFileSync(join(HERE, 'style.css'), 'utf8').replace(/\/\*[^]*?\*\//g, '').replace(/\n\s*\n/g, '\n').trim();
    const code = order.map((file) => {
        const own = readFileSync(file, 'utf8').replace(IMPORT, '').replace(/^export (?=default|const|let|function|async|class)/gm, (all, at, text) => (text.startsWith('default', at + 7) ? all : ''));
        return `// ——— ${file.slice(HERE.length + 1)} ———\n\n${own.trim()}\n`;
    });
    return `// Made by panel/build.mjs out of panel/: change it there.\n${head.join('\n')}\n\nconst WORDS = {\n${words.join('\n')}\n};\nconst STYLE = ${JSON.stringify(style)};\n\n${code.join('\n')}`;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const made = build();
    if (process.argv.includes('--check')) {
        const same = made === readFileSync(OUT, 'utf8');
        console.log(same ? 'panel.js is what the parts make' : 'panel.js is older than its parts: node panel/build.mjs');
        process.exitCode = same ? 0 : 1;
    } else {
        writeFileSync(OUT, made);
        console.log(`panel.js: ${Math.round(made.length / 1024)} KB`);
    }
}
