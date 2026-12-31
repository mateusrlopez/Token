import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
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
    forgetGame,
    holdAnimations,
    inBrasilia,
    nextAnswer,
    open,
    openDaily,
    panel,
    pieces,
    reach,
    screenKey,
    send,
    tabTo,
    test,
    type,
} from './helpers';

test.use({ viewport: { width: 375, height: 740 }, colorScheme: 'light' });

const CHOICES = 'token.choices';
const ENTRIES = {
    pt: { daily: 'token.game.daily.pt', free: 'token.game.free.pt' },
    en: { daily: 'token.game.daily.en', free: 'token.game.free.en' },
};
/** The daily words of the date in which `openDaily` opens the page, and of the next one. */
const TODAY = dateOf('LIMÃO');
const POSITION = ANSWERS.indexOf('LIMÃO');
const IN_ENGLISH = ENGLISH_ANSWERS[POSITION] ?? '';
const TOMORROW_IN_ENGLISH = ENGLISH_ANSWERS[POSITION + 1] ?? '';
const TOMORROW = dateOf(ANSWERS[POSITION + 1] ?? '');
/** Six guesses, none of them that word. */
const LOSS = ['AUDIO', 'STONE', 'CRANE', 'PLANT', 'MELON', 'WORLD'];

/** The language button, in any language. */
const button = (page: Page) => page.locator('[aria-expanded]');
const menu = (page: Page) => page.getByRole('group', { name: /^(Idioma|Language)$/ });
const option = (page: Page, name: 'Português' | 'English') =>
    menu(page).getByRole('button', { name });
const html = (page: Page) => page.locator('html');
const title = (page: Page) => page.locator('main h2');
const note = (page: Page) => page.locator('main p');
const notice = (page: Page) => page.getByRole('dialog');
const daily = (page: Page) => page.getByRole('button', { name: /^(Palavra do dia|Daily word)$/ });
const free = (page: Page) => page.getByRole('button', { name: /^(Jogo livre|Free play)$/ });
const theme = (page: Page) => page.getByRole('button', { name: /^(Usar tema|Use .* theme)/ });
const label = (page: Page) => page.locator('header button > span[aria-hidden]');
const ready = (page: Page) => expect(page.locator('[data-current]')).toHaveCount(5);
const reload = (page: Page) => page.reload({ waitUntil: 'networkidle' });
const scrollOf = (page: Page) => page.evaluate(() => Math.round(window.scrollY));
const focusedTag = (page: Page) => page.evaluate(() => document.activeElement?.tagName);
const running = (page: Page) => page.evaluate(() => document.getAnimations().length);
const outlineOf = (page: Page, name: 'Português' | 'English') =>
    option(page, name).evaluate((one) => getComputedStyle(one).outlineStyle);

const stopAt = (page: Page, time: string, date = TODAY) =>
    page.clock.pauseAt(inBrasilia(`${date}T${time}`));

const entry = (page: Page, name: string) =>
    page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null') as unknown, name);
const put = (page: Page, name: string, value: unknown) =>
    page.evaluate(
        ([key, text]) => {
            localStorage.setItem(key, text);
        },
        [name, JSON.stringify(value)] as const
    );
const refuseWriting = (page: Page) =>
    page.evaluate(() => {
        Storage.prototype.setItem = () => {
            throw new DOMException('Full', 'QuotaExceededError');
        };
    });

/** The languages the browser prefers, from the next page on. */
const prefer = (page: Page, ...languages: string[]) =>
    page.addInitScript((list) => {
        Object.defineProperty(navigator, 'languages', { configurable: true, get: () => list });
    }, languages);

/** With the keyboard, so that nothing waits for the 500 ms in which touches are ignored. */
async function chooseNow(page: Page, name: 'Português' | 'English') {
    await tabTo(page, await nameOf(page));
    await page.keyboard.press('Enter');
    await expect(menu(page)).toBeVisible();
    if ((await option(page, name).getAttribute('aria-pressed')) === 'false') {
        await page.keyboard.press('ArrowDown');
    }
    await expect(option(page, name)).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(menu(page)).toHaveCount(0);
    // A letter would do the same.
    await page.evaluate(() => {
        (document.activeElement as HTMLElement).blur();
    });
}
/** Until the page answers to clicks again, after the menu closes. */
const later = (page: Page) => page.clock.runFor(500);
const nameOf = async (page: Page) => (await button(page).getAttribute('aria-label')) ?? '';

/** With clicks, so that nothing but the end panel may have the focus afterwards. */
async function chooseWithClicks(page: Page, name: 'Português' | 'English') {
    await later(page);
    await button(page).click();
    await option(page, name).click();
    await expect(menu(page)).toHaveCount(0);
}

/** With the keyboard, and waits for its words. */
async function choose(page: Page, name: 'Português' | 'English') {
    await chooseNow(page, name);
    await expect(page.locator('[data-loading="true"]')).toHaveCount(0);
}

/** How much of the text color is mixed in the language button: none, hovered or pressed. */
const colorOf = (page: Page) =>
    button(page).evaluate((one) => {
        const probe = document.createElement('i');
        document.body.append(probe);
        const found = ['0%', '8%', '15%'].find((part) => {
            probe.style.color = `color-mix(in srgb, var(--background), var(--text) ${part})`;
            return getComputedStyle(probe).color === mixed(one);
        });
        probe.remove();
        return found;

        /** In one form: at rest a browser gives `rgb()`, and a mix is `color()`. */
        function mixed(element: Element) {
            const other = document.createElement('i');
            document.body.append(other);
            other.style.color = `color-mix(in srgb, ${getComputedStyle(element).backgroundColor}, transparent 0%)`;
            const { color } = getComputedStyle(other);
            other.remove();
            return color;
        }
    });

/** Holds or refuses the lists of a language, and counts the requests. */
async function hold(page: Page, language: 'pt' | 'en') {
    let arrive: (how: 'arrives' | 'fails') => void = () => undefined;
    let answer = new Promise<'arrives' | 'fails'>((resolve) => {
        arrive = resolve;
    });
    const list = {
        requests: 0,
        arrive: () => {
            arrive('arrives');
        },
        fail: () => {
            arrive('fails');
            answer = new Promise((resolve) => {
                arrive = resolve;
            });
        },
    };
    await page.route(`**/${language}*.txt`, async (route) => {
        list.requests++;
        await ((await answer) === 'fails' ? route.abort() : route.continue());
    });
    return list;
}

test.describe('AC-PREF-02: before the player chooses', () => {
    for (const [languages, lang, code] of [
        [['fr', 'pt-PT', 'en'], 'pt-BR', 'PT'],
        [['fr'], 'en', 'EN'],
        [['en-GB', 'pt'], 'en', 'EN'],
        [[], 'en', 'EN'],
    ] as const) {
        test(`a browser that prefers "${languages.join()}": ${lang}`, async ({ page }) => {
            await prefer(page, ...languages);
            await open(page, './');
            await expect(html(page)).toHaveAttribute('lang', lang);
            await expect(button(page)).toHaveText(code);
            await ready(page);
            expect(await entry(page, CHOICES)).toBeNull();
            expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([
                ENTRIES[code === 'PT' ? 'pt' : 'en'].daily,
            ]);
        });
    }

    test('it follows the browser, also after a theme and a mode, until the choice', async ({
        page,
    }) => {
        await open(page, './');
        await theme(page).click();
        await free(page).click();
        await prefer(page, 'en');
        await reload(page);
        await expect(html(page)).toHaveAttribute('lang', 'en');
        await expect(theme(page)).toHaveAccessibleName('Use light theme');
        await expect(free(page)).toHaveAttribute('aria-pressed', 'true');

        // The current one, which only closes the menu.
        await choose(page, 'English');
        expect(await entry(page, CHOICES)).toEqual({
            version: 1,
            language: 'en',
            theme: 'dark',
            mode: 'free',
        });
        await prefer(page, 'pt-BR');
        await reload(page);
        await expect(html(page)).toHaveAttribute('lang', 'en');
    });

    test('the choices of slice 08 are kept, in the language of the browser', async ({ page }) => {
        await openDaily(page);
        const game = { answer: 'SABIÁ', guesses: ['ÁUDIO'], gaveUp: false };
        await put(page, ENTRIES.pt.free, { version: 1, id: 'one', game });
        await put(page, CHOICES, { version: 1, theme: 'dark', mode: 'free' });
        await reload(page);
        await expect(html(page)).toHaveAttribute('lang', 'pt-BR');
        await expect(theme(page)).toHaveAccessibleName('Usar tema claro');
        await expectBoard(page, 'ÁUDIO');
        expect(await entry(page, CHOICES)).toEqual({ version: 1, theme: 'dark', mode: 'free' });
        expect(await entry(page, ENTRIES.pt.free)).toEqual({ version: 1, id: 'one', game });
    });
});

