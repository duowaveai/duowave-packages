// Where Remotion's own small server stands while something is drawn.

import { createServer } from 'node:net';

/**
 * A port nobody asks for by its number. Remotion's own choice is the first free one from 3000 on, where the programs of
 * developers want to stand: one that starts in the middle of a film takes the browser's requests, and the film is lost.
 */
export const ownPort = () =>
    new Promise((resolve, reject) => {
        const server = createServer();
        server.once('error', reject);
        server.listen(0, '127.0.0.1', () => {
            const { port } = server.address();
            server.close(() => resolve(port));
        });
    });

/** The same call of Remotion's, at a port of its own. */
export const atOwnPort = (call) => async (options) => call({ ...options, port: await ownPort() });
