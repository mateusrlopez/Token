import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import {
    STATES,
    axeViolations,
    boardOf,
    boxOf,
    boxesOf,
    expectBoard,
    fingersOf,
    finish,
    nextAnswer,
    open,
    openDaily,
    openGame,
    openHeld,
    panel,
    pieces,
    reachWave,
    screenKey,
    send,
    tabTo,
    type,
    test,
    stopClock,
} from './helpers';

test.use({ viewport: { width: 375, height: 740 }, colorScheme: 'light' });

const GAME = 'token.game.free.pt';
const CHOICES = 'token.choices';
const LOSS = ['AUDIO', 'MILHO', 'LIMPO', 'LENCO', 'LINHO', 'LIMBO'];
const DARK = 'rgb(74, 33, 80)';
const LIGHT = 'rgb(242, 230, 244)';

const notice = (page: Page) => page.getByRole('dialog');
const close = (page: Page) => screenKey(page, 'Entendi');
const theme = (page: Page) => page.getByRole('button', { name: /^Usar tema/ });
const again = (page: Page) => screenKey(page, 'Jogar de novo');
const title = (page: Page) => page.locator('main h2');
const ready = (page: Page) => expect(page.locator('[data-current]')).toHaveCount(5);
const reload = (page: Page) => page.reload({ waitUntil: 'networkidle' });
const background = (page: Page) =>
    page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
const scrollOf = (page: Page) => page.evaluate(() => Math.round(window.scrollY));
/** The end panel is whole in the visible area, as when it touches its lower edge. */
const expectPanelWhole = async (page: Page) => {
    const { y, bottom } = await boxOf(panel(page));
    expect(y).toBeGreaterThanOrEqual(0);
    expect(bottom).toBeLessThanOrEqual(page.viewportSize()?.height ?? 0);
};
const sheet = (page: Page) => notice(page).locator('> div');
const focusedTag = (page: Page) => page.evaluate(() => document.activeElement?.tagName);

/** The colors on the screen at these places, from 0 to 255. */
async function colorsAt(page: Page, ...places: [x: number, y: number][]) {
    const image = (await page.screenshot({ scale: 'css' })).toString('base64');
    return page.evaluate(
        async ([data, wanted]) => {
            const picture = new Image();
            picture.src = `data:image/png;base64,${data}`;
            await picture.decode();
            const context = new OffscreenCanvas(picture.width, picture.height).getContext('2d');
            context?.drawImage(picture, 0, 0);
            return wanted.map(([x, y]) => [...(context?.getImageData(x, y, 1, 1).data ?? [])]);
        },
        [image, places] as const
    );
}

function expectNear(found: number[] | undefined, expected: readonly number[], tolerance = 2) {
    expect(found?.length).toBeGreaterThanOrEqual(expected.length);
    for (const [index, value] of expected.entries()) {
        expect(Math.abs((found?.[index] ?? NaN) - value)).toBeLessThanOrEqual(tolerance);
    }
}

/** The veil of docs/design.md over the page, in each theme. */
const VEILED = { dark: [44, 15, 50], light: [132, 106, 138] } as const;

const outline = (page: Page) =>
    close(page).evaluate((button) => getComputedStyle(button).outlineStyle);
const marks = (page: Page) =>
    page
        .locator('button[data-mark]')
        .evaluateAll((keys) => keys.map((key) => [key.textContent, key.dataset.mark]));

const entry = (page: Page, name: string) =>
    page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null') as unknown, name);
const savedGame = async (page: Page) =>
    (await entry(page, GAME)) as {
        version: number;
        id: string;
        game: { answer: string; guesses: string[]; gaveUp: boolean };
    };
const put = (page: Page, name: string, text: string) =>
    page.evaluate(
        ([key = '', value = '']) => {
            localStorage.setItem(key, value);
        },
        [name, text]
    );

/** From now on nothing is written, though reading works. */
const refuseWriting = (page: Page) =>
    page.evaluate(() => {
        Storage.prototype.setItem = () => {
            throw new DOMException('Full', 'QuotaExceededError');
        };
    });

/** Even mentioning `localStorage` throws, from the opening of the page. */
const refuseAll = (page: Page) =>
    page.addInitScript(() => {
        Object.defineProperty(window, 'localStorage', {
            get: () => {
                throw new DOMException('No', 'SecurityError');
            },
        });
    });

/** What goes wrong in the page, to compare with an empty list. */
function errorsOf(page: Page) {
    const errors: string[] = [];
    page.on('pageerror', ({ message }) => errors.push(message));
    return errors;
}

/** A game whose clock moves only with `runFor`, and whose notice opens with a guess. */
async function openWithClock(page: Page) {
    await openGame(page);
    await stopClock(page);
    await refuseWriting(page);
}

