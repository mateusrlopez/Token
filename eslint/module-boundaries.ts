import path from 'node:path';
import type { Rule } from 'eslint';

type Use = 'types' | 'value';

/** The only file of `src/game` that the word lists may use. It imports nothing. */
const PLAIN_FORM = 'src/game/plain.ts';

/** The "May use" column of docs/architecture.md. Every other pair of modules is refused. */
const MAY_USE: Record<string, Record<string, Use | 'plain form'>> = {
    'src/': { 'src/ui': 'value' },
    'src/game': {},
    'src/stats': { 'src/game': 'types' },
    'src/daily': {},
    'src/words': { 'src/game': 'plain form' },
    'src/storage': { 'src/game': 'types', 'src/stats': 'types' },
    'src/i18n': {},
    'src/session': {
        'src/game': 'value',
        'src/stats': 'value',
        'src/daily': 'value',
        'src/words': 'value',
        'src/storage': 'value',
        'src/i18n': 'value',
    },
    'src/ui': { 'src/session': 'value', 'src/i18n': 'value', 'src/game': 'types' },
    'tools/words': { 'src/game': 'plain form' },
    'tools/webkit': {},
};

/** The folders of docs/architecture.md, Inside a module. Only `index.ts` stays out of them. */
const FOLDERS: Record<string, ReadonlySet<string>> = {
    'src/ui': new Set(['pages', 'components', 'dialogs', 'hooks', 'utils', 'styles']),
};

const WITHOUT_REACT = new Set(['src/game', 'src/stats', 'src/daily']);
const REACT = /^react(-[^/]+)?(\/|$)/;
/** Names the types of React declare everywhere, so no import is needed to use them. */
const REACT_GLOBALS = new Set(['React', 'ReactDOM', 'ReactDOMServer']);

/** A test file, with or without its extension. */
const TEST_FILE = /\.test(\.[^./]+)?$/;

/** The module of a path: a folder of `src/` or `tools/`, or `src/` for the files at its root. */
function moduleOf(root: string, file: string): string {
    const [top = '', second = '', ...rest] = path.relative(root, file).split(path.sep);
    if (top !== 'src' && top !== 'tools') {
        return 'the project outside src/';
    }
    // An import may leave out the extension, so "src/ui" is the module and "src/App" is a file.
    const folder = `${top}/${second}`;
    return rest.length > 0 || Object.hasOwn(MAY_USE, folder) ? folder : `${top}/`;
}

/** Whether a file is out of the folders of its module, when the module has them. */
function isMisplaced(root: string, module: string, file: string): boolean {
    const folders = FOLDERS[module];
    const [first = '', ...rest] = path.relative(path.join(root, module), file).split(path.sep);
    return folders !== undefined && !(rest.length > 0 ? folders.has(first) : first === 'index.ts');
}

/** Whether a path is the file of the plain form, with or without its extension. */
function isPlainForm(root: string, file: string): boolean {
    const plain = path.join(root, PLAIN_FORM);
    return file === plain || `${file}.ts` === plain;
}

/** Whether a file could be loaded in place of the plain form: another `plain.*`, or `plain/`. */
function competesWithPlainForm(root: string, file: string): boolean {
    const inGame = path.relative(path.join(root, 'src/game'), file);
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
            misplaced: '{{from}} has only index.ts and these folders: {{folders}}.',
            unknownModule: '{{from}} is not a module of docs/architecture.md.',
            unreadable: 'This import cannot be checked: write its path as plain text.',
            localStorage: 'Only src/storage may use localStorage (docs/architecture.md, Modules).',
        },
    },

    create(context) {
        const root = context.cwd;
        const from = moduleOf(root, context.filename);
        const mayUse = MAY_USE[from];
        const importsNothing = isPlainForm(root, context.filename);

        if (!mayUse) {
            return {
                Program(node) {
                    context.report({ node, messageId: 'unknownModule', data: { from } });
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
                if (WITHOUT_REACT.has(from) && REACT.test(text)) {
                    context.report({ node, messageId: 'react', data: { from } });
                }
                return;
            }

            if (TEST_FILE.test(target)) {
                context.report({ node, messageId: 'testFile' });
                return;
            }

            const to = moduleOf(root, target);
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
            if (text === 'localStorage' && from !== 'src/storage') {
                context.report({ node, messageId: 'localStorage' });
            }
        }

        return {
            Program(node) {
                if (isMisplaced(root, from, context.filename)) {
                    const folders = [...(FOLDERS[from] ?? [])].join(', ');
                    context.report({ node, messageId: 'misplaced', data: { from, folders } });
                }
            },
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
                if (WITHOUT_REACT.has(from)) {
                    context.report({ node, messageId: 'react', data: { from } });
                }
            },
            Identifier(node) {
                checkLocalStorage(node, node.name);
                if (WITHOUT_REACT.has(from) && REACT_GLOBALS.has(node.name)) {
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
