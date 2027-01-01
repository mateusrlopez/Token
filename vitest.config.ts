import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Stryker uses threads, which inherit the process time zone.
process.env.TZ = 'Pacific/Auckland';
const stryker = process.env.STRYKER_MUTATOR_WORKER !== undefined;

export default defineConfig({
    plugins: stryker
        ? []
        : [
              {
                  name: 'require-both-unit-time-zones',
                  configureVitest({ vitest }) {
                      const names = vitest.projects.map((project) => project.name);
                      if (!names.includes('sao-paulo') || !names.includes('auckland')) {
                          throw new Error('Run unit tests in both São Paulo and Auckland');
                      }
                  },
              },
          ],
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
        env: { TOKEN_TEST_ZONE_OFFSET: '-780' },
        projects: stryker
            ? undefined
            : [
                  { name: 'sao-paulo', zone: 'America/Sao_Paulo', offset: 180 },
                  { name: 'auckland', zone: 'Pacific/Auckland', offset: -780 },
              ].map(({ name, zone, offset }) => ({
                  extends: true,
                  test: {
                      name,
                      pool: 'forks',
                      env: { TZ: zone, TOKEN_TEST_ZONE_OFFSET: String(offset) },
                  },
              })),
    },
});