test.describe('AC-DATA-02: a reload', () => {
    test('keeps three guesses, with marks, accents and keys, and no letter typed', async ({
        page,
    }) => {
        await openGame(page);
        await send(page, 'AUDIO', 'MILHO', 'SABIA');
        await type(page, 'LI');
        const before = await marks(page);
        await reload(page);
        await expectBoard(page, 'ÁUDIO', 'MILHO', 'SABIA');
        expect(await marks(page)).toEqual(before);
        await expect(pieces(page).nth(0)).toHaveAttribute('data-state', 'misplaced');
        await expect(pieces(page).nth(9)).toHaveAttribute('data-state', 'correct');
        await ready(page);

        await send(page, 'LIMAO');
        await expect(title(page)).toHaveText('Você acertou em 4 tentativas');
    });

    for (const [end, words, text] of [
        ['a win', ['AUDIO', 'LIMAO'], 'Você acertou em 2 tentativas'],
        ['a loss', LOSS, 'A palavra era LIMÃO'],
    ] as const) {
        test(`after ${end}: the same end, still, and "Jogar de novo" is saved too`, async ({
            page,
        }) => {
            // Where the page scrolls to show the panel.
            await page.setViewportSize({ width: 740, height: 360 });
            await openGame(page);
            await send(page, ...words);
            await expect(title(page)).toBeFocused();
            const board = await boardOf(page);
            const { id } = await savedGame(page);

            await page.goto('about:blank');
            await openGame(page);
            await stopClock(page);
            await reload(page);
            await expect(title(page)).toHaveText(text);
            expect(await boardOf(page)).toEqual(board);
            await expectPanelWhole(page);
            const scrolled = await scrollOf(page);
            expect(scrolled).toBeGreaterThan(0);
            expect(await focusedTag(page)).toBe('BODY');

            // Also from the top, where a browser would take a page loaded again.
            await page.evaluate(() => {
                window.scrollTo(0, 0);
            });
            await reload(page);
            await expect(title(page)).toHaveText(text);
            await page.waitForTimeout(100);
            expect(await scrollOf(page)).toBe(scrolled);

            // With no wait: the clock of the page has not moved.
            await nextAnswer(page, 'SABIÁ');
            await again(page).click();
            await expectBoard(page);
            await send(page, 'MILHO');
            expect((await savedGame(page)).id).not.toBe(id);
            await reload(page);
            await expectBoard(page, 'MILHO');
            expect((await savedGame(page)).game.answer).toBe('SABIÁ');
        });
    }

    test('after a win, where the panel is whole, nothing moves', async ({ page }) => {
        await openGame(page);
        await send(page, 'LIMAO');
        await reload(page);
        await expect(title(page)).toHaveText('Você acertou em 1 tentativa');
        await expectPanelWhole(page);
        expect(await scrollOf(page)).toBe(0);
        expect(await focusedTag(page)).toBe('BODY');
    });

    test('after a win, with the notice: the page shows the panel when it closes', async ({
        page,
    }) => {
        await page.setViewportSize({ width: 740, height: 360 });
        // With the choices refused, the mode is the one of a first visit.
        await openDaily(page);
        await send(page, 'LIMAO');
        await page.addInitScript((refused) => {
            const storage: { getItem: (this: Storage, key: string) => string | null } =
                Storage.prototype;
            const { getItem } = storage;
            Storage.prototype.getItem = function (name) {
                if (name === refused) {
                    throw new DOMException('No', 'SecurityError');
                }
                return getItem.call(this, name);
            };
        }, CHOICES);
        // As in a new visit: the browser goes back to where a page loaded again was.
        await page.evaluate(() => {
            window.scrollTo(0, 0);
        });
        await reload(page);
        await expect(title(page)).toHaveCount(1);
        await expect(notice(page)).toBeVisible();
        expect(await scrollOf(page)).toBe(0);
        await page.waitForTimeout(500);
        await page.keyboard.press('Escape');
        await expect(notice(page)).toHaveCount(0);
        await expectPanelWhole(page);
        expect(await focusedTag(page)).toBe('BODY');
    });

    test('right after "Jogar de novo" keeps the new game', async ({ page }) => {
        await openGame(page);
        const first = await savedGame(page);
        expect(first).toEqual({
            version: 1,
            id: expect.stringMatching(/^[0-9a-z-]+$/) as unknown,
            game: { answer: 'LIMÃO', guesses: [], gaveUp: false },
        });
        await send(page, 'LIMAO');
        await page.waitForTimeout(500);
        await again(page).click();
        await expectBoard(page);
        const second = await savedGame(page);
        // Math.random is a constant here.
        expect(second.id).not.toBe(first.id);
        await reload(page);
        await expectBoard(page);
        expect(await savedGame(page)).toEqual(second);
    });

    test('works by http, where crypto.randomUUID does not exist', async ({ page }) => {
        const errors = errorsOf(page);
        await page.addInitScript(() => {
            Object.defineProperty(Crypto.prototype, 'randomUUID', { value: undefined });
        });
        await openGame(page);
        await send(page, 'MILHO');
        await reload(page);
        await expectBoard(page, 'MILHO');
        expect(errors).toEqual([]);
    });

    test('with an answer that left the list, which still wins', async ({ page }) => {
        await openGame(page);
        const game = { answer: 'XÍZÃO', guesses: ['ÁUDIO'], gaveUp: false };
        await put(page, GAME, JSON.stringify({ version: 1, id: 'one', game }));
        await reload(page);
        await send(page, 'XIZAO');
        await expectBoard(page, 'ÁUDIO', 'XÍZÃO');
        await expect(title(page)).toHaveText('Você acertou em 2 tentativas');
    });
});

