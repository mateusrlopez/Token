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
    holdAnimations,
    inBrasilia,
    nextAnswer,
    open,
    openDaily,
    openGame,
    pieces,
    reach,
    screenKey,
    send,
    stopClock,
    tabTo,
    test,
    type,
} from './helpers';

test.use({ viewport: { width: 375, height: 740 }, colorScheme: 'light' });

const LOSS = ['AUDIO', 'MILHO', 'LIMPO', 'LENCO', 'LINHO', 'LIMBO'];
const LINES = ['🟡⚫⚫🟡🟢', '🟡🟢🟡⚫🟢', '🟢🟢🟢⚫🟢', '🟢⚫⚫⚫🟢', '🟢🟢⚫⚫🟢', '🟢🟢🟢⚫🟢'];
const WON = '🟢🟢🟢🟢🟢';
const TODAY = dateOf('LIMÃO');
const TOMORROW = dateOf(ANSWERS[ANSWERS.indexOf('LIMÃO') + 1] ?? '');
const written = (date: string) => date.split('-').reverse().join('/');
const text = (...lines: string[]) => lines.join('\n');
const FREE_WIN = text('Token 1/6, jogo livre em português', WON);
const DAILY_WIN = text(`Token 1/6, palavra do dia em português, ${written(TODAY)}`, WON);
const DAILY_LOSS = text(`Token X/6, palavra do dia em português, ${written(TODAY)}`, ...LINES);

/** The path of the icon of a copy that worked. */
const CHECK = 'M5 12.5l4.5 4.5L19 7.5';

const buttons = (page: Page) => page.locator('main [data-tight] button');
/** Which of them stands out. */
const expectKinds = async (page: Page, ...kinds: string[]) => {
    expect(
        await buttons(page).evaluateAll((all) =>
            all.map((one) => (one as HTMLElement).dataset.kind)
        )
    ).toEqual(kinds);
};
const share = (page: Page) =>
    page.locator('main').getByRole('button', { name: /^(Compartilhar|Share)$/ });
const statistics = (page: Page) =>
    page.locator('main').getByRole('button', { name: 'Estatísticas' });
const message = (page: Page) =>
    page.getByRole('button', { name: /^(Resultado copiado|Result copied)$/ });
const dialog = (page: Page) =>
    page.getByRole('dialog', { name: /^(Não foi possível copiar|Could not copy)$/ });
const anyDialog = (page: Page) => page.getByRole('dialog');
const box = (page: Page) => dialog(page).locator('p + div');
const close = (page: Page) => dialog(page).getByRole('button', { name: /^(Fechar|Close)$/ });
const title = (page: Page) => page.locator('main h2');
const daily = (page: Page) => page.getByRole('button', { name: /^(Palavra do dia|Daily word)$/ });
const free = (page: Page) => page.getByRole('button', { name: /^(Jogo livre|Free play)$/ });
const languageButton = (page: Page) => page.locator('[aria-expanded]');
const flag = (page: Page) => page.locator('header').getByRole('button', { name: 'Desistir' });
const later = (page: Page) => page.clock.runFor(500);
const goTo = (page: Page, date: string, time: string) =>
    page.clock.pauseAt(inBrasilia(`${date}T${time}`));
const reload = (page: Page) => page.reload({ waitUntil: 'networkidle' });
const selected = (page: Page) => page.evaluate(() => getSelection()?.toString() ?? '');
const clearSelection = (page: Page) =>
    page.evaluate(() => {
        getSelection()?.removeAllRanges();
    });

/** With the keyboard, which never waits. */
async function press(page: Page, control: Locator) {
    await control.focus();
    await page.keyboard.press('Enter');
}
async function giveUp(page: Page) {
    await flag(page).click();
    await later(page);
    await anyDialog(page).getByRole('button', { name: 'Desistir' }).click();
    await expect(anyDialog(page)).toHaveCount(0);
}
async function openToday(page: Page, time = '13:00:00') {
    await openDaily(page);
    await goTo(page, TODAY, time);
}
async function openFree(page: Page) {
    await openGame(page);
    await stopClock(page);
}

