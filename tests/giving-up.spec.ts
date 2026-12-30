import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import {
    ANSWERS,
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
    pressDisabled,
    openDaily,
    openGame,
    panel,
    reach,
    screenKey,
    send,
    stopClock,
    tabTo,
    test,
    type,
} from './helpers';

test.use({ viewport: { width: 375, height: 740 }, colorScheme: 'light' });

const LOSS = 'Ela conta como derrota.';
const DAILY = `${LOSS} A próxima palavra do dia chega à meia-noite de Brasília.`;
const NOT_COUNTED = 'Ela não entra nas estatísticas.';
/** The title of the end panel. */
const GAVE_UP = 'Você desistiu. A palavra era LIMÃO';
const TODAY = dateOf('LIMÃO');
const NEXT = ANSWERS[ANSWERS.indexOf('LIMÃO') + 1] ?? '';
const TOMORROW = dateOf(NEXT);

const flag = (page: Page) =>
    page.locator('header').getByRole('button', { name: /^(Desistir|Give up)$/ });
const dialog = (page: Page) =>
    page.getByRole('dialog', { name: /^(Desistir desta partida|Give up this game)\?$/ });
const text = (page: Page) => dialog(page).locator('p');
const quit = (page: Page) => dialog(page).getByRole('button').first();
const keep = (page: Page) => dialog(page).getByRole('button').last();
const notice = (page: Page) => page.getByRole('dialog', { name: 'Não é possível' });
const title = (page: Page) => page.locator('main h2');
const note = (page: Page) => page.locator('main p');
const daily = (page: Page) => screenKey(page, 'Palavra do dia');
const free = (page: Page) => screenKey(page, 'Jogo livre');
const ready = (page: Page) => expect(page.locator('[data-current]')).not.toHaveCount(0);
const reload = (page: Page) => page.reload({ waitUntil: 'networkidle' });
/** Until the page, or a dialog, answers again. */
const later = (page: Page) => page.clock.runFor(500);
const goTo = (page: Page, date: string, time = '13:00:00') =>
    page.clock.pauseAt(inBrasilia(`${date}T${time}`));

interface Entry {
    date?: string;
    game: { answer: string; guesses: string[]; gaveUp: boolean };
}
const read = (page: Page, name: string) =>
    page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null') as unknown, name);
const gameOf = async (page: Page, slot: string) =>
    (await read(page, `token.game.${slot}`)) as Entry;
const statsOf = (page: Page, slot: string) => read(page, `token.stats.${slot}`);
const refuseWriting = (page: Page) =>
    page.evaluate(() => {
        Storage.prototype.setItem = () => {
            throw new DOMException('Full', 'QuotaExceededError');
        };
    });

/** The daily word LIMÃO, with the clock stopped. */
async function openToday(page: Page, time?: string) {
    await openDaily(page, `${TODAY}T12:00:00`);
    await goTo(page, TODAY, time);
}
/** A free game with the clock stopped. */
async function openFree(page: Page, answer?: string) {
    await openGame(page, answer);
    await stopClock(page);
}
/** With the keyboard, which never waits. */
async function press(page: Page, control: Locator) {
    await control.focus();
    await page.keyboard.press('Enter');
}
/** Goes from "Continuar jogando" to "Desistir" in the dialog, and presses it. */
async function pressQuitWithKeyboard(page: Page) {
    await page.keyboard.press('Tab');
    await expect(quit(page)).toBeFocused();
    await page.keyboard.press('Enter');
}
async function giveUp(page: Page) {
    await flag(page).click();
    await expect(dialog(page)).toBeVisible();
    await later(page);
    await quit(page).click();
    await expect(dialog(page)).toHaveCount(0);
}
const centerOf = async (one: Locator) => {
    const { x, y, width, height } = await boxOf(one);
    return [x + width / 2, y + height / 2] as const;
};
const isDaily = (page: Page) => expect(daily(page)).toHaveAttribute('aria-pressed', 'true');
const isFree = (page: Page) => expect(free(page)).toHaveAttribute('aria-pressed', 'true');