test.describe('with motion', () => {
    test.use({ reducedMotion: 'no-preference' });

    test('a guess is saved before its reveal, and a reload shows it still', async ({ page }) => {
        await openHeld(page);
        await type(page, 'MILHO');
        await finish(page);
        await page.keyboard.press('Enter');
        await expect(pieces(page).nth(0)).toHaveAttribute('data-state', 'typed');
        expect((await savedGame(page)).game.guesses).toEqual(['MILHO']);

        await reload(page);
        await ready(page);
        await expectBoard(page, 'MILHO');
        await expect(pieces(page).nth(0)).toHaveAttribute('data-state', 'misplaced');
        expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
    });

    test('after "Jogar de novo", only the first guess is revealed, with no old color', async ({
        page,
    }) => {
        await openHeld(page);
        for (const word of ['MILHO', 'LIMAO']) {
            await type(page, word);
            await finish(page);
            await page.keyboard.press('Enter');
            await finish(page);
            await expect(page.locator('[data-waving], [data-current]').first()).toBeVisible();
        }
        await finish(page);
        await expect(title(page)).toBeFocused();
        await page.waitForTimeout(500);
        await again(page).click();
        await expectBoard(page);
        await type(page, 'AUDIO');
        await finish(page);
        await page.keyboard.press('Enter');
        expect(await marks(page)).toEqual([]);
        // Two halves of five turns.
        expect(await page.evaluate(() => document.getAnimations().length)).toBe(10);
        await finish(page);
        await expect(screenKey(page, 'A')).toHaveAttribute('data-mark', 'misplaced');
    });

    test('the notice waits for the reveal, and for the wave of a win', async ({ page }) => {
        await openHeld(page);
        await refuseWriting(page);
        await type(page, 'LIMAO');
        await finish(page);
        await page.keyboard.press('Enter');
        await page.waitForTimeout(100);
        await expect(notice(page)).toHaveCount(0);
        await finish(page);
        await expect(page.locator('[data-waving]')).toHaveCount(1);
        await page.waitForTimeout(100);
        await expect(notice(page)).toHaveCount(0);
        await finish(page);
        await expect(notice(page)).toBeVisible();
        await expect(title(page)).toHaveCount(1);
    });

    test('the notice of a theme waits for the reveal going on', async ({ page }) => {
        await openHeld(page);
        await type(page, 'MILHO');
        await finish(page);
        await page.keyboard.press('Enter');
        await refuseWriting(page);
        await theme(page).click();
        expect(await background(page)).toBe(DARK);
        await page.waitForTimeout(100);
        await expect(notice(page)).toHaveCount(0);
        await finish(page);
        await expect(notice(page)).toBeVisible();
    });

    for (const [width, height] of [
        [375, 740],
        [740, 360],
    ] as const) {
        test(`it rises from below at ${String(width)} x ${String(height)}`, async ({ page }) => {
            await page.setViewportSize({ width, height });
            await openGame(page);
            await refuseWriting(page);
            await page.addStyleTag({
                content: '*, *::before { animation-play-state: paused !important }',
            });
            await theme(page).click();
            await expect(notice(page)).toBeAttached();
            // Its text is the first in this weight of the font, and may break in other places.
            await page.evaluate(() => document.fonts.ready);
            const box = await boxOf(sheet(page));
            // How much of it is still below the page: the curve of the mockup, ease-out.
            for (const [time, below] of [
                [0, 1],
                [50, 0.62],
                [100, 0.31],
                [150, 0.09],
                [199.9, 0],
            ] as const) {
                const top = await sheet(page).evaluate((element, now) => {
                    for (const animation of document.getAnimations()) {
                        animation.currentTime = now;
                    }
                    return element.getBoundingClientRect().top;
                }, time);
                const rest = height - box.height;
                expect(Math.abs((top - rest) / box.height - below)).toBeLessThan(0.03);
            }
        });
    }

    for (const [width, height, movements] of [
        [375, 740, [{ transform: 'translateY(100%)' }, { opacity: '0' }]],
        [1200, 760, [{ transform: 'none' }, { opacity: '0' }]],
    ] as const) {
        test(`it opens as designed at ${String(width)} px, and closes at once`, async ({
            page,
        }) => {
            await page.setViewportSize({ width, height });
            await open(page, STATES);
            await screenKey(page, 'Open the dialog').click();
            const found = await page.evaluate(() =>
                document.getAnimations().map(({ effect }) => ({
                    duration: effect?.getTiming().duration,
                    ...(effect as KeyframeEffect).getKeyframes()[0],
                }))
            );
            expect(found).toHaveLength(2);
            for (const movement of movements) {
                expect(found).toContainEqual(
                    expect.objectContaining({ duration: 200, easing: 'ease-out', ...movement })
                );
            }
            await page.clock.runFor(500);
            await page.keyboard.press('Escape');
            await expect(notice(page)).toHaveCount(0);
            expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
        });
    }
});

test('with reduced motion the notice does not move', async ({ page }) => {
    await refuseAll(page);
    await openGame(page);
    await expect(notice(page)).toBeVisible();
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});

test.describe('AC-DATA-04: what was saved is not accepted', () => {
    const good = { answer: 'LIMÃO', guesses: ['ÁUDIO'], gaveUp: false };
    const five = Array.from({ length: 5 }, () => 'ÁUDIO');
    const withGame = (game: object) => JSON.stringify({ version: 1, id: 'one', game });

    for (const [name, text] of [
        ['is not JSON', '{"version":1,'],
        ['has a newer version', JSON.stringify({ version: 2, id: 'one', game: good })],
        ['lacks a field', withGame({ answer: 'LIMÃO', guesses: ['ÁUDIO'] })],
        ['has a word of four letters', withGame({ ...good, guesses: ['LIMA'] })],
        ['has small letters', withGame({ ...good, guesses: ['milho'] })],
        ['has seven guesses', withGame({ ...good, guesses: [...five, 'MILHO', 'MILHO'] })],
        ['has a guess after the win', withGame({ ...good, guesses: ['LIMÃO', 'ÁUDIO'] })],
    ] as const) {
        test(`a game that ${name}: a new one, and the theme is kept`, async ({ page }) => {
            const errors = errorsOf(page);
            await openGame(page);
            await theme(page).click();
            await put(page, GAME, text);
            await reload(page);
            await ready(page);
            await expectBoard(page);
            expect(await background(page)).toBe(DARK);
            expect((await savedGame(page)).id).not.toBe('one');
            expect((await savedGame(page)).version).toBe(1);
            await expect(notice(page)).toHaveCount(0);
            expect(errors).toEqual([]);
        });
    }

    // Refused, they open the daily word. A choice that is not valid does not refuse the others.
    for (const { text, opens, board } of [
        { text: 'dark', opens: 'daily', board: [] },
        { text: '{"version":2,"theme":"dark","mode":"free"}', opens: 'daily', board: [] },
        { text: '{"version":1,"theme":"blue","mode":"free"}', opens: 'free', board: ['MILHO'] },
    ]) {
        test(`choices that are ${text}: the theme of the system, and the game is kept`, async ({
            page,
        }) => {
            const errors = errorsOf(page);
            await openGame(page);
            await send(page, 'MILHO');
            await put(page, CHOICES, text);
            await reload(page);
            // Before the words arrive every board is empty.
            await ready(page);
            await expectBoard(page, ...board);
            if (opens === 'daily') {
                await screenKey(page, 'Jogo livre').click();
            }
            await expectBoard(page, 'MILHO');
            expect(await background(page)).toBe(LIGHT);
            await expect(theme(page)).toHaveAccessibleName('Usar tema escuro');
            expect(errors).toEqual([]);
        });
    }
});

