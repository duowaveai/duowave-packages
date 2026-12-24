// The quick page. While a film is drawn nothing on the page moves by itself: every picture comes from the number of its
// frame. But three times a frame Remotion and React wait for the next tick of a screen that nobody looks at, 60 a
// second at best. A look with depth draws a frame in twenty milliseconds, so most of its time went into these waits.
// Here a tick comes at once. Only for films that ask for it (`quick` in the input), and only as the first import of the
// root: whoever keeps the old requestAnimationFrame before this line goes on waiting.

type Tick = { id: number; hops: number; run: FrameRequestCallback };

/** A film that asked for the quick page is being drawn: frame after frame, all by this page. */
export const QUICK = !!(window as unknown as { remotion_inputProps?: string }).remotion_inputProps?.includes('"quick":true');

if (QUICK) {
  let id = 0;
  const off = new Set<number>();
  const queue: Tick[] = [];
  const { port1, port2 } = new MessageChannel();
  port1.onmessage = () => {
    for (const one of queue.splice(0)) {
      if (off.delete(one.id)) continue;
      // Two turns of the page's own work first: what was asked for before the tick has to be done by then.
      if (one.hops > 0) {
        queue.push({ ...one, hops: one.hops - 1 });
        port2.postMessage(0);
      } else one.run(performance.now());
    }
  };
  window.requestAnimationFrame = (run) => {
    queue.push({ id: ++id, hops: 2, run });
    port2.postMessage(0);
    return id;
  };
  window.cancelAnimationFrame = (n) => {
    off.add(n);
  };
}