test.describe('AC-MODE-07: free play', () => {
    test('with guesses it is a loss, like any other', async ({ page }) => {
        await openFree(page);
        await send(page, 'MILHO');
        await type(page, 'LI');
        await flag(page).click();
        await expect(text(page)).toHaveText(LOSS);
        await expect(quit(page)).toHaveText('Desistir');
        await expect(keep(page)).toHaveText('Continuar jogando');
        await later(page);
        await quit(page).click();

        await expect(title(page)).toHaveText(GAVE_UP);
        await expect(title(page)).toBeFocused();
        await expect(flag(page)).toHaveCount(0);
        // The letters typed and not sent leave.
        await expectBoard(page, 'MILHO');
        expect((await gameOf(page, 'free.pt')).game).toEqual({
            answer: 'LIMÃO',
            guesses: ['MILHO'],
            gaveUp: true,
        });
        expect(await statsOf(page, 'free.pt')).toMatchObject({ losses: 1, streak: 0 });

        await later(page);
        await nextAnswer(page, 'SABIÁ');
        await screenKey(page, 'Jogar de novo').click();
        await ready(page);
        await expectBoard(page);
        await expect(flag(page)).toBeVisible();
    });

    test('without guesses it changes no number, also after a reload', async ({ page }) => {
        await openFree(page);
        await send(page, 'LIMAO');
        const before = await statsOf(page, 'free.pt');
        expect(before).toMatchObject({ losses: 0, streak: 1 });
        await later(page);
        await screenKey(page, 'Jogar de novo').click();
        await ready(page);
        await later(page);
        await type(page, 'LI');
        await flag(page).click();
        await expect(text(page)).toHaveText(NOT_COUNTED);
        await later(page);
        await quit(page).click();

        for (const time of ['now', 'after a reload', 'after another']) {
            await expect(title(page), time).toHaveText(GAVE_UP);
            await expectBoard(page);
            await expect(flag(page)).toHaveCount(0);
            await expect(screenKey(page, 'Jogar de novo')).toBeVisible();
            expect(await statsOf(page, 'free.pt'), time).toEqual(before);
            await reload(page);
        }
    });
});

test.describe('AC-MODE-07: the daily word', () => {
    for (const [name, guesses] of [
        ['without guesses', []],
        ['with a guess', ['MILHO']],
    ] as const) {
        test(`AC-MODE-04 and AC-STAT-02: ${name}, it is a loss, counted once`, async ({ page }) => {
            await openToday(page);
            await send(page, ...guesses);
            await flag(page).click();
            await expect(text(page)).toHaveText(DAILY);
            await later(page);
            await quit(page).click();
            await expect(title(page)).toBeFocused();
            const counted = { version: 1, first: TODAY, results: 'X' };
            for (const time of ['now', 'after a reload']) {
                await expect(title(page), time).toHaveText(GAVE_UP);
                await expect(note(page)).toContainText('Próxima palavra em 1');
                await expect(flag(page)).toHaveCount(0);
                await expect(screenKey(page, 'Jogar agora')).toHaveCount(0);
                await expectBoard(page, ...guesses);
                expect(await statsOf(page, 'daily.pt'), time).toEqual(counted);
                await reload(page);
            }
            await goTo(page, TOMORROW);
            await reload(page);
            await ready(page);
            expect(await gameOf(page, 'daily.pt')).toMatchObject({
                date: TOMORROW,
                game: { answer: NEXT, guesses: [], gaveUp: false },
            });
            expect(await statsOf(page, 'daily.pt')).toEqual(counted);
        });
    }

    test('given up without guesses, then the date changes: the result stays', async ({ page }) => {
        await openToday(page, '23:59:50');
        await giveUp(page);
        await page.clock.runFor(20_000);
        await expect(title(page)).toHaveText(GAVE_UP);
        await expect(note(page)).toHaveText('A palavra de hoje já chegou');
        expect((await gameOf(page, 'daily.pt')).date).toBe(TODAY);
        await screenKey(page, 'Jogar agora').click();
        await ready(page);
        expect(await gameOf(page, 'daily.pt')).toMatchObject({
            date: TOMORROW,
            game: { gaveUp: false },
        });
    });

    test('AC-MODE-05: with guesses, the date changes under the dialog', async ({ page }) => {
        await openToday(page, '23:59:50');
        await send(page, 'MILHO');
        await flag(page).click();
        await expect(text(page)).toHaveText(DAILY);
        await page.clock.runFor(20_000);
        await expect(text(page)).toHaveText(LOSS);
        await quit(page).click();
        await expect(title(page)).toHaveText(GAVE_UP);
        await expect(note(page)).toHaveText('A palavra de hoje já chegou');
        await expect(screenKey(page, 'Jogar agora')).toBeVisible();
        expect(await statsOf(page, 'daily.pt')).toEqual({
            version: 1,
            first: TODAY,
            results: 'X',
        });
    });
});

test.describe('AC-MODE-09: the date changes under the dialog, without guesses', () => {
    /** The new word is on the screen, and nobody gave it up. */
    async function expectNewWord(page: Page) {
        await expect(dialog(page)).toHaveCount(0);
        await ready(page);
        await expectBoard(page);
        await expect(flag(page)).toBeVisible();
        expect(await gameOf(page, 'daily.pt')).toMatchObject({
            date: TOMORROW,
            game: { answer: NEXT, guesses: [], gaveUp: false },
        });
        expect(await statsOf(page, 'daily.pt')).toBeNull();
    }

    test('the dialog closes', async ({ page }) => {
        await openToday(page, '23:59:50');
        await type(page, 'LI');
        await flag(page).click();
        await page.clock.runFor(20_000);
        await expectNewWord(page);
        await type(page, 'A');
        await expectBoard(page, 'A');
    });

    for (const how of ['the mouse', 'Enter'] as const) {
        test(`"Desistir" pressed with ${how} before the page notices`, async ({ page }) => {
            await openToday(page, '23:59:50');
            await flag(page).click();
            await later(page);
            await page.clock.setSystemTime(inBrasilia(`${TOMORROW}T00:00:10`));
            if (how === 'Enter') {
                await pressQuitWithKeyboard(page);
            } else {
                await quit(page).click();
            }
            await expectNewWord(page);
        });
    }

    test('a press on "Desistir" going on is cancelled', async ({ page }) => {
        await openToday(page, '23:59:50');
        await flag(page).click();
        await later(page);
        await page.mouse.move(...(await centerOf(quit(page))));
        await page.mouse.down();
        await page.clock.runFor(20_000);
        await page.mouse.up();
        await expectNewWord(page);
    });

    test('a press on the flag going on is cancelled', async ({ page }) => {
        await openToday(page, '23:59:50');
        await page.mouse.move(...(await centerOf(flag(page))));
        await page.mouse.down();
        await page.clock.runFor(20_000);
        await page.mouse.up();
        await expectNewWord(page);
        await page.mouse.down();
        await page.mouse.up();
        await expect(dialog(page)).toBeVisible();
    });
});

