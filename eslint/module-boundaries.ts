import path from 'node:path';
import type { Rule } from 'eslint';

type Use = 'types' | 'value';

const F = 'src/features';

/** The only file of the game that the word lists may use. It imports nothing. */
const PLAIN_FORM = `${F}/game/model/plain.ts`;

type Uses = Record<string, Use | 'plain form'>;

/** What every screen may use, of any domain: the shared code knows nothing of the game. */
const SHARED: Uses = {
    'src/shared/components': 'value',
    'src/shared/hooks': 'value',
    'src/shared/utils': 'value',
};

/** For the store, the only one that reaches what is saved, the words, the date and the counting. */
const EVERY_MODEL: Uses = {
    [`${F}/game/model`]: 'value',
    [`${F}/stats/model`]: 'value',
    [`${F}/daily/model`]: 'value',
    [`${F}/words/model`]: 'value',
    [`${F}/storage/model`]: 'value',
    [`${F}/i18n/model`]: 'value',
};

/**
 * The "May use" column of docs/architecture.md, for each part: a folder of a domain, of `shared` or
 * of `app`. A part may use itself. Every other pair is refused, and so is code in a folder that is not
 * here, such as those of styles and of word lists.
 */
export const MAY_USE: Record<string, Uses> = {
    [`${F}/game/model`]: {},
    [`${F}/game/hooks`]: { ...SHARED, [`${F}/game/model`]: 'types' },
    [`${F}/game/components`]: {
        ...SHARED,
        [`${F}/game/model`]: 'types',
        [`${F}/game/hooks`]: 'value',
        [`${F}/i18n/model`]: 'types',
    },

    [`${F}/stats/model`]: { [`${F}/game/model`]: 'types' },
    [`${F}/stats/components`]: {
        ...SHARED,
        [`${F}/stats/model`]: 'types',
        [`${F}/i18n/model`]: 'types',
    },

    [`${F}/daily/model`]: {},

    [`${F}/words/model`]: { [`${F}/game/model`]: 'plain form', [`${F}/words/assets`]: 'value' },

    [`${F}/storage/model`]: { [`${F}/game/model`]: 'types', [`${F}/stats/model`]: 'types' },

    [`${F}/i18n/model`]: {},

    [`${F}/session/model`]: {
        [`${F}/game/model`]: 'value',
        [`${F}/storage/model`]: 'types',
        [`${F}/words/model`]: 'types',
    },
    [`${F}/session/stores`]: { ...EVERY_MODEL, [`${F}/session/model`]: 'value' },
    [`${F}/session/utils`]: { [`${F}/session/stores`]: 'types', [`${F}/i18n/model`]: 'value' },
    [`${F}/session/hooks`]: {
        ...SHARED,
        [`${F}/session/model`]: 'value',
        [`${F}/session/stores`]: 'types',
        [`${F}/session/utils`]: 'value',
    },
    [`${F}/session/components`]: {
        ...SHARED,
        [`${F}/session/model`]: 'types',
        [`${F}/i18n/model`]: 'value',
    },

    'src/shared/components': { 'src/shared/hooks': 'value', 'src/shared/utils': 'value' },
    'src/shared/hooks': {},
    'src/shared/utils': { 'src/shared/hooks': 'value' },

    // The files right in it: the entry of the game.
    'src/app': { 'src/app/pages': 'value', 'src/app/styles': 'value' },
    'src/app/pages': {
        ...SHARED,
        [`${F}/game/model`]: 'types',
        [`${F}/game/components`]: 'value',
        [`${F}/stats/components`]: 'value',
        [`${F}/i18n/model`]: 'value',
        [`${F}/session/model`]: 'value',
        [`${F}/session/stores`]: 'value',
        [`${F}/session/utils`]: 'value',
        [`${F}/session/hooks`]: 'value',
        [`${F}/session/components`]: 'value',
    },
    'src/app/states': {
        ...SHARED,
        'src/app/styles': 'value',
        [`${F}/game/components`]: 'value',
        [`${F}/stats/components`]: 'value',
        [`${F}/session/hooks`]: 'value',
        [`${F}/session/components`]: 'value',
    },

    'tools/words': { [`${F}/game/model`]: 'plain form' },
    'tools/webkit': {},
};

