import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';
import { moduleBoundaries } from './eslint/module-boundaries.ts';

// Apart from eslint.config.js so that the boundaries can be checked alone.
export default defineConfig({
    files: [
        'src/**/*.{js,mjs,cjs,jsx,ts,mts,cts,tsx}',
        'tools/**/*.{js,mjs,cjs,jsx,ts,mts,cts,tsx}',
    ],
    ignores: ['**/*.test.{ts,tsx}'],
    languageOptions: { parser: tseslint.parser },
    // A comment in the code cannot turn the rule off.
    linterOptions: { noInlineConfig: true, reportUnusedDisableDirectives: 'off' },
    plugins: { token: { rules: { boundaries: moduleBoundaries } } },
    rules: { 'token/boundaries': 'error' },
});
