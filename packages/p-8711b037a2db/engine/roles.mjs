// A voice for everybody who speaks in a story. The record of the series (world.mjs) says who they are: a man or a woman,
// how old, of what temper. Every voice here is known by the skill (skill/voices/voices.json), by its card or by its sound
// (voice.mjs measures it once). The one that suits best reads; one voice can be several people (timbre.mjs), because most
// languages have one free voice. What the person chose is never changed by this code.

import { castVoice, sameVoice } from './cast.mjs';
import { L } from './i18n.mjs';
import { knownVoice, voiceName } from './skill.mjs';
import { TUNE, tuneOf } from './timbre.mjs';

/** What people of each kind sound like: how high the voice is, in hertz, and how large the body, against a grown man's. */
const BUILDS = {
    m: { child: [258, 0.78], young: [136, 0.97], grown: [112, 1], old: [103, 1.02] },
    f: { child: [268, 0.77], young: [222, 0.86], grown: [196, 0.88], old: [162, 0.9] },
};
const AGE = ['child', 'young', 'grown', 'old'];
/** How far a temper moves a voice, in semitones. */
const TEMPER = { calm: -0.5, warm: -0.5, merry: 1.5, lively: 1.5, brisk: 1, sly: 0.5, stern: -1.5, gruff: -2.5, cold: -1, proud: -1, timid: 2, sad: -1, dreamy: 0.5 };

const semitones = (one, other) => 12 * Math.log2(one / other);
const up = (steps) => 2 ** (steps / 12);
const clamp = (value, [low, high]) => Math.min(high, Math.max(low, value));

/**
 * How a voice sounds before anything is done to it: `{ f0, size, sex, age, temper }`. `heard` is what was measured
 * (`{ id: { f0 } }`). A voice nobody can say anything of has no `f0`.
 */
export function soundOf(voice, heard = {}) {
    const known = knownVoice(voice.id) ?? {};
    const f0 = heard[voice.id]?.f0;
    const sex = voice.sex ?? known.sex ?? (f0 >= 162 ? 'f' : f0 <= 150 ? 'm' : null);
    const age = voice.age ?? known.age ?? null;
    const [usual, size] = BUILDS[sex]?.[age ?? 'grown'] ?? [null, 0.94];
    return { f0: f0 ?? usual, size, sex, age, temper: known.temper ?? [] };
}

/** The same after its tune. */
const heardAs = (sound, tune) => ({ ...sound, f0: sound.f0 && sound.f0 * (tune?.pitch ?? 1), size: sound.size * (tune?.size ?? 1) });

/** How far two voices are for an ear, about in semitones: under 5 they are taken for one person. */
function apart(one, other) {
    const height = one.sound.f0 && other.sound.f0 ? Math.abs(semitones(one.sound.f0, other.sound.f0)) : 2;
    return (one.voice.id === other.voice.id ? 0 : 4) + height + 30 * Math.abs(Math.log(one.sound.size / other.sound.size));
}

/** What a person of the story should sound like by their card; nothing is known of them: null. */
function wanted(card) {
    const { sex, age, temper = [] } = card ?? {};
    if (!BUILDS[sex]) return null;
    const [f0, size] = BUILDS[sex][age ?? 'grown'];
    const moved = temper.reduce((sum, one) => sum + (TEMPER[one] ?? 0), 0);
    return { f0: f0 * up(clamp(moved, [-3, 3])), size };
}

/** The people one voice can be made into for this card, itself first. */
function tunes(sound, want) {
    if (!sound.f0) return [null];
    const steps = want ? [0, -2.5, 2.5, -5, 5, -8, 8] : [-3, 3, -5, 5, -7, 7];
    const out = steps.map((step) => {
        const pitch = (want ? want.f0 / sound.f0 : 1) * up(step);
        const size = (want ? want.size / sound.size : 1) * (1 - 0.012 * step);
        return tuneOf({ pitch: clamp(pitch, TUNE.pitch), size: clamp(size, TUNE.size) });
    });
    return [null, ...out.filter(Boolean)];
}

/**
 * Who could read a person of the story, the best first: `[{ voice, cost }]`. `others` are the voices they must not be
 * taken for: `[{ voice, weight }]`, the narrator among them. Of voices that sound alike only the best one is offered.
 */