/** The rules and the data of a domain, apart from the screens. */
const isModel = (part: string) => part.startsWith(`${F}/`) && part.endsWith('/model');
const STORAGE = `${F}/storage/model`;
const REACT = /^react(-[^/]+)?(\/|$)/;
/** Names the types of React declare everywhere, so no import is needed to use them. */
const REACT_GLOBALS = new Set(['React', 'ReactDOM', 'ReactDOMServer']);

/** A test file, with or without its extension. */
const TEST_FILE = /\.test(\.[^./]+)?$/;

/**
 * The part of a path: its folder in the table, however deep the file is. A file out of those
 * folders is of the folder where it is, which the table does not have, except `src/app`.
 */
function partOf(root: string, file: string): string {
    const folders = path.relative(root, file).split(path.sep);
    const [top = '', area = ''] = folders;
    if (top !== 'src' && top !== 'tools') {
        return 'the project outside src/';
    }
    const depth = top === 'tools' ? 2 : area === 'features' ? 4 : 3;
    const part = folders.slice(0, depth).join('/');
    // An import may name only the folder, which asks for its index.
    return folders.length > depth || Object.hasOwn(MAY_USE, part)
        ? part
        : folders.slice(0, -1).join('/');
}

/** Whether a path is the file of the plain form, with or without its extension. */
function isPlainForm(root: string, file: string): boolean {
    const plain = path.join(root, PLAIN_FORM);
    return file === plain || `${file}.ts` === plain;
}

/** Whether a file could be loaded in place of the plain form: another `plain.*`, or `plain/`. */
function competesWithPlainForm(root: string, file: string): boolean {
    const inGame = path.relative(path.join(root, path.dirname(PLAIN_FORM)), file);
    return /^plain[./\\]/.test(inGame) && inGame !== 'plain.ts' && !TEST_FILE.test(file);
}

