// The record of a series: who is in it, what things there are and who has them, who knows what. It is kept as what each
// episode brought (series/<id>/world.json). What is true now is counted from that and never written down, so an episode
// made anew replaces its own part, and what does not fit together is found by code before the viewer finds it.
//
// The form of one episode's part is in skill/writing/format.md: `people`, `things`, `happened`. The one who tells the
// story, or the viewer when the story is told to them, is `hero`.

import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { seriesDir } from './state.mjs';

export const HERO = 'hero';
export const AGES = ['child', 'young', 'grown', 'old'];
/** How a person is, in words a voice can have too (cast.mjs). */
export const TEMPERS = ['calm', 'warm', 'merry', 'lively', 'brisk', 'sly', 'stern', 'gruff', 'cold', 'proud', 'timid', 'sad', 'dreamy'];
/** More people than this in one episode are not told apart by ear. */
export const SPEAK_MOST = 4;
const VERBS = ['takes', 'gives', 'uses', 'loses', 'breaks', 'goes', 'learns', 'tells', 'leaves', 'returns'];
const MOST = { people: 8, things: 10, happened: 24 };

const short = (value, most) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, most);
const list = (value) => (Array.isArray(value) ? value : value === undefined || value === null ? [] : [value]);
/** Words without signs and case, to compare names in any alphabet. */
export const flat = (text) => String(text ?? '').normalize('NFC').toLowerCase().replace(/ё/g, 'е').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();

/** Two forms of one word, «Марта» and «Марту»: only the last letters differ, no more than `most` of them. */
export function alike(one, other, most = 1) {
    let same = 0;
    while (same < one.length && one[same] === other[same]) same++;
    return one === other || (same >= 3 && one.length - same <= most && other.length - same <= most);
}

/** The name of the list that is meant: as it is written, else the only one that is a form of the same words. */
export function nameIn(names, said, most = 1) {
    const want = flat(said);
    if (!want) return null;
    const exact = names.find((one) => flat(one) === want);
    if (exact) return exact;
    const words = want.split(' ');
    const near = names.filter((one) => {
        const own = flat(one).split(' ');
        return own.length === words.length && own.every((word, i) => alike(word, words[i], most));
    });
    return near.length === 1 ? near[0] : null;
}

/** A person's card from an answer: only the marks we know, the rest is left out. */
export function personOf(raw) {
    const name = short(raw?.name, 40);
    if (!name) return null;
    const said = (value) => String(value ?? '').trim().toLowerCase();
    const sex = /^(f|female|woman|girl)$/.test(said(raw.sex)) ? 'f' : /^(m|male|man|boy)$/.test(said(raw.sex)) ? 'm' : null;
    const age = { adult: 'grown', teen: 'young', teenager: 'young', kid: 'child', elderly: 'old', aged: 'old' }[said(raw.age)] ?? (AGES.includes(said(raw.age)) ? said(raw.age) : null);
    const temper = (Array.isArray(raw.temper) ? raw.temper : String(raw.temper ?? '').split(/[,;]/)).map(said).filter((one) => TEMPERS.includes(one)).slice(0, 3);
    const [who, speaks] = [short(raw.who, 160), short(raw.speaks, 120)];
    return { name: flat(name) === HERO ? HERO : name, ...(who && { who }), ...(sex && { sex }), ...(age && { age }), ...(temper.length && { temper }), ...(speaks && { speaks }) };
}

// ——— What is true ———

const inLine = (event) => (event.at ? ` in line ${event.at}` : '');
const verbOf = (event) => VERBS.find((one) => event[one] !== undefined && event[one] !== null && event[one] !== false);

function person(state, name) {
    let one = state.people.find((some) => some.name === name);
    if (!one) state.people.push((one = { name }));
    return one;
}
/** The thing is with somebody or somewhere from now on; null: it is lost; undefined: nobody has said where it is. */
function put(state, what, where) {
    what.with = where;
    if (where === HERO) person(state, HERO);
}
/** A thing by its name; a new one is with `holder`. */
function thing(state, name, holder) {
    const known = nameIn(state.things.map((one) => one.name), name);
    let one = state.things.find((some) => some.name === known);
    if (!one) {
        state.things.push((one = { name }));
        put(state, one, holder);
    }
    return one;
}
/** A fact by its number in the record or by its words. */
const factOf = (state, said) => state.facts.find((one) => one.id === said || flat(one.text) === flat(said));

