// @vitest-environment node
import path from 'node:path';
import { ESLint, Linter } from 'eslint';
import tseslint from 'typescript-eslint';
import { describe, expect, test } from 'vitest';
import { moduleBoundaries } from './module-boundaries.ts';

const root = path.resolve(import.meta.dirname, '..');

/** The names of the problems the rule finds in one file. */
function problems(file: string, code: string) {
    return new Linter({ cwd: root })
        .verify(
            code,
            {
                files: ['**/*.{js,ts,mts,tsx}'],
                languageOptions: { parser: tseslint.parser },
                plugins: { token: { rules: { boundaries: moduleBoundaries } } },
                rules: { 'token/boundaries': 'error' },
            },
            path.join(root, file)
        )
        .map(({ messageId, message }) => messageId ?? message);
}

describe('each module has one allowed and one refused import', () => {
    test.each([
        ['src/main.ts', `import { App } from './ui/App'`, `import { play } from './game/play'`],
        ['src/game/a.ts', `import { b } from './b'`, `import type { S } from '../stats/s'`],
        ['src/stats/a.ts', `import type { G } from '../game/g'`, `import { d } from '../daily/d'`],
        ['src/daily/a.ts', `import { b } from './b'`, `import type { G } from '../game/g'`],
        [
            'src/words/a.ts',
            `import { plain } from '../game/plain'`,
            `import { t } from '../i18n/t'`,
        ],
        [
            'src/storage/a.ts',
            `import type { S } from '../stats/s'`,
            `import { w } from '../words/w'`,
        ],
        ['src/i18n/a.ts', `import { b } from './b'`, `import { s } from '../storage/s'`],
        ['src/session/a.ts', `import { s } from '../storage/s'`, `import { App } from '../ui/App'`],
        [
            'src/ui/hooks/a.ts',
            `import { use } from '../../session/use'`,
            `import { s } from '../../storage/s'`,
        ],
        [
            'tools/words/a.ts',
            `import { plain } from '../../src/game/plain'`,
            `import { w } from '../../src/words/w'`,
        ],
    ])('%s', (file, allowed, refused) => {
        expect(problems(file, allowed)).toEqual([]);
        expect(problems(file, refused)).toEqual(['forbidden']);
    });
});

describe('where only types are allowed', () => {
    const pairs = [
        ['src/stats/a.ts', '../game/g'],
        ['src/storage/a.ts', '../game/g'],
        ['src/storage/a.ts', '../stats/s'],
        ['src/ui/utils/a.ts', '../../game/g'],
    ] as const;

    test.each(pairs)('%s takes types of %s', (file, target) => {
        expect(problems(file, `import type { T } from '${target}'`)).toEqual([]);
        expect(problems(file, `export type { T } from '${target}'`)).toEqual([]);
        expect(problems(file, `type T = import('${target}').T`)).toEqual([]);
    });

    test.each(pairs)('%s takes no value of %s', (file, target) => {
        for (const code of [
            `import { v } from '${target}'`,
            `import { type T } from '${target}'`,
            `import '${target}'`,
            `export { v } from '${target}'`,
            `export * from '${target}'`,
            `const v = import('${target}')`,
        ]) {
            expect(problems(file, code), code).toEqual(['onlyTypes']);
        }
    });
});