test.describe('keeping on playing', () => {
    for (const how of ['the button', 'Esc', 'a click outside'] as const) {
        test(`with ${how}, after a click on the flag: the game as it was`, async ({ page }) => {
            await openFree(page);
            await send(page, 'MILHO');
            await type(page, 'LI');
            await flag(page).click();
            await later(page);
            if (how === 'the button') {
                await keep(page).click();
            } else if (how === 'Esc') {
                await page.keyboard.press('Escape');
            } else {
                await page.mouse.click(180, 200);
            }
            await expect(dialog(page)).toHaveCount(0);
            await expect(flag(page)).not.toBeFocused();
            await page.keyboard.press('Enter');
            await expect(screenKey(page, 'Faltam letras')).toBeVisible();
            await expectBoard(page, 'MILHO', 'LI');
            expect((await gameOf(page, 'free.pt')).game.gaveUp).toBe(false);
        });
    }

    test('with the keyboard: the focus returns to the flag, with no label', async ({ page }) => {
        await openFree(page);
        await tabTo(page, 'Desistir');
        await page.keyboard.press('Enter');
        await expect(keep(page)).toBeFocused();
        await later(page);
        await page.keyboard.press('Space');
        await expect(dialog(page)).toHaveCount(0);
        await expect(flag(page)).toBeFocused();
        await page.clock.runFor(1000);
        await expect(flag(page).locator('span')).toHaveCount(0);
        await type(page, 'A');
        await expectBoard(page, 'A');
    });

    test('opening the dialog removes the message', async ({ page }) => {
        await openFree(page);
        await send(page, 'LI');
        await expect(screenKey(page, 'Faltam letras')).toBeVisible();
        // The message covers the flag, so it is reached with Tab.
        await press(page, flag(page));
        await expect(dialog(page)).toBeVisible();
        await expect(page.getByText('Faltam letras')).toHaveCount(0);
        await later(page);
        await page.keyboard.press('Escape');
        await expect(page.getByText('Faltam letras')).toHaveCount(0);
        await expectBoard(page, 'LI');
    });
});

