import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import {
    ANSWERS,
    NOW,
    axeViolations,
    boardOf,
    boxOf,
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
    reachWave,
    screenKey,
    send,
    tabTo,
    test,
    type,
} from './helpers';

test.use({ viewport: { width: 375, height: 740 }, colorScheme: 'light' });

const DAILY = 'token.game.daily.pt';
const FREE = 'token.game.free.pt';
const CHOICES = 'token.choices';
const LOSS = ['AUDIO', 'MILHO', 'LIMPO', 'LENCO', 'LINHO', 'LIMBO'];
const LOSS_SHOWN = ['ÁUDIO', 'MILHO', 'LIMPO', 'LENÇO', 'LINHO', 'LIMBO'];
const MISSING = 'Faltam letras';
const ARRIVED = 'A palavra de hoje já chegou';

/** The date of LIMÃO, and the ones around it. */
const TODAY = dateOf('LIMÃO');
const wordAfter = (days: number) => ANSWERS[ANSWERS.indexOf('LIMÃO') + days] ?? '';
const TOMORROW = dateOf(wordAfter(1));
const YESTERDAY = dateOf(wordAfter(-1));

const plain = (word: string) => word.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const title = (page: Page) => page.locator('main h2');
const note = (page: Page) => page.locator('main p');
const daily = (page: Page) => screenKey(page, 'Palavra do dia');
const free = (page: Page) => screenKey(page, 'Jogo livre');
const playNow = (page: Page) => screenKey(page, 'Jogar agora');
/** With the keyboard: for 500 ms after its width changes, the switch ignores the pointer. */
async function choose(page: Page, mode: (page: Page) => Locator) {
    await mode(page).focus();
    await page.keyboard.press('Enter');
}
const again = (page: Page) => screenKey(page, 'Jogar de novo');
const notice = (page: Page) => page.getByRole('dialog');
const reload = (page: Page) => page.reload({ waitUntil: 'networkidle' });
const scrollOf = (page: Page) => page.evaluate(() => Math.round(window.scrollY));
const focusedTag = (page: Page) => page.evaluate(() => document.activeElement?.tagName);
const ready = (page: Page) => expect(page.locator('[data-current]')).toHaveCount(5);
const running = (page: Page) => page.evaluate(() => document.getAnimations().length);

/** Stops the clock at an instant of this date, after the one it shows. */
const stopAt = (page: Page, time: string, date = TODAY) =>
    page.clock.pauseAt(inBrasilia(`${date}T${time}`));
/** Changes the time without any timer, as a device that slept or whose clock was set. */
const setClock = (page: Page, time: string, date = TODAY) =>
    page.clock.setSystemTime(inBrasilia(`${date}T${time}`));
/** As a browser says that the page is on the screen again. */
const comeBack = (page: Page) =>
    page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));

interface Entry {
    version: number;
    id: string;
    date?: string;
    game: { answer: string; guesses: string[]; gaveUp: boolean };
}
const entry = (page: Page, name: string) =>
    page.evaluate(
        (key) => JSON.parse(localStorage.getItem(key) ?? 'null') as unknown,
        name
    ) as Promise<Entry>;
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

/** The two games going on, each with a guess and letters typed. The daily word is on the screen. */
async function openBoth(page: Page) {
    await openDaily(page);
    await send(page, 'MILHO');
    await type(page, 'LI');
    await nextAnswer(page, 'SABIÁ', 'LIMÃO');
    await free(page).click();
    await expectBoard(page);
    await send(page, 'AUDIO');
    await type(page, 'CAMP');
    await daily(page).click();
    await expectBoard(page, 'MILHO', 'LI');
}

