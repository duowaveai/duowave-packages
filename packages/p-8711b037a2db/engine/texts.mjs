// The stories and the rules update by themselves: they are a package of their own, texts and nothing else, that the gateway
// brings with the app and keeps new (docs/plugins/AUTHORING.md of the gateway, the kind `content`). «Лента» tells by the
// newest it has: the gateway's, or the copy it came with (skill/, taken by tests/copy.mjs). A new one is looked at first, as
// a whole, and takes its place only between two works, so an episode is never made half by one and half by the other.

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { host, log } from './host.mjs';
import { LANGUAGES } from './i18n.mjs';
import { TRIALS } from './offer.mjs';
import { inventions } from './parts.mjs';
import { SKILL, forbiddenIn, isDeep, limits, looks, newer, readSkill, scenesFor, scriptOf, storiesIn, useSkill } from './skill.mjs';
import { system } from './writer.mjs';

/** The rules of writing go to the model as its instructions: the gateway takes no more characters than this. */
export const MOST_RULES = 20_000;
/** While somebody looks at the page, the gateway is asked again after so long; by itself, twice an hour. */
const ASK_AGAIN = 60_000;
const BY_ITSELF = 30 * 60_000;

/** The version of the copy the app came with. */
function ownVersion() {
    const file = join(SKILL, 'copy.json');
    return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')).version : '0.0.0';
}

/** Looks at the copy in force: can episodes be made of it, in every language? What stands in the way is thrown. */
export function prove() {
    const all = Object.keys(looks());
    if (all.every(isDeep)) throw new Error('no look that every computer draws');
    const rooms = Object.fromEntries(all.map((look) => [look, new Set(scenesFor(look).map((scene) => scene.id))]));
    for (const look of all) if (!rooms[look].size) throw new Error(`${look} has no scenes`);
    if (!limits().trial || !limits().card) throw new Error('no lengths of an episode');
    if (!inventions(20, 'a look').length) throw new Error('no parts for new stories');
    for (const lang of LANGUAGES) {
        const ours = storiesIn(lang).filter((story) => story.script);
        if (ours.length < TRIALS) throw new Error(`${lang}: only ${ours.length} stories with a text`);
        for (const story of ours) {
            const { data, lines } = scriptOf(story.id, lang);
            if (!lines.length) throw new Error(`${lang}: ${story.id} has no lines`);
            for (const { set } of data.shots) for (const look of story.looks) if (!rooms[look].has(set)) throw new Error(`${story.id}: ${look} has no scene ${set}`);
        }
        forbiddenIn('a word', lang);
        const rules = [...system(lang)].length;
        if (rules < 1000 || rules > MOST_RULES) throw new Error(`${lang}: the rules are ${rules} characters`);
    }
}

export class Texts {
    /** `free()`: nothing is being made of the texts now; `changed()`: what `about()` says is not the same any more. */
    constructor({ free = () => true, changed = () => {} } = {}) {
        Object.assign(this, { free, changed });
        /** The version in force. */
        this.version = ownVersion();
        /** A newer copy, read and looked at, that waits for its moment: `{ version, copy }`. */
        this.next = null;
        /** Whether new ones come by themselves; null: this gateway brings no texts. */
        this.auto = null;
        /** Versions nothing can be made of: they are not read again. */
        this.poor = new Set();
        this.askedAt = 0;
    }

    /** What the settings show. */
    about() {
        return { version: this.version, auto: this.auto };
    }

    /** Asks now and then by itself, for as long as the app runs. */
    begin() {
        void this.look();
        setInterval(() => void this.look(), BY_ITSELF).unref();
    }

    /** Somebody looks at the page: what they see of the texts is not older than a minute. */
    glance() {
        if (Date.now() - this.askedAt > ASK_AGAIN) void this.look();
    }

    /** Asks the gateway what it has; a newer copy that will do is made ready, and put in force when nothing is being made. */
    async look() {
        this.askedAt = Date.now();
        let answer;
        try {
            answer = await host('GET', '/api/v1/apps/host/content', undefined, AbortSignal.timeout(5000));
        } catch {
            // The gateway is busy or not there: what is in force stays.
            return;
        }
        const auto = answer.ok ? answer.body?.auto !== false : null;
        if (auto !== this.auto) {
            this.auto = auto;
            this.changed();
        }
        const there = answer.ok ? [answer.body, answer.body?.before].filter((one) => one?.version && one.dir) : [];
        for (const { version, dir } of there.sort((a, b) => newer(b.version, a.version))) {
            if (newer(version, (this.next ?? this).version) <= 0) break;
            if (this.poor.has(version)) continue;
            try {
                this.next = { version, copy: readSkill(dir, prove) };
                break;
            } catch (error) {
                this.poor.add(version);
                log('warn', `the texts ${version} are left aside, the ones before stay: ${error.message}`);
            }
        }
        this.take();
    }

    /** A copy that waits takes its place, unless something is being made by the one in force. True: it did. */
    take() {
        if (!this.next || !this.free()) return false;
        const { version, copy } = this.next;
        Object.assign(this, { version, next: null });
        useSkill(copy);
        log('info', `the stories and the rules are of version ${version} now`);
        this.changed();
        return true;
    }

    /** Whether new ones come by themselves, as a person wants it: the gateway keeps it. */
    async byThemselves(auto) {
        const answer = await host('PUT', '/api/v1/apps/host/content', { auto });
        if (!answer.ok) throw new Error(answer.body?.error ?? `content: HTTP ${answer.status}`);
        await this.look();
    }
}
