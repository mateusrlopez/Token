import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import {
    axeViolations,
    boardOf,
    boxOf,
    boxesOf,
    expectBoard,
    open,
    openGame,
    pieces,
    screenKey,
    send,
    type,
} from './helpers';

const LOSS = ['AUDIO', 'MILHO', 'LIMPO', 'LENCO', 'LINHO', 'LIMBO'];
const LOSS_SHOWN = ['ÁUDIO', 'MILHO', 'LIMPO', 'LENÇO', 'LINHO', 'LIMBO'];
const MISSING = 'Faltam letras';
const NOT_IN_LIST = 'Essa palavra não está na lista';

const title = (page: Page) => page.getByRole('heading', { level: 2 });
const again = (page: Page) => screenKey(page, 'Jogar de novo');
const focused = (page: Page) => page.evaluate(() => document.activeElement?.textContent ?? '');
const outlined = (page: Page) =>
    page.evaluate(
        () =>
            [...document.querySelectorAll('button, h2')].filter(
                (one) => getComputedStyle(one).outlineStyle !== 'none'
            ).length
    );
const noControlFocused = (page: Page) =>
    expect.poll(() => page.evaluate(() => document.activeElement?.tagName)).toBe('BODY');

/** Reaches a control as a player does. */
async function tabTo(page: Page, name: string) {
    const control = screenKey(page, name);
    for (let press = 0; press < 40; press++) {
        await page.keyboard.press('Tab');
        if (await control.evaluate((element) => element === document.activeElement)) {
            return;
        }
    }
    throw new Error(`Tab does not reach ${name}`);
}

/** Stops the clock of the page, which then moves only with `runFor`. */
async function openWithClock(page: Page, answer?: string) {
    await page.clock.install({ time: 0 });
    await openGame(page, answer);
    await page.clock.pauseAt(3_600_000);
}

test.describe('AC-INPUT-01: a whole game with one keyboard', () => {
    test('physical: a win, with accents and marks (AC-PT-02, AC-GAME-06)', async ({ page }) => {
        await openGame(page);
        await send(page, 'audio');
        await expectBoard(page, 'ÁUDIO');
        const mark = (letter: string) => screenKey(page, letter);
        await expect(mark('I')).toHaveAttribute('data-mark', 'misplaced');
        await expect(mark('U')).toHaveAttribute('data-mark', 'absent');
        await expect(mark('O')).toHaveAttribute('data-mark', 'correct');

        await send(page, 'MILHO');
        await expect(mark('I')).toHaveAttribute('data-mark', 'correct');
        await expect(mark('L')).toHaveAttribute('data-mark', 'misplaced');
        await expect(mark('Z')).not.toHaveAttribute('data-mark');

        await send(page, 'LIMAO');
        await expectBoard(page, 'ÁUDIO', 'MILHO', 'LIMÃO');
        await expect(title(page)).toHaveText('Você acertou em 3 tentativas');
        await expect(title(page)).toBeFocused();
        expect(await outlined(page)).toBe(0);

        // AC-GAME-07: no more letters.
        await type(page, 'ABC');
        await page.keyboard.press('Backspace');
        await expectBoard(page, 'ÁUDIO', 'MILHO', 'LIMÃO');

        await tabTo(page, 'Jogar de novo');
        await expect.poll(async () => (await outlined(page)) === 1).toBe(true);
        await page.waitForTimeout(500);
        await page.keyboard.press('Enter');
        await expectBoard(page);
        await noControlFocused(page);
        await send(page, 'LI');
        await expect(screenKey(page, MISSING)).toBeVisible();
    });

    test('physical: a loss', async ({ page }) => {
        await openGame(page);
        await send(page, ...LOSS);
        await expectBoard(page, ...LOSS_SHOWN);
        await expect(title(page)).toHaveText('A palavra era LIMÃO');
        await expect(title(page)).toBeFocused();
    });

    for (const [end, words, shown, text] of [
        ['a win', ['MILHO', 'LIMAO'], ['MILHO', 'LIMÃO'], 'Você acertou em 2 tentativas'],
        ['a loss', LOSS, LOSS_SHOWN, 'A palavra era LIMÃO'],
    ] as const) {
        test(`on the screen, with the mouse: ${end}`, async ({ page }) => {
            await openGame(page);
            await screenKey(page, 'Z').click();
            await screenKey(page, 'Apagar letra').click();
            await expectBoard(page);
            for (const word of words) {
                for (const letter of word) {
                    await screenKey(page, letter).click();
                }
                await screenKey(page, 'Enviar').click();
            }
            await expectBoard(page, ...shown);
            await expect(title(page)).toHaveText(text);
            await expect(title(page)).toBeFocused();

            await page.waitForTimeout(500);
            await again(page).click();
            await expectBoard(page);
            await noControlFocused(page);
        });
    }
});

