// People as data: a pose, clothes, hair, a face, and out come sheets with joints (body, head, arms, legs). A person is
// 1000 units high, feet at 0,0, up is minus. A scene places one by its feet and its height (geometry.mjs, sheetsOf).
//
// Some shapes say what they are (`as`: limb, shoe, hand, eye, white, pupil, brow): a look may draw them in its own way,
// as the cartoon of the thirties does. For the others they are shapes like any other.

import { smooth } from './lines.mjs';

const SKIN = ['warm', 0.78];

/** Angles in degrees from straight down: shoulder, elbow, hip, knee; + is forward (to the right). */
export const POSES = {
    stand: { arms: [[6, 4], [-6, -4]], legs: [[2, 0], [-3, 0]], lean: 0 },
    walk: { arms: [[24, 18], [-22, 10]], legs: [[20, -6], [-20, -14]], lean: 3 },
    sneak: { arms: [[52, 92], [30, 112]], legs: [[58, -70], [6, -58]], lean: 16 },
    reach: { arms: [[88, 6], [-8, -6]], legs: [[5, 0], [-6, 0]], lean: 4 },
    wave: { arms: [[152, 14], [-10, -6]], legs: [[3, 0], [-4, 0]], lean: 0 },
    hands: { arms: [[158, 10], [-158, -10]], legs: [[6, 0], [-7, 0]], lean: 0 },
    hold: { arms: [[34, 74], [22, 84]], legs: [[3, 0], [-4, 0]], lean: 0 },
    think: { arms: [[30, 132], [18, 78]], legs: [[4, 0], [-3, 0]], lean: 2 },
    hips: { arms: [[-34, 72], [34, -72]], legs: [[7, 0], [-8, 0]], lean: 0 },
    sit: { arms: [[30, 48], [24, 56]], legs: [[84, -84], [78, -80]], lean: 0, drop: 190 },
    kneel: { arms: [[46, 40], [30, 50]], legs: [[80, -88], [4, -92]], lean: 8, drop: 196 },
    run: { arms: [[58, 86], [-48, 70]], legs: [[48, -36], [-34, -62]], lean: 12 },
};

/** The same poses seen from the front: arms and legs mirror each other, a sitting person's thighs come towards us. */
const FRONT = {
    walk: { arms: [[14, -10], [-14, 10]], legs: [[8, -4], [-8, 4]] },
    hold: { arms: [[16, -112], [-16, 112]] },
    think: { arms: [[22, -150], [-14, 100]] },
    sneak: { arms: [[30, -128], [-30, 128]], legs: [[14, -10], [-14, 10]], lean: 0 },
    sit: { arms: [[14, -58], [-14, 58]], legs: [[34, -30], [-34, 30]], long: [70, 176], drop: 190 },
    kneel: { arms: [[16, -90], [-16, 90]], legs: [[34, -30], [-34, 30]], long: [70, 176], lean: 0, drop: 196 },
    run: { arms: [[40, -100], [-40, 100]], legs: [[16, -10], [-16, 10]], lean: 0 },
};
const poseOf = (p) => {
    const pose = POSES[p.pose ?? 'stand'];
    if (!pose) throw new Error(`no pose "${p.pose}"`);
    return p.look === 'side' ? pose : { ...pose, ...FRONT[p.pose] };
};

const at = (x, y, length, deg) => [x + Math.sin((deg * Math.PI) / 180) * length, y + Math.cos((deg * Math.PI) / 180) * length];

function limb(x, y, [a, b], [one, two]) {
    const mid = at(x, y, one, a);
    const end = at(mid[0], mid[1], two, a + b);
    return { mid, end, line: [[x, y], mid, end] };
}

const SKIRTS = {
    shirt: (w) => [[-w, -776], [w, -776], [w * 1.02, -600], [w * 0.96, -404], [-w * 0.96, -404], [-w * 1.02, -600]],
    robe: (w) => [[-w, -778], [w, -778], [w * 1.12, -560], [w * 1.42, -200], [-w * 1.42, -200], [-w * 1.12, -560]],
    coat: (w) => [[-w * 1.04, -780], [w * 1.04, -780], [w * 1.14, -560], [w * 1.5, -160], [-w * 1.5, -160], [-w * 1.14, -560]],
    dress: (w) => [[-w * 0.86, -776], [w * 0.86, -776], [w * 0.66, -570], [w * 1.62, -190], [-w * 1.62, -190], [-w * 0.66, -570]],
    apron: (w) => [[-w, -776], [w, -776], [w * 1.02, -600], [w * 1.22, -290], [-w * 1.22, -290], [-w * 1.02, -600]],
    cape: (w) => [[-w * 0.8, -792], [w * 0.8, -792], [w * 1.35, -520], [w * 1.8, -110], [-w * 1.8, -110], [-w * 1.35, -520]],
};