/** What a field that accepts formatting receives, in another page of the same browser. */
async function pasted(page: Page) {
    const other = await page.context().newPage();
    await other.setContent('<div contenteditable="true" style="white-space: pre-wrap"></div>');
    const field = other.locator('div').first();
    await field.evaluate((one) => {
        one.addEventListener('paste', (event) => {
            const { clipboardData } = event as ClipboardEvent;
            one.dataset.plain = clipboardData?.getData('text/plain');
            one.dataset.html = clipboardData?.getData('text/html');
        });
    });
    await field.focus();
    await other.keyboard.press('ControlOrMeta+V');
    await expect(field).toHaveAttribute('data-plain', /./);
    const found = await field.evaluate((one) => ({
        plain: one.dataset.plain,
        html: one.dataset.html,
        styled: one.querySelectorAll('[style], span, h2, p').length,
        text: (one as HTMLElement).innerText.replace(/\n+/g, '\n').trim(),
    }));
    await other.close();
    await page.bringToFront();
    return found;
}
const plainly = (shared: string) => ({ plain: shared, html: '', styled: 0, text: shared });

/** What the player did before must not be what is pasted. */
const spoilClipboard = async (page: Page) => {
    const other = await page.context().newPage();
    await other.setContent('<p>before</p>');
    await other.keyboard.press('ControlOrMeta+A');
    await other.keyboard.press('ControlOrMeta+C');
    await other.close();
    await page.bringToFront();
};

/** The browser copies only when the test says how it ends. */
const holdCopies = (page: Page) =>
    page.addInitScript(() => {
        const copies: unknown[] = [];
        Object.assign(window, { copies });
        const writeText = (shared: string) =>
            new Promise<void>((resolve, reject) => {
                copies.push({ shared, resolve, reject });
            });
        Object.defineProperty(navigator, 'clipboard', { value: { writeText } });
    });
interface Copy {
    shared: string;
    resolve: () => void;
    reject: (error: Error) => void;
}
const answer = (page: Page, how: 'resolve' | 'reject', index = 0) =>
    page.evaluate(
        ([end, at]) => {
            const { copies } = window as unknown as { copies: Copy[] };
            copies[at]?.[end](new Error('Refused'));
        },
        [how, index] as const
    );
const asked = (page: Page) =>
    page.evaluate(() =>
        (window as unknown as { copies: Copy[] }).copies.map(({ shared }) => shared)
    );
/** `missing`, as on `http`. */
const failToCopy = (page: Page, how: 'missing' | 'throws' | 'refuses' = 'refuses') =>
    page.addInitScript((kind) => {
        const writeText = () => {
            if (kind === 'throws') {
                throw new Error('No');
            }
            return Promise.reject(new DOMException('No', 'NotAllowedError'));
        };
        Object.defineProperty(navigator, 'clipboard', {
            value: kind === 'missing' ? undefined : { writeText },
        });
    }, how);
const refuseWriting = (page: Page) =>
    page.evaluate(() => {
        Storage.prototype.setItem = () => {
            throw new DOMException('Full', 'QuotaExceededError');
        };
    });

