// The page on a screen and what is said aloud (engine/remote.mjs).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { ORDERS, Remote, heard, openOf, orderOf } from '../engine/remote.mjs';

const app = join(dirname(fileURLToPath(import.meta.url)), '..');

function remote() {
    const clock = { ms: 1000 };
    return { one: new Remote({ now: () => clock.ms }), clock };
}

test('a page is there while it tells of itself, and is gone when it says so or falls silent', () => {
    const { one, clock } = remote();
    assert.equal(one.page, null);
    one.here({ page: 'a', film: 'x-01', plays: true });
    assert.equal(one.page.film, 'x-01');
    clock.ms += 40_000;
    assert.equal(one.page.film, 'x-01', 'it tells of itself every 20 s: one word may be lost');
    clock.ms += 10_000;
    assert.equal(one.page, null);
    one.here({ page: 'a', film: 'x-01' });
    one.here({ page: 'a', gone: true });
    assert.equal(one.page, null);
    one.here({ film: 'x-01' });
    one.here({ page: '../x', film: 'x-01' });
    one.here();
    assert.equal(one.page, null, 'a page without a name is no page');
});

test('of two pages it is the one that plays, else the one heard last', () => {
    const { one, clock } = remote();
    one.here({ page: 'phone', film: 'x-01', plays: true });
    clock.ms += 1000;
    one.here({ page: 'computer', film: 'x-02' });
    assert.equal(one.page.page, 'phone');
    one.here({ page: 'phone', film: 'x-01' });
    clock.ms += 1000;
    one.here({ page: 'computer', film: 'x-02' });
    assert.equal(one.page.page, 'computer');
});

test('a word goes to that page by its name', () => {
    const { one } = remote();
    assert.equal(one.word('pause'), null, 'nobody to tell');
    one.here({ page: 'a', film: 'x-01', plays: true });
    assert.equal(one.word('dance'), null);
    assert.equal(one.word('pause'), 'pause:a');
    assert.equal(one.page.plays, false, 'the next words know it before the page has told');
    one.here({ page: 'a', film: 'x-01', ended: true });
    assert.equal(one.word('again'), 'again:a');
    assert.deepEqual([one.page.plays, one.page.ended], [true, false]);
    for (const what of ORDERS) assert.match(one.word(what), /^[a-z]+:a$/, 'a name for the gateway and never a person’s words');
});

test('words to a film in Russian and in English', () => {
    const said = {
        pause: ['пауза', 'поставь на паузу', 'подожди', 'pause', 'pause it', 'wait'],
        stop: ['стоп', 'хватит', 'останови', 'stop'],
        next: ['дальше', 'следующая серия', 'включи следующую серию', 'покажи следующую', 'еще', 'next', 'the next one', 'show me the next episode'],
        back: ['назад', 'предыдущий ролик', 'вернись', 'go back', 'previous'],
        again: ['еще раз', 'покажи еще раз', 'сначала', 'повтори', 'again', 'play it again', 'from the beginning'],
        mute: ['без звука', 'выключи звук', 'turn the sound off', 'mute'],
        sound: ['включи звук', 'со звуком', 'turn on the sound', 'unmute it'],
        play: ['продолжай', 'играй', 'включи', 'play', 'continue'],
    };
    for (const [order, lines] of Object.entries(said)) for (const line of lines) assert.equal(orderOf(line), order, line);
    // They say something more, or something else: that is for the camera, the voices, the fork.
    for (const line of ['дальше но мрачнее', 'сними следующую серию', 'стоп съемка', 'отмена', 'вернись к маяку', 'включи сериал маяк', 'первый', 'нравится', 'другой голос волку', 'голос пониже', 'новая история про кота', 'память выключи', 'shoot the next episode', 'another voice', 'next but darker', 'link', ''])
        assert.equal(orderOf(line), null, line);
});

test('what is opened, by its name', () => {
    const named = (said) => openOf(said);
    assert.deepEqual(named('открой'), { verb: true, name: '' });
    assert.deepEqual(named('открой ленту'), { verb: true, name: '' });
    assert.deepEqual(named('покажи мне мои серии'), { verb: true, name: 'мои' });
    assert.deepEqual(named('открой настройки'), { verb: true, name: 'настройки' });
    assert.deepEqual(named('открой сериал маяк'), { verb: true, name: 'сериал маяк' });
    assert.deepEqual(named('мои серии'), { verb: false, name: 'мои' });
    assert.deepEqual(named('show me the lighthouse'), { verb: true, name: 'lighthouse' });
});

