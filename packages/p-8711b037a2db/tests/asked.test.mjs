// What a person asks about voices in words is understood in every language of the home.
//
//   node --test tests/

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { askedOf, voiceWords } from '../engine/asked.mjs';
import { LANGUAGES } from '../engine/i18n.mjs';

const lang = (code) => join(dirname(fileURLToPath(import.meta.url)), '..', 'lang', code, 'commands.json');
const words = Object.fromEntries(LANGUAGES.map((code) => [code, voiceWords(code, ['ru', 'en'].includes(code) ? {} : JSON.parse(readFileSync(lang(code), 'utf8')))]));
const VOICES = [['Денис', 'denis'], ['Ирина', 'irina', 'ru_RU-irina-medium']];
const ask = (code, text, people) => {
    const found = askedOf(text, { words: words[code], people, voices: VOICES });
    return found && [found.do, found.ask ?? found.voice ?? null, found.role === undefined ? null : found.role];
};

/** The captain older; the narrator is too merry; Denis for the wolf; another voice for the girl; back; who; one; by roles; nobody of that name; a wish; a reason after the request; a person who reads in the story. */
const SAID = {
    ru: [['Капитан', 'Волк', 'Девочка'], 'Сделай Капитану голос постарше', 'У рассказчика слишком весёлый голос', 'Пусть Волка читает Денис', 'Дай Девочке другой голос', 'Верни прежние голоса', 'Кто читает эту серию?', 'Пусть всё читает один голос', 'Голоса по ролям', 'Сделай Боцману голос пониже', 'Пусть Волк найдёт друга', 'Сделай голос чуть ниже, а то страшно', 'Девочка весь день читает Волку письмо'],
    en: [['Captain', 'Wolf', 'Girl'], 'Make the Captain’s voice older', 'The narrator’s voice is too cheerful', 'Let Denis read the Wolf', 'Give the Girl another voice', 'Bring the previous voices back', 'Who reads this episode?', 'One voice for everything', 'Voices by role', 'Make the Boatswain’s voice lower', 'Let the Wolf find a friend', 'Make the voice a bit lower, it is scary', 'The Girl reads a letter to the Wolf all day'],
    de: [['Kapitän', 'Wolf', 'Mädchen'], 'Mach die Stimme vom Kapitän älter', 'Die Stimme des Erzählers ist zu fröhlich', 'Lass Denis den Wolf sprechen', 'Gib dem Mädchen eine andere Stimme', 'Hol die vorherigen Stimmen zurück', 'Wer liest diese Folge?', 'Nur eine Stimme für alles', 'Stimmen nach Rollen', 'Mach die Stimme vom Bootsmann tiefer', 'Der Wolf soll einen Freund finden', 'Mach die Stimme etwas tiefer, das ist gruselig', 'Das Mädchen liest dem Wolf den ganzen Tag einen Brief vor'],
    es: [['Capitán', 'Lobo', 'Niña'], 'Haz la voz del Capitán más vieja', 'La voz del narrador es demasiado alegre', 'Que Denis lea al Lobo', 'Dale otra voz a la Niña', 'Devuelve las voces anteriores', '¿Quién lee este episodio?', 'Una sola voz para todo', 'Voces por personajes', 'Haz más grave la voz del Contramaestre', 'Que el Lobo encuentre un amigo', 'Haz la voz un poco más grave, da miedo', 'La Niña le lee una carta al Lobo todo el día'],
    fr: [['Capitaine', 'Loup', 'Petite fille'], 'Fais une voix plus vieille au Capitaine', 'La voix du narrateur est trop joyeuse', 'Que Denis lise le Loup', 'Donne une autre voix à la Petite fille', 'Remets les voix comme avant', 'Qui lit cet épisode ?', 'Une seule voix pour tout', 'Des voix selon les rôles', 'Rends la voix du Bosco plus grave', 'Que le Loup trouve un ami', 'Rends la voix un peu plus grave, ça fait peur', 'La Petite fille lit une lettre au Loup toute la journée'],
    pt: [['Capitão', 'Lobo', 'Menina'], 'Faz a voz do Capitão mais velha', 'A voz do narrador é alegre demais', 'Deixa o Denis ler o Lobo', 'Dá outra voz à Menina', 'Traz de volta as vozes anteriores', 'Quem lê este episódio?', 'Uma só voz para tudo', 'Vozes por personagens', 'Faz a voz do Contramestre mais grave', 'Que o Lobo encontre um amigo', 'Faz a voz um pouco mais grave, dá medo', 'A Menina lê uma carta ao Lobo o dia todo'],
    uk: [['Капітан', 'Вовк', 'Дівчинка'], 'Зроби Капітану голос старшим', 'У оповідача занадто веселий голос', 'Нехай Вовка читає Денис', 'Дай Дівчинці інший голос', 'Поверни попередні голоси', 'Хто читає цю серію?', 'Один голос на все', 'Голоси за ролями', 'Зроби Боцману голос нижчим', 'Нехай Вовк знайде друга', 'Зроби голос трохи нижчим, бо страшно', 'Дівчинка весь день читає Вовку листа'],
    tr: [['Kaptan', 'Kurt', 'Kız'], 'Kaptan’ın sesi daha yaşlı olsun', 'Anlatıcının sesi fazla neşeli', 'Kurt’u Denis okusun', 'Kız’a başka bir ses ver', 'Önceki sesleri geri getir', 'Bu bölümü kim okuyor?', 'Her şey için tek ses', 'Rollere göre sesler', 'Lostromonun sesi daha kalın olsun', 'Kurt bir arkadaş bulsun', 'Sesi biraz daha kalın yap, korkutucu', 'Kız bütün gün Kurt’a mektup okuyor'],
    bn: [['ক্যাপ্টেন', 'নেকড়ে', 'মেয়েটা'], 'ক্যাপ্টেনের কণ্ঠ আরও বয়স্ক করো', 'কথকের কণ্ঠ বেশি হাসিখুশি', 'নেকড়ের কথা Denis পড়ুক', 'মেয়েটাকে অন্য কণ্ঠ দাও', 'আগের কণ্ঠ ফিরিয়ে দাও', 'এই পর্ব কে পড়ছে?', 'সবকিছুর জন্য একটাই কণ্ঠ', 'চরিত্র অনুযায়ী কণ্ঠ', 'নাবিকের কণ্ঠ আরও ভারী করো', 'নেকড়ে একটা বন্ধু খুঁজে পাক', 'কণ্ঠ একটু ভারী করো, ভয় লাগছে', 'মেয়েটা সারাদিন নেকড়েকে চিঠি পড়ে শোনায়'],
    hi: [['कप्तान', 'भेड़िया', 'लड़की'], 'कप्तान की आवाज़ बड़ी उम्र की करो', 'सूत्रधार की आवाज़ बहुत ज़्यादा खुश है', 'भेड़िया को Denis पढ़े', 'लड़की की आवाज़ बदल दो', 'पहले जैसी आवाज़ वापस लाओ', 'यह एपिसोड कौन पढ़ता है?', 'सब कुछ के लिए एक ही आवाज़', 'किरदारों के हिसाब से आवाज़', 'मल्लाह की आवाज़ और भारी करो', 'भेड़िया को एक दोस्त मिले', 'आवाज़ थोड़ी भारी करो, डर लगता है', 'लड़की पूरे दिन भेड़िया को चिट्ठी पढ़ती है'],
    id: [['Kapten', 'Serigala', 'Anak perempuan'], 'Buat suara Kapten lebih tua', 'Suara narator terlalu ceria', 'Biar Denis yang membaca Serigala', 'Ganti suara Anak perempuan', 'Kembalikan suara sebelumnya', 'Siapa yang membaca episode ini?', 'Satu suara untuk semua', 'Suara sesuai peran', 'Buat suara Mualim lebih rendah', 'Biar Serigala menemukan teman', 'Buat suaranya sedikit lebih rendah, seram', 'Anak perempuan membaca surat untuk Serigala sepanjang hari'],
    tl: [['Kapitan', 'Lobo', 'Batang babae'], 'Gawing mas matanda ang boses ng Kapitan', 'Masyadong masaya ang boses ng narrator', 'Si Denis ang magbabasa ng Lobo', 'Bigyan ng ibang boses ang Batang babae', 'Ibalik ang dating boses', 'Sino ang nagbabasa ng yugtong ito?', 'Isang boses lang para sa lahat', 'Mga boses ayon sa papel', 'Gawing mas mababa ang boses ng Mandaragat', 'Makahanap sana ng kaibigan ang Lobo', 'Gawing mas mababa nang kaunti ang boses, nakakatakot', 'Buong araw binabasa ng Batang babae ang sulat sa Lobo'],
    ur: [['کپتان', 'بھیڑیا', 'بچی'], 'کپتان کی آواز بوڑھی کرو', 'راوی کی آواز بہت زیادہ خوش ہے', 'بھیڑیا کو Denis پڑھے', 'بچی کی آواز بدل دو', 'پہلے جیسی آواز واپس لاؤ', 'یہ قسط کون پڑھتا ہے؟', 'سب کے لیے ایک ہی آواز', 'کرداروں کے مطابق آواز', 'ملاح کی آواز اور بھاری کرو', 'بھیڑیا کو ایک دوست ملے', 'آواز تھوڑی بھاری کرو، ڈر لگتا ہے', 'بچی سارا دن بھیڑیا کو خط پڑھتی ہے'],
    vi: [['Thuyền trưởng', 'Sói', 'Cô bé'], 'Cho giọng Thuyền trưởng già hơn', 'Giọng người kể chuyện vui quá', 'Để Denis đọc Sói', 'Đổi giọng Cô bé', 'Trả lại giọng như cũ', 'Ai đọc tập này?', 'Một giọng cho tất cả', 'Giọng theo vai', 'Cho giọng Thủy thủ trầm hơn', 'Cho Sói tìm được một người bạn', 'Cho giọng trầm hơn một chút, sợ quá', 'Cô bé đọc thư cho Sói cả ngày'],
};

