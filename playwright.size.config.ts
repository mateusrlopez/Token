import { defineConfig, devices } from '@playwright/test';
import { gameServer, port } from './tests/server';

export default defineConfig({
    testDir: 'tests/size',
    forbidOnly: true,
    use: { ...devices['Desktop Chrome'], baseURL: `http://localhost:${port}` },
    webServer: gameServer,
});
