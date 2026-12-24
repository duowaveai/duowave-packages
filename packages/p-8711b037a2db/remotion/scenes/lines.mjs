// Lines and chance: what both the scenes and the people are made from.

const round = (n) => Math.round(n * 10) / 10;

/** Numbers that repeat from one drawing to the next. */
export function rng(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/** A smooth line through points (Catmull-Rom as cubic curves). */
export function smooth(points, closed = true) {
    const n = points.length;
    if (n < 3) return `M${points.map((p) => p.map(round).join(' ')).join('L')}`;
    const at = (i) => (closed ? points[(i + n) % n] : points[Math.max(0, Math.min(n - 1, i))]);
    let d = `M${round(points[0][0])} ${round(points[0][1])}`;
    for (let i = 0; i < (closed ? n : n - 1); i++) {
        const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
        d += `C${round(p1[0] + (p2[0] - p0[0]) / 6)} ${round(p1[1] + (p2[1] - p0[1]) / 6)} ${round(p2[0] - (p3[0] - p1[0]) / 6)} ${round(p2[1] - (p3[1] - p1[1]) / 6)} ${round(p2[0])} ${round(p2[1])}`;
    }
    return closed ? `${d}Z` : d;
}