test.describe('AC-PREF-01 and AC-PREF-04: the choice', () => {
    test('changes the words and every text, and survives a reload', async ({ page }) => {
        await openDaily(page);
        await choose(page, 'English');
        await expect(html(page)).toHaveAttribute('lang', 'en');
        await expect(button(page)).toHaveText('EN');
        const names = () =>
            page
                .getByRole('button')
                .evaluateAll((all) => all.map((one) => one.ariaLabel ?? one.textContent));
        const letters = (row: string) => Array.from(row);
        expect(await names()).toEqual([
            'Language: EN, English',
            'Use dark theme',
            'Statistics',
            'How to play',
            'Daily word',
            'Free play',
            'Give up',
            ...letters('QWERTYUIOPASDFGHJKL'),
            'Enter',
            ...letters('ZXCVBNM'),
            'Delete letter',
        ]);
        // A word of only one of the lists.
        await send(page, 'MILHO');
        await expect(screenKey(page, 'That word is not in the list')).toBeVisible();
        await reload(page);
        await expect(button(page)).toHaveText('EN');
        await send(page, 'STONE');
        await expectBoard(page, 'STONE');
        expect(await entry(page, CHOICES)).toEqual({ version: 1, language: 'en' });
        await choose(page, 'Português');
        await expect(html(page)).toHaveAttribute('lang', 'pt-BR');
        await expect(button(page)).toHaveAccessibleName('Idioma: PT, português');
        expect(await entry(page, CHOICES)).toEqual({ version: 1, language: 'pt' });
    });

    test('AC-DATA-02: four slots with letters typed, going around them, then a reload', async ({
        page,
    }) => {
        await openDaily(page);
        await send(page, 'MILHO');
        await type(page, 'LI');
        await nextAnswer(page, 'SABIÁ', 'LIMÃO');
        await free(page).click();
        await expectBoard(page);
        await send(page, 'AUDIO');
        await type(page, 'CAMP');
        await nextAnswer(page, 'LEMON', IN_ENGLISH, ENGLISH_ANSWERS);
        await choose(page, 'English');
        await expectBoard(page);
        await send(page, 'MELON');
        await type(page, 'LEM');
        await later(page);
        await daily(page).click();
        await expectBoard(page);
        await send(page, 'STONE');
        await type(page, 'W');

        await choose(page, 'Português');
        await expectBoard(page, 'MILHO', 'LI');
        await expect(screenKey(page, 'I')).toHaveAttribute('data-mark', 'correct');
        await later(page);
        await free(page).click();
        await expectBoard(page, 'ÁUDIO', 'CAMP');
        await choose(page, 'English');
        await expectBoard(page, 'MELON', 'LEM');
        await later(page);
        await daily(page).click();
        await expectBoard(page, 'STONE', 'W');
        await expect(screenKey(page, 'I')).not.toHaveAttribute('data-mark');

        await reload(page);
        await expect(button(page)).toHaveText('EN');
        await expectBoard(page, 'STONE');
        await free(page).click();
        await expectBoard(page, 'MELON');
        await choose(page, 'Português');
        await expectBoard(page, 'ÁUDIO');
        await later(page);
        await daily(page).click();
        await expectBoard(page, 'MILHO');
        expect(await entry(page, ENTRIES.en.free)).toMatchObject({ game: { answer: 'LEMON' } });
    });

    test('the message leaves with its language, and does not come back', async ({ page }) => {
        await openDaily(page);
        await stopAt(page, '13:00:00');
        await page.keyboard.press('Enter');
        await expect(screenKey(page, 'Faltam letras')).toBeVisible();
        await choose(page, 'English');
        await expect(screenKey(page, 'Not enough letters')).toHaveCount(0);
        await expect(screenKey(page, 'Faltam letras')).toHaveCount(0);
        await choose(page, 'Português');
        await expect(screenKey(page, 'Faltam letras')).toHaveCount(0);
    });
});

test.describe('a list that takes long', () => {
    test('the texts change at once, and the language is saved only when it arrives', async ({
        page,
    }) => {
        const english = await hold(page, 'en');
        await openDaily(page);
        await send(page, 'MILHO');
        await type(page, 'LI');
        await chooseNow(page, 'English');
        await expect(html(page)).toHaveAttribute('lang', 'en');
        await expect(button(page)).toHaveText('EN');
        await expect(daily(page)).toHaveText('Daily word');
        await expectBoard(page);
        await expect(page.locator('[data-loading="true"]')).toHaveCount(1);
        await expect(screenKey(page, 'A')).toBeDisabled();
        await expect(page.locator('[data-current]')).toHaveCount(0);
        await type(page, 'AB');
        await expectBoard(page);
        expect(await entry(page, CHOICES)).toBeNull();

        await later(page);
        await free(page).click();
        await expect(free(page)).toHaveAttribute('aria-pressed', 'true');
        await theme(page).click();
        expect(await entry(page, CHOICES)).toEqual({ version: 1, theme: 'dark', mode: 'free' });
        await daily(page).click();
        english.arrive();
        await ready(page);
        expect(await entry(page, CHOICES)).toEqual({
            version: 1,
            language: 'en',
            theme: 'dark',
            mode: 'daily',
        });
        expect(await entry(page, ENTRIES.en.daily)).toMatchObject({
            date: TODAY,
            game: { answer: IN_ENGLISH },
        });
        // Never shown.
        expect(await entry(page, ENTRIES.en.free)).toBeNull();
        expect(english.requests).toBe(1);
    });

    test('a reload before it arrives: the language of before, with the theme and mode', async ({
        page,
    }) => {
        await openDaily(page);
        await chooseNow(page, 'Português');
        const english = await hold(page, 'en');
        await chooseNow(page, 'English');
        await later(page);
        await theme(page).click();
        await free(page).click();
        const before = { version: 1, language: 'pt', theme: 'dark', mode: 'free' };
        expect(await entry(page, CHOICES)).toEqual(before);
        expect(english.requests).toBe(1);
        await reload(page);
        await expect(html(page)).toHaveAttribute('lang', 'pt-BR');
        await ready(page);
        expect(await entry(page, CHOICES)).toEqual(before);
        expect(await entry(page, ENTRIES.en.free)).toBeNull();
    });

    test('Portuguese, English and Portuguese again before it arrives', async ({ page }) => {
        const english = await hold(page, 'en');
        await openDaily(page);
        await send(page, 'MILHO');
        await chooseNow(page, 'English');
        await chooseNow(page, 'Português');
        expect(await entry(page, CHOICES)).toEqual({ version: 1, language: 'pt' });
        await chooseNow(page, 'English');
        await chooseNow(page, 'Português');
        const arrived = page.waitForEvent('requestfinished', (one) => one.url().includes('/en'));
        english.arrive();
        await arrived;
        await page.waitForTimeout(200);
        await expectBoard(page, 'MILHO');
        expect(await entry(page, CHOICES)).toEqual({ version: 1, language: 'pt' });
        expect(await entry(page, ENTRIES.en.daily)).toBeNull();
        expect(english.requests).toBe(1);
        await chooseNow(page, 'English');
        await ready(page);
        expect(english.requests).toBe(1);
    });

    test('another language chosen while the first one loads', async ({ page }) => {
        const portuguese = await hold(page, 'pt');
        await page.goto('./');
        await expect(screenKey(page, 'A')).toBeDisabled();
        await chooseNow(page, 'English');
        await ready(page);
        await type(page, 'ST');
        const arrived = page.waitForEvent('requestfinished', (one) => one.url().includes('/pt'));
        portuguese.arrive();
        await arrived;
        await page.waitForTimeout(200);
        await expectBoard(page, 'ST');
        expect(await entry(page, ENTRIES.pt.daily)).toBeNull();
        expect(await entry(page, CHOICES)).toEqual({ version: 1, language: 'en' });
        await chooseNow(page, 'Português');
        await ready(page);
        expect(portuguese.requests).toBe(1);
    });

    test('the current one chosen while it loads is saved when it arrives', async ({ page }) => {
        const portuguese = await hold(page, 'pt');
        await page.goto('./');
        await chooseNow(page, 'Português');
        expect(await entry(page, CHOICES)).toBeNull();
        expect(portuguese.requests).toBe(1);
        portuguese.arrive();
        await ready(page);
        expect(await entry(page, CHOICES)).toEqual({ version: 1, language: 'pt' });
    });

    test('it arrives with a finished game, and the wider switch ignores presses for 500 ms', async ({
        page,
    }) => {
        const english = await hold(page, 'en');
        await openDaily(page);
        const game = { answer: IN_ENGLISH, guesses: [IN_ENGLISH], gaveUp: false };
        await put(page, ENTRIES.en.daily, { version: 1, id: 'one', date: TODAY, game });
        await stopAt(page, '18:00:00');
        await chooseNow(page, 'English');
        await expect(screenKey(page, 'Give up')).toBeDisabled();
        const { width } = await boxOf(free(page));
        // The menu that closed no longer ignores anything.
        await later(page);
        english.arrive();
        await expect(panel(page)).toBeVisible();
        await expect(screenKey(page, 'Give up')).toHaveCount(0);
        expect((await boxOf(free(page))).width).toBeGreaterThan(width);

        for (const time of [0, 400]) {
            await page.clock.runFor(time);
            await free(page).click();
            await page.waitForTimeout(50);
            await expect(daily(page)).toHaveAttribute('aria-pressed', 'true');
        }
        await page.clock.runFor(100);
        await free(page).click();
        await expect(free(page)).toHaveAttribute('aria-pressed', 'true');
    });
});