/**
 * A person's sheets. `look`: front, side, back. `top`: shirt, robe, coat, dress, apron, cape. `hair`: short, bun, long,
 * bob, curly, bald, beard. `hat`: cap, brim, hood, chef, helmet, crown, top. Colours are [family, tone]. `legs: false`:
 * the legs are behind something.
 */
export function person(p = {}) {
    const pose = poseOf(p);
    const ahead = p.look === 'side';
    const paint = { top: ['cool', 0.45], legs: ['cool', 0.22], hair: ['warm', 0.14], hat: ['accent', 0.45], shoes: ['grey', 0.08], skin: SKIN, belt: null, collar: null, ...(p.paint ?? {}) };
    const fill = ([c, t], more = {}) => ({ c, t, ...more });
    const wide = 112 * (p.wide ?? 1);
    const side = p.look === 'side';
    const back = p.look === 'back';
    const w = side ? wide * 0.8 : wide;
    const drop = pose.drop ?? 0;
    const top = p.top ?? 'shirt';
    if (!SKIRTS[top]) throw new Error(`no top "${top}"`);
    const long = top !== 'shirt';
    const y = (v) => v + drop;

    const hipY = y(-430);
    const legs = pose.legs.map((angles, i) => {
        const x = (i ? -1 : 1) * (side ? 14 : 44);
        const { mid, end } = limb(x, hipY, angles, pose.long ?? [202, 200]);
        const shoe = smooth([[end[0] - 30, end[1] - 26], [end[0] + 20, end[1] - 30], [end[0] + (ahead ? 84 : i ? 8 : 58), end[1] + 14], [end[0] + (ahead ? 74 : i ? 4 : 50), end[1] + 30], [end[0] - (ahead ? 34 : i ? 58 : 14), end[1] + 30]]);
        return {
            id: i ? 'legB' : 'legA',
            pivot: [x, hipY],
            items: [
                { line: [[x, hipY], mid, end], w: p.bare ? 52 : 80, ...fill(p.bare ? paint.skin : paint.legs), as: 'limb', via: [[x, hipY], mid, end] },
                ...(p.shorts ? [{ line: [[x, hipY], [x + (mid[0] - x) * 0.92, hipY + (mid[1] - hipY) * 0.92]], w: 92, ...fill(paint.legs) }] : []),
                { d: shoe, ...fill(paint.shoes), as: 'shoe', via: [end] },
            ],
        };
    });

    const lean = pose.lean;
    const tilt = ([px, py]) => {
        const a = (lean * Math.PI) / 180;
        const dy = py - hipY;
        return [px * Math.cos(a) - dy * Math.sin(a), hipY + px * Math.sin(a) + dy * Math.cos(a)];
    };
    const torso = SKIRTS[top](w).map(([px, py]) => tilt([px, long && drop ? Math.min(y(py), y(-300)) : y(py)]));
    const round = (list) => {
        const [a, b, c, d, e, f] = list;
        const m = (q, r, k) => [q[0] + (r[0] - q[0]) * k, q[1] + (r[1] - q[1]) * k];
        const s = (v) => `${v[0].toFixed(1)} ${v[1].toFixed(1)}`;
        return `M${s(m(a, b, 0.32))}L${s(m(a, b, 0.68))}Q${s(b)} ${s(m(b, c, 0.34))}L${s(c)}L${s(m(c, d, 0.94))}Q${s(d)} ${s(m(d, e, 0.08))}L${s(m(d, e, 0.92))}Q${s(e)} ${s(m(e, f, 0.06))}L${s(f)}L${s(m(f, a, 0.66))}Q${s(a)} ${s(m(a, b, 0.32))}Z`;
    };
    const neck = tilt([0, y(-776)]);
    const head = tilt([side ? 16 : 0, y(-874)]);
    const body = { id: 'body', pivot: [0, hipY], items: [{ line: [neck, [head[0], head[1] + 20]], w: 50, ...fill(paint.skin) }, { d: round(torso), ...fill(paint.top) }] };
    const belly = tilt([0, y(-550)]);
    if (top === 'robe' || paint.belt) body.items.push({ line: [tilt([-w * 1.08, y(-540)]), tilt([w * 1.08, y(-540)])], w: 26, ...fill(paint.belt ?? [paint.top[0], Math.max(0, paint.top[1] - 0.2)]) });
    if (top === 'apron') body.items.push({ poly: [tilt([-66, y(-712)]), tilt([66, y(-712)]), tilt([102, y(-310)]), tilt([-102, y(-310)])], ...fill(paint.belt ?? ['grey', 0.92]) });
    if ((top === 'coat' || top === 'robe') && !back && !side) body.items.push({ line: [tilt([0, y(-764)]), tilt([4, y(-220)])], w: 7, ...fill([paint.top[0], Math.max(0, paint.top[1] - 0.22)]) });
    if (paint.collar) body.items.push({ curve: [tilt([-62, y(-776)]), tilt([0, y(-738)]), tilt([62, y(-776)])], w: 34, ...fill(paint.collar) });
    if (p.badge) body.items.push({ circle: [...tilt([50, y(-676)]), 17], ...fill(p.badge) });
    if (p.bag) body.items.push({ line: [tilt([-w * 0.8, y(-764)]), tilt([w * 0.9, y(-480)])], w: 18, ...fill(p.bag) }, { d: smooth([[belly[0] + w * 0.5, belly[1] + 40], [belly[0] + w * 1.6, belly[1] + 48], [belly[0] + w * 1.6, belly[1] + 200], [belly[0] + w * 0.45, belly[1] + 196]]), ...fill(p.bag) });

    const arms = pose.arms.map((angles, i) => {
        const s = tilt([(i ? -1 : 1) * (side ? 6 : w * 0.86), y(-734)]);
        const { mid, end } = limb(s[0], s[1], angles, [152, 142]);
        const items = [
            { line: [s, mid, end], w: p.bareArms ? 40 : top === 'coat' ? 60 : 54, ...fill(p.bareArms ? paint.skin : [paint.top[0], Math.max(0, paint.top[1] - (i && side ? 0.1 : 0.04))]), as: 'limb', via: [s, mid, end] },
            { circle: [...at(end[0], end[1], 24, angles[0] + angles[1]), 27], ...fill(paint.skin), as: 'hand', via: [end], turn: angles[0] + angles[1] },
        ];
        return { id: i ? 'armB' : 'armA', pivot: s, items, end: at(end[0], end[1], 30, angles[0] + angles[1]) };
    });

    const face = headOf({ ...p, side, back }, head, paint, fill);
    const order = side ? [arms[1], legs[1], legs[0], body, face, arms[0]] : back ? [arms[0], arms[1], legs[1], legs[0], body, face] : [legs[1], legs[0], body, face, arms[1], arms[0]];
    // Behind a table, in a sidecar: a person without legs.
    if (p.legs === false) order.splice(0, order.length, ...order.filter((part) => !legs.includes(part)));
    if (p.top === 'cape') return [...(p.legs === false ? [] : [legs[1], legs[0]]), arms[0], arms[1], body, face].map(({ end, ...part }) => part);
    return order.map(({ end, ...part }) => part);
}