test('AC-GAME-07: the right word in the sixth attempt wins', async ({ page }) => {
    await openGame(page);
    await send(page, ...LOSS.slice(0, 5), 'LIMAO');
    await expect(title(page)).toHaveText('Você acertou em 6 tentativas');
});

test('a win in one attempt says "tentativa"', async ({ page }) => {
    await openGame(page);
    await send(page, 'LIMAO');
    await expect(title(page)).toHaveText('Você acertou em 1 tentativa');
});

test('AC-PT-03: a winning guess has the form of the answer, another the most common', async ({
    page,
    context,
}) => {
    await openGame(page, 'SABIÁ');
    await send(page, 'SABIA');
    await expectBoard(page, 'SABIÁ');
    await expect(title(page)).toHaveText('Você acertou em 1 tentativa');

    const other = await context.newPage();
    await openGame(other, 'LIMÃO');
    await send(other, 'SABIA');
    await expectBoard(other, 'SABIA');
    await expect(title(other)).toHaveCount(0);
});

test.describe('the list of words', () => {
    test('while it loads, keys are ignored and not kept', async ({ page }) => {
        let arrive: () => void = () => undefined;
        const arrived = new Promise<void>((resolve) => {
            arrive = resolve;
        });
        await page.route('**/pt*.txt', async (route) => {
            await arrived;
            await route.continue();
        });
        await page.goto('./');
        await expect(screenKey(page, 'A')).toBeDisabled();
        await expect(page.locator('[data-current]')).toHaveCount(0);
        await type(page, 'LI');
        await page.keyboard.press('Enter');
        await screenKey(page, 'M').click({ force: true });

        arrive();
        await expect(screenKey(page, 'A')).toBeEnabled();
        await expect(page.locator('[data-current]')).toHaveCount(5);
        await expectBoard(page);
        await expect(screenKey(page, MISSING)).toHaveCount(0);
    });

    for (const [failure, answer] of [
        ['fails', 'abort'],
        ['is a page with status 200', 'page'],
    ] as const) {
        test(`when it ${failure}, the page stays as it is, with no uncaught error`, async ({
            page,
        }) => {
            const errors: string[] = [];
            page.on('pageerror', ({ message }) => errors.push(message));
            await page.route('**/pt*.txt', (route) =>
                answer === 'abort' ? route.abort() : route.fulfill({ body: '<html></html>' })
            );
            await open(page, './');
            await type(page, 'LI');
            await expect(screenKey(page, 'A')).toBeDisabled();
            await expectBoard(page);
            expect(errors).toEqual([]);
        });
    }
});

