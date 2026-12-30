import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import {
    ANSWERS,
    dateOf,
    expectBoard,
    inBrasilia,
    openDaily,
    openGame,
    panel,
    screenKey,
    send,
    stopClock,
    test,
    type,
} from './helpers';

// What the page does in one step, and what stays from one drawing to the next. The code that does
// it is divided in several files, so nothing but these tests sees the whole.

test.use({ viewport: { width: 375, height: 740 }, colorScheme: 'light' });

const TODAY = dateOf('LIMÃO');

const message = (page: Page) => page.getByRole('button', { name: 'Resultado copiado' });
const share = (page: Page) => page.locator('main').getByRole('button', { name: 'Compartilhar' });
const note = (page: Page) => page.locator('main p');
const title = (page: Page) => page.locator('main h2');
const dialog = (page: Page) => page.getByRole('dialog');
const notice = (page: Page) => page.getByRole('dialog', { name: 'Não é possível salvar' });
const copyFailed = (page: Page) => page.getByRole('dialog', { name: 'Não foi possível copiar' });
const menu = (page: Page) => page.getByRole('group');
const languageButton = (page: Page) => page.locator('[aria-expanded]');
const theme = (page: Page) => page.getByRole('button', { name: /^Usar tema/ });
const header = (page: Page, name: string) =>
    page.locator('header').getByRole('button', { name, exact: true });
/** Until the page, a dialog or the menu answers again. */
const later = (page: Page) => page.clock.runFor(500);

/** With the keyboard, which never waits. */
async function press(page: Page, control: Locator) {
    await control.focus();
    await page.keyboard.press('Enter');
}

/** The daily word LIMÃO, with the clock stopped. */
async function openToday(page: Page, time = '13:00:00') {
    await openDaily(page);
    await page.clock.pauseAt(inBrasilia(`${TODAY}T${time}`));
}

/** The browser copies only when the test says how it ends. */
const holdCopies = (page: Page) =>
    page.addInitScript(() => {
        const writeText = () =>
            new Promise<void>((resolve, reject) => {
                Object.assign(window, { resolve, reject });
            });
        Object.defineProperty(navigator, 'clipboard', { value: { writeText } });
    });
const answer = (page: Page, how: 'resolve' | 'reject') =>
    page.evaluate((end) => {
        (window as unknown as Record<string, (error: Error) => void>)[end]?.(new Error('Refused'));
    }, how);

/** The daily word won, and shared: the browser has not answered yet. */
async function openShared(page: Page) {
    await holdCopies(page);
    await openToday(page);
    await send(page, 'LIMAO');
    await later(page);
    await press(page, share(page));
}
async function openCopied(page: Page) {
    await openShared(page);
    await answer(page, 'resolve');
    await expect(message(page)).toBeVisible();
}

const refuseWriting = (page: Page) =>
    page.evaluate(() => {
        Storage.prototype.setItem = () => {
            throw new DOMException('Full', 'QuotaExceededError');
        };
    });

/**
 * Keeps every state of the page from now on, once for each: whatever is drawn between two steps is
 * there, also when it is gone before the test could look.
 */
const watch = (page: Page) =>
    page.evaluate(() => {
        const states: string[] = [];
        const look = () => {
            const has = (selector: string) => document.querySelector(selector) !== null;
            const letters = Array.from(
                document.querySelectorAll('main [data-state]'),
                (one) => one.textContent
            );
            const state = [
                `board ${letters.join('') || 'empty'}`,
                ...Array.from(
                    document.querySelectorAll('dialog h2'),
                    (one) => `dialog ${one.textContent}`
                ),
                ...(has('main [tabindex="-1"]:not(h2)') ? ['message'] : []),
            ].join(', ');
            if (states.at(-1) !== state) {
                states.push(state);
            }
        };
        look();
        new MutationObserver(look).observe(document.body, {
            subtree: true,
            childList: true,
            characterData: true,
            attributes: true,
        });
        Object.assign(window, { states });
    });
const watched = (page: Page) =>
    page.evaluate(() => (window as unknown as { states: string[] }).states);

