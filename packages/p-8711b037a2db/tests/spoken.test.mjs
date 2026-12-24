// What is said aloud and what comes of it: the phrases of a speaker, the tool of the model, the film on the open page. The
// app runs whole in a pretend home (home.mjs); the gateway's part, carrying `open` and `tell` to the screens, is not here.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { LANGUAGES, inLanguage } from '../engine/i18n.mjs';
import { pretendHome } from './home.mjs';

const app = join(dirname(fileURLToPath(import.meta.url)), '..');
const manifest = JSON.parse(readFileSync(join(app, 'manifest.json'), 'utf8'));

const episodeOf = (series, n, more = {}) => ({ id: `${series}-0${n}`, series, n, title: 'X', logline: 'x', look: 'glass', direction: 'mystery', file: `episodes/${series}-0${n}/episode.mp4`, builtAt: `2026-12-0${n}T00:00:00Z`, choice: { q: 'WHERE?', a: { title: 'Here' }, b: { title: 'There' } }, chosen: null, reasons: [], ...more });
/** Two series, «Alpha» of one film and «Beta» of two; the camera waits, so nothing is drawn here. */
const feed = (more = {}) => ({
    schema: 3, events: [], introduced: true, seed: 'x', current: 's0', halted: { why: 'stopped', at: '2026-12-01T00:00:00Z' },
    series: ['Alpha', 'Beta'].map((title, i) => ({ id: `s${i}`, title, pitch: '…', look: 'glass', direction: 'mystery', startedAt: '2026-12-01T00:00:00Z' })),
    episodes: [episodeOf('s0', 1), episodeOf('s1', 1), episodeOf('s1', 2)],
    ...more,
});
async function inHome(lang, state, use) {
    const files = mkdtempSync(join(tmpdir(), 'feed-spoken-'));
    writeFileSync(join(files, 'feed.json'), JSON.stringify({ lang, ...state }));
    const home = await pretendHome({ app, files, lang });
    try {
        await use(home, () => JSON.parse(readFileSync(join(files, 'feed.json'), 'utf8')));
    } finally {
        await home.stop();
        rmSync(files, { recursive: true, force: true });
    }
}

test('every phrase the spoken help names does what it says, in every language', async () => {
    const QUOTES = { ru: /«([^»]+)»/g, uk: /«([^»]+)»/g, es: /«([^»]+)»/g, fr: /«\u00a0([^»]+)\u00a0»/g, de: /„([^“]+)“/g, ur: /”([^“]+)“/g };
    // Twenty phrases after the name of the feed itself, in the same order in every language: what the first eleven do, and the last six.
    const DO = ['pause', 'next', 'back', 'again', 'mute', 'choose', 'choose', 'rate', 'rate'];
    await Promise.all(LANGUAGES.map((lang) => inHome(lang, feed(), async (home) => {
        const { say } = await home.call('voiceHelp');
        const phrases = [...say.matchAll(QUOTES[lang] ?? /“([^”]+)”/g)].map((one) => one[1]).slice(1);
        assert.equal(phrases.length, 21, `${lang}: ${phrases.join(' | ')}`);
        for (const [i, phrase] of phrases.entries()) {
            await home.call('here', { page: 'a', film: 's1-02', plays: true });
            const answer = await home.call('command', { text: phrase.replace('…', 'x') });
            const what = `${lang}: «${phrase}» → ${JSON.stringify(answer)}`;
            assert.notEqual(answer.did, 'wish', what);
            if (DO[i]) assert.equal(answer.tell?.replace(':a', '') ?? answer.did, DO[i], what);
            if (i === 11) assert.equal(answer.tell ?? answer.did, lang === 'pt' ? undefined : 'pause:a', what); // «cancelar» is for the camera
            if (i === 16) assert.deepEqual([answer.open?.tab, answer.open?.item], ['mine', undefined], what);
            if (i === 17) assert.equal(answer.open?.tab, 'settings', what);
            if (i >= 19) assert.equal(answer.did, 'share', what);
        }
    })));
});

