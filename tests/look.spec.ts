import { readFileSync } from 'node:fs';
import path from 'node:path';
import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { STATES, boxOf, boxesOf, open, pointAt, test } from './helpers';

type Color = [red: number, green: number, blue: number, alpha: number];
type Theme = 'dark' | 'light';

/** The table of colors of docs/design.md: the color of each role in each theme. */
function designColors(): Map<string, Record<Theme, Color>> {
    const design = readFileSync(path.join(import.meta.dirname, '../docs/design.md'), 'utf8');
    const table = /## Colors([\s\S]*?)\n## /.exec(design)?.[1] ?? '';
    const colorsOf = (cell: string) =>
        cell.split(' / ').map((text): Color => {
            const [, hex = '', percent = '100'] = /#([0-9a-f]{6})`(?: at (\d+)%)?/.exec(text) ?? [];
            const channel = (start: number) => parseInt(hex.slice(start, start + 2), 16);
            return [channel(0), channel(2), channel(4), Number(percent) / 100];
        });

    const roles = new Map<string, Record<Theme, Color>>();
    for (const line of table.split('\n').filter((row) => row.includes('`#'))) {
        const [, names = '', dark = '', light = ''] = line.split('|').map((cell) => cell.trim());
        for (const [index, name] of names.split(' / ').entries()) {
            const [darkColor, lightColor] = [colorsOf(dark)[index], colorsOf(light)[index]];
            if (!darkColor || !lightColor) {
                throw new Error(`No color for ${name}`);
            }
            roles.set(name, { dark: darkColor, light: lightColor });
        }
    }
    return roles;
}

const DESIGN = designColors();

function designColor(role: string, theme: Theme): Color {
    const color = DESIGN.get(role)?.[theme];
    if (!color) {
        throw new Error(`docs/design.md has no color "${role}"`);
    }
    return color;
}

/** Reads `rgb(…)`, `rgba(…)` and `color(srgb …)`, the forms browsers answer with. */
function parse(css: string): Color {
    const [red = NaN, green = NaN, blue = NaN, alpha = 1] = (
        css.match(/[\d.]+(?:e-?\d+)?/g) ?? []
    ).map(Number);
    const scale = css.startsWith('color(srgb') ? 255 : 1;
    return [red * scale, green * scale, blue * scale, alpha];
}

const mix = (a: Color, b: Color, amount: number): Color => [
    a[0] + (b[0] - a[0]) * amount,
    a[1] + (b[1] - a[1]) * amount,
    a[2] + (b[2] - a[2]) * amount,
    1,
];

function expectColor(actual: Color, expected: Color, what: string) {
    const far = actual.some((value, index) => {
        const difference = Math.abs(value - (expected[index] ?? NaN));
        return !(difference <= (index === 3 ? 0.01 : 1));
    });
    expect(far, `${what}: ${actual.join(' ')} instead of ${expected.join(' ')}`).toBe(false);
}

function luminance([red, green, blue]: Color): number {
    const linear = (value: number) =>
        value / 255 <= 0.04045 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4;
    return 0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue);
}

function contrast(a: Color, b: Color): number {
    const [low = 0, high = 0] = [luminance(a), luminance(b)].sort((x, y) => x - y);
    return (high + 0.05) / (low + 0.05);
}

async function styleOf(locator: Locator, pseudo?: string) {
    const style = await locator.evaluate((element, which) => {
        const { backgroundColor, color, borderTopColor, borderTopWidth, borderTopStyle } =
            getComputedStyle(element, which);
        const { fontSize, fontWeight, content } = getComputedStyle(element, which);
        return {
            backgroundColor,
            color,
            borderTopColor,
            borderTopWidth,
            borderTopStyle,
            fontSize,
            fontWeight,
            content,
        };
    }, pseudo);
    return {
        background: parse(style.backgroundColor),
        text: parse(style.color),
        border: parse(style.borderTopColor),
        borderWidth: style.borderTopStyle === 'none' ? 0 : parseFloat(style.borderTopWidth),
        fontSize: parseFloat(style.fontSize),
        fontWeight: Number(style.fontWeight),
        content: style.content,
    };
}

