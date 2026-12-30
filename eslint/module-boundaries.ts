import path from 'node:path';
import type { Rule } from 'eslint';
import { F, MAY_USE, type Files, type Use } from './may-use.ts';

/** The rules and the data of a domain, apart from the screens. */
const isModel = (part: string) => part.startsWith(`${F}/`) && part.endsWith('/model');
const STORAGE = `${F}/storage/model`;
const PLAIN_FORM = `${F}/game/model/plain.ts`;
const REACT = /^react(-[^/]+)?(\/|$)/;
/** Names the types of React declare everywhere, so no import is needed to use them. */
const REACT_GLOBALS = new Set(['React', 'ReactDOM', 'ReactDOMServer']);

/** A test file, with or without its extension. */
const TEST_FILE = /\.test(\.[^./]+)?$/;

/** How many folders the name of a part has. */
function depthOf(top: string, area: string): number {
    if (top === 'tools') {
        return 2;
    }
    return area === 'features' ? 4 : 3;
}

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
    const depth = depthOf(top, area);
    const part = folders.slice(0, depth).join('/');
    // An import may name only the folder, which asks for its index.
    return folders.length > depth || Object.hasOwn(MAY_USE, part)
        ? part
        : folders.slice(0, -1).join('/');
}

/** The files that some part may use alone, by their path from the root. */
const NAMED_FILES = Object.values(MAY_USE).flatMap((uses) =>
    Object.entries(uses).flatMap(([part, allowed]) =>
        typeof allowed === 'string' ? [] : Object.keys(allowed).map((name) => `${part}/${name}`)
    )
);

/**
 * The file that this one could be loaded in place of, when the import has no extension: for
 * `plain.ts`, another `plain.*` or anything in `plain/`.
 */
function competitorOf(root: string, file: string): string | undefined {
    if (TEST_FILE.test(file)) {
        return undefined;
    }
    const own = path.relative(root, file).split(path.sep).join('/');
    return NAMED_FILES.find((named) => {
        const start = named.slice(0, -path.extname(named).length);
        return own !== named && (own.startsWith(`${start}.`) || own.startsWith(`${start}/`));
    });
}

/** What a part may use of a file of another. `file`: its path inside that part, null for a folder. */
function useIn(allowed: Use | Files, file: string | null): Use | undefined {
    if (typeof allowed === 'string') {
        return allowed;
    }
    // An import may have no extension.
    const names = file === null ? [] : [file, `${file}.ts`];
    return Object.entries(allowed).find(([name]) => names.includes(name))?.[1];
}

/** What is wrong with this use, if anything. */
function refusalOf(allowed: Use | Files | undefined, file: string | null, use: Use) {
    if (!allowed) {
        return 'forbidden';
    }
    const most = useIn(allowed, file);
    if (!most) {
        return 'onlyFiles';
    }
    return most === 'types' && use === 'value' ? 'onlyTypes' : null;
}

/** The file an import points to, or null when it is a package. */
function targetOf(root: string, importer: string, source: string): string | null {
    const [clean = ''] = source.split(/[?#]/, 1);
    if (/^\.{1,2}(\/|$)/.test(clean)) {
        return path.resolve(path.dirname(importer), clean);
    }
    if (clean.startsWith('/')) {
        // Vite reads a path that starts with "/" from the root of the project.
        return clean.startsWith(root + path.sep) ? clean : path.join(root, clean);
    }
    return null;
}

/** A property of a node, also one that the types of ESLint do not have, as those of TypeScript. */
const read = (node: object, key: string): unknown => Reflect.get(node, key);

interface TextNode {
    type: string;
    value?: unknown;
    expressions?: unknown[];
    quasis?: { value: { cooked?: string | null } }[];
}

const isNode = (node: unknown): node is TextNode =>
    typeof node === 'object' && node !== null && 'type' in node;

/** The text of a string or of a template without expressions. */
function textOf(node: unknown): string | null {
    if (!isNode(node)) {
        return null;
    }
    const { type, value, expressions, quasis } = node;
    if (type === 'Literal' && typeof value === 'string') {
        return value;
    }
    if (type === 'TemplateLiteral' && expressions?.length === 0) {
        return quasis?.[0]?.value.cooked ?? null;
    }
    return null;
}

/** The first argument of a call. */
function firstOf(node: object): unknown {
    const all = read(node, 'arguments');
    return Array.isArray(all) ? all[0] : undefined;
}

export const moduleBoundaries: Rule.RuleModule = {
    meta: {
        type: 'problem',
        schema: [],
        messages: {
            forbidden: '{{from}} may not use {{to}} (docs/architecture.md, Modules).',
            onlyTypes: '{{from}} may use only types of {{to}}: write "import type".',
            onlyFiles: '{{from}} may use only {{files}} of {{to}} (docs/architecture.md, Modules).',
            competitor: 'This file could be loaded in place of {{file}}: give it another name.',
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
        const importsNothing = context.filename === path.join(root, PLAIN_FORM);
        const competitor = competitorOf(root, context.filename);

        if (!mayUse) {
            return {
                Program(node) {
                    context.report({ node, messageId: 'unknownPart', data: { from } });
                },
            };
        }

        if (competitor) {
            return {
                Program(node) {
                    context.report({ node, messageId: 'competitor', data: { file: competitor } });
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
            if (to === from) {
                return;
            }
            // A final slash, or dots after it, ask for a folder, and path.resolve drops them.
            const isFolder = /\/\.{0,2}([?#]|$)/.test(text);
            const file = isFolder ? null : path.relative(path.join(root, to), target);
            const allowed = mayUse?.[to];
            const messageId = refusalOf(allowed, file, use);
            if (messageId) {
                const files = typeof allowed === 'object' ? Object.keys(allowed).join(', ') : '';
                context.report({ node, messageId, data: { from, to, files } });
            }
        }

        // Only a whole "import type" counts: "import { type A }" still loads the file.
        const useOf = (node: object, key: 'importKind' | 'exportKind'): Use =>
            read(node, key) === 'type' ? 'types' : 'value';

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
                check(node, read(node, 'source'), 'types');
            },
            // import a = require('...')
            TSExternalModuleReference(node: Rule.Node) {
                check(node, read(node, 'expression'), 'value');
            },
            "CallExpression[callee.name='require']"(node: Rule.Node) {
                check(node, firstOf(node), 'value');
            },
            // new URL('...', import.meta.url), which the build follows
            "NewExpression[callee.name='URL'][arguments.1.object.type='MetaProperty']"(
                node: Rule.Node
            ) {
                check(node, firstOf(node), 'value');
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