test.describe('AC-SHARE-01: what the button copies', () => {
    for (const [end, words, result, lines] of [
        ['a win in 1', ['LIMAO'], '1/6', [WON]],
        ['a win in 6', [...LOSS.slice(0, 5), 'LIMAO'], '6/6', [...LINES.slice(0, 5), WON]],
        ['a loss', LOSS, 'X/6', LINES],
        ['giving up after 2', LOSS.slice(0, 2), 'X/6', LINES.slice(0, 2)],
    ] as const) {
        test(`${end}, pasted as plain text, also after a reload`, async ({ page }) => {
            await openToday(page);
            await send(page, ...words);
            if (end.startsWith('giving')) {
                await giveUp(page);
            }
            await later(page);
            const shared = text(
                `Token ${result}, palavra do dia em português, ${written(TODAY)}`,
                ...lines
            );
            await spoilClipboard(page);
            await share(page).click();
            await expect(message(page)).toBeVisible();
            expect(await pasted(page)).toEqual(plainly(shared));

            await reload(page);
            await spoilClipboard(page);
            await press(page, share(page));
            await expect(message(page)).toBeVisible();
            expect(await pasted(page)).toEqual(plainly(shared));
        });
    }

    test('in free play, with no date', async ({ page }) => {
        await openFree(page);
        await send(page, 'LIMAO');
        await later(page);
        await expect(buttons(page)).toHaveText(['Jogar de novo', 'Compartilhar']);
        await expectKinds(page, 'main', 'secondary');
        await share(page).click();
        // With a check, and not with the attention icon.
        await expect(message(page).locator('path')).toHaveAttribute('d', CHECK);
        expect(await pasted(page)).toEqual(plainly(FREE_WIN));
    });

    test('in English', async ({ page }) => {
        await openDaily(page, '2027-01-05T12:00:00');
        await goTo(page, '2027-01-05', '13:00:00');
        await languageButton(page).click();
        await later(page);
        await page.getByRole('button', { name: 'English' }).click();
        await expect(page.locator('[data-current]')).toHaveCount(5);
        await send(page, ENGLISH_ANSWERS[4] ?? '');
        await later(page);
        await share(page).click();
        await expect(message(page)).toHaveText('Result copied');
        expect(await pasted(page)).toEqual(
            plainly(text('Token 1/6, daily word in English, Jan 5, 2027', WON))
        );
    });

    for (const mode of ['daily', 'free'] as const) {
        test(`${mode}, given up without a guess: nothing to share`, async ({ page }) => {
            await (mode === 'daily' ? openToday(page) : openFree(page));
            await giveUp(page);
            const alone = [mode === 'daily' ? 'Estatísticas' : 'Jogar de novo'];
            await expect(buttons(page)).toHaveText(alone);
            await reload(page);
            await expect(buttons(page)).toHaveText(alone);
            const panel = await boxOf(page.locator('main [data-tight]'));
            expect((await boxOf(buttons(page))).width).toBeCloseTo(panel.width - 8, 0);
            // Only the daily word depends on the date.
            await goTo(page, TOMORROW, '00:00:01');
            await expect(buttons(page)).toHaveText([
                mode === 'daily' ? 'Jogar agora' : 'Jogar de novo',
            ]);
        });
    }

    for (const timezoneId of ['Pacific/Pago_Pago', 'Pacific/Kiritimati']) {
        test.describe(`a device in ${timezoneId}`, () => {
            test.use({ timezoneId });

            for (const time of ['00:30:00', '23:30:00']) {
                test(`at ${time} in Brasília, the date is the one of the game`, async ({
                    page,
                }) => {
                    await holdCopies(page);
                    await openDaily(page, `${TODAY}T${time}`);
                    await send(page, 'LIMAO');
                    await later(page);
                    await press(page, share(page));
                    expect(await asked(page)).toEqual([DAILY_WIN]);
                });
            }
        });
    }
});

test.describe('the date changes', () => {
    test('"Jogar agora" and "Compartilhar", and the text keeps the date of the game', async ({
        page,
    }) => {
        await holdCopies(page);
        await openToday(page, '23:59:58');
        await send(page, 'LIMAO');
        await expect(buttons(page)).toHaveText(['Compartilhar', 'Estatísticas']);
        await expectKinds(page, 'main', 'secondary');
        await page.clock.runFor(2000);
        await expect(buttons(page)).toHaveText(['Jogar agora', 'Compartilhar']);
        await expectKinds(page, 'main', 'secondary');
        // They have just appeared.
        await page.clock.runFor(499);
        await share(page).click();
        expect(await asked(page)).toEqual([]);
        await page.clock.runFor(1);
        await share(page).click();
        expect(await asked(page)).toEqual([DAILY_WIN]);
        await answer(page, 'resolve');
        await expect(message(page)).toBeVisible();
    });

    for (const name of ['Compartilhar', 'Estatísticas']) {
        test(`"${name}" pressed: nothing happens`, async ({ page }) => {
            await holdCopies(page);
            await openToday(page, '23:59:58');
            await send(page, 'LIMAO');
            await later(page);
            const place = await boxOf(buttons(page).filter({ hasText: name }));
            await page.mouse.move(place.x + 20, place.y + 20);
            await page.mouse.down();
            await page.clock.runFor(1500);
            await expect(buttons(page)).toHaveText(['Jogar agora', 'Compartilhar']);
            await page.mouse.up();
            await later(page);
            await expect(anyDialog(page)).toHaveCount(0);
            expect(await asked(page)).toEqual([]);
            await expectBoard(page, 'LIMÃO');
        });

        test(`"${name}" with the focus: the title takes it`, async ({ page }) => {
            await openToday(page, '23:59:58');
            await send(page, 'LIMAO');
            await buttons(page).filter({ hasText: name }).focus();
            await page.clock.runFor(2000);
            await expect(title(page)).toBeFocused();
        });
    }

    test('with the focus elsewhere, it stays there', async ({ page }) => {
        await openToday(page, '23:59:58');
        await send(page, 'LIMAO');
        await languageButton(page).focus();
        await page.clock.runFor(2000);
        await expect(buttons(page)).toHaveText(['Jogar agora', 'Compartilhar']);
        await expect(languageButton(page)).toBeFocused();
    });

    test('back to the date of the game: others again', async ({ page }) => {
        await openToday(page, '23:59:58');
        await send(page, 'LIMAO');
        await page.clock.runFor(2000);
        await share(page).focus();
        await page.clock.setSystemTime(inBrasilia(`${TODAY}T14:00:00`));
        await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
        await expect(buttons(page)).toHaveText(['Compartilhar', 'Estatísticas']);
        await expect(title(page)).toBeFocused();
    });
});

