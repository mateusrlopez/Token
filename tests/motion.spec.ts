import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import {
    boardOf,
    boxOf,
    boxesOf,
    expectBoard,
    fingersOf,
    finish,
    openGame,
    openHeld,
    panel,
    pieces,
    reach,
    reachWave,
    screenKey,
    send,
    tabTo,
    type,
    test,
    stopClock,
} from './helpers';

test.use({ reducedMotion: 'no-preference', viewport: { width: 375, height: 740 } });

const LOSS = ['AUDIO', 'MILHO', 'LIMPO', 'LENCO', 'LINHO', 'LIMBO'];
const MISSING = 'Faltam letras';
const NOT_IN_LIST = 'Essa palavra não está na lista';

const REVEAL = 1250;
const WAVE = 600;

const title = (page: Page) => page.getByRole('heading', { level: 2 });
const mark = (page: Page, letter: string) => screenKey(page, letter).getAttribute('data-mark');
const outlinedPlaces = (page: Page) => page.locator('[data-current]').count();
const focusedName = (page: Page) =>
    page.evaluate(() => {
        const focused = document.activeElement;
        return focused === document.body ? '' : (focused?.ariaLabel ?? focused?.textContent);
    });

/** The states of the pieces of a row, by their first letter: `typed`, `correct`, `misplaced`... */
const statesOf = (page: Page, row: number) =>
    pieces(page).evaluateAll(
        (all, first) =>
            all
                .slice(first, first + 5)
                .map((piece) => piece.getAttribute('data-state')?.charAt(0))
                .join(''),
        row * 5
    );

/** The animations of the page: how long each is, when it starts and what it moves. */
const animations = (page: Page) =>
    page.evaluate(() => {
        const all = [...document.querySelectorAll('[data-state]')];
        return document
            .getAnimations()
            .map(({ effect }) => {
                const { target } = effect as KeyframeEffect;
                const { delay = 0, duration, endTime } = effect?.getComputedTiming() ?? {};
                const piece = target ? all.indexOf(target) : -1;
                // -1 is the row.
                return {
                    piece,
                    delay,
                    duration: Number(duration),
                    end: Math.round(Number(endTime)),
                };
            })
            .sort((a, b) => a.delay - b.delay);
    });

const cancelAll = (page: Page) =>
    page.evaluate(() => {
        for (const animation of document.getAnimations()) {
            animation.cancel();
        }
    });

/** Longer than any motion: what is held must not be released by a timer. */
const wait = (page: Page) => page.waitForTimeout(REVEAL + WAVE + 150);

/** Where an animation has taken an element: across and down in px, and its turn in degrees. */
const matrixOf = (element: Locator) =>
    element.evaluate((one) => {
        const matrix = new DOMMatrix(getComputedStyle(one).transform);
        return {
            x: matrix.m41,
            y: matrix.m42,
            angle: (Math.atan2(matrix.m23, matrix.m22) * 180) / Math.PI,
            sine: matrix.m23,
            /** With a perspective, the sine divided by its distance in px. */
            depth: -matrix.m24,
        };
    });

/** How far down a piece is from its place, in % of its height. */
async function shiftOf(page: Page, place: number) {
    const piece = pieces(page).nth(place);
    const height = await piece.evaluate((one) => (one as HTMLElement).offsetHeight);
    return ((await matrixOf(piece)).y / height) * 100;
}

/** Types and sends a word, without the hops of its letters. */
async function sendHeld(page: Page, word: string) {
    await type(page, word);
    await finish(page);
    await page.keyboard.press('Enter');
}

/** Sends words and lets each reveal end. */
async function play(page: Page, ...words: string[]) {
    for (const word of words) {
        await sendHeld(page, word);
        await finish(page);
        await expect(page.locator('[data-current]')).toHaveCount(5);
    }
}