test.describe('a list that fails', () => {
    test('nothing is saved, going back shows the game, and choosing it asks again', async ({
        page,
    }) => {
        const english = await hold(page, 'en');
        await openDaily(page);
        await send(page, 'MILHO');
        await type(page, 'LI');
        const failed = () => page.waitForEvent('requestfailed', (one) => one.url().includes('/en'));
        let failure = failed();
        await chooseNow(page, 'English');
        english.fail();
        await failure;
        await page.waitForTimeout(100);
        await expect(html(page)).toHaveAttribute('lang', 'en');
        await expectBoard(page);
        await expect(screenKey(page, 'A')).toBeDisabled();
        expect(await entry(page, CHOICES)).toBeNull();
        expect(english.requests).toBe(1);

        // Again, though it is the current one.
        failure = failed();
        await chooseNow(page, 'English');
        await expect.poll(() => english.requests).toBe(2);
        english.fail();
        await failure;
        await page.waitForTimeout(100);

        await chooseNow(page, 'Português');
        await expectBoard(page, 'MILHO', 'LI');
        expect(await entry(page, CHOICES)).toEqual({ version: 1, language: 'pt' });
        await chooseNow(page, 'English');
        await expect.poll(() => english.requests).toBe(3);
        english.arrive();
        await ready(page);
        expect(await entry(page, CHOICES)).toEqual({ version: 1, language: 'en' });
    });
});

test.describe('the menu with the mouse', () => {
    test('a double click on the button leaves it open, and the button closes it later', async ({
        page,
    }) => {
        await openDaily(page);
        await stopAt(page, '18:00:00');
        await button(page).dblclick();
        await expect(menu(page)).toBeVisible();
        await expect(button(page)).toHaveAttribute('aria-expanded', 'true');
        // Pressed too early, and released later.
        await page.clock.runFor(499);
        await page.mouse.down();
        await expect(html(page)).toHaveAttribute('data-ignored-press');
        await page.clock.runFor(200);
        await page.mouse.up();
        await expect(menu(page)).toBeVisible();
        await button(page).click();
        await expect(menu(page)).toHaveCount(0);
        await expect(button(page)).toHaveAttribute('aria-expanded', 'false');
        // The whole page, the button included.
        await button(page).click();
        await expect(menu(page)).toHaveCount(0);
        await page.clock.runFor(500);
        await button(page).click();
        await expect(menu(page)).toBeVisible();
    });

    test('a double click on an option chooses one language, and presses nothing', async ({
        page,
    }) => {
        // On its side the option is over the mode, and beside the board.
        await page.setViewportSize({ width: 375, height: 568 });
        await openDaily(page);
        await stopAt(page, '18:00:00');
        await button(page).click();
        // The options answer at once.
        const { x, y, width, height } = await boxOf(option(page, 'Português'));
        await page.mouse.dblclick(x + width / 2, y + height / 2);
        await expect(menu(page)).toHaveCount(0);
        await expect(daily(page)).toHaveAttribute('aria-pressed', 'true');
        await page.clock.runFor(500);
        // What was under it.
        await page.mouse.click(x + width / 2, y + height / 2);
        await expect(free(page)).toHaveAttribute('aria-pressed', 'true');
        await button(page).click();
        await option(page, 'English').dblclick();
        await expect(html(page)).toHaveAttribute('lang', 'en');
        await expect(menu(page)).toHaveCount(0);
        await ready(page);
        expect(await entry(page, CHOICES)).toEqual({ version: 1, language: 'en', mode: 'free' });
    });

    const expectChoice = async (page: Page) => {
        expect(await entry(page, CHOICES)).not.toBeNull();
    };

    for (const { where, control, then } of [
        {
            where: 'a key',
            control: (page: Page) => screenKey(page, 'Q'),
            then: async (page: Page) => {
                await expectBoard(page, 'Q');
            },
        },
        { where: 'the mode', control: free, then: expectChoice },
        { where: 'the theme', control: theme, then: expectChoice },
    ]) {
        test(`a press on ${where} only closes it, also when released later`, async ({ page }) => {
            // Where the menu does not cover the mode.
            await page.setViewportSize({ width: 1200, height: 760 });
            await openDaily(page);
            await stopAt(page, '18:00:00');
            for (const held of [0, 800]) {
                await button(page).click();
                await expect(menu(page)).toBeVisible();
                await control(page).hover();
                await page.mouse.down();
                // As soon as it begins.
                await expect(menu(page)).toHaveCount(0);
                await expect(html(page)).toHaveAttribute('data-ignored-press');
                await page.clock.runFor(held);
                await page.mouse.up();
                await page.waitForTimeout(100);
                await page.clock.runFor(500);
            }
            await expectBoard(page);
            await expect(daily(page)).toHaveAttribute('aria-pressed', 'true');
            expect(await entry(page, CHOICES)).toBeNull();
            // The next one is as always.
            await control(page).click();
            await then(page);
        });
    }

    test('a press on the button of the end panel only closes it', async ({ page }) => {
        await openDaily(page);
        await nextAnswer(page, 'SABIÁ', 'LIMÃO');
        await free(page).click();
        await send(page, 'SABIA');
        await stopAt(page, '18:00:00');
        await button(page).click();
        await screenKey(page, 'Jogar de novo').click();
        await expect(menu(page)).toHaveCount(0);
        await page.clock.runFor(500);
        await expectBoard(page, 'SABIÁ');
        // It answers later, and not in the first 500 ms.
        await screenKey(page, 'Jogar de novo').click();
        await expectBoard(page);
    });

    test('a press begun inside and released outside does nothing', async ({ page }) => {
        await openDaily(page);
        await stopAt(page, '18:00:00');
        await button(page).click();
        await option(page, 'English').hover();
        await page.mouse.down();
        await screenKey(page, 'Q').hover();
        await page.mouse.up();
        await expect(menu(page)).toBeVisible();
        await option(page, 'English').hover();
        await page.mouse.down();
        await option(page, 'Português').hover();
        await page.mouse.up();
        await expect(menu(page)).toBeVisible();
        // The space around the options.
        const { x, y } = await boxOf(menu(page));
        await page.mouse.click(x + 5, y + 55);
        await expect(menu(page)).toBeVisible();
        await expect(option(page, 'Português')).toBeFocused();
        await expect(html(page)).toHaveAttribute('lang', 'pt-BR');
        await expectBoard(page);
    });

    test('a press going on when the keyboard opens it does not count', async ({ page }) => {
        await openDaily(page);
        await tabTo(page, 'Usar tema escuro');
        await theme(page).hover();
        await page.mouse.down();
        await tabTo(page, 'Idioma: PT, português', 'Shift+Tab');
        await page.keyboard.press('Enter');
        await expect(menu(page)).toBeVisible();
        await page.mouse.up();
        await page.waitForTimeout(100);
        await expect(theme(page)).toHaveAccessibleName('Usar tema escuro');
        await expect(menu(page)).toBeVisible();
    });

    test('the label shows again only when the pointer or the focus arrives', async ({ page }) => {
        await openDaily(page);
        await stopAt(page, '18:00:00');
        await button(page).hover();
        await page.clock.runFor(400);
        await expect(label(page)).toHaveText('Idioma: PT, português');
        await button(page).click();
        await expect(label(page)).toHaveCount(0);
        await page.clock.runFor(1000);
        await expect(label(page)).toHaveCount(0);
        // Also when the pointer comes again while it is open.
        await option(page, 'English').hover();
        await button(page).hover();
        await page.clock.runFor(1000);
        await expect(label(page)).toHaveCount(0);
        await button(page).click();
        await expect(menu(page)).toHaveCount(0);
        await page.clock.runFor(1000);
        await expect(label(page)).toHaveCount(0);
        await page.mouse.move(0, 0);
        await button(page).hover();
        await page.clock.runFor(400);
        await expect(label(page)).toHaveCount(1);
        await page.mouse.move(0, 0);
        await expect(label(page)).toHaveCount(0);

        // The focus given back does not count.
        await tabTo(page, 'Idioma: PT, português');
        await page.keyboard.press('Enter');
        await page.keyboard.press('Escape');
        await expect(button(page)).toBeFocused();
        await page.clock.runFor(1000);
        await expect(label(page)).toHaveCount(0);
        await page.keyboard.press('Tab');
        await page.keyboard.press('Shift+Tab');
        await page.clock.runFor(400);
        await expect(label(page)).toHaveText('Idioma: PT, português');
    });
});

