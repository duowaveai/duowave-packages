// The studio: one camera (shoot, voice again) and one desk for sending. Two lanes may be busy at once, on a lane there is
// one work. What the camera takes up next is said by the rules of queue.mjs, and it goes on by itself while there is
// something wanted. What a person asks for goes before a trial that is not nearly ready (tests/queue.test.mjs).

import { Cancelled, asTask, log } from './host.mjs';
import { L } from './i18n.mjs';
import { beginTrial, nextWork, putBack, takeUp } from './queue.mjs';
import { episodesOf, load, update } from './state.mjs';

/** A trial less ready than this, in percent, gives way to what a person has just asked for; one further on is finished. */
const GIVES_WAY = 60;

export class Studio {
    /**
     * `shoot(task, { series, wish, mode })` makes a film and answers with its episode's id; `deal()` puts stories on the
     * table and says whether there are any; `lang()` is the language stories are told in; `changed(what)` tells the
     * window to read again; `ready(done, about)` hears of every film that came by itself, and is not waited for;
     * `between()` is called while the camera is free, before the next work is chosen.
     */
    constructor({ shoot, deal = async () => false, lang = () => load().lang, changed = () => {}, ready = () => {}, between = () => {} }) {
        Object.assign(this, { shoot, deal, lang, changed, ready, between });
        this.lanes = { shoot: null, share: null };
        this.tasks = { shoot: null, share: null };
        this.left = { shoot: false, share: false };
        /** Why the work on the camera is being left, when it is not a person who stops it. */
        this.why = null;
        this.night = false;
        this.turning = null;
    }

    /** What goes on now, the camera first: for the words «снимается» and the card. */
    get running() {
        return this.lanes.shoot ?? this.lanes.share;
    }

    /**
     * A work on a lane as a task of the gateway: `{ task }`, or `{ busy, lane }` when the lane is taken, which is no error:
     * the window says what is going on. `about` goes along with the lane: what the work is of. `after` runs when the lane
     * is free and the task is closed.
     */
    async work(kind, title, text, job, { about = {}, after } = {}) {
        const lane = kind === 'share' ? 'share' : 'shoot';
        if (this.lanes[lane]) return { busy: this.lanes[lane].title, lane };
        // Taken at once, before the gateway has answered about the task: a second press in the same second finds it busy.
        this.lanes[lane] = { kind, title, task: null, lane, ...about };
        this.left[lane] = false;
        if (lane === 'shoot') this.why = null;
        const free = () => {
            this.lanes[lane] = null;
            this.tasks[lane] = null;
        };
        try {
            return await asTask(
                title,
                text,
                async (task) => {
                    this.lanes[lane] = { ...this.lanes[lane], task: task.id };
                    this.tasks[lane] = task;
                    if (this.left[lane]) task.stop();
                    this.changed('started');
                    try {
                        return await job(task);
                    } finally {
                        free();
                        this.changed('ended');
                    }
                },
                () => (after ? after() : lane === 'shoot' ? this.#next() : null),
            );
        } catch (error) {
            // The gateway did not take the task: the lane is free again.
            free();
            throw error;
        }
    }

    /** Leaves the work on a lane; one the gateway has not taken yet is left as soon as it does. */
    #leave(lane, why = null) {
        if (lane === 'shoot') this.why = why;
        this.left[lane] = true;
        this.tasks[lane]?.stop();
        return this.lanes[lane].title;
    }

    /** Stops what goes on: on `lane`, without it what the camera shoots, else what is being sent. Its title; null: nothing. */
    stop(lane) {
        const which = [lane, 'shoot', 'share'].find((one) => one && this.lanes[one]);
        return which ? this.#leave(which) : null;
    }

    /** The trial on the camera gives way, unless its film is nearly there. True: it does. */
    giveWay() {
        if (!this.lanes.shoot?.trial || this.tasks.shoot?.percent >= GIVES_WAY) return false;
        this.#leave('shoot', 'way');
        return true;
    }

    /**
     * What the camera shoots for this series is left, and it is no «Стоп» of a person: the choice it was written for has
     * changed, or the series is removed. While it is wanted it begins anew. False: the camera shoots something else.
     */
    letGo(series) {
        if (!series || this.lanes.shoot?.series !== series || this.lanes.shoot.kind !== 'shoot') return false;
        this.#leave('shoot', 'way');
        return true;
    }

    /**
     * Takes up what is next, if the camera is free: `{ task, series, n }` of what was begun, or null. `night`: what waits
     * for the night goes too, until there is nothing left of it.
     */
    turn({ night = false } = {}) {
        this.night ||= night;
        this.turning ??= this.#turn().finally(() => (this.turning = null));
        return this.turning;
    }

    /** After a work: the next one. The turn that began it may not be over yet, when it ended at once. */
    async #next() {
        await this.turning?.catch(() => {});
        await this.turn();
    }

    async #turn() {
        for (;;) {
            if (this.lanes.shoot) return null;
            this.between();
            const work = nextWork(load(), { night: this.night });
            if (!work) {
                this.night = false;
                return null;
            }
            if (work.kind === 'trial') {
                const there = await this.deal();
                // Choosing may take a while, the model writes new stories when ours have run out: look again what is wanted.
                if (this.lanes.shoot || nextWork(load(), { night: this.night })?.kind !== 'trial') continue;
                if (!there) {
                    update((state) => void (state.halted = { why: 'dry', at: new Date().toISOString() }));
                    this.changed('halted');
                    return null;
                }
            }
            const begun = this.#begin(work);
            if (begun) return begun;
        }
    }

    /** One work of the queue goes on the camera; null: what it was about is not there any more. */
    #begin(work) {
        const trial = work.kind === 'trial';
        const series = update((state) => {
            const own = trial ? beginTrial(state, this.lang()) : state.series.find((one) => one.id === work.series);
            if (own) takeUp(state, { ...work, series: own.id });
            return own;
        });
        if (!series) return null;
        const n = (episodesOf(load(), series.id).at(-1)?.n ?? 0) + 1;
        const about = { series: series.id, name: series.title, n, trial: trial ? series.trial : null, story: series.story, by: work.by ?? null };
        const title = L('«{title}», серия {n}', '“{title}”, episode {n}', { title: series.title, n });
        let done = null;
        const film = async (task) => {
            try {
                done = await this.shoot(task, { series: series.id, wish: work.wish, ...(trial ? { mode: 'data' } : {}) });
                update((state) => void (state.shooting = null));
                return done;
            } catch (error) {
                const why = this.why ?? (error instanceof Cancelled || task.cancelled ? 'stopped' : 'failed');
                update((state) => putBack(state, { why, text: why === 'failed' ? String(error?.message ?? error).slice(0, 400) : '' }));
                throw error;
            } finally {
                this.why = null;
            }
        };
        const tell = async () => this.ready(done, about);
        const after = async () => {
            if (done) tell().catch((error) => log('warn', `after a film: ${error.message}`));
            await this.#next();
        };
        return this.work('shoot', title, L('Пишу серию', 'Writing the episode'), film, { about, after }).then(
            (begun) => ({ ...begun, series: series.id, n }),
            (error) => {
                update((state) => putBack(state, { why: 'failed', text: String(error?.message ?? error).slice(0, 400) }));
                this.changed('halted');
                throw error;
            },
        );
    }
}