/** The focus outline of a control, `offset` px away from it. */
async function expectFocusOutline(control: Locator, offset: number, color: Color) {
    const outline = await control.evaluate((element) => {
        const { outlineColor, outlineOffset, outlineStyle, outlineWidth } =
            getComputedStyle(element);
        return { outlineColor, outlineOffset, outlineStyle, outlineWidth };
    });
    expect(outline).toMatchObject({
        outlineStyle: 'solid',
        outlineWidth: '3px',
        outlineOffset: `${String(offset)}px`,
    });
    expectColor(parse(outline.outlineColor), color, 'focus');
}

/** The width of the border seen inside an unused key: none is 0. */
async function innerBorderOf(control: Locator) {
    const { content, borderWidth, border } = await styleOf(control, '::after');
    return content === 'none' || border[3] === 0 ? 0 : borderWidth;
}

async function expectNoInnerBorder(control: Locator) {
    expect(await innerBorderOf(control)).toBe(0);
}

/** 2 px, along the edge of the key, all around. */
async function expectInnerBorder(control: Locator, color: Color) {
    expect(await innerBorderOf(control)).toBe(2);
    expectColor((await styleOf(control, '::after')).border, color, 'inner border');
    const drawn = await control.evaluate((element) => {
        const { width, height } = getComputedStyle(element, '::after');
        return [parseFloat(width), parseFloat(height)];
    });
    const whole = await boxOf(control);
    expect(drawn[0]).toBeCloseTo(whole.width, 1);
    expect(drawn[1]).toBeCloseTo(whole.height, 1);
}

/** What an unused key shows inside it under the pointer. */
const expectHoveredBorder = { dark: expectNoInnerBorder, light: expectInnerBorder };

const region = (page: Page, name: string) => page.getByRole('region', { name, exact: true });
const piece = (page: Page, state: string) =>
    region(page, 'Pieces').locator(`[data-state="${state}"]:not([data-current])`);
const key = (page: Page, letter: string) =>
    region(page, 'Keys').getByRole('button', { name: letter, exact: true });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

/** The end panels have buttons with the same names. */
const iconButton = (page: Page, name: string) =>
    region(page, 'Icon buttons').getByRole('button', { name, exact: true });

const mode = (page: Page, name: string) =>
    region(page, 'Mode switch').getByRole('button', { name, exact: true });
const flag = (page: Page, where: 'with the flag' | 'loading') =>
    region(page, `Mode switch, ${where}`).getByRole('button', { name: 'Desistir', exact: true });

/** A key of a whole keyboard, which knows when it is pressed. */
const liveKey = (page: Page, name: string) =>
    region(page, 'Keyboard').getByRole('button', { name, exact: true });