describe('the plain form', () => {
    const users = [
        ['src/words/a.ts', '../game'],
        ['tools/words/a.ts', '../../src/game'],
    ] as const;

    test.each(users)('%s may use its file', (file, game) => {
        for (const target of [`${game}/plain`, `${game}/plain.ts`]) {
            expect(problems(file, `import { p } from '${target}'`), target).toEqual([]);
            expect(problems(file, `import type { P } from '${target}'`), target).toEqual([]);
        }
    });

    test.each(users)('%s may use no other file of the game, not even its types', (file, game) => {
        for (const target of [
            '',
            '/index',
            '/index.ts',
            '/game',
            '/game.ts',
            '/plain2',
            '/plain/a',
            '/plain/',
            '/plain/.',
            '/plain/?raw',
            '/plain/a/..',
            '/plain.js',
            '/plain.mts',
            '/sub/plain',
            '/sub/plain.ts',
        ]) {
            for (const code of [
                `import { p } from '${game}${target}'`,
                `import type { P } from '${game}${target}'`,
                `export * from '${game}${target}'`,
                `type P = import('${game}${target}').P`,
            ]) {
                expect(problems(file, code), code).toEqual(['onlyPlainForm']);
            }
        }
    });

    test.each([
        `import { m } from './marks'`,
        `import { m } from './marks.ts'`,
        `import type { M } from './marks'`,
        `import './marks'`,
        `export * from './marks'`,
        `export type { M } from './marks'`,
        `type M = import('./marks').M`,
        `const m = import('./marks')`,
        `const m = require('./marks')`,
        `import type { S } from '../stats/s'`,
        `import { x } from 'any-package'`,
        `import type { X } from 'any-package'`,
        `import { readFileSync } from 'node:fs'`,
        `import { a } from 'react'`,
    ])('its file imports no file and no package: %s', (code) => {
        expect(problems('src/game/plain.ts', code)).toEqual(['importsNothing']);
    });

    test.each([
        'plain.mts',
        'plain.js',
        'plain.tsx',
        'plain.d.ts',
        'plain/index.ts',
        'plain/a/b.ts',
    ])('src/game/%s could be loaded in its place, so it is refused', (file) => {
        expect(problems(`src/game/${file}`, '')).toEqual(['competitor']);
    });

    test.each([
        'src/game/plain.test.ts',
        'src/game/plainer.ts',
        'src/game/sub/plain.ts',
        'src/ui/components/plain.tsx',
    ])('%s does not compete with it', (file) => {
        expect(problems(file, '')).toEqual([]);
    });

    test('its file may be used by the rest of the game', () => {
        expect(problems('src/game/plain.ts', `export const a = 1`)).toEqual([]);
        expect(problems('src/game/a.ts', `import { p } from './plain'`)).toEqual([]);
    });
});

describe('every way to write an import is read', () => {
    test.each([
        `import '../ui/a'`,
        `import type { A } from '../ui/a'`,
        `export { a } from '../ui/a'`,
        `export * from '../ui/a'`,
        `export type { A } from '../ui/a'`,
        `const a = import('../ui/a')`,
        'const a = import(`../ui/a`)',
        `type A = import('../ui/a').A`,
        `import a = require('../ui/a')`,
        `const a = require('../ui/a')`,
        `const a = new URL('../ui/a.ts', import.meta.url)`,
        `import { a } from './../ui/a'`,
        `import { a } from '../game/../ui/a'`,
        `import { a } from '../../src/ui/a'`,
        `import { a } from '/src/ui/a'`,
        `import { a } from '../ui'`,
        `import { a } from '../ui/a.css?raw'`,
        `import { a } from '..'`,
        `import { a } from '../main'`,
        `import { a } from '../../package.json'`,
        `import { a } from '../../node_modules/react'`,
        `import { a } from '../../tools/words/a'`,
    ])('%s', (code) => {
        expect(problems('src/game/a.ts', code)).toEqual(['forbidden']);
    });

    test.each([
        'const a = import(`../${name}/a`)',
        `const a = import(name)`,
        `const a = import.meta.glob('../ui/*.ts')`,
    ])('%s cannot be checked, so it is refused', (code) => {
        expect(problems('src/game/a.ts', code)).toEqual(['unreadable']);
    });
});

describe('React', () => {
    const packages = ['react', 'react-dom', 'react-dom/client', 'react/jsx-runtime'];

    test.each(['src/game/a.ts', 'src/stats/a.ts', 'src/daily/a.ts'])('%s refuses it', (file) => {
        for (const name of packages) {
            expect(problems(file, `import { a } from '${name}'`), name).toEqual(['react']);
        }
        expect(problems(file, `import type { A } from 'react'`)).toEqual(['react']);
    });

    test.each(['src/main.ts', 'src/session/a.ts', 'src/ui/hooks/a.ts'])('%s takes it', (file) => {
        for (const name of packages) {
            expect(problems(file, `import { a } from '${name}'`), name).toEqual([]);
        }
    });

    const withoutImport = [
        `export const a = <b>x</b>`,
        `export const a = <></>`,
        `export const a = <b><i>x</i></b>`,
        `export type A = React.ReactNode`,
        `export type A = ReactDOM.Container`,
    ];

    test.each(['src/game/a.tsx', 'src/stats/a.tsx', 'src/daily/a.tsx'])(
        '%s refuses it without an import',
        (file) => {
            for (const code of withoutImport) {
                expect(problems(file, code), code).toEqual(['react']);
            }
        }
    );

    test('src/ui takes it without an import', () => {
        for (const code of withoutImport) {
            expect(problems('src/ui/components/a.tsx', code), code).toEqual([]);
        }
    });
});

