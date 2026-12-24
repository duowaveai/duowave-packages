// Who reads an episode: only a voice that is on this computer and speaks the story's language, in every language alike.
//
//   node --test tests/

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { castAtHome, castOf, castText, sameKey, speaks, voiceLanguage, voicesText } from '../engine/cast.mjs';
import { LANGUAGES } from '../engine/i18n.mjs';
import { knownVoice, voiceName } from '../engine/skill.mjs';
import { blank } from '../engine/state.mjs';

const voice = (id, more = {}) => ({ id, kind: 'computer', title: id.split('/').pop(), license: 'CC0', publish: true, ...more });
const [denis, dmitri, irina] = ['piper/denis', 'piper/dmitri', 'piper/irina'].map((id) => voice(id));
const [alba, lessac, thorsten] = ['piper/en_GB-alba-medium', 'piper/en_US-lessac-medium', 'piper/de_DE-thorsten-medium'].map((id) => voice(id));
const rachel = voice('elevenlabs/rachel', { kind: 'elevenlabs', cloud: true, paid: true });
/** The cast of a series nobody has touched: the Feed's voice as it is before anything was chosen. */
const untouched = castOf({}, blank().voice);
const reads = (cast, lang, list) => {
    const at = castAtHome(cast, lang, list);
    return at.lacks ?? [at.cast.narrator.id, at.cast.second.id];
};

test('a voice says its language by its name, a cloud one speaks any', () => {
    assert.deepEqual([denis, alba, thorsten, voice('silero/xenia'), rachel, { id: 'me', kind: 'recording' }].map(voiceLanguage), ['ru', 'en', 'de', 'ru', null, null]);
    for (const lang of LANGUAGES) assert.equal(speaks(denis, lang), lang === 'ru', lang);
});

test('a gateway that calls a voice only by its name: the language comes from the list, or from the card', () => {
    const [short, card] = [(name) => voice(`piper/${name}`), (name, lang) => voice(`piper/${name}`, { lang })];
    assert.deepEqual(['alba', 'thorsten', 'siwis', 'faber', 'lada', 'fahrettin', 'google', 'nobody'].map((name) => voiceLanguage(short(name))), ['en', 'de', 'fr', 'pt', 'uk', 'tr', 'ru', 'ru']);
    assert.equal(voiceLanguage(card('google', 'bn')), 'bn', 'one name in several languages: the card says which');
    assert.equal(voiceLanguage(castOf({}, card('google', 'bn')).narrator), 'bn', 'and the cast remembers it');
    // The first on the list is not the one to read when it speaks another language.
    assert.deepEqual(reads(untouched, 'ru', [short('alba'), short('irina')]), ['piper/irina', 'piper/irina']);
    assert.deepEqual(reads(untouched, 'en', [short('irina'), short('alba')]), ['piper/alba', 'piper/alba']);
});

test('a voice is called by a name, not by its file', () => {
    // No gateway here, so the language of the home is the one of this computer: only names in Latin letters are looked at.
    assert.deepEqual(['piper/en_GB-alba-medium', 'piper/en_GB-northern_english_male-medium', 'piper/de_DE-eva_k-x_low'].map((id) => voiceName({ id })), ['Alba', 'Northern English Male', 'Eva K']);
    assert.equal(voiceName({ id: 'elevenlabs/21m00Tcm4TlvDq8ikWAM', kind: 'elevenlabs', title: 'Rachel - calm, young' }), 'Rachel');
    assert.equal(voiceName({ id: 'own', kind: 'recording', title: 'Your own voice' }), 'Your own voice');
    assert.equal(knownVoice('piper/ru_RU-irina-medium'), knownVoice('piper/irina'));
    assert.equal(knownVoice('piper/ru_RU-irina-medium').name.ru, 'Ирина');
});

test('a voice of another language never reads, whatever the language of the home', () => {
    for (const lang of LANGUAGES) {
        const other = lang === 'ru' ? alba : irina;
        assert.equal(reads(untouched, lang, [other]), 'language', lang);
        assert.equal(reads(untouched, lang, []), 'voice', lang);
    }
    assert.deepEqual(reads(untouched, 'en', [irina, alba]), [alba.id, alba.id]);
    assert.deepEqual(reads(untouched, 'de', [irina, alba, thorsten]), [thorsten.id, thorsten.id]);
});

test('a voice that is not on the computer gives way, one that is there stays', () => {
    assert.deepEqual(reads(untouched, 'ru', [dmitri, denis]), [denis.id, dmitri.id]);
    assert.deepEqual(reads(untouched, 'ru', [denis]), [denis.id, denis.id]);
    assert.deepEqual(reads(untouched, 'ru', [irina]), [irina.id, irina.id]);
    // Of two that can read, the one a film may be published with.
    assert.deepEqual(reads(untouched, 'en', [{ ...alba, publish: false }, lessac]), [lessac.id, lessac.id]);
});

test('the voice of a cloud reads when it was chosen, and is never taken on its own', () => {
    assert.deepEqual(reads(castOf({}, rachel), 'hi', [irina]), [rachel.id, rachel.id]);
    assert.equal(reads(untouched, 'hi', [irina, rachel]), 'language');
    assert.equal(reads(untouched, 'hi', [rachel]), 'voice');
});

test('characters who cannot read here are read by the narrator', () => {
    const cast = castOf({ cast: { narrator: alba, second: lessac, characters: { Ann: lessac, Boris: irina, Gone: voice('piper/en_US-gone-low') } } }, denis);
    const at = castAtHome(cast, 'en', [alba, lessac, irina]).cast;
    assert.deepEqual([at.narrator.id, at.second.id, Object.keys(at.characters)], [alba.id, lessac.id, ['Ann']]);
});

test('put in anew, a voice may have a file of another name: it is the same voice', () => {
    const [here, short] = [voice('piper/ru_RU-irina-medium'), { ...irina, tune: { pitch: 1.3, size: 0.9 }, by: 'person' }];
    const at = castAtHome(castOf({ cast: { narrator: irina, characters: { Anna: short } } }, denis), 'ru', [here, alba]).cast;
    assert.deepEqual([at.narrator.id, at.characters.Anna.id, at.characters.Anna.tune, at.characters.Anna.by], [here.id, here.id, short.tune, 'person']);
    // A film read by it sounds as it should, a higher voice is another one.
    assert.ok(sameKey('piper/irina + piper/irina@1.3/0.9', `${here.id} + ${here.id}@1.3/0.9`));
    assert.ok(!sameKey('piper/irina', `${here.id}@1.3/0.9`) && !sameKey(null, here.id));
    // Irina of another language or another program is somebody else.
    assert.equal(reads(castOf({}, irina), 'ru', [voice('silero/irina'), voice('piper/uk_UA-irina-low')])[0], 'silero/irina');
});

test('the gateway did not say what voices it has: only the language is looked at', () => {
    assert.deepEqual(reads(untouched, 'ru', null), [denis.id, dmitri.id]);
    assert.equal(reads(untouched, 'en', null), 'voice');
});

test('the model reads about voices in English, with the language of each', () => {
    const said = `${voicesText([irina, alba, { ...rachel, publish: false }])}\n${castText(castOf({ cast: { characters: { Ann: alba } } }, denis))}`;
    assert.ok(!/[а-яё]/i.test(said.replaceAll('Дмитрий', '').replaceAll('Денис', '')), said);
    assert.match(said, /- piper\/en_GB-alba-medium: en_GB-alba-medium \(en, on the computer, may be published\)/);
    assert.match(said, /- elevenlabs\/rachel: rachel \(elevenlabs, from a cloud, paid, for the person only\)/);
});
