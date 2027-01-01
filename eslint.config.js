import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTypescript from 'eslint-config-next/typescript';
import { defineConfig, globalIgnores } from 'eslint/config';
import sonarjs from 'eslint-plugin-sonarjs';
import tseslint from 'typescript-eslint';
import { modules } from './eslint.modules.js';

const code = '{js,jsx,mjs,cjs,ts,tsx,mts,cts}';
const tests = [`**/*.{test,spec}.${code}`, `tests/**/*.${code}`];

// An import that is not a plain text cannot be followed to its module.
const computedImport = {
    selector: 'ImportExpression[source.type!="Literal"]',
    message: 'Import a literal path, so that the boundaries can be checked.',
};

const testModifiers = '/^(only|skip|skipIf|runIf|todo|fixme|fail|fails)$/';
const focusedOrSkipped = [
    `CallExpression > MemberExpression.callee[property.name=${testModifiers}], CallExpression > MemberExpression.callee[property.value=${testModifiers}]`,
    'MemberExpression[property.name=/^(only|skip|skipIf|runIf|todo|fixme)$/]',
    `CallExpression[callee.name=/^(it|test|describe|suite)$/] > ObjectExpression > Property[key.name=${testModifiers}]`,
    `Property[key.name=${testModifiers}][value.value=true], Property[key.value=${testModifiers}][value.value=true]`,
].map((selector) => ({ selector, message: 'Do not focus, skip or expect a test to fail.' }));

const networkAndStorage = [
    'fetch',
    'XMLHttpRequest',
    'WebSocket',
    'EventSource',
    'localStorage',
    'sessionStorage',
    'indexedDB',
];

// What `model/` receives as a value instead of reading.
const outsideValues = [
    'window',
    'self',
    'globalThis',
    'document',
    'navigator',
    'location',
    'history',
    'localStorage',
    'sessionStorage',
    'indexedDB',
    'fetch',
    'XMLHttpRequest',
    'WebSocket',
    'EventSource',
    'process',
    'performance',
    'crypto',
    'setTimeout',
    'setInterval',
    'requestAnimationFrame',
];

export default defineConfig(
    globalIgnores(['.next/', 'next-env.d.ts', '.stryker-tmp/', 'reports/', 'test-results/']),
    nextVitals,
    nextTypescript,
    tseslint.configs.recommended,
    sonarjs.configs.recommended,
    {
        linterOptions: { noInlineConfig: true },
        // The detection of the version by eslint-plugin-react does not work with ESLint 10.
        settings: { react: { version: '19.3' } },
        rules: {
            '@typescript-eslint/ban-ts-comment': [
                'error',
                { 'ts-expect-error': true, 'ts-ignore': true, 'ts-nocheck': true },
            ],
        },
    },
    ...modules,
    {
        files: [`src/**/*.${code}`],
        rules: { 'no-restricted-syntax': ['error', computedImport] },
    },
    {
        files: [`src/*/server/**/*.${code}`],
        ignores: tests,
        rules: {
            'no-restricted-syntax': [
                'error',
                computedImport,
                {
                    selector: 'Program:not(:has(> ImportDeclaration[source.value="server-only"]))',
                    message: "A file of server/ has `import 'server-only'`.",
                },
            ],
        },
    },
    {
        files: [`src/*/data/**/*.${code}`],
        rules: {
            'no-restricted-syntax': [
                'error',
                { selector: 'Program', message: 'data/ has no code.' },
            ],
        },
    },
    {
        files: [`src/*/model/**/*.${code}`],
        ignores: tests,
        rules: {
            'no-restricted-globals': ['error', ...outsideValues],
            'no-restricted-properties': [
                'error',
                { object: 'Temporal', property: 'Now', message: 'Receive the time as a value.' },
                { object: 'Date', property: 'now', message: 'Receive the time as a value.' },
                { object: 'Math', property: 'random', message: 'Receive the chance as a value.' },
            ],
            'no-restricted-syntax': [
                'error',
                computedImport,
                {
                    selector:
                        'NewExpression[callee.name="Date"][arguments.length=0], CallExpression[callee.name="Date"]',
                    message: 'Receive the time as a value.',
                },
                {
                    selector:
                        'CallExpression[arguments.length=0][callee.property.name=/^format(ToParts)?$/] > MemberExpression > NewExpression[callee.object.name="Intl"][callee.property.name="DateTimeFormat"]',
                    message: 'Receive the time as a value.',
                },
                { selector: 'JSXElement, JSXFragment', message: 'model/ does not use React.' },
            ],
        },
    },
    {
        files: [`src/*/components/**/*.${code}`],
        ignores: tests,
        rules: {
            'no-restricted-globals': ['error', ...networkAndStorage],
            'no-restricted-properties': [
                'error',
                ...['window', 'globalThis', 'self'].flatMap((object) =>
                    networkAndStorage.map((property) => ({ object, property }))
                ),
            ],
        },
    },
    {
        files: tests,
        rules: { 'no-restricted-syntax': ['error', computedImport, ...focusedOrSkipped] },
    }
);