/** Every kind of control: its colors, and what is mixed in when hovered or pressed. */
const CONTROLS: {
    name: string;
    find: (page: Page) => Locator;
    surface: string;
    text: string;
    mixed: string;
    /** How far from the control its focus outline is. */
    offset: number;
    /** An unused key, which in the light theme answers to the pointer with a border. */
    unusedKey?: true;
    /** Its surface after a touch, when that changes it. */
    touched?: string;
}[] = [
    {
        name: 'unused key',
        find: (page) => liveKey(page, 'Q'),
        surface: 'key',
        text: 'text',
        mixed: 'text',
        offset: 0,
        unusedKey: true,
    },
    {
        name: 'correct key',
        find: (page) => liveKey(page, 'O'),
        surface: 'correct',
        text: 'on correct',
        mixed: 'text',
        offset: 0,
    },
    {
        name: 'misplaced key',
        find: (page) => liveKey(page, 'I'),
        surface: 'misplaced',
        text: 'on misplaced',
        mixed: 'shade',
        offset: 0,
    },
    {
        name: 'absent key',
        find: (page) => liveKey(page, 'U'),
        surface: 'sunken',
        text: 'on absent',
        mixed: 'text',
        offset: 0,
    },
    {
        name: 'Enter',
        find: (page) => liveKey(page, 'Enviar'),
        surface: 'key',
        text: 'text',
        mixed: 'text',
        offset: 0,
        unusedKey: true,
    },
    {
        name: 'Backspace',
        find: (page) => liveKey(page, 'Apagar letra'),
        surface: 'key',
        text: 'text',
        mixed: 'text',
        offset: 0,
        unusedKey: true,
    },
    {
        name: 'icon button',
        find: (page) => iconButton(page, 'Estatísticas'),
        surface: 'background',
        text: 'text',
        mixed: 'text',
        offset: -3,
    },
    {
        name: 'main button',
        find: (page) => button(page, 'Jogar'),
        surface: 'piece',
        text: 'on piece',
        mixed: 'background',
        offset: 2,
    },
    {
        name: 'secondary button',
        find: (page) => button(page, 'Sair'),
        surface: 'background',
        text: 'text',
        mixed: 'text',
        offset: 2,
    },
    {
        name: 'selected mode',
        find: (page) => mode(page, 'Palavra do dia'),
        surface: 'piece',
        text: 'on piece',
        mixed: 'background',
        offset: 2,
    },
    {
        name: 'other mode',
        find: (page) => mode(page, 'Jogo livre'),
        surface: 'sunken',
        text: 'text',
        mixed: 'text',
        offset: 2,
        // It becomes the selected one.
        touched: 'piece',
    },
    {
        name: 'flag',
        find: (page) => flag(page, 'with the flag'),
        surface: 'background',
        text: 'text',
        mixed: 'text',
        offset: -3,
    },
];
const UNUSED_KEYS = CONTROLS.filter(({ unusedKey }) => unusedKey);

