// The last touch on an episode's sound: as loud as every platform wants (−14 LUFS), and no peak above the ceiling, so
// nothing crackles after the sound is packed. ffmpeg's loudnorm lets a sharp sound through on its first seconds, and
// Remotion's ffmpeg has no limiter at all, so both are counted here: the loudness by ITU-R BS.1770, the peak between
// the samples too.

export const CEILING = -2;
/** What the platforms ask of the packed sound: packing adds to the peaks, by how much is seen only afterwards. */
export const HIGHEST_PEAK = -1;

/** One second-order filter over the samples; the loudness is measured by an ear, not by a wire. */
function filtered(samples, [b0, b1, b2, a1, a2]) {
    const out = new Float64Array(samples.length);
    let [x1, x2, y1, y2] = [0, 0, 0, 0];
    for (let i = 0; i < samples.length; i++) {
        const x = samples[i];
        const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
        [x2, x1, y2, y1] = [x1, x, y1, y];
        out[i] = y;
    }
    return out;
}

/** The two filters of BS.1770 for this rate: the head in front of the ears, then no rumble. */
function ear(rate) {
    let k = Math.tan((Math.PI * 1681.974450955533) / rate);
    const [q, high] = [0.7071752369554196, 10 ** (3.999843853973347 / 20)];
    const middle = high ** 0.4996667741545416;
    let a0 = 1 + k / q + k * k;
    const head = [(high + (middle * k) / q + k * k) / a0, (2 * (k * k - high)) / a0, (high - (middle * k) / q + k * k) / a0, (2 * (k * k - 1)) / a0, (1 - k / q + k * k) / a0];
    k = Math.tan((Math.PI * 38.13547087602444) / rate);
    const low = 0.5003270373238773;
    a0 = 1 + k / low + k * k;
    return [head, [1, -2, 1, (2 * (k * k - 1)) / a0, (1 - k / low + k * k) / a0]];
}

/** Integrated loudness in LUFS: 0.4 s pieces every 0.1 s, the silent and the far quieter ones do not count. */
export function loudnessOf(channels, rate) {
    const [head, rumble] = ear(rate);
    const heard = channels.map((one) => filtered(filtered(one, head), rumble));
    const hop = Math.round(rate / 10);
    const tenths = Array.from({ length: Math.floor(channels[0].length / hop) }, (_, n) => {
        let sum = 0;
        for (const one of heard) for (let i = n * hop; i < (n + 1) * hop; i++) sum += one[i] * one[i];
        return sum;
    });
    const pieces = tenths.slice(3).map((_, i) => (tenths[i] + tenths[i + 1] + tenths[i + 2] + tenths[i + 3]) / (4 * hop));
    // Shorter than one piece (a word through the radio): the whole of it is the piece.
    if (!pieces.length) pieces.push(heard.reduce((sum, one) => sum + one.reduce((a, b) => a + b * b, 0), 0) / channels[0].length);
    const level = (power) => -0.691 + 10 * Math.log10(power);
    const mean = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0);
    const loud = pieces.filter((power) => level(power) > -70);
    const gate = level(mean(loud)) - 10;
    return level(mean(loud.filter((power) => level(power) > gate)));
}

/** Weights that give the value a quarter, a half and three quarters of the way to the next sample. */
const BETWEEN = [0.25, 0.5, 0.75].map((share) =>
    Array.from({ length: 12 }, (_, k) => {
        const x = k - 5 - share;
        return (Math.sin(Math.PI * x) / (Math.PI * x)) * (0.5 + 0.5 * Math.cos((Math.PI * x) / 6.5));
    }),
);

/** The highest point at each sample and on the way to the next one, over all channels. */
function heights(channels) {
    const n = channels[0].length;
    const out = new Float32Array(n);
    for (const one of channels) {
        for (let i = 0; i < n; i++) {
            let most = Math.abs(one[i]);
            // Between quiet samples nothing can stand out: only loud places are looked at closely.
            if (most > 0.3 || Math.abs(one[i + 1] ?? 0) > 0.3) {
                for (const weights of BETWEEN) {
                    let sum = 0;
                    for (let k = 0; k < 12; k++) sum += weights[k] * (one[i + k - 5] ?? 0);
                    most = Math.max(most, Math.abs(sum));
                }
            }
            if (most > out[i]) out[i] = most;
        }
    }
    return out;
}

/** The highest point of the sound in decibels of the full scale (dBTP). */
export const peakOf = (channels) => 20 * Math.log10(heights(channels).reduce((a, b) => Math.max(a, b), 0) || 1e-9);

/** The sound `k` times louder with nothing above the ceiling: 3 ms before a peak it goes down, 80 ms after it is back. */
function limited(channels, k, rate, ceiling) {
    const top = 10 ** (ceiling / 20);
    const loud = channels.map((one) => one.map((sample) => sample * k));
    const high = heights(loud);
    const n = high.length;
    const ahead = Math.round(rate * 0.003);
    const back = 1 - Math.exp(-1 / (rate * 0.08));
    // The least gain of the next `ahead` samples: a queue of candidates, each next one larger.
    const least = new Float32Array(n);
    const queue = [];
    let from = 0;
    for (let i = n - 1; i >= 0; i--) {
        const need = high[i] > top ? top / high[i] : 1;
        while (queue.length > from && queue.at(-1)[1] >= need) queue.pop();
        queue.push([i, need]);
        while (queue[from][0] > i + ahead) from++;
        least[i] = queue[from][1];
    }
    // Down at once, up slowly; the mean over the same time makes the way down a slope that ends right at the peak.
    const gain = new Float32Array(n);
    let now = 1;
    for (let i = 0; i < n; i++) gain[i] = now = Math.min(least[i], now + (1 - now) * back);
    let sum = (ahead + 1) * gain[0];
    for (let i = 0; i < n; i++) {
        sum += gain[i] - gain[Math.max(0, i - ahead - 1)];
        const g = Math.min(1, sum / (ahead + 1));
        for (const one of loud) one[i] *= g;
    }
    return loud;
}

/** The finished sound of an episode: `lufs` loud, no higher than `ceiling` dBTP. Silence stays silence. */
export function master(channels, rate, { lufs = -14, ceiling = CEILING } = {}) {
    const level = loudnessOf(channels, rate);
    if (!Number.isFinite(level)) return channels;
    // What is almost silent is not blown up into noise.
    let k = Math.min(20, 10 ** ((lufs - level) / 20));
    let out = channels;
    for (let pass = 0; pass < 4; pass++) {
        out = limited(channels, k, rate, ceiling);
        const off = lufs - loudnessOf(out, rate);
        if (Math.abs(off) < 0.1 || !Number.isFinite(off) || k >= 20) break;
        k = Math.min(20, k * 10 ** (off / 20));
    }
    return out;
}