test.describe('AC-SHARE-01: "Resultado copiado"', () => {
    test('the menu does not remove it, and it leaves after its 2 seconds', async ({ page }) => {
        await openCopied(page);
        await page.clock.runFor(700);
        await press(page, languageButton(page));
        await expect(menu(page)).toBeVisible();
        await expect(message(page)).toBeVisible();
        await page.clock.runFor(1299);
        await expect(message(page)).toBeVisible();
        await page.clock.runFor(1);
        await expect(message(page)).toHaveCount(0);
        await expect(menu(page)).toBeVisible();
    });

    test('after the menu closes, a touch on it still removes it', async ({ page }) => {
        await openCopied(page);
        await press(page, languageButton(page));
        await page.keyboard.press('Escape');
        await expect(menu(page)).toHaveCount(0);
        await later(page);
        await expect(message(page)).toBeVisible();
        await message(page).click();
        await expect(message(page)).toHaveCount(0);
    });

    test('another language chosen in the menu removes it', async ({ page }) => {
        await openCopied(page);
        await press(page, languageButton(page));
        await page.keyboard.press('ArrowDown');
        await page.keyboard.press('Enter');
        await expect(page.locator('html')).toHaveAttribute('lang', 'en');
        await expect(page.locator('main [tabindex="-1"]:not(h2)')).toHaveCount(0);
    });

    test('a dialog and the notice remove it, opened from under the menu', async ({ page }) => {
        await openCopied(page);
        await press(page, languageButton(page));
        await refuseWriting(page);
        // The current language: a choice, which is not saved.
        await page.keyboard.press('Enter');
        await expect(notice(page)).toBeVisible();
        await expect(message(page)).toHaveCount(0);
        await later(page);
        await page.keyboard.press('Enter');
        await expect(dialog(page)).toHaveCount(0);
        await expect(message(page)).toHaveCount(0);

        await press(page, share(page));
        await answer(page, 'resolve');
        await expect(message(page)).toBeVisible();
        await press(page, header(page, 'Como jogar'));
        await expect(dialog(page)).toBeVisible();
        await expect(message(page)).toHaveCount(0);
    });

    test('leaves after 2 seconds, while the time left changes under it', async ({ page }) => {
        await openCopied(page);
        const before = await note(page).textContent();
        await page.clock.runFor(1000);
        await expect(note(page)).not.toHaveText(before ?? '');
        const between = await note(page).textContent();
        await page.clock.runFor(999);
        await expect(note(page)).not.toHaveText(between ?? '');
        await expect(message(page)).toBeVisible();
        await page.clock.runFor(1);
        await expect(message(page)).toHaveCount(0);
    });

    test('confirmed under the notice: none, also when it closes', async ({ page }) => {
        await openShared(page);
        await refuseWriting(page);
        await press(page, theme(page));
        await expect(notice(page)).toBeVisible();
        await answer(page, 'resolve');
        await page.waitForTimeout(50);
        await expect(message(page)).toHaveCount(0);
        await later(page);
        await page.keyboard.press('Enter');
        await expect(dialog(page)).toHaveCount(0);
        await page.waitForTimeout(50);
        await expect(message(page)).toHaveCount(0);
    });
});

test.describe('AC-MODE-09: the date gives another board', () => {
    /** What the page shows right after each timer of the game, before React does anything else. */
    const afterTimers = (page: Page) =>
        page.evaluate(() => {
            const original = window.setTimeout.bind(window);
            const seen: string[] = [];
            Object.assign(window, { seen });
            const replaced = (callback: () => void, delay?: number) =>
                original(() => {
                    callback();
                    const pressed = document.querySelectorAll('[data-pressed="true"]').length;
                    const letters = Array.from(
                        document.querySelectorAll('main [data-state]'),
                        (one) => one.textContent
                    );
                    seen.push(`${letters.join('')} ${String(pressed)}`);
                }, delay);
            Object.assign(window, { setTimeout: replaced });
        });

    test('in the very step in which it is noticed, a press going on is cancelled', async ({
        page,
    }) => {
        await openToday(page, '23:59:57');
        await type(page, 'LI');
        await afterTimers(page);
        await screenKey(page, 'A').hover();
        await page.mouse.down();
        await expect(screenKey(page, 'A')).toHaveAttribute('data-pressed', 'true');
        // The timer that was already waiting is not one of those seen.
        await page.clock.runFor(3000);
        expect(await page.evaluate(() => (window as unknown as { seen: string[] }).seen)).toEqual([
            'LI 1',
            ' 0',
        ]);
        await page.mouse.up();
        await expectBoard(page);
    });

    test('the same when the page becomes visible again', async ({ page }) => {
        await openToday(page, '23:00:00');
        await type(page, 'LI');
        await screenKey(page, 'A').hover();
        await page.mouse.down();
        await expect(screenKey(page, 'A')).toHaveAttribute('data-pressed', 'true');
        await page.clock.setSystemTime(inBrasilia(`${dateOf('LIMÃO')}T23:59:59`) + 3_600_000);
        const seen = await page.evaluate(() => {
            document.dispatchEvent(new Event('visibilitychange'));
            return [
                document.querySelectorAll('[data-pressed="true"]').length,
                Array.from(document.querySelectorAll('main [data-state]'), (one) => one.textContent)
                    .join('')
                    .trim(),
            ];
        });
        expect(seen).toEqual([0, '']);
        await page.mouse.up();
        await expectBoard(page);
    });

    test('the dialog of giving up is never over the new board', async ({ page }) => {
        await openToday(page, '23:59:58');
        await type(page, 'LI');
        await press(page, header(page, 'Desistir'));
        await expect(dialog(page)).toBeVisible();
        await watch(page);
        await page.clock.runFor(2000);
        await expectBoard(page);
        expect(await watched(page)).toEqual([
            'board LI, dialog Desistir desta partida?',
            'board empty',
        ]);
    });
});