test.describe('typing', () => {
    test('AC-INPUT-02: accents type their letter, and the rest is ignored', async ({ page }) => {
        await openGame(page);
        await page.evaluate(() => {
            const keys = ['á', 'ß', 'Ç', 'ſ', 'ı', 'Dead', '7', 'ñ', 'Process', '.', 'F1', 'z'];
            for (const key of keys) {
                document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
            }
        });
        await expectBoard(page, 'ACNZ');
    });

    test('AC-INPUT-04: a held key does not repeat, except Backspace', async ({ page }) => {
        await openGame(page);
        for (let repeat = 0; repeat < 3; repeat++) {
            await page.keyboard.down('l');
        }
        await page.keyboard.up('l');
        await expectBoard(page, 'L');

        await type(page, 'IMA');
        for (let repeat = 0; repeat < 3; repeat++) {
            await page.keyboard.down('Backspace');
        }
        await page.keyboard.up('Backspace');
        await expectBoard(page, 'L');
    });

    test('a sixth letter is ignored, and not kept for later', async ({ page }) => {
        await openGame(page);
        await type(page, 'LIMPOS');
        await expectBoard(page, 'LIMPO');
        await page.keyboard.press('Backspace');
        await expectBoard(page, 'LIMP');
    });

    test('Shift+Enter submits', async ({ page }) => {
        await openGame(page);
        await type(page, 'MILHO');
        await page.keyboard.press('Shift+Enter');
        await type(page, 'A');
        await expectBoard(page, 'MILHO', 'A');
    });

    test('AC-INPUT-03: with Ctrl, Alt or Meta the game does nothing', async ({ page }) => {
        await openGame(page);
        await type(page, 'LIMPO');
        const combinations = async () => {
            for (const modifier of ['Control', 'Alt', 'Meta']) {
                for (const key of ['y', 'Enter', ' ', 'Backspace']) {
                    await page.keyboard.down(modifier);
                    await page.keyboard.down(key);
                    // The other order of release: space then ends without the modifier.
                    await page.keyboard.up(modifier);
                    await page.keyboard.up(key);
                }
            }
        };
        await combinations();
        await expectBoard(page, 'LIMPO');

        await page.keyboard.press('Backspace');
        await tabTo(page, 'Q');
        await combinations();
        await expect(screenKey(page, 'Q')).toBeFocused();
        await expectBoard(page, 'LIMP');
        await expect(screenKey(page, MISSING)).toHaveCount(0);

        // As a Mac sends Option+C.
        await page.evaluate(() => {
            window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ç', altKey: true }));
        });
        await expectBoard(page, 'LIMP');
    });

    test('the right and middle buttons of the mouse do nothing', async ({ page }) => {
        await openGame(page);
        await type(page, 'LI');
        for (const button of ['right', 'middle'] as const) {
            for (const name of ['M', 'Enviar', 'Apagar letra']) {
                await screenKey(page, name).click({ button });
            }
        }
        await noControlFocused(page);
        await expectBoard(page, 'LI');
        await expect(screenKey(page, MISSING)).toHaveCount(0);
    });

    test('a key looks pressed while the mouse is down on it', async ({ page }) => {
        await openGame(page);
        const key = screenKey(page, 'L');
        const color = () => key.evaluate((element) => getComputedStyle(element).backgroundColor);
        await key.hover();
        const hovered = await color();
        await page.mouse.down();
        await expect.poll(color).not.toBe(hovered);
        await page.mouse.up();
        await expect.poll(color).toBe(hovered);
        await expectBoard(page, 'L');
    });

    test('a mouse that leaves the key before the release types nothing', async ({ page }) => {
        await openGame(page);
        await screenKey(page, 'L').hover();
        await page.mouse.down();
        await screenKey(page, 'K').hover();
        await screenKey(page, 'L').hover();
        await page.mouse.up();
        await screenKey(page, 'I').click();
        await expectBoard(page, 'I');
    });
});

