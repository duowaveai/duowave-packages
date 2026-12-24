// The browser for films of the looks with depth. A browser gives its page at most sixty pictures a second, also when no
// screen is there, and Remotion takes each frame of a film through several of them. `--disable-frame-rate-limit` lifts
// that: together with the quick page (remotion/lib/quick.ts) a lifelike room is drawn twice as fast, and every picture
// is the same (measured 23.12.2026). Remotion has no option for a flag of one's own, so it is added where the browser is
// started, and only while the browser is being opened here: flat looks gain nothing from it.

import { createRequire, syncBuiltinESMExports } from 'node:module';

const processes = createRequire(import.meta.url)('node:child_process');
const start = processes.spawn;
const quick = (file, args, ...rest) => start(file, /chrome-headless-shell/i.test(String(file)) ? ['--disable-frame-rate-limit', ...args] : args, ...rest);

/** Remotion imports `spawn` by its name: such a name follows a change only after it is told to. */
const use = (spawn) => {
    processes.spawn = spawn;
    syncBuiltinESMExports();
};

/** `open` is a call of Remotion's openBrowser: the browser it starts has no limit. */
export async function openFast(open) {
    use(quick);
    try {
        return await open();
    } finally {
        use(start);
    }
}