export function suited(card, { voices, heard = {}, narrator = null, others = [] }) {
    const want = wanted(card);
    const around = [...(narrator ? [{ voice: narrator, weight: 1 }] : []), ...others].map(({ voice, weight = 1 }) => ({ voice, weight, sound: heardAs(soundOf(voice, heard), voice.tune) }));
    const all = [];
    for (const raw of voices) {
        const voice = castVoice(raw);
        const sound = soundOf(raw, heard);
        for (const tune of tunes(sound, want)) {
            const one = { voice: { ...voice, ...(tune && { tune }) }, sound: heardAs(sound, tune) };
            let cost = 0;
            // Not who is meant.
            if (want && one.sound.f0) cost += Math.max(0, Math.abs(semitones(one.sound.f0, want.f0)) - 1.5) + 12 * Math.abs(Math.log(one.sound.size / want.size));
            if (want && sound.sex !== card.sex) cost += 3;
            if (card?.age && sound.age) cost += 0.7 * Math.abs(AGE.indexOf(card.age) - AGE.indexOf(sound.age));
            cost -= 0.7 * (card?.temper ?? []).filter((some) => sound.temper.includes(some)).length;
            if (!sound.f0) cost += 2;
            // Farther from the voice as it was made: less natural.
            if (tune) cost += 0.3 * Math.abs(semitones(tune.pitch, 1)) + 6 * Math.abs(Math.log(tune.size));
            // Taken for somebody else.
            for (const other of around) cost += other.weight * (1.5 * Math.max(0, 5 - apart(one, other)) + (one.voice.id === other.voice.id ? 1 : 0));
            // A film nobody may publish because of one short part.
            if (narrator?.publish && !voice.publish) cost += 1.5;
            all.push({ ...one, cost });
        }
    }
    all.sort((a, b) => a.cost - b.cost);
    const out = [];
    for (const one of all) if (!out.some((some) => apart(some, one) < 3)) out.push(one);
    return out.map(({ voice, cost }) => ({ voice, cost }));
}

/**
 * The voices of an episode: everybody of `speakers` (who speaks most is first) gets one by their card and keeps it in the
 * next episodes. `cast` is the series' cast as this home can voice it now, `voices` are those who may read here. `fresh`
 * are the ones chosen now, to be kept; `second` is the voice of somebody without a name, over a radio or a phone, null when
 * there is nobody such. `stored` is the cast as the series keeps it, with what the person chose.
 */
export function castPeople({ speakers = [], nameless = false, people = [], cast, voices = [], heard = {}, stored = {} }) {
    const narrator = cast.narrator;
    const characters = {};
    const fresh = {};
    const able = voices.length ? voices : [narrator];
    // Those who have a voice already stay with it; one that cannot be told from the narrator is looked for anew.
    for (const name of speakers) {
        const own = cast.characters?.[name];
        if (own && (own.by === 'person' || !sameVoice(own, narrator))) characters[name] = castVoice(own);
    }
    const others = () => [
        ...Object.values(characters).map((voice) => ({ voice, weight: 1 })),
        // Who is not in this episode comes back in another one.
        ...Object.entries(cast.characters ?? {}).filter(([name]) => !speakers.includes(name)).map(([, voice]) => ({ voice, weight: 0.4 })),
    ];
    for (const name of speakers) {
        if (characters[name]) continue;
        const best = suited(people.find((one) => one.name === name), { voices: able, heard, narrator, others: others() })[0];
        characters[name] = best?.voice ?? narrator;
        // A person's own choice that cannot read today is not forgotten: it comes back with the voice.
        if (best && stored?.characters?.[name]?.by !== 'person') fresh[name] = best.voice;
    }
    const found = nameless && !stored?.second && suited(null, { voices: able, heard, narrator, others: others() })[0]?.voice;
    return { cast: { narrator, second: nameless ? found || cast.second : null, characters }, fresh };
}

/**
 * Who could be put instead of the voice a person has, up to `count`. Those who suit their card come first, then whoever
 * there is: a girl with a deep voice may be just what is wanted. Everyone goes by another name, or they could not be told
 * apart in a list, and every voice comes once before any of them comes again higher or lower.
 */
export function instead(card, now, { count = 3, ...rest }) {
    const names = new Set(now ? [voiceTitle(now)] : []);
    const seen = new Map();
    const found = [];
    for (const { voice } of [...suited(card, rest), ...(card ? suited(null, rest) : [])]) {
        if (names.has(voiceTitle(voice))) continue;
        names.add(voiceTitle(voice));
        const times = seen.get(voice.id) ?? 0;
        seen.set(voice.id, times + 1);
        found.push({ voice, times });
    }
    return found.sort((one, other) => one.times - other.times).slice(0, count).map(({ voice }) => voice);
}

