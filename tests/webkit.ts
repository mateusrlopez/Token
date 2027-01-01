import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname } from 'node:path';

const startWebkit =
    "require('@playwright/test').webkit.launch().then((browser) => browser.close())";

/** Why WebKit cannot start on this machine, or nothing when it can. */
function localFailure() {
    const { status, stderr } = spawnSync(process.execPath, ['-e', startWebkit], {
        encoding: 'utf8',
    });
    return status === 0 ? '' : stderr.slice(0, 2000);
}

/**
 * A browser server of the Docker image of Playwright, for a machine where WebKit does not start.
 * The image has the browsers of one version, and runs the server of the installed package.
 */
function dockerServer() {
    const require = createRequire(import.meta.url);
    const installed = dirname(require.resolve('playwright-core/package.json'));
    const { version } = require('@playwright/test/package.json') as { version: string };
    const name = `token-webkit-${process.env.PORT ?? 3000}`;
    return {
        command: [
            'docker run --rm --init --network host',
            `--name ${name}`,
            `--volume "${installed}:/playwright:ro"`,
            `mcr.microsoft.com/playwright:v${version}-noble`,
            'node /playwright/cli.js run-server --host 127.0.0.1 --port 0',
        ].join(' '),
        wait: { stdout: /Listening on (?<WEBKIT_ENDPOINT>ws:\/\/\S+)/ },
        // Without a signal that Docker passes on, the container would outlive the command. The server
        // exits on SIGINT, and not on SIGTERM once it has opened a browser.
        gracefulShutdown: { signal: 'SIGINT' as const, timeout: 10_000 },
        timeout: 600_000,
    };
}

/** The server that WebKit needs, if any. The answer is kept for the workers of the tests. */
export function webkitServer() {
    if (process.env.WEBKIT_IN_DOCKER === undefined) {
        const failure = localFailure();
        if (failure) console.warn(`WebKit does not start here, so it runs in Docker.\n${failure}`);
        process.env.WEBKIT_IN_DOCKER = failure ? 'yes' : 'no';
    }
    return process.env.WEBKIT_IN_DOCKER === 'yes' ? dockerServer() : undefined;
}

/** How a test reaches the server above, once it has said where it listens. */
export function webkitConnection() {
    const wsEndpoint = process.env.WEBKIT_ENDPOINT;
    return wsEndpoint ? { connectOptions: { wsEndpoint } } : {};
}