test.describe('the dialog and the keyboard', () => {
    test('Tab goes around the two buttons, with an outline', async ({ page }) => {
        await openFree(page);
        await flag(page).click();
        const outline = (one: Locator) => one.evaluate((b) => getComputedStyle(b).outlineStyle);
        await expect(keep(page)).toBeFocused();
        expect(await outline(keep(page))).toBe('none');
        for (const [key, focused] of [
            ['Tab', quit(page)],
            ['Tab', keep(page)],
            ['Shift+Tab', quit(page)],
            ['Shift+Tab', keep(page)],
        ] as const) {
            await page.keyboard.press(key);
            await expect(focused).toBeFocused();
            expect(await outline(focused)).toBe('solid');
        }
    });

    for (const where of ['the title', 'the text', 'the empty space', '"Desistir", out of it']) {
        for (const wait of [500, 0]) {
            const when = wait ? '' : ', while presses are ignored';

            test(`after Tab, a press on ${where}${when}: Enter goes on with the game`, async ({
                page,
            }) => {
                await openFree(page);
                await flag(page).click();
                await page.clock.runFor(wait);
                await page.keyboard.press('Tab');
                await expect(quit(page)).toBeFocused();
                const title_ = await boxOf(dialog(page).locator('h2'));
                const paragraph = await boxOf(text(page));
                const [x, y] =
                    {
                        'the title': [title_.x + 20, title_.y + 10],
                        'the text': [paragraph.x + 20, paragraph.y + 10],
                        'the empty space': [paragraph.x + 100, paragraph.bottom + 10],
                    }[where] ?? (await centerOf(quit(page)));
                await page.mouse.move(x, y);
                await page.mouse.down();
                // Also with the button still down.
                await expect(keep(page)).toBeFocused();
                await page.mouse.move(paragraph.x + 30, paragraph.y + 10);
                await page.mouse.up();
                await expect(keep(page)).toBeFocused();
                await expect(keep(page)).toHaveCSS('outline-style', 'none');
                await page.clock.runFor(500 - wait);
                await expect(dialog(page)).toBeVisible();
                await page.keyboard.press('Enter');
                await expect(dialog(page)).toHaveCount(0);
                await expectBoard(page);
                await expect(title(page)).toHaveCount(0);
                expect((await gameOf(page, 'free.pt')).game.gaveUp).toBe(false);
            });
        }
    }

    test.describe('with touch', () => {
        test.use({ hasTouch: true });

        test('after Tab, a touch on the title: space goes on with the game', async ({ page }) => {
            await openFree(page);
            await flag(page).tap();
            await later(page);
            await page.keyboard.press('Tab');
            await expect(quit(page)).toBeFocused();
            await dialog(page).locator('h2').tap();
            await expect(keep(page)).toBeFocused();
            await page.keyboard.press('Space');
            await expect(dialog(page)).toHaveCount(0);
            await expect(title(page)).toHaveCount(0);
            await expect(flag(page)).toBeVisible();
        });
    });

    test('Enter held on the flag opens it once, and it stays open', async ({ page }) => {
        await openFree(page);
        await tabTo(page, 'Desistir');
        for (let repeat = 0; repeat < 3; repeat++) {
            await page.keyboard.down('Enter');
        }
        await page.clock.runFor(600);
        await page.keyboard.down('Enter');
        await page.keyboard.up('Enter');
        await expect(dialog(page)).toBeVisible();
    });

    test('Enter pressed twice in 500 ms, too', async ({ page }) => {
        await openFree(page);
        await tabTo(page, 'Desistir');
        await page.keyboard.press('Enter');
        await page.clock.runFor(400);
        await page.keyboard.press('Enter');
        await page.keyboard.press('Tab');
        await page.keyboard.press('Enter');
        await expect(dialog(page)).toBeVisible();
        await expect(title(page)).toHaveCount(0);
    });

    test('Tab, Enter and space on "Desistir": given up once, and nothing else', async ({
        page,
    }) => {
        await openFree(page);
        await send(page, 'MILHO');
        await tabTo(page, 'Desistir');
        await page.keyboard.press('Enter');
        await later(page);
        await page.keyboard.press('Tab');
        await expect(quit(page)).toBeFocused();
        await page.keyboard.press('Enter');
        await page.keyboard.press('Space');
        await expect(title(page)).toHaveText(GAVE_UP);
        await expect(title(page)).toBeFocused();
        await expectBoard(page, 'MILHO');
        expect(await statsOf(page, 'free.pt')).toMatchObject({ losses: 1 });
    });
});

test.describe('during a reveal', () => {
    test.use({ reducedMotion: 'no-preference' });

    async function openLast(page: Page, openIt: (page: Page) => Promise<void> = openFree) {
        await holdAnimations(page);
        await openIt(page);
        await type(page, 'LIMAO');
        await finish(page);
    }
    /** From the turning of the pieces to the panel. */
    async function endReveal(page: Page) {
        await finish(page);
        await expect(page.locator('[data-waving]')).toHaveCount(1);
        await finish(page);
        await expect(panel(page)).toBeVisible();
    }

    test('the flag ignores the mouse and the keyboard, looking as usual, and stays', async ({
        page,
    }) => {
        await openLast(page);
        const color = () => flag(page).evaluate((one) => getComputedStyle(one).backgroundColor);
        await flag(page).hover();
        const hovered = await color();
        await page.keyboard.press('Enter');
        await reach(page, 500);
        await page.mouse.down();
        expect(await color()).toBe(hovered);
        await page.mouse.up();
        await press(page, flag(page));
        await page.keyboard.press('Space');
        await expect(flag(page)).toBeEnabled();
        await expect(flag(page)).toHaveCSS('opacity', '1');
        await finish(page);
        await expect(page.locator('[data-waving]')).toHaveCount(1);
        await flag(page).click();
        await expect(flag(page)).toBeVisible();
        await finish(page);
        await expect(title(page)).toBeFocused();
        await expect(flag(page)).toHaveCount(0);
        await expect(dialog(page)).toHaveCount(0);
    });

    for (const begun of ['before', 'during'] as const) {
        test(`a press begun ${begun} it and released after does nothing`, async ({ page }) => {
            await holdAnimations(page);
            await openFree(page);
            await type(page, 'MILHO');
            await finish(page);
            await flag(page).hover();
            if (begun === 'before') {
                await page.mouse.down();
            }
            await page.keyboard.press('Enter');
            await reach(page, 500);
            if (begun === 'during') {
                await page.mouse.down();
            }
            await finish(page);
            await ready(page);
            await page.mouse.up();
            await page.waitForTimeout(100);
            await expect(dialog(page)).toHaveCount(0);
            await flag(page).click();
            await expect(dialog(page)).toBeVisible();
        });
    }

    test('held as the end panel appears: the mode does not change', async ({ page }) => {
        // What comes there is the other mode.
        await openLast(page, openToday);
        await page.keyboard.press('Enter');
        await flag(page).hover();
        await page.mouse.down();
        await endReveal(page);
        await page.mouse.up();
        await page.mouse.down();
        await page.mouse.up();
        await page.waitForTimeout(100);
        await isDaily(page);
        await expect(title(page)).toBeFocused();
        // After 500 ms the switch is there.
        await later(page);
        await free(page).click();
        await isFree(page);
    });

    test('a press on another control as the end panel appears still counts', async ({ page }) => {
        await openLast(page);
        await page.keyboard.press('Enter');
        await screenKey(page, 'Usar tema escuro').hover();
        await page.mouse.down();
        await endReveal(page);
        await page.mouse.up();
        await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    });
});