test.describe('AC-INPUT-06: Enter and space', () => {
    for (const between of [null, 'Backspace', 'Shift', 'ArrowLeft']) {
        test(`after a click on a key, then ${between ?? 'nothing'}`, async ({ page }) => {
            await openGame(page);
            await type(page, 'MILH');
            await screenKey(page, 'O').click();
            if (between) {
                await page.keyboard.press(between);
            }
            const typed = between === 'Backspace' ? 'MILH' : 'MILHO';
            await page.keyboard.press('Space');
            await expectBoard(page, typed);
            expect(await outlined(page)).toBe(0);
            await noControlFocused(page);

            await page.keyboard.press('Enter');
            if (between === 'Backspace') {
                await expect(screenKey(page, MISSING)).toBeVisible();
                await expectBoard(page, typed);
            } else {
                await expect(page.locator('[data-current]')).toHaveCount(5);
                await expectBoard(page, typed);
            }
        });
    }

    test('after a click on any other control, or on the page', async ({ page }) => {
        await openGame(page);
        for (const name of ['Como jogar', 'Palavra do dia', 'Jogo livre']) {
            await tabTo(page, 'Estatísticas');
            await screenKey(page, name).click();
            await noControlFocused(page);
            await page.keyboard.press('Enter');
            await screenKey(page, MISSING).click();
            await expect(screenKey(page, MISSING)).toHaveCount(0);
            await noControlFocused(page);
        }
        await tabTo(page, 'Q');
        await pieces(page).last().click();
        await noControlFocused(page);
        await page.keyboard.press('Enter');
        await expect(screenKey(page, MISSING)).toBeVisible();
        await expectBoard(page);
    });

    for (const key of ['Enter', 'Space']) {
        test(`${key} on a key reached with Tab acts once, even if held`, async ({ page }) => {
            await openGame(page);
            await tabTo(page, 'E');
            for (let repeat = 0; repeat < 4; repeat++) {
                await page.keyboard.down(key);
            }
            await page.keyboard.up(key);
            await expectBoard(page, 'E');
            await page.keyboard.press(key);
            await expectBoard(page, 'EE');
            await expect(screenKey(page, 'E')).toBeFocused();
            await expect(screenKey(page, MISSING)).toHaveCount(0);
        });
    }

    test('a letter, even a sixth one, ends the exception', async ({ page }) => {
        await openGame(page);
        await tabTo(page, 'Q');
        await type(page, 'M');
        await noControlFocused(page);
        await type(page, 'ILHO');
        await tabTo(page, 'E');
        await type(page, 'X');
        await noControlFocused(page);
        await page.keyboard.press('Enter');
        await expectBoard(page, 'MILHO');
        await expect(page.locator('[data-current]')).toHaveCount(5);
    });

    test('a click on another key ends the exception', async ({ page }) => {
        await openGame(page);
        await type(page, 'MILH');
        await tabTo(page, 'E');
        await screenKey(page, 'O').click();
        await noControlFocused(page);
        await page.keyboard.press('Enter');
        await type(page, 'A');
        await expectBoard(page, 'MILHO', 'A');
    });

    test('Tab, then Enter on "Enviar", ends a game with the focus on the title', async ({
        page,
    }) => {
        await openGame(page);
        await type(page, 'LIMAO');
        await tabTo(page, 'Enviar');
        await page.keyboard.down('Enter');
        await page.keyboard.down('Enter');
        await page.keyboard.up('Enter');
        await expect(title(page)).toBeFocused();
    });
});