for (const theme of ['dark', 'light'] as const) {
    const role = (name: string) => designColor(name, theme);

    test.describe(theme, () => {
        test.use({ colorScheme: theme });

        test.beforeEach(async ({ page }) => {
            await open(page, STATES);
        });

        test('the page has every color of docs/design.md', async ({ page }) => {
            expect(DESIGN.size).toBe(17);
            for (const name of DESIGN.keys()) {
                const actual = await page.evaluate(
                    (variable) => {
                        const probe = document.body.appendChild(document.createElement('div'));
                        probe.style.backgroundColor = `var(${variable})`;
                        const { backgroundColor } = getComputedStyle(probe);
                        probe.remove();
                        return backgroundColor;
                    },
                    `--${name.replace(' ', '-')}`
                );
                expectColor(parse(actual), role(name), name);
            }
            const page_ = await styleOf(page.locator('html'));
            expectColor(page_.background, role('background'), 'page');
            expectColor(page_.text, role('text'), 'text of the page');
        });

        test('pieces have the colors of their state', async ({ page }) => {
            for (const [state, surface, text] of [
                ['typed', 'piece', 'on piece'],
                ['correct', 'correct', 'on correct'],
                ['misplaced', 'misplaced', 'on misplaced'],
                ['absent', 'sunken', 'on absent'],
            ] as const) {
                const style = await styleOf(piece(page, state));
                expectColor(style.background, role(surface), state);
                expectColor(style.text, role(text), `letter of ${state}`);
            }
            const dot = await styleOf(piece(page, 'empty'), '::after');
            expectColor(dot.background, role('dot'), 'dot');
        });

        test('a pressed key has its color without a pointer', async ({ page }) => {
            for (const [letter, surface, mixed] of [
                ['P', 'key', 'text'],
                ['R', 'correct', 'text'],
                ['S', 'misplaced', 'shade'],
                ['D', 'sunken', 'text'],
            ] as const) {
                const { background } = await styleOf(key(page, letter));
                expectColor(background, mix(role(surface), role(mixed), 0.15), letter);
            }
        });

        test('the first button of the end panel is the main one, and the other is not', async ({
            page,
        }) => {
            for (const [name, texts] of [
                ['End panel, won', ['Jogar de novo', 'Compartilhar']],
                ['End panel, lost', ['Jogar de novo', 'Compartilhar']],
                ['End panel, daily word, won', ['Compartilhar', 'Estatísticas']],
                ['End panel, new word, won', ['Jogar agora', 'Compartilhar']],
            ] as const) {
                const both = region(page, name).getByRole('button');
                await expect(both).toHaveText([...texts]);
                const main = await styleOf(both.first());
                expectColor(main.background, role('piece'), name);
                expectColor(main.text, role('on piece'), name);
                expect(main.borderWidth).toBe(0);
                const secondary = await styleOf(both.last());
                expectColor(secondary.background, role('background'), name);
                expectColor(secondary.text, role('text'), name);
                expectColor(secondary.border, role('soft text'), name);
                expect(secondary.borderWidth).toBe(2);
            }
        });

        test('the text to be copied by hand, in its box and selected', async ({ page }) => {
            await page.getByRole('button', { name: 'Copy failed, six lines' }).click();
            const box = page.getByRole('dialog').locator('p + div');
            const style = await styleOf(box);
            expectColor(style.background, role('sunken'), 'box');
            expectColor(style.text, role('text'), 'text');
            expect(style.fontWeight).toBe(700);
            const selected = await styleOf(box, '::selection');
            expectColor(selected.background, role('selection'), 'selection');
            expectColor(selected.text, role('on selection'), 'selected text');
        });

        test('the end panel has the approved sizes of text', async ({ page }) => {
            const won = region(page, 'End panel, won');
            const lost = region(page, 'End panel, lost');
            await expect(won.getByText('Você acertou em')).toHaveCSS('font-size', '19px');
            await expect(won.getByText('4 tentativas')).toHaveCSS('font-size', '42px');
            await expect(won.getByText('4 tentativas')).toHaveCSS('letter-spacing', 'normal');
            await expect(lost.getByText('A palavra era')).toHaveCSS('font-size', '19px');
            await expect(lost.getByText('LIMÃO')).toHaveCSS('font-size', '42px');
            // The accents of the answer need more room under the line.
            await expect(won.getByText('4 tentativas')).toHaveCSS('margin-top', '3px');
            await expect(lost.getByText('LIMÃO')).toHaveCSS('margin-top', '7px');
            const note = region(page, 'End panel, daily word, won').getByText('Próxima palavra em');
            await expect(note).toHaveCSS('font-size', '15px');
            await expect(note).toHaveCSS('font-weight', '700');
            expectColor((await styleOf(note)).text, role('soft text'), 'note');
        });

        test('the current row has an outline, and a message is not a selected mode', async ({
            page,
        }) => {
            const current = region(page, 'Board').locator('[data-current]');
            await expect(current).toHaveCount(2);
            const place = await styleOf(current.first());
            expect(place.borderWidth).toBe(2);
            expectColor(place.border, mix(role('background'), role('dot'), 0.55), 'outline');
            const other = region(page, 'Board').locator('[data-state="empty"]').last();
            expect((await styleOf(other)).borderWidth).toBe(0);

            for (const text of ['Faltam letras', 'Essa palavra não está na lista']) {
                const message = await styleOf(button(page, text));
                expectColor(message.background, role('background'), text);
                expectColor(message.text, role('text'), text);
                expectColor(message.border, role('text'), text);
                expect(message.borderWidth).toBe(2);
            }
        });

        for (const { name, find, surface, text, mixed, offset, unusedKey } of CONTROLS) {
            test(`${name}: at rest, hovered and pressed`, async ({ page }) => {
                const control = find(page);
                const rest = await styleOf(control);
                expectColor(rest.background, role(surface), 'at rest');
                expectColor(rest.text, role(text), 'text');
                const [size] = await boxesOf(control);

                await control.hover();
                const hovered = await styleOf(control);
                const keepsColor = unusedKey === true && theme === 'light';
                const hoveredColor = keepsColor
                    ? role(surface)
                    : mix(role(surface), role(mixed), 0.08);
                expectColor(hovered.background, hoveredColor, 'hovered');
                expect((await boxesOf(control))[0]).toMatchObject({
                    width: size?.width,
                    height: size?.height,
                });
                expectColor(hovered.text, role(text), 'text, hovered');

                await page.mouse.down();
                const pressed = await styleOf(control);
                expectColor(pressed.background, mix(role(surface), role(mixed), 0.15), 'pressed');
                expectColor(pressed.text, role(text), 'text, pressed');
                // Released elsewhere, so that it is not a click.
                await page.mouse.move(0, 0);
                await page.mouse.up();
            });

            // Apart from the mouse: in WebKit, after a click on the text of any button, the first
            // Shift+Tab stays on it.
            test(`${name}: focused with the keyboard`, async ({ page }) => {
                const control = find(page);
                await control.focus();
                await page.keyboard.press('Shift+Tab');
                await expect(control).not.toBeFocused();
                await page.keyboard.press('Tab');
                await expect(control).toBeFocused();
                await expectFocusOutline(control, offset, role('text'));
            });
        }

        for (const { name, find } of UNUSED_KEYS) {
            test(`${name}: the border inside it, at rest, hovered and pressed`, async ({
                page,
            }) => {
                const control = find(page);
                await expectNoInnerBorder(control);
                await control.hover();
                await expectHoveredBorder[theme](control, role('dot'));
                await page.mouse.down();
                await expectNoInnerBorder(control);
                // Released elsewhere, so that it is not a click.
                await page.mouse.move(0, 0);
                await page.mouse.up();
            });
        }

        test('the secondary button has a border', async ({ page }) => {
            const { borderWidth, border } = await styleOf(button(page, 'Sair'));
            expect(borderWidth).toBe(2);
            expectColor(border, role('soft text'), 'border');
        });

        test('the track of the mode switch', async ({ page }) => {
            const track = await styleOf(mode(page, 'Jogo livre').locator('..'));
            expectColor(track.background, role('sunken'), 'track');
        });

        test('the language menu: its border, its focus and its options hovered', async ({
            page,
        }) => {
            const opens = button(page, 'Language menu: pt');
            await opens.focus();
            // WebKit scrolls to it a moment later, and a scroll closes the menu.
            await expect(opens).toBeInViewport();
            await page.keyboard.press('Enter');
            const menu = page.getByRole('group', { name: 'Language', exact: true });
            const border = await styleOf(menu);
            expectColor(border.border, role('text'), 'border');
            expect(border.borderWidth).toBe(2);

            const current = menu.getByRole('button', { name: 'Português' });
            await expect(current).toBeFocused();
            await expectFocusOutline(current, 2, role('text'));

            for (const [name, surface, mixed] of [
                ['Português', 'piece', 'background'],
                ['English', 'background', 'text'],
            ] as const) {
                const option = menu.getByRole('button', { name });
                await option.hover();
                const { background } = await styleOf(option);
                expectColor(background, mix(role(surface), role(mixed), 0.08), name);
            }
        });

        test('the focus in a dialog opened with the keyboard', async ({ page }) => {
            await button(page, 'Open the dialog').focus();
            await page.keyboard.press('Enter');
            const main = page.getByRole('dialog').getByRole('button', { name: 'Entendi' });
            await expect(main).toBeFocused();
            await expectFocusOutline(main, 2, role('text'));
        });

        test('contrast of text, letters and borders (rule 3)', async ({ page }) => {
            const background = (await styleOf(page.locator('html'))).background;

            for (const { name, find } of CONTROLS) {
                const style = await styleOf(find(page));
                const large = style.fontSize >= 19 && style.fontWeight >= 700;
                expect(contrast(style.text, style.background), name).toBeGreaterThanOrEqual(
                    large ? 3 : 4.5
                );
            }
            for (const state of ['typed', 'correct', 'misplaced', 'absent']) {
                const style = await styleOf(piece(page, state));
                expect(style.fontSize).toBeGreaterThanOrEqual(19);
                expect(contrast(style.text, style.background), state).toBeGreaterThanOrEqual(3);
            }
            const secondary = await styleOf(button(page, 'Sair'));
            expect(contrast(secondary.border, background), 'border').toBeGreaterThanOrEqual(3);
            const caption = await styleOf(page.locator('figcaption').first());
            expect(contrast(caption.text, background), 'soft text').toBeGreaterThanOrEqual(4.5);
            const dot = await styleOf(piece(page, 'empty'), '::after');
            expect(contrast(dot.background, background), 'dot').toBeGreaterThanOrEqual(3);

            const icon = iconButton(page, 'Estatísticas');
            await icon.hover();
            const label = icon.getByText('Estatísticas');
            await expect(label).toBeVisible();
            const style = await styleOf(label);
            expectColor(style.background, role('background'), 'label');
            expectColor(style.text, role('text'), 'text of the label');
            expectColor(style.border, role('text'), 'border of the label');
            expect(style.borderWidth).toBe(2);
            expect(contrast(style.text, style.background), 'label').toBeGreaterThanOrEqual(4.5);
        });

        test('AC-UI-03: no mark depends on color alone (rule 4)', async ({ page }) => {
            const background = (await styleOf(page.locator('html'))).background;
            const unused = await styleOf(key(page, 'A'));

            for (const [kind, marks] of [
                [
                    'piece',
                    {
                        correct: piece(page, 'correct'),
                        misplaced: piece(page, 'misplaced'),
                        absent: piece(page, 'absent'),
                    },
                ],
                [
                    'key',
                    { correct: key(page, 'O'), misplaced: key(page, 'K'), absent: key(page, 'E') },
                ],
            ] as const) {
                const correct = await styleOf(marks.correct);
                const misplaced = await styleOf(marks.misplaced);
                const absent = await styleOf(marks.absent);

                expect(contrast(absent.background, background), kind).toBeLessThan(1.5);
                expect(contrast(correct.background, background), kind).toBeGreaterThan(2.5);
                expect(contrast(misplaced.background, background), kind).toBeGreaterThan(2.5);

                const ring = await styleOf(marks.misplaced, '::after');
                expect(ring.content, `ring of the ${kind}`).toBe('""');
                expect(ring.borderWidth, `ring of the ${kind}`).toBeGreaterThanOrEqual(1);
                expectColor(ring.border, role('on misplaced'), `ring of the ${kind}`);
                for (const other of [marks.correct, marks.absent]) {
                    expect((await styleOf(other, '::after')).content, kind).toBe('none');
                }
            }

            const absent = await styleOf(key(page, 'E'));
            expect(contrast(absent.background, unused.background)).toBeGreaterThanOrEqual(1.4);
            // Dimmed: less visible than the letter of an unused key would be in its place.
            expect(contrast(absent.text, absent.background)).toBeLessThan(
                contrast(unused.text, absent.background)
            );

            const same = (boxes: { width: number; height: number }[]) =>
                new Set(boxes.map(({ width, height }) => `${String(width)} x ${String(height)}`));
            expect(same(await boxesOf(region(page, 'Pieces').locator('[data-state]')))).toEqual(
                new Set(['48 x 48'])
            );
            const letters = region(page, 'Keys').getByRole('button', { name: /^[A-Z]$/ });
            expect(same(await boxesOf(letters)).size).toBe(1);
        });
    });
}

