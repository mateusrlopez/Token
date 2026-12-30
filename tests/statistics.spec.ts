import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import {
    ANSWERS,
    ENGLISH_ANSWERS,
    STATES,
    axeViolations,
    boxOf,
    boxesOf,
    dateOf,
    expectBoard,
    fingersOf,
    finish,
    holdAnimations,
    inBrasilia,
    nextAnswer,
    open,
    openDaily,
    openGame,
    panel,
    screenKey,
    send,
    stopClock,
    tabTo,
    test,
    type,
} from './helpers';

test.use({ viewport: { width: 375, height: 740 }, colorScheme: 'light' });

const FREE = 'token.stats.free.pt';
const DAILY = 'token.stats.daily.pt';
const GAME = { free: 'token.game.free.pt', daily: 'token.game.daily.pt' };
const LOSS = ['AUDIO', 'MILHO', 'LIMPO', 'LENCO', 'LINHO', 'LIMBO'];

/** The first dates with a daily word: day 1 is 2027-01-01. */
const day = (number: number) => `2027-01-${String(number).padStart(2, '0')}`;
const wordOf = (number: number) => plain(ANSWERS[number - 1] ?? '');
const plain = (word: string) => word.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const TODAY = dateOf('LIMÃO');
const AFTER = ANSWERS[ANSWERS.indexOf('LIMÃO') + 1] ?? '';
const TOMORROW = dateOf(AFTER);
const YESTERDAY = dateOf(ANSWERS[ANSWERS.indexOf('LIMÃO') - 1] ?? '');

const dialog = (page: Page) => page.getByRole('dialog', { name: /^(Estatísticas|Statistics)$/ });
const sheet = (page: Page) => dialog(page).locator('> div');
const close = (page: Page) => dialog(page).getByRole('button', { name: /^(Fechar|Close)$/ });
const icon = (page: Page) =>
    page.locator('header').getByRole('button', { name: /^(Estatísticas|Statistics)$/ });
const inPanel = (page: Page) => panel(page).getByRole('button', { name: 'Estatísticas' });
const playNow = (page: Page) => screenKey(page, 'Jogar agora');
const again = (page: Page) => screenKey(page, 'Jogar de novo');
const free = (page: Page) => screenKey(page, 'Jogo livre');
const daily = (page: Page) => screenKey(page, 'Palavra do dia');
const title = (page: Page) => page.locator('main h2');
const notice = (page: Page) => page.getByRole('dialog', { name: 'Não é possível' });
const xLabel = (page: Page) => close(page).locator('span');
const labels = (page: Page) => page.locator('button > span[aria-hidden]');
const reload = (page: Page) => page.reload({ waitUntil: 'networkidle' });
const scrollOf = (page: Page) => page.evaluate(() => Math.round(window.scrollY));
const focusedTag = (page: Page) => page.evaluate(() => document.activeElement?.tagName);
/** Until the page, or a dialog, answers again. */
const later = (page: Page) => page.clock.runFor(500);
const goTo = (page: Page, date: string, time = '12:00:00') =>
    page.clock.pauseAt(inBrasilia(`${date}T${time}`));
/** Also back, and without any timer, as when the clock of the device is set. */
const setClock = async (page: Page, date: string, time = '12:00:00') => {
    await page.clock.setSystemTime(inBrasilia(`${date}T${time}`));
    await page.clock.runFor(1000);
};

const entry = (page: Page, name: string) =>
    page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null') as unknown, name);
const put = (page: Page, name: string, value: unknown) =>
    page.evaluate(
        ([key, text]) => {
            localStorage.setItem(key, text);
        },
        [name, typeof value === 'string' ? value : JSON.stringify(value)] as const
    );
/** From now on nothing whose name begins so is written, though reading works. */
const refuseWriting = (page: Page, name = 'token.') =>
    page.evaluate((start) => {
        const storage: { setItem: (this: Storage, key: string, value: string) => void } =
            Storage.prototype;
        const { setItem } = storage;
        Storage.prototype.setItem = function (key, value) {
            if (key.startsWith(start)) {
                throw new DOMException('Full', 'QuotaExceededError');
            }
            setItem.call(this, key, value);
        };
    }, name);

/** The numbers of the dialog: games, wins, streak, best streak, and the six bars. */
async function numbersOf(page: Page) {
    const four = await dialog(page).locator('dd').allTextContents();
    const bars = await dialog(page).locator('li > span:first-child').allTextContents();
    return [...four, bars.map((text) => text.split(': ')[1]).join(' ')].join(' | ');
}
const expectNumbers = (page: Page, numbers: string) =>
    expect.poll(() => numbersOf(page)).toBe(numbers);
const highlighted = (page: Page) => dialog(page).locator('[aria-current]');

/** With the keyboard, so that a page whose clock is stopped answers at once. */
async function look(page: Page, numbers: string) {
    await icon(page).focus();
    await page.keyboard.press('Enter');
    await expectNumbers(page, numbers);
}
async function leave(page: Page) {
    await later(page);
    await page.keyboard.press('Escape');
    await expect(dialog(page)).toHaveCount(0);
    await page.evaluate(() => {
        (document.activeElement as HTMLElement).blur();
    });
    await later(page);
}
/** Opens the statistics, reads their numbers and closes them. */
async function expectCounted(page: Page, numbers: string) {
    await look(page, numbers);
    await leave(page);
}

/** The daily word of this day, open at noon, with its clock stopped. */
async function openDay(page: Page, number: number) {
    await openDaily(page, `${day(number)}T11:00:00`);
    await goTo(page, day(number));
}
/** The daily word LIMÃO, with the clock stopped. */
async function openToday(page: Page, time = '13:00:00') {
    await openDaily(page);
    await goTo(page, TODAY, time);
}
/** Takes the page to the next word, from the panel of a finished one. */
async function nextDay(page: Page, date: string) {
    await setClock(page, date);
    await later(page);
    await playNow(page).click();
    await expectBoard(page);
}