/** The file an import points to, or null when it is a package. */
function targetOf(root: string, importer: string, source: string): string | null {
    const clean = source.replace(/[?#].*$/, '');
    if (/^\.{1,2}(\/|$)/.test(clean)) {
        return path.resolve(path.dirname(importer), clean);
    }
    if (clean.startsWith('/')) {
        // Vite reads a path that starts with "/" from the root of the project.
        return clean.startsWith(root + path.sep) ? clean : path.join(root, clean);
    }
    return null;
}

interface AnyNode {
    type: string;
    value?: unknown;
    expressions?: unknown[];
    quasis?: { value: { cooked?: string | null } }[];
}

/** The text of a string or of a template without expressions. */
function textOf(node: unknown): string | null {
    const { type, value, expressions, quasis } = node as AnyNode;
    if (type === 'Literal' && typeof value === 'string') {
        return value;
    }
    if (type === 'TemplateLiteral' && expressions?.length === 0) {
        return quasis?.[0]?.value.cooked ?? null;
    }
    return null;
}

export const moduleBoundaries: Rule.RuleModule = {
    meta: {
        type: 'problem',
        schema: [],
        messages: {
            forbidden: '{{from}} may not use {{to}} (docs/architecture.md, Modules).',
            onlyTypes: '{{from}} may use only types of {{to}}: write "import type".',
            onlyPlainForm: `{{from}} may use only ${PLAIN_FORM} of {{to}}.`,
            competitor: `This file could be loaded in place of ${PLAIN_FORM}: give it another name.`,
            importsNothing: `${PLAIN_FORM} may not import anything (docs/architecture.md, Modules).`,
            react: '{{from}} may not use React (docs/architecture.md, Modules).',
            testFile: 'Only a test may import a test file, which is exempt from the boundaries.',
            unknownPart: '{{from}} is not in the table of docs/architecture.md, Modules.',
            unreadable: 'This import cannot be checked: write its path as plain text.',
            localStorage: `Only ${STORAGE} may use localStorage (docs/architecture.md, Modules).`,
        },
    },

    create(context) {
        const root = context.cwd;
        const from = partOf(root, context.filename);
        const mayUse = MAY_USE[from];
        const importsNothing = isPlainForm(root, context.filename);

        if (!mayUse) {
            return {
                Program(node) {
                    context.report({ node, messageId: 'unknownPart', data: { from } });
                },
            };
        }

        if (competesWithPlainForm(root, context.filename)) {
            return {
                Program(node) {
                    context.report({ node, messageId: 'competitor' });
                },
            };
        }

        function check(node: Rule.Node, source: unknown, use: Use) {
            if (importsNothing) {
                context.report({ node, messageId: 'importsNothing' });
                return;
            }

            const text = textOf(source);
            if (text === null) {
                context.report({ node, messageId: 'unreadable' });
                return;
            }

            const target = targetOf(root, context.filename, text);
            if (target === null) {
                if (isModel(from) && REACT.test(text)) {
                    context.report({ node, messageId: 'react', data: { from } });
                }
                return;
            }

            if (TEST_FILE.test(target)) {
                context.report({ node, messageId: 'testFile' });
                return;
            }

            const to = partOf(root, target);
            // A final slash, or dots after it, ask for a folder, and path.resolve drops them.
            const isFolder = /\/\.{0,2}([?#]|$)/.test(text);
            const allowed = to === from ? 'value' : mayUse?.[to];
            if (!allowed) {
                context.report({ node, messageId: 'forbidden', data: { from, to } });
            } else if (allowed === 'types' && use === 'value') {
                context.report({ node, messageId: 'onlyTypes', data: { from, to } });
            } else if (allowed === 'plain form' && (isFolder || !isPlainForm(root, target))) {
                context.report({ node, messageId: 'onlyPlainForm', data: { from, to } });
            }
        }

        // Only a whole "import type" counts: "import { type A }" still loads the file.
        const useOf = (node: object, key: 'importKind' | 'exportKind'): Use =>
            (node as Record<string, unknown>)[key] === 'type' ? 'types' : 'value';

        function checkLocalStorage(node: Rule.Node, text: unknown) {
            if (text === 'localStorage' && from !== STORAGE) {
                context.report({ node, messageId: 'localStorage' });
            }
        }

        return {
            ImportDeclaration(node) {
                check(node, node.source, useOf(node, 'importKind'));
            },
            ExportAllDeclaration(node) {
                check(node, node.source, useOf(node, 'exportKind'));
            },
            ExportNamedDeclaration(node) {
                if (node.source) {
                    check(node, node.source, useOf(node, 'exportKind'));
                }
            },
            ImportExpression(node) {
                check(node, node.source, 'value');
            },
            // type A = import('...').A
            TSImportType(node: Rule.Node) {
                check(node, (node as unknown as { source: unknown }).source, 'types');
            },
            // import a = require('...')
            TSExternalModuleReference(node: Rule.Node) {
                check(node, (node as unknown as { expression: unknown }).expression, 'value');
            },
            "CallExpression[callee.name='require']"(node: Rule.Node) {
                check(node, (node as unknown as { arguments: unknown[] }).arguments[0], 'value');
            },
            // new URL('...', import.meta.url), which the build follows
            "NewExpression[callee.name='URL'][arguments.1.object.type='MetaProperty']"(
                node: Rule.Node
            ) {
                check(node, (node as unknown as { arguments: unknown[] }).arguments[0], 'value');
            },
            // import.meta.glob('...'), which can reach many modules at once
            "CallExpression[callee.object.type='MetaProperty'][callee.property.name=/^glob/]"(
                node: Rule.Node
            ) {
                context.report({ node, messageId: 'unreadable' });
            },
            // The build turns JSX into an import of React.
            ':not(JSXElement, JSXFragment) > :matches(JSXElement, JSXFragment)'(node: Rule.Node) {
                if (isModel(from)) {
                    context.report({ node, messageId: 'react', data: { from } });
                }
            },
            Identifier(node) {
                checkLocalStorage(node, node.name);
                if (isModel(from) && REACT_GLOBALS.has(node.name)) {
                    context.report({ node, messageId: 'react', data: { from } });
                }
            },
            Literal(node) {
                checkLocalStorage(node, node.value);
            },
            TemplateLiteral(node) {
                checkLocalStorage(node, textOf(node));
            },
        };
    },
};