test.describe('AC-PREF-03 and AC-PREF-04: the theme', () => {
    test('follows the system until the button, and then keeps the choice', async ({ page }) => {
        await openGame(page);
        expect(await entry(page, CHOICES)).toEqual({ version: 1, mode: 'free' });
        await page.emulateMedia({ colorScheme: 'dark' });
        expect(await background(page)).toBe(DARK);
        await page.emulateMedia({ colorScheme: 'light' });
        expect(await background(page)).toBe(LIGHT);

        await theme(page).click();
        await expect(theme(page)).toHaveAccessibleName('Usar tema claro');
        await theme(page).click();
        await expect(theme(page)).toHaveAccessibleName('Usar tema escuro');
        // Now chosen, and equal to that of the system, which then changes.
        expect(await entry(page, CHOICES)).toEqual({
            version: 1,
            theme: 'light',
            mode: 'free',
        });
        await page.emulateMedia({ colorScheme: 'dark' });
        expect(await background(page)).toBe(LIGHT);
        await reload(page);
        expect(await background(page)).toBe(LIGHT);
        await expect(theme(page)).toHaveAccessibleName('Usar tema escuro');
    });

    test('the one chosen is there before the modules arrive', async ({ page }) => {
        await openGame(page);
        await theme(page).click();
        let arrive: () => void = () => undefined;
        const held = new Promise<void>((resolve) => {
            arrive = resolve;
        });
        await page.route('**/*.js', async (route) => {
            await held;
            await route.continue();
        });
        await page.reload({ waitUntil: 'commit' });
        await expect(page.locator('#root')).toBeAttached();
        await expect.poll(() => background(page)).toBe(DARK);
        await expect(page.locator('#root')).toBeEmpty();
        arrive();
        await ready(page);
        expect(await background(page)).toBe(DARK);
    });
});

test.describe('AC-DATA-03: the browser refuses to save', () => {
    for (const [mode, openIt] of [
        ['free', openGame],
        ['daily', openDaily],
    ] as const) {
        test(`a ${mode} game going on is only read as the page opens: no notice`, async ({
            page,
        }) => {
            await openIt(page);
            await send(page, 'MILHO');
            await page.addInitScript(() => {
                const written: string[] = [];
                Object.assign(window, { written });
                Storage.prototype.setItem = (name) => {
                    written.push(name);
                    throw new DOMException('Full', 'QuotaExceededError');
                };
            });
            const written = () =>
                page.evaluate(() => (window as unknown as { written: string[] }).written);
            await reload(page);
            await ready(page);
            await expectBoard(page, 'MILHO');
            await page.waitForTimeout(100);
            await expect(notice(page)).toHaveCount(0);
            expect(await written()).toEqual([]);

            // The browser does refuse: the next guess is written.
            await send(page, 'AUDIO');
            await expect(notice(page)).toBeVisible();
            expect(await written()).toEqual([`token.game.${mode}.pt`]);
        });
    }

    test('even to read: one notice, and the game can be played to the end', async ({ page }) => {
        const errors = errorsOf(page);
        await refuseAll(page);
        // With no choice read, the daily word opens.
        await openDaily(page);
        await expect(notice(page)).toHaveAccessibleName('Não é possível salvar seu progresso');
        await expect(notice(page)).toHaveAccessibleDescription(/a partida se perde ao fechar/);
        await expect(close(page)).toBeFocused();
        expect(await outline(page)).toBe('none');
        await page.waitForTimeout(500);
        await page.keyboard.press('Enter');
        await expect(notice(page)).toHaveCount(0);
        // The page is deaf at first.
        await page.waitForTimeout(500);

        await theme(page).click();
        expect(await background(page)).toBe(DARK);
        await send(page, 'MILHO', 'LIMAO');
        await expect(title(page)).toBeFocused();
        // One notice for both modes, each with its game in memory.
        await nextAnswer(page, 'SABIÁ', 'LIMÃO');
        // The switch is deaf at first, because the flag has left.
        await page.waitForTimeout(500);
        await screenKey(page, 'Jogo livre').click();
        await expectBoard(page);
        await send(page, 'SABIA');
        await expect(title(page)).toBeFocused();
        await page.waitForTimeout(500);
        await again(page).click();
        await send(page, 'MILHO');
        await expectBoard(page, 'MILHO');
        await page.waitForTimeout(500);
        await screenKey(page, 'Palavra do dia').click();
        await expectBoard(page, 'MILHO', 'LIMÃO');
        await expect(notice(page)).toHaveCount(0);
        expect(errors).toEqual([]);

        await reload(page);
        await expect(notice(page)).toBeVisible();
    });

    test('the notice opens while the words load', async ({ page }) => {
        await refuseAll(page);
        await page.route('**/pt*.txt', () => undefined);
        await page.goto('./');
        await expect(notice(page)).toBeVisible();
        await expect(page.locator('[data-loading=true]')).toHaveCount(1);
    });

    test('at a guess: a reload brings back the last game saved', async ({ page }) => {
        await openGame(page);
        await send(page, 'AUDIO', 'MILHO', 'SABIA');
        await refuseWriting(page);
        await send(page, 'LIMPO');
        await expect(notice(page)).toBeVisible();
        await expectBoard(page, 'ÁUDIO', 'MILHO', 'SABIA', 'LIMPO');
        await reload(page);
        await expectBoard(page, 'ÁUDIO', 'MILHO', 'SABIA');
        await expect(notice(page)).toHaveCount(0);
    });

    test('only the theme, or only "Jogar de novo": a reload brings back what was saved', async ({
        page,
    }) => {
        await openGame(page);
        await send(page, 'LIMAO');
        await refuseWriting(page);
        await theme(page).click();
        await expect(notice(page)).toBeVisible();
        await page.waitForTimeout(500);
        await page.keyboard.press('Escape');
        await page.waitForTimeout(500);
        await again(page).click();
        await expectBoard(page);
        await reload(page);
        await expectBoard(page, 'LIMÃO');
        expect(await background(page)).toBe(LIGHT);
    });

    test('it still tries at each change, and works again without a second notice', async ({
        page,
    }) => {
        await openWithClock(page);
        await page.evaluate(() => {
            let times = 0;
            Storage.prototype.setItem = function (name, value) {
                if (times++ < 2) {
                    throw new DOMException('Full', 'QuotaExceededError');
                }
                // The same as setItem, which is replaced here.
                this[name] = value;
            };
        });
        await send(page, 'AUDIO');
        await page.clock.runFor(500);
        await page.keyboard.press('Escape');
        await send(page, 'MILHO');
        await expectBoard(page, 'ÁUDIO', 'MILHO');
        await expect(notice(page)).toHaveCount(0);
        expect((await savedGame(page)).game.guesses).toEqual([]);
        await send(page, 'SABIA');
        expect((await savedGame(page)).game.guesses).toEqual(['ÁUDIO', 'MILHO', 'SABIA']);
    });

    test('with the end panel: nothing moves behind, then the title and the scroll', async ({
        page,
    }) => {
        await page.setViewportSize({ width: 740, height: 360 });
        await openWithClock(page);
        await send(page, 'LIMAO');
        await expect(notice(page)).toBeVisible();
        await expect(again(page)).toHaveCount(1);
        await expect(close(page)).toBeFocused();
        expect(await scrollOf(page)).toBe(0);
        await page.clock.runFor(500);
        await page.keyboard.press('Enter');
        await expect(title(page)).toBeFocused();
        const { bottom } = await boxOf(panel(page));
        expect(bottom).toBeLessThanOrEqual(360);
        expect(await scrollOf(page)).toBeGreaterThan(0);
        await page.keyboard.press('Enter');
        await expectBoard(page, 'LIMÃO');
    });

    for (const how of ['Escape', 'a click']) {
        test(`after the end, from the theme button: ${how} gives the focus back to it`, async ({
            page,
        }) => {
            await openGame(page);
            await send(page, 'LIMAO');
            await expect(title(page)).toBeFocused();
            await refuseWriting(page);
            await tabTo(page, 'Usar tema escuro');
            await page.keyboard.press('Enter');
            await expect(close(page)).toBeFocused();
            expect(await outline(page)).toBe('solid');
            await page.waitForTimeout(500);
            await (how === 'Escape' ? page.keyboard.press(how) : close(page).click());
            await expect(notice(page)).toHaveCount(0);
            await expect(theme(page)).toBeFocused();
            await page.waitForTimeout(100);
            await expect(theme(page)).toBeFocused();
        });
    }
});