test.describe('AC-STAT-01: the numbers of the slot on the screen', () => {
    test('no finished game: zeros, 0% and six pills of 26 px', async ({ page }) => {
        await openDaily(page);
        await icon(page).click();
        await expect(dialog(page)).toContainText('Palavra do dia, em português');
        await expectNumbers(page, '0 | 0% | 0 | 0 | 0 0 0 0 0 0');
        const pills = await boxesOf(dialog(page).locator('li > [style]'));
        expect(pills.map(({ width, height }) => [width, height])).toEqual(
            Array.from({ length: 6 }, () => [26, 16])
        );
        await expect(highlighted(page)).toHaveCount(0);
        expect(await entry(page, DAILY)).toBeNull();
    });

    test('a win, a loss, a win, in free play: streak 1, best 1', async ({ page }) => {
        await openGame(page);
        await stopClock(page);
        await send(page, 'LIMAO');
        await look(page, '1 | 100% | 1 | 1 | 1 0 0 0 0 0');
        await expect(dialog(page)).toContainText('Jogo livre, em português');
        await expect(highlighted(page)).toHaveText(/^1 tentativa: 1/);
        await leave(page);
        await again(page).click();
        await send(page, ...LOSS);
        await look(page, '2 | 50% | 0 | 1 | 1 0 0 0 0 0');
        await expect(highlighted(page)).toHaveCount(0);
        await leave(page);
        await again(page).click();
        await send(page, 'MILHO');
        // Not finished: nothing is highlighted, nor counted.
        await look(page, '2 | 50% | 0 | 1 | 1 0 0 0 0 0');
        await expect(highlighted(page)).toHaveCount(0);
        await leave(page);
        await send(page, 'LIMAO');
        await look(page, '3 | 66% | 1 | 1 | 1 1 0 0 0 0');
        expect(await entry(page, FREE)).toEqual({
            version: 1,
            last: ((await entry(page, GAME.free)) as { id: string }).id,
            wins: [1, 1, 0, 0, 0, 0],
            losses: 1,
            streak: 1,
            best: 1,
        });
    });

    test('a finished win is counted once, and highlighted, after reloads and switches', async ({
        page,
    }) => {
        await openGame(page);
        await stopClock(page);
        await send(page, 'MILHO', 'LIMAO');
        for (let time = 0; time < 3; time++) {
            await reload(page);
            await look(page, '1 | 100% | 1 | 1 | 0 1 0 0 0 0');
            await expect(highlighted(page)).toHaveText(/^2 tentativas: 1/);
            await leave(page);
        }
        await daily(page).click();
        await expectCounted(page, '0 | 0% | 0 | 0 | 0 0 0 0 0 0');
        await free(page).click();
        await look(page, '1 | 100% | 1 | 1 | 0 1 0 0 0 0');
        await expect(highlighted(page)).toHaveText(/^2 tentativas: 1/);
    });

    test('playing in one slot changes none of the other three', async ({ page }) => {
        const stats = { version: 1, last: 'x', wins: [0, 0, 1, 0, 0, 0], losses: 0, streak: 1 };
        const others = {
            [FREE]: { ...stats, best: 1 },
            [DAILY]: { version: 1, first: day(1), results: '4' },
            'token.stats.free.en': { ...stats, wins: [0, 0, 2, 0, 0, 0], best: 2 },
        };
        await openDaily(page);
        for (const [name, value] of Object.entries(others)) {
            await put(page, name, value);
        }
        await screenKey(page, 'Idioma: PT, português').click();
        await later(page);
        await page.getByRole('button', { name: 'English' }).click();
        await expect(page.locator('[data-loading="true"]')).toHaveCount(0);
        await later(page);
        await send(page, plain(ENGLISH_ANSWERS[ANSWERS.indexOf('LIMÃO')] ?? ''));
        await expect(title(page)).toHaveText('You got it in 1 guess');
        await look(page, '1 | 100% | 1 | 1 | 1 0 0 0 0 0');
        await expect(dialog(page)).toContainText('Daily word, in English');
        await expect(highlighted(page)).toHaveText(/^1 guess: 1/);
        await leave(page);
        expect(await entry(page, 'token.stats.daily.en')).toEqual({
            version: 1,
            first: TODAY,
            results: '1',
        });
        for (const [name, value] of Object.entries(others)) {
            expect(await entry(page, name)).toEqual(value);
        }
    });

    test('21 wins in 22 games are 95%, and each bar and number has its name', async ({ page }) => {
        await openDaily(page);
        await free(page).click();
        await put(page, FREE, {
            version: 1,
            last: 'x',
            wins: [0, 2, 6, 8, 4, 1],
            losses: 1,
            streak: 5,
            best: 12,
        });
        await icon(page).click();
        await expect(dialog(page)).toMatchAriaSnapshot(`
            - dialog "Estatísticas":
              - heading "Estatísticas" [level=2]
              - button "Fechar"
              - paragraph: Jogo livre, em português
              - term: Jogos
              - definition: "22"
              - term: Vitórias
              - definition: 95%
              - term: Sequência
              - definition: "5"
              - term: Melhor sequência
              - definition: "12"
              - heading "Vitórias por número de tentativas" [level=3]
              - list:
                - listitem: "1 tentativa: 0"
                - listitem: "2 tentativas: 2"
                - listitem: "3 tentativas: 6"
                - listitem: "4 tentativas: 8"
                - listitem: "5 tentativas: 4"
                - listitem: "6 tentativas: 1"
        `);
        // Browsers say it is a list even without the role, except Safari with VoiceOver.
        await expect(dialog(page).locator('ol')).toHaveAttribute('role', 'list');
    });
});