test.describe('with the animations running', () => {
    test('a win: refusal, reveal, wave and end panel, in the durations of the design', async ({
        page,
    }) => {
        await openGame(page);
        await page.keyboard.press('L');
        expect(await animations(page)).toEqual([{ piece: 0, delay: 0, duration: 100, end: 100 }]);
        await page.keyboard.press('Enter');
        const shake = (await animations(page)).filter(({ piece }) => piece === -1);
        expect(shake).toEqual([{ piece: -1, delay: 0, duration: 300, end: 300 }]);
        await expect(screenKey(page, MISSING)).toBeVisible();

        await type(page, 'IMAO');
        // From inside the page, so that nothing passes unseen.
        await page.evaluate(() => {
            const steps: string[] = [];
            const seen = (step: string, is: boolean) => {
                if (is && !steps.includes(step)) {
                    steps.push(step);
                }
            };
            const look = () => {
                const row = [...document.querySelectorAll('[data-state]')].slice(0, 5);
                const correct = row.filter((one) => one.matches('[data-state=correct]')).length;
                if (correct > 0) {
                    seen(`${String(correct)} turned`, true);
                }
                seen('keys', document.querySelector('button[data-mark]') !== null);
                seen('wave', document.querySelector('[data-waving]') !== null);
                seen('panel', document.querySelector('h2') !== null);
                document.title = steps.join(', ');
            };
            new MutationObserver(look).observe(document.body, {
                subtree: true,
                childList: true,
                attributes: true,
            });
        });
        await page.keyboard.press('Enter');
        const turns = (await animations(page)).filter(({ piece }) => piece >= 0);
        expect(turns.at(-1)).toEqual({ piece: 4, delay: 1025, duration: 225, end: REVEAL });
        await expect(title(page)).toHaveText('Você acertou em 1 tentativa');
        await expect(title(page)).toBeFocused();
        await expect(page).toHaveTitle(
            '1 turned, 2 turned, 3 turned, 4 turned, 5 turned, keys, wave, panel'
        );
        expect(await animations(page)).toEqual([]);
        await expect(page.locator('[data-waving]')).toHaveCount(0);
        await expectBoard(page, 'LIMÃO');
    });

    test('a loss ends right after the reveal, with no wave', async ({ page }) => {
        await openGame(page);
        for (const word of LOSS.slice(0, -1)) {
            await send(page, word);
            await expect(page.locator('[data-current]')).toHaveCount(5);
        }
        await send(page, ...LOSS.slice(-1));
        await page.evaluate(() => {
            new MutationObserver(() => {
                if (document.querySelector('[data-waving]')) {
                    document.title = 'wave';
                }
            }).observe(document.body, { subtree: true, attributes: true });
        });
        await expect(title(page)).toHaveText('A palavra era LIMÃO');
        await expect(page).toHaveTitle('Token');
    });

    test('letters typed fast are all there, and the next guess is taken at once', async ({
        page,
    }) => {
        await openGame(page);
        await page.evaluate(async () => {
            const press = (key: string) =>
                document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
            for (const key of ['m', 'i', 'l', 'h', 'o', 'Enter', 'a', 'b', 'c']) {
                press(key);
                // As between two real keys.
                await Promise.resolve();
            }
            // A letter in the very moment in which the game is ready.
            const ready = new MutationObserver(() => {
                if (document.querySelector('[data-current]')) {
                    ready.disconnect();
                    press('l');
                }
            });
            ready.observe(document.body, { subtree: true, attributes: true });
        });
        await expectBoard(page, 'MILHO', 'L');
    });
});

