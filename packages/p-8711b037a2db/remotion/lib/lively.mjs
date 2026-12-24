// How the first shot of an episode moves.

/**
 * How close the first shot begins and ends. It moves, whatever its script says: a person decides in two seconds whether to
 * watch. It ends as close as it would have, and begins farther away. A script that moves enough by itself is left alone.
 *
 * @param {[number, number]} closeness from, to: 1 is the whole scene, more is closer
 * @param {number} push how many times closer it gets
 * @returns {[number, number]}
 */
export function lively([from, to], push = 1.35) {
    if (Math.max(from, to) / Math.min(from, to) >= 1.2) return [from, to];
    const near = Math.max(from, to, push);
    const far = Math.max(1, near / push);
    return to < from ? [near, far] : [far, near];
}