test('while the menu is open no button shows its label, and later only on arrival', async ({
    page,
}) => {
    await page.setViewportSize({ width: 1200, height: 760 });
    await openDaily(page);
    await stopAt(page, '18:00:00');
    const others = [theme(page), screenKey(page, 'Estatísticas'), screenKey(page, 'Como jogar')];
    for (const other of others) {
        // Already there when the menu opens.
        await tabTo(page, 'Idioma: PT, português');
        await other.hover();
        await page.clock.runFor(400);
        await expect(label(page)).toHaveCount(1);
        await page.keyboard.press('Enter');
        await expect(menu(page)).toBeVisible();
        await expect(label(page)).toHaveCount(0);
        // The pointer and the focus arrive while it is open.
        await page.mouse.move(0, 0);
        await other.hover();
        await other.focus();
        await page.clock.runFor(1000);
        await expect(label(page)).toHaveCount(0);
        await page.keyboard.press('Escape');
        await expect(menu(page)).toHaveCount(0);
        await page.clock.runFor(1000);
        await expect(label(page)).toHaveCount(0);
        await page.mouse.move(0, 0);
        await other.hover();
        await page.clock.runFor(400);
        await expect(label(page)).toHaveCount(1);
        await page.mouse.move(0, 0);
        await expect(label(page)).toHaveCount(0);
    }
});

test.describe('the menu with the keyboard', () => {
    test('opened with a click and closed with Esc, Enter sends the guess', async ({ page }) => {
        await openDaily(page);
        await type(page, 'MILHO');
        await button(page).click();
        await expect(option(page, 'Português')).toBeFocused();
        expect(await outlineOf(page, 'Português')).toBe('none');
        await page.keyboard.press('Escape');
        await expect(menu(page)).toHaveCount(0);
        await page.keyboard.press('Enter');
        await expectBoard(page, 'MILHO');
        await ready(page);
        await expect(menu(page)).toHaveCount(0);
    });

    test('opened with the keyboard and closed with a press outside, Enter sends it', async ({
        page,
    }) => {
        await openDaily(page);
        await type(page, 'MILHO');
        await tabTo(page, 'Idioma: PT, português');
        await page.keyboard.press('Enter');
        await expect(option(page, 'Português')).toBeFocused();
        expect(await outlineOf(page, 'Português')).toBe('solid');
        await screenKey(page, 'Q').click();
        await expect(menu(page)).toHaveCount(0);
        await page.keyboard.press('Enter');
        await expect(menu(page)).toHaveCount(0);
        await ready(page);
        await expectBoard(page, 'MILHO');
    });

    for (const key of ['Enter', 'Space'] as const) {
        test(`${key} held on the button opens it, and it stays open`, async ({ page }) => {
            await openDaily(page);
            await tabTo(page, 'Idioma: PT, português');
            for (let time = 0; time < 5; time++) {
                await page.keyboard.down(key);
                await expect(menu(page)).toBeVisible();
            }
            await page.keyboard.up(key);
            await page.waitForTimeout(100);
            await expect(menu(page)).toBeVisible();
            await page.keyboard.press('ArrowUp');
            // At once, and only once.
            for (let time = 0; time < 5; time++) {
                await page.keyboard.down(key);
            }
            await page.keyboard.up(key);
            await expect(menu(page)).toHaveCount(0);
            await expect(html(page)).toHaveAttribute('lang', 'en');
            await expect(button(page)).toBeFocused();
            await page.waitForTimeout(100);
            await expect(menu(page)).toHaveCount(0);
        });
    }

    test('Tab and the arrows go around, and no other key reaches the game', async ({ page }) => {
        await openDaily(page);
        await type(page, 'LI');
        await button(page).click();
        for (const [key, name] of [
            ['Tab', 'English'],
            ['Tab', 'Português'],
            ['Shift+Tab', 'English'],
            ['ArrowDown', 'Português'],
            ['ArrowDown', 'English'],
            ['ArrowUp', 'Português'],
            ['ArrowUp', 'English'],
        ] as const) {
            await page.keyboard.press(key);
            await expect(option(page, name)).toBeFocused();
            expect(await outlineOf(page, name)).toBe('solid');
        }
        await type(page, 'MA');
        await page.keyboard.press('Backspace');
        await expect(option(page, 'English')).toBeFocused();
        await expectBoard(page, 'LI');
        await page.keyboard.press('Escape');
        await type(page, 'M');
        await expectBoard(page, 'LIM');
    });

    test('a combination and the function keys are for the browser', async ({ page }) => {
        await openDaily(page);
        await button(page).click();
        await page.keyboard.press('ArrowDown');
        await page.evaluate(() => {
            const kept: string[] = [];
            window.addEventListener('keydown', (event) => {
                if (!event.defaultPrevented) {
                    kept.push(event.key);
                }
                // So that the browser does none of them here.
                event.preventDefault();
                document.title = kept.join();
            });
        });
        for (const key of ['Control+ArrowDown', 'Alt+ArrowUp', 'Control+k', 'F5', 'F1']) {
            await page.keyboard.press(key);
        }
        await expect(page).toHaveTitle('Control,ArrowDown,Alt,ArrowUp,Control,k,F5,F1');
        await page.keyboard.press('Control+Enter');
        await expect(option(page, 'English')).toBeFocused();
        await expect(html(page)).toHaveAttribute('lang', 'pt-BR');
    });

    test('the physical Backspace goes on deleting in the same game', async ({ page }) => {
        await openDaily(page);
        await type(page, 'LIMPO');
        await button(page).click();
        await page.keyboard.down('Backspace');
        await page.keyboard.down('Backspace');
        await expectBoard(page, 'LIMPO');
        await screenKey(page, 'Q').click();
        await page.keyboard.down('Backspace');
        await expectBoard(page, 'LIMP');
        await page.keyboard.down('Backspace');
        await expectBoard(page, 'LIM');
    });

    test('and never in the game of another language', async ({ page }) => {
        await openDaily(page);
        await choose(page, 'English');
        await ready(page);
        await type(page, 'STONE');
        await choose(page, 'Português');
        await type(page, 'LIMPO');
        await later(page);
        await page.keyboard.down('Backspace');
        await button(page).click();
        await page.keyboard.down('Backspace');
        await option(page, 'English').click();
        await expectBoard(page, 'STONE');
        await page.keyboard.down('Backspace');
        await page.keyboard.down('Backspace');
        await expectBoard(page, 'STONE');
        await page.keyboard.up('Backspace');
        await page.keyboard.down('Backspace');
        await expectBoard(page, 'STON');
    });

    for (const key of ['Q', 'Apagar letra']) {
        test(`"${key}" held on the screen is cancelled when it opens`, async ({ page }) => {
            await openDaily(page);
            await type(page, 'LI');
            await tabTo(page, 'Idioma: PT, português');
            await stopAt(page, '18:00:00');
            await screenKey(page, key).hover();
            await page.mouse.down();
            await expect(screenKey(page, key)).toHaveAttribute('data-pressed', 'true');
            // The press took the focus from the button.
            await tabTo(page, 'Idioma: PT, português', 'Shift+Tab');
            await page.keyboard.press('Enter');
            await expect(screenKey(page, key)).toHaveAttribute('data-pressed', 'false');
            await page.clock.runFor(1000);
            await page.keyboard.press('ArrowDown');
            await page.keyboard.press('Enter');
            await ready(page);
            await page.clock.runFor(1000);
            await page.mouse.up();
            await page.waitForTimeout(100);
            await expectBoard(page);
            await choose(page, 'Português');
            await expectBoard(page, 'LI');
        });
    }
});

