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

const F = 'src/features';

describe('each part has one allowed and one refused import', () => {
    test.each([
        [
            `${F}/game/model/a.ts`,
            `import { b } from './b'`,
            `import type { S } from '../../stats/model/s'`,
        ],
        [
            `${F}/game/hooks/a.ts`,
            `import { s } from '../../../shared/hooks/s'`,
            `import { b } from '../components/b'`,
        ],
        [
            `${F}/game/components/a.tsx`,
            `import { a } from '../hooks/a'`,
            `import type { S } from '../../session/stores/s'`,
        ],
        [
            `${F}/stats/model/a.ts`,
            `import type { G } from '../../game/model/g'`,
            `import { b } from '../../../shared/utils/b'`,
        ],
        [
            `${F}/stats/components/a.tsx`,
            `import { b } from '../../../shared/components/b'`,
            `import type { G } from '../../game/model/g'`,
        ],
        [
            `${F}/daily/model/a.ts`,
            `import { b } from './b'`,
            `import type { G } from '../../game/model/g'`,
        ],
        [
            `${F}/words/model/a.ts`,
            `import { plain } from '../../game/model/plain'`,
            `import { t } from '../../i18n/model/t'`,
        ],
        [`${F}/words/assets/a.ts`, `import { b } from './b'`, `import { w } from '../model/w'`],
        [
            `${F}/storage/model/a.ts`,
            `import type { S } from '../../stats/model/s'`,
            `import { w } from '../../words/model/w'`,
        ],
        [
            `${F}/i18n/model/a.ts`,
            `import { b } from './b'`,
            `import { s } from '../../storage/model/s'`,
        ],
        [
            `${F}/session/model/a.ts`,
            `import { s } from '../../storage/model/s'`,
            `import type { S } from '../stores/s'`,
        ],
        [
            `${F}/session/stores/a.ts`,
            `import { s } from '../../storage/model/s'`,
            `import { b } from '../hooks/b'`,
        ],
        [
            `${F}/session/utils/a.ts`,
            `import { t } from '../../i18n/model/t'`,
            `import { s } from '../../storage/model/s'`,
        ],
        [
            `${F}/session/hooks/a.ts`,
            `import { l } from '../model/l'`,
            `import { s } from '../../storage/model/s'`,
        ],
        [
            `${F}/session/components/a.tsx`,
            `import { t } from '../../i18n/model/t'`,
            `import { s } from '../../storage/model/s'`,
        ],
        [
            'src/shared/components/a.tsx',
            `import { b } from '../utils/b'`,
            `import type { G } from '../../features/game/model/g'`,
        ],
        ['src/shared/hooks/a.ts', `import { b } from './b'`, `import { b } from '../components/b'`],
        [
            'src/shared/utils/a.ts',
            `import { b } from '../hooks/b'`,
            `import { b } from '../components/b'`,
        ],
        [
            'src/app/a.tsx',
            `import { P } from './pages/P'`,
            `import { B } from '../shared/components/B'`,
        ],
        [
            'src/app/pages/a.tsx',
            `import { use } from '../../features/session/stores/use'`,
            `import { s } from '../../features/storage/model/s'`,
        ],
        [
            'src/app/states/a.tsx',
            `import { B } from '../../shared/components/B'`,
            `import { use } from '../../features/session/stores/use'`,
        ],
        ['src/app/styles/a.ts', `import './a.css'`, `import { P } from '../pages/P'`],
        [
            'tools/words/a.ts',
            `import { plain } from '../../src/features/game/model/plain'`,
            `import { w } from '../../src/features/words/model/w'`,
        ],
        ['tools/webkit/a.ts', `import { b } from './b'`, `import { w } from '../words/w'`],
    ])('%s', (file, allowed, refused) => {
        expect(problems(file, allowed)).toEqual([]);
        expect(problems(file, refused)).toEqual(['forbidden']);
    });
});

