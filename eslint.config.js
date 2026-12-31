import js from '@eslint/js';
import vitest from '@vitest/eslint-plugin';
import playwright from 'eslint-plugin-playwright';
import reactHooks from 'eslint-plugin-react-hooks';
import { defineConfig, globalIgnores } from 'eslint/config';
import notNeedAnEffect from 'eslint-plugin-react-you-might-not-need-an-effect';
import { configs as sonarjs } from 'eslint-plugin-sonarjs';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const TESTS = '**/*.test.{ts,tsx}';
/** Every name that Vitest runs. Only the one above is exempt from the limits. */
const UNIT_TESTS = '**/*.{test,spec}.{js,mjs,cjs,jsx,ts,mts,cts,tsx}';

/**
 * What a comment has to say for another tool to stop reporting: the marks of jscpd, whatever is
 * written around them, and the tags of an export for knip.
 */
const SILENCERS = [':ignore-', '@public', '@beta', '@alias'];

/**
 * The rules of a `recommended` set. Some come as warnings, and here every rule is an error, with
 * the options that the set gives it.
 *
 * @param {Partial<Record<string, unknown>>} [rules]
 * @returns {import('eslint').Linter.RulesRecord}
 */
const asErrors = (rules = {}) =>
    Object.fromEntries(
        Object.entries(rules).map(([name, entry]) => {
            const [level, ...options] = [entry].flat();
            return [name, level === 'off' || level === 0 ? 'off' : ['error', ...options]];
        })
    );

// What is refused, and why: docs/architecture.md, Tools. Only the user may loosen or turn off a rule,
// or make an exception.
export default defineConfig(
    globalIgnores(['dist', 'test-results', 'playwright-report', '.agents']),
    js.configs.recommended,
    tseslint.configs.strictTypeChecked,
    tseslint.configs.stylisticTypeChecked,
    {
        languageOptions: {
            parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
        },
        // No comment turns a rule off, in the tests either.
        linterOptions: { noInlineConfig: true },
        rules: {
            eqeqeq: 'error',
            'no-param-reassign': 'error',
            '@typescript-eslint/no-shadow': 'error',
            '@typescript-eslint/switch-exhaustiveness-check': 'error',
            '@typescript-eslint/consistent-type-imports': 'error',
            'no-warning-comments': ['error', { terms: SILENCERS, location: 'anywhere' }],
        },
    },
    {
        files: ['src/**'],
        extends: [reactHooks.configs.flat.recommended],
        languageOptions: { globals: globals.browser },
    },
    {
        files: ['eslint/**', 'tests/**', 'tools/**', '*.config.{js,ts}'],
        languageOptions: { globals: globals.node },
    },
    {
        // ESLint reads `.jsx` only when a pattern has the extension.
        files: ['{src,tools,eslint}/**', '{src,tools,eslint}/**/*.jsx'],
        ignores: [TESTS],
        extends: [sonarjs.recommended],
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
            '@typescript-eslint/no-unsafe-type-assertion': 'error',
        },
    },
    {
        files: ['src/**', 'src/**/*.jsx'],
        ignores: [TESTS],
        // `strict` has the rules of its `recommended`, as errors.
        extends: [notNeedAnEffect.configs.strict],
        rules: {
            'no-console': 'error',
            // The rules of hooks already refuse to change the props.
            'sonarjs/prefer-read-only-props': 'off',
            // Wrong about the press on the veil, in Dialog.tsx: it compares a target with an element.
            'sonarjs/different-types-comparison': 'off',
        },
    },
    {
        files: ['tools/**', 'tools/**/*.jsx'],
        ignores: [TESTS],
        rules: {
            // The author runs them by hand, with the Git, the Docker and the PATH of the machine.
            'sonarjs/no-os-command-from-path': 'off',
            // The lists are in the order of the codes of the letters, the same on every machine.
            'sonarjs/no-alphabetical-sort': 'off',
        },
    },
    {
        files: [UNIT_TESTS],
        ignores: ['tests/**'],
        extends: [vitest.configs.recommended],
        rules: {
            ...asErrors(vitest.configs.recommended.rules),
            // `expect` may say what it is about.
            'vitest/valid-expect': ['error', { maxArgs: 2 }],
        },
    },
    {
        files: ['tests/**', 'tests/**/*.jsx'],
        extends: [playwright.configs['flat/recommended']],
        rules: {
            ...asErrors(playwright.configs['flat/recommended'].rules),
            // The helpers that expect something have a name that says so.
            'playwright/expect-expect': ['error', { assertFunctionPatterns: ['^expect'] }],
            // For `test.skip(condition, reason)`: some browsers cannot do what a test needs.
            'playwright/no-skipped-test': [
                'error',
                { allowConditional: true, disallowFixme: true },
            ],
            // Some tests let time pass, to see that nothing happens.
            'playwright/no-wait-for-timeout': 'off',
            // They differ by browser and by size.
            'playwright/no-conditional-in-test': 'off',
            // The network of the game does become quiet, because it only downloads its own files, and
            // the test of the size needs all of them.
            'playwright/no-networkidle': 'off',
            // `no-conditional-expect` does not see the helpers that expect something.
            'no-restricted-syntax': [
                'error',
                {
                    selector:
                        'CallExpression[callee.name="test"] :matches(IfStatement, ConditionalExpression, LogicalExpression, SwitchStatement) CallExpression[callee.name=/^expect./]',
                    message: 'Avoid calling a helper that expects something conditionally',
                },
            ],
        },
    }
);