test.describe('opened with something else going on', () => {
    test.use({ reducedMotion: 'no-preference' });

    async function sendHeld(page: Page, ...words: string[]) {
        for (const word of words) {
            await finish(page);
            await type(page, word);
            await finish(page);
            await page.keyboard.press('Enter');
        }
    }

    test('a hop, a shake and a reveal end at once', async ({ page }) => {
        await holdAnimations(page);
        await openDaily(page);
        await type(page, 'L');
        await page.keyboard.press('Enter');
        expect(await running(page)).toBe(2);
        await button(page).click();
        await expect(menu(page)).toBeVisible();
        expect(await running(page)).toBe(0);
        await page.keyboard.press('Escape');
        expect(await running(page)).toBe(0);
        await page.keyboard.press('Backspace');
        await sendHeld(page, 'MILHO');
        await reach(page, 500);
        await later(page);
        await button(page).click();
        await expect(menu(page)).toBeVisible();
        expect(await running(page)).toBe(0);
        await expectBoard(page, 'MILHO');
        await expect(pieces(page).nth(4)).toHaveAttribute('data-state', 'correct');
        await expect(screenKey(page, 'I')).toHaveAttribute('data-mark', 'correct');
        await page.keyboard.press('Escape');
        expect(await running(page)).toBe(0);
        await sendHeld(page, 'LIMPO');
        expect(await running(page)).toBe(10);
    });

    for (const [end, words, text] of [
        ['a win', ['LIMAO'], 'Você acertou em 1 tentativa'],
        ['a loss', ['AUDIO', 'MILHO', 'LIMPO', 'LENCO', 'LINHO', 'LIMBO'], 'A palavra era LIMÃO'],
    ] as const) {
        for (const how of ['the keyboard', 'a click'] as const) {
            test(`the reveal of ${end}, with ${how}: then the panel takes the focus`, async ({
                page,
            }) => {
                await page.setViewportSize({ width: 740, height: 360 });
                await holdAnimations(page);
                await openDaily(page);
                await sendHeld(page, ...words);
                await page.evaluate(() => {
                    window.scrollTo(0, 0);
                });
                if (how === 'the keyboard') {
                    await tabTo(page, 'Idioma: PT, português');
                    await page.keyboard.press('Enter');
                } else {
                    await button(page).click();
                }
                await expect(title(page)).toHaveText(text);
                expect(await running(page)).toBe(0);
                await expect(option(page, 'Português')).toBeFocused();
                await page.waitForTimeout(100);
                expect(await scrollOf(page)).toBe(0);
                if (how === 'the keyboard') {
                    await page.keyboard.press('Escape');
                } else {
                    await page.mouse.click(100, 200);
                }
                await expect(menu(page)).toHaveCount(0);
                await expect(title(page)).toBeFocused();
                expect(await scrollOf(page)).toBeGreaterThan(0);
                const { bottom } = await boxOf(panel(page));
                expect(bottom).toBeLessThanOrEqual(350.5);
            });
        }

        test(`the reveal of ${end}, and another language: neither, also coming back`, async ({
            page,
        }) => {
            await page.setViewportSize({ width: 740, height: 360 });
            await holdAnimations(page);
            await openDaily(page);
            await sendHeld(page, ...words);
            await chooseWithClicks(page, 'English');
            await ready(page);
            expect(await focusedTag(page)).toBe('BODY');
            expect(await scrollOf(page)).toBe(0);
            await chooseWithClicks(page, 'Português');
            await expect(title(page)).toHaveText(text);
            await page.waitForTimeout(100);
            expect(await focusedTag(page)).toBe('BODY');
            expect(await scrollOf(page)).toBe(0);
        });
    }

    for (const chosen of ['Português', 'English'] as const) {
        test(`saving refused during a reveal: the notice comes later, in ${chosen}`, async ({
            page,
        }) => {
            await holdAnimations(page);
            await openDaily(page);
            await choose(page, 'English');
            await choose(page, 'Português');
            await later(page);
            await refuseWriting(page);
            await sendHeld(page, 'MILHO');
            await button(page).click();
            await expect(menu(page)).toBeVisible();
            await page.waitForTimeout(100);
            await expect(notice(page)).toHaveCount(0);
            if (chosen === 'English') {
                await page.keyboard.press('ArrowDown');
            }
            await page.keyboard.press('Enter');
            await expect(menu(page)).toHaveCount(0);
            await expect(notice(page).getByRole('heading')).toHaveText(
                chosen === 'English'
                    ? 'Your progress cannot be saved'
                    : 'Não é possível salvar seu progresso'
            );
            await expect(
                screenKey(page, chosen === 'English' ? 'Got it' : 'Entendi')
            ).toBeFocused();
        });
    }
});

test('a finished game that arrives under the menu shows its panel when it closes', async ({
    page,
}) => {
    await page.setViewportSize({ width: 740, height: 360 });
    await openDaily(page);
    await send(page, 'LIMAO');
    const portuguese = await hold(page, 'pt');
    await page.reload();
    await button(page).click();
    portuguese.arrive();
    await expect(title(page)).toHaveText('Você acertou em 1 tentativa');
    expect(await scrollOf(page)).toBe(0);
    await page.keyboard.press('Escape');
    await expect.poll(() => scrollOf(page)).toBeGreaterThan(0);
    await expect(title(page)).not.toBeFocused();
});

test('on a phone on its side, another language takes the page to its top', async ({ page }) => {
    await page.setViewportSize({ width: 740, height: 360 });
    await openDaily(page);
    await page.evaluate(() => {
        window.scrollTo(0, 6);
    });
    // By its place, because a click on an element may move the page.
    const clickOn = async (control: Locator) => {
        const { x, y } = await boxOf(control);
        await page.mouse.click(x + 22, y + 22);
    };
    await clickOn(button(page));
    await clickOn(option(page, 'Português'));
    await expect(menu(page)).toHaveCount(0);
    expect(await scrollOf(page)).toBe(6);
    await later(page);
    await clickOn(button(page));
    await clickOn(option(page, 'English'));
    await expect(html(page)).toHaveAttribute('lang', 'en');
    expect(await scrollOf(page)).toBe(0);
});

test.describe('the wheel where the page does not scroll', () => {
    test.beforeEach(async ({ page }) => {
        await openDaily(page);
        await type(page, 'LI');
        await tabTo(page, 'Idioma: PT, português');
        await page.keyboard.press('Enter');
        await page.mouse.move(100, 300);
        await page.mouse.wheel(0, 90);
        await page.waitForTimeout(200);
    });

    test('leaves the menu open, with its focus', async ({ page }) => {
        await expect(menu(page)).toBeVisible();
        await expect(option(page, 'Português')).toBeFocused();
        expect(await scrollOf(page)).toBe(0);
        await page.keyboard.press('Escape');
        await expect(menu(page)).toHaveCount(0);
        await expect(button(page)).toBeFocused();
    });

    test('then a press outside closes it, and Enter is for the game', async ({ page }) => {
        await page.mouse.click(100, 300);
        await expect(menu(page)).toHaveCount(0);
        expect(await focusedTag(page)).toBe('BODY');
        await type(page, 'MAO');
        await page.keyboard.press('Enter');
        await expect(title(page)).toHaveText('Você acertou em 1 tentativa');
        await expect(menu(page)).toHaveCount(0);
    });
});

