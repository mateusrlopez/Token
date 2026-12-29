import { defineConfig, devices } from '@playwright/test';

const url = 'http://localhost:4319/any/path/';

// Playwright does not support WebKit on every system, so outside CI it runs only when asked for.
const withWebKit = Boolean(process.env.CI) || Boolean(process.env.WEBKIT);

// Every file in tests/ runs in every browser, except the size of the first load, which runs once.
const size = 'size.spec.ts';

export default defineConfig({
    testDir: 'tests',
    fullyParallel: true,
    forbidOnly: Boolean(process.env.CI),
    reporter: 'list',
    // The tests about motion ask for it: tests/motion.spec.ts, and groups of tests/saving.spec.ts,
    // tests/daily.spec.ts, tests/languages.spec.ts, tests/statistics.spec.ts, tests/giving-up.spec.ts,
    // tests/help.spec.ts and tests/sharing.spec.ts.
    // The game opens in the language of the browser. tests/languages.spec.ts has the others.
    use: { baseURL: url, reducedMotion: 'reduce', locale: 'pt-BR' },
    projects: [
        {
            name: 'browser-chromium',
            testIgnore: size,
            // To copy without being the window in front. The others refuse to start with it.
            use: { ...devices['Desktop Chrome'], permissions: ['clipboard-write'] },
        },
        { name: 'browser-firefox', testIgnore: size, use: devices['Desktop Firefox'] },
        ...(withWebKit
            ? [{ name: 'browser-webkit', testIgnore: size, use: devices['Desktop Safari'] }]
            : []),
        { name: 'size', testMatch: size, use: devices['Desktop Chrome'] },
    ],
    webServer: [
        {
            // Builds first, so that a check that runs alone never tests an old build.
            command: 'npm run build && npx vite preview --base /any/path/ --port 4319 --strictPort',
            url,
            reuseExistingServer: false,
        },
        {
            // The states page is only for development, so no build has it.
            command: 'npx vite --port 4320 --strictPort',
            url: 'http://localhost:4320/states.html',
            reuseExistingServer: false,
        },
    ],
});
