// One voice made into several: lower or higher, of a larger or a smaller body, and exactly as long, so the times of the
// words hold. Most languages have one free voice on a computer, and the people of a story should not all sound as one.
//
// The way is an old one (TD-PSOLA): the voice is cut at every beat of the vocal cords, the beats are put closer or
// farther apart (the pitch), and each is drawn wider or narrower (the size of the throat). Whatever has no beat, a hiss
// or a click, stays as it was. Here is also how high a voice is and how much it moves: a card of a voice says neither.

/** The beats looked for: from a low man to a child who shouts. */
const [LOWEST, HIGHEST] = [62, 520];
/** Farther than this a voice stops being a person's. */
export const TUNE = { pitch: [0.6, 1.6], size: [0.84, 1.18] };

const clamp = (value, [low, high]) => Math.min(high, Math.max(low, value));
const middle = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)] ?? 0;

/** What a voice is tuned by, within the limits; what changes nothing to the ear: null. */
export function tuneOf(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const [pitch, size] = ['pitch', 'size'].map((key) => Math.round(clamp(Number.isFinite(raw[key]) ? raw[key] : 1, TUNE[key]) * 100) / 100);
    return Math.abs(Math.log2(pitch)) < 0.04 && Math.abs(Math.log(size)) < 0.03 ? null : { pitch, size };
}

/** The low part of the sound at a rate where a beat is still seen well: looking for beats there is fast. */
function lowered(samples, rate) {
    const step = Math.max(1, Math.floor(rate / 6000));
    const k = Math.exp((-2 * Math.PI * 900) / rate);
    const out = new Float32Array(Math.floor(samples.length / step));
    let [a, b, c] = [0, 0, 0];
    for (let i = 0; i < out.length * step; i++) {
        a += (1 - k) * (samples[i] - a);
        b += (1 - k) * (a - b);
        c += (1 - k) * (b - c);
        if (i % step === 0) out[i / step] = c;
    }
    return { low: out, rate: rate / step };
}

/** How alike the sound is to itself `lag` later, around `at`: 1 the same, 0 nothing in common. */
function likeness(x, at, lag, width) {
    const from = Math.round(at - (width + lag) / 2);
    let [both, one, two] = [0, 0, 0];
    for (let i = Math.max(0, from); i < Math.min(from + width, x.length - lag); i++) {
        both += x[i] * x[i + lag];
        one += x[i] * x[i];
        two += x[i + lag] * x[i + lag];
    }
    return both / Math.sqrt(one * two + 1e-9);
}

const HOP = 0.005;

/**
 * The pitch every 5 ms in hertz, 0 where the voice has no beat. Each moment has a few guesses; the way through them that
 * jumps least wins, so a voice does not leap an octave for one moment.
 */
export function pitchOf(samples, rate) {
    const { low, rate: slow } = lowered(samples, rate);
    const [shortest, longest] = [Math.floor(slow / HIGHEST), Math.ceil(slow / LOWEST)];
    const width = Math.round(slow * 0.03);
    const count = Math.floor(samples.length / rate / HOP);
    const loudest = low.reduce((most, one) => Math.max(most, Math.abs(one)), 0);
    const rows = [];
    let before = null;
    for (let n = 0; n < count; n++) {
        const at = n * HOP * slow;
        let peak = 0;
        for (let i = Math.max(0, Math.round(at - width / 2)); i < Math.min(low.length, at + width / 2); i++) peak = Math.max(peak, Math.abs(low[i]));
        // No beat at all is a guess too: it costs as much as a poor one, and less where it is quiet.
        const guesses = [{ hertz: 0, cost: 0.55 - 0.5 * Math.max(0, 1 - peak / (loudest * 0.06 + 1e-9)) }];
        if (peak > loudest * 0.012 && peak > 1e-4) {
            const alike = new Float32Array(longest + 2);
            for (let lag = shortest - 1; lag <= longest + 1; lag++) alike[lag] = likeness(low, at, Math.max(1, lag), width);
            const tops = [];
            for (let lag = shortest; lag <= longest; lag++) {
                if (alike[lag] < 0.3 || alike[lag] < alike[lag - 1] || alike[lag] < alike[lag + 1]) continue;
                // The top of the curve lies between the samples.
                const bend = alike[lag - 1] - 2 * alike[lag] + alike[lag + 1];
                const off = bend ? (0.5 * (alike[lag - 1] - alike[lag + 1])) / bend : 0;
                tops.push({ hertz: slow / (lag + off), cost: 1 - alike[lag] + 0.12 * (lag / longest) });
            }
            guesses.push(...tops.sort((a, b) => a.cost - b.cost).slice(0, 5));
        }
        for (const one of guesses) {
            let best = [0, null];
            if (before) {
                best = [Infinity, null];
                for (const last of before) {
                    const jump = !one.hertz !== !last.hertz ? 0.14 : one.hertz ? 0.9 * Math.abs(Math.log2(one.hertz / last.hertz)) : 0;
                    if (last.sum + jump < best[0]) best = [last.sum + jump, last];
                }
            }
            one.sum = best[0] + one.cost;
            one.from = best[1];
        }
        rows.push(guesses);
        before = guesses;
    }
    const out = new Float32Array(count);
    let now = rows.at(-1)?.reduce((a, b) => (b.sum < a.sum ? b : a));
    for (let n = count - 1; n >= 0; n--) {
        out[n] = now.hertz;
        now = now.from;
    }
    return out;
}