test.describe('the reveal', () => {
    test('each piece changes, with its accent, halfway through its own turn', async ({ page }) => {
        await openHeld(page);
        await sendHeld(page, 'AUDIO');
        const turns = await animations(page);
        expect(turns.map(({ piece, delay, end }) => [piece, delay, end])).toEqual(
            [0, 1, 2, 3, 4]
                .flatMap((piece) => [
                    [piece, piece * 200, piece * 200 + 225],
                    [piece, piece * 200 + 225, piece * 200 + 450],
                ])
                .sort(([, a = 0], [, b = 0]) => a - b)
        );
        await wait(page);
        expect(await statesOf(page, 0)).toBe('ttttt');

        for (let place = 0; place < 5; place++) {
            const half = place * 200 + 225;
            await reach(page, half - 1);
            expect(await statesOf(page, 0)).toBe('maamc'.slice(0, place).padEnd(5, 't'));
            expect((await boardOf(page))[0]).toBe(place === 0 ? 'AUDIO' : 'ÁUDIO');
            await reach(page, half);
            await expect
                .poll(() => statesOf(page, 0))
                .toBe('maamc'.slice(0, place + 1).padEnd(5, 't'));
            expect((await boardOf(page))[0]).toBe('ÁUDIO');
            // Edge-on, so the change is not seen.
            const { height } = await boxOf(pieces(page).nth(place));
            expect(height).toBeLessThan(3);
        }
    });

    test('until its end: no accent before the half, no key, no outline, no panel', async ({
        page,
    }) => {
        await openHeld(page);
        await play(page, 'MILHO');
        expect(await mark(page, 'I')).toBe('correct');
        expect(await mark(page, 'M')).toBe('misplaced');
        await sendHeld(page, 'LIMAO');
        await expectBoard(page, 'MILHO', 'LIMAO');
        await reach(page, REVEAL - 1);
        await expectBoard(page, 'MILHO', 'LIMÃO');
        await wait(page);
        // A key that already has a color keeps it, and a new one waits.
        expect(await mark(page, 'M')).toBe('misplaced');
        expect(await mark(page, 'A')).toBeNull();
        expect(await outlinedPlaces(page)).toBe(0);
        await expect(title(page)).toHaveCount(0);

        await finish(page);
        await expect(screenKey(page, 'M')).toHaveAttribute('data-mark', 'correct');
        await expect(screenKey(page, 'A')).toHaveAttribute('data-mark', 'correct');
        expect(
            (await animations(page)).map(({ piece, delay, end }) => [piece, delay, end])
        ).toEqual([0, 1, 2, 3, 4].map((place) => [5 + place, place * 70, place * 70 + 320]));
        await reach(page, WAVE - 1);
        await wait(page);
        await expect(title(page)).toHaveCount(0);
        expect(await outlinedPlaces(page)).toBe(0);
        await finish(page);
        await expect(title(page)).toBeFocused();
        expect(await outlinedPlaces(page)).toBe(0);
    });

    test('ignores both keyboards, in the reveal and in the wave, and keeps nothing', async ({
        page,
    }) => {
        await openHeld(page);
        const ignored = async () => {
            const before = await boardOf(page);
            await type(page, 'AB');
            await page.keyboard.press('Backspace');
            await page.keyboard.press('Enter');
            const key = screenKey(page, 'L');
            const color = () => key.evaluate((one) => getComputedStyle(one).backgroundColor);
            await key.hover();
            const hovered = await color();
            await page.mouse.down();
            await page.waitForTimeout(50);
            await expect(key).toHaveAttribute('data-pressed', 'false');
            expect(await color()).toBe(hovered);
            await expect(key).toBeEnabled();
            await page.mouse.up();
            for (const name of ['Enviar', 'Apagar letra', 'Q']) {
                await screenKey(page, name).click();
            }
            expect(await boardOf(page)).toEqual(before);
            await expect(screenKey(page, MISSING)).toHaveCount(0);
        };

        await sendHeld(page, 'MILHO');
        await ignored();
        // Pressed during the reveal and released after it.
        await screenKey(page, 'L').hover();
        await page.mouse.down();
        await finish(page);
        await expect(page.locator('[data-current]')).toHaveCount(5);
        await page.mouse.up();
        await screenKey(page, 'I').click();
        await expectBoard(page, 'MILHO', 'I');
        await page.keyboard.press('Backspace');

        await sendHeld(page, 'LIMAO');
        await finish(page);
        await expect(page.locator('[data-waving]')).toHaveCount(1);
        await ignored();
        await finish(page);
        await expect(title(page)).toBeFocused();
        await expectBoard(page, 'MILHO', 'LIMÃO');
    });

    test('the physical Backspace held across it deletes the letters typed after', async ({
        page,
    }) => {
        await openHeld(page);
        await sendHeld(page, 'MILHO');
        await page.keyboard.down('Backspace');
        await page.keyboard.down('Backspace');
        await expectBoard(page, 'MILHO');
        await finish(page);
        await expect(page.locator('[data-current]')).toHaveCount(5);
        await type(page, 'LIMP');
        await page.keyboard.down('Backspace');
        await expectBoard(page, 'MILHO', 'LIM');
        await page.keyboard.down('Backspace');
        await expectBoard(page, 'MILHO', 'LI');
    });

    for (const key of ['Q', 'Apagar letra'] as const) {
        test(`cancels "${key}" held with the mouse when the physical Enter submits`, async ({
            page,
        }) => {
            await openHeld(page);
            await type(page, 'MILHO');
            await screenKey(page, key).hover();
            await page.mouse.down();
            await expect(screenKey(page, key)).toHaveAttribute('data-pressed', 'true');
            await page.keyboard.press('Enter');
            await expect(screenKey(page, key)).toHaveAttribute('data-pressed', 'false');
            await finish(page);
            await expect(page.locator('[data-current]')).toHaveCount(5);
            await type(page, 'AB');
            // Longer than Backspace takes to repeat.
            await page.waitForTimeout(700);
            await page.mouse.up();
            await type(page, 'C');
            await expectBoard(page, 'MILHO', 'ABC');
        });
    }

    const expectControlKept = async (page: Page) => {
        await expect(page.locator('[data-current]')).toHaveCount(5);
        await expect(screenKey(page, 'Jogo livre')).toBeFocused();
    };
    const expectTitleFocused = async (page: Page) => {
        await expect(title(page)).toBeFocused();
    };

    for (const { name, step, then } of [
        { name: 'a guess', step: 'reveal', then: expectControlKept },
        { name: 'a win', step: 'reveal', then: expectTitleFocused },
        { name: 'a win', step: 'wave', then: expectTitleFocused },
    ]) {
        test(`${name}, ${step}: a control reached with Tab keeps the focus until a letter`, async ({
            page,
        }) => {
            await openHeld(page);
            await sendHeld(page, name === 'a win' ? 'LIMAO' : 'MILHO');
            if (step === 'wave') {
                await reachWave(page);
            }
            const outline = (control: string) =>
                screenKey(page, control).evaluate((one) => getComputedStyle(one).outlineStyle);
            await tabTo(page, 'E');
            await page.keyboard.press('Enter');
            await page.keyboard.press('Backspace');
            await expect(screenKey(page, 'E')).toBeFocused();
            expect(await outline('E')).toBe('solid');
            await type(page, 'X');
            expect(await focusedName(page)).toBe('');
            expect((await boardOf(page))[1]).toBe('.....');

            // A button of the header still receives Enter, also one that changes nothing.
            await tabTo(page, 'Jogo livre');
            await screenKey(page, 'Jogo livre').evaluate((button) => {
                button.addEventListener('click', () => (document.title = 'clicked'));
            });
            await page.keyboard.press('Enter');
            await expect(page).toHaveTitle('clicked');
            expect(await outline('Jogo livre')).toBe('solid');

            // Up to the last animation: the reveal of a guess, or the wave of a win.
            if (name === 'a win' && step === 'reveal') {
                await reachWave(page);
            }
            await expect(screenKey(page, 'Jogo livre')).toBeFocused();
            await finish(page);
            await then(page);
        });
    }

    test('an animation cancelled by anyone releases its step', async ({ page }) => {
        await openHeld(page);
        await sendHeld(page, 'MILHO');
        await cancelAll(page);
        await expect(page.locator('[data-current]')).toHaveCount(5);
        await expect(screenKey(page, 'I')).toHaveAttribute('data-mark', 'correct');
        await sendHeld(page, 'LIMAO');
        await cancelAll(page);
        await expect(page.locator('[data-waving]')).toHaveCount(1);
        await cancelAll(page);
        await expect(title(page)).toBeFocused();
        await expectBoard(page, 'MILHO', 'LIMÃO');
    });

    test('a loss: the panel only at the end, and a new game appears still', async ({ page }) => {
        await openHeld(page);
        await play(page, ...LOSS.slice(0, 5));
        await sendHeld(page, 'LIMBO');
        await reach(page, REVEAL - 1);
        await wait(page);
        await expect(title(page)).toHaveCount(0);
        await finish(page);
        await expect(title(page)).toBeFocused();
        await page.waitForTimeout(500);
        await screenKey(page, 'Jogar de novo').click();
        await expectBoard(page);
        expect(await animations(page)).toEqual([]);
        expect(await outlinedPlaces(page)).toBe(5);
    });

    test('the 500 ms of the end panel start when it appears', async ({ page }) => {
        await openHeld(page);
        await stopClock(page);
        await sendHeld(page, 'LIMAO');
        await page.clock.runFor(REVEAL);
        await finish(page);
        await expect(page.locator('[data-waving]')).toHaveCount(1);
        await page.clock.runFor(WAVE);
        await finish(page);
        await expect(title(page)).toBeFocused();
        await page.clock.runFor(499);
        await screenKey(page, 'Jogar de novo').click();
        await expectBoard(page, 'LIMÃO');
        await page.clock.runFor(1);
        await screenKey(page, 'Jogar de novo').click();
        await expectBoard(page);
    });
});

