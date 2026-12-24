// What hands do with a film in the window: a tap, a hold at a side, a finger across the picture and along the line, a
// trackpad, the keys. The film here is a pretend one of thirty seconds, two hundred points wide.
//
//   node --test tests/player.test.mjs

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { hands } from '../panel/hands.js';

globalThis.requestAnimationFrame = () => 1;
globalThis.cancelAnimationFrame = () => {};

const [WIDTH, LENGTH] = [200, 30];

class Film extends EventTarget {
    duration = LENGTH;
    paused = true;
    playbackRate = 1;
    seeking = false;
    sought = []; // every place it was sent to
    #at = 0;
    get currentTime() { return this.#at; }
    set currentTime(at) { this.#go(at, at); }
    get ended() { return this.#at >= LENGTH; }
    #go(at, asked) {
        this.#at = at;
        this.seeking = true;
        this.sought.push(asked);
    }
    /** As Safari does it: the nearest whole picture, there is one a second. */
    rough() { this.fastSeek = (at) => this.#go(Math.round(at), at); }
    found() {
        this.seeking = false;
        this.dispatchEvent(new Event('seeked'));
    }
    play() {
        this.paused = false;
        this.dispatchEvent(new Event('play'));
        return Promise.resolve();
    }
    pause() { this.paused = true; }
}

class Part extends EventTarget {
    clientWidth = WIDTH;
    getBoundingClientRect() { return { left: 0, top: 0, width: WIDTH, height: 356 }; }
    setPointerCapture() {}
    focus() {}
}

/** A film with hands on it, and what a person does to it. */
function put(t) {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const [film, hand, line, told] = [new Film(), new Part(), new Part(), []];
    const off = hands({ film, hand, line, rail: line, paint: () => {} }, (mode) => told.push(mode));
    const send = (on, type, more) => {
        const event = Object.assign(new Event(type, { cancelable: true }), { pointerId: 1, button: 0, detail: 1, ...more });
        on.dispatchEvent(event);
        return event.defaultPrevented;
    };
    const down = (x, y = 100, on = hand) => send(on, 'pointerdown', { clientX: x, clientY: y });
    const move = (x, y = 100, on = hand) => send(on, 'pointermove', { clientX: x, clientY: y });
    /** Let go: the browser sends a click after it, whatever was before. */
    const up = (on = hand) => {
        send(on, 'pointerup');
        send(on, 'click');
    };
    const wait = (ms) => t.mock.timers.tick(ms);
    return { film, hand, line, told, off, send, down, move, up, wait };
}

test('a tap starts a film and stops it, a long one in the middle too', (t) => {
    const { film, down, up, wait } = put(t);
    down(100), up();
    assert.equal(film.paused, false);
    down(100), wait(900);
    assert.equal(film.playbackRate, 1);
    up();
    assert.equal(film.paused, true);
});

test('held at a side it goes twice as fast until it is let go', (t) => {
    const { film, told, send, hand, down, move, up, wait } = put(t);
    film.play();
    for (const x of [10, 190]) {
        down(x), wait(299);
        assert.equal(film.playbackRate, 1);
        wait(1);
        assert.deepEqual([film.playbackRate, told.at(-1)], [2, 'fast']);
        // The finger may wander a little across and as it likes up and down: neither the film nor the page goes with it.
        move(x + 20), move(x - 40, 300);
        assert.equal(send(hand, 'touchmove'), true);
        assert.deepEqual([film.playbackRate, film.sought], [2, []]);
        up();
        assert.deepEqual([film.playbackRate, film.paused, told.at(-1)], [1, false, null]);
    }
    // One that stood goes while it is held and stands again.
    film.pause();
    down(190), wait(300);
    assert.deepEqual([film.playbackRate, film.paused], [2, false]);
    up();
    assert.deepEqual([film.playbackRate, film.paused], [1, true]);
});

test('a finger across the picture leads from where the film was, and the film goes on after', (t) => {
    const { film, told, down, move, up, wait } = put(t);
    film.play();
    film.currentTime = 10, film.found();
    down(150), move(155);
    assert.equal(film.paused, false, 'a finger trembles');
    move(140);
    assert.deepEqual([film.paused, told.at(-1)], [true, 'seek']);
    move(100), film.found();
    // Forty points of two hundred back: a fifth of the film.
    assert.equal(film.currentTime, 4);
    wait(1000);
    assert.equal(film.playbackRate, 1, 'a finger that leads does not speed up');
    up();
    assert.deepEqual([film.paused, film.currentTime, told.at(-1)], [false, 4, null]);
    // Not beyond either end; one that stood stands after.
    film.pause();
    down(150), move(140), move(-500), film.found();
    assert.equal(film.currentTime, 0);
    up();
    assert.equal(film.paused, true);
});

test('a finger laid at a side and led slowly speeds the film up first and leads it then', (t) => {
    const { film, told, down, move, up, wait } = put(t);
    for (const goes of [true, false]) {
        film.currentTime = 20, film.found();
        if (goes) film.play();
        else film.pause();
        down(190), move(186), wait(300), move(170);
        assert.deepEqual([film.playbackRate, told.at(-1)], [2, 'fast']);
        move(160);
        assert.deepEqual([film.playbackRate, film.paused, told.at(-1)], [1, true, 'seek']);
        move(60), film.found();
        assert.equal(film.currentTime, 5);
        up();
        assert.deepEqual([film.paused, film.playbackRate], [!goes, 1]);
    }
});

test('a finger up or down is for the page', (t) => {
    const { film, told, send, hand, down, move, wait } = put(t);
    film.play();
    down(190), move(192, 130);
    assert.equal(send(hand, 'touchmove'), false);
    wait(500), move(100, 140), send(hand, 'pointercancel');
    assert.deepEqual([film.paused, film.playbackRate, film.sought, told], [false, 1, [], []]);
});

test('on the line the film is where the finger is', (t) => {
    const { film, line, told, down, move, up } = put(t);
    down(50, 0, line);
    assert.deepEqual([film.currentTime, told.at(-1)], [7.5, 'seek']);
    film.found(), move(150, -80, line), film.found();
    assert.equal(film.currentTime, 22.5);
    up(line);
    assert.equal(film.paused, true);
});

test('a slow browser is sent to one place at a time, and to the last one in the end', (t) => {
    for (const rough of [false, true]) {
        const { film, down, move, up } = put(t);
        if (rough) film.rough();
        down(20), move(30);
        for (let x = 31; x <= 130; x++) move(x);
        assert.equal(film.sought.length, 1);
        while (film.seeking) film.found();
        assert.ok(film.sought.length <= 3, `sent to ${film.sought}`);
        assert.equal(film.currentTime, 15);
        up();
        assert.equal(film.currentTime, 15);
        t.mock.timers.reset();
    }
});

test('two fingers on a trackpad: across is for the film, up and down for the page', (t) => {
    const { film, hand, told, send, wait, down, up } = put(t);
    film.play();
    const roll = (deltaX, deltaY) => send(hand, 'wheel', { deltaX, deltaY });
    assert.equal(roll(1, 30), false);
    assert.deepEqual(told, []);
    // Fingers to the right give less than nothing, and lead forward. The browser is not to go a page back.
    assert.equal(roll(-10, 0), true);
    for (let i = 0; i < 9; i++) roll(-10, 2), film.found();
    assert.deepEqual([film.currentTime, film.paused, told.at(-1)], [15, true, 'seek']);
    wait(200);
    assert.deepEqual([film.paused, told.at(-1)], [false, null]);
    // A press ends it at once.
    roll(-10, 0), down(100);
    assert.equal(film.paused, false);
    up();
    assert.equal(film.paused, true);
});

test('the keys', (t) => {
    const { film, line, hand, send } = put(t);
    const key = (name, more) => {
        const kept = send(line, 'keydown', { key: name, ...more });
        film.found();
        return kept;
    };
    assert.equal(key('ArrowRight'), true);
    assert.equal(film.currentTime, 3);
    key('ArrowLeft'), key('ArrowLeft');
    assert.equal(film.currentTime, 0);
    key('End');
    assert.ok(film.currentTime > 29 && film.currentTime < LENGTH);
    key('Home'), key(' ');
    assert.deepEqual([film.currentTime, film.paused], [0, false]);
    // Alt and an arrow is a page back in the browser, Tab goes to the next button.
    assert.deepEqual([key('ArrowLeft', { altKey: true }), key('Tab')], [false, false]);
    // A key on the button is a click without a press.
    send(hand, 'click', { detail: 0 });
    assert.equal(film.paused, true);
});

test('led back from its end a film goes on, and hands taken off do nothing', (t) => {
    const { film, off, down, move, up, wait } = put(t);
    film.play();
    film.currentTime = LENGTH, film.found(), film.pause();
    // However long the finger waits at a side first: there is nothing left to speed up.
    down(150), wait(500), move(140), move(90), film.found(), up();
    assert.deepEqual([film.currentTime, film.paused, film.playbackRate], [22.5, false, 1]);
    down(190), off(), wait(500), move(20), up();
    assert.deepEqual([film.currentTime, film.paused, film.playbackRate], [22.5, false, 1]);
});
