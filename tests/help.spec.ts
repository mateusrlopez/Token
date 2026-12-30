import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import {
    axeViolations,
    boxOf,
    boxesOf,
    expectBoard,
    finish,
    holdAnimations,
    open,
    openGame,
    reach,
    screenKey,
    send,
    stopClock,
    tabTo,
    test,
    type,
} from './helpers';

test.use({ viewport: { width: 375, height: 740 }, colorScheme: 'light' });

const dialog = (page: Page) => page.getByRole('dialog', { name: /^(Como jogar|How to play)$/ });
const sheet = (page: Page) => dialog(page).locator('> div');
const close = (page: Page) => dialog(page).getByRole('button');
const icon = (page: Page) =>
    page.locator('header').getByRole('button', { name: /^(Como jogar|How to play)$/ });
const notice = (page: Page) => page.getByRole('dialog', { name: 'Não é possível' });
const title = (page: Page) => page.locator('main h2');
const later = (page: Page) => page.clock.runFor(500);
const marked = (page: Page) =>
    dialog(page)
        .locator('[data-state]')
        .evaluateAll((all) =>
            all.map((one) => `${one.textContent} ${one.getAttribute('data-state') ?? ''}`)
        );

/** A free game with the clock stopped. */
async function openFree(page: Page) {
    await openGame(page);
    await stopClock(page);
}

const PORTUGUESE = {
    paragraphs: [
        'Descubra a palavra de cinco letras em até seis tentativas. Digite sem acentos: o jogo os coloca para você.',
        'Só valem palavras da lista. Letras repetidas são marcadas só quantas vezes aparecem na resposta.',
        'Todo dia há uma palavra nova, à meia-noite de Brasília. No jogo livre, você joga quantas vezes quiser.',
    ],
    example: 'MILHO',
    sentences: [
        'As letras I e O estão no lugar certo.',
        'M e L existem na palavra, em outro lugar.',
        'A letra H não está na palavra.',
    ],
    marks: [
        ...['M misplaced', 'I correct', 'L misplaced', 'H absent', 'O correct'],
        ...['I correct', 'M misplaced', 'H absent'],
    ],
};
const ENGLISH = {
    paragraphs: [
        'Find the five-letter word in up to six guesses.',
        'Only words in the list count. Repeated letters are marked only as many times as they occur in the answer.',
        'There is a new word every day, at midnight in Brasília. In free play, you can play as many times as you like.',
    ],
    example: 'WOMEN',
    sentences: [
        'The letters M and N are in the right place.',
        'O and E are in the word, in another place.',
        'The letter W is not in the word.',
    ],
    marks: [
        ...['W absent', 'O misplaced', 'M correct', 'E misplaced', 'N correct'],
        ...['M correct', 'O misplaced', 'W absent'],
    ],
};

for (const [locale, expected] of [
    ['pt-BR', PORTUGUESE],
    ['en-US', ENGLISH],
] as const) {
    test.describe(locale, () => {
        test.use({ locale });

        test('AC-HELP-01: the rules and the three marks', async ({ page }) => {
            await openGame(page);
            await icon(page).click();
            await expect(dialog(page).locator('p')).toHaveText(expected.paragraphs);
            await expect(dialog(page).locator('li > span')).toHaveText(expected.sentences);
            expect(await marked(page)).toEqual(expected.marks);
            // One word for screen readers, and no letter beside the sentences.
            await expect(dialog(page).getByRole('img')).toHaveAccessibleName(expected.example);
            await expect(dialog(page).getByRole('listitem')).toHaveCount(3);
            await expect(
                dialog(page).locator('li [data-state]').first().locator('..')
            ).toHaveAttribute('aria-hidden', 'true');
        });
    });
}