test.describe('AC-INPUT-05: with the notice open', () => {
    test('nothing typed reaches the board, and the button keeps the focus', async ({ page }) => {
        await openWithClock(page);
        await send(page, 'MILHO');
        await expect(notice(page)).toBeVisible();
        const nothingHappened = async () => {
            await expectBoard(page, 'MILHO');
            await expect(close(page)).toBeFocused();
        };
        await type(page, 'AB');
        await page.keyboard.press('Backspace');
        await page.keyboard.press('Enter');
        await page.keyboard.press('Space');
        // Two: the browser closes a dialog with the second, even when the first was prevented.
        await page.keyboard.press('Escape');
        await page.keyboard.press('Escape');
        await nothingHappened();
        await page.clock.runFor(500);
        await type(page, 'AB');
        await page.keyboard.press('Backspace');
        await nothingHappened();
        await page.getByText('O navegador não permitiu').click();
        await nothingHappened();
        await page.keyboard.press('Enter');
        await expect(notice(page)).toHaveCount(0);
        await expectBoard(page, 'MILHO');
    });

    test('Enter held since the guess does not close it', async ({ page }) => {
        await openWithClock(page);
        await type(page, 'MILHO');
        await page.keyboard.down('Enter');
        await expect(notice(page)).toBeVisible();
        await page.clock.runFor(1000);
        for (let repeat = 0; repeat < 3; repeat++) {
            await page.keyboard.down('Enter');
        }
        await expect(notice(page)).toBeVisible();
        await page.keyboard.up('Enter');
        await page.keyboard.press('Enter');
        await expect(notice(page)).toHaveCount(0);
    });

    test('the gesture that goes back closes it only after 500 ms', async ({ page }) => {
        await openWithClock(page);
        await send(page, 'MILHO');
        // What the browser does with that gesture: it asks, and then closes.
        const goBack = () =>
            notice(page).evaluate((one) => {
                (one as HTMLDialogElement).requestClose();
            });
        await goBack();
        await page.clock.runFor(499);
        await goBack();
        await expect(notice(page)).toBeVisible();
        await page.clock.runFor(1);
        await goBack();
        await expect(notice(page)).toHaveCount(0);
    });

    test('closed by the browser itself, the game goes on', async ({ page }) => {
        await openWithClock(page);
        await send(page, 'MILHO');
        await notice(page).evaluate((one) => {
            (one as HTMLDialogElement).close();
        });
        await expect(page.locator('dialog')).toHaveCount(0);
        await send(page, 'AUDIO');
        await expectBoard(page, 'MILHO', 'ÁUDIO');
    });

    test('Tab, also at once, stays in it and shows the outline', async ({ page }) => {
        await openWithClock(page);
        await type(page, 'MILHO');
        await screenKey(page, 'Enviar').click();
        await expect(close(page)).toBeFocused();
        expect(await outline(page)).toBe('none');
        for (const keys of ['Tab', 'Tab', 'Shift+Tab', 'Shift+Tab']) {
            await page.keyboard.press(keys);
            await expect(close(page)).toBeFocused();
            expect(await outline(page)).toBe('solid');
        }
    });

    test('a combination keeps its effect in the browser, and does not close it', async ({
        page,
    }) => {
        await openWithClock(page);
        await send(page, 'MILHO');
        await page.clock.runFor(500);
        const prevented = await page.evaluate(() =>
            [
                { key: 'r', ctrlKey: true },
                { key: 'ArrowLeft', altKey: true },
                { key: 'F5' },
                { key: 'F12' },
            ].map(
                (options) =>
                    !document.activeElement?.dispatchEvent(
                        new KeyboardEvent('keydown', {
                            ...options,
                            bubbles: true,
                            cancelable: true,
                        })
                    )
            )
        );
        expect(prevented).toEqual([false, false, false, false]);
        await page.keyboard.press('Control+Enter');
        await expect(notice(page)).toBeVisible();
    });

    test('Backspace held on the screen is cancelled when it opens', async ({ page }) => {
        await openWithClock(page);
        await type(page, 'MILHO');
        await screenKey(page, 'Apagar letra').hover();
        await page.mouse.down();
        await page.keyboard.press('Enter');
        await expect(notice(page)).toBeVisible();
        await page.clock.runFor(1000);
        await page.mouse.up();
        await page.keyboard.press('Escape');
        await expectBoard(page, 'MILHO');
        await type(page, 'AB');
        await page.clock.runFor(1000);
        await expectBoard(page, 'MILHO', 'AB');
    });

    test('the physical Backspace held across it goes on deleting', async ({ page }) => {
        await openWithClock(page);
        await send(page, 'MILHO');
        await expect(notice(page)).toBeVisible();
        await page.keyboard.down('Backspace');
        await page.clock.runFor(500);
        await page.keyboard.press('Escape');
        await expect(notice(page)).toHaveCount(0);
        await type(page, 'LIMP');
        await page.keyboard.down('Backspace');
        await expectBoard(page, 'MILHO', 'LIM');
        await page.keyboard.down('Backspace');
        await expectBoard(page, 'MILHO', 'LI');
    });

    test('at 740 x 360 the page behind does not scroll', async ({ page }) => {
        await page.setViewportSize({ width: 740, height: 360 });
        await openWithClock(page);
        await send(page, 'MILHO');
        await expect(notice(page)).toBeVisible();
        for (const y of [20, 250]) {
            await page.mouse.move(300, y);
            await page.mouse.wheel(0, 200);
        }
        for (const key of ['ArrowDown', 'PageDown', 'End', 'Space']) {
            await page.keyboard.press(key);
        }
        await page.waitForTimeout(300);
        expect(await scrollOf(page)).toBe(0);

        // Without this, the test would pass where nothing scrolls.
        await page.clock.runFor(500);
        await page.keyboard.press('Escape');
        await page.mouse.wheel(0, 200);
        await expect.poll(() => scrollOf(page)).toBeGreaterThan(0);
    });
});