test.describe('messages', () => {
    test('AC-GAME-02 and 03: the guess stays, and no attempt is used', async ({ page }) => {
        // The clock is stopped, so the message cannot leave by itself.
        await openWithClock(page);
        await send(page, 'LIM');
        await expect(screenKey(page, MISSING)).toBeVisible();
        await expectBoard(page, 'LIM');
        await send(page, 'OX');
        await expect(screenKey(page, NOT_IN_LIST)).toBeVisible();
        await expect(screenKey(page, MISSING)).toHaveCount(0);
        await expectBoard(page, 'LIMOX');

        // An accepted guess removes it.
        await page.keyboard.press('Backspace');
        await page.keyboard.press('Backspace');
        await send(page, 'PO');
        await expectBoard(page, 'LIMPO');
        await expect(screenKey(page, NOT_IN_LIST)).toHaveCount(0);
    });

    test('stay 2 s, and a repeated one starts over, but not while Enter is held', async ({
        page,
    }) => {
        await openWithClock(page);
        const message = screenKey(page, MISSING);
        await page.keyboard.down('Enter');
        await page.clock.runFor(1500);
        await page.keyboard.down('Enter');
        await expect(message).toHaveCount(1);
        await page.clock.runFor(499);
        await expect(message).toHaveCount(1);
        await page.clock.runFor(1);
        await expect(message).toHaveCount(0);
        await page.keyboard.down('Enter');
        await expect(message).toHaveCount(0);
        await page.keyboard.up('Enter');

        await page.keyboard.press('Enter');
        await page.clock.runFor(1500);
        await page.keyboard.press('Enter');
        await page.clock.runFor(1999);
        await expect(message).toHaveCount(1);
        await page.clock.runFor(1);
        await expect(message).toHaveCount(0);
    });

    for (const [width, height] of [
        [320, 568],
        [375, 740],
        [768, 1024],
        [1200, 760],
    ] as const) {
        test(`cover the mode switch and move nothing at ${String(width)} px`, async ({ page }) => {
            await page.setViewportSize({ width, height });
            await openWithClock(page);
            const everything = page.locator('header button, [data-state], main button');
            const before = await boxesOf(everything);
            const track = await boxOf(screenKey(page, 'Jogo livre').locator('..'));
            await page.keyboard.press('Enter');
            const message = screenKey(page, MISSING);
            await expect(message).toBeVisible();

            const box = await boxOf(message);
            expect(box.x).toBeLessThanOrEqual(track.x);
            expect(box.right).toBeGreaterThanOrEqual(track.right);
            expect([box.y, box.bottom]).toEqual([track.y, track.bottom]);
            for (const piece of await boxesOf(pieces(page))) {
                expect(piece.y).toBeGreaterThanOrEqual(box.bottom);
            }
            const after = (await boxesOf(everything)).filter(({ text }) => text !== MISSING);
            expect(after).toEqual(before);

            // Neither Tab nor Shift+Tab reaches it, from the controls around it.
            for (const press of ['Tab', 'Shift+Tab']) {
                for (let time = 0; time < 40; time++) {
                    await page.keyboard.press(press);
                    expect(await focused(page)).not.toBe(MISSING);
                }
            }
        });
    }

    test('are drawn over the label of a button', async ({ page }) => {
        await page.setViewportSize({ width: 375, height: 740 });
        await openGame(page);
        // Without this, the label is never what is found at a point.
        await page.addStyleTag({
            content: 'header button > span { pointer-events: auto !important }',
        });
        await screenKey(page, 'Estatísticas').hover();
        const label = page.locator('header button > span', { hasText: 'Estatísticas' });
        await expect(label).toBeVisible();
        const { x, y, width, height } = await boxOf(label);
        await page.keyboard.press('Enter');
        await expect(screenKey(page, MISSING)).toBeVisible();
        const onTop = await page.evaluate(
            ([px = 0, py = 0]) => document.elementFromPoint(px, py)?.textContent,
            [x + width / 2, y + height - 4]
        );
        expect(onTop).toBe(MISSING);
    });
});

test.describe('on a phone on its side, 740 x 360', () => {
    test.use({ viewport: { width: 740, height: 360 } });
    const scrollY = (page: Page) => page.evaluate(() => Math.round(window.scrollY));

    test('the message is in the visible area with the page scrolled to the keyboard', async ({
        page,
    }) => {
        await openGame(page);
        await page.evaluate(() => {
            window.scrollTo(0, document.documentElement.scrollHeight);
        });
        expect(await scrollY(page)).toBeGreaterThan(50);
        await page.keyboard.press('Enter');
        const message = screenKey(page, MISSING);
        await expect(message).toBeVisible();
        await expect(message).toBeInViewport({ ratio: 1 });
        expect((await boxOf(message)).y).toBe(4);
    });

    test('space does not scroll, during a game and after its end', async ({ page }) => {
        await openGame(page);
        await page.keyboard.press('Space');
        await screenKey(page, 'Q').scrollIntoViewIfNeeded();
        const playing = await scrollY(page);
        await page.evaluate(() => {
            window.scrollTo(0, 0);
        });
        expect(playing).toBeGreaterThan(0);
        await page.keyboard.press('Space');
        await page.waitForTimeout(300);
        expect(await scrollY(page)).toBe(0);

        await send(page, 'LIMAO');
        await expect(title(page)).toBeFocused();
        await page.evaluate(() => {
            window.scrollTo(0, 0);
        });
        await page.keyboard.press('Space');
        await page.waitForTimeout(300);
        expect(await scrollY(page)).toBe(0);
    });

    test('the end scrolls at once, until the whole panel is visible', async ({ page }) => {
        await openGame(page);
        // An animation asked for by the page or by the system would show here.
        await page.addStyleTag({ content: 'html { scroll-behavior: smooth }' });
        await send(page, 'MILHO', 'LIMAO');
        const panel = title(page).locator('..');
        await expect(title(page)).toBeFocused();
        const box = await boxOf(panel);
        expect(box.y).toBeGreaterThanOrEqual(0);
        expect(box.bottom).toBeLessThanOrEqual(360);
        // Just enough, and no more.
        expect(box.bottom).toBeGreaterThan(358);
    });
});