test.describe('the message', () => {
    test('stays 2 s, and starts over when the text is copied again', async ({ page }) => {
        await openFree(page);
        await send(page, 'LIMAO');
        await later(page);
        await share(page).click();
        await expect(message(page)).toBeVisible();
        await page.clock.runFor(1500);
        await spoilClipboard(page);
        await share(page).click();
        expect(await pasted(page)).toEqual(plainly(FREE_WIN));
        await page.clock.runFor(1999);
        await expect(message(page)).toBeVisible();
        await page.clock.runFor(1);
        await expect(message(page)).toHaveCount(0);
    });

    test('a touch removes it, and so do a dialog, another mode and another game', async ({
        page,
    }) => {
        await openToday(page);
        await send(page, 'LIMAO');
        await later(page);
        const copy = async () => {
            await share(page).click();
            await expect(message(page)).toBeVisible();
        };
        await copy();
        await message(page).click();
        await expect(message(page)).toHaveCount(0);
        await copy();
        await statistics(page).click();
        await expect(anyDialog(page)).toBeVisible();
        await expect(message(page)).toHaveCount(0);
        await later(page);
        await page.keyboard.press('Escape');
        await expect(message(page)).toHaveCount(0);
        await later(page);
        await copy();
        await press(page, free(page));
        await expect(message(page)).toHaveCount(0);
        await press(page, daily(page));
        await expect(message(page)).toHaveCount(0);

        await press(page, free(page));
        await send(page, ...LOSS);
        await later(page);
        await copy();
        await press(page, screenKey(page, 'Jogar de novo'));
        await expectBoard(page);
        await expect(message(page)).toHaveCount(0);
    });

    test('the notice of not saving removes it', async ({ page }) => {
        await openFree(page);
        await send(page, 'LIMAO');
        await later(page);
        await share(page).click();
        await expect(message(page)).toBeVisible();
        await refuseWriting(page);
        await page.getByRole('button', { name: /^Usar tema/ }).click();
        await expect(anyDialog(page)).toBeVisible();
        await expect(message(page)).toHaveCount(0);
    });

    for (const [where, go, back] of [
        [
            'another game',
            (page: Page) => press(page, free(page)),
            (page: Page) => press(page, daily(page)),
        ],
        [
            'a dialog',
            (page: Page) => press(page, statistics(page)),
            async (page: Page) => {
                await later(page);
                await page.keyboard.press('Escape');
            },
        ],
        [
            'the language menu',
            (page: Page) => press(page, languageButton(page)),
            (page: Page) => page.keyboard.press('Escape'),
        ],
    ] as const) {
        test(`the browser confirms over ${where}: none, also later`, async ({ page }) => {
            await holdCopies(page);
            await openToday(page);
            await send(page, 'LIMAO');
            await later(page);
            await press(page, share(page));
            await go(page);
            await answer(page, 'resolve');
            await page.waitForTimeout(50);
            await expect(message(page)).toHaveCount(0);
            await back(page);
            await expect(title(page)).toBeVisible();
            await page.waitForTimeout(50);
            await expect(message(page)).toHaveCount(0);
        });

        test(`it confirms after the player is back from ${where}: it shows`, async ({ page }) => {
            await holdCopies(page);
            await openToday(page);
            await send(page, 'LIMAO');
            await later(page);
            await press(page, share(page));
            await go(page);
            await back(page);
            await answer(page, 'resolve');
            await expect(message(page)).toBeVisible();
        });
    }

    test('on a phone on its side, at the top of the visible area', async ({ page }) => {
        await page.setViewportSize({ width: 740, height: 360 });
        await openFree(page);
        await send(page, 'LIMAO');
        await later(page);
        expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(50);
        await share(page).click();
        const { y, bottom } = await boxOf(message(page));
        expect(y).toBeGreaterThanOrEqual(0);
        expect(bottom).toBeLessThanOrEqual(60);
    });
});

