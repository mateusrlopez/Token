// @vitest-environment node
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { expect, test } from 'vitest';

const root = path.join(import.meta.dirname, 'src');
const THEMES = path.join('app', 'styles', 'themes.css');

const NAMES =
    `aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet
    brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan
    darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta
    darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue
    darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey
    dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray
    green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush
    lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen
    lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey
    lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue
    mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise
    mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive
    olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip
    peachpuff peru pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown
    salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow
    springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow
    yellowgreen`.split(/\s+/);

const COLOR = new RegExp(
    [
        String.raw`(?:#|%23)(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![\w-])`,
        String.raw`(?<![\w-])(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(`,
        String.raw`(?<![\w-])(?:${NAMES.join('|')})(?![\w-])`,
    ].join('|'),
    'gi'
);

const colorsIn = (text: string) => text.match(COLOR) ?? [];

/** The values of the declarations: a class or a file may be called "red". */
function colorsInCss(css: string): string[] {
    const code = css.replace(/\/\*[\s\S]*?\*\//g, '');
    return [...code.matchAll(/:([^;{}]*)(?=[;}])/g)].flatMap(([, value = '']) => colorsIn(value));
}

/** The texts written in the code, except the paths of imports. */
function colorsInScript(code: string): string[] {
    const found: string[] = [];
    const visit = (node: ts.Node) => {
        if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
            return;
        }
        if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node)) {
            found.push(...colorsIn(node.text));
        } else if (ts.isTemplateMiddleOrTemplateTail(node)) {
            found.push(...colorsIn(node.text));
        }
        ts.forEachChild(node, visit);
    };
    visit(ts.createSourceFile('a.tsx', code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX));
    return found;
}

const read = (file: string) => readFileSync(path.join(root, file), 'utf8');
const files = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter(
    (file) => /\.(css|tsx?)$/.test(file) && !/\.test\.tsx?$/.test(file)
);

test('only the file of the themes has literal colors', () => {
    expect(files).toContain(path.join('features', 'game', 'components', 'Piece.module.css'));
    expect(files).toContain(path.join('features', 'game', 'components', 'Piece.tsx'));

    const found = files
        .filter((file) => file !== THEMES)
        .map((file) => {
            const text = read(file);
            return [file, file.endsWith('.css') ? colorsInCss(text) : colorsInScript(text)];
        })
        .filter(([, colors]) => colors?.length);
    expect(found).toEqual([]);
    expect(colorsInCss(read(THEMES))).toContain('#4a2150');
});

test.each([
    'a { color: #fff }',
    'a { color: red; }',
    'a { border: 1px solid White; }',
    'a { --mix: rgb(0 0 0 / 50%); }',
    'a { background: color-mix(in srgb, var(--key), black 8%); }',
    "a { background: url('data:image/svg+xml,%23a1b2c3'); }",
])('a color is found in CSS: %s', (css) => {
    expect(colorsInCss(css)).toHaveLength(1);
});

test.each([
    'const a = <path fill="#4a2150" />;',
    "const a = <p style={{ color: 'red' }} />;",
    'const a = `1px solid ${b} hsl(0 0% 0%)`;',
])('a color is found in TSX: %s', (code) => {
    expect(colorsInScript(code)).toHaveLength(1);
});

test('what is not a color passes', () => {
    expect(colorsInCss('.red { color: var(--red); fill: none; stroke: currentColor; }')).toEqual(
        []
    );
    expect(colorsInScript("import a from './red'; const b = <a href='#root'>red</a>;")).toEqual([]);
});
