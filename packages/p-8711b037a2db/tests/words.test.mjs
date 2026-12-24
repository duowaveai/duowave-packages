// What the engine says, in every language: Russian and English are in the code (`L(ru, en)`), the others by the English
// text in lang/<code>/words.json.

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const app = join(dirname(fileURLToPath(import.meta.url)), '..');
const TEXT = String.raw`(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")`;
const CALL = new RegExp(String.raw`(?<![A-Za-z.])[LW]\(\s*${TEXT}\s*,\s*${TEXT}`, 'g');
const plain = (one, other) => (one ?? other).replace(/\\n/g, '\n').replace(/\\(.)/g, '$1');

/** The English texts of the code, its comments aside. */
const said = new Set();
for (const name of readdirSync(join(app, 'engine')).filter((one) => one.endsWith('.mjs'))) {
    const code = readFileSync(join(app, 'engine', name), 'utf8').replace(/\/\*\*[^]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    for (const [, , , one, other] of code.matchAll(CALL)) said.add(plain(one, other));
}
const slots = (text) => [...text.matchAll(/\{\w+\}/g)].map((one) => one[0]).sort();
const languages = readdirSync(join(app, 'lang')).filter((code) => !['ru', 'en'].includes(code));

test('every text of the engine is there in every language, with the same places for names and numbers', () => {
    assert.ok(said.size > 150 && languages.length === 12, `${said.size} texts, ${languages.length} languages`);
    for (const code of languages) {
        const words = JSON.parse(readFileSync(join(app, 'lang', code, 'words.json'), 'utf8'));
        assert.deepEqual([...said].filter((en) => !words[en]), [], `${code} has no words for these`);
        for (const [en, text] of Object.entries(words)) assert.deepEqual(new Set(slots(text)), new Set(slots(en)), `${code}: ${en}`);
    }
});