for (const [width, height] of [
    [320, 568],
    [375, 740],
    [768, 1024],
    [1200, 760],
] as const) {
    test(`at the end nothing moves at ${String(width)} x ${String(height)}`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        for (const words of [['LIMAO'], LOSS]) {
            await openGame(page);
            const still = page.locator('header, header button, [data-state]');
            const positions = async () =>
                (await boxesOf(still)).map(({ x, y, right, bottom }) => [x, y, right, bottom]);
            const before = await positions();
            const keyboard = await boxOf(page.locator('[data-loading]'));
            await send(page, ...words);
            await expect(title(page)).toBeFocused();
            expect(await outlined(page)).toBe(0);
            expect(await positions()).toEqual(before);
            expect(await page.evaluate(() => window.scrollY)).toBe(0);

            const panel = await boxOf(title(page).locator('..'));
            expect([panel.y, panel.bottom]).toEqual([keyboard.y, keyboard.bottom]);
            const heading = await boxOf(title(page));
            const button = await boxOf(again(page));
            expect(heading.y).toBeGreaterThanOrEqual(panel.y);
            expect(button.bottom).toBeLessThanOrEqual(panel.bottom);
            expect(button.y - heading.bottom).toBeCloseTo(10, 0);
            expect(button.width).toBeCloseTo(panel.width - 8, 0);
            expect(panel.width).toBeLessThanOrEqual(440);
        }
    });
}

test.describe('the end panel', () => {
    test('the physical Enter that ends the game, held or pressed again, starts no other', async ({
        page,
    }) => {
        await openGame(page);
        await type(page, 'LIMAO');
        for (let repeat = 0; repeat < 4; repeat++) {
            await page.keyboard.down('Enter');
        }
        await page.keyboard.up('Enter');
        await page.waitForTimeout(600);
        await page.keyboard.press('Enter');
        await page.keyboard.press('Space');
        await expect(title(page)).toBeFocused();
        await expectBoard(page, 'LIMÃO');
    });

    test('does not answer in its first 500 ms, with the usual look', async ({ page }) => {
        await openWithClock(page);
        await send(page, 'LIMAO');
        await page.clock.runFor(499);
        await expect(again(page)).toBeEnabled();
        await again(page).click();
        await expectBoard(page, 'LIMÃO');

        // A press that started too early does not count later.
        await again(page).hover();
        await page.mouse.down();
        await page.clock.runFor(100);
        await page.mouse.up();
        await expectBoard(page, 'LIMÃO');

        await again(page).click();
        await expectBoard(page);
    });
});