test.describe('AC-SHARE-02: the copy fails', () => {
    for (const how of ['missing', 'throws', 'refuses'] as const) {
        test(`the clipboard ${how}: the text is selected, and Ctrl+C copies it`, async ({
            page,
        }) => {
            await failToCopy(page, how);
            await openToday(page);
            await send(page, ...LOSS);
            await later(page);
            await share(page).click();
            await expect(dialog(page)).toBeVisible();
            await expect(message(page)).toHaveCount(0);
            await expect(dialog(page).locator('p')).toHaveText('Copie o texto abaixo.');
            // With its line breaks, which `toHaveText` ignores.
            expect(await box(page).evaluate((element) => element.textContent)).toBe(DAILY_LOSS);
            expect(await selected(page)).toBe(DAILY_LOSS);
            await page.keyboard.press('ControlOrMeta+C');
            expect(await pasted(page)).toEqual(plainly(DAILY_LOSS));
            await expect(dialog(page)).toBeVisible();
        });
    }

    test.describe('in the dialog', () => {
        test.beforeEach(async ({ page }) => {
            await failToCopy(page);
            await openToday(page);
            await send(page, ...LOSS);
            await later(page);
            await share(page).click();
            await later(page);
            await expect(dialog(page)).toBeVisible();
        });

        test('a click on the text, out of it, and Tab: all of it stays selected', async ({
            page,
        }) => {
            await box(page).click();
            expect(await selected(page)).toBe(DAILY_LOSS);
            await dialog(page).locator('p').click();
            expect(await selected(page)).toBe(DAILY_LOSS);
            await dialog(page).locator('h2').click();
            expect(await selected(page)).toBe(DAILY_LOSS);
            for (const key of ['Tab', 'Shift+Tab', 'Tab']) {
                await page.keyboard.press(key);
                await expect(close(page)).toBeFocused();
                expect(await selected(page)).toBe(DAILY_LOSS);
            }
            await page.keyboard.press('ControlOrMeta+C');
            expect(await pasted(page)).toEqual(plainly(DAILY_LOSS));
        });

        test('the selection lost, or changed with the keyboard: a click selects all', async ({
            page,
        }) => {
            await clearSelection(page);
            expect(await selected(page)).toBe('');
            await box(page).click({ position: { x: 40, y: 50 } });
            expect(await selected(page)).toBe(DAILY_LOSS);

            await page.keyboard.press('ControlOrMeta+A');
            await box(page).click();
            expect(await selected(page)).toBe(DAILY_LOSS);

            await page.keyboard.press('Shift+ArrowLeft');
            await box(page).click();
            expect(await selected(page)).toBe(DAILY_LOSS);
        });

        test('a copy is always of the whole text, whatever is selected', async ({ page }) => {
            const copied = async () => {
                await page.keyboard.press('ControlOrMeta+C');
                expect(await pasted(page)).toEqual(plainly(DAILY_LOSS));
                await spoilClipboard(page);
            };
            await page.keyboard.press('ControlOrMeta+A');
            await copied();
            await box(page).click({ button: 'right' });
            await copied();
            await page.evaluate(() => {
                const line = document.querySelector('dialog p + div')?.firstChild;
                if (line) {
                    getSelection()?.setBaseAndExtent(line, 2, line, 9);
                }
            });
            await copied();
        });

        test('Ctrl+A paints only the text, and not the title or the phrase', async ({ page }) => {
            const others = [dialog(page).locator('h2'), dialog(page).locator('p')];
            const looks = async () => Promise.all(others.map((one) => one.screenshot()));
            const before = await looks();
            await page.keyboard.press('ControlOrMeta+A');
            expect(await selected(page)).toContain(DAILY_LOSS);
            const after = await looks();
            expect(after.map((one, index) => one.equals(before[index] ?? one.subarray(1)))).toEqual(
                [true, true]
            );
        });

        test('after it closes, the page copies as always', async ({ page }) => {
            await page.keyboard.press('Escape');
            await expect(dialog(page)).toHaveCount(0);
            await page.evaluate(() => {
                getSelection()?.selectAllChildren(document.querySelector('main h2 span') as Node);
            });
            await page.keyboard.press('ControlOrMeta+C');
            expect((await pasted(page)).plain).toBe('A palavra era');
        });
    });

    test('pressed twice, refused twice: one dialog', async ({ page }) => {
        await holdCopies(page);
        await openToday(page);
        await send(page, 'LIMAO');
        await later(page);
        await share(page).click();
        await share(page).click();
        await answer(page, 'reject');
        await expect(dialog(page)).toBeVisible();
        await answer(page, 'reject', 1);
        await later(page);
        await page.keyboard.press('Escape');
        await expect(dialog(page)).toHaveCount(0);
        await page.waitForTimeout(50);
        await expect(dialog(page)).toHaveCount(0);
    });

    test('the focus returns to the button, or to nothing after a click', async ({ page }) => {
        await failToCopy(page);
        await openToday(page);
        await send(page, 'LIMAO');
        await later(page);
        await share(page).click();
        await expect(close(page)).toBeFocused();
        await later(page);
        await close(page).click();
        await expect(dialog(page)).toHaveCount(0);
        await expect(share(page)).not.toBeFocused();
        await later(page);
        await tabTo(page, 'Compartilhar');
        await page.keyboard.press('Enter');
        await expect(close(page)).toBeFocused();
        await later(page);
        await page.keyboard.press('Escape');
        await expect(share(page)).toBeFocused();
    });

    test('the date changes under the dialog: the text stays, and the title takes the focus', async ({
        page,
    }) => {
        await failToCopy(page);
        await openToday(page, '23:59:58');
        await send(page, 'LIMAO');
        await later(page);
        await press(page, share(page));
        await page.clock.runFor(2000);
        await expect(box(page)).toHaveText(DAILY_WIN);
        await page.keyboard.press('Escape');
        await expect(title(page)).toBeFocused();
    });
});