test('words without a name are about the film before the person, not about the last one shot', async () => {
    await inHome('ru', feed(), async (home, state) => {
        const chosen = () => state().episodes.map((one) => one.chosen);
        await home.call('here', { page: 'a', film: 's1-02', plays: true });
        assert.equal((await home.call('voiceCommand', { command: 'первый' })).tell, 'look:a', 'the page shows the choice at once');
        await home.call('voiceCommand', { command: 'нравится' });
        assert.deepEqual(chosen(), [null, null, 'a']);
        assert.deepEqual(state().episodes.map((one) => one.rating ?? null), [null, null, 'like']);
        // An old film on the screen: its story went on, and no other one is chosen for instead.
        await home.call('here', { page: 'a', film: 's1-01', plays: true });
        assert.equal((await home.call('voiceCommand', { command: 'второй' })).say, 'История уже пошла дальше, выбор остаётся прежним.');
        assert.deepEqual(chosen(), [null, null, 'a']);
        // Nobody is before the page any more: the words are about the series that is watched, as they were.
        await home.call('here', { page: 'a', gone: true });
        assert.equal((await home.call('voiceCommand', { command: 'второй' })).tell, undefined);
        assert.deepEqual(chosen(), ['b', null, 'a']);
    });
});

test('what is said to a film: where it goes, and what is left for the camera', async () => {
    await inHome('en', feed(), async (home) => {
        const say = async (command) => home.call('voiceCommand', { command });
        // No page is open: a film cannot be stopped, but another one can be shot.
        assert.deepEqual(await say('pause'), { say: 'The Feed is not open on a screen now.' });
        assert.match((await say('next')).say, /^Choose first/);
        assert.equal((await say('stop')).say, 'Nothing is running now.');

        const here = (more) => home.call('here', { page: 'a', film: 's1-01', ...more });
        await here({ plays: true });
        assert.deepEqual(await say('stop'), { say: 'Paused.', tell: 'pause:a' });
        assert.equal((await say('stop')).say, 'Nothing is running now.', 'it stands already: «stop» is for the camera now');
        assert.equal((await say('continue')).tell, 'play:a');
        await here({ ended: true });
        assert.equal((await say('play')).tell, 'again:a', 'a film at its end begins anew');
        await here({ first: true, plays: true });
        assert.deepEqual(await say('back'), { say: 'This is the first video.' });
        assert.equal((await say('next')).tell, 'next:a');
        await here({ last: true, plays: true });
        assert.match((await say('next')).say, /^Choose first/, 'after the last film «next» is for the camera');
        await home.call('here', { page: 'a', last: true });
        assert.deepEqual(await say('again'), { say: 'There is no video on the screen now.' });
        assert.equal((await say('sound off')).tell, 'mute:a');
        assert.equal((await say('next but darker')).tell, undefined, 'a wish is never lost');
    });
});

test('the page is asked for by its places, and stays where it is when it is only called forward', async () => {
    await inHome('en', feed(), async (home) => {
        const open = async (command) => (await home.call('voiceCommand', { command })).open;
        assert.deepEqual(await home.call('voiceOpen'), { open: { say: 'Opening the Feed.' } });
        assert.deepEqual(await open('open Beta'), { tab: 'series', item: 's1', say: 'Opening “Beta”.' });
        assert.deepEqual(await open('show me my series'), { tab: 'mine', say: 'Opening your series.' });
        assert.deepEqual(await open('settings'), { tab: 'settings', say: 'Opening the Feed’s settings.' });
        assert.deepEqual((await home.call('voiceCommand', { command: 'watch Beta' })).open, { tab: 'series', item: 's1', say: 'Watching “Beta”.' });
        await home.call('here', { page: 'a', film: 's1-01' });
        assert.deepEqual(await open('open'), { tab: 'watch', item: 's1-01', say: 'Opening the Feed.' });
        await home.call('here', { page: 'a', film: 's1-01', series: 's1' });
        assert.deepEqual(await open('open'), { tab: 'series', item: 's1', say: 'Opening the Feed.' });
    });
});

