// @vitest-environment node
import path from 'node:path';
import { ESLint, Linter } from 'eslint';
import tseslint from 'typescript-eslint';
import { describe, expect, test } from 'vitest';
import { MAY_USE } from './may-use.ts';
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

const SHARED = ['src/shared/components', 'src/shared/hooks', 'src/shared/utils'];
const MODELS = ['game', 'stats', 'daily', 'words', 'storage', 'i18n'].map((d) => `${F}/${d}/model`);

/**
 * The table of docs/architecture.md, written again: what each part may use, whole or only types.
 * `files`: only some files of it, which have their own tests.
 */
const TABLE: Record<string, { all?: string[]; types?: string[]; files?: string[] }> = {
    [`${F}/game/model`]: {},
    [`${F}/game/hooks`]: { all: SHARED, types: [`${F}/game/model`] },
    [`${F}/game/components`]: {
        all: [...SHARED, `${F}/game/hooks`],
        types: [`${F}/game/model`, `${F}/i18n/model`],
    },
    [`${F}/stats/model`]: { types: [`${F}/game/model`] },
    [`${F}/stats/components`]: { all: SHARED, types: [`${F}/stats/model`, `${F}/i18n/model`] },
    [`${F}/daily/model`]: {},
    [`${F}/words/model`]: { all: [`${F}/words/assets`], files: [`${F}/game/model`] },
    [`${F}/storage/model`]: { types: [`${F}/game/model`, `${F}/stats/model`] },
    [`${F}/i18n/model`]: {},
    [`${F}/session/model`]: {
        all: [`${F}/game/model`],
        types: [`${F}/storage/model`, `${F}/words/model`],
    },
    [`${F}/session/stores`]: { all: [...MODELS, `${F}/session/model`] },
    [`${F}/session/utils`]: { all: [`${F}/i18n/model`], types: [`${F}/session/stores`] },
    [`${F}/session/hooks`]: {
        all: [...SHARED, `${F}/session/model`, `${F}/session/utils`],
        types: [`${F}/session/stores`],
    },
    [`${F}/session/components`]: {
        all: [...SHARED, `${F}/i18n/model`],
        types: [`${F}/session/model`],
    },
    'src/shared/components': { all: ['src/shared/hooks', 'src/shared/utils'] },
    'src/shared/hooks': {},
    'src/shared/utils': { all: ['src/shared/hooks'] },
    'src/app': { all: ['src/app/pages', 'src/app/styles'] },
    'src/app/pages': {
        all: [
            ...SHARED,
            `${F}/game/components`,
            `${F}/stats/components`,
            `${F}/i18n/model`,
            ...['model', 'utils', 'hooks', 'components'].map((p) => `${F}/session/${p}`),
        ],
        types: [`${F}/game/model`],
        files: [`${F}/session/stores`],
    },
    'src/app/states': {
        all: [
            ...SHARED,
            'src/app/styles',
            `${F}/game/components`,
            `${F}/stats/components`,
            `${F}/i18n/model`,
            `${F}/session/hooks`,
            `${F}/session/components`,
        ],
    },
    'tools/words': { files: [`${F}/game/model`] },
    'tools/webkit': {},
};
const PARTS = Object.keys(TABLE);

test.each(PARTS)('%s uses what the table says, and nothing else', (from) => {
    const { all = [], types = [], files = [] } = TABLE[from] ?? {};
    for (const to of [...PARTS, `${F}/words/assets`, 'src/app/styles']) {
        const target = `./${path.posix.relative(from, to)}/b`;
        const expected = (use: 'value' | 'types') => {
            if (to === from || all.includes(to)) {
                return [];
            }
            if (files.includes(to)) {
                return ['onlyFiles'];
            }
            if (types.includes(to)) {
                return use === 'types' ? [] : ['onlyTypes'];
            }
            return ['forbidden'];
        };
        expect(problems(`${from}/a.ts`, `import { b } from '${target}'`), `value of ${to}`).toEqual(
            expected('value')
        );
        expect(problems(`${from}/a.ts`, `import type { B } from '${target}'`), to).toEqual(
            expected('types')
        );
    }
});

