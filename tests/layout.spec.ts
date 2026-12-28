import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { STATES, boxOf, boxesOf, open, pieces } from './helpers';

const LETTERS = /^[A-Z]$/;
const NAMES = [
    'Idioma: PT, português',
    'Usar tema escuro',
    'Estatísticas',
    'Como jogar',
    'Apagar letra',
];

const letterKeys = (page: Page) => page.getByRole('button', { name: LETTERS });
const track = (page: Page) => page.getByRole('button', { name: 'Palavra do dia' }).locator('..');

const scrolls = (page: Page) =>
    page.evaluate(() => {
        const { scrollWidth, scrollHeight, clientWidth, clientHeight } = document.documentElement;
        return { sideways: scrollWidth > clientWidth, down: scrollHeight > clientHeight };
    });

/** Every size the page is checked in, and what changes among them. */
const sizes = [
    { width: 320, height: 568, layout: 'phone', down: false },
    { width: 375, height: 667, layout: 'phone', down: false },
    { width: 768, height: 1024, layout: 'phone', down: false },
    { width: 740, height: 360, layout: 'phone', down: true },
    { width: 819, height: 700, layout: 'phone', down: false },
    { width: 820, height: 700, layout: 'computer', down: false },
    { width: 1200, height: 760, layout: 'computer', down: false },
] as const;

for (const { width, height, layout, down } of sizes) {
    test.describe(`${String(width)} x ${String(height)}`, () => {
        test.use({ viewport: { width, height } });

        test('AC-UI-02: everything fits, in the sizes of the design', async ({ page }) => {
            await open(page, './');

            expect(await scrolls(page)).toEqual({ sideways: false, down });

            const board = await boxesOf(pieces(page));
            expect(board).toHaveLength(30);
            for (const piece of board) {
                expect(piece.width).toBeGreaterThanOrEqual(36);
                expect(piece.width).toBeLessThanOrEqual(layout === 'phone' ? 62 : 70);
                expect(piece.height).toBeCloseTo(piece.width, 1);
            }
            if (down) {
                expect(board[0]?.width).toBe(36);
            }

            const keys = await boxesOf(letterKeys(page));
            expect(keys).toHaveLength(26);
            for (const key of keys) {
                expect(key.width, key.text).toBeGreaterThanOrEqual(26);
                expect(key.height, key.text).toBe(48);
            }
            const enter = await boxOf(page.getByRole('button', { name: 'Enviar' }));
            const z = await boxOf(page.getByRole('button', { name: 'Z', exact: true }));
            expect(enter.width / z.width).toBeCloseTo(1.7, 1);

            const icons = await boxesOf(page.locator('header').getByRole('button'));
            for (const icon of icons.slice(0, 4)) {
                expect([icon.width, icon.height], icon.text).toEqual([44, 44]);
            }

            // Inside the page sideways, and nothing over anything else.
            const all = [...board, ...(await boxesOf(page.getByRole('button')))];
            expect(all).toHaveLength(30 + 28 + 4 + 2);
            for (const [index, a] of all.entries()) {
                expect(a.x, a.text).toBeGreaterThanOrEqual(0);
                expect(a.right, a.text).toBeLessThanOrEqual(width);
                for (const b of all.slice(index + 1)) {
                    const apart =
                        a.right <= b.x + 0.1 ||
                        b.right <= a.x + 0.1 ||
                        a.bottom <= b.y + 0.1 ||
                        b.bottom <= a.y + 0.1;
                    expect(apart, `${a.text} and ${b.text}`).toBe(true);
                }
            }

            // The mode switch is under the name on a phone, and beside it on a computer.
            const name = await boxOf(page.getByRole('heading'));
            const modes = await boxOf(track(page));
            expect(modes.y >= name.bottom ? 'phone' : 'computer').toBe(layout);
            expect(modes.width).toBeLessThanOrEqual(layout === 'phone' ? 440 : 368);
            expect(modes.x + modes.width / 2).toBeCloseTo(width / 2, 0);
        });
    });
}