test.describe('AC-STAT-02: the dates won in a row', () => {
    test('three wins, then a missed date', async ({ page }) => {
        await openDay(page, 1);
        await send(page, wordOf(1));
        await nextDay(page, day(2));
        await send(page, wordOf(2));
        await nextDay(page, day(3));
        await send(page, 'MILHO', wordOf(3));
        await expectCounted(page, '3 | 100% | 3 | 3 | 2 1 0 0 0 0');
        await setClock(page, day(4));
        await expectCounted(page, '3 | 100% | 3 | 3 | 2 1 0 0 0 0');
        await later(page);
        await playNow(page).click();
        await send(page, 'AUDIO');
        await expectCounted(page, '3 | 100% | 3 | 3 | 2 1 0 0 0 0');
        // Day 5, with the game of day 4 still open, and then without it.
        await setClock(page, day(5));
        await expectCounted(page, '3 | 100% | 3 | 3 | 2 1 0 0 0 0');
        await reload(page);
        await expectCounted(page, '3 | 100% | 0 | 3 | 2 1 0 0 0 0');
        await send(page, wordOf(5));
        await expectCounted(page, '4 | 100% | 1 | 3 | 3 1 0 0 0 0');
        expect(await entry(page, DAILY)).toEqual({ version: 1, first: day(1), results: '112-1' });
    });

    test('a loss today, after three wins', async ({ page }) => {
        await openDay(page, 5);
        await put(page, DAILY, { version: 1, first: day(2), results: '333' });
        await send(page, ...LOSS);
        await look(page, '4 | 75% | 0 | 3 | 0 0 3 0 0 0');
        await expect(highlighted(page)).toHaveCount(0);
    });

    test('day 3 open with guesses when day 4 begins: won, it counts for day 3', async ({
        page,
    }) => {
        await openDay(page, 3);
        await put(page, DAILY, { version: 1, first: day(1), results: '33' });
        await send(page, 'AUDIO');
        await setClock(page, day(4));
        await expectCounted(page, '2 | 100% | 2 | 2 | 0 0 2 0 0 0');
        await expectBoard(page, 'ÁUDIO');
        await send(page, wordOf(3));
        await expectCounted(page, '3 | 100% | 3 | 3 | 0 1 2 0 0 0');
        await later(page);
        await playNow(page).click();
        await send(page, wordOf(4));
        await expectCounted(page, '4 | 100% | 4 | 4 | 1 1 2 0 0 0');
        expect(await entry(page, DAILY)).toEqual({ version: 1, first: day(1), results: '3321' });
    });

    test('the same, with the page loaded again on day 4: the streak is 0', async ({ page }) => {
        await openDay(page, 3);
        await put(page, DAILY, { version: 1, first: day(1), results: '33' });
        await send(page, 'AUDIO');
        await setClock(page, day(4));
        await reload(page);
        await expectBoard(page);
        await expectCounted(page, '2 | 100% | 0 | 2 | 0 0 2 0 0 0');
    });

    test('the clock ahead, a win, and the clock back', async ({ page }) => {
        await openDay(page, 9);
        await send(page, wordOf(9));
        await nextDay(page, day(5));
        await expectCounted(page, '1 | 100% | 0 | 1 | 1 0 0 0 0 0');
        await send(page, 'AUDIO', wordOf(5));
        // Before the first date: added at the beginning.
        const saved = { version: 1, first: day(5), results: '2---1' };
        expect(await entry(page, DAILY)).toEqual(saved);
        await expectCounted(page, '2 | 100% | 1 | 1 | 1 1 0 0 0 0');
        // That date comes, and is played again.
        await nextDay(page, day(9));
        await send(page, 'AUDIO', 'MILHO', wordOf(9));
        await look(page, '2 | 100% | 1 | 1 | 1 1 0 0 0 0');
        await expect(highlighted(page)).toHaveText(/^3 tentativas: 0/);
        expect(await entry(page, DAILY)).toEqual(saved);
    });

    test('days 1, 2 and 4 won, and day 3 open when day 4 comes', async ({ page }) => {
        await openDay(page, 3);
        await put(page, DAILY, { version: 1, first: day(1), results: '33-3' });
        await send(page, 'AUDIO');
        await setClock(page, day(4));
        await expectCounted(page, '3 | 100% | 3 | 3 | 0 0 3 0 0 0');
        await reload(page);
        await expectCounted(page, '3 | 100% | 1 | 2 | 0 0 3 0 0 0');
    });

    test('a win with the clock at 1970, and the clock back', async ({ page }) => {
        await openDaily(page, '1970-01-10T11:00:00');
        await put(page, DAILY, { version: 1, first: day(4), results: '3' });
        const answer = (await entry(page, GAME.daily)) as { game: { answer: string } };
        await send(page, plain(answer.game.answer));
        await expect(title(page)).toHaveText('Você acertou em 1 tentativa');
        await setClock(page, day(5));
        await expectCounted(page, '2 | 100% | 1 | 1 | 1 0 1 0 0 0');
        const { first, results } = (await entry(page, DAILY)) as {
            first: string;
            results: string;
        };
        expect(first).toBe('1970-01-10');
        expect(results).toMatch(/^1-+3$/);
        expect(results.length).toBeGreaterThan(20_000);
        expect(results.length).toBeLessThan(21_000);
        await reload(page);
        await expectCounted(page, '2 | 100% | 1 | 1 | 1 0 1 0 0 0');
    });
});