test.describe('typing and refusals', () => {
    test('each letter hops 12% of its height, and deleting has no motion', async ({ page }) => {
        await openHeld(page);
        await type(page, 'LI');
        expect((await animations(page)).map(({ piece }) => piece)).toEqual([0, 1]);
        const rest = await boxOf(pieces(page).nth(2));
        await reach(page, 50);
        const hop = await boxOf(pieces(page).first());
        expect(rest.y - hop.y).toBeCloseTo(rest.height * 0.12, 1);

        await page.keyboard.press('Backspace');
        await expectBoard(page, 'L');
        expect((await animations(page)).map(({ piece }) => piece)).toEqual([0]);
        const empty = await boxOf(pieces(page).nth(1));
        expect(empty.y).toBeCloseTo(rest.y, 1);
        // The sixth letter has no place to hop.
        await finish(page);
        await type(page, 'IMPOX');
        expect((await animations(page)).map(({ piece }) => piece)).toEqual([1, 2, 3, 4]);
    });

    test('a letter typed during the shake is there, and both go on', async ({ page }) => {
        await openHeld(page);
        await type(page, 'LI');
        await finish(page);
        await page.keyboard.press('Enter');
        await reach(page, 100);
        await type(page, 'M');
        await expectBoard(page, 'LIM');
        const moving = await animations(page);
        expect(moving.map(({ piece }) => piece).sort()).toEqual([-1, 2]);
        await expect(screenKey(page, MISSING)).toBeVisible();
        // Neither did the message closed by a touch stop it.
        await screenKey(page, MISSING).click();
        await expect(screenKey(page, MISSING)).toHaveCount(0);
        expect(await animations(page)).toHaveLength(2);
    });

    test('the row shakes up to 6 px each way, and again from the start', async ({ page }) => {
        await openHeld(page);
        await type(page, 'LIMOX');
        await finish(page);
        const rest = await boxOf(pieces(page).first());
        await page.keyboard.press('Enter');
        await expect(screenKey(page, NOT_IN_LIST)).toBeVisible();
        const moved = async (time: number) => {
            await reach(page, time);
            return Math.round((await boxOf(pieces(page).first())).x - rest.x);
        };
        expect([await moved(50), await moved(100), await moved(150)]).toEqual([-6, 6, -5]);
        await page.keyboard.press('Enter');
        expect(await animations(page)).toHaveLength(1);
        expect((await boxOf(pieces(page).first())).x).toBeCloseTo(rest.x, 1);
        expect(await moved(50)).toBe(-6);
    });

    test('refused while a letter hops: the hop goes on, together with the shake', async ({
        page,
    }) => {
        await openHeld(page);
        await type(page, 'LI');
        await finish(page);
        await type(page, 'M');
        await reach(page, 40);
        await page.keyboard.press('Enter');
        await expect(screenKey(page, MISSING)).toBeVisible();
        const moving = async () => (await animations(page)).map(({ piece }) => piece).sort();
        expect(await moving()).toEqual([-1, 2]);
        // From where it was, not again from its start.
        expect(await shiftOf(page, 2)).toBeCloseTo(-11.25, 1);
        await reach(page, 75);
        expect(await shiftOf(page, 2)).toBeCloseTo(-8.22, 1);
        await reach(page, 100);
        expect(await moving()).toEqual([-1]);
    });

    test('accepted before the shake ends: the shake stops, the message leaves', async ({
        page,
    }) => {
        await openHeld(page);
        await type(page, 'MILH');
        await finish(page);
        await page.keyboard.press('Enter');
        await reach(page, 100);
        await type(page, 'O');
        await expect(screenKey(page, MISSING)).toBeVisible();
        await page.keyboard.press('Enter');
        await expect(screenKey(page, MISSING)).toHaveCount(0);
        const moving = await animations(page);
        expect(moving.filter(({ piece }) => piece === -1)).toEqual([]);
        // The last letter still hops, before its turn.
        expect(moving.filter(({ duration }) => duration === 100)).toHaveLength(1);
        expect(moving.filter(({ duration }) => duration === 225)).toHaveLength(10);
        await finish(page);
        await expect(page.locator('[data-current]')).toHaveCount(5);
    });
});