test.describe('nothing is drawn between two states', () => {
    test('AC-SHARE-01: the message is never over another game', async ({ page }) => {
        await openCopied(page);
        await watch(page);
        await press(page, screenKey(page, 'Jogo livre'));
        await expect(title(page)).toHaveCount(0);
        expect(await watched(page)).toEqual(['board LIMÃO, message', 'board empty']);
    });

    test('AC-SHARE-01: it leaves in the step in which a dialog opens', async ({ page }) => {
        await openCopied(page);
        await watch(page);
        await press(page, header(page, 'Como jogar'));
        await expect(dialog(page)).toBeVisible();
        expect(await watched(page)).toEqual([
            'board LIMÃO, message',
            'board LIMÃO, dialog Como jogar',
        ]);
    });

    test('AC-SHARE-02: the notice first, and then the text not copied', async ({ page }) => {
        await openShared(page);
        await press(page, languageButton(page));
        await answer(page, 'reject');
        await page.waitForTimeout(50);
        await refuseWriting(page);
        await watch(page);
        await page.keyboard.press('Enter');
        await expect(notice(page)).toBeVisible();
        await later(page);
        await page.keyboard.press('Enter');
        await expect(copyFailed(page)).toBeVisible();
        expect(await watched(page)).toEqual([
            'board LIMÃO',
            'board LIMÃO, dialog Não é possível salvar seu progresso',
            'board LIMÃO, dialog Não foi possível copiar',
        ]);
    });
});

test('AC-DATA-02 and AC-STAT-01: the end is saved, then counted, and only then shown', async ({
    page,
}) => {
    await openToday(page);
    await type(page, 'LIMAO');
    await page.evaluate(() => {
        const storage: { setItem: (this: Storage, key: string, value: string) => void } =
            Storage.prototype;
        const { setItem } = storage;
        const steps: string[] = [];
        Object.assign(window, { steps });
        Storage.prototype.setItem = function (key, value) {
            const shown = document.querySelector('main [data-state="correct"]')
                ? 'shown'
                : 'not shown';
            steps.push(`${key}: ${shown}`);
            setItem.call(this, key, value);
        };
    });
    await page.keyboard.press('Enter');
    await expect(title(page)).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { steps: string[] }).steps)).toEqual([
        'token.game.daily.pt: not shown',
        'token.stats.daily.pt: not shown',
    ]);
});