/** Where the hand is: a scene puts there a lamp, a letter, a cup. */
export function handOf(p, which = 0) {
    const pose = poseOf(p);
    const w = 112 * (p.wide ?? 1) * (p.look === 'side' ? 0.8 : 1);
    const { end } = limb((which ? -1 : 1) * (p.look === 'side' ? 6 : w * 0.86), -734 + (pose.drop ?? 0), pose.arms[which], [152, 142]);
    return end;
}

function headOf(p, [x, y], paint, fill) {
    const items = [];
    const R = p.child ? 124 : 96;
    const hair = p.hair ?? 'short';
    const add = (shape, color, more) => items.push({ ...shape, ...fill(color), ...more });
    const dark = [paint.hair[0], paint.hair[1]];
    if (hair === 'long') add({ blob: [[x - R * 1.04, y - 20], [x - R * 0.7, y - R * 1.12], [x + R * 0.5, y - R * 1.16], [x + R * 1.06, y - 24], [x + R * 1.18, y + R * 1.5], [x + R * 0.4, y + R * 1.9], [x - R * 0.5, y + R * 1.9], [x - R * 1.2, y + R * 1.5]] }, dark);
    if (hair === 'bun') add({ circle: [x - (p.side ? R * 0.62 : 0), y - R * 1.28, R * 0.46] }, dark);
    if (hair === 'bob') add({ blob: [[x - R * 1.12, y + R * 0.7], [x - R * 1.02, y - R * 0.6], [x, y - R * 1.2], [x + R * 1.02, y - R * 0.6], [x + R * 1.12, y + R * 0.7], [x + R * 0.6, y + R * 0.86], [x - R * 0.6, y + R * 0.86]] }, dark);
    if (hair === 'curly') for (const [dx, dy, r] of [[-0.86, -0.1, 0.44], [-0.72, -0.72, 0.5], [-0.1, -1.08, 0.54], [0.56, -0.86, 0.5], [0.9, -0.2, 0.44], [-0.9, 0.42, 0.34], [0.92, 0.36, 0.34]]) add({ circle: [x + dx * R, y + dy * R, r * R] }, dark);
    if (!p.back) {
        add({ ellipse: [x, y, R * 0.86, R] }, paint.skin);
        if (p.side) add({ blob: [[x + R * 0.7, y - 14], [x + R * 1.0, y + 4], [x + R * 0.98, y + 20], [x + R * 0.68, y + 24]] }, paint.skin);
        else {
            add({ circle: [x - R * 0.86, y + 6, 15] }, paint.skin);
            add({ circle: [x + R * 0.86, y + 6, 15] }, paint.skin);
        }
    } else add({ ellipse: [x, y, R * 0.9, R] }, hair === 'bald' ? paint.skin : dark);
    if (!p.back) {
        const cap = [[x - R * 0.94, y + 2], [x - R * 0.96, y - R * 0.62], [x - R * 0.3, y - R * 1.14], [x + R * 0.44, y - R * 1.1], [x + R * 0.95, y - R * 0.56], [x + R * 0.9, y - 6], [x + R * 0.66, y - R * 0.46], [x, y - R * 0.6], [x - R * 0.66, y - R * 0.42]];
        if (hair !== 'bald' && hair !== 'beard') add({ blob: cap }, dark);
        if (hair === 'beard') {
            add({ blob: cap }, dark);
            add({ blob: [[x - R * 0.84, y + 4], [x - R * 0.5, y + R * 0.4], [x + R * 0.1, y + R * 0.34], [x + R * 0.5, y + R * 0.4], [x + R * 0.84, y + 4], [x + R * 0.7, y + R * 1.0], [x, y + R * 1.5], [x - R * 0.7, y + R * 1.0]] }, dark);
        }
        const eye = ['grey', 0.04];
        const ex = p.side ? [x + R * 0.42] : [x - R * 0.34, x + R * 0.34];
        const mood = p.mood ?? 'calm';
        for (const [i, one] of ex.entries()) {
            const way = p.side ? 1 : i ? 1 : -1;
            if (mood === 'sleep' || mood === 'happy') add({ curve: [[one - 16, y + (mood === 'happy' ? 7 : 0)], [one, y + (mood === 'happy' ? -9 : 11)], [one + 16, y + (mood === 'happy' ? 7 : 0)]] }, eye, { w: 7 });
            else if (mood === 'wide') {
                add({ circle: [one, y - 2, 23] }, ['grey', 0.97], { as: 'white', via: [[one, y - 2]] });
                add({ circle: [one + 3, y, 10] }, eye, { as: 'pupil', via: [[one, y - 2]] });
            } else add({ ellipse: [one, y, 10, 14] }, eye, { as: 'eye', via: [[one, y]] });
            const lift = mood === 'wide' ? -18 : 0;
            const slope = mood === 'angry' ? 11 : mood === 'sad' ? -10 : 0;
            add({ line: [[one - 20, y - 34 + lift - slope * way], [one + 20, y - 34 + lift + slope * way]] }, dark, { w: 8, as: 'brow' });
        }
        const mx = p.side ? x + R * 0.46 : x;
        const my = y + R * 0.5;
        if (hair !== 'beard' || mood === 'wide') {
            if (mood === 'wide') add({ ellipse: [mx, my + 4, 13, 17] }, ['accent', 0.14]);
            else if (mood === 'happy') add({ curve: [[mx - 28, my - 6], [mx, my + 14], [mx + 28, my - 6]] }, ['accent', 0.2], { w: 8 });
            else add({ curve: [[mx - 18, my + (mood === 'sad' ? 8 : 0)], [mx, my + (mood === 'sad' ? -4 : 4)], [mx + 18, my + (mood === 'sad' ? 8 : 0)]] }, ['accent', 0.2], { w: 6 });
        }
        if (p.glasses) for (const one of ex) add({ d: `M${one - 30} ${y}a30 28 0 1 0 60 0a30 28 0 1 0 -60 0Z` }, ['grey', 0.1], { w: 6 });
        if (p.moustache) add({ blob: [[mx - 40, my - 2], [mx - 14, my - 20], [mx, my - 12], [mx + 14, my - 20], [mx + 40, my - 2], [mx + 12, my + 2], [mx - 12, my + 2]] }, dark);
    }
    const hat = p.hat;
    const c = paint.hat;
    const deep = [c[0], Math.max(0, c[1] - 0.2)];
    if (hat === 'cap') {
        add({ blob: [[x - R * 1.02, y - R * 0.34], [x - R * 0.9, y - R * 1.02], [x, y - R * 1.36], [x + R * 0.9, y - R * 1.02], [x + R * 1.02, y - R * 0.34], [x, y - R * 0.5]] }, c);
        if (!p.back) add({ blob: [[x + R * (p.side ? 0.1 : -0.8), y - R * 0.42], [x + R * (p.side ? 1.2 : 0.8), y - R * 0.5], [x + R * (p.side ? 1.72 : 0.72), y - R * 0.24], [x + R * (p.side ? 0.6 : -0.72), y - R * 0.24]] }, deep);
    }
    if (hat === 'brim' || hat === 'top') {
        const tall = hat === 'top' ? 2.1 : 1.42;
        add({ poly: [[x - R * 0.8, y - R * 0.46], [x - R * 0.7, y - R * tall], [x + R * 0.7, y - R * tall], [x + R * 0.8, y - R * 0.46]] }, c);
        add({ line: [[x - R * 0.8, y - R * 0.66], [x + R * 0.8, y - R * 0.66]] }, deep, { w: 22 });
        add({ ellipse: [x, y - R * 0.48, R * 1.5, R * 0.19] }, c);
    }
    if (hat === 'hood') {
        items.unshift({ blob: [[x - R * 1.3, y + R * 1.1], [x - R * 1.34, y - R * 0.3], [x - R * 0.5, y - R * 1.4], [x + R * 0.1, y - R * 1.62], [x + R * 0.6, y - R * 1.36], [x + R * 1.34, y - R * 0.3], [x + R * 1.3, y + R * 1.1], [x, y + R * 1.36]], ...fill(p.back ? c : deep) });
        if (!p.back) add({ d: `M${x - R * 1.24} ${y + R * 0.9}C${x - R * 1.5} ${y - R * 0.9} ${x - R * 0.5} ${y - R * 1.6} ${x} ${y - R * 1.6}C${x + R * 0.5} ${y - R * 1.6} ${x + R * 1.5} ${y - R * 0.9} ${x + R * 1.24} ${y + R * 0.9}C${x + R * 0.98} ${y + R * 0.3} ${x + R * 0.98} ${y - R * 0.7} ${x} ${y - R * 0.86}C${x - R * 0.98} ${y - R * 0.7} ${x - R * 0.98} ${y + R * 0.3} ${x - R * 1.24} ${y + R * 0.9}Z` }, c);
        else items.splice(1, items.length - 1);
    }
    if (hat === 'chef') {
        for (const [dx, dy, r] of [[-0.62, -1.62, 0.5], [0, -1.86, 0.6], [0.62, -1.62, 0.5]]) add({ circle: [x + dx * R, y + dy * R, r * R] }, c);
        add({ rect: [x - R * 0.82, y - R * 1.5, R * 1.64, R * 0.98, 8] }, c);
        add({ line: [[x - R * 0.82, y - R * 0.6], [x + R * 0.82, y - R * 0.6]] }, deep, { w: 14 });
    }
    if (hat === 'helmet') {
        add({ d: `M${x - R * 1.02} ${y - R * 0.1}C${x - R * 1.1} ${y - R * 1.5} ${x + R * 1.1} ${y - R * 1.5} ${x + R * 1.02} ${y - R * 0.1}L${x + R * 0.94} ${y + R * 0.8}L${x + R * 0.3} ${y + R * 1.1}L${x - R * 0.3} ${y + R * 1.1}L${x - R * 0.94} ${y + R * 0.8}Z` }, c);
        add({ rect: [x - R * 0.62, y - R * 0.16, R * 1.24, R * 0.2, 6] }, ['grey', 0.03]);
        add({ line: [[x, y - R * 1.16], [x, y - R * 1.66]] }, ['accent', 0.45], { w: 26 });
    }
    if (hat === 'crown') add({ poly: [[x - R * 0.8, y - R * 0.6], [x - R * 0.94, y - R * 1.5], [x - R * 0.44, y - R * 1.06], [x, y - R * 1.66], [x + R * 0.44, y - R * 1.06], [x + R * 0.94, y - R * 1.5], [x + R * 0.8, y - R * 0.6]] }, ['light', 0.6]);
    return { id: 'head', pivot: [x, y + R * 0.9], items };
}