test.describe('on a touch screen', () => {
    test.use({ hasTouch: true, viewport: { width: 375, height: 740 } });

    test('a whole game, and the touch that ends it starts no other', async ({ page }) => {
        await openWithClock(page);
        const touch = async (word: string) => {
            for (const letter of word) {
                await screenKey(page, letter).tap();
            }
            await screenKey(page, 'Enviar').tap();
        };
        await touch('MILHO');
        await expectBoard(page, 'MILHO');
        const enter = await boxOf(screenKey(page, 'Enviar'));
        // Where "Jogar de novo" will be.
        const [x, y] = [enter.right - 8, enter.y + 8];
        for (const letter of 'LIMAO') {
            await screenKey(page, letter).tap();
        }
        await expectBoard(page, 'MILHO', 'LIMAO');
        await page.touchscreen.tap(x, y);
        await expect(title(page)).toBeFocused();
        const under = await page.evaluate(
            ([px = 0, py = 0]) => document.elementFromPoint(px, py)?.textContent,
            [x, y]
        );
        expect(under).toBe('Jogar de novo');

        await page.clock.runFor(400);
        await page.touchscreen.tap(x, y);
        await expect(title(page)).toBeFocused();
        await expectBoard(page, 'MILHO', 'LIMÃO');

        await page.clock.runFor(100);
        await page.touchscreen.tap(x, y);
        await expectBoard(page);
        await noControlFocused(page);
    });

    test('a touch on "Enviar" away from the panel leaves the focus on the title', async ({
        page,
    }) => {
        await page.setViewportSize({ width: 1200, height: 760 });
        await openGame(page);
        await type(page, 'LIMAO');
        await screenKey(page, 'Enviar').tap();
        await expect(title(page)).toBeFocused();
        await page.waitForTimeout(400);
        await expect(title(page)).toBeFocused();
    });

    test('after a touch, Enter submits and space does nothing', async ({ page }) => {
        await openGame(page);
        await tabTo(page, 'Q');
        for (const letter of 'MILHO') {
            await screenKey(page, letter).tap();
        }
        await noControlFocused(page);
        await page.keyboard.press('Space');
        await page.keyboard.press('Enter');
        await type(page, 'A');
        await expectBoard(page, 'MILHO', 'A');
    });
});