test('only session uses what is saved, the words, the date and the counting', () => {
    const screens = [
        `${F}/game/components/a.tsx`,
        `${F}/game/hooks/a.ts`,
        `${F}/stats/components/a.tsx`,
        `${F}/session/components/a.tsx`,
        `${F}/session/hooks/a.ts`,
        `${F}/session/utils/a.ts`,
        'src/shared/components/a.tsx',
        'src/app/pages/a.tsx',
    ];
    for (const file of screens) {
        for (const domain of ['storage', 'words', 'daily', 'stats']) {
            const target = path.posix.relative(path.posix.dirname(file), `${F}/${domain}/model/a`);
            const found = problems(file, `import { a } from '${target}'`);
            expect(found, `${file} -> ${target}`).toHaveLength(1);
        }
    }
});

describe('where only types are allowed', () => {
    const pairs = [
        [`${F}/stats/model/a.ts`, '../../game/model/g'],
        [`${F}/storage/model/a.ts`, '../../game/model/g'],
        [`${F}/storage/model/a.ts`, '../../stats/model/s'],
        [`${F}/game/components/a.tsx`, '../model/g'],
        [`${F}/game/components/a.tsx`, '../../i18n/model/t'],
        [`${F}/stats/components/a.tsx`, '../model/s'],
        [`${F}/session/components/a.tsx`, '../model/c'],
        [`${F}/session/hooks/a.ts`, '../stores/s'],
        ['src/app/pages/a.tsx', '../../features/game/model/g'],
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
        [`${F}/words/model/a.ts`, '../../game/model'],
        ['tools/words/a.ts', '../../src/features/game/model'],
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
        `import type { S } from '../../stats/model/s'`,
        `import { x } from 'any-package'`,
        `import type { X } from 'any-package'`,
        `import { readFileSync } from 'node:fs'`,
        `import { a } from 'react'`,
    ])('its file imports no file and no package: %s', (code) => {
        expect(problems(`${F}/game/model/plain.ts`, code)).toEqual(['importsNothing']);
    });

    test.each([
        'plain.mts',
        'plain.js',
        'plain.tsx',
        'plain.d.ts',
        'plain/index.ts',
        'plain/a/b.ts',
    ])('%s could be loaded in its place, so it is refused', (file) => {
        expect(problems(`${F}/game/model/${file}`, '')).toEqual(['competitor']);
    });

    test.each([
        `${F}/game/model/plain.test.ts`,
        `${F}/game/model/plainer.ts`,
        `${F}/game/model/sub/plain.ts`,
        'src/shared/components/plain.tsx',
    ])('%s does not compete with it', (file) => {
        expect(problems(file, '')).toEqual([]);
    });

    test('its file may be used by the rest of the game', () => {
        expect(problems(`${F}/game/model/plain.ts`, `export const a = 1`)).toEqual([]);
        expect(problems(`${F}/game/model/a.ts`, `import { p } from './plain'`)).toEqual([]);
    });
});

describe('every way to write an import is read', () => {
    test.each([
        `import '../components/a'`,
        `import type { A } from '../components/a'`,
        `export { a } from '../components/a'`,
        `export * from '../components/a'`,
        `export type { A } from '../components/a'`,
        `const a = import('../components/a')`,
        'const a = import(`../components/a`)',
        `type A = import('../components/a').A`,
        `import a = require('../components/a')`,
        `const a = require('../components/a')`,
        `const a = new URL('../components/a.ts', import.meta.url)`,
        `import { a } from './../components/a'`,
        `import { a } from '../model/../components/a'`,
        `import { a } from '../../../../src/features/game/components/a'`,
        `import { a } from '/src/features/game/components/a'`,
        `import { a } from '../components'`,
        `import { a } from '../components/a.css?raw'`,
        `import { a } from '..'`,
        `import { a } from '../../../app/main'`,
        `import { a } from '../../../../package.json'`,
        `import { a } from '../../../../node_modules/react'`,
        `import { a } from '../../../../tools/words/a'`,
    ])('%s', (code) => {
        expect(problems(`${F}/game/model/a.ts`, code)).toEqual(['forbidden']);
    });

    test.each([
        'const a = import(`../${name}/a`)',
        `const a = import(name)`,
        `const a = import.meta.glob('../components/*.ts')`,
    ])('%s cannot be checked, so it is refused', (code) => {
        expect(problems(`${F}/game/model/a.ts`, code)).toEqual(['unreadable']);
    });
});