test.describe('AC-MODE-01 and AC-MODE-10: switching', () => {
    test('the first visit opens the daily word, and the last mode opens later', async ({
        page,
    }) => {
        await openDaily(page);
        await expect(daily(page)).toHaveAttribute('aria-pressed', 'true');
        await expect(free(page)).toHaveAttribute('aria-pressed', 'false');
        expect(await entry(page, CHOICES)).toBeNull();
        expect(await entry(page, DAILY)).toEqual({
            version: 1,
            id: expect.stringMatching(/^[0-9a-z-]+$/) as unknown,
            date: TODAY,
            game: { answer: 'LIMÃO', guesses: [], gaveUp: false },
        });
        // A game is started only when it is shown.
        expect(await entry(page, FREE)).toBeNull();

        await free(page).click();
        await expect(free(page)).toHaveAttribute('aria-pressed', 'true');
        await expect(daily(page)).toHaveAttribute('aria-pressed', 'false');
        expect(await entry(page, CHOICES)).toEqual({ version: 1, mode: 'free' });
        expect(await entry(page, FREE)).not.toHaveProperty('date');
        await reload(page);
        await expect(free(page)).toHaveAttribute('aria-pressed', 'true');
        await daily(page).click();
        await reload(page);
        await expect(daily(page)).toHaveAttribute('aria-pressed', 'true');
    });

    test('after slice 07, with a free game and a theme saved', async ({ page }) => {
        await openDaily(page);
        await forgetGame(page);
        const game = { answer: 'SABIÁ', guesses: ['ÁUDIO'], gaveUp: false };
        await put(page, FREE, { version: 1, id: 'one', game });
        await put(page, CHOICES, { version: 1, theme: 'dark' });
        await reload(page);
        await expect(daily(page)).toHaveAttribute('aria-pressed', 'true');
        await expectBoard(page);
        await free(page).click();
        await expectBoard(page, 'ÁUDIO');
        expect(await entry(page, FREE)).toEqual({ version: 1, id: 'one', game });
        expect(await entry(page, CHOICES)).toEqual({ version: 1, theme: 'dark', mode: 'free' });
    });

    test('each keeps its letters, and after a reload only its guesses', async ({ page }) => {
        await openBoth(page);
        const mark = (letter: string) => screenKey(page, letter);
        await expect(mark('I')).toHaveAttribute('data-mark', 'correct');
        await expect(mark('D')).not.toHaveAttribute('data-mark');
        await free(page).click();
        await expectBoard(page, 'ÁUDIO', 'CAMP');
        await expect(mark('D')).toHaveAttribute('data-mark', 'absent');
        await expect(mark('H')).not.toHaveAttribute('data-mark');
        await type(page, 'O');
        await daily(page).click();
        await type(page, 'M');
        await free(page).click();
        await expectBoard(page, 'ÁUDIO', 'CAMPO');
        await daily(page).click();
        await expectBoard(page, 'MILHO', 'LIM');

        await reload(page);
        await expectBoard(page, 'MILHO');
        await free(page).click();
        await expectBoard(page, 'ÁUDIO');
    });

    test('the theme and the mode are both kept', async ({ page }) => {
        await openDaily(page);
        const theme = page.getByRole('button', { name: /^Usar tema/ });
        await theme.click();
        await free(page).click();
        await theme.click();
        await theme.click();
        expect(await entry(page, CHOICES)).toEqual({ version: 1, theme: 'dark', mode: 'free' });
        await reload(page);
        await expect(theme).toHaveAccessibleName('Usar tema claro');
        await expect(free(page)).toHaveAttribute('aria-pressed', 'true');
    });

    test('the message leaves, and does not come back', async ({ page }) => {
        await openDaily(page);
        await stopAt(page, '13:00:00');
        await page.keyboard.press('Enter');
        const message = screenKey(page, MISSING);
        await expect(message).toBeVisible();
        // The message covers the switch, so it is reached with Tab.
        await tabTo(page, 'Jogo livre');
        await page.keyboard.press('Enter');
        await expect(message).toHaveCount(0);
        await expect(free(page)).toBeFocused();
        await page.keyboard.press('Shift+Tab');
        await page.keyboard.press('Enter');
        await expect(daily(page)).toBeFocused();
        await expect(message).toHaveCount(0);
    });

    test('while the words load: its game opens when they arrive, on the date of then', async ({
        page,
    }) => {
        let arrive: () => void = () => undefined;
        const arrived = new Promise<void>((resolve) => {
            arrive = resolve;
        });
        await page.route('**/pt*.txt', async (route) => {
            await arrived;
            await route.continue();
        });
        await page.clock.install({ time: inBrasilia(`${TODAY}T23:59:00`) });
        await page.goto('./');
        await expect(screenKey(page, 'A')).toBeDisabled();
        await free(page).click();
        await expect(free(page)).toHaveAttribute('aria-pressed', 'true');
        await daily(page).click();
        await expect(screenKey(page, 'A')).toBeDisabled();
        await stopAt(page, '00:00:30', TOMORROW);
        arrive();
        await ready(page);
        expect(await entry(page, DAILY)).toMatchObject({
            date: TOMORROW,
            game: { answer: wordAfter(1) },
        });
        expect(await entry(page, FREE)).toBeNull();
    });

    test('the button of the mode selected does nothing', async ({ page }) => {
        await openDaily(page);
        await type(page, 'LI');
        const before = await entry(page, DAILY);
        await daily(page).click();
        await expectBoard(page, 'LI');
        expect(await entry(page, CHOICES)).toBeNull();
        expect(await entry(page, DAILY)).toEqual(before);
    });

    test('after "Jogar de novo", the keys of the other game answer at once', async ({ page }) => {
        await openBoth(page);
        await free(page).click();
        await page.keyboard.press('Backspace');
        for (let letter = 0; letter < 3; letter++) {
            await page.keyboard.press('Backspace');
        }
        await send(page, 'SABIA');
        await page.clock.runFor(500);
        await stopAt(page, '18:00:00');
        await again(page).click();
        await expectBoard(page);
        await screenKey(page, 'Q').click();
        await expectBoard(page);
        await choose(page, daily);
        await screenKey(page, 'M').click();
        await expectBoard(page, 'MILHO', 'LIM');
    });
});

test.describe('switching with motion', () => {
    test.use({ reducedMotion: 'no-preference' });

    async function openHeldDaily(page: Page) {
        await holdAnimations(page);
        await openDaily(page);
    }
    async function sendHeld(page: Page, word: string) {
        await type(page, word);
        await finish(page);
        await page.keyboard.press('Enter');
    }

    test('during a reveal, and back: everything still, with the guess', async ({ page }) => {
        await openHeldDaily(page);
        await sendHeld(page, 'MILHO');
        await reach(page, 500);
        // The mode already selected does not end it.
        const before = await running(page);
        expect(before).toBeGreaterThan(0);
        await daily(page).click();
        expect(await running(page)).toBe(before);
        await expect(page.locator('[data-current]')).toHaveCount(0);

        await free(page).click();
        await ready(page);
        await expectBoard(page);
        expect(await running(page)).toBe(0);
        await expect(page.locator('button[data-mark]')).toHaveCount(0);
        await daily(page).click();
        await expectBoard(page, 'MILHO');
        await ready(page);
        expect(await running(page)).toBe(0);
        await expect(pieces(page).nth(1)).toHaveAttribute('data-state', 'correct');
        await expect(screenKey(page, 'I')).toHaveAttribute('data-mark', 'correct');
        // The next guess is revealed as always.
        await sendHeld(page, 'LIMPO');
        expect(await running(page)).toBe(10);
    });

    for (const step of ['reveal', 'wave'] as const) {
        test(`during the ${step} of a win, and back: the panel, without the focus`, async ({
            page,
        }) => {
            await openHeldDaily(page);
            await sendHeld(page, 'LIMAO');
            if (step === 'wave') {
                await reachWave(page);
            }
            await free(page).click();
            await ready(page);
            expect(await running(page)).toBe(0);
            await expect(page.locator('[data-waving]')).toHaveCount(0);
            await daily(page).click();
            await expect(title(page)).toHaveText('Você acertou em 1 tentativa');
            expect(await running(page)).toBe(0);
            expect(await focusedTag(page)).toBe('BODY');
            await expectBoard(page, 'LIMÃO');
        });
    }

    test('during a hop and a shake: neither goes on in the other game', async ({ page }) => {
        await openHeldDaily(page);
        await type(page, 'L');
        await page.keyboard.press('Enter');
        expect(await running(page)).toBe(2);
        await tabTo(page, 'Jogo livre');
        await page.keyboard.press('Enter');
        await expectBoard(page);
        expect(await running(page)).toBe(0);
    });

    test('with as many guesses and more letters in one, no letter hops', async ({ page }) => {
        await openHeldDaily(page);
        await type(page, 'L');
        await free(page).click();
        await type(page, 'CAMP');
        await finish(page);
        await daily(page).click();
        await expectBoard(page, 'L');
        expect(await running(page)).toBe(0);
        await free(page).click();
        await expectBoard(page, 'CAMP');
        expect(await running(page)).toBe(0);
    });

    test('the date changes during the reveal of the first guess: the game stays', async ({
        page,
    }) => {
        await openHeldDaily(page);
        await stopAt(page, '23:59:59');
        await sendHeld(page, 'MILHO');
        await reach(page, 500);
        await page.clock.runFor(2000);
        expect(await running(page)).toBeGreaterThan(0);
        await finish(page);
        await ready(page);
        await expectBoard(page, 'MILHO');
        expect((await entry(page, DAILY)).date).toBe(TODAY);
    });
});