test.describe('midnight in Brasília with the dialog open', () => {
    const BEFORE = '23:59:59';

    test('the numbers follow the date, and the board moves under it', async ({ page }) => {
        await openDaily(page, `${day(5)}T11:00:00`);
        await goTo(page, day(5), BEFORE);
        await put(page, DAILY, { version: 1, first: day(3), results: '33' });
        await type(page, 'LI');
        await look(page, '2 | 100% | 2 | 2 | 0 0 2 0 0 0');
        await page.clock.runFor(1000);
        // Day 5 went by without a result.
        await expectNumbers(page, '2 | 100% | 0 | 2 | 0 0 2 0 0 0');
        await expect(dialog(page)).toBeVisible();
        await expectBoard(page);
        await leave(page);
    });

    test('over a game of an earlier date, whose board does not change', async ({ page }) => {
        await openDay(page, 3);
        await put(page, DAILY, { version: 1, first: day(1), results: '33' });
        await send(page, 'AUDIO');
        await goTo(page, day(4), BEFORE);
        await look(page, '2 | 100% | 2 | 2 | 0 0 2 0 0 0');
        await page.clock.runFor(1000);
        // Day 4 is now a date missed.
        await expectNumbers(page, '2 | 100% | 0 | 2 | 0 0 2 0 0 0');
        await expect(dialog(page)).toBeVisible();
        await expectBoard(page, 'ÁUDIO');
    });

    test('opened from the end panel, whose button leaves: the title gets the focus', async ({
        page,
    }) => {
        await openToday(page, BEFORE);
        await send(page, 'LIMAO');
        await later(page);
        await inPanel(page).focus();
        await page.keyboard.press('Enter');
        await expect(dialog(page)).toBeVisible();
        await page.clock.runFor(500);
        await expect(playNow(page)).toHaveCount(1);
        await page.keyboard.press('Escape');
        await expect(dialog(page)).toHaveCount(0);
        await expect(title(page)).toBeFocused();
        // So an extra Enter starts nothing.
        await page.keyboard.press('Enter');
        await expectBoard(page, 'LIMÃO');
    });
});

test.describe('the button of the end panel of the daily word', () => {
    test('is secondary, as wide as the other, and ignores touches for 500 ms', async ({ page }) => {
        await openToday(page);
        await send(page, 'LIMAO');
        await expect(inPanel(page)).toHaveAttribute('data-kind', 'secondary');
        const button = await boxOf(inPanel(page));
        const whole = await boxOf(panel(page));
        expect([button.width, button.height]).toEqual([(whole.width - 16) / 2, 48]);
        await page.clock.runFor(499);
        await inPanel(page).click();
        await expect(dialog(page)).toHaveCount(0);
        await page.clock.runFor(1);
        await inPanel(page).click();
        await expectNumbers(page, '1 | 100% | 1 | 1 | 1 0 0 0 0 0');
        await leave(page);
    });

    test('with the keyboard, the focus comes back to it, with no label', async ({ page }) => {
        await openDaily(page);
        await send(page, 'LIMAO');
        await page.waitForTimeout(500);
        await inPanel(page).focus();
        await page.keyboard.press('Enter');
        await expect(close(page)).toBeFocused();
        await page.waitForTimeout(500);
        await page.keyboard.press('Escape');
        await expect(inPanel(page)).toBeFocused();
        await page.waitForTimeout(500);
        await expect(labels(page)).toHaveCount(0);
    });

    test('the date changes with a press going on over it: nothing opens or starts', async ({
        page,
    }) => {
        await openToday(page, '23:59:58');
        await send(page, 'LIMAO');
        await page.clock.runFor(900);
        await inPanel(page).hover();
        await page.mouse.down();
        await page.clock.runFor(100 + 1000);
        await expect(playNow(page)).toHaveCount(1);
        await page.mouse.up();
        await page.waitForTimeout(100);
        await expect(dialog(page)).toHaveCount(0);
        await expectBoard(page, 'LIMÃO');
    });

    test('"Jogar agora" takes its place, and gives it back: each is a new button', async ({
        page,
    }) => {
        await openDay(page, 5);
        await send(page, wordOf(5));
        await later(page);
        await inPanel(page).focus();
        await setClock(page, day(6));
        await expect(title(page)).toBeFocused();
        await page.clock.runFor(500);
        await playNow(page).focus();
        await page.clock.setSystemTime(inBrasilia(`${day(5)}T13:00:00`));
        await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
        await expect(inPanel(page)).toHaveCount(1);
        await expect(title(page)).toBeFocused();
        await page.clock.runFor(499);
        await inPanel(page).click();
        await expect(dialog(page)).toHaveCount(0);
        await page.clock.runFor(1);
        await inPanel(page).click();
        await expect(dialog(page)).toBeVisible();
    });
});

