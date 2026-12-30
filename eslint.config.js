import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import { defineConfig, globalIgnores } from 'eslint/config';
import notNeedAnEffect from 'eslint-plugin-react-you-might-not-need-an-effect';
import { configs as sonarjs } from 'eslint-plugin-sonarjs';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig(
    globalIgnores(['dist', 'test-results', 'playwright-report', '.agents']),
    js.configs.recommended,
    tseslint.configs.strictTypeChecked,
    tseslint.configs.stylisticTypeChecked,
    {
        languageOptions: {
            parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
        },
    },
    {
        files: ['src/**'],
        extends: [reactHooks.configs.flat.recommended],
        languageOptions: { globals: globals.browser },
    },
    {
        // The limits of docs/architecture.md, Tools. Only the user may loosen or turn off a rule, or
        // make an exception. ESLint reads `.jsx` only when a pattern has the extension.
        files: ['src/**', 'src/**/*.jsx'],
        ignores: ['**/*.test.{ts,tsx}'],
        // `strict` has the rules of its `recommended`, as errors.
        extends: [sonarjs.recommended, notNeedAnEffect.configs.strict],
        rules: {
            complexity: ['error', 15],
            'sonarjs/cognitive-complexity': ['error', 15],
            'max-lines-per-function': [
                'error',
                { max: 120, skipBlankLines: true, skipComments: true, IIFEs: true },
            ],
            'max-lines': ['error', { max: 300, skipBlankLines: true, skipComments: true }],
            'max-depth': ['error', 3],
            'max-params': ['error', 4],
            'no-console': 'error',
            '@typescript-eslint/no-unsafe-type-assertion': 'error',
            // The rules of hooks already refuse to change the props.
            'sonarjs/prefer-read-only-props': 'off',
            // Wrong about the press on the veil, in Dialog.tsx: it compares a target with an element.
            'sonarjs/different-types-comparison': 'off',
        },
    },
    {
        // No comment turns a rule off, in the tests either.
        files: ['src/**'],
        linterOptions: { noInlineConfig: true },
    },
    {
        files: ['eslint/**', 'tests/**', 'tools/**', '*.config.*'],
        languageOptions: { globals: globals.node },
    }
);