test.describe('a press going on when another board comes', () => {
    for (const key of ['Q', 'Apagar letra'] as const) {
        test(`"${key}" held while the physical keyboard switches`, async ({ page }) => {
            await openBoth(page);
            // Backspace held would delete by itself.
            await stopAt(page, '18:00:00');
            await screenKey(page, key).hover();
            await page.mouse.down();
            await tabTo(page, 'Jogo livre', 'Shift+Tab');
            await expect(screenKey(page, key)).toHaveAttribute('data-pressed', 'true');
            await page.keyboard.press('Enter');
            await expectBoard(page, 'ÁUDIO', 'CAMP');
            await expect(screenKey(page, key)).toHaveAttribute('data-pressed', 'false');
            // Longer than Backspace takes to repeat.
            await page.clock.runFor(1000);
            await page.mouse.up();
            await type(page, 'O');
            await expectBoard(page, 'ÁUDIO', 'CAMPO');
            await daily(page).click();
            await expectBoard(page, 'MILHO', 'LI');
        });

        test(`"${key}" held while the date replaces the board`, async ({ page }) => {
            await openDaily(page);
            await stopAt(page, '23:59:59.800');
            await type(page, 'LI');
            await screenKey(page, key).hover();
            await page.mouse.down();
            await expect(screenKey(page, key)).toHaveAttribute('data-pressed', 'true');
            await page.clock.runFor(200);
            await expectBoard(page);
            await expect(screenKey(page, key)).toHaveAttribute('data-pressed', 'false');
            await type(page, 'AB');
            await page.clock.runFor(1000);
            await page.mouse.up();
            await type(page, 'C');
            await expectBoard(page, 'ABC');
        });
    }

    /** Backspace held on the physical keyboard, going on from `down`. */
    const repeat = async (page: Page, times: number) => {
        for (let time = 0; time < times; time++) {
            await page.keyboard.down('Backspace');
        }
    };

    test('the physical Backspace held while the mouse switches, there and back', async ({
        page,
    }) => {
        await openBoth(page);
        await type(page, 'MP');
        // As when the window loses the focus: the page never hears of a release.
        await page.evaluate(() => {
            window.addEventListener(
                'keyup',
                (event) => {
                    event.stopImmediatePropagation();
                },
                true
            );
        });
        await repeat(page, 2);
        await expectBoard(page, 'MILHO', 'LI');
        await free(page).click();
        await expectBoard(page, 'ÁUDIO', 'CAMP');
        await repeat(page, 3);
        await expectBoard(page, 'ÁUDIO', 'CAMP');
        await daily(page).click();
        await repeat(page, 3);
        await expectBoard(page, 'MILHO', 'LI');
        await free(page).click();
        await repeat(page, 1);
        await expectBoard(page, 'ÁUDIO', 'CAMP');

        // A new press works at once, and repeats.
        await page.keyboard.up('Backspace');
        await repeat(page, 1);
        await expectBoard(page, 'ÁUDIO', 'CAM');
        await repeat(page, 2);
        await expectBoard(page, 'ÁUDIO', 'C');
        await daily(page).click();
        await expectBoard(page, 'MILHO', 'LI');
    });

    test('the physical Backspace held while the date replaces the board', async ({ page }) => {
        await openDaily(page);
        await stopAt(page, '23:59:59');
        await type(page, 'LIMPO');
        await repeat(page, 2);
        await expectBoard(page, 'LIM');
        await page.clock.runFor(1000);
        await expectBoard(page);
        await type(page, 'ABC');
        await repeat(page, 2);
        await expectBoard(page, 'ABC');
        await page.keyboard.up('Backspace');
        await repeat(page, 2);
        await expectBoard(page, 'A');
    });

    test('on the button of a panel, while the keyboard switches to the other panel', async ({
        page,
    }) => {
        await openDaily(page);
        await send(page, 'LIMAO');
        await nextAnswer(page, 'SABIÁ', 'LIMÃO');
        await choose(page, free);
        await send(page, 'SABIA');
        await choose(page, daily);
        await stopAt(page, '00:00:10', TOMORROW);
        await free(page).click();
        await again(page).hover();
        await page.mouse.down();
        await tabTo(page, 'Palavra do dia', 'Shift+Tab');
        await page.keyboard.press('Enter');
        await expect(playNow(page)).toBeVisible();
        await page.mouse.up();
        await page.waitForTimeout(100);
        await expectBoard(page, 'LIMÃO');
        await free(page).click();
        await expectBoard(page, 'SABIÁ');
    });

    test('a key reached with Tab keeps the focus when the date replaces the board', async ({
        page,
    }) => {
        await openDaily(page);
        await stopAt(page, '23:59:59');
        await type(page, 'LI');
        await tabTo(page, 'E');
        await page.clock.runFor(1000);
        await expectBoard(page);
        await expect(screenKey(page, 'E')).toBeFocused();
        await page.keyboard.press('Enter');
        await expectBoard(page, 'E');
    });
});