/** pause, next, back, again, without the sound, with it, go on; what shoots; the page itself; «my series»; the settings. */
const SAID = {
    de: ['pause', 'nächste folge', 'zurück', 'noch einmal', 'ton aus', 'mach den ton an', 'spiel weiter', 'dreh die nächste folge', 'öffne den feed', 'zeig meine serien', 'öffne die einstellungen'],
    es: ['pon pausa', 'el siguiente', 'el anterior', 'otra vez', 'quita el sonido', 'pon el sonido', 'reproduce', 'rueda el siguiente episodio', 'abre el feed', 'muestra mis series', 'abre los ajustes'],
    fr: ['mets en pause', 'le suivant', 'retour', 'encore une fois', 'coupe le son', 'remets le son', 'reprends', 'tourne l épisode suivant', 'ouvre le fil', 'montre mes séries', 'ouvre les réglages'],
    pt: ['pausa', 'o próximo', 'volta', 'de novo', 'sem som', 'liga o som', 'toca', 'grava o próximo episódio', 'abre o feed', 'mostra minhas séries', 'abre as configurações'],
    uk: ['постав на паузу', 'наступна серія', 'назад', 'ще раз', 'вимкни звук', 'увімкни звук', 'продовжуй', 'зніми наступну серію', 'відкрий стрічку', 'покажи мої серії', 'відкрий налаштування'],
    tr: ['duraklat', 'sonraki bölüm', 'önceki', 'bir daha', 'sesi kapat', 'sesi aç', 'oynat', 'sonraki bölümü çek', 'akışı göster', 'dizilerimi göster', 'ayarları aç'],
    bn: ['পজ করো', 'পরের এপিসোড', 'আগের এপিসোড', 'আবার', 'শব্দ বন্ধ করো', 'শব্দ চালু করো', 'চালাও', 'পরের এপিসোড শুট করো', 'ফিড দেখাও', 'আমার সিরিজ দেখাও', 'সেটিংস খোলো'],
    hi: ['पॉज़ करो', 'अगला एपिसोड', 'पिछला एपिसोड', 'फिर से', 'आवाज़ बंद करो', 'आवाज़ चालू करो', 'चलाओ', 'अगला एपिसोड शूट करो', 'फ़ीड खोलो', 'मेरी सीरीज दिखाओ', 'सेटिंग्स खोलो'],
    id: ['jeda', 'episode berikutnya', 'yang sebelumnya', 'sekali lagi', 'matikan suara', 'nyalakan suara', 'putar', 'rekam episode berikutnya', 'buka feed', 'tampilkan serial saya', 'buka pengaturan'],
    tl: ['i-pause', 'susunod na episode', 'bumalik', 'isa pa', 'patayin ang tunog', 'buksan ang tunog', 'i-play', 'kunan ang susunod na episode', 'ipakita ang feed', 'ipakita ang aking serye', 'buksan ang settings'],
    ur: ['پاز کرو', 'اگلی قسط', 'پچھلی قسط', 'دوبارہ', 'آواز بند کرو', 'آواز چالو کرو', 'چلاؤ', 'اگلی قسط بناؤ', 'فیڈ کھولو', 'میری سیریز دکھاؤ', 'سیٹنگز کھولو'],
    vi: ['tạm dừng', 'tập tiếp theo', 'tập trước', 'xem lại', 'tắt tiếng', 'bật tiếng', 'phát', 'quay tập tiếp theo', 'mở bảng tin', 'mở danh sách', 'mở cài đặt'],
};
test('the same in the twelve languages of lang/', () => {
    const plain = (text) => String(text).normalize('NFC').toLowerCase();
    for (const [lang, lines] of Object.entries(SAID)) {
        const file = JSON.parse(readFileSync(join(app, 'lang', lang, 'commands.json'), 'utf8'));
        const own = (key) => (file[key] ?? []).map(plain);
        const [pause, next, back, again, mute, sound, play, shoot, page, mine, settings] = lines.map(plain);
        const is = (line, order) => assert.equal(orderOf(line, own), order, `${lang}: ${line}`);
        is(pause, 'pause');
        is(next, 'next');
        is(back, 'back');
        is(again, 'again');
        is(mute, 'mute');
        is(sound, 'sound');
        assert.ok(['play', 'on'].includes(orderOf(play, own)), `${lang}: ${play}`);
        is(shoot, null);
        assert.deepEqual(openOf(page, own), { verb: true, name: '' }, `${lang}: ${page}`);
        const by = (line, ...keys) => {
            const { verb, name } = openOf(line, own);
            const words = name.split(' ');
            assert.ok(verb && name && heard(words, keys.flatMap(own)).size === words.length, `${lang}: ${line} → «${name}»`);
        };
        by(mine, 'mine', 'storyWords', 'series');
        by(settings, 'settings');
    }
});