/** One event comes true in the state, or the answer says in words why it cannot. */
function happen(state, event, n) {
    if (event.count) {
        const known = state.counts.find((one) => flat(one.name) === flat(event.count));
        if (!known) state.counts.push({ name: event.count, is: event.is, ...(event.only && { only: event.only }) });
        else if ((known.only === 'up' && event.is < known.is) || (known.only === 'down' && event.is > known.is)) return `the count “${known.name}” goes from ${known.is} to ${event.is}${inLine(event)}, and it only goes ${known.only}`;
        else known.is = event.is;
        return null;
    }
    const verb = verbOf(event);
    const who = person(state, event.who);
    if (verb === 'returns') {
        delete who.left;
        return null;
    }
    if (who.left) return `“${who.name}” ${verb} something${inLine(event)}, but left the story for good in episode ${who.left}`;
    if (verb === 'leaves') who.left = n;
    else if (verb === 'goes') who.place = event.goes;
    else if (verb === 'learns' || verb === 'tells') {
        let fact = factOf(state, event[verb]);
        if (fact && verb === 'tells' && !fact.known.includes(who.name)) return `“${who.name}” tells “${fact.text}”${inLine(event)}, but does not know it: nobody has told them and they have not seen it`;
        if (!fact) state.facts.push((fact = { id: `f${state.facts.length + 1}`, text: event[verb], n, known: [] }));
        for (const name of [who.name, ...(verb === 'tells' ? list(event.to) : [])]) if (!fact.known.includes(name)) fact.known.push(name);
    } else {
        const what = thing(state, event[verb], who.name);
        const doing = `“${who.name}” ${verb} “${what.name}”${inLine(event)}`;
        if (what.broken) return `${doing}, but it was broken in episode ${what.broken}`;
        if (verb !== 'takes' && verb !== 'breaks') {
            if (what.with !== who.name && state.people.some((one) => one.name === what.with)) return `${doing}, but “${what.with}” has it`;
            if (what.with === null) return `${doing}, but it is lost: somebody has to find it first (\`takes\`)`;
        }
        if (verb === 'takes') put(state, what, who.name);
        else if (verb === 'gives') put(state, what, event.to ?? null);
        else if (verb === 'loses') put(state, what, null);
        else if (verb === 'breaks') what.broken = n;
    }
    return null;
}

/** The people and things an episode brings come into the state. A thing that is known moves only by an event. */
function meet(state, { n, people, things }) {
    for (const card of people ?? []) {
        const one = person(state, card.name);
        Object.assign(one, card, { since: one.since ?? n });
    }
    for (const one of things ?? []) thing(state, one.name, one.with);
}

/** What is true after the episodes of a record, before the episode `before`. */
export function truth(world, before = Infinity) {
    const state = { people: [], things: [], facts: [], counts: [] };
    for (const part of [...(world?.episodes ?? [])].sort((a, b) => a.n - b.n)) {
        if (part.n >= before) continue;
        meet(state, part);
        for (const event of part.happened ?? []) happen(state, event, part.n);
    }
    return state;
}

// ——— What an episode brings ———

