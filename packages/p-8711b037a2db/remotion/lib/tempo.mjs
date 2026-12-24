// The tempo of the moods of the music: the engine writes the music by it (engine/music.mjs), a cartoon dances to it
// (scenes/SceneView.tsx). Beats a minute and beats in a bar.

export const TEMPO = {
    sneaky: [104, 4],
    tender: [72, 4],
    brave: [104, 4],
    cold: [84, 4],
    warm: [138, 3],
    strange: [92, 4],
    gentle: [82, 4],
    fairy: [108, 3],
    drift: [70, 4],
    dread: [60, 4],
    absurd: [124, 4],
    bright: [116, 4],
    stride: [126, 4],
};

/** How many bars fit into `seconds` and how long a beat then is: the tempo bends so that they end on a whole bar. */
export function pace(mood, seconds) {
    const [bpm, beats] = TEMPO[mood];
    const bars = Math.max(1, Math.round((seconds * bpm) / 60 / beats));
    const step = seconds / bars / beats;
    return { bars, beats, step, bpm: 60 / step, own: bpm };
}

/** Seconds of a beat of an episode's music: `cards` is when its fork comes, `total` its length. Without music: half a second. */
export const stepOf = (mood, cards, total) => (TEMPO[mood] ? pace(mood, Number.isFinite(cards) ? cards : total).step : 0.5);