/** What a voice is by its sound: the usual height in hertz and how far it moves around it, in semitones; no voice: null. */
export function measure(samples, rate) {
    const heard = pitchOf(samples, rate).filter((hertz) => hertz > 0);
    if (heard.length < 40) return null;
    const f0 = middle(heard);
    const apart = middle(heard.map((hertz) => Math.abs(12 * Math.log2(hertz / f0))));
    return { f0: Math.round(f0), swing: Math.round(apart * 20) / 10 };
}

/** The beats of the vocal cords, stretch by stretch: `[[place, …], …]` in samples. */
function beats(samples, rate, pitch) {
    const { low, rate: slow } = lowered(samples, rate);
    const step = rate / slow;
    const periodAt = (place) => slow / (pitch[Math.min(pitch.length - 1, Math.max(0, Math.round(place / slow / HOP)))] || Infinity);
    const stretches = [];
    for (let n = 0; n < pitch.length; n++) {
        if (!pitch[n]) continue;
        const from = n;
        while (n + 1 < pitch.length && pitch[n + 1]) n++;
        // A stretch of three beats is the least that can be moved apart.
        if ((n - from) * HOP * pitch[from] >= 3) stretches.push([from * HOP * slow, (n + 1) * HOP * slow]);
    }
    return stretches.map(([from, to]) => {
        const half = (from + to) / 2;
        const period = periodAt(half);
        let start = Math.round(half);
        for (let i = Math.round(half - period / 2); i < half + period / 2; i++) if (Math.abs(low[i] ?? 0) > Math.abs(low[start] ?? 0)) start = i;
        const places = [start];
        // From beat to beat both ways: the next one is where the sound is most like this one.
        for (const way of [1, -1]) {
            for (let at = start; ; ) {
                const about = periodAt(at + way * periodAt(at) * 0.5);
                if (!Number.isFinite(about)) break;
                const width = Math.round(about);
                let best = [-2, 0];
                const scores = new Map();
                const score = (lag) => {
                    if (!scores.has(lag)) scores.set(lag, likeness(low, at + (way * lag) / 2, lag, width));
                    return scores.get(lag);
                };
                for (let lag = Math.floor(about * 0.8); lag <= Math.ceil(about * 1.25); lag++) if (score(lag) > best[0]) best = [score(lag), lag];
                const lag = best[1];
                const bend = score(lag - 1) - 2 * score(lag) + score(lag + 1);
                const next = at + way * (lag + (bend < 0 ? clamp((0.5 * (score(lag - 1) - score(lag + 1))) / bend, [-0.5, 0.5]) : 0));
                if (next < from || next > to || lag < 2) break;
                if (way > 0) places.push(next);
                else places.unshift(next);
                at = next;
            }
        }
        return places.map((one) => one * step);
    }).filter((places) => places.length > 2);
}

/** The sound between its samples: a smooth curve through four of them. */
function between(x, at) {
    const i = Math.floor(at);
    const t = at - i;
    const [a, b, c, d] = [x[i - 1] ?? 0, x[i] ?? 0, x[i + 1] ?? 0, x[i + 2] ?? 0];
    return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
}

/**
 * The same words by another person: `pitch` 0.62 is that much lower, `size` 1.17 a body that much larger (its sounds are
 * darker). As long as before, sample by sample.
 */
export function tuned(samples, rate, { pitch = 1, size = 1 } = {}) {
    const stretches = beats(samples, rate, pitchOf(samples, rate));
    const out = Float32Array.from(samples);
    const window = (x) => 0.5 + 0.5 * Math.cos(Math.PI * Math.min(1, Math.abs(x)));
    for (const places of stretches) {
        const gap = (n) => places[Math.min(places.length - 1, n + 1)] - places[Math.min(places.length - 2, n)];
        const left = (n) => (n ? gap(n - 1) : gap(0));
        const right = (n) => gap(Math.min(n, places.length - 2));
        // The beats are lifted out whole: together their windows are one, and at the ends they fade into what stays.
        places.forEach((place, n) => {
            for (let i = Math.max(0, Math.ceil(place - left(n))); i < Math.min(out.length, place + right(n)); i++) {
                out[i] -= samples[i] * window((i - place) / (i < place ? left(n) : right(n)));
            }
        });
        // And put back closer or farther apart, each one drawn wider for a larger body.
        let n = 0;
        for (let at = places[0]; at <= places.at(-1); ) {
            while (n < places.length - 1 && places[n + 1] - at < at - places[n]) n++;
            const [before, after] = [left(n) * size, right(n) * size];
            // As loud as it was: fewer beats a second are fewer sounds, a wider beat is a longer one.
            const loud = 1 / Math.sqrt(pitch * size);
            for (let i = Math.max(0, Math.ceil(at - before)); i < Math.min(out.length, at + after); i++) {
                out[i] += loud * between(samples, places[n] + (i - at) / size) * window((i - at) / (i < at ? before : after));
            }
            at += right(n) / pitch;
        }
    }
    return out;
}