test.describe('the switch changes its width', () => {
    test.use({ hasTouch: true });

    /** One game finished, and the other not. The first of the two modes is on the screen. */
    async function openTwo(page: Page, from: 'finished' | 'unfinished', mode: 'daily' | 'free') {
        await openToday(page);
        const finishedMode =
            from === 'finished' ? mode : ({ daily: 'free', free: 'daily' } as const)[mode];
        if (finishedMode === 'daily') {
            await send(page, 'LIMAO');
        } else {
            await press(page, free(page));
            await ready(page);
            await press(page, flag(page));
            await later(page);
            await page.keyboard.press('Tab');
            await page.keyboard.press('Enter');
        }
        await expect(panel(page)).toBeVisible();
        await press(page, mode === 'daily' ? daily(page) : free(page));
        await expect(panel(page)).toHaveCount(from === 'finished' ? 1 : 0);
        await later(page);
    }

    const expectDialog = async (page: Page) => {
        await expect(dialog(page)).toBeVisible();
    };

    for (const { from, mode, x, under, then } of [
        // 319 to 363 is the flag, and 163 and 187 are the middle of the switch with it and without.
        { from: 'finished', mode: 'daily', x: 340, under: 'the flag', then: expectDialog },
        { from: 'finished', mode: 'free', x: 175, under: 'the other mode', then: isFree },
        { from: 'unfinished', mode: 'daily', x: 175, under: 'the other mode', then: isDaily },
    ] as const) {
        test(`from a ${from} game (${mode}), a double touch where ${under} comes`, async ({
            page,
        }) => {
            await openTwo(page, from, mode);
            const chosen = mode === 'daily' ? isFree : isDaily;
            await page.touchscreen.tap(x, 74);
            await chosen(page);
            for (const time of [150, 300]) {
                await page.clock.runFor(time);
                await page.touchscreen.tap(x, 74);
                await page.waitForTimeout(50);
                await chosen(page);
                await expect(dialog(page)).toHaveCount(0);
            }
            // Then the same place answers.
            await page.clock.runFor(100);
            await page.touchscreen.tap(x, 74);
            await then(page);
        });
    }

    test('a press ignored by the page stays so when the switch changes under it', async ({
        page,
    }) => {
        await openFree(page);
        await send(page, 'MILHO');
        await giveUp(page);
        await screenKey(page, 'Usar tema escuro').hover();
        await page.mouse.down();
        await press(page, daily(page));
        await expect(flag(page)).toBeVisible();
        await page.mouse.up();
        await page.waitForTimeout(100);
        await expect(screenKey(page, 'Usar tema escuro')).toBeVisible();
    });

    test('a double touch on the language button in the last reveal: the menu stays', async ({
        page,
    }) => {
        // The menu opens and the flag leaves in the same step, and each has its own wait.
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        await holdAnimations(page);
        await openFree(page);
        await type(page, 'LIMAO');
        await finish(page);
        await page.keyboard.press('Enter');
        await reach(page, 500);
        const [x, y] = await centerOf(page.getByRole('button', { name: /^Idioma: / }));
        const menu = page.getByRole('group', { name: 'Idioma' });
        await page.touchscreen.tap(x, y);
        await expect(menu).toBeVisible();
        await expect(flag(page)).toHaveCount(0);
        await page.clock.runFor(200);
        await page.touchscreen.tap(x, y);
        await page.waitForTimeout(100);
        await expect(menu).toBeVisible();
        await page.clock.runFor(300);
        await page.touchscreen.tap(x, y);
        await expect(menu).toHaveCount(0);
    });

    test('two modes chosen quickly, both unfinished: both count', async ({ page }) => {
        await openToday(page);
        await free(page).tap();
        await isFree(page);
        await daily(page).tap();
        await isDaily(page);
        await flag(page).tap();
        await expect(dialog(page)).toBeVisible();
    });

    test('with the keyboard it answers at once', async ({ page }) => {
        await openTwo(page, 'finished', 'daily');
        await press(page, free(page));
        await isFree(page);
        await press(page, flag(page));
        await expect(dialog(page)).toBeVisible();
    });

    test('after "Jogar de novo", and only the switch and the flag', async ({ page }) => {
        await openTwo(page, 'finished', 'free');
        await screenKey(page, 'Jogar de novo').tap();
        await ready(page);
        await flag(page).tap();
        await daily(page).tap();
        await isFree(page);
        await expect(dialog(page)).toHaveCount(0);
        await screenKey(page, 'Usar tema escuro').tap();
        await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    });

    test('after "Desistir" the whole page waits, not only the switch', async ({ page }) => {
        await openFree(page);
        await send(page, 'MILHO');
        await giveUp(page);
        await page.clock.runFor(400);
        await screenKey(page, 'Usar tema escuro').tap();
        await screenKey(page, 'Jogar de novo').tap();
        await page.waitForTimeout(50);
        await expect(screenKey(page, 'Usar tema escuro')).toBeVisible();
        await expect(panel(page)).toBeVisible();
        await page.clock.runFor(100);
        await screenKey(page, 'Usar tema escuro').tap();
        await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    });

    /** From the next page on, the words of a language arrive only when asked for. */
    async function holdWords(page: Page, language: 'pt' | 'en') {
        let arrive: () => void = () => undefined;
        const arrived = new Promise<void>((resolve) => {
            arrive = resolve;
        });
        await page.route(`**/${language}*.txt`, async (route) => {
            await arrived;
            await route.continue();
        });
        return () => {
            arrive();
        };
    }

    test('when the page opens a finished game, there is no wait', async ({ page }) => {
        await openToday(page);
        await send(page, 'LIMAO');
        const arrive = await holdWords(page, 'pt');
        await page.reload();
        await expect(flag(page)).toBeDisabled();
        // Also in a mode chosen meanwhile: the words are still the first ones.
        await free(page).tap();
        await daily(page).tap();
        arrive();
        await expect(panel(page)).toBeVisible();
        await free(page).tap();
        await isFree(page);
    });

    test('words that arrive after choosing a language: it waits from then on', async ({ page }) => {
        await openToday(page);
        const choose = async (language: string) => {
            await page.getByRole('button', { name: /^(Idioma|Language): / }).focus();
            await page.keyboard.press('Enter');
            await screenKey(page, language).focus();
            await page.keyboard.press('Enter');
        };
        await choose('EN English');
        await ready(page);
        await press(page, flag(page));
        await later(page);
        await quit(page).click();
        await expect(title(page)).toContainText('You gave up. The word was');
        await choose('PT Português');
        await reload(page);
        await ready(page);

        const arrive = await holdWords(page, 'en');
        await choose('EN English');
        const [word, freePlay] = [screenKey(page, 'Daily word'), screenKey(page, 'Free play')];
        await expect(flag(page)).toBeDisabled();
        // Long after the menu closed, everything answers.
        await page.clock.runFor(2000);
        await freePlay.tap();
        await expect(freePlay).toHaveAttribute('aria-pressed', 'true');
        await word.tap();
        await expect(word).toHaveAttribute('aria-pressed', 'true');
        arrive();
        await expect(panel(page)).toBeVisible();
        await page.clock.runFor(400);
        await freePlay.tap();
        await page.waitForTimeout(50);
        await expect(word).toHaveAttribute('aria-pressed', 'true');
        await page.clock.runFor(100);
        await freePlay.tap();
        await expect(freePlay).toHaveAttribute('aria-pressed', 'true');
    });

    test('a finger on the flag as the end panel appears', async ({ page, browserName }) => {
        test.skip(browserName !== 'chromium', 'Only Chromium can simulate it');
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        await holdAnimations(page);
        await openToday(page);
        await type(page, 'LIMAO');
        await finish(page);
        const { on, down, up } = await fingersOf(page);
        const finger = await on(0, 'Desistir');
        await page.keyboard.press('Enter');
        await finish(page);
        await down(finger);
        await finish(page);
        await expect(panel(page)).toBeVisible();
        await up();
        await page.waitForTimeout(100);
        await isDaily(page);
        await expect(dialog(page)).toHaveCount(0);
    });
});