test('AC-HELP-01: it never opens by itself, and nothing about it is saved', async ({ page }) => {
    await openFree(page);
    await page.clock.runFor(5000);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    const saved = () => page.evaluate(() => JSON.stringify(localStorage));
    const before = await saved();
    await icon(page).click();
    await expect(dialog(page)).toBeVisible();
    await later(page);
    await close(page).click();
    await expect(dialog(page)).toHaveCount(0);
    expect(await saved()).toBe(before);
});

test('AC-HELP-01: at any moment, and the game goes on as it was', async ({ page }) => {
    await openFree(page);
    await send(page, 'MILHO', 'LI');
    await expect(screenKey(page, 'Faltam letras')).toBeVisible();
    await icon(page).click();
    await expect(dialog(page)).toBeVisible();
    await expect(page.getByText('Faltam letras')).toHaveCount(0);
    await page.keyboard.press('A');
    await later(page);
    await page.keyboard.press('Escape');
    await expect(dialog(page)).toHaveCount(0);
    await expectBoard(page, 'MILHO', 'LI');
    await type(page, 'MAO');
    await page.keyboard.press('Enter');
    await expect(title(page)).toBeFocused();
    await later(page);
    await icon(page).click();
    await expect(dialog(page)).toBeVisible();
});

test('AC-HELP-01: while the words do not load', async ({ page }) => {
    await page.route('**/pt*.txt', (route) => route.abort());
    await open(page, './');
    await stopClock(page);
    await icon(page).click();
    await expect(dialog(page)).toBeVisible();
    await later(page);
    await close(page).click();
    await expect(dialog(page)).toHaveCount(0);
});

for (const key of ['Enter', 'Space']) {
    test(`${key} on the icon opens it, not while held closes it, and gives the focus back`, async ({
        page,
    }) => {
        await openFree(page);
        await tabTo(page, 'Como jogar');
        await page.keyboard.down(key);
        await expect(close(page)).toBeFocused();
        await page.clock.runFor(600);
        await page.keyboard.down(key);
        await page.keyboard.up(key);
        await expect(dialog(page)).toBeVisible();
        await page.keyboard.press(key);
        await expect(dialog(page)).toHaveCount(0);
        await expect(icon(page)).toBeFocused();
    });
}

test.describe('with motion', () => {
    test.use({ reducedMotion: 'no-preference' });

    for (const { word, wins, then } of [
        {
            word: 'MILHO',
            wins: false,
            then: async (page: Page) => {
                await type(page, 'A');
                await expectBoard(page, 'MILHO', 'A');
            },
        },
        {
            word: 'LIMAO',
            wins: true,
            then: async (page: Page) => {
                await expect(title(page)).toBeFocused();
            },
        },
    ]) {
        test(`opened during the reveal of ${word}: it ends, and shows its result`, async ({
            page,
        }) => {
            await holdAnimations(page);
            await openFree(page);
            await type(page, word);
            await finish(page);
            await page.keyboard.press('Enter');
            await reach(page, 500);
            await icon(page).click();
            await expect(dialog(page)).toBeVisible();
            await expectBoard(page, wins ? 'LIMÃO' : 'MILHO');
            await expect(screenKey(page, 'Desistir')).toHaveCount(wins ? 0 : 1);
            await later(page);
            await close(page).click();
            await expect(dialog(page)).toHaveCount(0);
            await then(page);
        });
    }
});

test('AC-DATA-03: saving refused while it is open, the notice waits for it', async ({ page }) => {
    let arrive: () => void = () => undefined;
    const arrived = new Promise<void>((resolve) => {
        arrive = resolve;
    });
    await page.route('**/pt*.txt', async (route) => {
        await arrived;
        await route.continue();
    });
    await page.addInitScript(() => {
        Storage.prototype.setItem = () => {
            throw new DOMException('Full', 'QuotaExceededError');
        };
    });
    await page.goto('./');
    await icon(page).click();
    await expect(dialog(page)).toBeVisible();
    arrive();
    await expect(page.locator('[data-current]')).toHaveCount(5);
    await expect(notice(page)).toHaveCount(0);
    await page.waitForTimeout(500);
    await close(page).click();
    await expect(dialog(page)).toHaveCount(0);
    await expect(notice(page)).toBeVisible();
});