test.describe('the page scrolls with the menu open', () => {
    test.beforeEach(async ({ page }) => {
        await page.setViewportSize({ width: 740, height: 360 });
        await openDaily(page);
        await type(page, 'LI');
    });

    const turnWheel = async (page: Page) => {
        await page.mouse.move(100, 200);
        await page.mouse.wheel(0, 90);
    };
    const openWithKeyboard = async (page: Page) => {
        await tabTo(page, 'Idioma: PT, português');
        await page.keyboard.press('Enter');
        await expect(menu(page)).toBeVisible();
    };
    const expectNothingChosen = async (page: Page) => {
        await expect(menu(page)).toHaveCount(0);
        await expect(html(page)).toHaveAttribute('lang', 'pt-BR');
        expect(await entry(page, CHOICES)).toBeNull();
        await expectBoard(page, 'LI');
    };

    test('the wheel closes it, and the focus returns without moving the page', async ({ page }) => {
        await openWithKeyboard(page);
        await page.keyboard.press('ArrowDown');
        await turnWheel(page);
        await expectNothingChosen(page);
        await expect.poll(() => scrollOf(page)).toBe(90);
        await expect(button(page)).toBeFocused();

        // A press before the wheel, on the space around the options, is not what closed it.
        await page.evaluate(() => {
            window.scrollTo(0, 0);
        });
        await later(page);
        await page.keyboard.press('Enter');
        const { x, y } = await boxOf(menu(page));
        await page.mouse.click(x + 5, y + 55);
        await turnWheel(page);
        await expectNothingChosen(page);
        await expect(button(page)).toBeFocused();
    });

    test('opened with a click, the wheel closes it, and Enter is for the game', async ({
        page,
    }) => {
        await button(page).click();
        await turnWheel(page);
        await expectNothingChosen(page);
        expect(await focusedTag(page)).toBe('BODY');
        // As after any closing.
        await page.evaluate(() => {
            window.scrollTo(0, 0);
        });
        await theme(page).click();
        expect(await entry(page, CHOICES)).toBeNull();
        await page.keyboard.press('Enter');
        await expect(screenKey(page, 'Faltam letras')).toBeVisible();
    });

    test('any other way closes it, also with an option pressed', async ({ page }) => {
        await button(page).click();
        await option(page, 'English').hover();
        await page.mouse.down();
        await page.evaluate(() => {
            window.scrollBy(0, 20);
        });
        await expect(menu(page)).toHaveCount(0);
        await page.mouse.up();
        await page.waitForTimeout(100);
        await expectNothingChosen(page);
        expect(await scrollOf(page)).toBe(20);
    });

    test('Esc in a page already scrolled gives the focus back and moves nothing', async ({
        page,
    }) => {
        await tabTo(page, 'Idioma: PT, português');
        await turnWheel(page);
        await expect.poll(() => scrollOf(page)).toBe(90);
        await expect(button(page)).not.toBeInViewport();
        await page.keyboard.press('Enter');
        await expect(menu(page)).toHaveCount(1);
        // The event of that scroll is over.
        await page.waitForTimeout(100);
        await expect(menu(page)).toHaveCount(1);
        await page.keyboard.press('Escape');
        await expect(menu(page)).toHaveCount(0);
        await expect(button(page)).toBeFocused();
        await page.waitForTimeout(100);
        expect(await scrollOf(page)).toBe(90);
    });

    test('a resize without scroll does not close it', async ({ page }) => {
        await button(page).click();
        await page.setViewportSize({ width: 900, height: 400 });
        await page.waitForTimeout(100);
        await expect(menu(page)).toBeVisible();
    });
});

test.describe('the date', () => {
    test('changes with the menu open: the board follows, the menu and the focus stay', async ({
        page,
    }) => {
        await openDaily(page);
        await type(page, 'LI');
        await stopAt(page, '23:59:59');
        await button(page).click();
        await page.keyboard.press('ArrowDown');
        await page.clock.runFor(1000);
        await expectBoard(page);
        expect(await entry(page, ENTRIES.pt.daily)).toMatchObject({ date: TOMORROW });
        await expect(menu(page)).toBeVisible();
        await expect(option(page, 'English')).toBeFocused();
    });

    test('changes in one language: the other slot follows when it is shown', async ({ page }) => {
        await openDaily(page);
        await send(page, 'MILHO');
        await choose(page, 'English');
        await type(page, 'ST');
        await later(page);
        await free(page).click();
        await choose(page, 'Português');
        await stopAt(page, '00:00:10', TOMORROW);
        await daily(page).click();
        // With a guess it stays, and can be finished.
        await expectBoard(page, 'MILHO');
        await choose(page, 'English');
        await expectBoard(page);
        expect(await entry(page, ENTRIES.en.daily)).toMatchObject({
            date: TOMORROW,
            game: { answer: TOMORROW_IN_ENGLISH },
        });
        await choose(page, 'Português');
        await send(page, 'LIMAO');
        await expect(note(page)).toHaveText('A palavra de hoje já chegou');
        expect(await entry(page, ENTRIES.pt.daily)).toMatchObject({ date: TODAY });
    });

    test('both daily words finished: each panel, with the same time left', async ({ page }) => {
        await openDaily(page);
        await stopAt(page, '18:00:00');
        await send(page, 'MILHO', 'LIMAO');
        await expect(note(page)).toHaveText('Próxima palavra em 06:00:00');
        await choose(page, 'English');
        await send(page, IN_ENGLISH);
        await expect(title(page)).toHaveText('You got it in 1 guess');
        await expect(note(page)).toHaveText('Next word in 06:00:00');
        await choose(page, 'Português');
        await expect(title(page)).toHaveText('Você acertou em 2 tentativas');
        await expect(note(page)).toHaveText('Próxima palavra em 06:00:00');
        // The last game that ended here is still a game of another language.
        await chooseWithClicks(page, 'English');
        await expect(title(page)).toHaveText('You got it in 1 guess');
        expect(await focusedTag(page)).toBe('BODY');
    });
});

