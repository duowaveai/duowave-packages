// «Лента» speaks fourteen languages: everything a person sees, hears or sets is there in each of them. What is missing or
// does not fit is named here, all at once.
//
//   node --test tests/languages.test.mjs
//   node --test --test-name-pattern "stories, de" tests/languages.test.mjs      one language while it is being written

import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { LANGUAGES, inLanguage } from '../engine/i18n.mjs';
import { build } from '../panel/build.mjs';
import { SKILL, forbiddenIn, genreTitle, limits, looks, readLine, scenes, storyLanguages } from '../engine/skill.mjs';
import { painted } from '../remotion/lib/painted.ts';
import { WORDS } from '../remotion/lib/words.ts';
import { wordsIn as timelineWords } from '../remotion/lib/timeline-core.ts';
import { wordsIn } from '../engine/skill.mjs';
import { pretendHome } from './home.mjs';

const app = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (...path) => readFileSync(join(app, ...path), 'utf8');
const json = (...path) => JSON.parse(read(...path));
const others = LANGUAGES.filter((lang) => lang !== 'ru' && lang !== 'en');
const slots = (text) => [...String(text).matchAll(/\{\w+\}/g)].map((one) => one[0]).sort().join();

/** The letters a language is written in. Digits, marks and the name of the program belong to all. */
const LETTERS = { ru: 'Cyrillic', uk: 'Cyrillic', hi: 'Devanagari', bn: 'Bengali', ur: 'Arabic' };
/** Its quotes, the opening one and the closing one, in the order they are read. */
const QUOTES = { ru: '«»', uk: '«»', fr: '«»', es: '«»', de: '„“', ur: '”“' };
/** What is wrong with the letters of a text: of another writing, or of a neighbour's alphabet, or in somebody else's quotes. */
function strange(text, lang) {
    const script = LETTERS[lang] ?? 'Latin';
    const wrong = [...String(text)].filter((letter) => /\p{L}/u.test(letter) && !new RegExp(`\\p{Script=${script}}`, 'u').test(letter));
    if (wrong.length) return `letters «${[...new Set(wrong)].join('')}»`;
    if (lang === 'uk' && /[ыэъё]/i.test(text)) return 'Russian letters';
    if (lang === 'ru' && /[іїєґ]/i.test(text)) return 'Ukrainian letters';
    if (/[०-९০-৯٠-٩۰-۹]/.test(text)) return 'digits: write 0–9';
    const [quotes, own] = [[...String(text)].filter((mark) => '«»„“”'.includes(mark)).join(''), QUOTES[lang] ?? '“”'];
    if (quotes !== own.repeat(quotes.length / 2)) return `quotes ${quotes}`;
    return null;
}

/** Plain words for people: a thought ends with a full stop, it is not hung on a dash or a semicolon. */
const dashed = (text) => (/\s[—–]\s|;/.test(text) ? 'a dash or a semicolon' : null);

/** Words written in capitals. */
const shouts = (text) => /\p{Lu}{3}/u.test(text);

/** The same for the window and the settings: a word that stands in the English text too may stay («API key»). */
const strangeWords = (text, en, lang) => strange(String(text).replace(/\{\w+\}/g, '').replace(/[A-Za-z][\w.@]*/g, (word) => ((LETTERS[lang] && String(en).toLowerCase().includes(word.toLowerCase())) ? '' : word)), lang);

test('the languages of the home are the languages of everything', () => {
    assert.equal(LANGUAGES.length, 14);
    const sorted = [...LANGUAGES].sort();
    assert.deepEqual(storyLanguages(), sorted, 'skill/stories');
    assert.deepEqual(Object.keys(WORDS).sort(), sorted, 'remotion/lib/words.ts');
    assert.deepEqual(Object.keys(limits().forbidden).filter((key) => key !== 'any').sort(), sorted, 'skill/checks/limits.json');
    assert.deepEqual(readdirSync(join(app, 'lang')).sort(), [...others].sort(), 'lang');
    for (const lang of others) assert.deepEqual(readdirSync(join(app, 'lang', lang)).sort(), ['commands.json', 'words.json'], lang);
});