/** Whether a line is wholly somebody's words: from quote to quote, in the quotes of any alphabet. */
const wordsOfSomebody = (text) => /^[«“„"”‹][^«“„"”»‹›]+[»”“"„›«][.!?…।۔]*$/u.test(text.trim());

const NARRATOR = /^(the )?(narrator|storyteller|author|рассказчик)$/i;

/**
 * The part of the record an episode brings, from an answer. `state` is what was true before it. `lines` are its lines:
 * the speakers get the names of their cards, the narrator and the one who tells the story none. `undone` are the lines
 * of the way that was wound back: what happened there did not happen. `aloud` are the lines in quotes that need nobody
 * named (heard over a radio). `problems` say what does not fit together, the rest of the part holds without it.
 */
export function recordOf(raw, { state, n, lines = [], undone = [], aloud = [] }) {
    const given = raw && typeof raw === 'object' ? raw : {};
    const problems = [];
    const now = structuredClone(state);
    const people = [...new Map(list(given.people).map(personOf).filter(Boolean).map((one) => [flat(one.name), one])).values()].slice(0, MOST.people);
    // Somebody who was here before keeps the name they had.
    for (const one of people) one.name = state.people.find((known) => flat(known.name) === flat(one.name))?.name ?? one.name;
    const names = () => [...new Set([HERO, ...now.people.map((one) => one.name), ...people.map((one) => one.name)])];
    const read = new Set(aloud);
    for (const line of lines.filter((one) => one.speaker)) {
        if (NARRATOR.test(line.speaker.trim())) {
            read.add(line.id);
            delete line.speaker;
            continue;
        }
        const name = nameIn(names(), line.speaker);
        if (name) line.speaker = name;
        else {
            problems.push(`“${line.speaker}” speaks in line ${line.id} and has no card in "record"."people"`);
            people.push({ name: line.speaker });
        }
        if (line.speaker === HERO) {
            read.add(line.id);
            delete line.speaker;
        }
    }
    const personOrPlace = (said) => nameIn(names(), said) ?? (short(said, 60) || undefined);
    const things = list(given.things)
        .map((one) => ({ name: short(typeof one === 'string' ? one : one?.name, 60), with: personOrPlace(one?.with) }))
        .filter((one) => one.name)
        .map(({ name, with: where }) => (where ? { name, with: where } : { name }))
        .slice(0, MOST.things);
    meet(now, { n, people, things });

    const order = new Map(lines.map((line, i) => [line.id, i]));
    const events = list(given.happened)
        .filter((one) => one && typeof one === 'object' && !undone.includes(one.at))
        .slice(0, MOST.happened)
        .flatMap((one) => {
            const at = order.has(one.at) ? { at: one.at } : {};
            if (one.count) {
                const is = Number(one.is);
                return Number.isFinite(is) ? [{ ...at, count: short(one.count, 40), is, ...(['up', 'down'].includes(one.only) && { only: one.only }) }] : [];
            }
            const verb = verbOf(one);
            const who = nameIn(names(), one.who);
            if (!verb || !who) return [];
            const what = ['leaves', 'returns'].includes(verb) ? true : short(one[verb], 160);
            // A number of a fact the record does not have says nothing.
            if (!what || (['learns', 'tells'].includes(verb) && /^f\d+$/.test(what) && !now.facts.some((fact) => fact.id === what))) return [];
            const to = verb === 'tells' ? list(one.to).map((name) => nameIn(names(), name)).filter(Boolean) : verb === 'gives' ? personOrPlace(list(one.to)[0]) : null;
            return [{ ...at, who, [verb]: what, ...(to?.length && { to }) }];
        });

    const happened = [];
    const come = (id) => {
        for (const event of events.filter((one) => one.at === id)) {
            const wrong = happen(now, event, n);
            if (wrong) problems.push(wrong);
            else happened.push(event);
        }
    };
    for (const line of lines) {
        const one = line.speaker && now.people.find((some) => some.name === line.speaker);
        if (one?.left) problems.push(`“${one.name}” speaks in line ${line.id}, but left the story for good in episode ${one.left}`);
        if (!line.speaker && !read.has(line.id) && wordsOfSomebody(line.text)) problems.push(`line ${line.id} is somebody's words in quotes: say whose in "speaker", or "narrator" if the narrator reads them from a paper`);
        come(line.id);
    }
    come(undefined);
    const speaking = new Set(lines.map((line) => line.speaker).filter(Boolean));
    if (speaking.size > SPEAK_MOST) problems.push(`${speaking.size} people speak, and more than ${SPEAK_MOST} in one episode are not told apart by ear`);
    return { record: { n, people, things, happened }, problems };
}

// ——— The record in words, for the one who writes the next episode ———

export function recordText(state) {
    const rows = state.people.map((one) => {
        const marks = [one.sex && { f: 'female', m: 'male' }[one.sex], one.age, ...(one.temper ?? [])].filter(Boolean).join(', ');
        const name = `- ${one.name}${marks ? ` (${marks})` : ''}`;
        if (one.left) return `${name}: left the story for good in episode ${one.left}.`;
        const has = state.things.filter((some) => some.with === one.name && !some.broken).map((some) => `“${some.name}”`);
        const knows = state.facts.filter((fact) => fact.known.includes(one.name)).map((fact) => fact.id);
        const said = [one.who, one.speaks && `speaks: ${one.speaks}`, one.place && `is: ${one.place}`, has.length && `has ${has.join(', ')}`, knows.length && `knows ${knows.join(', ')}`].filter(Boolean);
        return `${name}${said.length ? `: ${said.join('; ')}` : ''}.`;
    });
    const lying = state.things.filter((one) => one.broken || !state.people.some((some) => some.name === one.with));
    const things = lying.map((one) => `- “${one.name}”: ${one.broken ? `broken in episode ${one.broken}` : one.with === null ? 'lost' : (one.with ?? 'it was not said where')}.`);
    return [
        rows.length ? `People:\n${rows.join('\n')}` : '',
        things.length ? `Things nobody has with them:\n${things.join('\n')}` : '',
        state.facts.length ? `What is known:\n${state.facts.map((one) => `- ${one.id}: ${one.text} (episode ${one.n}).`).join('\n')}` : '',
        state.counts.length ? `Counts: ${state.counts.map((one) => `${one.name} ${one.is}`).join(', ')}.` : '',
    ]
        .filter(Boolean)
        .join('\n');
}

// ——— The file ———

const fileOf = (series) => join(seriesDir(series), 'world.json');

/** The record of a series; null when it has none yet (a series begun before the Feed kept one). */
export function readRecord(series) {
    try {
        const world = JSON.parse(readFileSync(fileOf(series), 'utf8'));
        return Array.isArray(world?.episodes) ? world : null;
    } catch {
        return null;
    }
}

/** Puts an episode's part into the record of its series; the part this episode had before goes. */
export function keepRecord(series, id, record) {
    const world = readRecord(series) ?? { v: 1, episodes: [] };
    world.episodes = [...world.episodes.filter((one) => one.n !== record.n), { ...record, id }].sort((a, b) => a.n - b.n);
    mkdirSync(seriesDir(series), { recursive: true });
    const file = fileOf(series);
    writeFileSync(`${file}.${process.pid}.tmp`, `${JSON.stringify(world, null, 1)}\n`);
    renameSync(`${file}.${process.pid}.tmp`, file);
    return world;
}