test.describe('AC-DATA-03: the browser refuses to save', () => {
    test('as the game is given up: the panel, and then the notice', async ({ page }) => {
        await openFree(page);
        await send(page, 'MILHO');
        await refuseWriting(page);
        await giveUp(page);
        await expect(title(page)).toHaveText(GAVE_UP);
        await expect(notice(page)).toBeVisible();
        await expect(page.getByRole('dialog')).toHaveCount(1);
        await later(page);
        await page.keyboard.press('Escape');
        await expect(notice(page)).toHaveCount(0);
        await expect(title(page)).toBeFocused();
    });

    test('at the last guess: the whole page ignores the pointer, not only the switch', async ({
        page,
    }) => {
        await openFree(page);
        await refuseWriting(page);
        await send(page, 'LIMAO');
        await expect(notice(page)).toBeVisible();
        await page.clock.runFor(400);
        const button = notice(page).getByRole('button');
        await button.click();
        await page.mouse.click(180, 100);
        await expect(notice(page)).toBeVisible();
        await page.clock.runFor(100);
        await button.click();
        await expect(notice(page)).toHaveCount(0);
        await page.clock.runFor(400);
        await screenKey(page, 'Usar tema escuro').click();
        await expect(screenKey(page, 'Usar tema escuro')).toBeVisible();
    });
});