test('«Turn on the feed»: what nobody has seen waits on the screen, and is told of where there is none', async () => {
    await inHome('en', feed(), async (home) => {
        assert.deepEqual(await home.call('voiceStart'), { say: 'New videos: 3. Open the Feed on a screen.', open: { say: 'Turning on the Feed.' } });
        assert.match((await home.call('whatsNew')).say, /^New videos: 3\. The last episode: “X”/);
        await home.call('here', { page: 'a', film: 's0-01' });
        assert.deepEqual(await home.call('voiceStart'), { say: 'Playing.', tell: 'play:a', did: 'film' });
    });
    const seen = feed({ episodes: [episodeOf('s0', 1, { signs: { seen: '2026-12-02' } })] });
    await inHome('en', seen, async (home) => {
        const answer = await home.call('voiceStart');
        assert.match(answer.say, /^Choose first/, 'nothing new: it goes on with the story');
        assert.equal(answer.open.say, 'Turning on the Feed.');
    });
});

test('the model’s tool does the same by its names', async () => {
    await inHome('en', feed(), async (home, state) => {
        const todo = (what, words) => home.call('toolDo', { what, words });
        assert.equal((await home.call('toolStatus')).onScreen, null);
        assert.equal((await todo('next')).say, 'The Feed is not open on a screen now.', 'nothing is shot by a word meant for a film');
        assert.equal((await todo('open')).open.say, 'Opening the Feed.');
        assert.equal((await todo('open', 'Beta')).open.item, 's1');
        assert.equal((await todo('open', 'my series')).open.tab, 'mine');
        assert.equal((await todo('open', 'Gamma')).say, 'There is no such series.');
        await home.call('here', { page: 'a', film: 's1-02', plays: true });
        assert.deepEqual((await home.call('toolStatus')).onScreen, { film: { id: 's1-02', title: 'X', n: 2 }, plays: true, fork: { question: 'WHERE?', first: 'Here', second: 'There' } });
        for (const what of ['pause', 'play', 'again', 'mute', 'sound', 'next', 'back']) assert.equal((await todo(what)).tell, `${what}:a`);
        assert.equal((await todo('second')).tell, 'look:a');
        assert.equal(state().episodes[2].chosen, 'b');
        await todo('dislike', 'too long and boring');
        assert.deepEqual([state().episodes[2].rating, state().episodes[2].reasons.length], ['dislike', 2]);
        assert.equal((await todo('wish', 'more rain')).did, 'wish');
        assert.equal(state().series[1].wish, 'more rain');
        assert.equal((await todo('stop')).tell, 'pause:a', 'the camera is at rest, so the film was meant');
        assert.equal((await todo('stop')).say, 'Nothing is running now.');
        assert.match((await todo('other', 'who reads')).say, /^There are no voices/);
        const names = manifest.contributes.tools.find((one) => one.name === 'feed_do').input.properties.what.enum;
        for (const what of names) assert.equal(typeof (await todo(what, 'x')).open?.say === 'string' || typeof (await todo(what, 'x')).say === 'string', true, what);
    });
});

test('every phrase and every tool of the manifest has its function', async () => {
    const { calls } = await import('../engine/server.mjs').catch(() => ({ calls: null }));
    const code = readFileSync(join(app, 'engine', 'server.mjs'), 'utf8');
    const { intents, tools, panel, schedules } = manifest.contributes;
    const names = [...intents, ...tools, ...schedules].map((one) => one.handler).concat(panel.calls);
    for (const name of names) assert.ok(calls?.[name] || new RegExp(`\\n    async ${name}\\(`).test(code), name);
    assert.equal(inLanguage('de', 'Пауза.', 'Paused.'), 'Pause.');
});
