// What hands do with a film. Nothing here knows of the page: tests/player.test.mjs leads a pretend film by it.

/** A press as long as this is a hold and not a tap; a finger trembles by so many points, and wanders by so many while it holds. */
const HOLD_MS = 300;
const TREMBLE = 8;
const WANDER = 24;
/** A hold at a side plays this fast. */
export const FAST = 2;
/** What an arrow key leads by, in seconds. */
const STEP = 3;

export const filmTime = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

/**
 * What hands do with a film, the way people know it from short videos. A tap stops it and starts it. A press held at the
 * left or the right third plays it twice as fast until it is let go or led away. A finger led across the picture leads
 * through the film from where it was, a finger on the line below puts it where the finger is; the film waits meanwhile and
 * goes on after. A mouse does the same, and so do two fingers on a trackpad and the arrow keys. A finger led up or down
 * scrolls the page.
 *
 * `tell(mode, playing)` hears what goes on: "fast", "seek" or null. `used()` may take a tap for something else, a sound the
 * browser has kept back. The element may be given another film. Returns what takes the hands off.
 */
export function hands({ film, hand, line, rail, paint, used }, tell) {
  let mode = null; // what goes on: "fast", "seek" or null
  let press = null; // the finger that is down
  let roll = null; // two fingers on a trackpad: they have no "up", only silence
  let target = null; // where the film is being led to
  let rough = null; // the last place it was sent to roughly
  let skip = false; // the click at the end of a hold or of a drag is not a tap
  let frame = 0;

  const show = (next, playing) => {
    mode = next;
    tell(next, playing);
  };
  const length = () => (Number.isFinite(film.duration) ? film.duration : 0);
  const inside = (seconds) => Math.min(Math.max(seconds, 0), Math.max(0, length() - 0.05));
  const draw = () => paint(target ?? film.currentTime, length());
  const run = () => {
    cancelAnimationFrame(frame); // a film stopped and started within one frame is not drawn twice
    draw();
    frame = film.paused ? 0 : requestAnimationFrame(run);
  };
  const play = () => film.play().catch(() => tell(mode, !film.paused));

  // One place at a time: a finger gives more of them than the browser can find, the last one is what counts. Safari finds
  // the nearest whole picture five times as fast as the very one, and on a long way that is enough: there is one a second.
  const off = () => (target === null ? 0 : Math.abs(film.currentTime - target));
  const go = () => {
    if (off() > 1 && film.fastSeek && rough !== target) film.fastSeek((rough = target));
    else film.currentTime = target;
  };
  const lead = (seconds) => {
    target = inside(seconds);
    if (!film.seeking) go();
    draw();
  };
  const found = () => {
    if (off() > 0.01) go();
    draw();
  };
  const take = () => {
    // A film that has come to its end goes on too when it is led back.
    const was = !film.paused || film.ended;
    film.pause();
    show("seek");
    return was;
  };
  const leave = (was) => {
    if (off() > 0.01) film.currentTime = target;
    target = rough = null;
    if (was) play();
    show(null, was);
    draw();
  };
  const settle = () => {
    const { on, was, timer } = roll ?? {};
    clearTimeout(timer);
    roll = null;
    if (on) leave(was);
  };

  const hold = () => {
    // At its end a film has nothing to speed up, and a finger may be about to lead it back.
    if (press?.mode !== "wait" || !press.side || film.ended) return;
    press.mode = "fast";
    skip = true;
    press.was = !film.paused;
    film.playbackRate = FAST;
    // A phone lets a film with a sound start by a tap only: then there is nothing to speed up.
    if (film.paused) film.play().catch(() => press?.mode === "fast" && end({ pointerId: press.id }));
    show("fast", true);
  };
  const down = (event) => {
    if (press || event.button) return;
    settle();
    skip = false;
    film.preload = "auto";
    const on = event.currentTarget;
    const box = (on === line ? rail : on).getBoundingClientRect();
    press = { id: event.pointerId, on, x: event.clientX, y: event.clientY, left: box.left, width: box.width, mode: "wait" };
    try {
      on.setPointerCapture(event.pointerId);
    } catch {
      // the pointer is gone already
    }
    if (on === line) {
      press.mode = "seek";
      press.was = take();
      lead(((press.x - press.left) / press.width) * length());
      return;
    }
    const at = (press.x - press.left) / press.width;
    press.side = at < 1 / 3 || at > 2 / 3;
    press.timer = setTimeout(hold, HOLD_MS);
  };
  const move = (event) => {
    if (event.pointerId !== press?.id) return;
    const x = event.clientX - press.x;
    const y = event.clientY - press.y;
    if (press.mode === "seek") {
      lead(press.on === line ? ((event.clientX - press.left) / press.width) * length() : press.from + (x / press.width) * length());
      return;
    }
    // A finger laid at a side and led slowly has sped the film up on the way: from here on it leads.
    if (press.mode === "none" || Math.hypot(x, y) < (press.mode === "fast" ? WANDER : TREMBLE)) return;
    const across = Math.abs(x) > Math.abs(y);
    if (press.mode === "fast" && !across) return;
    clearTimeout(press.timer);
    skip = true;
    // Up or down is the page's: the browser scrolls it and takes the finger away.
    if (!across) return void (press.mode = "none");
    film.playbackRate = 1;
    const was = take();
    Object.assign(press, { mode: "seek", x: event.clientX, from: film.currentTime, was: press.was ?? was });
  };
  const end = (event) => {
    if (event.pointerId !== press?.id) return;
    const { mode, was, timer } = press;
    clearTimeout(timer);
    press = null;
    if (mode === "seek") leave(was);
    if (mode === "fast") {
      film.playbackRate = 1;
      if (!was) film.pause();
      show(null, was);
    }
  };
  const tap = (event) => {
    // A key has no hold and no drag before it.
    if (skip && event.detail) return void (skip = false);
    // Not every browser gives a pressed button the keys, and the arrows are to work after a tap.
    hand.focus({ preventScroll: true });
    if (used?.()) return;
    if (film.paused) play();
    else film.pause();
  };
  // While the finger speeds the film up or leads it the page under it stays.
  const still = (event) => {
    if ((press?.mode === "fast" || press?.mode === "seek") && event.cancelable) event.preventDefault();
  };
  const menu = (event) => press && event.preventDefault();

  const wheel = (event) => {
    if (press || (!roll?.on && Math.abs(event.deltaX) <= Math.abs(event.deltaY))) return;
    // Or the browser goes a page back.
    event.preventDefault();
    roll ??= { on: false, far: 0 };
    const x = event.deltaMode ? event.deltaX * 16 : event.deltaX;
    roll.far += x;
    clearTimeout(roll.timer);
    roll.timer = setTimeout(settle, 200);
    if (!roll.on) {
      if (Math.abs(roll.far) < TREMBLE) return;
      Object.assign(roll, { on: true, was: take() });
      target = film.currentTime;
    }
    // Fingers to the right lead forward, as they do on the picture.
    lead(target - (x / hand.clientWidth) * length());
  };
  const key = (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return; // the browser's own
    const by = { ArrowRight: STEP, ArrowLeft: -STEP }[event.key];
    const to = by ? film.currentTime + by : { Home: 0, End: length() }[event.key];
    if (event.key === " " && event.currentTarget === line) tap(event);
    else if (to === undefined) return;
    else film.currentTime = inside(to);
    event.preventDefault();
    draw();
  };

  const anew = () => {
    clearTimeout(press?.timer);
    clearTimeout(roll?.timer);
    press = roll = target = rough = null;
    skip = false;
    show(null, false);
    draw();
  };

  const own = [
    ...[hand, line].flatMap((on) => [
      [on, "pointerdown", down],
      [on, "pointermove", move],
      [on, "pointerup", end],
      [on, "pointercancel", end],
      [on, "lostpointercapture", end],
      [on, "touchmove", still, { passive: false }],
      [on, "contextmenu", menu],
      [on, "wheel", wheel, { passive: false }],
      [on, "keydown", key],
    ]),
    [hand, "click", tap],
    [film, "emptied", anew],
    [film, "seeked", found],
    [film, "play", run],
    [film, "timeupdate", draw],
    [film, "loadedmetadata", draw],
  ];
  for (const [on, name, act, options] of own) on.addEventListener(name, act, options);
  return () => {
    cancelAnimationFrame(frame);
    clearTimeout(press?.timer);
    clearTimeout(roll?.timer);
    for (const [on, name, act, options] of own) on.removeEventListener(name, act, options);
  };
}