test('while the words do not load, the flag is dimmed and does nothing', async ({ page }) => {
    await page.route('**/pt*.txt', (route) => route.abort());
    await open(page, './');
    await expect(flag(page)).toBeDisabled();
    await expect(flag(page)).toHaveCSS('opacity', '0.5');
    // The pointer stays over it.
    await pressDisabled(page, flag(page));
    await page.waitForTimeout(700);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByText('Desistir', { exact: true })).toHaveCount(0);
    // Tab goes from the modes to the page, or out of it: the keys are disabled too.
    await tabTo(page, 'Jogo livre');
    await page.keyboard.press('Tab');
    await expect(flag(page)).not.toBeFocused();
});

test('under the open language menu the flag shows no label', async ({ page }) => {
    await page.setViewportSize({ width: 1200, height: 760 });
    await openFree(page);
    const label = flag(page).locator('span');
    await flag(page).hover();
    await page.clock.runFor(500);
    await expect(label).toHaveText('Desistir');
    // With the keyboard, so that the pointer stays there.
    await press(page, page.getByRole('button', { name: /^Idioma: / }));
    const menu = page.getByRole('group', { name: 'Idioma' });
    await expect(menu).toBeVisible();
    await expect(label).toHaveCount(0);
    await page.mouse.move(600, 400);
    await flag(page).hover();
    await page.clock.runFor(1000);
    await expect(label).toHaveCount(0);
    // It comes back only when the pointer does.
    await page.keyboard.press('Escape');
    await expect(menu).toHaveCount(0);
    await page.clock.runFor(1000);
    await expect(label).toHaveCount(0);
    await page.mouse.move(600, 400);
    await flag(page).hover();
    await page.clock.runFor(500);
    await expect(label).toHaveText('Desistir');
});

for (const locale of ['pt-BR', 'en-US'] as const) {
    test.describe(`the texts in every width, ${locale}`, () => {
        test.use({ locale });

        test('no short last line, and the line of the end in one', async ({ page }) => {
            await openToday(page);
            await press(page, flag(page));
            const sizes = [
                [320, 568],
                [360, 640],
                [375, 740],
                [414, 800],
                [740, 360],
                [768, 1024],
                [1200, 760],
            ] as const;
            for (const [width, height] of sizes) {
                await page.setViewportSize({ width, height });
                const last = await text(page).evaluate((element) => {
                    const range = document.createRange();
                    range.selectNodeContents(element);
                    const lines = Array.from(range.getClientRects());
                    return lines.at(-1)?.width ?? 0;
                });
                // "noite de Brasília." takes up to 125 px.
                expect(last, String(width)).toBeGreaterThan(130);
            }
            await later(page);
            await page.keyboard.press('Tab');
            await page.keyboard.press('Enter');
            await expect(title(page)).toBeVisible();
            for (const [width, height] of sizes) {
                await page.setViewportSize({ width, height });
                const line = title(page).locator('span').first();
                expect((await boxOf(line)).height, String(width)).toBeLessThan(26);
                expect(await line.evaluate((one) => one.scrollWidth <= one.clientWidth)).toBe(true);
                const whole = await boxOf(panel(page));
                expect(whole.height).toBeCloseTo(156, 1);
                const inside = await boxesOf(panel(page).locator('h2, p, button'));
                expect(Math.min(...inside.map(({ y }) => y))).toBeGreaterThanOrEqual(whole.y);
                expect(Math.max(...inside.map(({ bottom }) => bottom))).toBeLessThanOrEqual(
                    whole.bottom
                );
            }
        });
    });
}

/** Side by side, each as wide as its text asks, or one under the other in the whole width. */
for (const { scale, rows, widths, tolerance } of [
    // The widths of the texts, which each browser measures in its way.
    { scale: 1, rows: 1, widths: [101, 179], tolerance: 1.5 },
    { scale: 1.5, rows: 2, widths: [288, 288], tolerance: 0 },
    { scale: 2, rows: 2, widths: [288, 288], tolerance: 0 },
] as const) {
    test(`with the text at ${String(scale * 100)}%, at 320 px, the buttons are whole`, async ({
        page,
    }) => {
        await page.setViewportSize({ width: 320, height: 568 });
        await openToday(page);
        await press(page, flag(page));
        // Only the text, as Firefox can enlarge it.
        await dialog(page)
            .locator('h2, p, button')
            .evaluateAll((all, by) => {
                for (const one of all as HTMLElement[]) {
                    one.style.fontSize = `${String(parseFloat(getComputedStyle(one).fontSize) * by)}px`;
                }
            }, scale);
        const sheet = dialog(page).locator('> div');
        expect(await sheet.evaluate((one) => one.scrollWidth <= one.clientWidth)).toBe(true);
        const [first, second] = await boxesOf(dialog(page).getByRole('button'));
        if (!first || !second) {
            throw new Error('No buttons');
        }
        expect(first.y === second.y ? 1 : 2).toBe(rows);
        expect(Math.abs(first.width - widths[0])).toBeLessThanOrEqual(tolerance);
        expect(Math.abs(second.width - widths[1])).toBeLessThanOrEqual(tolerance);
        const gap = rows === 1 ? second.x - first.right : second.y - first.bottom;
        expect(gap).toBeCloseTo(8, 1);
        for (const button of [quit(page), keep(page)]) {
            expect(await button.evaluate((one) => one.scrollWidth <= one.clientWidth)).toBe(true);
        }
    });
}