test('the whole height of the mode switch answers to touch', async ({ page }) => {
    await open(page, './');
    const { x, y, right, bottom } = await boxOf(track(page));
    const middle = (x + right) / 2;

    const hit = await page.evaluate(
        (points) =>
            points.map(
                ([px = 0, py = 0]) =>
                    document.elementFromPoint(px, py)?.closest('button')?.textContent
            ),
        [
            [middle - 20, y + 1],
            [middle - 20, bottom - 1],
            [x + 1, (y + bottom) / 2],
            [middle + 20, y + 1],
            [middle + 20, bottom - 1],
            [right - 1, (y + bottom) / 2],
        ]
    );
    expect(hit).toEqual([
        ...Array.from({ length: 3 }, () => 'Palavra do dia'),
        ...Array.from({ length: 3 }, () => 'Jogo livre'),
    ]);
    expect(bottom - y).toBe(44);
});

test.describe('safe areas', () => {
    test.skip(({ browserName }) => browserName !== 'chromium', 'Only Chromium can simulate them');

    for (const [name, viewport, insets] of [
        ['a phone', { width: 375, height: 667 }, { bottom: 34, left: 0, right: 0 }],
        ['a phone on its side', { width: 740, height: 360 }, { bottom: 21, left: 47, right: 47 }],
        [
            'a large one on its side',
            { width: 852, height: 393 },
            { bottom: 21, left: 59, right: 59 },
        ],
    ] as const) {
        test(`nothing is under them on ${name}`, async ({ page }) => {
            await page.setViewportSize(viewport);
            const session = await page.context().newCDPSession(page);
            await session.send('Emulation.setSafeAreaInsetsOverride', { insets });
            await open(page, './');

            const { sideways, down } = await scrolls(page);
            expect(sideways).toBe(false);
            expect(down).toBe(viewport.height < 568);

            await page.evaluate(() => {
                window.scrollTo(0, document.documentElement.scrollHeight);
            });
            const all = [
                ...(await boxesOf(page.getByRole('button'))),
                ...(await boxesOf(pieces(page))),
                await boxOf(page.getByRole('heading')),
                await boxOf(track(page)),
            ];
            for (const box of all) {
                expect(box.x).toBeGreaterThanOrEqual(insets.left);
                expect(box.right).toBeLessThanOrEqual(viewport.width - insets.right);
                expect(box.bottom).toBeLessThanOrEqual(viewport.height - insets.bottom);
            }
            const modes = await boxOf(track(page));
            const language = await boxOf(
                page.getByRole('button', { name: 'Idioma: PT, português' })
            );
            expect(modes.right <= language.x || modes.y >= language.bottom).toBe(true);
        });
    }
});

test('nothing changes size when the font does not load', async ({ page }) => {
    const sizesOn = async (url: string) => {
        await open(page, url);
        const controls = await boxesOf(page.locator('button, [data-state]'));
        const fonts = await page.evaluate(() =>
            Array.from(document.fonts, ({ status }) => status).filter((s) => s !== 'unloaded')
        );
        return { fonts, sizes: controls.map(({ width, height }) => ({ width, height })) };
    };

    await page.setViewportSize({ width: 320, height: 568 });
    const loaded = [await sizesOn('./'), await sizesOn(STATES)];
    await page.route('**/*.woff2', (route) => route.abort());
    const failed = [await sizesOn('./'), await sizesOn(STATES)];

    expect(new Set(loaded.flatMap(({ fonts }) => fonts))).toEqual(new Set(['loaded']));
    expect(new Set(failed.flatMap(({ fonts }) => fonts))).toEqual(new Set(['error']));
    expect(failed.map(({ sizes }) => sizes)).toEqual(loaded.map(({ sizes }) => sizes));
});