test.describe('the panel of the other mode', () => {
    /** Both games ended, the free one on the screen. */
    async function openEnded(page: Page) {
        await openDaily(page);
        await send(page, 'LIMAO');
        await expect(title(page)).toBeFocused();
        await nextAnswer(page, 'SABIÁ', 'LIMÃO');
        await choose(page, free);
        await send(page, 'SABIA');
        await expect(title(page)).toBeFocused();
    }

    test('answers at once, and the title does not take the focus', async ({ page }) => {
        await openEnded(page);
        await stopAt(page, '18:00:00');
        await tabTo(page, 'Palavra do dia');
        await page.keyboard.press('Enter');
        await expect(note(page)).toHaveText('Próxima palavra em 06:00:00');
        await expect(daily(page)).toBeFocused();
        await tabTo(page, 'Jogo livre');
        await page.keyboard.press('Enter');
        await expect(free(page)).toBeFocused();
        await again(page).click();
        await expectBoard(page);
    });

    test('on a phone on its side: the page at its top, and later the end shows its panel', async ({
        page,
    }) => {
        await page.setViewportSize({ width: 740, height: 360 });
        await openDaily(page);
        await send(page, 'LIMAO');
        await expect.poll(() => scrollOf(page)).toBeGreaterThan(0);
        await nextAnswer(page, 'SABIÁ', 'LIMÃO');
        await page.waitForTimeout(500);
        await free(page).click();
        expect(await scrollOf(page)).toBe(0);
        await page.waitForTimeout(500);
        // Scrolled a little, with the switch still whole: a click alone would not move the page.
        await page.evaluate(() => {
            window.scrollTo(0, 30);
        });
        await daily(page).click();
        await expect(title(page)).toHaveCount(1);
        await page.waitForTimeout(100);
        expect(await scrollOf(page)).toBe(0);
        await expect(daily(page)).toBeInViewport({ ratio: 1 });

        await page.waitForTimeout(500);
        await free(page).click();
        await send(page, 'SABIA');
        await expect(title(page)).toBeFocused();
        expect(await scrollOf(page)).toBeGreaterThan(0);
        const { y, bottom } = await boxOf(panel(page));
        expect(y).toBeGreaterThanOrEqual(0);
        expect(bottom).toBeLessThanOrEqual(360);

        // A saved game never shown before is not an opening either.
        await reload(page);
        await expect.poll(() => scrollOf(page)).toBeGreaterThan(0);
        await tabTo(page, 'Palavra do dia');
        await page.keyboard.press('Enter');
        await expectBoard(page, 'LIMÃO');
        expect(await scrollOf(page)).toBe(0);
    });

    for (const { how, expectFocus } of [
        {
            how: 'the keyboard',
            expectFocus: async (page: Page) => {
                await expect(daily(page)).toBeFocused();
            },
        },
        {
            how: 'a click',
            expectFocus: async (page: Page) => {
                await expect(title(page)).not.toBeFocused();
            },
        },
    ]) {
        test(`the mode is not saved, switching with ${how}: the notice, then the focus`, async ({
            page,
        }) => {
            await page.setViewportSize({ width: 740, height: 360 });
            await openEnded(page);
            await refuseWriting(page);
            if (how === 'the keyboard') {
                await tabTo(page, 'Palavra do dia');
                await page.keyboard.press('Enter');
            } else {
                await page.waitForTimeout(500);
                await daily(page).click();
            }
            await expect(notice(page)).toBeVisible();
            await expect(title(page)).toHaveText('Você acertou em 1 tentativa');
            await page.waitForTimeout(500);
            await page.keyboard.press('Escape');
            await expect(notice(page)).toHaveCount(0);
            await expectFocus(page);
            expect(await scrollOf(page)).toBe(0);
            await expectBoard(page, 'LIMÃO');
        });
    }
});

for (const timezoneId of ['Asia/Tokyo', 'America/Los_Angeles', 'UTC']) {
    test.describe(`AC-MODE-03: a device in ${timezoneId}`, () => {
        test.use({ timezoneId });

        test('the date, the word and the time left are of Brasília', async ({ page }) => {
            await openDaily(page, `${TODAY}T23:58:00`);
            await stopAt(page, '23:59:59');
            await send(page, 'LIMAO');
            await expect(note(page)).toHaveText('Próxima palavra em 00:00:01');
            expect((await entry(page, DAILY)).date).toBe(TODAY);
            await reload(page);
            await expect(note(page)).toHaveText('Próxima palavra em 00:00:01');
            await page.clock.runFor(1000);
            await expect(note(page)).toHaveText(ARRIVED);
            await reload(page);
            await ready(page);
            await expectBoard(page);
            expect(await entry(page, DAILY)).toMatchObject({
                date: TOMORROW,
                game: { answer: wordAfter(1), guesses: [] },
            });
        });
    });
}

test.describe('AC-MODE-02: the word of a date', () => {
    for (const [date, answer] of [
        ['2026-12-31', ANSWERS.at(-1)],
        ['2027-01-01', ANSWERS[0]],
        [dateOf(ANSWERS.at(-1) ?? ''), ANSWERS.at(-1)],
        [new Date(Date.UTC(2027, 0, 1 + ANSWERS.length)).toISOString().slice(0, 10), ANSWERS[0]],
    ] as const) {
        test(`${date}: ${String(answer)}`, async ({ page }) => {
            await openDaily(page, `${date}T12:00:00`);
            await send(page, plain(answer ?? ''));
            await expect(title(page)).toHaveText('Você acertou em 1 tentativa');
            await expectBoard(page, answer ?? '');
            expect((await entry(page, DAILY)).date).toBe(date);
        });
    }
});