test.describe('closing the notice', () => {
    test.use({ hasTouch: true });

    for (const how of ['Enter', 'Space', 'Escape', 'click', 'touch', 'outside'] as const) {
        test(`with ${how}, letters and Enter at once are for the game`, async ({ page }) => {
            await openWithClock(page);
            await send(page, 'MILHO');
            await page.clock.runFor(500);
            if (how === 'click') {
                await close(page).click();
            } else if (how === 'touch') {
                await close(page).tap();
            } else if (how === 'outside') {
                await page.mouse.click(180, 100);
            } else {
                await page.keyboard.press(how);
            }
            await send(page, 'AUDIO');
            await expectBoard(page, 'MILHO', 'ÁUDIO');
            await expect(notice(page)).toHaveCount(0);
        });
    }

    test('with the keyboard, the first click after 500 ms works', async ({ page }) => {
        await openWithClock(page);
        await send(page, 'MILHO');
        await page.clock.runFor(500);
        await page.keyboard.press('Escape');
        await page.clock.runFor(500);
        await theme(page).click();
        expect(await background(page)).toBe(DARK);
        await screenKey(page, 'Q').click();
        await expectBoard(page, 'MILHO', 'Q');
    });

    test('Enter held submits nothing', async ({ page }) => {
        await openWithClock(page);
        await send(page, 'MILHO');
        await page.clock.runFor(500);
        for (let repeat = 0; repeat < 4; repeat++) {
            await page.keyboard.down('Enter');
        }
        await expect(notice(page)).toHaveCount(0);
        await expect(screenKey(page, 'Faltam letras')).toHaveCount(0);
        await page.keyboard.up('Enter');
        await expectBoard(page, 'MILHO');
    });

    test('only a press begun and released outside, after 500 ms, closes it', async ({ page }) => {
        await openWithClock(page);
        await send(page, 'MILHO');
        const text = await boxOf(page.getByText('O navegador não permitiu'));
        const inside = [text.x + 40, text.y + 10] as const;
        const button = await boxOf(close(page));
        const onButton = [button.x + 40, button.y + 20] as const;
        const outside = [180, 100] as const;
        const drag = async (
            from: readonly [number, number],
            to: readonly [number, number],
            time = 0
        ) => {
            await page.mouse.move(...from);
            await page.mouse.down();
            await page.clock.runFor(time);
            await page.mouse.move(...to);
            await page.mouse.up();
        };

        // In the first 500 ms, and begun in them and released after.
        const atRest = await close(page).evaluate((one) => getComputedStyle(one).backgroundColor);
        await drag(outside, outside);
        await page.mouse.move(...onButton);
        const hovered = await close(page).evaluate((one) => getComputedStyle(one).backgroundColor);
        await page.mouse.down();
        expect([atRest, hovered]).toContain(
            await close(page).evaluate((one) => getComputedStyle(one).backgroundColor)
        );
        await page.mouse.up();
        await page.clock.runFor(400);
        await drag(onButton, onButton, 100);
        await expect(notice(page)).toBeVisible();

        for (const [from, to] of [
            [inside, outside],
            [outside, inside],
            [onButton, outside],
            [outside, onButton],
            [onButton, inside],
            [inside, inside],
        ] as const) {
            await drag(from, to);
            await expect(notice(page)).toBeVisible();
            await expect(close(page)).toBeFocused();
        }
        await drag(outside, outside);
        await expect(notice(page)).toHaveCount(0);
    });

    for (const [where, word] of [
        ['a key', 'MILHO'],
        ['"Jogar de novo"', 'LIMAO'],
    ] as const) {
        test(`a double touch on the button does nothing to ${where} under it`, async ({ page }) => {
            await openWithClock(page);
            await send(page, word);
            await page.clock.runFor(500);
            const { x, y, width, height } = await boxOf(close(page));
            // Not in the middle, where the panel has the gap between its buttons.
            const place = [x + width * 0.3, y + height / 2] as const;
            await page.touchscreen.tap(...place);
            await expect(notice(page)).toHaveCount(0);
            const under = await page.evaluate(
                ([left, top]) => document.elementFromPoint(left, top)?.textContent ?? '',
                place
            );
            const board = await boardOf(page);
            await page.touchscreen.tap(...place);
            await page.clock.runFor(499);
            await page.mouse.move(...place);
            await page.mouse.down();
            const looks = () =>
                screenKey(page, under).evaluate((one) => [
                    getComputedStyle(one).backgroundColor,
                    one.dataset.pressed,
                ]);
            const pressed = await looks();
            await page.clock.runFor(100);
            await page.mouse.up();
            expect(pressed).toEqual(await looks());
            expect(await boardOf(page)).toEqual(board);

            await page.touchscreen.tap(...place);
            await expect.poll(() => boardOf(page)).not.toEqual(board);
        });
    }
});

