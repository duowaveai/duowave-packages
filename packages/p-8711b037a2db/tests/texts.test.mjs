// The stories and the rules that come by themselves (engine/texts.mjs): which copy is in force and when a new one takes its
// place. The gateway is a pretend one (home.mjs), the new copies are the app's own with something changed.
//
//   node --test tests/

import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { problems } from './copy.mjs';
import { pretendGateway, pretendHome } from './home.mjs';

const app = join(dirname(fileURLToPath(import.meta.url)), '..');
const work = mkdtempSync(join(tmpdir(), 'feed-texts-'));
/** What the pretend gateway answers about the texts; a test changes it. */
const content = {};
const gateway = await pretendGateway({ files: join(work, 'files'), content });
Object.assign(process.env, gateway.env);
after(() => {
    gateway.close();
    rmSync(work, { recursive: true, force: true });
});

const { SKILL, genreTitle, looks, newer, readSkill, scenes, skillFolder, storiesIn, storyIndex, useSkill } = await import('../engine/skill.mjs');
const { MOST_RULES, Texts, prove } = await import('../engine/texts.mjs');
const { system } = await import('../engine/writer.mjs');
const { LANGUAGES } = await import('../engine/i18n.mjs');

/** The version of the app's own copy; a folder being checked (FEED_SKILL) has none. */
const own = new Texts().version;
const next = own.replace(/\d+$/, (last) => Number(last) + 1);
const later = own.replace(/\d+$/, (last) => Number(last) + 2);

/** A version of the texts in a folder of its own, `change` given a way to rewrite its files; `{ version, dir }`. */
function texts(version, change = () => {}) {
    const dir = join(work, version);
    rmSync(dir, { recursive: true, force: true });
    cpSync(SKILL, dir, { recursive: true });
    change((name, edit) => {
        const file = join(dir, name);
        const value = JSON.parse(readFileSync(file, 'utf8'));
        edit(value);
        writeFileSync(file, JSON.stringify(value));
    });
    return { version, dir };
}
/** One story more, the first one under another name. */
const oneMore = (json) => {
    json('stories/index.json', (all) => all.stories.push({ ...all.stories[0], id: 'one-more' }));
    for (const lang of LANGUAGES) json(`stories/${lang}.json`, (all) => (all.stories['one-more'] = all.stories[storyIndex()[0].id]));
};
const says = (what) => Object.assign(content, { auto: true, version: null, dir: null, before: null }, what);

test('skill/ is the copy it says it is: the texts are changed in their own package', () => {
    assert.deepEqual(problems(), []);
});

test('a gateway that has nothing newer changes nothing', async () => {
    const mine = new Texts();
    says({});
    await mine.look();
    assert.deepEqual([mine.about(), mine.next, skillFolder()], [{ version: own, auto: true }, null, SKILL]);
    says(texts(own));
    await mine.look();
    assert.deepEqual([mine.next, skillFolder()], [null, SKILL], 'the same version is not read');
});

test('a newer copy waits while something is being made, then takes its place and stays when its folder goes', async () => {
    let busy = true;
    let told = 0;
    const mine = new Texts({ free: () => !busy, changed: () => (told += 1) });
    const count = storiesIn('en').length;
    const fresh = texts(next, oneMore);
    says(fresh);
    await mine.look();
    assert.deepEqual([mine.version, mine.next.version, skillFolder(), storiesIn('en').length], [own, next, SKILL, count], 'it is ready and waits');
    assert.equal(mine.take(), false);
    busy = false;
    told = 0;
    assert.equal(mine.take(), true);
    assert.deepEqual([mine.version, mine.next, told, storiesIn('en').length, storiesIn('ur').length], [next, null, 1, count + 1, count + 1]);
    rmSync(fresh.dir, { recursive: true });
    assert.ok(storiesIn('de').length === count + 1 && genreTitle('comedy', 'de') && Object.keys(scenes()).length, 'the gateway took the folder away: nothing is lost');
    assert.equal(mine.take(), false, 'once');
    useSkill();
    assert.equal(storiesIn('en').length, count);
});