test.describe('what stays while the page is drawn again', () => {
    for (const [what, open] of [
        ['nothing over the page', () => Promise.resolve()],
        ['the menu', (page: Page) => press(page, languageButton(page))],
        ['the statistics', (page: Page) => press(page, header(page, 'Estatísticas'))],
        ['the help', (page: Page) => press(page, header(page, 'Como jogar'))],
    ] as const) {
        test(`the listeners of the page, each second, with ${what}`, async ({ page }) => {
            await openToday(page);
            await send(page, 'LIMAO');
            await later(page);
            await open(page);
            await later(page);
            await page.evaluate(() => {
                const changes: string[] = [];
                Object.assign(window, { changes });
                for (const target of [window, document]) {
                    for (const name of ['addEventListener', 'removeEventListener'] as const) {
                        const original = target[name].bind(target) as unknown as (
                            ...args: unknown[]
                        ) => void;
                        const replaced = (...args: unknown[]) => {
                            changes.push(`${name} ${String(args[0])}`);
                            original(...args);
                        };
                        Object.assign(target, { [name]: replaced });
                    }
                }
            });
            const before = await note(page).textContent();
            await page.clock.runFor(3000);
            await expect(note(page)).not.toHaveText(before ?? '');
            expect(
                await page.evaluate(() => (window as unknown as { changes: string[] }).changes)
            ).toEqual([]);
        });
    }

    test('every control, the board and the panel, which only another game replaces', async ({
        page,
    }) => {
        /** Writes on the elements that are there. Those that React puts in their place have nothing. */
        const mark = () =>
            page.evaluate(() => {
                for (const one of document.querySelectorAll('#root *')) {
                    Object.assign(one, { marked: true });
                }
            });
        const isMarked = (one: Locator) =>
            one.evaluateAll((all) => all.every((element) => 'marked' in element));
        const controls = page.locator('header button, header h1');
        const board = page.locator('main [data-state]');

        await openGame(page);
        await stopClock(page);
        await mark();
        await send(page, 'MILHO');
        await type(page, 'LI');
        await press(page, theme(page));
        for (const name of ['Estatísticas', 'Como jogar', 'Desistir']) {
            await press(page, header(page, name));
            await expect(dialog(page)).toBeVisible();
            await later(page);
            await page.keyboard.press('Escape');
            await expect(dialog(page)).toHaveCount(0);
            await expect(header(page, name)).toBeFocused();
        }
        await press(page, languageButton(page));
        await page.keyboard.press('Escape');
        await expect(languageButton(page)).toBeFocused();
        expect(await isMarked(controls)).toBe(true);
        expect(await isMarked(board)).toBe(true);
        expect(await isMarked(page.locator('[data-loading] button'))).toBe(true);

        await type(page, 'MAO');
        await expectBoard(page, 'MILHO', 'LIMAO');
        await page.keyboard.press('Enter');
        await expect(title(page)).toBeFocused();
        expect(await isMarked(board)).toBe(true);
        await mark();
        await later(page);
        await press(page, theme(page));
        await press(page, header(page, 'Como jogar'));
        await later(page);
        await page.keyboard.press('Escape');
        expect(await isMarked(panel(page))).toBe(true);
        expect(await isMarked(panel(page).locator('button'))).toBe(true);

        // The panel of a finished game of another mode is another one.
        await press(page, screenKey(page, 'Palavra do dia'));
        await expect(title(page)).toHaveCount(0);
        await send(page, (ANSWERS[4] ?? '').normalize('NFD').replace(/\p{M}/gu, ''));
        await expect(title(page)).toBeVisible();
        await mark();
        await press(page, screenKey(page, 'Jogo livre'));
        await expect(title(page)).toBeVisible();
        expect(await isMarked(panel(page))).toBe(false);
        expect(await isMarked(controls)).toBe(true);
        expect(await isMarked(board)).toBe(true);
    });
});

test('AC-PREF-01: the words that arrive after another language was chosen change nothing', async ({
    page,
}) => {
    let arrive: () => void = () => undefined;
    const allowed = new Promise<void>((resolve) => {
        arrive = resolve;
    });
    await page.route('**/en-*.txt', async (route) => {
        await allowed;
        await route.continue();
    });
    await openToday(page);
    await send(page, 'MILHO');
    const choose = async (key: string) => {
        await press(page, languageButton(page));
        await page.keyboard.press(key);
        await page.keyboard.press('Enter');
        await expect(menu(page)).toHaveCount(0);
    };
    await choose('ArrowDown');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await choose('ArrowDown');
    await expectBoard(page, 'MILHO');
    await watch(page);
    const arrived = page.waitForEvent('requestfinished', (one) => one.url().includes('/en-'));
    arrive();
    await arrived;
    await page.waitForTimeout(200);
    expect(await watched(page)).toEqual(['board MILHO']);
    // They are kept: nothing is asked again.
    await page.unroute('**/en-*.txt');
    await page.route('**/en-*.txt', (route) => route.abort());
    await choose('ArrowDown');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('[data-loading="false"]')).toHaveCount(1);
    await expectBoard(page);
});