test.describe('the browser refuses while something else is on the screen', () => {
    /** The daily word won and shared, and still no answer. */
    async function openShared(page: Page) {
        await holdCopies(page);
        await openToday(page);
        await send(page, 'LIMAO');
        await later(page);
        await press(page, share(page));
    }

    test('over another game: at once, with the text of the one shared', async ({ page }) => {
        await openShared(page);
        await press(page, free(page));
        await type(page, 'LI');
        await answer(page, 'reject');
        await expect(box(page)).toHaveText(DAILY_WIN);
        await later(page);
        await page.keyboard.press('Escape');
        await expectBoard(page, 'LI');
    });

    test('over a dialog: when it closes', async ({ page }) => {
        await openShared(page);
        await press(page, statistics(page));
        await answer(page, 'reject');
        await later(page);
        await expect(anyDialog(page)).toHaveCount(1);
        await expect(dialog(page)).toHaveCount(0);
        await page.keyboard.press('Escape');
        await expect(dialog(page)).toBeVisible();
        expect(await selected(page)).toBe(DAILY_WIN);
        await later(page);
        await page.keyboard.press('Escape');
        await expect(anyDialog(page)).toHaveCount(0);
        await expect(statistics(page)).toBeFocused();
    });

    test('over the language menu: when it closes, in the language of then', async ({ page }) => {
        await openShared(page);
        await press(page, languageButton(page));
        await answer(page, 'reject');
        await page.waitForTimeout(50);
        await expect(dialog(page)).toHaveCount(0);
        await page.keyboard.press('ArrowDown');
        await page.keyboard.press('Enter');
        await expect(page.getByRole('dialog', { name: 'Could not copy' })).toBeVisible();
        await expect(dialog(page).locator('p')).toHaveText('Copy the text below.');
        await expect(box(page)).toHaveText(DAILY_WIN);
        await later(page);
        await page.keyboard.press('Escape');
        await expect(languageButton(page)).toBeFocused();
    });

    test('twice: only the last text', async ({ page }) => {
        await openShared(page);
        await press(page, free(page));
        await send(page, ...LOSS);
        await later(page);
        await press(page, share(page));
        await press(page, page.locator('header').getByRole('button', { name: 'Como jogar' }));
        await answer(page, 'reject', 0);
        await answer(page, 'reject', 1);
        const [, last] = await asked(page);
        await later(page);
        await page.keyboard.press('Escape');
        await expect(box(page)).toHaveText(last ?? '');
        expect(last).toContain('jogo livre');
        await later(page);
        await page.keyboard.press('Escape');
        await expect(anyDialog(page)).toHaveCount(0);
    });

    test('the notice of not saving comes first', async ({ page }) => {
        await openShared(page);
        await press(page, languageButton(page));
        await refuseWriting(page);
        await answer(page, 'reject');
        // The current language: saved at once, because its words are here.
        await page.keyboard.press('Enter');
        const notice = page.getByRole('dialog', { name: 'Não é possível salvar' });
        await expect(notice).toBeVisible();
        await expect(dialog(page)).toHaveCount(0);
        await later(page);
        await page.keyboard.press('Enter');
        await expect(notice).toHaveCount(0);
        await expect(dialog(page)).toBeVisible();
    });

    test('the date gives another board under the dialog, which is not saved: the notice after', async ({
        page,
    }) => {
        await holdCopies(page);
        await openToday(page, '23:59:55');
        await press(page, free(page));
        await send(page, ...LOSS);
        await later(page);
        await press(page, share(page));
        await press(page, daily(page));
        await answer(page, 'reject');
        await expect(dialog(page)).toBeVisible();
        await refuseWriting(page);
        await goTo(page, TOMORROW, '00:00:02');
        await expect(dialog(page)).toBeVisible();
        await expect(anyDialog(page)).toHaveCount(1);
        await page.keyboard.press('Escape');
        await expect(page.getByRole('dialog', { name: 'Não é possível salvar' })).toBeVisible();
    });

    test.describe('with motion', () => {
        test.use({ reducedMotion: 'no-preference' });

        test('during a reveal and the wave of a win: after them', async ({ page }) => {
            await holdAnimations(page);
            await holdCopies(page);
            await openDaily(page);
            await type(page, 'LIMAO');
            await finish(page);
            await page.keyboard.press('Enter');
            await finish(page);
            await finish(page);
            await expect(title(page)).toBeFocused();
            await later(page);
            await press(page, share(page));
            await nextAnswer(page, 'SABIÁ', 'LIMÃO');
            await press(page, free(page));
            await expect(page.locator('[data-current]')).toHaveCount(5);
            await type(page, 'SABIA');
            await finish(page);
            await page.keyboard.press('Enter');
            await reach(page, 500);
            await answer(page, 'reject');
            await page.waitForTimeout(50);
            await expect(dialog(page)).toHaveCount(0);
            await finish(page);
            await expect(page.locator('[data-waving]')).toHaveCount(1);
            await expect(dialog(page)).toHaveCount(0);
            await finish(page);
            await expect(box(page)).toHaveText(DAILY_WIN);
        });
    });
});