test.describe('fingers, as a touch screen sends them', () => {
    test.skip(({ browserName }) => browserName !== 'chromium', 'Only Chromium can simulate them');
    test.use({ hasTouch: true });

    for (const key of ['Apagar letra', 'A']) {
        test(`"${key}" held when the notice opens is cancelled`, async ({ page }) => {
            await openWithClock(page);
            await type(page, 'MILHO');
            const { on, down, up } = await fingersOf(page);
            await down(await on(0, key));
            await page.keyboard.press('Enter');
            await expect(notice(page)).toBeVisible();
            await page.clock.runFor(1000);
            await up();
            await page.keyboard.press('Escape');
            await type(page, 'B');
            await page.clock.runFor(1000);
            await expectBoard(page, 'MILHO', 'B');
        });
    }

    // Where "Entendi" will be, over the keys.
    const PLACE: [number, number, number] = [0, 187, 696];

    test.describe('already there when it opens', () => {
        test.use({ reducedMotion: 'no-preference' });

        for (const [word, after] of [
            ['MILHO', 20],
            ['MILHO', 200],
            ['LIMAO', 200],
        ] as const) {
            test(`after ${word}, and lifted ${String(after)} ms later: it stays`, async ({
                page,
            }) => {
                await openHeld(page);
                await refuseWriting(page);
                await type(page, word);
                await finish(page);
                await page.keyboard.press('Enter');
                if (word === 'LIMAO') {
                    await reachWave(page);
                }
                const { down, up } = await fingersOf(page);
                await down(PLACE);
                await finish(page);
                await expect(notice(page)).toBeVisible();
                await page.waitForTimeout(after);
                await up();
                await page.waitForTimeout(500);
                await expect(notice(page)).toBeVisible();
                await expect(close(page)).toBeFocused();

                // A new touch, now that it answers.
                await down(PLACE);
                await up();
                await expect(notice(page)).toHaveCount(0);
            });
        }
    });

    test('already there when it closes: nothing under it answers', async ({ page }) => {
        await openWithClock(page);
        await send(page, 'MILHO');
        await page.clock.runFor(500);
        const { on, down, up } = await fingersOf(page);
        const finger = await on(0, 'Usar tema escuro');
        await down(finger);
        await page.keyboard.press('Escape');
        await expect(notice(page)).toHaveCount(0);
        await up();
        await page.waitForTimeout(100);
        expect(await background(page)).toBe(LIGHT);
        await page.clock.runFor(500);
        await down(finger);
        await up();
        await expect.poll(() => background(page)).toBe(DARK);
    });

    test('a second finger, after 500 ms, types with the first still there', async ({ page }) => {
        await openWithClock(page);
        await send(page, 'MILHO');
        await page.clock.runFor(500);
        const { on, down, up } = await fingersOf(page);
        const finger = await on(0, 'Usar tema escuro');
        await down(finger);
        await page.keyboard.press('Escape');
        await expect(notice(page)).toHaveCount(0);
        await page.clock.runFor(500);
        const key = await on(1, 'Q');
        await down(finger, key);
        await up(key);
        await expectBoard(page, 'MILHO', 'Q');
        await up();
        await page.waitForTimeout(100);
        expect(await background(page)).toBe(LIGHT);
    });

    test('sliding on the notice, or on the veil, scrolls nothing', async ({ page }) => {
        await page.setViewportSize({ width: 740, height: 360 });
        await openWithClock(page);
        await send(page, 'MILHO');
        const { down, move, up } = await fingersOf(page);
        for (const y of [140, 230]) {
            await down([0, 300, y]);
            for (let far = 10; far <= 100; far += 10) {
                await move([0, 300, y - far]);
            }
            await up();
        }
        await page.waitForTimeout(300);
        expect(await scrollOf(page)).toBe(0);
        await expect(notice(page)).toBeVisible();
    });
});

