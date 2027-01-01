import { defineConfig, devices } from '@playwright/test';
import { gameServer, port } from './tests/server';

export default defineConfig({
    testDir: 'tests/size',
    forbidOnly: true,
    reporter: [['list'], ['./tests/no-skipped.ts']],
    use: { ...devices['Desktop Chrome'], baseURL: `http://localhost:${port}` },
    webServer: gameServer,
});