test.each([
    `import { a } from './x.test'`,
    `import { a } from './x.test.ts'`,
    `import { a } from './x.test.tsx'`,
    `import type { A } from './x.test'`,
    `export * from './x.test'`,
    `const a = import('../ui/x.test')`,
])('a file that is not a test may not import a test file: %s', (code) => {
    expect(problems('src/game/a.ts', code)).toEqual(['testFile']);
});

describe('localStorage', () => {
    const uses = [
        `localStorage.clear()`,
        `window.localStorage.clear()`,
        `window['localStorage'].clear()`,
        'window[`localStorage`].clear()',
        `const { localStorage: saved } = window`,
    ];

    test.each(uses)('%s is only for src/storage', (code) => {
        expect(problems('src/storage/a.ts', code)).toEqual([]);
        expect(problems('src/ui/utils/a.ts', code)).toEqual(['localStorage']);
        expect(problems('src/main.ts', code)).toEqual(['localStorage']);
    });
});

test('files at the root of src/ use each other, with or without the extension', () => {
    expect(problems('src/main.ts', `import { App } from './App'`)).toEqual([]);
    expect(problems('src/main.ts', `import { App } from './App.tsx'`)).toEqual([]);
    expect(problems('src/main.ts', `import { ui } from './ui'`)).toEqual([]);
    expect(problems('src/main.ts', `import { game } from './game'`)).toEqual(['forbidden']);
});

describe('the folders inside src/ui', () => {
    test.each([
        'index.ts',
        'pages/A.tsx',
        'components/A.tsx',
        'dialogs/A.tsx',
        'hooks/useA.ts',
        'utils/a.ts',
        'styles/a.ts',
        'components/board/A.tsx',
    ])('%s has its place', (file) => {
        expect(problems(`src/ui/${file}`, '')).toEqual([]);
    });

    test.each(['A.tsx', 'useA.ts', 'index.tsx', 'pages.ts', 'helpers/a.ts', 'toString/a.ts'])(
        '%s is refused',
        (file) => {
            expect(problems(`src/ui/${file}`, '')).toEqual(['misplaced']);
        }
    );

    test('a file out of place still has its imports checked', () => {
        expect(problems('src/ui/a.ts', `import { s } from '../storage/s'`)).toEqual([
            'misplaced',
            'forbidden',
        ]);
    });

    test('the other modules stay flat', () => {
        expect(problems('src/game/a.ts', '')).toEqual([]);
        expect(problems('src/session/useA.ts', '')).toEqual([]);
    });
});

test('a folder that is not in the architecture is refused', () => {
    expect(problems('src/helpers/a.ts', '')).toEqual(['unknownModule']);
});

test('the check applies the rule to every module, and not to test files', async () => {
    const eslint = new ESLint({
        cwd: root,
        overrideConfigFile: path.join(root, 'eslint.boundaries.config.js'),
    });
    const ruleOf = async (file: string) => {
        const config = (await eslint.calculateConfigForFile(path.join(root, file))) as
            Linter.Config | undefined;
        return config?.rules?.['token/boundaries'];
    };

    for (const file of ['src/main.tsx', 'src/game/a.ts', 'src/ui/A.tsx', 'tools/words/a.js']) {
        expect(await ruleOf(file), file).toEqual([2]);
    }
    for (const file of ['src/App.test.tsx', 'src/game/a.test.ts']) {
        expect(await ruleOf(file), file).toBeUndefined();
    }
});