test.describe('the criteria done before, in English', () => {
    test.use({ locale: 'en-US' });

    /** The page opens in the daily word. In free play, goes there, to a game with this answer. */
    async function startIn(page: Page, mode: 'daily' | 'free', answer: string) {
        if (mode === 'free') {
            await nextAnswer(page, answer, IN_ENGLISH, ENGLISH_ANSWERS);
            await free(page).click();
            await expectBoard(page);
        }
    }

    test('AC-GAME-02 and AC-GAME-03: a guess refused, and the letters of other keyboards', async ({
        page,
    }) => {
        await openDaily(page);
        await stopAt(page, '18:00:00');
        // What each key gives, as in Portuguese: C, A and nothing.
        await page.evaluate(() => {
            for (const key of ['ç', 'á', 'ß']) {
                document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
            }
        });
        await expectBoard(page, 'CA');
        await page.keyboard.press('Enter');
        await expect(screenKey(page, 'Not enough letters')).toBeVisible();
        await type(page, 'ZZZ');
        await page.keyboard.press('Enter');
        await expect(screenKey(page, 'That word is not in the list')).toBeVisible();
        await expect(screenKey(page, 'Not enough letters')).toHaveCount(0);
        await expectBoard(page, 'CAZZZ');
        await page.clock.runFor(2000);
        await expect(screenKey(page, 'That word is not in the list')).toHaveCount(0);
    });

    for (const { mode, answer, expectEnd } of [
        {
            mode: 'daily',
            answer: IN_ENGLISH,
            expectEnd: async (page: Page) => {
                await expect(note(page)).toHaveText(/^Next word in 0[56]:\d\d:\d\d$/);
            },
        },
        {
            mode: 'free',
            answer: 'LEMON',
            expectEnd: async (page: Page) => {
                await expect(screenKey(page, 'Play again')).toBeVisible();
            },
        },
    ] as const) {
        test(`AC-GAME-07 and AC-DATA-02: a win and a loss in ${mode}, with a reload`, async ({
            page,
        }) => {
            await openDaily(page);
            await stopAt(page, '18:00:00');
            await startIn(page, mode, answer);
            await send(page, 'STONE', 'CRANE');
            await reload(page);
            await expectBoard(page, 'STONE', 'CRANE');
            await send(page, answer);
            await expect(title(page)).toHaveText('You got it in 3 guesses');
            await expect(title(page)).toBeFocused();
            await expectBoard(page, 'STONE', 'CRANE', answer);
            await expectEnd(page);
            await reload(page);
            await expect(title(page)).toHaveText('You got it in 3 guesses');

            await forgetGame(page);
            await reload(page);
            await startIn(page, mode, answer);
            await send(page, ...LOSS);
            await expect(title(page)).toHaveText(`The word was ${answer}`);
            await reload(page);
            await expect(title(page)).toHaveText(`The word was ${answer}`);
            await expectBoard(page, ...LOSS);
        });
    }

    test('AC-MODE-05: the date changes, and the new word is offered', async ({ page }) => {
        await openDaily(page);
        await stopAt(page, '23:59:59');
        await send(page, IN_ENGLISH);
        await expect(note(page)).toHaveText('Next word in 00:00:01');
        await page.clock.runFor(1000);
        await expect(note(page)).toHaveText("Today's word is here");
        await page.clock.runFor(500);
        await screenKey(page, 'Play now').click();
        await expectBoard(page);
        await send(page, TOMORROW_IN_ENGLISH);
        await expect(title(page)).toHaveText('You got it in 1 guess');
        await reload(page);
        expect(await entry(page, ENTRIES.en.daily)).toMatchObject({ date: TOMORROW });
    });

    test('AC-MODE-06: free play never draws the daily word in English', async ({ page }) => {
        // After the end of the shorter list, so the positions of the two languages are different.
        const position = 5;
        const date = dateOf(ANSWERS[ENGLISH_ANSWERS.length + position] ?? '');
        await openDaily(page, `${date}T12:00:00`);
        expect(await entry(page, ENTRIES.en.daily)).toMatchObject({
            game: { answer: ENGLISH_ANSWERS[position] },
        });
        // The constant that gives that very position when no answer is skipped.
        await page.evaluate(
            (constant) => {
                Math.random = () => constant;
            },
            (position + 0.5) / (ENGLISH_ANSWERS.length - 1)
        );
        await free(page).click();
        await expectBoard(page);
        expect(await entry(page, ENTRIES.en.free)).toMatchObject({
            game: { answer: ENGLISH_ANSWERS[position + 1] },
        });
    });
});

test.describe('at 320 x 568, in English', () => {
    test.use({ viewport: { width: 320, height: 568 }, locale: 'en-US' });

    test('no text is cut, and only those of the notice wrap', async ({ page }) => {
        /** Every text on the page that is wider than its place, or has more than one line. */
        const wrong = () =>
            page.evaluate(() => {
                const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
                const found: string[] = [];
                while (texts.nextNode()) {
                    const { currentNode: text } = texts;
                    const place = text.parentElement;
                    if (!place || !text.textContent?.trim() || place.closest('script')) {
                        continue;
                    }
                    const range = document.createRange();
                    range.selectNodeContents(text);
                    const { left, right } = range.getBoundingClientRect();
                    const control = (
                        place.closest('button, h1, h2, p') ?? place
                    ).getBoundingClientRect();
                    const lines = new Set([...range.getClientRects()].map((one) => one.top)).size;
                    if (
                        lines > 1 ||
                        left < Math.max(control.left, 0) - 0.5 ||
                        right > Math.min(control.right, window.innerWidth) + 0.5
                    ) {
                        found.push(text.textContent);
                    }
                }
                return found;
            });
        await openDaily(page);
        await stopAt(page, '18:00:00');
        expect(await wrong()).toEqual([]);
        await button(page).click();
        await expect(menu(page)).toBeVisible();
        expect(await wrong()).toEqual([]);
        await page.keyboard.press('Escape');
        for (const letters of ['ZZZZ', 'Z']) {
            await type(page, letters);
            await page.keyboard.press('Enter');
            await expect(page.locator('main button[tabindex="-1"]')).toBeVisible();
            expect(await wrong()).toEqual([]);
        }
        for (let letter = 0; letter < 5; letter++) {
            await page.keyboard.press('Backspace');
        }
        await send(page, ...LOSS);
        await expect(title(page)).toHaveText(`The word was ${IN_ENGLISH}`);
        expect(await wrong()).toEqual([]);
        await stopAt(page, '00:00:10', TOMORROW);
        await expect(screenKey(page, 'Play now')).toBeVisible();
        expect(await wrong()).toEqual([]);
        await page.clock.runFor(500);
        await screenKey(page, 'Play now').click();
        await send(page, 'STONE', TOMORROW_IN_ENGLISH);
        await expect(title(page)).toHaveText('You got it in 2 guesses');
        expect(await wrong()).toEqual([]);
        for (const name of ['Language: EN, English', 'Use dark theme', 'Statistics']) {
            await page.locator('header').getByRole('button', { name }).hover();
            await page.clock.runFor(400);
            await expect(label(page)).toHaveText(name);
            const { x, right } = await boxOf(label(page));
            expect(x).toBeGreaterThanOrEqual(0);
            expect(right).toBeLessThanOrEqual(320);
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
            320
        );
    });
});

test.describe('fingers, as a touch screen sends them', () => {
    test.use({ hasTouch: true, isMobile: true });
    test.skip(({ browserName }) => browserName !== 'chromium', 'Playwright has them only there');

    test('a double touch on the button, on an option and outside', async ({ page }) => {
        await openDaily(page);
        await stopAt(page, '18:00:00');
        const { on, down, up } = await fingersOf(page);
        const twice = async (name: string) => {
            const finger = await on(0, name);
            for (let time = 0; time < 2; time++) {
                await down(finger);
                await up();
                await page.clock.runFor(100);
            }
            await page.waitForTimeout(100);
        };
        await twice('Idioma: PT, português');
        await expect(menu(page)).toBeVisible();
        // Over the mode of free play.
        await twice('PT Português');
        await expect(menu(page)).toHaveCount(0);
        await expect(daily(page)).toHaveAttribute('aria-pressed', 'true');
        await page.clock.runFor(500);
        await twice('Idioma: PT, português');
        await twice('Q');
        await expect(menu(page)).toHaveCount(0);
        await expectBoard(page);
        await page.clock.runFor(500);
        await twice('Q');
        await expectBoard(page, 'QQ');
        await twice('Idioma: PT, português');
        await twice('EN English');
        await expect(html(page)).toHaveAttribute('lang', 'en');
        await expect(menu(page)).toHaveCount(0);
        await expect(daily(page)).toHaveAttribute('aria-pressed', 'true');
    });

    test('a finger outside closes it, and goes on to scroll the page', async ({ page }) => {
        await page.setViewportSize({ width: 740, height: 360 });
        await openDaily(page);
        const { on, down, move, up } = await fingersOf(page);
        const finger = await on(0, 'Idioma: PT, português');
        await down(finger);
        await up();
        await expect(menu(page)).toBeVisible();
        await down([1, 100, 300]);
        await expect(menu(page)).toHaveCount(0);
        for (let y = 290; y >= 200; y -= 10) {
            await move([1, 100, y]);
        }
        await up();
        await expect.poll(() => scrollOf(page)).toBeGreaterThan(30);
    });

    test('a finger that begins on an option and scrolls closes it, and chooses nothing', async ({
        page,
    }) => {
        await page.setViewportSize({ width: 740, height: 360 });
        await openDaily(page);
        const { on, down, move, up } = await fingersOf(page);
        await down(await on(0, 'Idioma: PT, português'));
        await up();
        await expect(menu(page)).toBeVisible();
        const [, x, y] = await on(1, 'EN English');
        await down([1, x, y]);
        await expect(menu(page)).toBeVisible();
        for (let far = 10; far <= 90; far += 10) {
            await move([1, x, y - far]);
        }
        await expect(menu(page)).toHaveCount(0);
        await up();
        // The scroll goes on after the menu closed.
        await expect.poll(() => scrollOf(page)).toBeGreaterThan(50);
        await page.waitForTimeout(100);
        await expect(html(page)).toHaveAttribute('lang', 'pt-BR');
        expect(await entry(page, CHOICES)).toBeNull();
        expect(await focusedTag(page)).toBe('BODY');
    });

    test('zoom with two fingers does not close it', async ({ page }) => {
        await openDaily(page);
        const { on, down, move, up } = await fingersOf(page);
        await down(await on(0, 'Idioma: PT, português'));
        await up();
        const { x, y } = await boxOf(menu(page));
        await down([1, x + 95, y + 55]);
        await down([1, x + 95, y + 55], [2, x + 115, y + 55]);
        for (let far = 5; far <= 60; far += 5) {
            await move([1, x + 95 - far, y + 55], [2, x + 115 + far, y + 55]);
        }
        await up();
        expect(await page.evaluate(() => window.visualViewport?.scale)).toBeGreaterThan(1.05);
        await page.waitForTimeout(100);
        await expect(menu(page)).toBeVisible();
        await expect(html(page)).toHaveAttribute('lang', 'pt-BR');
    });

    test('the button keeps the color of hover while the menu is open', async ({ page }) => {
        await openDaily(page);
        const { on, down, up } = await fingersOf(page);
        await down(await on(0, 'Idioma: PT, português'));
        await up();
        await expect(menu(page)).toBeVisible();
        await expect.poll(() => colorOf(page)).toBe('8%');
        await page.keyboard.press('Escape');
        await expect.poll(() => colorOf(page)).toBe('0%');
    });

    test('Backspace held by a finger when the physical keyboard opens it', async ({ page }) => {
        await openDaily(page);
        await type(page, 'LIMPO');
        await stopAt(page, '18:00:00');
        const { on, down, up } = await fingersOf(page);
        await down(await on(0, 'Apagar letra'));
        await tabTo(page, 'Idioma: PT, português', 'Shift+Tab');
        await page.keyboard.press('Enter');
        await expect(menu(page)).toBeVisible();
        await page.clock.runFor(1000);
        await up();
        await page.keyboard.press('Escape');
        await page.waitForTimeout(100);
        await expectBoard(page, 'LIMPO');
    });
});