test.describe('counted in the step that saves the end', () => {
    test('the game is saved first, and then counted', async ({ page }) => {
        await openDaily(page);
        await page.evaluate(() => {
            const storage: { setItem: (this: Storage, key: string, value: string) => void } =
                Storage.prototype;
            const { setItem } = storage;
            document.title = '';
            Storage.prototype.setItem = function (key, value) {
                document.title += ` ${key}`;
                setItem.call(this, key, value);
            };
        });
        await send(page, 'LIMAO');
        await expect(page).toHaveTitle(`${GAME.daily} ${DAILY}`);
    });

    test('two tabs with the same free game', async ({ page, context }) => {
        await openGame(page);
        await send(page, 'MILHO');
        const other = await context.newPage();
        await openGame(other);
        await expectBoard(other, 'MILHO');
        await send(page, 'LIMAO');
        await expect(title(page)).toBeVisible();
        await send(other, 'AUDIO', 'LIMAO');
        await icon(other).click();
        await expectNumbers(other, '1 | 100% | 1 | 1 | 0 1 0 0 0 0');
        await expect(highlighted(other)).toHaveText(/^3 tentativas: 0/);
    });

    test('two tabs with the same daily word: the first result stays', async ({ page, context }) => {
        await openDaily(page);
        const other = await context.newPage();
        await openDaily(other);
        await send(page, 'AUDIO', 'MILHO', 'LIMAO');
        await expect(title(page)).toBeVisible();
        await send(other, 'AUDIO', 'MILHO', 'LIMPO', 'LINHO', 'LIMAO');
        await expect(title(other)).toBeVisible();
        for (const [tab, guesses] of [
            [page, '3 tentativas: 1'],
            [other, '5 tentativas: 0'],
        ] as const) {
            await icon(tab).click();
            await expectNumbers(tab, '1 | 100% | 1 | 1 | 0 0 1 0 0 0');
            await expect(highlighted(tab)).toHaveText(new RegExp(`^${guesses}`));
        }
        expect(await entry(page, DAILY)).toEqual({ version: 1, first: TODAY, results: '3' });
    });

    test('refused, and the page loaded on the next date: counted, and the new word', async ({
        page,
    }) => {
        await openDay(page, 5);
        await refuseWriting(page, 'token.stats.');
        await send(page, 'MILHO', wordOf(5));
        expect(await entry(page, DAILY)).toBeNull();
        await goTo(page, day(6));
        await reload(page);
        await expectBoard(page);
        expect(await entry(page, DAILY)).toEqual({ version: 1, first: day(5), results: '2' });
        await expectCounted(page, '1 | 100% | 1 | 1 | 0 1 0 0 0 0');
        expect(await entry(page, GAME.daily)).toMatchObject({ date: day(6) });
    });

    test('a damaged entry: that slot starts from zero, and counts its finished game', async ({
        page,
    }) => {
        await openDaily(page);
        await send(page, 'LIMAO');
        // The switch ignores the pointer at first.
        await free(page).focus();
        await page.keyboard.press('Enter');
        await put(page, FREE, '{"version":1,"last":"x","wins":[3');
        const other = { version: 1, first: day(1), results: '4---1' };
        await put(page, DAILY, other);
        await icon(page).click();
        await expectNumbers(page, '0 | 0% | 0 | 0 | 0 0 0 0 0 0');
        await reload(page);
        await nextAnswer(page, 'SABIÁ');
        const { game } = (await entry(page, GAME.free)) as { game: { answer: string } };
        await send(page, 'MILHO', plain(game.answer));
        await put(page, FREE, { version: 1, last: 'x', wins: [], losses: 0, streak: 0, best: 0 });
        const saved = await entry(page, GAME.free);
        await reload(page);
        await icon(page).click();
        await expectNumbers(page, '1 | 100% | 1 | 1 | 0 1 0 0 0 0');
        await expect(highlighted(page)).toHaveCount(1);
        expect(await entry(page, GAME.free)).toEqual(saved);
        expect(await entry(page, DAILY)).toEqual(other);
    });

    test('opened while the words load: both follow the game that opens under it', async ({
        page,
    }) => {
        await openDaily(page);
        await refuseWriting(page, 'token.stats.');
        await send(page, 'MILHO', 'LIMAO');
        let arrive: () => void = () => undefined;
        const asked = new Promise<void>((resolve) => (arrive = resolve));
        await page.route('**/pt-*.txt', async (route) => {
            await asked;
            await route.continue();
        });
        await page.reload();
        await put(page, DAILY, { version: 1, first: YESTERDAY, results: '3' });
        await icon(page).click();
        await expectNumbers(page, '1 | 100% | 1 | 1 | 0 0 1 0 0 0');
        await expect(highlighted(page)).toHaveCount(0);
        arrive();
        await expectNumbers(page, '2 | 100% | 2 | 2 | 0 1 1 0 0 0');
        await expect(highlighted(page)).toHaveText(/^2 tentativas: 1/);
        await page.waitForTimeout(500);
        await close(page).click();
        await expectBoard(page, 'MILHO', 'LIMÃO');
        expect(await focusedTag(page)).toBe('BODY');
    });
});

test.describe('AC-DATA-03: the browser refuses to save', () => {
    test('from the start: the numbers grow, and the notice waits for the dialog', async ({
        page,
    }) => {
        await page.addInitScript(() => {
            Object.defineProperty(window, 'localStorage', {
                get: () => {
                    throw new DOMException('No', 'SecurityError');
                },
            });
        });
        await openToday(page);
        await later(page);
        await screenKey(page, 'Entendi').click();
        await send(page, 'LIMAO');
        await expectCounted(page, '1 | 100% | 1 | 1 | 1 0 0 0 0 0');
        await nextDay(page, TOMORROW);
        await send(page, 'MILHO', plain(AFTER));
        await expectCounted(page, '2 | 100% | 2 | 2 | 1 1 0 0 0 0');
        await later(page);
        await free(page).click();
        await expectCounted(page, '0 | 0% | 0 | 0 | 0 0 0 0 0 0');
    });

    test('only reading the statistics, when the dialog opens: the notice comes after', async ({
        page,
    }) => {
        await openToday(page);
        const saved = { version: 1, first: YESTERDAY, results: '3' };
        await put(page, DAILY, saved);
        await expectCounted(page, '1 | 100% | 1 | 1 | 0 0 1 0 0 0');
        await page.evaluate(() => {
            const storage: { getItem: (this: Storage, key: string) => string | null } =
                Storage.prototype;
            const { getItem } = storage;
            Object.assign(window, { getItem });
            Storage.prototype.getItem = function (key) {
                if (key.startsWith('token.stats.')) {
                    throw new DOMException('No', 'SecurityError');
                }
                return getItem.call(this, key);
            };
        });
        await look(page, '1 | 100% | 1 | 1 | 0 0 1 0 0 0');
        await expect(notice(page)).toHaveCount(0);
        await later(page);
        await page.keyboard.press('Escape');
        await expect(dialog(page)).toHaveCount(0);
        await expect(notice(page)).toBeVisible();
        await later(page);
        await page.keyboard.press('Escape');
        await expect(notice(page)).toHaveCount(0);
        await expect(icon(page)).toBeFocused();

        // The numbers go on here, and those saved, which could not be read, are not replaced.
        await send(page, 'LIMAO');
        await expectCounted(page, '2 | 100% | 2 | 2 | 1 0 1 0 0 0');
        await page.evaluate(() => {
            Storage.prototype.getItem = (
                window as unknown as { getItem: typeof Storage.prototype.getItem }
            ).getItem;
        });
        expect(await entry(page, DAILY)).toEqual(saved);
    });

    test('in the middle of a visit: no game counted before is lost', async ({ page }) => {
        await openGame(page);
        await stopClock(page);
        await send(page, 'LIMAO');
        await later(page);
        await again(page).click();
        await page.evaluate(() => {
            const storage: { setItem: (this: Storage, key: string, value: string) => void } =
                Storage.prototype;
            const { setItem } = storage;
            Object.assign(window, { setItem });
        });
        await refuseWriting(page);
        await send(page, 'MILHO');
        await expect(notice(page)).toBeVisible();
        await later(page);
        await page.keyboard.press('Escape');
        await send(page, 'LIMAO');
        await expectCounted(page, '2 | 100% | 2 | 2 | 1 1 0 0 0 0');
        expect(await entry(page, FREE)).toMatchObject({ wins: [1, 0, 0, 0, 0, 0] });

        // Allowed again, the next game counted writes them all.
        await page.evaluate(() => {
            Storage.prototype.setItem = (
                window as unknown as { setItem: typeof Storage.prototype.setItem }
            ).setItem;
        });
        await later(page);
        await again(page).click();
        await send(page, 'LIMAO');
        await expectCounted(page, '3 | 100% | 3 | 3 | 2 1 0 0 0 0');
        expect(await entry(page, FREE)).toMatchObject({ wins: [2, 1, 0, 0, 0, 0], streak: 3 });
    });
});