type Place = (sheet: Awaited<ReturnType<typeof boxOf>>, width: number, height: number) => void;
/** On a phone, a sheet from the bottom, as wide as the screen. */
const expectFromBottom: Place = (sheet, width, height) => {
    expect(sheet.bottom).toBe(height);
    expect(sheet.width).toBe(width);
};
/** On a computer, a box in the center. */
const expectInCenter: Place = (sheet, width, height) => {
    expect(sheet.width).toBe(440);
    expect(sheet.x + 220).toBeCloseTo(width / 2, 0);
    expect(Math.abs((sheet.y + sheet.bottom) / 2 - height / 2)).toBeLessThan(1);
};

/** The approved sizes: of the dialog with one line of text, and with two or three. */
for (const { width, height, top, buttons, one, more } of [
    { width: 320, height: 568, top: 24, buttons: [101, 179], one: 160, more: 203 },
    { width: 375, height: 740, top: 24, buttons: [128.5, 206.5], one: 168, more: 189 },
    { width: 740, height: 360, top: 24, buttons: [177, 255], one: 168, more: 189 },
    { width: 768, height: 1024, top: 24, buttons: [177, 255], one: 168, more: 189 },
    { width: 1200, height: 760, top: 24, buttons: [153, 231], one: 172, more: 193 },
] as const) {
    const expectPlace = width < 820 ? expectFromBottom : expectInCenter;

    test(`the approved sizes at ${String(width)} x ${String(height)}`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        await openToday(page);
        const measure = async (whole: number) => {
            await expect(dialog(page)).toBeVisible();
            const sheet = await boxOf(dialog(page).locator('> div'));
            // WebKit and Firefox round the height of a line.
            expect(Math.abs(sheet.height - whole)).toBeLessThanOrEqual(1);
            expectPlace(sheet, width, height);
            // The widths follow those of the texts, which each browser measures in its way.
            const [left, right] = await boxesOf(dialog(page).getByRole('button'));
            if (!left || !right) {
                throw new Error('No buttons');
            }
            expect(Math.abs(left.width - buttons[0])).toBeLessThan(1.5);
            expect(Math.abs(right.width - buttons[1])).toBeLessThan(1.5);
            expect([left.height, right.height]).toEqual([48, 48]);
            expect(right.x - left.right).toBeCloseTo(8, 1);
            const [heading] = await boxesOf(dialog(page).locator('h2'));
            expect((heading?.y ?? 0) - sheet.y).toBeCloseTo(top, 0);
        };
        await press(page, flag(page));
        await measure(more);
        await later(page);
        await page.keyboard.press('Escape');
        await press(page, free(page));
        await ready(page);
        await press(page, flag(page));
        await expect(text(page)).toHaveText(NOT_COUNTED);
        await measure(one);
    });
}

test.describe('in English, at 320 x 568', () => {
    test.use({ viewport: { width: 320, height: 568 }, locale: 'en-US' });

    test('the texts, whole', async ({ page }) => {
        const loss = 'It counts as a loss.';
        await openToday(page, '23:59:50');
        await expect(flag(page)).toHaveAccessibleName('Give up');
        const expectTexts = async (expected: string) => {
            await expect(text(page)).toHaveText(expected);
            await expect(quit(page)).toHaveText('Give up');
            await expect(keep(page)).toHaveText('Keep playing');
            const { x, right, bottom } = await boxOf(dialog(page).locator('> div'));
            expect([x, right, bottom]).toEqual([0, 320, 568]);
            for (const button of [quit(page), keep(page)]) {
                expect(await button.evaluate((b) => b.scrollWidth <= b.clientWidth)).toBe(true);
            }
        };
        await send(page, 'AUDIO');
        await flag(page).click();
        await expectTexts(`${loss} The next daily word comes at midnight in Brasília.`);
        await page.clock.runFor(20_000);
        await expectTexts(loss);
        await page.keyboard.press('Escape');
        await press(page, screenKey(page, 'Free play'));
        await ready(page);
        await press(page, flag(page));
        await expectTexts('It will not count in your statistics.');
        await later(page);
        await page.keyboard.press('Escape');
        await send(page, 'AUDIO');
        await press(page, flag(page));
        await expectTexts(loss);
    });
});

for (const colorScheme of ['dark', 'light'] as const) {
    test.describe(`axe, ${colorScheme}`, () => {
        test.use({ colorScheme });

        test('the dialog, and the end after it', async ({ page }) => {
            // Axe needs a clock that runs.
            await openDaily(page);
            await send(page, 'MILHO');
            expect(await axeViolations(page)).toEqual([]);
            await flag(page).click();
            await expect(dialog(page)).toBeVisible();
            expect(await axeViolations(page)).toEqual([]);
            await page.waitForTimeout(500);
            await quit(page).click();
            await expect(title(page)).toBeFocused();
            expect(await axeViolations(page)).toEqual([]);
        });
    });
}