test('the rule has no part that is not here', () => {
    expect(Object.keys(MAY_USE).toSorted()).toEqual(PARTS.toSorted());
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
                expect(problems(file, code), code).toEqual(['onlyFiles']);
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

describe('the page of the game and the store', () => {
    const PAGE = 'src/app/pages/a.tsx';
    const STORES = '../../features/session/stores';

    /** Each way to take something of a file: its value, or only its types. */
    const valueOf = (target: string) => [
        `import { a } from '${target}'`,
        `import { type A } from '${target}'`,
        `import a from '${target}'`,
        `import * as a from '${target}'`,
        `import '${target}'`,
        `export { a } from '${target}'`,
        `export * from '${target}'`,
        `const a = import('${target}')`,
        `const a = import(\`${target}\`)`,
        `const a = require('${target}')`,
        `import a = require('${target}')`,
        `const a = new URL('${target}', import.meta.url)`,
    ];
    const typesOf = (target: string) => [
        `import type { A } from '${target}'`,
        `export type { A } from '${target}'`,
        `export type * from '${target}'`,
        `type A = import('${target}').A`,
    ];

    test.each([`${STORES}/useGame`, `${STORES}/useGame.ts`])('it uses the whole %s', (target) => {
        for (const code of [...valueOf(target), ...typesOf(target)]) {
            expect(problems(PAGE, code), code).toEqual([]);
        }
    });

    test.each([
        `${STORES}/gameSession`,
        `${STORES}/gameSession.ts`,
        '/src/features/session/stores/gameSession',
    ])('it uses only the types of %s', (target) => {
        for (const code of typesOf(target)) {
            expect(problems(PAGE, code), code).toEqual([]);
        }
        for (const code of valueOf(target)) {
            expect(problems(PAGE, code), code).toEqual(['onlyTypes']);
        }
    });

    test.each([
        '',
        '/',
        '/.',
        '/index',
        '/games',
        '/games.ts',
        '/records',
        '/useShown',
        '/useGame/',
        '/useGame/games',
        '/useGame.mts',
        '/useGame/../games',
        '/sub/useGame',
        '/toString',
    ])('it uses nothing of "session/stores%s", not even its types', (file) => {
        const target = `${STORES}${file}`;
        for (const code of [...valueOf(target), ...typesOf(target)]) {
            expect(problems(PAGE, code), code).toEqual(['onlyFiles']);
        }
    });

    test.each(['useGame.mts', 'useGame/index.ts', 'gameSession.d.ts'])(
        '%s could be loaded in place of one of them, so it is refused',
        (file) => {
            expect(problems(`${F}/session/stores/${file}`, '')).toEqual(['competitor']);
        }
    );

    test.each(['useGame.ts', 'useGame.test.ts', 'useGames.ts', 'gameSession.ts'])(
        '%s is not refused',
        (file) => {
            expect(problems(`${F}/session/stores/${file}`, '')).toEqual([]);
        }
    );

    test('what follows the path of a file does not hide which one it is', () => {
        for (const query of ['?raw', '#a']) {
            expect(problems(PAGE, `import a from '${STORES}/useGame.ts${query}'`)).toEqual([]);
            expect(problems(PAGE, `import a from '${STORES}/gameSession.ts${query}'`)).toEqual([
                'onlyTypes',
            ]);
        }
    });

    test('the store goes on using its own files', () => {
        expect(problems(`${F}/session/stores/a.ts`, `import { g } from './games'`)).toEqual([]);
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
        `const a = require()`,
        `const a = import.meta.glob('../components/*.ts')`,
    ])('%s cannot be checked, so it is refused', (code) => {
        expect(problems(`${F}/game/model/a.ts`, code)).toEqual(['unreadable']);
    });
});

describe('React', () => {
    const inModels = [...MODELS, `${F}/session/model`].map((model) => `${model}/a.ts`);
    const packages = ['react', 'react-dom', 'react-dom/client', 'react/jsx-runtime'];

    test.each(inModels)('%s refuses it', (file) => {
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

    test.each(inModels.map((file) => file.replace('.ts', '.tsx')))(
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
    expect(problems('src/app/main.ts', `import { pages } from './pages'`)).toEqual([]);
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
    'src/app/styles/a.ts',
    'src/features/words/assets/a.ts',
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

    for (const file of PARTS.flatMap((part) => [`${part}/a.ts`, `${part}/A.tsx`, `${part}/a.js`])) {
        expect(await ruleOf(file), file).toEqual([2]);
    }
    for (const file of ['src/app/App.test.tsx', `${F}/game/model/a.test.ts`]) {
        expect(await ruleOf(file), file).toBeUndefined();
    }
});