test('voices are asked about in every language', () => {
    assert.deepEqual(Object.keys(SAID).sort(), [...LANGUAGES].sort());
    for (const [code, [people, ...texts]] of Object.entries(SAID)) {
        const [captain, wolf, girl] = people.map((name) => `character:${name}`);
        const want = [['change', 'older', captain], ['change', 'calmer', 'narrator'], ['set', 0, wolf], ['other', null, girl], ['undo', null, null], ['who', null, null], ['single', null, null], ['roles', null, null], ['change', 'lower', null], null, ['change', 'lower', 'narrator'], null];
        texts.forEach((text, i) => assert.deepEqual(ask(code, text, people), want[i], `${code}: ${text}`));
    }
});

test('the words are there in every language, and none of them is a beginning of everything', () => {
    for (const code of LANGUAGES) {
        assert.deepEqual(Object.keys(words[code]).sort(), Object.keys(words.ru).sort(), code);
        for (const [key, stems] of Object.entries(words[code])) {
            assert.ok(stems.length, `${code}: ${key}`);
            if (key !== 'filler') for (const stem of stems) assert.ok(stem.trim().length >= 2, `${code}, ${key}: “${stem}”`);
        }
    }
});

test('what else is said about voices in Russian and English', () => {
    const people = ['Волк', 'Девочка', 'Дядя Коля'];
    const ru = (text) => ask('ru', text, people);
    assert.deepEqual(ru('голос Денис'), ['set', 0, 'narrator']);
    assert.deepEqual(ru('второй голос Ирина'), ['set', 1, 'second']);
    assert.deepEqual(ru('голос рассказчика Денис'), ['set', 0, 'narrator']);
    assert.deepEqual(ru('голос Дяди Коли Ирина'), ['set', 1, 'character:Дядя Коля']);
    assert.deepEqual(ru('пусть Дядя Коля говорит басом'), ['change', 'lower', 'character:Дядя Коля']);
    assert.deepEqual(ru('смени голос'), ['other', null, 'narrator']);
    assert.deepEqual(ru('Волку женский голос'), ['change', 'woman', 'character:Волк']);
    assert.deepEqual(ru('у Девочки слишком тонкий, сделай голос ниже'), ['change', 'lower', 'character:Девочка']);
    assert.deepEqual(ru('у Девочки голос слишком низкий'), ['change', 'higher', 'character:Девочка']);
    assert.deepEqual(ru('пусть Волк говорит весь день'), null);
    assert.deepEqual(ru('пусть кто-то прочитает письмо'), null);
    assert.deepEqual(ru('верни как было'), ['undo', null, null]);
    assert.deepEqual(ru('верни кота в историю, он мне нравился'), null);
    assert.deepEqual(ru('голос Марина'), ['set', null, 'narrator']);
    assert.deepEqual(ru('пусть Волк говорит правду'), null);
    assert.deepEqual(ask('en', 'voice Denis', ['Wolf']), ['set', 0, 'narrator']);
    assert.deepEqual(ask('en', 'second voice Irina', ['Wolf']), ['set', 1, 'second']);
    assert.deepEqual(ask('en', 'the Wolf should sound like a man', ['Wolf']), ['change', 'man', 'character:Wolf']);
    assert.deepEqual(ask('en', 'change it back', ['Wolf']), ['undo', null, null]);
    assert.deepEqual(ask('en', 'let the Wolf say sorry', ['Wolf']), null);
});