test.describe('AC-MODE-04: the end of the daily word', () => {
    for (const [end, words, shown, text] of [
        ['a win', ['MILHO', 'LIMAO'], ['MILHO', 'LIMÃO'], 'Você acertou em 2 tentativas'],
        ['a loss', LOSS, LOSS_SHOWN, 'A palavra era LIMÃO'],
    ] as const) {
        test(`${end}: the time left, no way to play again, also after a reload`, async ({
            page,
        }) => {
            await openDaily(page);
            await stopAt(page, '19:47:24');
            await send(page, ...words);
            const ended = async () => {
                await expect(title(page)).toHaveText(text);
                await expect(note(page)).toHaveText('Próxima palavra em 04:12:36');
                await expect(page.locator('main button')).toHaveText([
                    'Compartilhar',
                    'Estatísticas',
                ]);
                await expectBoard(page, ...shown);
            };
            await ended();
            await expect(title(page)).toBeFocused();
            const saved = await entry(page, DAILY);
            await reload(page);
            await ended();
            expect(await focusedTag(page)).toBe('BODY');
            expect(await entry(page, DAILY)).toEqual(saved);
            await send(page, 'ABC');
            await ended();
            await page.clock.runFor(1000);
            await expect(note(page)).toHaveText('Próxima palavra em 04:12:35');
        });
    }

    test('the time counts every second to zero, and then the new word is offered', async ({
        page,
    }) => {
        await openDaily(page);
        await stopAt(page, '23:59:49.300');
        await send(page, 'LIMAO');
        await expect(title(page)).toBeFocused();
        await page.evaluate(() => {
            const seen: string[] = [];
            const line = document.querySelector('main p');
            const look = () => {
                const text = line?.textContent ?? '';
                if (seen.at(-1) !== text) {
                    seen.push(text);
                }
                document.title = seen.join('|');
            };
            look();
            new MutationObserver(look).observe(document.body, {
                subtree: true,
                childList: true,
                characterData: true,
            });
        });
        // In small steps, because `runFor` runs everything before the page observes anything.
        const texts = [title(page), note(page)];
        const places = async () => Promise.all(texts.map(async (one) => (await boxOf(one)).y));
        const before = await places();
        for (let step = 0; step < 44; step++) {
            await page.clock.runFor(250);
        }
        await expect(page).toHaveTitle(
            [
                ...Array.from(
                    { length: 11 },
                    (_, second) =>
                        `Próxima palavra em 00:00:${String(11 - second).padStart(2, '0')}`
                ),
                ARRIVED,
            ].join('|')
        );
        expect(await places()).toEqual(before);
        await expect(title(page)).toBeFocused();
        const whole = await boxOf(panel(page));
        const button = await boxOf(playNow(page));
        // Half of it, less the gap: the other one is "Compartilhar".
        expect(button.width).toBeCloseTo((whole.width - 16) / 2, 0);
    });

    test('the new button ignores touches for 500 ms, and then starts the word of today', async ({
        page,
    }) => {
        await openDaily(page);
        await stopAt(page, '23:59:59');
        await send(page, 'LIMAO');
        await page.clock.runFor(1000);
        await playNow(page).click();
        await page.clock.runFor(499);
        await playNow(page).click();
        await expectBoard(page, 'LIMÃO');
        // Begun too early, it does not count later.
        await playNow(page).hover();
        await page.mouse.down();
        await page.clock.runFor(1);
        await page.mouse.up();
        await expectBoard(page, 'LIMÃO');
        await playNow(page).click();
        await expectBoard(page);
        await ready(page);
        expect(await entry(page, DAILY)).toMatchObject({
            date: TOMORROW,
            game: { answer: wordAfter(1), guesses: [] },
        });
        await type(page, 'A');
        await expectBoard(page, 'A');
    });

    test('a saved panel, once the date has changed: the button also waits', async ({ page }) => {
        await openDaily(page);
        await stopAt(page, '23:59:58');
        await send(page, 'LIMAO');
        await reload(page);
        await page.clock.runFor(2000);
        await playNow(page).click();
        await expectBoard(page, 'LIMÃO');
        await page.clock.runFor(500);
        await playNow(page).click();
        await expectBoard(page);
    });

    test('"Jogar agora" two days later starts the word of that day', async ({ page }) => {
        await openDaily(page);
        await stopAt(page, '13:00:00');
        await send(page, 'LIMAO');
        const later = dateOf(wordAfter(2));
        await setClock(page, '10:00:00', later);
        await comeBack(page);
        await expect(note(page)).toHaveText(ARRIVED);
        await page.clock.runFor(500);
        await playNow(page).click();
        await expectBoard(page);
        expect(await entry(page, DAILY)).toMatchObject({
            date: later,
            game: { answer: wordAfter(2) },
        });
    });

    test('the clock goes back a day, and then to the date of the game', async ({ page }) => {
        await openDaily(page);
        await stopAt(page, '13:00:00');
        await send(page, 'LIMAO');
        const saved = await entry(page, DAILY);
        await setClock(page, '13:00:00', YESTERDAY);
        await page.clock.runFor(1000);
        await expect(note(page)).toHaveText(ARRIVED);
        await page.clock.runFor(500);

        // Back again, and the button is pressed before anything else happens.
        await setClock(page, '14:00:00');
        await playNow(page).click();
        await expect(note(page)).toHaveText('Próxima palavra em 10:00:00');
        await expect(playNow(page)).toHaveCount(0);
        await expectBoard(page, 'LIMÃO');
        expect(await entry(page, DAILY)).toEqual(saved);

        await setClock(page, '14:00:00', YESTERDAY);
        await page.clock.runFor(1500);
        await playNow(page).click();
        await expectBoard(page);
        expect(await entry(page, DAILY)).toMatchObject({
            date: YESTERDAY,
            game: { answer: wordAfter(-1) },
        });
    });
});