test.describe('on a touch screen', () => {
    test.use({ hasTouch: true });

    test('the second touch of the Enter that ended the game lands on nothing', async ({ page }) => {
        await holdCopies(page);
        await openToday(page);
        for (const letter of 'LIMAO') {
            await screenKey(page, letter).tap();
        }
        const enter = await boxOf(screenKey(page, 'Enviar'));
        const backspace = await boxOf(screenKey(page, 'Apagar letra'));
        await page.touchscreen.tap(enter.x + 20, enter.y + 24);
        await expect(title(page)).toBeFocused();
        await page.clock.runFor(499);
        await page.touchscreen.tap(enter.x + 20, enter.y + 24);
        await page.touchscreen.tap(backspace.x + 20, backspace.y + 24);
        await page.waitForTimeout(50);
        expect(await asked(page)).toEqual([]);
        await expect(anyDialog(page)).toHaveCount(0);
        await page.clock.runFor(1);
        await page.touchscreen.tap(enter.x + 20, enter.y + 24);
        expect(await asked(page)).toEqual([DAILY_WIN]);
    });

    test('a touch on the text of the dialog selects all of it', async ({ page }) => {
        await failToCopy(page);
        await openToday(page);
        await send(page, ...LOSS);
        await later(page);
        await share(page).tap();
        await later(page);
        await box(page).tap();
        expect(await selected(page)).toBe(DAILY_LOSS);
        await clearSelection(page);
        await box(page).tap();
        expect(await selected(page)).toBe(DAILY_LOSS);
        await dialog(page).locator('p').tap();
        expect(await selected(page)).toBe(DAILY_LOSS);
    });

    test('a long touch on the text leaves all of it selected', async ({ page, browserName }) => {
        test.skip(browserName !== 'chromium', 'Real touches exist only in Chromium');
        await failToCopy(page);
        await openToday(page);
        await send(page, 'LIMAO');
        await later(page);
        await share(page).tap();
        await later(page);
        const { x, y } = await boxOf(box(page));
        const { down, up } = await fingersOf(page);
        await down([0, x + 60, y + 25]);
        await page.waitForTimeout(800);
        await up();
        expect(await selected(page)).toBe(DAILY_WIN);
    });
});