describe('React', () => {
    const MODELS = ['game', 'stats', 'daily', 'words', 'storage', 'i18n', 'session'].map(
        (domain) => `${F}/${domain}/model/a.ts`
    );
    const packages = ['react', 'react-dom', 'react-dom/client', 'react/jsx-runtime'];

    test.each(MODELS)('%s refuses it', (file) => {
        for (const name of packages) {
            expect(problems(file, `import { a } from '${name}'`), name).toEqual(['react']);
        }
        expect(problems(file, `import type { A } from 'react'`)).toEqual(['react']);
    });

    test.each(['src/app/a.ts', `${F}/session/stores/a.ts`, 'src/shared/hooks/a.ts'])(
        '%s takes it',
        (file) => {
            for (const name of packages) {
                expect(problems(file, `import { a } from '${name}'`), name).toEqual([]);
            }
        }
    );

    const withoutImport = [
        `export const a = <b>x</b>`,
        `export const a = <></>`,
        `export const a = <b><i>x</i></b>`,
        `export type A = React.ReactNode`,
        `export type A = ReactDOM.Container`,
    ];

    test.each(MODELS.map((file) => file.replace('.ts', '.tsx')))(
        '%s refuses it without an import',
        (file) => {
            for (const code of withoutImport) {
                expect(problems(file, code), code).toEqual(['react']);
            }
        }
    );

    test('a component takes it without an import', () => {
        for (const code of withoutImport) {
            expect(problems(`${F}/game/components/a.tsx`, code), code).toEqual([]);
        }
    });
});

test.each([
    `import { a } from './x.test'`,
    `import { a } from './x.test.ts'`,
    `import { a } from './x.test.tsx'`,
    `import type { A } from './x.test'`,
    `export * from './x.test'`,
    `const a = import('../components/x.test')`,
])('a file that is not a test may not import a test file: %s', (code) => {
    expect(problems(`${F}/game/model/a.ts`, code)).toEqual(['testFile']);
});

describe('localStorage', () => {
    const uses = [
        `localStorage.clear()`,
        `window.localStorage.clear()`,
        `window['localStorage'].clear()`,
        'window[`localStorage`].clear()',
        `const { localStorage: saved } = window`,
    ];

    test.each(uses)('%s is only for storage', (code) => {
        expect(problems(`${F}/storage/model/a.ts`, code)).toEqual([]);
        expect(problems(`${F}/session/hooks/a.ts`, code)).toEqual(['localStorage']);
        expect(problems('src/app/main.ts', code)).toEqual(['localStorage']);
    });
});

test('the files right in src/app use each other, with or without the extension', () => {
    expect(problems('src/app/main.ts', `import { App } from './App'`)).toEqual([]);
    expect(problems('src/app/main.ts', `import { App } from './App.tsx'`)).toEqual([]);
});

test.each([
    'src/a.ts',
    'src/helpers/a.ts',
    'src/features/a.ts',
    'src/features/game/a.ts',
    'src/features/game/index.ts',
    'src/features/game/helpers/a.ts',
    'src/features/other/model/a.ts',
    'src/features/toString/model/a.ts',
    'src/shared/a.ts',
    'src/shared/helpers/a.ts',
    'src/app/helpers/a.ts',
    'tools/a.ts',
    'tools/other/a.ts',
])('%s is out of the folders of the architecture, so it is refused', (file) => {
    expect(problems(file, '')).toEqual(['unknownPart']);
});

test('a folder inside a part has its limits', () => {
    const file = `${F}/game/components/board/A.tsx`;
    expect(problems(file, `import { b } from '../Piece'`)).toEqual([]);
    expect(problems(file, `import { s } from '../../../storage/model/s'`)).toEqual(['forbidden']);
});

test('the check applies the rule to every part, and not to test files', async () => {
    const eslint = new ESLint({
        cwd: root,
        overrideConfigFile: path.join(root, 'eslint.boundaries.config.js'),
    });
    const ruleOf = async (file: string) => {
        const config = (await eslint.calculateConfigForFile(path.join(root, file))) as
            Linter.Config | undefined;
        return config?.rules?.['token/boundaries'];
    };

    for (const file of ['src/app/main.tsx', `${F}/game/model/a.ts`, 'tools/words/a.js']) {
        expect(await ruleOf(file), file).toEqual([2]);
    }
    for (const file of ['src/app/App.test.tsx', `${F}/game/model/a.test.ts`]) {
        expect(await ruleOf(file), file).toBeUndefined();
    }
});