const EN = json('skill', 'stories', 'en.json');
for (const lang of LANGUAGES) {
    test(`stories, ${lang}: every story, trial, fork and world`, () => {
        assert.ok(existsSync(join(SKILL, 'stories', `${lang}.json`)), 'the file is missing');
        const own = json('skill', 'stories', `${lang}.json`);
        const wrong = [];
        const say = (where, what) => wrong.push(`${where}: ${what}`);
        /** One text a person sees: there, in its own letters, with the quotes of print, not left in English. */
        const text = (where, value, like, { most, least = 1, same = false } = {}) => {
            if (typeof value !== 'string' || !value.trim()) return say(where, 'nothing is there');
            if (value !== value.trim()) say(where, 'spaces at the edge');
            if (value.normalize('NFC') !== value.normalize('NFC').normalize('NFC') || /\uFFFD/.test(value)) say(where, 'broken letters');
            const size = [...value.replace(/[|*]/g, '')].length;
            if (most && size > most) say(where, `${size} characters, no more than ${most}: ${value}`);
            if (size < least) say(where, `${size} characters, at least ${least}: ${value}`);
            const letters = strange(value, lang);
            if (letters) say(where, `${letters}: ${value}`);
            if (/["`']|--/.test(value)) say(where, `typewriter quotes: ${value}`);
            if (/[—–]/.test(value)) say(where, `a dash, a voice stumbles over it: ${value}`);
            if (lang !== 'en' && !same && value === like && /\p{L}{4,}.*\p{L}{4,}/u.test(value)) say(where, `still in English: ${value}`);
            const word = forbiddenIn(value.replace(/[|*]/g, ''), lang);
            if (word) say(where, `the word «${word}»`);
        };
        const keys = (where, one, like) => {
            const [have, want] = [Object.keys(one ?? {}).sort().join(), Object.keys(like ?? {}).sort().join()];
            if (have !== want) say(where, `has ${have || 'nothing'}, needs ${want}`);
            return have === want;
        };
        if (own.lang !== lang) say('lang', own.lang);
        if (keys('genres', own.genres, EN.genres)) for (const [id, title] of Object.entries(own.genres)) text(`genres ${id}`, title, EN.genres[id], { most: 24, same: true });
        if (!(own.notes?.length >= 4)) say('notes', 'at least four');
        keys('stories', own.stories, EN.stories);
        for (const [id, like] of Object.entries(EN.stories)) {
            const story = own.stories?.[id];
            if (!story) continue;
            text(`${id} title`, story.title, like.title, { most: 34, same: true });
            if (/[.!]$/.test(story.title ?? '')) say(`${id} title`, 'a full stop at the end');
            text(`${id} pitch`, story.pitch, like.pitch, { least: 40, most: 185 });
            if (!like.script !== !story.script) say(`${id} script`, like.script ? 'is missing' : 'is not needed');
            if (!like.script || !story.script) continue;
            const { script } = story;
            const parts = Object.keys(like.script);
            for (const part of parts) if (!script[part]) say(`${id} ${part}`, 'is missing');
            text(`${id} logline`, script.logline, like.script.logline, { most: 115 });
            if (keys(`${id} lines`, script.lines, like.script.lines)) {
                let all = 0;
                for (const [n, line] of Object.entries(script.lines)) {
                    const [a, b] = [readLine(line), readLine(like.script.lines[n])];
                    all += a.text.length + 1;
                    text(`${id} line ${n}`, line, like.script.lines[n], { most: 170 });
                    if (a.marks.length !== b.marks.length) say(`${id} line ${n}`, `${a.marks.length} marks «|», needs ${b.marks.length}`);
                    if (new Set(a.marks).size !== a.marks.length || a.marks.some((mark) => mark >= wordsIn(a.text).length)) say(`${id} line ${n}`, `a mark «|» must stand before a word: ${line}`);
                    if ((line.match(/\*/g)?.length ?? 0) % 2) say(`${id} line ${n}`, 'an odd number of «*»');
                    if (a.large.length !== b.large.length) say(`${id} line ${n}`, `${a.large.length} large words «*…*», needs ${b.large.length}`);
                    if (/^\s*\|/.test(line) !== /^\s*\|/.test(like.script.lines[n])) say(`${id} line ${n}`, 'a mark at the very beginning');
                }
                // About fifteen characters a second: longer than this the trial is no longer a trial.
                if (all > 460) say(`${id} lines`, `${all} characters in all, no more than 460`);
            }
            (like.script.huds ?? []).forEach((hud, i) => {
                const mine = script.huds?.[i];
                if (mine?.length !== hud.length) return say(`${id} huds ${i}`, `has ${mine?.length ?? 0} parts, needs ${hud.length}`);
                mine.forEach((part, k) => text(`${id} huds ${i}`, part, hud[k], { most: 28, same: true }));
                if (mine.join(' · ').length > 34) say(`${id} huds ${i}`, `the corner has room for 34 characters: ${mine.join(' · ')}`);
            });
            if (like.script.texts && keys(`${id} texts`, script.texts, like.script.texts)) {
                for (const [scene, papers] of Object.entries(like.script.texts)) {
                    if (!keys(`${id} ${scene}`, script.texts[scene], papers)) continue;
                    for (const [key, paper] of Object.entries(papers)) {
                        const mine = script.texts[scene][key];
                        const where = `${id} ${scene} ${key}`;
                        if (Array.isArray(paper) !== Array.isArray(mine) || (Array.isArray(paper) && mine.length !== paper.length)) {
                            say(where, 'the same number of parts as in English');
                            continue;
                        }
                        const [rows, room] = Array.isArray(paper) ? [mine, 15] : [mine.split('\n'), key === 'sign' ? 12 : 17];
                        for (const row of rows) text(where, row, paper, { most: room, same: true });
                        if (!Array.isArray(paper) && rows.length > (key === 'demands' ? 6 : 4)) say(where, `${rows.length} rows of paper, no more than ${key === 'demands' ? 6 : 4}`);
                    }
                }
            }
            const { choice } = script;
            text(`${id} question`, choice?.q, like.script.choice.q, { most: 27, same: true });
            if (choice?.q && (shouts(choice.q) || !/[?؟]$/.test(choice.q))) say(`${id} question`, `not in capitals, with a question mark: ${choice.q}`);
            for (const side of ['a', 'b']) {
                text(`${id} way ${side}`, choice?.[side]?.[0], like.script.choice[side][0], { most: 22, same: true });
                if (choice?.[side]?.[0] && shouts(choice[side][0])) say(`${id} way ${side}`, `not in capitals, the picture makes them large: ${choice[side][0]}`);
                text(`${id} price ${side}`, choice?.[side]?.[1], like.script.choice[side][1], { least: 15, most: 78 });
            }
            const { world = [] } = script;
            if (world.length !== like.script.world.length) say(`${id} world`, `${world.length} lines, needs ${like.script.world.length}`);
            world.forEach((line, i) => {
                text(`${id} world ${i + 1}`, line, like.script.world[i], { most: 150 });
                const hidden = like.script.world[i]?.startsWith('- ');
                if (hidden !== line.startsWith('- ')) say(`${id} world ${i + 1}`, hidden ? 'begins with «- »: the viewer is not shown it' : 'must not begin with «- »');
                if (!/^(- )?[^-–—#*:][^:]{1,28}:\s*\S/.test(line)) say(`${id} world ${i + 1}`, `«Name: what it is», the name no longer than 28: ${line}`);
            });
        }
        assert.ok(!wrong.length, `${wrong.length} to put right:\n  ${wrong.join('\n  ')}`);
    });
}

test('no two languages have the same stories, and no language is a copy of English', () => {
    const [first, ...rest] = LANGUAGES.filter((lang) => existsSync(join(SKILL, 'stories', `${lang}.json`))).map((lang) => [lang, json('skill', 'stories', `${lang}.json`)]);
    const seen = new Map([[Object.values(first[1].stories).map((one) => one.pitch).join(), first[0]]]);
    for (const [lang, own] of rest) {
        const all = Object.values(own.stories).map((one) => one.pitch).join();
        assert.ok(!seen.has(all), `${lang} is the same as ${seen.get(all)}`);
        seen.set(all, lang);
    }
});

test('looks, papers in the scenes and words painted in them', () => {
    const wrong = [];
    for (const lang of others) {
        const words = json('lang', lang, 'words.json');
        for (const [id, look] of Object.entries(looks())) if (!words[look.title.en]) wrong.push(`${lang}: the look ${id}`);
    }
    for (const scene of Object.values(scenes())) {
        for (const [key, one] of Object.entries(scene.texts ?? {})) {
            for (const lang of LANGUAGES) {
                const text = one.default?.[lang];
                if (!text) wrong.push(`${lang}: ${scene.id} ${key}`);
                else if (strange(text, lang) || forbiddenIn(text, lang) || text.split('\n').some((row) => [...row].length > 18)) wrong.push(`${lang}: ${scene.id} ${key}: ${text}`);
            }
        }
    }
    // Every «ru … en» written in the code of the sets.
    const said = new Set();
    for (const folder of ['kompas', 'storozh']) {
        for (const name of readdirSync(join(app, 'remotion', 'sets', folder))) {
            const code = read('remotion', 'sets', folder, name);
            for (const [, en] of code.matchAll(/<(?:Say|Written)\b[^>]*?\ben="([^"]+)"/g)) said.add(en);
            for (const [, en] of code.matchAll(/\['[^']*[а-яё][^']*', '([^']+)'[,\]]/gi)) said.add(en);
        }
    }
    assert.ok(said.size >= 36, `${said.size} painted words found`);
    for (const en of said) for (const lang of others) {
        const text = painted(en, lang);
        if (text === en && !/^(N|1 dia)$/.test(en)) wrong.push(`${lang}: painted «${en}»`);
        else if (strange(text, lang) || forbiddenIn(text, lang)) wrong.push(`${lang}: painted «${text}»`);
    }
    assert.deepEqual(wrong, []);
});

test('the card of the app in the catalog and its settings', () => {
    const manifest = json('manifest.json');
    assert.deepEqual([...manifest.languages].sort(), [...LANGUAGES].sort());
    const shape = (value, path = '') => (value && typeof value === 'object' && !Array.isArray(value) ? Object.entries(value).flatMap(([key, one]) => shape(one, `${path}/${key}`)) : [path]);
    const want = shape(manifest.locales.en).sort();
    for (const lang of others) {
        assert.deepEqual(shape(manifest.locales[lang]).sort(), want, lang);
        for (const path of want) {
            const [text, en] = [manifest.locales[lang], manifest.locales.en].map((from) => path.split('/').slice(1).reduce((one, key) => one[key], from));
            for (const one of [text].flat()) assert.ok(one && !strangeWords(one, en, lang), `${lang} ${path}: ${one}`);
            if (typeof en === 'string' && /\p{L}{4,}.*\s.*\p{L}{4,}/u.test(en)) assert.notEqual(text, en, `${lang} ${path}`);
        }
    }
});

test('every word of the window', () => {
    const T = Object.fromEntries(readdirSync(join(app, 'panel', 'words')).map((name) => [name.replace(/\.json$/, ''), json('panel', 'words', name)]));
    assert.deepEqual(Object.keys(T).sort(), [...LANGUAGES].sort());
    const wrong = [];
    for (const lang of LANGUAGES) {
        for (const key of new Set([...Object.keys(T.en), ...Object.keys(T[lang])])) {
            if (!T[lang][key] || !T.en[key]) {
                wrong.push(`${lang}: ${key}`);
                continue;
            }
            // Forms by number are an object: one, few, many, other.
            const en = typeof T.en[key] === 'object' ? T.en[key].other : T.en[key];
            for (const text of typeof T[lang][key] === 'object' ? Object.values(T[lang][key]) : [T[lang][key]]) {
                if (slots(text) !== slots(en)) wrong.push(`${lang}: ${key} has other places for names: ${text}`);
                else if (strangeWords(text, `${en} Telegram`, lang)) wrong.push(`${lang}: ${key}: ${strangeWords(text, `${en} Telegram`, lang)}: ${text}`);
                else if (dashed(text)) wrong.push(`${lang}: ${key}: ${dashed(text)}: ${text}`);
                else if (!['ru', 'en'].includes(lang) && text === en && /\p{L}{4,}.*\s.*\p{L}{4,}/u.test(en.replace(/\{\w+\}/g, ''))) wrong.push(`${lang}: ${key} is in English: ${text}`);
            }
        }
    }
    // What the window asks for is there, and nothing lies there that nobody asks for. A key may be put together: `tx(ok ? "a" : "b")`.
    const code = readdirSync(join(app, 'panel')).filter((name) => name.endsWith('.js')).map((name) => read('panel', name)).join('\n');
    for (const [, key] of code.matchAll(/\btx\("(\w+)"/g)) if (!T.en[key]) wrong.push(`the window asks for «${key}»`);
    for (const key of Object.keys(T.en)) if (!new RegExp(`["'\`]${key}["'\`]|\\b${key}\\b`).test(code)) wrong.push(`nobody asks for «${key}»`);
    assert.deepEqual(wrong, []);
});

test('the window is made of its parts', () => {
    assert.equal(read('panel.js'), build(), 'node panel/build.mjs');
});

test('the commands said by voice, the words drawn on every film', () => {
    const like = json('lang', 'de', 'commands.json');
    for (const lang of others) {
        const own = json('lang', lang, 'commands.json');
        assert.deepEqual(Object.keys(own).sort(), Object.keys(like).sort(), lang);
        for (const key of ['voice', 'narrator']) assert.ok(own[key]?.length, `${lang}: ${key}`);
    }
    for (const [lang, words] of Object.entries(WORDS)) {
        assert.deepEqual(Object.keys(words), Object.keys(WORDS.en), lang);
        assert.equal(slots(words.episode), slots(WORDS.en.episode), lang);
        for (const text of Object.values(words)) assert.ok(!strange(text.replace(/\{\w+\}/g, ''), lang), `${lang}: ${text}`);
    }
});

test('a line has the same words for the engine and for the picture, in every way of writing', () => {
    const lines = ['Дверь — открыта. Кто там?', '« Qui est là ? » Personne', '«\u00a0Qui est là\u202f?\u00a0» Personne.', 'এক টান। সব ঠিক।', 'کون ہے؟ کوئی نہیں۔', '„Wer da?“ Niemand', '  two   spaces ', '“ Yes ” - no', '* 1 *', '…'];
    for (const line of lines) assert.deepEqual(timelineWords(line).map((one) => one.text), wordsIn(line), line);
    assert.deepEqual(wordsIn('«\u00a0Qui est là\u202f?\u00a0» Personne.'), ['«\u00a0Qui', 'est', 'là\u202f?\u00a0»', 'Personne.']);
    assert.deepEqual(wordsIn('« Qui est là ? » Personne'), ['« Qui', 'est', 'là ? »', 'Personne']);
    for (const lang of storyLanguages()) for (const { script } of Object.values(json('skill', 'stories', `${lang}.json`).stories)) {
        for (const line of Object.values(script?.lines ?? {})) assert.deepEqual(timelineWords(readLine(line).text).map((one) => one.text), wordsIn(readLine(line).text), `${lang}: ${line}`);
    }
});

test('a window hears its own language, the home’s works and words stay in the home’s', async () => {
    const files = mkdtempSync(join(tmpdir(), 'feed-tongue-'));
    writeFileSync(join(files, 'feed.json'), JSON.stringify({
        schema: 3, events: [], introduced: true, seed: 'x', lang: 'ru', halted: { why: 'stopped', at: '2026-12-01T00:00:00Z' }, current: 's0',
        series: [{ id: 's0', title: 'Компас', pitch: '…', look: 'papercut', direction: 'приключение', marks: { genre: 'adventure' }, startedAt: '2026-12-01T00:00:00Z' }],
        episodes: [{ id: 's0-01', series: 's0', n: 1, title: 'Компас', logline: 'x', look: 'papercut', direction: 'приключение', file: 'episodes/s0-01/episode.mp4', builtAt: '2026-12-01T00:00:00Z', choice: { q: '?', a: { title: 'Да' }, b: { title: 'Нет' } }, chosen: null, reasons: [] }],
    }));
    const home = await pretendHome({ app, files, lang: 'ru' });
    try {
        const words = async (tongue) => {
            const { series, reasons } = await home.call('status', { tongue });
            return [series[0].genre, series[0].lookTitle, reasons.find((one) => one.key === 'скучно').title];
        };
        const [own, german, english, unknown] = await Promise.all([words(), words('de'), words('en'), words('xx')]);
        assert.deepEqual(own, ['приключение', 'Бумага', 'скучно']);
        assert.deepEqual(english, ['adventure', 'Papercut', 'boring']);
        assert.deepEqual(german, [genreTitle('adventure', 'de'), inLanguage('de', 'Бумага', 'Papercut'), inLanguage('de', 'скучно', 'boring')]);
        assert.notDeepEqual(german, english);
        assert.deepEqual(unknown, own, 'a language the feed does not have is no language: the home’s');
        // A phrase said to a speaker carries no language of a window.
        assert.equal((await home.call('voiceCommand', { command: 'пауза' })).say, '«Лента» сейчас не открыта на экране.');
        assert.match((await home.call('cancel', { tongue: 'de' })).say, new RegExp(inLanguage('de', 'Сейчас ничего не идёт.', 'Nothing is running now.')));
    } finally {
        await home.stop();
        rmSync(files, { recursive: true, force: true });
    }
});