test('at 740 x 360 it scrolls inside, with the keys too, and the page does not', async ({
    page,
}) => {
    await page.setViewportSize({ width: 740, height: 360 });
    await openGame(page);
    await icon(page).click();
    const inside = () => sheet(page).evaluate((one) => Math.round(one.scrollTop));
    const most = await sheet(page).evaluate((one) => one.scrollHeight - one.clientHeight);
    expect(most).toBeGreaterThan(80);
    await page.keyboard.press('ArrowDown');
    await expect.poll(inside).toBeGreaterThan(0);
    await page.keyboard.press('End');
    await expect.poll(inside).toBe(most);
    const last = await boxOf(dialog(page).locator('p').last());
    expect(last.bottom).toBeLessThanOrEqual(360 - 20);
    await page.keyboard.press('Home');
    await expect.poll(inside).toBe(0);
    await page.mouse.move(300, 200);
    await page.mouse.wheel(0, 500);
    await expect.poll(inside).toBe(most);
    expect(await page.evaluate(() => Math.round(window.scrollY))).toBe(0);
});

for (const { width, height, piece, size, gap } of [
    { width: 320, height: 568, piece: 36, size: '14.5px', gap: 6 },
    { width: 374, height: 700, piece: 36, size: '14.5px', gap: 6 },
    { width: 375, height: 740, piece: 44, size: '16px', gap: 10 },
    { width: 768, height: 1024, piece: 44, size: '16px', gap: 10 },
    { width: 1200, height: 760, piece: 44, size: '16px', gap: 10 },
] as const) {
    for (const locale of ['pt-BR', 'en-US'] as const) {
        test.describe(`${String(width)} x ${String(height)}, ${locale}`, () => {
            test.use({ viewport: { width, height }, locale });

            test('the approved sizes, and all of it in view', async ({ page }) => {
                await openGame(page);
                await icon(page).click();
                const whole = await boxOf(sheet(page));
                expect(whole.y).toBeGreaterThanOrEqual(0);
                expect(whole.bottom).toBeLessThanOrEqual(height);
                expect(
                    await sheet(page).evaluate((one) => [
                        one.scrollWidth <= one.clientWidth,
                        one.scrollHeight <= one.clientHeight,
                    ])
                ).toEqual([true, true]);
                for (const paragraph of await dialog(page).locator('p').all()) {
                    await expect(paragraph).toHaveCSS('font-size', size);
                }
                await expect(dialog(page).locator('li').first()).toHaveCSS(
                    'font-size',
                    width < 375 ? size : '15px'
                );
                const all = await boxesOf(dialog(page).locator('[data-state]'));
                expect(all.map((one) => one.width)).toEqual([
                    ...Array.from({ length: 5 }, () => 44),
                    ...Array.from({ length: 3 }, () => piece),
                ]);
                expect(all.every((one) => one.width === one.height)).toBe(true);
                expect((all[1]?.x ?? 0) - (all[0]?.right ?? 0)).toBeCloseTo(6, 1);
                const rows = await boxesOf(dialog(page).locator('li'));
                expect((rows[1]?.y ?? 0) - (rows[0]?.bottom ?? 0)).toBeCloseTo(gap, 1);
                const sentences = await boxesOf(dialog(page).locator('li > span'));
                const left = (await boxOf(dialog(page).locator('p').first())).x;
                expect(new Set(sentences.map(({ x }) => x - left))).toEqual(new Set([58]));
            });
        });
    }
}

for (const colorScheme of ['dark', 'light'] as const) {
    test.describe(`axe, ${colorScheme}`, () => {
        test.use({ colorScheme });

        test('nothing to correct', async ({ page }) => {
            await openGame(page);
            await icon(page).click();
            await expect(dialog(page)).toBeVisible();
            expect(await axeViolations(page)).toEqual([]);
        });
    });
}