test('the theme follows the system with the page open, and data-theme replaces it', async ({
    page,
}) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await open(page, './');
    const html = page.locator('html');
    const expectTheme = async (theme: Theme) => {
        // The icon is of the theme it changes to: the rays of the sun, or the curve of the moon.
        const change = button(page, theme === 'dark' ? 'Usar tema claro' : 'Usar tema escuro');
        await expect(change.locator('path')).toHaveAttribute(
            'd',
            theme === 'dark' ? /M12 2\.5v2M12 19\.5v2/ : /^M20 14\.5A8\.5 8\.5/
        );
        const { background } = await styleOf(html);
        expectColor(background, designColor('background', theme), theme);
    };
    const choose = (theme: Theme) =>
        html.evaluate((element, chosen) => {
            element.dataset.theme = chosen;
        }, theme);

    await expectTheme('dark');
    await page.emulateMedia({ colorScheme: 'light' });
    await expectTheme('light');
    await choose('dark');
    await expectTheme('dark');
    await page.emulateMedia({ colorScheme: 'dark' });
    await choose('light');
    await expectTheme('light');
});

test('while loading, the keyboard is at half opacity and its keys are disabled', async ({
    page,
}) => {
    await open(page, STATES);
    const loading = region(page, 'Keyboard, loading');
    const keys = loading.getByRole('button');

    await expect(keys).toHaveCount(28);
    expect(
        await keys.evaluateAll((all) => all.every((one) => (one as HTMLButtonElement).disabled))
    ).toBe(true);
    await expect(loading.locator('[data-loading]')).toHaveCSS('opacity', '0.5');
    await expect(region(page, 'Keyboard').locator('[data-loading]')).toHaveCSS('opacity', '1');

    // It does not answer to the pointer either. In the dark theme the color of a key would change, and
    // in the light one a border would show.
    const first = keys.first();
    const lookOf = async () => [await styleOf(first), await styleOf(first, '::after')];
    for (const colorScheme of ['dark', 'light'] as const) {
        await page.emulateMedia({ colorScheme });
        await page.mouse.move(0, 0);
        const before = await lookOf();
        await pointAt(page, first);
        expect(await lookOf()).toEqual(before);
    }
});