test.describe('the look', () => {
    /** Measured in the mockup, with six lines: the sheet, and the box of the text inside it. */
    for (const { width, height, sheet, top, tall } of [
        { width: 320, height: 568, sheet: 303.6, top: 95.6, tall: 196 },
        { width: 375, height: 740, sheet: 311.6, top: 95.6, tall: 196 },
        { width: 740, height: 360, sheet: 290.6, top: 95.6, tall: 175 },
        { width: 768, height: 1024, sheet: 290.6, top: 95.6, tall: 175 },
        { width: 1200, height: 760, sheet: 319.6, top: 99.6, tall: 196 },
    ] as const) {
        test(`the approved sizes at ${String(width)} x ${String(height)}`, async ({ page }) => {
            await page.setViewportSize({ width, height });
            await failToCopy(page);
            await openToday(page);
            await send(page, ...LOSS);
            await later(page);
            const panel = await boxOf(page.locator('main [data-tight]'));
            const [first, second] = await boxesOf(buttons(page));
            if (!first || !second) {
                throw new Error('No buttons');
            }
            expect(first.width).toBeCloseTo(second.width, 1);
            expect([first.height, second.height]).toEqual([48, 48]);
            expect(second.x - first.right).toBeCloseTo(8, 1);
            expect(first.x - panel.x).toBeCloseTo(4, 1);
            expect(panel.right - second.right).toBeCloseTo(4, 1);
            for (const button of await buttons(page).all()) {
                expect(await button.evaluate((one) => one.scrollWidth <= one.clientWidth)).toBe(
                    true
                );
            }

            await press(page, share(page));
            const whole = await boxOf(dialog(page).locator('> div'));
            expect(Math.abs(whole.height - sheet)).toBeLessThanOrEqual(1);
            const contents = await boxOf(box(page));
            expect(Math.abs(contents.y - whole.y - top)).toBeLessThanOrEqual(1);
            expect(Math.abs(contents.height - tall)).toBeLessThanOrEqual(1);
            expect(contents.width).toBeLessThanOrEqual(440);
            const styles = await box(page).evaluate((one) => {
                const { fontSize, fontWeight, lineHeight, padding, borderRadius } =
                    getComputedStyle(one);
                return { fontSize, fontWeight, lineHeight, padding, borderRadius };
            });
            expect(styles).toEqual({
                fontSize: '15px',
                fontWeight: '700',
                lineHeight: '21px',
                padding: '14px 16px',
                borderRadius: '24px',
            });
            const inside = dialog(page).locator('> div');
            expect(await inside.evaluate((one) => one.scrollWidth <= one.clientWidth)).toBe(true);
        });
    }

    for (const colorScheme of ['light', 'dark'] as const) {
        test.describe(colorScheme, () => {
            test.use({ colorScheme });

            test('axe: the end, the message and the dialog', async ({ page }) => {
                await holdCopies(page);
                // With the clock stopped, axe would never end.
                await openDaily(page);
                await send(page, ...LOSS);
                await page.waitForTimeout(600);
                expect(await axeViolations(page)).toEqual([]);
                await press(page, share(page));
                await answer(page, 'resolve');
                await expect(message(page)).toBeVisible();
                expect(await axeViolations(page)).toEqual([]);
                await press(page, share(page));
                await answer(page, 'reject', 1);
                await expect(dialog(page)).toBeVisible();
                expect(await axeViolations(page)).toEqual([]);
            });
        });
    }

    test('the states page shows them', async ({ page }) => {
        await open(page, STATES);
        const region = (name: string) => page.getByRole('region', { name, exact: true });
        await expect(region('End panel, won').getByRole('button')).toHaveCount(2);
        await expect(region('End panel, given up').getByRole('button')).toHaveCount(1);
        const check = message(page).locator('path');
        await expect(check).toHaveAttribute('d', CHECK);
        await page.getByRole('button', { name: 'Copy failed, six lines' }).click();
        await expect(dialog(page)).toBeVisible();
        expect(await selected(page)).toContain('Token X/6');
    });
});

test('the letters are never in the text', async ({ page }) => {
    await holdCopies(page);
    await openFree(page);
    await send(page, ...LOSS);
    await later(page);
    await press(page, share(page));
    await expect(pieces(page).first()).toHaveText('Á');
    const [shared = ''] = await asked(page);
    expect(shared.split('\n').slice(1).join('')).toMatch(/^(🟢|🟡|⚫){30}$/u);
    expect(shared).not.toContain('LIM');
});