test.describe('AC-MODE-05: the date changes with guesses', () => {
    test('nothing changes until the end, whose panel already offers the new word', async ({
        page,
    }) => {
        await openDaily(page);
        await stopAt(page, '23:59:59');
        await send(page, 'AUDIO', 'MILHO', 'LIMPO');
        await type(page, 'LI');
        await page.clock.runFor(5000);
        await comeBack(page);
        await expectBoard(page, 'ÁUDIO', 'MILHO', 'LIMPO', 'LI');

        // Neither does switching.
        await free(page).click();
        await daily(page).click();
        await expectBoard(page, 'ÁUDIO', 'MILHO', 'LIMPO', 'LI');
        await send(page, 'MAO');
        await expect(title(page)).toHaveText('Você acertou em 4 tentativas');
        await expect(title(page)).toBeFocused();
        await expect(note(page)).toHaveText(ARRIVED);
        expect(await entry(page, DAILY)).toMatchObject({
            date: TODAY,
            game: { guesses: ['ÁUDIO', 'MILHO', 'LIMPO', 'LIMÃO'] },
        });
        // A second touch on Enter would land on it.
        await page.clock.runFor(499);
        await playNow(page).click();
        await expectBoard(page, 'ÁUDIO', 'MILHO', 'LIMPO', 'LIMÃO');
        await page.clock.runFor(1);
        await playNow(page).click();
        await expectBoard(page);
        expect((await entry(page, DAILY)).date).toBe(TOMORROW);
    });

    for (const [state, words] of [
        ['not finished', ['MILHO']],
        ['finished', ['LIMAO']],
    ] as const) {
        test(`${state}, a reload on the next date gives its word`, async ({ page }) => {
            await openDaily(page);
            await send(page, ...words);
            await stopAt(page, '09:00:00', TOMORROW);
            await reload(page);
            await ready(page);
            await expectBoard(page);
            expect(await entry(page, DAILY)).toMatchObject({
                date: TOMORROW,
                game: { answer: wordAfter(1), guesses: [] },
            });
        });
    }

    test('a saved game of a later date is replaced when the page loads', async ({ page }) => {
        await openDaily(page);
        const game = { answer: wordAfter(1), guesses: ['ÁUDIO'], gaveUp: false };
        await put(page, DAILY, { version: 1, id: 'one', date: TOMORROW, game });
        await reload(page);
        await ready(page);
        await expectBoard(page);
        expect(await entry(page, DAILY)).toMatchObject({
            date: TODAY,
            game: { answer: 'LIMÃO', guesses: [] },
        });
    });

    test('one never shown since the page loaded is replaced when it is', async ({ page }) => {
        await openDaily(page);
        await send(page, 'MILHO');
        await free(page).click();
        await reload(page);
        await expect(free(page)).toHaveAttribute('aria-pressed', 'true');
        await stopAt(page, '09:00:00', TOMORROW);
        expect((await entry(page, DAILY)).date).toBe(TODAY);
        await daily(page).click();
        await expectBoard(page);
        expect((await entry(page, DAILY)).date).toBe(TOMORROW);
    });
});

test.describe('AC-MODE-09: a board without guesses', () => {
    const isOfTomorrow = async (page: Page) => {
        await expectBoard(page);
        await expect(screenKey(page, MISSING)).toHaveCount(0);
        await ready(page);
        expect(await entry(page, DAILY)).toMatchObject({
            date: TOMORROW,
            game: { answer: wordAfter(1), guesses: [] },
        });
    };

    test('moves to the new word at midnight, with no letters and no message', async ({ page }) => {
        await openDaily(page);
        await stopAt(page, '23:59:59');
        await send(page, 'LIM');
        await expect(screenKey(page, MISSING)).toBeVisible();
        await page.clock.runFor(999);
        await expectBoard(page, 'LIM');
        await page.clock.runFor(1);
        await isOfTomorrow(page);
        await send(page, plain(wordAfter(1)));
        await expect(title(page)).toHaveText('Você acertou em 1 tentativa');
    });

    test('moves to the word of an earlier date when the clock goes back', async ({ page }) => {
        await openDaily(page);
        await stopAt(page, '13:00:00');
        await type(page, 'LIM');
        await setClock(page, '13:00:00', YESTERDAY);
        await page.clock.runFor(1000);
        await expectBoard(page);
        expect(await entry(page, DAILY)).toMatchObject({
            date: YESTERDAY,
            game: { answer: wordAfter(-1), guesses: [] },
        });
    });

    test('when the page becomes visible again', async ({ page }) => {
        await openDaily(page);
        await stopAt(page, '13:00:00');
        await type(page, 'LIM');
        await setClock(page, '09:00:00', TOMORROW);
        await expectBoard(page, 'LIM');
        await comeBack(page);
        await isOfTomorrow(page);
    });

    for (const how of ['a letter', 'Enter', 'a key of the screen'] as const) {
        test(`when the device slept and the first thing is ${how}, which is lost`, async ({
            page,
        }) => {
            await openDaily(page);
            await stopAt(page, '13:00:00');
            await type(page, 'MILHO');
            await setClock(page, '09:00:00', TOMORROW);
            if (how === 'a key of the screen') {
                await screenKey(page, 'Apagar letra').click();
            } else {
                await page.keyboard.press(how === 'Enter' ? 'Enter' : 'A');
            }
            await isOfTomorrow(page);
            await type(page, 'B');
            await expectBoard(page, 'B');
        });
    }

    test('when the date changes in free play, and the player switches', async ({ page }) => {
        await openDaily(page);
        await stopAt(page, '23:59:59');
        await type(page, 'LIM');
        await free(page).click();
        await type(page, 'CA');
        await page.clock.runFor(5000);
        await expectBoard(page, 'CA');
        expect((await entry(page, DAILY)).date).toBe(TODAY);
        await daily(page).click();
        await isOfTomorrow(page);
    });
});