test.describe('with motion', () => {
    test.use({ reducedMotion: 'no-preference' });

    test('the page closed during the last reveal: counted', async ({ page }) => {
        await holdAnimations(page);
        await openDaily(page);
        await send(page, 'LIMAO');
        await expect(page.locator('[data-tight]')).toHaveCount(0);
        await reload(page);
        await icon(page).click();
        await expectNumbers(page, '1 | 100% | 1 | 1 | 1 0 0 0 0 0');
    });

    for (const { word, wins, then } of [
        {
            word: 'LIMAO',
            wins: true,
            then: async (page: Page) => {
                await expect(title(page)).toBeFocused();
            },
        },
        {
            word: 'MILHO',
            wins: false,
            then: async (page: Page) => {
                await type(page, 'A');
                await expectBoard(page, 'MILHO', 'A');
            },
        },
    ]) {
        test(`opened during the reveal of ${word}: it ends, and the numbers are right`, async ({
            page,
        }) => {
            await holdAnimations(page);
            await openDaily(page);
            await send(page, word);
            await icon(page).click();
            await expectNumbers(
                page,
                wins ? '1 | 100% | 1 | 1 | 1 0 0 0 0 0' : '0 | 0% | 0 | 0 | 0 0 0 0 0 0'
            );
            await expect(highlighted(page)).toHaveCount(wins ? 1 : 0);
            await expectBoard(page, wins ? 'LIMÃO' : 'MILHO');
            await finish(page);
            await page.waitForTimeout(500);
            await close(page).click();
            await expect(dialog(page)).toHaveCount(0);
            await then(page);
        });
    }
});

for (const [text, letters] of [
    ['Faltam letras', 'LI'],
    ['Essa palavra não está na lista', 'ZZZZZ'],
] as const) {
    test(`opening them removes "${text}", and closing does not bring it back`, async ({ page }) => {
        await openToday(page);
        const message = screenKey(page, text);
        // By the icon: the button of the end panel is not there during a game.
        await send(page, letters);
        await expect(message).toBeVisible();
        await icon(page).click();
        await expect(dialog(page)).toBeVisible();
        await expect(page.getByText(text)).toHaveCount(0);
        await leave(page);
        await expect(message).toHaveCount(0);
        await expectBoard(page, letters);
        // The next one appears as always.
        await page.keyboard.press('Enter');
        await expect(message).toBeVisible();
    });
}

test.describe('the dialog and the keyboard', () => {
    test('opened with it: the outline and the label on the X, where Tab stays', async ({
        page,
    }) => {
        await openToday(page);
        const outline = () =>
            close(page).evaluate((one) => {
                const { outlineStyle, outlineOffset } = getComputedStyle(one);
                return [outlineStyle, outlineOffset];
            });
        await tabTo(page, 'Estatísticas');
        await page.keyboard.press('Enter');
        await expect(close(page)).toBeFocused();
        expect(await outline()).toEqual(['solid', '-3px']);
        for (const key of ['Tab', 'Shift+Tab']) {
            await page.keyboard.press(key);
            await expect(close(page)).toBeFocused();
        }
        await page.clock.runFor(400);
        await expect(xLabel(page)).toHaveText('Fechar');
        await page.clock.runFor(100);
        // One Esc, even with the label.
        await page.keyboard.press('Escape');
        await expect(dialog(page)).toHaveCount(0);
        await expect(icon(page)).toBeFocused();
        await page.clock.runFor(1000);
        await expect(labels(page)).toHaveCount(0);
    });

    test('opened with a click: no outline and no label until Tab', async ({ page }) => {
        await openToday(page);
        await icon(page).click();
        await page.mouse.move(5, 300);
        await expect(close(page)).toBeFocused();
        await page.clock.runFor(1000);
        await expect(xLabel(page)).toHaveCount(0);
        expect(await close(page).evaluate((one) => getComputedStyle(one).outlineStyle)).toBe(
            'none'
        );
        await page.keyboard.press('Tab');
        await page.clock.runFor(400);
        await expect(xLabel(page)).toHaveText('Fechar');
        expect(await close(page).evaluate((one) => getComputedStyle(one).outlineStyle)).toBe(
            'solid'
        );
    });

    for (const key of ['Enter', 'Space']) {
        test(`${key} closes it, and not while still held since it opened`, async ({ page }) => {
            await openToday(page);
            await type(page, 'LI');
            await tabTo(page, 'Estatísticas');
            await page.keyboard.down(key);
            await expect(dialog(page)).toBeVisible();
            await page.clock.runFor(600);
            await page.keyboard.down(key);
            await page.keyboard.down(key);
            await page.keyboard.up(key);
            await page.waitForTimeout(100);
            await expect(dialog(page)).toBeVisible();
            // Nothing typed reaches the board.
            await page.keyboard.press('A');
            await page.keyboard.press(key);
            await expect(dialog(page)).toHaveCount(0);
            await page.waitForTimeout(100);
            await expect(dialog(page)).toHaveCount(0);
            await expectBoard(page, 'LI');
        });
    }

    test('on a phone on its side it scrolls inside, and the page does not', async ({ page }) => {
        await page.setViewportSize({ width: 740, height: 360 });
        await openDaily(page);
        await icon(page).click();
        const inside = () => sheet(page).evaluate((one) => Math.round(one.scrollTop));
        const most = await sheet(page).evaluate((one) => one.scrollHeight - one.clientHeight);
        expect(most).toBeGreaterThan(20);
        await page.keyboard.press('ArrowDown');
        await expect.poll(inside).toBeGreaterThan(0);
        await page.keyboard.press('End');
        await expect.poll(inside).toBe(most);
        await page.keyboard.press('ArrowUp');
        await expect.poll(inside).toBeLessThan(most);
        await page.keyboard.press('Home');
        await expect.poll(inside).toBe(0);
        await page.mouse.move(300, 200);
        await page.mouse.wheel(0, 500);
        await expect.poll(inside).toBe(most);
        await page.mouse.wheel(0, 500);
        await page.waitForTimeout(200);
        expect(await scrollOf(page)).toBe(0);
    });
});