test.describe('AC-UI-05: with reduced motion', () => {
    /** Notes every animation started, and what is on the page when the guess is accepted. */
    const watch = (page: Page) =>
        page.addInitScript(() => {
            const element: {
                animate: (this: Element, ...options: Parameters<Element['animate']>) => Animation;
            } = Element.prototype;
            const { animate } = element;
            Element.prototype.animate = function (...options) {
                document.title = 'animated';
                return animate.apply(this, options);
            };
        });

    test('nothing moves, everything appears at once, and the next letter is typed', async ({
        page,
    }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await watch(page);
        await openGame(page);
        // Read in the same task as the key, and in the first step after it.
        const after = (keys: string[]) =>
            page.evaluate(async (all) => {
                for (const key of all) {
                    document.body.dispatchEvent(
                        new KeyboardEvent('keydown', { key, bubbles: true })
                    );
                    await Promise.resolve();
                }
                const texts = [...document.querySelectorAll('[data-state]')].map(
                    ({ textContent }) => textContent
                );
                return {
                    board: texts.join(''),
                    marks: document.querySelectorAll('button[data-mark]').length,
                    panel: document.querySelector('h2')?.textContent,
                    running: document.getAnimations().length,
                };
            }, keys);

        expect(await after(['Enter', 'm', 'Enter'])).toMatchObject({ board: 'M', running: 0 });
        await expect(screenKey(page, MISSING)).toBeVisible();
        expect(await after(['i', 'l', 'h', 'o', 'Enter', 'a'])).toEqual({
            board: 'MILHOA',
            marks: 5,
            panel: undefined,
            running: 0,
        });
        expect(await after(['Backspace', 'l', 'i', 'm', 'a', 'o', 'Enter'])).toEqual({
            board: 'MILHOLIMÃO',
            marks: 0,
            panel: 'Você acertou em 2 tentativas',
            running: 0,
        });
        await expect(page).toHaveTitle('Token');
    });

    test('a letter held when the physical Enter submits is typed', async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await openGame(page);
        await type(page, 'MILHO');
        await screenKey(page, 'Q').hover();
        await page.mouse.down();
        await page.keyboard.press('Enter');
        await page.mouse.up();
        await expectBoard(page, 'MILHO', 'Q');
    });

    /** With the animations held, takes a game to the middle of this one. */
    async function goToStep(page: Page, step: 'hop' | 'shake' | 'reveal' | 'wave') {
        switch (step) {
            case 'hop':
                await type(page, 'L');
                break;
            case 'shake':
                await page.keyboard.press('Enter');
                break;
            case 'reveal':
                await sendHeld(page, 'MILHO');
                await reach(page, 500);
                break;
            case 'wave':
                await sendHeld(page, 'LIMAO');
                await reachWave(page);
                break;
        }
    }
    /** The game takes the next letter. */
    async function expectNextLetter(page: Page, ...rows: string[]) {
        await type(page, 'I');
        await expectBoard(page, ...rows);
    }

    for (const { step, then } of [
        { step: 'hop', then: (page: Page) => expectNextLetter(page, 'LI') },
        { step: 'shake', then: (page: Page) => expectNextLetter(page, 'I') },
        {
            step: 'reveal',
            then: async (page: Page) => {
                await expect(page.locator('[data-current]')).toHaveCount(5);
                await expect(screenKey(page, 'I')).toHaveAttribute('data-mark', 'correct');
                await expectNextLetter(page, 'MILHO', 'I');
            },
        },
        {
            step: 'wave',
            then: async (page: Page) => {
                await expect(title(page)).toBeFocused();
                await expectBoard(page, 'LIMÃO');
            },
        },
    ] as const) {
        test(`turned on during the ${step}: it jumps to its end`, async ({ page }) => {
            await openHeld(page);
            await goToStep(page, step);
            expect((await animations(page)).length).toBeGreaterThan(0);

            await page.emulateMedia({ reducedMotion: 'reduce' });
            await expect.poll(() => animations(page)).toEqual([]);
            await then(page);
        });
    }
});