test.describe('AC-DATA-04: a saved daily game that is not accepted', () => {
    const good = { answer: 'LIMÃO', guesses: ['ÁUDIO'], gaveUp: false };
    for (const [name, saved] of [
        ['has a date that does not exist', { id: 'one', date: '2027-02-30', game: good }],
        ['has no date', { id: 'one', game: good }],
        ['is damaged', { id: 'one', date: TODAY, game: { ...good, guesses: ['LIMA'] } }],
    ] as const) {
        test(`${name}: a new game for today, and the rest is kept`, async ({ page }) => {
            await openBoth(page);
            await page.getByRole('button', { name: /^Usar tema/ }).click();
            const other = await entry(page, FREE);
            await put(page, DAILY, { version: 1, ...saved });
            await reload(page);
            await expectBoard(page);
            await ready(page);
            const now = await entry(page, DAILY);
            expect(now).toMatchObject({ date: TODAY, game: { answer: 'LIMÃO', guesses: [] } });
            expect(now.id).not.toBe('one');
            await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
            expect(await entry(page, FREE)).toEqual(other);
            await expect(notice(page)).toHaveCount(0);
        });
    }

    test('AC-MODE-07 and AC-MODE-04: one given up is accepted, and is still finished', async ({
        page,
    }) => {
        await openDaily(page);
        const game = { ...good, gaveUp: true };
        await put(page, DAILY, { version: 1, id: 'one', date: TODAY, game });
        await reload(page);
        await expectBoard(page, 'ÁUDIO');
        await expect(title(page)).toHaveText('Você desistiu. A palavra era LIMÃO');
        await expect(note(page)).toContainText('Próxima palavra em');
        expect(await entry(page, DAILY)).toMatchObject({ id: 'one', game });
    });

    test('one of today with another answer goes on with it', async ({ page }) => {
        await openDaily(page);
        const game = { answer: 'SABIÁ', guesses: ['ÁUDIO'], gaveUp: false };
        await put(page, DAILY, { version: 1, id: 'one', date: TODAY, game });
        await reload(page);
        await expectBoard(page, 'ÁUDIO');
        await send(page, 'SABIA');
        await expect(title(page)).toHaveText('Você acertou em 2 tentativas');
        await expectBoard(page, 'ÁUDIO', 'SABIÁ');
    });
});

test('AC-MODE-06: the draw that would give the daily word gives another', async ({ page }) => {
    // The position of the daily word, both by a draw among all the answers and by one without it.
    const position = 4;
    const words: string[] = [];
    for (const count of [ANSWERS.length, ANSWERS.length - 1]) {
        await page.addInitScript(
            (constant) => {
                Math.random = () => constant;
            },
            (position + 0.5) / count
        );
        await page.clock.setSystemTime(NOW);
        await open(page, './');
        await free(page).click();
        await expectBoard(page);
        const { game } = await entry(page, FREE);
        words.push(game.answer);
        expect((await entry(page, DAILY)).game.answer).toBe(ANSWERS[position]);
        await forgetGame(page);
    }
    expect(words).toEqual([ANSWERS[position + 1], ANSWERS[position + 1]]);
});

test('AC-DATA-03: both games in memory, with one notice', async ({ page }) => {
    await openDaily(page);
    await refuseWriting(page);
    await send(page, 'MILHO');
    await expect(notice(page)).toBeVisible();
    await page.waitForTimeout(500);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
    await free(page).click();
    await expectBoard(page);
    await send(page, 'AUDIO');
    await daily(page).click();
    await expectBoard(page, 'MILHO');
    await free(page).click();
    await expectBoard(page, 'ÁUDIO');
    await expect(notice(page)).toHaveCount(0);
});

test.describe('on a touch screen', () => {
    test.use({ hasTouch: true });

    test('the physical Backspace held while a touch switches', async ({ page }) => {
        await openBoth(page);
        await page.keyboard.down('Backspace');
        await expectBoard(page, 'MILHO', 'L');
        await free(page).tap();
        await page.keyboard.down('Backspace');
        await page.keyboard.down('Backspace');
        await expectBoard(page, 'ÁUDIO', 'CAMP');
        await daily(page).tap();
        await expectBoard(page, 'MILHO', 'L');
    });

    test('a double touch on "Jogar agora": one new game, with no letter', async ({ page }) => {
        await openDaily(page);
        await stopAt(page, '23:59:59');
        await send(page, 'LIMAO');
        await page.clock.runFor(1500);
        const { x, y, width, height } = await boxOf(playNow(page));
        // Over the middle of a key.
        const place = [x + width * 0.4, y + height / 2] as const;
        await page.touchscreen.tap(...place);
        await expectBoard(page);
        const { id } = await entry(page, DAILY);
        const under = await page.evaluate(
            ([px, py]) => document.elementFromPoint(px, py)?.textContent,
            place
        );
        expect(under).toMatch(/^[A-Z]$/);
        await page.touchscreen.tap(...place);
        await page.clock.runFor(499);
        await page.touchscreen.tap(...place);
        await type(page, 'M');
        await expectBoard(page, 'M');
        expect((await entry(page, DAILY)).id).toBe(id);
        await page.clock.runFor(1);
        await page.touchscreen.tap(...place);
        await expect.poll(async () => (await boardOf(page))[0]).toBe(`M${under ?? ''}...`);
    });
});

test.describe('fingers, as a touch screen sends them', () => {
    test.skip(({ browserName }) => browserName !== 'chromium', 'Only Chromium can simulate them');
    test.use({ hasTouch: true });

    test('a finger on Backspace while the date replaces the board', async ({ page }) => {
        await openDaily(page);
        await stopAt(page, '23:59:59');
        await type(page, 'LIMPO');
        const { on, down, up } = await fingersOf(page);
        await down(await on(0, 'Apagar letra'));
        await page.clock.runFor(1000);
        await expectBoard(page);
        await type(page, 'ABC');
        await page.clock.runFor(1000);
        await up();
        await type(page, 'D');
        await expectBoard(page, 'ABCD');
    });

    test('a second finger does not switch the mode, and both boards are whole', async ({
        page,
    }) => {
        await openBoth(page);
        const { on, down, up } = await fingersOf(page);
        const [q, other] = [await on(0, 'Q'), await on(1, 'Jogo livre')];
        await down(q);
        await down(q, other);
        await up(other);
        await up();
        await expectBoard(page, 'MILHO', 'LIQ');
        await expect(daily(page)).toHaveAttribute('aria-pressed', 'true');
    });
});

