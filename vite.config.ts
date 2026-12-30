import react from '@vitejs/plugin-react';
import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig(({ command }) => {
    if (command === 'build') {
        // Vite keeps a NODE_ENV set in the terminal, and "development" would publish the
        // development version of React, twice as large.
        process.env.NODE_ENV = 'production';
    }

    return {
        // Relative, so that the build works from any path of a host.
        base: './',
        // One page: a missing file has to answer 404, not index.html with 200, or the checks
        // miss it.
        appType: 'mpa',
        plugins: [react()],
        test: {
            environment: 'jsdom',
            include: ['**/*.test.{ts,tsx}'],
            // tests/ belongs to Playwright, .stryker/ has copies of the code while check:mutation
            // runs, and .agents/ is not part of the project.
            exclude: [...configDefaults.exclude, 'tests/**', '.stryker/**', '.agents/**'],
            // Testing Library cleans up between tests only when afterEach is global.
            globals: true,
        },
    };
});