test.describe('on a touch screen', () => {
    test.use({ hasTouch: true });

    test('a double touch on the icon, and then on the X', async ({ page }) => {
        await page.setViewportSize({ width: 740, height: 360 });
        await openToday(page);
        const middleOf = async (one: ReturnType<typeof icon>) => {
            const { x, y, width, height } = await boxOf(one);
            return [x + width / 2, y + height / 2] as const;
        };
        const onIcon = await middleOf(icon(page));
        await page.touchscreen.tap(...onIcon);
        await expect(dialog(page)).toBeVisible();
        await page.clock.runFor(200);
        await page.touchscreen.tap(...onIcon);
        await expect(dialog(page)).toBeVisible();
        await page.clock.runFor(300);
        await expect(xLabel(page)).toHaveCount(0);

        // What is under the X answers only later.
        await page.evaluate(() => {
            window.addEventListener('click', ({ target }) => {
                document.title = `${document.title} ${(target as Element).tagName}`;
            });
            document.title = '';
        });
        const onX = await middleOf(close(page));
        await page.touchscreen.tap(...onX);
        await expect(dialog(page)).toHaveCount(0);
        await page.clock.runFor(200);
        await page.touchscreen.tap(...onX);
        await page.waitForTimeout(100);
        await expect(dialog(page)).toHaveCount(0);
        await expectBoard(page);
        await expect(labels(page)).toHaveCount(0);
    });

    test('a finger scrolls it inside, and never the page', async ({ page, browserName }) => {
        test.skip(browserName !== 'chromium', 'Only Chromium can simulate it');
        await page.setViewportSize({ width: 740, height: 360 });
        await openDaily(page);
        await icon(page).click();
        await page.waitForTimeout(500);
        const { down, move, up } = await fingersOf(page);
        for (let time = 0; time < 2; time++) {
            await down([0, 300, 300]);
            for (let far = 20; far <= 200; far += 20) {
                await move([0, 300, 300 - far]);
            }
            await up();
        }
        await expect
            .poll(() => sheet(page).evaluate((one) => Math.round(one.scrollTop)))
            .toBeGreaterThan(20);
        expect(await scrollOf(page)).toBe(0);
        await expect(dialog(page)).toBeVisible();
    });
});

/** Everything is inside the dialog, which is inside the page. Returns the box of the dialog. */
async function expectNothingCut(page: Page) {
    const { width = 0, height = 0 } = page.viewportSize() ?? {};
    const whole = await boxOf(sheet(page));
    expect(whole.y).toBeGreaterThanOrEqual(0);
    expect(whole.bottom).toBeLessThanOrEqual(height);
    expect(whole.right).toBeLessThanOrEqual(width);
    expect(
        await sheet(page).evaluate((one) => [one.scrollWidth, one.scrollHeight > one.clientHeight])
    ).toEqual([whole.width, height === 360]);
    const wider = await dialog(page)
        .locator('dt, dd, h2, h3, p, li > span:not(:first-child)')
        .evaluateAll((all) =>
            all
                .filter((one) => one.scrollWidth > Math.ceil(one.getBoundingClientRect().width))
                .map((one) => one.textContent)
        );
    expect(wider).toEqual([]);
    for (const { x, right } of await boxesOf(dialog(page).locator('dd, dt, h2, h3, p'))) {
        expect(x).toBeGreaterThanOrEqual(whole.x + 16);
        expect(right).toBeLessThanOrEqual(whole.right - 16);
    }
    return whole;
}

test.describe('in English, at 320 x 568', () => {
    test.use({ viewport: { width: 320, height: 568 }, locale: 'en-US' });

    test('1248 games: nothing is cut', async ({ page }) => {
        await openGame(page);
        const wins = [12, 148, 402, 389, 187, 48];
        const rest = { losses: 62, streak: 365, best: 412 };
        await put(page, 'token.stats.free.en', { version: 1, last: 'x', wins, ...rest });
        await icon(page).click();
        await expectNumbers(page, '1248 | 95% | 365 | 412 | 12 148 402 389 187 48');
        await expect(dialog(page).locator('dt')).toHaveText([
            'Games',
            'Wins',
            'Streak',
            'Best streak',
        ]);
        await expect(dialog(page)).toContainText('Free play, in English');
        await expect(dialog(page)).toContainText('Wins by number of guesses');
        await expect(close(page)).toHaveAccessibleName('Close');
        await expectNothingCut(page);
    });
});