test.describe('the look of the end', () => {
    const still = {
        what: 'nothing scrolls',
        expectUnder: async (page: Page, bottom: number, height: number) => {
            expect(bottom).toBeLessThanOrEqual(height - 10);
            expect(await scrollOf(page)).toBe(0);
            expect(
                await page.evaluate(() => {
                    const { scrollHeight, clientHeight } = document.documentElement;
                    return scrollHeight - clientHeight;
                })
            ).toBe(0);
        },
    };
    const scrolled = {
        what: '10 px under the panel',
        expectUnder: async (page: Page, bottom: number, height: number) => {
            expect(await scrollOf(page)).toBeGreaterThan(0);
            // The scroll of some browsers is in whole pixels.
            expect(Math.abs(height - bottom - 10)).toBeLessThanOrEqual(0.5);
        },
    };

    for (const { width, height, what, expectUnder } of [
        { width: 320, height: 568, ...still },
        { width: 375, height: 740, ...still },
        { width: 740, height: 360, ...scrolled },
        { width: 768, height: 1024, ...still },
        { width: 1200, height: 760, ...still },
    ]) {
        test(`${what} at ${String(width)} x ${String(height)}, in both modes`, async ({ page }) => {
            await page.setViewportSize({ width, height });
            await openDaily(page);
            const expectPlace = async () => {
                await expect(title(page)).toHaveCount(1);
                const { y, bottom } = await boxOf(panel(page));
                expect(y).toBeGreaterThanOrEqual(0);
                await expectUnder(page, bottom, height);
            };
            const endAndOpenAgain = async (word: string) => {
                await send(page, word);
                await expect(title(page)).toBeFocused();
                await expectPlace();
                // A browser takes a page loaded again to where it was.
                await page.evaluate(() => {
                    window.scrollTo(0, 0);
                });
                await reload(page);
                await expectPlace();
            };
            await endAndOpenAgain('LIMAO');
            await nextAnswer(page, 'SABIÁ', 'LIMÃO');
            await free(page).click();
            expect(await scrollOf(page)).toBe(0);
            await endAndOpenAgain('SABIA');
            await daily(page).click();
            await expect(note(page)).toBeVisible();
            expect(await scrollOf(page)).toBe(0);
        });
    }

    // Measured in the mockup, from the top of the panel: the title, the note and the button.
    for (const [end, words, heading, line, button] of [
        ['won', ['LIMAO'], [0.1, 67.8], [71.9, 20], [107.9, 48]],
        ['lost', LOSS, [0.1, 71.8], [75.9, 20], [107.9, 48]],
    ] as const) {
        for (const [width, height, scrolls] of [
            [320, 568, false],
            [375, 740, false],
            [740, 360, true],
            [768, 1024, false],
            [1200, 760, false],
        ] as const) {
            test(`${end}, at ${String(width)} x ${String(height)}`, async ({ page }) => {
                await page.setViewportSize({ width, height });
                await openDaily(page);
                await stopAt(page, '23:59:59');
                /** In the document, not in the window. The switch only takes the room of its flag. */
                const above = async () => {
                    const { x, y, bottom } = await boxOf(daily(page));
                    const ends = [pieces(page).first(), pieces(page).last()].map(boxOf);
                    const boxes = [{ x, y, bottom }, ...(await Promise.all(ends))];
                    const scroll = await page.evaluate(() => window.scrollY);
                    return boxes.map((box) => ({
                        ...box,
                        y: box.y + scroll,
                        bottom: box.bottom + scroll,
                    }));
                };
                const before = await above();
                await send(page, ...words);
                await expect(title(page)).toBeFocused();
                const places = async () => {
                    const { y } = await boxOf(panel(page));
                    return Promise.all(
                        [title(page), note(page)].map(async (one) => {
                            const box = await boxOf(one);
                            return [box.y - y, box.height];
                        })
                    );
                };
                const found = await places();
                for (const [index, expected] of [heading, line].entries()) {
                    for (const [side, value] of expected.entries()) {
                        expect(Math.abs((found[index]?.[side] ?? NaN) - value)).toBeLessThan(0.6);
                    }
                }
                await page.clock.runFor(1000);
                await expect(playNow(page)).toBeVisible();
                expect(await places()).toEqual(found);
                const whole = await boxOf(panel(page));
                const box = await boxOf(playNow(page));
                expect(Math.abs(box.y - whole.y - button[0])).toBeLessThan(0.6);
                expect(box.height).toBeCloseTo(button[1], 1);
                expect(whole.height).toBeCloseTo(156, 1);
                expect(whole.width).toBeLessThanOrEqual(440);
                expect((await scrollOf(page)) > 0).toBe(scrolls);
                // Nothing above the panel has moved.
                expect(await above()).toEqual(before);
            });
        }
    }

    test('every digit of the time has the same width', async ({ page }) => {
        await openDaily(page);
        await send(page, 'LIMAO');
        const widths = await note(page).evaluate((line) =>
            Array.from('0123456789', (digit) => {
                const probe = document.createElement('span');
                probe.textContent = digit.repeat(20);
                line.replaceChildren(probe);
                return Math.round(probe.getBoundingClientRect().width * 10);
            })
        );
        expect(new Set(widths).size).toBe(1);
    });

    for (const colorScheme of ['dark', 'light'] as const) {
        test.describe(colorScheme, () => {
            test.use({ colorScheme });
            for (const [end, words] of [
                ['won', ['LIMAO']],
                ['lost', LOSS],
            ] as const) {
                test(`axe: ${end}, with the time and with the new word`, async ({ page }) => {
                    await openDaily(page);
                    await send(page, ...words);
                    await expect(note(page)).toContainText('Próxima palavra em');
                    expect(await axeViolations(page)).toEqual([]);
                    await setClock(page, '09:00:00', TOMORROW);
                    await comeBack(page);
                    await expect(playNow(page)).toBeVisible();
                    expect(await axeViolations(page)).toEqual([]);
                });
            }
        });
    }
});