test.describe('fingers, as a touch screen sends them', () => {
    test.skip(({ browserName }) => browserName !== 'chromium', 'Only Chromium can simulate them');
    test.use({ hasTouch: true, viewport: { width: 375, height: 740 } });

    type Finger = [id: number, x: number, y: number];

    async function fingersOf(page: Page) {
        const session = await page.context().newCDPSession(page);
        const event =
            (kind: 'Start' | 'Move' | 'End' | 'Cancel') =>
            (...fingers: Finger[]) =>
                session.send('Input.dispatchTouchEvent', {
                    type: `touch${kind}`,
                    touchPoints: fingers.map(([id, x, y]) => ({ id, x, y })),
                });
        const on = async (id: number, name: string): Promise<Finger> => {
            const { x, y, width, height } = await boxOf(screenKey(page, name));
            return [id, x + width / 2, y + height / 2];
        };
        return {
            on,
            /** Every finger on the screen, the new one last. */
            down: event('Start'),
            move: event('Move'),
            /** The fingers released, or none for all of them. */
            up: event('End'),
            cancel: event('Cancel'),
        };
    }

    test('two at once: both letters, in the order touched', async ({ page }) => {
        await openGame(page);
        const { on, down, up } = await fingersOf(page);
        const [l, i] = [await on(0, 'L'), await on(1, 'I')];

        // The second released first.
        await down(l);
        await expectBoard(page);
        await down(l, i);
        await expectBoard(page, 'L');
        await up(i);
        await expectBoard(page, 'LI');
        await up(l);
        await expectBoard(page, 'LI');

        // The first released first.
        await down(l);
        await down(l, i);
        await up(l);
        await expectBoard(page, 'LIL');
        await up(i);
        await expectBoard(page, 'LILI');
    });

    test('Enter still touched when the next letter comes', async ({ page }) => {
        await openGame(page);
        await type(page, 'MILHO');
        const { on, down, up } = await fingersOf(page);
        const [enter, a] = [await on(0, 'Enviar'), await on(1, 'A')];
        await down(enter);
        await down(enter, a);
        await up(a);
        await up();
        await expectBoard(page, 'MILHO', 'A');
    });

    test('a finger that slides away cancels the key, even when it comes back', async ({ page }) => {
        await openGame(page);
        await type(page, 'MILHO');
        const { on, down, move, up } = await fingersOf(page);
        const [enter, z, a] = [await on(0, 'Enviar'), await on(0, 'Z'), await on(0, 'A')];
        await down(enter);
        await move(z);
        await up();
        await down(enter);
        await move(z);
        await move(enter);
        await up();
        await down(a);
        await move([0, a[1], 300]);
        await up();
        await expectBoard(page, 'MILHO');
        await expect(page.locator('[data-current]')).toHaveCount(0);
    });

    test('sliding on the keyboard does not scroll at 740 x 360', async ({ page }) => {
        await page.setViewportSize({ width: 740, height: 360 });
        await openGame(page);
        await page.evaluate(() => {
            window.scrollTo(0, 100);
        });
        const { on, down, move, up } = await fingersOf(page);
        const slide = async ([id, x, y]: Finger) => {
            await down([id, x, y]);
            for (let far = 10; far <= 80; far += 10) {
                await move([id, x, y - far]);
            }
            await up();
            await page.waitForTimeout(200);
            return page.evaluate(() => Math.round(window.scrollY));
        };
        const q = await on(0, 'Q');
        const w = await boxOf(screenKey(page, 'W'));
        expect(await slide(q)).toBe(100);
        // Between two keys.
        expect(await slide([0, w.right + 2, q[2]])).toBe(100);
        await expectBoard(page);
        // Without this, the test would pass where nothing scrolls.
        expect(await slide([0, 20, q[2]])).toBeGreaterThan(100);
    });

    test('Backspace held repeats, and its release deletes no more', async ({ page }) => {
        await openWithClock(page);
        const { on, down, up, cancel } = await fingersOf(page);
        const [back, a] = [await on(0, 'Apagar letra'), await on(1, 'A')];

        await type(page, 'LIMPO');
        await down(back);
        await page.clock.runFor(499);
        await expectBoard(page, 'LIMPO');
        await page.clock.runFor(1);
        await expectBoard(page, 'LIMP');
        await page.clock.runFor(100);
        await expectBoard(page, 'LIM');
        await up();
        await page.clock.runFor(1000);
        await expectBoard(page, 'LIM');

        await down(back);
        await up();
        await expectBoard(page, 'LI');

        // Cancelled, before and after it starts to repeat.
        await down(back);
        await cancel();
        await page.clock.runFor(1000);
        await expectBoard(page, 'LI');
        await type(page, 'MPO');
        await down(back);
        await page.clock.runFor(500);
        await cancel();
        await page.clock.runFor(1000);
        await expectBoard(page, 'LIMP');

        // Another key ends it, after it started to repeat and before.
        await down(back);
        await page.clock.runFor(500);
        await down(back, a);
        await page.clock.runFor(1000);
        await expectBoard(page, 'LIM');
        await up();
        await expectBoard(page, 'LIMA');
        await down(back);
        await down(back, a);
        await expectBoard(page, 'LIM');
        await up();
        await page.clock.runFor(1000);
        await expectBoard(page, 'LIMA');
    });

    test('a long touch on "Enviar" that ends the game starts no other', async ({ page }) => {
        await openGame(page);
        await type(page, 'LIMAO');
        const { on, down, up } = await fingersOf(page);
        const [enter, a] = [await on(0, 'Enviar'), await on(1, 'A')];
        await down(enter);
        // The second finger ends the game, and stays where the button appears.
        await down(enter, a);
        await expect(title(page)).toBeFocused();
        await page.waitForTimeout(600);
        await up();
        await page.waitForTimeout(400);
        expect(await boardOf(page)).toContain('LIMÃO');
    });
});

for (const colorScheme of ['dark', 'light'] as const) {
    test.describe(`axe, ${colorScheme}`, () => {
        test.use({ colorScheme, viewport: { width: 375, height: 740 } });

        for (const [state, words] of [
            ['in progress', ['AUDIO', 'MILHO']],
            ['with a message', ['AUDIO', 'LIMOX']],
            ['won', ['AUDIO', 'LIMAO']],
            ['lost', LOSS],
        ] as const) {
            test(`a game ${state}`, async ({ page }) => {
                await openGame(page);
                await send(page, ...words);
                if (state === 'with a message') {
                    await expect(screenKey(page, NOT_IN_LIST)).toBeVisible();
                    // It would leave while axe looks at it.
                    await page.evaluate(() => {
                        const last = Number(setTimeout(() => undefined));
                        for (let timer = 0; timer <= last; timer++) {
                            clearTimeout(timer);
                        }
                    });
                }
                expect(await axeViolations(page)).toEqual([]);
                if (state === 'with a message') {
                    await expect(screenKey(page, NOT_IN_LIST)).toBeVisible();
                }
            });
        }
    });
}