test.describe('the page stays where it is', () => {
    test('at 740 x 360, scrolled to the keyboard, until the panel appears', async ({ page }) => {
        await page.setViewportSize({ width: 740, height: 360 });
        await openHeld(page);
        const scrollY = () => page.evaluate(() => window.scrollY);
        await page.evaluate(() => {
            window.scrollTo(0, document.documentElement.scrollHeight);
        });
        const start = await scrollY();
        expect(start).toBeGreaterThan(50);
        await page.keyboard.press('Enter');
        await reach(page, 100);
        expect(await scrollY()).toBe(start);
        await sendHeld(page, 'LIMAO');
        for (const time of [500, REVEAL]) {
            await reach(page, time);
            expect(await scrollY()).toBe(start);
        }
        await expect(page.locator('[data-waving]')).toHaveCount(1);
        await reach(page, 300);
        expect(await scrollY()).toBe(start);
        await finish(page);
        await expect(title(page)).toBeFocused();
        const { bottom } = await boxOf(panel(page));
        expect(bottom).toBeLessThanOrEqual(360);
    });

    for (const height of [568, 640]) {
        test(`no scroll in any motion at 320 x ${String(height)}`, async ({ page }) => {
            await page.setViewportSize({ width: 320, height });
            await openHeld(page);
            const still = async (what: string) => {
                const over = await page.evaluate(() => {
                    const { scrollWidth, clientWidth, scrollHeight, clientHeight } =
                        document.documentElement;
                    return [scrollWidth - clientWidth, scrollHeight - clientHeight];
                });
                expect(over, what).toEqual([0, 0]);
                for (const { x, right } of await boxesOf(pieces(page))) {
                    expect(x, what).toBeGreaterThanOrEqual(0);
                    expect(right, what).toBeLessThanOrEqual(320);
                }
            };
            await page.keyboard.press('Enter');
            for (const time of [50, 100]) {
                await reach(page, time);
                await still(`shake, ${String(time)}`);
            }
            await finish(page);
            await play(page, ...LOSS.slice(0, 5));
            await sendHeld(page, 'LIMAO');
            for (const time of [150, 300, 500, 700, 900, 1100]) {
                await reach(page, time);
                await still(`reveal, ${String(time)}`);
            }
            await finish(page);
            await expect(page.locator('[data-waving]')).toHaveCount(1);
            for (const time of [134, 300, 414]) {
                await reach(page, time);
                await still(`wave, ${String(time)}`);
            }
            await finish(page);
            await expect(title(page)).toBeFocused();
            await still('panel');
            const heading = await boxesOf(title(page).locator('span'));
            for (const { x, right, height: line } of heading) {
                expect(x).toBeGreaterThanOrEqual(0);
                expect(right).toBeLessThanOrEqual(320);
                // One line each.
                expect(line).toBeLessThanOrEqual(42);
            }
        });
    }
});

