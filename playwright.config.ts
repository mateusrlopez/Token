import { defineConfig, devices } from '@playwright/test';
import { gameServer, port } from './tests/server';
import { webkitConnection, webkitServer } from './tests/webkit';

const browsers = [
    { name: 'chromium', use: devices['Desktop Chrome'] },
    { name: 'firefox', use: devices['Desktop Firefox'] },
    { name: 'webkit', use: devices['Desktop Safari'] },
];

// Each job of CI runs one browser.
const chosen = browsers.filter(({ name }) => !process.env.BROWSER || name === process.env.BROWSER);
if (chosen.length === 0) throw new Error(`Unknown BROWSER: ${process.env.BROWSER}`);

const docker = chosen.some(({ name }) => name === 'webkit') ? webkitServer() : undefined;

const pageServer = {
    ...gameServer,
    command: 'node --import ./tests/day-clock.ts ./node_modules/next/dist/bin/next start',
    env: { ...gameServer.env, TZ: 'America/Sao_Paulo' },
};

export default defineConfig({
    testDir: 'tests/page',
    forbidOnly: true,
    reporter: [['list'], ['./tests/no-skipped.ts']],
    fullyParallel: true,
    use: { baseURL: `http://localhost:${port}` },
    projects: chosen.map(({ name, use }) => ({
        name,
        use: { ...use, ...(name === 'webkit' ? webkitConnection() : {}) },
    })),
    webServer: docker ? [pageServer, docker] : [pageServer],
});