/** A voice in words: its name and what was done to it. */
export function voiceTitle(voice) {
    const name = voiceName(voice);
    if (!voice?.tune) return name;
    const steps = semitones(voice.tune.pitch, 1) || -10 * Math.log(voice.tune.size);
    if (steps <= -4) return L('{voice}, намного ниже', '{voice}, much lower', { voice: name });
    if (steps <= -1.5) return L('{voice}, ниже', '{voice}, lower', { voice: name });
    if (steps < 0) return L('{voice}, чуть ниже', '{voice}, a little lower', { voice: name });
    if (steps < 1.5) return L('{voice}, чуть выше', '{voice}, a little higher', { voice: name });
    if (steps < 4) return L('{voice}, выше', '{voice}, higher', { voice: name });
    return L('{voice}, намного выше', '{voice}, much higher', { voice: name });
}

// ——— What is asked in words: «сделай сторожу голос постарше» ———

/** Another card by a word: the same person older, younger, a man, a woman, a child, or of another temper. */
const CHANGED = {
    older: (card) => ({ ...card, age: AGE[Math.min(3, AGE.indexOf(card.age ?? 'grown') + 1)] }),
    younger: (card) => ({ ...card, age: AGE[Math.max(0, AGE.indexOf(card.age ?? 'grown') - 1)] }),
    man: (card) => ({ ...card, sex: 'm', age: card.age === 'child' ? 'young' : card.age }),
    woman: (card) => ({ ...card, sex: 'f', age: card.age === 'child' ? 'young' : card.age }),
    child: (card) => ({ ...card, age: 'child' }),
    merrier: (card) => ({ ...card, temper: ['merry', 'lively'] }),
    calmer: (card) => ({ ...card, temper: ['calm', 'stern'] }),
    rougher: (card) => ({ ...card, temper: ['gruff'] }),
};
/** Where the voice goes when there is no such person near: `[semitones, how much larger the body]`. */
const MOVES = { older: [-2.5, 1.04], younger: [2.5, 0.95], man: [-6, 1.12], woman: [6, 0.9], child: [6, 0.86], merrier: [2, 0.98], calmer: [-2, 1.02], rougher: [-3, 1.05], lower: [-3, 1.04], higher: [3, 0.96] };
export const ASKS = Object.keys(MOVES);
/** What is asked for when there is too much of it: «слишком весёлый». */
export const OPPOSITE = { older: 'younger', younger: 'older', man: 'woman', woman: 'man', child: 'older', merrier: 'calmer', calmer: 'merrier', rougher: 'calmer', lower: 'higher', higher: 'lower' };

/**
 * The voice `now` made `ask` (older, lower, calmer…): another voice of this home when one suits as it is, else the same one
 * moved that way. Null when it is at the end of what a voice can do.
 */
export function moved(now, ask, { card = {}, voices, heard = {}, narrator, others = [] }) {
    const base = voices.find((one) => one.id === now.id) ?? now;
    const sound = soundOf(base, heard);
    const [steps, size] = MOVES[ask];
    const before = now.tune ?? { pitch: 1, size: 1 };
    const tune = tuneOf({ pitch: clamp(before.pitch * up(steps), TUNE.pitch), size: clamp(before.size * size, TUNE.size) });
    const same = { ...castVoice(now), tune };
    if (!tune) delete same.tune;
    const [was, is] = [heardAs(sound, now.tune), heardAs(sound, tune)];
    const goes = (one) => (sound.f0 ? (semitones(one.f0, was.f0) - 30 * Math.log(one.size / was.size)) * Math.sign(steps) : 0);
    const changed = CHANGED[ask]?.({ sex: was.sex ?? undefined, age: was.age ?? 'grown', ...card });
    const around = changed ? suited(changed, { voices: voices.filter((one) => one.id !== now.id), heard, narrator, others }) : [];
    // Another voice goes the way that was asked, is nobody else's here and is not farther from a person than this one.
    const natural = around.find(({ voice, cost }) => !voice.tune && cost < 4 && (!sound.f0 || goes(soundOf(voices.find((one) => one.id === voice.id), heard)) > 1.5));
    if (natural) return natural.voice;
    if (!sameVoice(same, now) && (!sound.f0 || goes(is) >= 1.5)) return same;
    return around[0]?.voice ?? null;
}