test.describe('the curves approved in the mockup', () => {
    /** Reads something at each time, in ms from the start of the animations held. */
    async function expectCurve(
        page: Page,
        curve: [time: number, value: number][],
        read: () => Promise<number>,
        digits: number
    ) {
        for (const [time, value] of curve) {
            await reach(page, time);
            expect(await read(), `at ${String(time)} ms`).toBeCloseTo(value, digits);
        }
    }

    test('the hop slows down as it rises, and speeds up as it falls', async ({ page }) => {
        await openHeld(page);
        await type(page, 'L');
        await expectCurve(
            page,
            [
                [10, -3.7],
                [25, -8.22],
                [50, -12],
                [75, -8.22],
                [90, -3.7],
            ],
            () => shiftOf(page, 0),
            1
        );
    });

    test('the shake is even from one side to the other', async ({ page }) => {
        await openHeld(page);
        await page.keyboard.press('Enter');
        const row = pieces(page).first().locator('..');
        await expectCurve(
            page,
            [
                [10, -1.2],
                [40, -4.8],
                [60, -3.6],
                [90, 3.6],
                [110, 3.8],
                [140, -2.8],
                [160, -3.2],
                [190, 2.2],
                [210, 2.8],
                [240, -0.8],
                [260, -1.6],
                [290, -0.4],
            ],
            async () => (await matrixOf(row)).x,
            1
        );
    });

    test('the turn is fastest when edge-on, and is seen from 420 px', async ({ page }) => {
        await openHeld(page);
        await sendHeld(page, 'MILHO');
        const read = async () => {
            const { angle, sine, depth } = await matrixOf(pieces(page).first());
            // Not the distance itself: WebKit gives 6 decimals, too few to divide by.
            expect(depth * 420).toBeCloseTo(sine, 3);
            return angle;
        };
        await expectCurve(
            page,
            [
                [45, 5.6],
                [90, 19.3],
                [135, 38.6],
                [180, 62.3],
                [210, 80.2],
                [240, -80.2],
                [270, -62.3],
                [315, -38.6],
                [360, -19.3],
                [405, -5.6],
            ],
            read,
            0
        );
    });

    test('the wave rises fast, stays, falls, and bounces a little', async ({ page }) => {
        await openHeld(page);
        await sendHeld(page, 'LIMAO');
        await finish(page);
        await expect(page.locator('[data-waving]')).toHaveCount(1);
        await expectCurve(
            page,
            [
                [30, -18.73],
                [60, -27.19],
                [100, -31.27],
                [160, -31.39],
                [200, -26.64],
                [240, -11.33],
                [256, 0],
                [272, -3.42],
                [288, -5],
                [304, -3.42],
            ],
            () => shiftOf(page, 0),
            1
        );
    });
});