test.describe('the approved sizes', () => {
    for (const [width, size] of [
        [320, 22],
        [374, 22],
        [375, 25],
    ] as const) {
        test(`a first win at ${String(width)} px: "100%" is far from the next number`, async ({
            page,
        }) => {
            await page.setViewportSize({ width, height: 568 });
            await open(page, STATES);
            await screenKey(page, 'Statistics after the first win').click();
            await expectNothingCut(page);
            const numbers = dialog(page).locator('dd');
            await expect(numbers).toHaveText(['1', '100%', '1', '1']);
            await expect(numbers.nth(1)).toHaveCSS('font-size', `${String(size)}px`);
            const gap = await numbers.nth(1).evaluate((one) => {
                const text = document.createRange();
                text.selectNodeContents(one);
                const next = one.closest('dl')?.querySelectorAll('dd')[2];
                return (next?.getBoundingClientRect().x ?? 0) - text.getBoundingClientRect().right;
            });
            expect(gap).toBeGreaterThanOrEqual(8);
        });
    }

    test('the digits of the rows are on one axis, only one in a circle', async ({ page }) => {
        await open(page, STATES);
        await screenKey(page, 'Statistics after a win').click();
        const rows = await dialog(page)
            .locator('li > span:nth-child(2)')
            .evaluateAll((all) =>
                all.map((one) => {
                    const text = document.createRange();
                    text.selectNodeContents(one);
                    const { left, right } = text.getBoundingClientRect();
                    const { color, backgroundColor, fontSize, fontWeight, borderRadius } =
                        getComputedStyle(one);
                    const circle = [color, backgroundColor, fontSize, fontWeight, borderRadius];
                    return { axis: (left + right) / 2, circle };
                })
            );
        for (const { axis } of rows) {
            expect(axis).toBeCloseTo(rows[0]?.axis ?? NaN, 0);
        }
        expect(rows.map(({ circle }) => circle[1])).toEqual(
            rows.map((_, index) => (index === 3 ? 'rgb(13, 117, 80)' : 'rgba(0, 0, 0, 0)'))
        );
        expect(rows[3]?.circle).toEqual([
            'rgb(255, 255, 255)',
            'rgb(13, 117, 80)',
            '14px',
            '800',
            '50%',
        ]);
    });

    // Measured in the mockup, after a win in 4 of 22 games: the sheet, the X, the first of the
    // four numbers, the title of the bars, and the first and
    // the largest bars, 5 px further to the right than there, after the circle of the largest.
    for (const [width, height, ...expected] of [
        [
            375,
            740,
            [0, 358.2, 375, 381.8],
            [325, 370.2, 44, 44],
            [16, 450.4, 82.8, 60],
            [16, 524.4, 343, 21.6],
            [41, 558, 26, 16],
            [41, 642, 260.7, 16],
            [11, 639, 22, 22],
        ],
        [
            1200,
            760,
            [380, 185.1, 440, 389.8],
            [762, 201.1, 44, 44],
            [404, 281.3, 95, 60],
            [404, 355.3, 392, 21.6],
            [429, 388.9, 26, 16],
            [429, 472.9, 297.9, 16],
            [399, 469.9, 22, 22],
        ],
    ] as const) {
        test(`at ${String(width)} x ${String(height)}`, async ({ page }) => {
            await page.setViewportSize({ width, height });
            await open(page, STATES);
            await screenKey(page, 'Statistics after a win').click();
            const bars = dialog(page).locator('li > [style]');
            const found = await Promise.all(
                [
                    sheet(page),
                    close(page),
                    dialog(page).locator('dl > div').first(),
                    dialog(page).locator('h3'),
                    bars.first(),
                    bars.nth(3),
                    highlighted(page).locator('span').nth(1),
                ].map(boxOf)
            );
            for (const [index, box] of expected.entries()) {
                const { x = 0, y = 0, width: wide = 0, height: high = 0 } = found[index] ?? {};
                for (const [side, value] of [x, y, wide, high].entries()) {
                    expect(
                        Math.abs(value - (box[side] ?? NaN)),
                        `${String(index)}, ${String(side)}: ${String(value)}`
                    ).toBeLessThanOrEqual(1);
                }
            }
        });
    }

    for (const [width, height] of [
        [320, 568],
        [375, 740],
        [740, 360],
        [768, 1024],
        [1200, 760],
    ] as const) {
        test(`1248 games at ${String(width)} x ${String(height)}: nothing is cut or overlaps`, async ({
            page,
        }) => {
            await page.setViewportSize({ width, height });
            await open(page, STATES);
            await screenKey(page, 'Statistics with large numbers').click();
            await expect(highlighted(page)).toHaveCount(1);
            const whole = await expectNothingCut(page);
            const games = await boxesOf(dialog(page).locator('li > span:last-child'));
            const bars = await boxesOf(dialog(page).locator('li > [style]'));
            for (const [index, bar] of bars.entries()) {
                expect(games[index]?.x).toBeCloseTo(bar.right + 8, 0);
                expect(games[index]?.right).toBeLessThanOrEqual(whole.right - 16);
            }
            // In proportion, between the pill of zero and 76% of the row.
            const row = (await boxOf(dialog(page).locator('li').first())).width;
            const wins = [12, 148, 402, 389, 187, 48];
            for (const [index, count] of wins.entries()) {
                expect(bars[index]?.width).toBeCloseTo(26 + (row * 0.76 - 26) * (count / 402), 0);
            }
        });
    }

    for (const colorScheme of ['dark', 'light'] as const) {
        test.describe(colorScheme, () => {
            test.use({ colorScheme });

            test('axe, and the colors of the bars', async ({ page }) => {
                await openDaily(page);
                await send(page, 'MILHO', 'LIMAO');
                await icon(page).click();
                expect(await axeViolations(page)).toEqual([]);
                const colors = await dialog(page)
                    .locator('li > [style]')
                    .evaluateAll((bars) => {
                        const probe = document.createElement('i');
                        document.body.append(probe);
                        const names = ['--dot', '--correct'].map((name) => {
                            probe.style.color = `var(${name})`;
                            return [getComputedStyle(probe).color, name];
                        });
                        const byColor = Object.fromEntries(names) as Record<string, string>;
                        return bars.map((bar) => byColor[getComputedStyle(bar).backgroundColor]);
                    });
                expect(colors).toEqual(['--dot', '--correct', '--dot', '--dot', '--dot', '--dot']);
            });
        });
    }
});
