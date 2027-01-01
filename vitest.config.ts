import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

process.env.TZ = 'Asia/Tokyo';

export default defineConfig({
    resolve: {
        alias: {
            '@': fileURLToPath(new URL('src', import.meta.url)),
            // `server-only` throws outside the server build of Next.js, which is not how a test runs.
            'server-only': join(
                dirname(createRequire(import.meta.url).resolve('server-only')),
                'empty.js'
            ),
        },
    },
    test: {
        include: ['src/**/*.{test,spec}.{ts,tsx}'],
        allowOnly: false,
    },
});