test('the wave: 32% of a piece, in front of the row above, with a ring around', async ({
    page,
}) => {
    await openHeld(page);
    await play(page, 'MILHO');
    await sendHeld(page, 'LIMAO');
    await finish(page);
    await expect(page.locator('[data-waving]')).toHaveCount(1);
    const first = pieces(page).nth(5);
    const rest = await boxOf(first);
    await reach(page, 320 * 0.42);
    const top = await boxOf(first);
    expect(rest.y - top.y).toBeCloseTo(rest.height * 0.32, 1);
    // The ring is in the color of the page, over the piece above.
    for (const [colorScheme, color] of [
        ['dark', 'rgb(74, 33, 80)'],
        ['light', 'rgb(242, 230, 244)'],
    ] as const) {
        await page.emulateMedia({ colorScheme });
        await expect(first).toHaveCSS('box-shadow', `${color} 0px 0px 0px 3px`);
    }
    const above = await boxOf(pieces(page).first());
    expect(top.y).toBeLessThan(above.bottom);
    const inFront = await page.evaluate(
        ([x = 0, y = 0]) => document.elementFromPoint(x, y)?.textContent,
        [top.x + top.width / 2, top.y + 2]
    );
    expect(inFront).toBe('L');
    await finish(page);
    await expect(title(page)).toBeFocused();
    await expect(first).toHaveCSS('box-shadow', 'none');
});

test.describe('fingers, as a touch screen sends them', () => {
    test.skip(({ browserName }) => browserName !== 'chromium', 'Only Chromium can simulate them');
    test.use({ hasTouch: true });

    test('a letter touched while another finger is on "Enviar" is cancelled', async ({ page }) => {
        await openHeld(page);
        await type(page, 'MILHO');
        const { on, down, up } = await fingersOf(page);
        const [enter, a] = [await on(0, 'Enviar'), await on(1, 'A')];
        await down(enter);
        await down(enter, a);
        await expect(page.locator('[data-pressed="true"]')).toHaveCount(0);
        await expect.poll(async () => (await animations(page)).length).toBeGreaterThan(5);
        await finish(page);
        await expect(page.locator('[data-current]')).toHaveCount(5);
        await up(a);
        await up();
        await type(page, 'X');
        await expectBoard(page, 'MILHO', 'X');
    });

    test('a touch during the reveal or the wave, released after, types nothing', async ({
        page,
    }) => {
        await openHeld(page);
        const { on, down, up } = await fingersOf(page);
        const a = await on(0, 'A');
        await sendHeld(page, 'MILHO');
        await down(a);
        await expect(page.locator('[data-pressed="true"]')).toHaveCount(0);
        await finish(page);
        await expect(page.locator('[data-current]')).toHaveCount(5);
        await up();
        await down(a);
        await up();
        await expectBoard(page, 'MILHO', 'A');
        await page.keyboard.press('Backspace');

        await sendHeld(page, 'LIMAO');
        await finish(page);
        await expect(page.locator('[data-waving]')).toHaveCount(1);
        const place = await on(0, 'V');
        await down(place);
        await finish(page);
        await expect(title(page)).toBeFocused();
        await up();
        await page.waitForTimeout(100);
        await expectBoard(page, 'MILHO', 'LIMÃO');
        await expect(title(page)).toBeFocused();
    });
});