test.describe('the notice has the approved sizes', () => {
    // Measured in the mockup: the box, the title, the text and the button.
    for (const [width, height, sheetBox, heading, textBox, button] of [
        [320, 568, [0, 338.7, 320, 229.3], [16, 288], [16, 288], [16, 508, 288, 48]],
        [375, 740, [0, 502.7, 375, 237.3], [16, 343], [16, 343], [16, 672, 343, 48]],
        [740, 360, [0, 170.6, 740, 189.4], [150, 440], [150, 440], [150, 292, 440, 48]],
        [768, 1024, [0, 834.6, 768, 189.4], [164, 440], [164, 440], [164, 956, 440, 48]],
        [1200, 760, [380, 272.5, 440, 215], [404, 392], [404, 392], [404, 415.5, 392, 48]],
    ] as const) {
        test(`at ${String(width)} x ${String(height)}`, async ({ page, browserName }) => {
            await page.setViewportSize({ width, height });
            await refuseAll(page);
            await openGame(page);
            const near = (found: number[], expected: readonly number[]) => {
                expect(found).toHaveLength(expected.length);
                for (const [index, value] of expected.entries()) {
                    expect(Math.abs((found[index] ?? 0) - value)).toBeLessThanOrEqual(1);
                }
            };
            const box = await boxOf(notice(page).locator('> div'));
            near([box.x, box.y, box.width, box.height], sheetBox);
            const h2 = await boxOf(notice(page).getByRole('heading'));
            near([h2.x, h2.width], heading);
            const p = await boxOf(notice(page).locator('p'));
            near([p.x, p.width], textBox);
            const main = await boxOf(close(page));
            near([main.x, main.y, main.width, main.height], button);
            expect(
                await page.evaluate(() => document.documentElement.scrollWidth)
            ).toBeLessThanOrEqual(width);

            // Running text: the first line has no room for the next word. WebKit evens the lines a
            // little, and may leave room for one, but not for two.
            const { lines, room } = await notice(page)
                .locator('p')
                .evaluate((paragraph) => {
                    const text = paragraph.firstChild as Text;
                    const words = [...text.data.matchAll(/\S+/g)].map(({ index, 0: word }) => {
                        const range = document.createRange();
                        range.setStart(text, index);
                        range.setEnd(text, index + word.length);
                        const { top, left, right } = range.getBoundingClientRect();
                        return { word, top: Math.round(top), left, right };
                    });
                    const tops = [...new Set(words.map(({ top }) => top))];
                    const [first = [], second = []] = tops.map((line) =>
                        words.filter(({ top }) => top === line)
                    );
                    const [one, two] = first;
                    const last = first.at(-1);
                    if (!one || !two || !last) {
                        throw new Error('The text has not two lines');
                    }
                    const space = two.left - one.right;
                    const { right } = paragraph.getBoundingClientRect();
                    let end = last.right;
                    const fits = second.map((next) => {
                        end += space + next.right - next.left;
                        return end <= right;
                    });
                    return {
                        lines: tops.map((line) =>
                            words
                                .filter(({ top }) => top === line)
                                .map(({ word }) => word)
                                .join(' ')
                        ),
                        room: fits.filter(Boolean).length,
                    };
                });
            expect(room, lines.join(' / ')).toBeLessThanOrEqual(browserName === 'webkit' ? 1 : 0);
            expect(lines.length).toBeLessThanOrEqual(3);
        });
    }

    test('and scrolls inside where it does not fit', async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 180 });
        await refuseAll(page);
        await openGame(page);
        const box = await boxOf(notice(page).locator('> div'));
        expect([box.y, box.bottom]).toEqual([0, 180]);
        await page.mouse.move(100, 60);
        await page.mouse.wheel(0, 300);
        await expect.poll(async () => (await boxOf(close(page))).bottom).toBeLessThanOrEqual(180);
        await page.mouse.wheel(0, -300);
        const heading = notice(page).getByRole('heading');
        await expect.poll(async () => (await boxOf(heading)).y).toBeGreaterThanOrEqual(0);
    });
});

for (const colorScheme of ['dark', 'light'] as const) {
    test.describe(`colors and axe, ${colorScheme}`, () => {
        test.use({ colorScheme });

        test('the color of the veil, and of the page when it closes', async ({ page }) => {
            await refuseAll(page);
            await openGame(page);
            await expect(notice(page)).toBeVisible();
            expectNear((await colorsAt(page, [2, 2]))[0], VEILED[colorScheme]);
            await page.waitForTimeout(500);
            await page.keyboard.press('Escape');
            const atRest = colorScheme === 'dark' ? [74, 33, 80] : [242, 230, 244];
            expectNear((await colorsAt(page, [2, 2]))[0], atRest);
        });

        test('the strip of a scrollbar is under the veil, and the page does not move', async ({
            playwright,
            browserName,
            baseURL,
        }) => {
            // Firefox draws no scrollbar without a window, and WebKit none that takes room.
            test.skip(browserName !== 'chromium', 'Only Chromium can show one here');
            const browser = await playwright.chromium.launch({
                ignoreDefaultArgs: ['--hide-scrollbars'],
            });
            const page = await browser.newPage({
                viewport: { width: 740, height: 360 },
                colorScheme,
                reducedMotion: 'reduce',
                ...(baseURL ? { baseURL } : {}),
            });
            await openWithClock(page);
            const width = () => page.evaluate(() => document.documentElement.clientWidth);
            const places = async () => (await boxesOf(pieces(page))).map(({ x }) => x);
            const before = await places();
            expect(await width()).toBeLessThan(740);
            await send(page, 'MILHO');
            await expect(notice(page)).toBeVisible();
            expect(await places()).toEqual(before);
            for (const color of await colorsAt(page, [2, 2], [738, 5], [738, 350])) {
                expectNear(color, VEILED[colorScheme]);
            }
            await page.clock.runFor(500);
            await page.keyboard.press('Escape');
            expect(await width()).toBeLessThan(740);
            expect(await places()).toEqual(before);
            expect(await background(page)).toBe(colorScheme === 'dark' ? DARK : LIGHT);
            await browser.close();
        });

        test('the notice', async ({ page }) => {
            await refuseAll(page);
            await openGame(page);
            await expect(notice(page)).toBeVisible();
            expect(await axeViolations(page)).toEqual([]);
        });
    });
}

test('AC-DATA-01: nothing about the player leaves the browser', async ({ page, baseURL }) => {
    const requests: string[] = [];
    page.on('request', (request) => {
        requests.push(`${request.method()} ${request.url()} ${request.postData() ?? ''}`);
    });
    await openGame(page);
    await theme(page).click();
    await send(page, 'MILHO');
    await reload(page);
    await expectBoard(page, 'MILHO');
    const opening = [...requests];
    await send(page, 'LIMAO');
    await page.waitForTimeout(500);
    await again(page).click();
    await expectBoard(page);
    // Only opening the page requests something.
    expect(requests).toEqual(opening);
    for (const request of requests) {
        expect(request).toMatch(/^GET /);
        expect(request).not.toContain('?');
        expect(request.slice(4).startsWith(baseURL ?? '-')).toBe(true);
    }
    expect(await page.context().cookies()).toEqual([]);
});

test('the states page opens the notice with a button', async ({ page }) => {
    await open(page, STATES);
    await screenKey(page, 'Open the dialog').click();
    await expect(notice(page)).toBeVisible();
    await expect(close(page)).toBeFocused();
    await page.waitForTimeout(500);
    await close(page).click();
    await expect(notice(page)).toHaveCount(0);
});