test.describe('the look of the menu', () => {
    // Measured in the approved mockup: the place of the menu, 210 x 112 px, in each size.
    for (const [width, height, x, y] of [
        [320, 568, 102, 50],
        [375, 740, 157, 50],
        [740, 360, 522, 50],
        [768, 1024, 550, 50],
        [1200, 760, 950, 62],
    ] as const) {
        test(`at ${String(width)} x ${String(height)}`, async ({ page }) => {
            await page.setViewportSize({ width, height });
            await openDaily(page);
            await page.keyboard.press('Enter');
            const before = await boxesOf(pieces(page));
            await button(page).click();
            expect(await boxOf(menu(page))).toMatchObject({ x, y, width: 210, height: 112 });
            const rows = await boxesOf(menu(page).getByRole('button'));
            expect(rows.map((row) => [row.x - x, row.y - y, row.width, row.height])).toEqual([
                [10, 10, 190, 44],
                [10, 58, 190, 44],
            ]);
            const parts = await boxesOf(menu(page).locator('span, svg'));
            const expected = [
                [24, 26],
                [62, 90],
                [164, 22],
                [24, 26],
                [62, 124],
            ];
            for (const [index, [left = 0, wide = 0]] of expected.entries()) {
                expect(Math.abs((parts[index]?.x ?? 0) - x - left)).toBeLessThan(0.6);
                expect(Math.abs((parts[index]?.width ?? 0) - wide)).toBeLessThan(0.6);
            }
            // It moves nothing, and is over the message.
            expect(await boxesOf(pieces(page))).toEqual(before);
            for (const { x: left, y: top } of rows) {
                const over = await page.evaluate(
                    ([across, down]) =>
                        document.elementFromPoint(across, down)?.closest('[role="group"]') !== null,
                    [left + 20, top + 22] as const
                );
                expect(over).toBe(true);
            }
        });
    }

    test('its names, languages and states, for whoever does not see it', async ({ page }) => {
        await openDaily(page);
        await expect(button(page)).toHaveAttribute('aria-expanded', 'false');
        await button(page).click();
        await expect(menu(page)).toHaveAccessibleName('Idioma');
        const options = menu(page).getByRole('button');
        await expect(options).toHaveText(['PT Português', 'EN English']);
        await expect(options.nth(0)).toHaveAttribute('lang', 'pt-BR');
        await expect(options.nth(1)).toHaveAttribute('lang', 'en');
        await expect(options.nth(0)).toHaveAttribute('aria-pressed', 'true');
        await expect(options.nth(1)).toHaveAttribute('aria-pressed', 'false');
        await expect(options.locator('svg')).toHaveCount(1);
        await options.nth(1).click();
        await choose(page, 'English');
        await tabTo(page, 'Language: EN, English');
        await page.keyboard.press('Enter');
        await expect(menu(page)).toHaveAccessibleName('Language');
        await expect(option(page, 'English')).toHaveAttribute('aria-pressed', 'true');
    });

    for (const colorScheme of ['dark', 'light'] as const) {
        test.describe(colorScheme, () => {
            test.use({ colorScheme });

            test('its button keeps the color of hover, and shows when it is pressed', async ({
                page,
            }) => {
                await openDaily(page);
                expect(await colorOf(page)).toBe('0%');
                // With the keyboard, and the pointer far away.
                await tabTo(page, 'Idioma: PT, português');
                await page.keyboard.press('Enter');
                await expect.poll(() => colorOf(page)).toBe('8%');
                await page.keyboard.press('Escape');
                await expect.poll(() => colorOf(page)).toBe('0%');
                await later(page);
                // With the mouse.
                await button(page).click();
                await expect(menu(page)).toBeVisible();
                await option(page, 'English').hover();
                await expect.poll(() => colorOf(page)).toBe('8%');
                await later(page);
                await button(page).hover();
                await expect.poll(() => colorOf(page)).toBe('8%');
                await page.mouse.down();
                await expect.poll(() => colorOf(page)).toBe('15%');
                await page.mouse.up();
                await expect(menu(page)).toHaveCount(0);
                await expect.poll(() => colorOf(page)).toBe('8%');
                await page.mouse.move(0, 0);
                await expect.poll(() => colorOf(page)).toBe('0%');
            });

            test('its colors, and axe in both languages', async ({ page }) => {
                await openDaily(page);
                await button(page).click();
                const colors = await page.evaluate(() => {
                    const probe = document.createElement('i');
                    document.body.append(probe);
                    const role = (name: string) => {
                        probe.style.color = `var(--${name})`;
                        return getComputedStyle(probe).color;
                    };
                    const [current, other] = document.querySelectorAll('[role="group"] button');
                    const look = (one: Element | undefined | null) => {
                        const { color, backgroundColor } = getComputedStyle(one ?? probe);
                        return [color, backgroundColor];
                    };
                    const found = {
                        menu: look(current?.parentElement),
                        current: look(current),
                        other: look(other),
                        code: look(other?.querySelector('span'))[0],
                    };
                    const wanted = {
                        menu: [role('text'), role('background')],
                        current: [role('on-piece'), role('piece')],
                        other: [role('text'), role('background')],
                        code: role('soft-text'),
                    };
                    probe.remove();
                    return { found, wanted };
                });
                expect(colors.found).toEqual(colors.wanted);
                expect(await axeViolations(page)).toEqual([]);
                await page.keyboard.press('ArrowDown');
                await page.keyboard.press('Enter');
                await ready(page);
                expect(await axeViolations(page)).toEqual([]);
            });
        });
    }

    test('the states page opens it with a button', async ({ page }) => {
        await open(page, STATES);
        const opens = page.getByRole('button', { name: 'Language menu: ' });
        await opens.click();
        const { right } = await boxOf(opens);
        expect((await boxOf(menu(page))).right).toBe(right);
        await option(page, 'English').click();
        await expect(menu(page)).toHaveCount(0);
        await expect(opens).toHaveText('EN');
    });
});