test('a copy nothing can be made of is left aside, the one before it is taken, and it is not read again', async () => {
    const breaks = {
        'not JSON': ({ dir }) => writeFileSync(join(dir, 'stories', 'de.json'), '{ "stories": '),
        'a scene that is not there': ({ dir }) => rmSync(join(dir, 'scenes'), { recursive: true }),
        'a language without stories': ({ dir }) => writeFileSync(join(dir, 'stories', 'hi.json'), JSON.stringify({ genres: {}, notes: [], stories: {} })),
        'rules longer than the gateway takes': ({ dir }) => writeFileSync(join(dir, 'writing', 'rules.md'), 'a rule. '.repeat(MOST_RULES / 8)),
        'no rules': ({ dir }) => rmSync(join(dir, 'writing'), { recursive: true }),
        'nothing at all': ({ dir }) => rmSync(dir, { recursive: true }),
    };
    for (const [name, spoil] of Object.entries(breaks)) {
        const mine = new Texts();
        const [good, bad] = [texts(next, oneMore), texts(later)];
        spoil(bad);
        assert.throws(() => readSkill(bad.dir, prove), name);
        assert.equal(skillFolder(), SKILL, `${name}: it was never in force`);
        says({ ...bad, before: good });
        await mine.look();
        assert.deepEqual([mine.version, [...mine.poor]], [next, [later]], name);
        // Mended under the same number it would not be read: a mended one has a number of its own.
        await mine.look();
        assert.equal(mine.version, next, name);
        useSkill();
    }
});

test('what this version of the app cannot do yet is not offered', () => {
    const { dir } = texts(next, (json) => {
        json('stories/index.json', ({ stories }) => {
            stories[0].since = '99.0.0';
            stories[1].since = '0.1.0';
            // A look of a later version: the story goes on in those there are, and one that has none keeps out.
            stories[2].looks = ['hologram', ...stories[2].looks];
            stories[3].looks = ['hologram'];
        });
        json('looks/index.json', (all) => (all.looks.hologram = { ...Object.values(all.looks)[0] }));
    });
    const [first, second, third, fourth] = storyIndex();
    try {
        useSkill(readSkill(dir));
        const now = new Map(storyIndex().map((one) => [one.id, one]));
        assert.deepEqual([now.has(first.id), now.has(second.id), now.has(fourth.id)], [false, true, false]);
        assert.deepEqual(now.get(third.id).looks, third.looks);
        assert.ok(!looks().hologram && Object.keys(looks()).length);
    } finally {
        useSkill();
    }
});

test('versions are compared by their numbers', () => {
    assert.ok(newer('1.10.0', '1.9.9') > 0 && newer('1.2.3', '1.2.3') === 0 && newer('0.9.0', '1.0.0') < 0 && newer('1.0.1-rc.1', '1.0.0') > 0);
});

test('every language’s rules fit what the gateway takes', () => {
    for (const lang of LANGUAGES) assert.ok([...system(lang)].length <= MOST_RULES, lang);
    prove();
});

test('the app takes the newer stories by itself and says so to the page; a person may keep the ones there are', async () => {
    const brought = { ...texts(next, oneMore), auto: true, before: null };
    const home = await pretendHome({ app, files: join(work, 'home'), content: brought });
    const texts_ = async (wanted) => {
        for (let i = 0; i < 100; i++) {
            const { texts: now } = await home.call('status');
            if (wanted(now)) return now;
            await new Promise((resolve) => setTimeout(resolve, 50));
        }
        throw new Error('the new texts did not come');
    };
    try {
        const now = await texts_((one) => one.version === next);
        assert.deepEqual(now, { version: next, auto: true, stories: storiesIn('en').length + 1 });
        assert.equal((await home.call('configure', { renew: false })).texts.auto, false);
        assert.equal(brought.auto, false, 'the gateway keeps it');
    } finally {
        await home.stop();
    }
    // A gateway that brings no texts: there is nothing to switch.
    const old = await pretendHome({ app, files: join(work, 'old') });
    try {
        assert.deepEqual((await old.call('status')).texts, { version: own, auto: null, stories: storiesIn('en').length });
    } finally {
        await old.stop();
    }
});