test('letters with accents are inside the piece, on the baseline of the others', async ({
    page,
}) => {
    await open(page, STATES);

    const letters = await page
        .getByRole('region', { name: 'Accents' })
        .locator('[data-state]')
        .evaluateAll((elements) => {
            const context = document.createElement('canvas').getContext('2d');
            if (!context) {
                throw new Error('No canvas');
            }
            return elements.map((piece) => {
                const letter = piece.textContent;
                const { fontWeight, fontSize, fontFamily } = getComputedStyle(piece);
                context.font = `${fontWeight} ${fontSize} ${fontFamily}`;
                const ink = context.measureText(letter);

                // An empty inline block sits on the baseline.
                const line = document.createElement('span');
                const mark = document.createElement('i');
                mark.style.display = 'inline-block';
                line.append(letter, mark);
                piece.replaceChildren(line);

                const { top, height } = piece.getBoundingClientRect();
                const baseline = mark.getBoundingClientRect().bottom - top;
                return {
                    letter,
                    baseline,
                    radius: height / 2,
                    up: height / 2 - baseline + ink.actualBoundingBoxAscent,
                    down: baseline - height / 2 + ink.actualBoundingBoxDescent,
                    overflow: getComputedStyle(piece).overflow,
                };
            });
        });

    expect(letters.map(({ letter }) => letter).join('')).toContain('AÁÂÃCÇ');
    for (const { letter, baseline, radius, up, down, overflow } of letters) {
        expect(baseline, letter).toBeCloseTo(letters[0]?.baseline ?? 0, 1);
        expect(up, letter).toBeLessThan(radius - 2);
        expect(down, letter).toBeLessThan(radius - 2);
        expect(overflow, letter).toBe('visible');
    }
});

test.describe('labels of the game page', () => {
    test.use({ viewport: { width: 320, height: 568 }, colorScheme: 'light' });

    for (const name of NAMES) {
        test(`${name}: whole, inside the page, and moves nothing`, async ({ page }) => {
            await open(page, './');
            const before = await boxesOf(page.locator('button, [data-state]'));
            const button = page.getByRole('button', { name });
            const label = button.locator('[aria-hidden="true"]', { hasText: name });

            await button.hover();
            await expect(label).toBeVisible();

            const at = await boxOf(label);
            const from = await boxOf(button);
            expect(at.x).toBeGreaterThanOrEqual(0);
            expect(at.y).toBeGreaterThanOrEqual(0);
            expect(at.right).toBeCloseTo(from.right, 0);
            const distance = name === 'Apagar letra' ? from.y - at.bottom : at.y - from.bottom;
            expect(distance).toBeCloseTo(6, 0);
            expect(
                await label.evaluate(({ scrollWidth, clientWidth }) => scrollWidth <= clientWidth)
            ).toBe(true);
            const strip = (boxes: typeof before) => boxes.map(({ x, y }) => ({ x, y }));
            expect(strip(await boxesOf(page.locator('button, [data-state]')))).toEqual(
                strip(before)
            );
            expect(await scrolls(page)).toEqual({ sideways: false, down: false });

            await page.keyboard.press('Escape');
            await expect(label).toHaveCount(0);
        });
    }

    test('Tab reaches every control, both modes included, and shows the labels', async ({
        page,
    }) => {
        await open(page, './');
        const reached: string[] = [];
        for (let press = 0; press < 34; press++) {
            await page.keyboard.press('Tab');
            const focused = page.locator(':focus');
            const name = await focused.evaluate((element) => element.ariaLabel);
            if (name) {
                await expect(focused.getByText(name)).toBeVisible();
            }
            reached.push(name ?? (await focused.textContent()) ?? '');
        }
        expect(reached).toEqual([
            ...NAMES.slice(0, 4),
            'Palavra do dia',
            'Jogo livre',
            ...Array.from('QWERTYUIOPASDFGHJKL'),
            'Enviar',
            ...Array.from('ZXCVBNM'),
            'Apagar letra',
        ]);
    });
});

test.describe('on a touch screen', () => {
    test.use({ hasTouch: true });

    test('a touch shows no label', async ({ page }) => {
        await open(page, './');
        await page.getByRole('button', { name: 'Como jogar' }).tap();
        // Longer than the 0.4 s after which a pointer would show it.
        await page.waitForTimeout(700);
        await expect(page.getByText('Como jogar')).toHaveCount(0);
    });
});