test('while loading, the flag is at half opacity, with no label, and does not answer', async ({
    page,
}) => {
    await open(page, STATES);
    const loading = flag(page, 'loading');
    await expect(loading).toBeDisabled();
    await expect(loading).toHaveCSS('opacity', '0.5');
    await expect(flag(page, 'with the flag')).toHaveCSS('opacity', '1');
    const { background } = await styleOf(loading);
    await pointAt(page, loading);
    expect((await styleOf(loading)).background).toEqual(background);
    // Longer than the 0.4 s after which it would show.
    await page.waitForTimeout(700);
    await expect(loading.locator('span')).toHaveCount(0);
});

test.describe('on a phone', () => {
    test.skip(({ browserName }) => browserName === 'firefox', 'Firefox cannot simulate a phone');
    test.use({ hasTouch: true, isMobile: true });

    /** Touches a control, and waits for the color that it keeps. */
    async function expectAfterTouch(control: Locator, background: Color, name: string) {
        await control.tap();
        // Without this, the test would pass on a browser that never hovers after a touch.
        expect(await control.evaluate((element) => element.matches(':hover')), name).toBe(true);
        // It may still look pressed for a moment.
        await expect
            .poll(async () => (await styleOf(control)).background, { message: name })
            .toEqual(background);
    }

    test('a touch leaves no control hovered', async ({ page }) => {
        await page.emulateMedia({ colorScheme: 'light' });
        await open(page, STATES);
        expect(await page.evaluate(() => matchMedia('(hover: hover)').matches)).toBe(false);

        for (const { name, find, touched } of CONTROLS) {
            const control = find(page);
            const { background } = await styleOf(control);
            const after = touched ? designColor(touched, 'light') : background;
            await expectAfterTouch(control, after, name);
        }
    });

    test('a touch leaves no border inside an unused key', async ({ page }) => {
        await page.emulateMedia({ colorScheme: 'light' });
        await open(page, STATES);

        for (const { name, find } of UNUSED_KEYS) {
            const control = find(page);
            const { background } = await styleOf(control);
            await expectAfterTouch(control, background, name);
            expect((await styleOf(control, '::after')).content, name).toBe('none');
        }
    });
});
