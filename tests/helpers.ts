import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { test as base, expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import type { AxeResults } from 'axe-core';

const axePath = createRequire(import.meta.url).resolve('axe-core/axe.min.js');

/** The page with every state, on the development server: the build does not have it. */
export const STATES = 'http://localhost:4320/states.html';

/** An instant, by the clock on a wall in Brasília: `2027-01-05T12:00:00`. */
export const inBrasilia = (clock: string) => Date.parse(`${clock}-03:00`);

/** When every test begins, unless it says another time: the fifth daily word. */
export const NOW = inBrasilia('2027-01-05T12:00:00');

/** Every test has its own date, which goes on from `NOW` as the real time does. */
export const test = base.extend({
    context: async ({ context }, use) => {
        await context.clock.install({ time: NOW });
        await use(context);
    },
});

/** Stops the clock of the page, an hour later. From then on it moves only with `runFor`. */
export const stopClock = (page: Page) => page.clock.pauseAt(NOW + 3_600_000);

/**
 * Opens a page and waits for its fonts, also the one that only dialogs use: browsers ask for it as
 * the first one opens, and until it arrives the texts have other widths. A test may refuse them.
 */
export async function open(page: Page, url: string) {
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.evaluate(async () => {
        await Promise.allSettled(Array.from(document.fonts, (font) => font.load()));
    });
}

/**
 * Until the words arrive and the keys answer. That nothing was requested for a while does not tell:
 * on a slow machine, the page may not have asked for them yet.
 */
async function takesKeys(page: Page) {
    await expect(page.locator('main')).toBeVisible();
    await expect(page.locator('[data-loading=true]')).toHaveCount(0);
}

export async function axeViolations(page: Page) {
    await page.addScriptTag({ path: axePath });
    return page.evaluate(async () => {
        const { axe } = window as unknown as { axe: { run: () => Promise<AxeResults> } };
        const results = await axe.run();
        return results.violations.map(({ id, help, nodes }) => ({
            id,
            help,
            where: nodes.map(({ html }) => html),
        }));
    });
}

/** The end panel, which takes the place of the keyboard. */
export const panel = (page: Page) => page.locator('[data-tight]');

export const pieces = (page: Page) => page.locator('[data-state]');

export async function boxOf(locator: Locator) {
    const box = await locator.boundingBox();
    if (!box) {
        throw new Error('Not on the page');
    }
    return { ...box, right: box.x + box.width, bottom: box.y + box.height };
}

/** The boxes of every element found, read at once. */
export const boxesOf = (locator: Locator) =>
    locator.evaluateAll((elements) =>
        elements.map((element) => {
            const { x, y, width, height, right, bottom } = element.getBoundingClientRect();
            return { text: element.textContent, x, y, width, height, right, bottom };
        })
    );

const answersIn = (file: string) =>
    readFileSync(path.join(import.meta.dirname, '../src/features/words/assets', file), 'utf8')
        .trim()
        .split('\n\n')[1]
        ?.split('\n') ?? [];

/** The answers in Portuguese, in the order of the dates. */
export const ANSWERS = answersIn('pt.txt');
export const ENGLISH_ANSWERS = answersIn('en.txt');

/** What Math.random has to give for this free answer: the daily word is skipped. */
function randomFor(answer: string, dailyWord = ANSWERS[4], answers = ANSWERS): number {
    const position = answers.filter((one) => one !== dailyWord).indexOf(answer);
    if (position === -1) {
        throw new Error(`${answer} is not drawn`);
    }
    return (position + 0.5) / (answers.length - 1);
}

const fixRandom = (constant: number) => {
    Math.random = () => constant;
};

/**
 * Opens free play with this answer: a constant in place of Math.random, which React calls too.
 * The mode is the last one used, unless the test has already saved a choice.
 */
export async function openGame(page: Page, answer = 'LIMÃO') {
    await page.addInitScript(fixRandom, randomFor(answer));
    await page.addInitScript(() => {
        try {
            if (localStorage.getItem('token.choices') === null) {
                localStorage.setItem('token.choices', '{"version":1,"mode":"free"}');
            }
        } catch {
            // Refused by the test: the daily word opens.
        }
    });
    await open(page, './');
    await takesKeys(page);
}

/** The date of an answer: the first one is of 2027-01-01. */
export function dateOf(answer: string): string {
    const position = ANSWERS.indexOf(answer);
    if (position === -1) {
        throw new Error(`${answer} is not an answer`);
    }
    return new Date(Date.UTC(2027, 0, 1 + position)).toISOString().slice(0, 10);
}

/** Opens the page at this instant: the daily word, unless the test has saved another mode. */
export async function openDaily(page: Page, clock = `${dateOf('LIMÃO')}T12:00:00`) {
    await page.clock.install({ time: inBrasilia(clock) });
    await open(page, './');
    await takesKeys(page);
}

/** Chooses the answer of the next free game. The daily word is that of `NOW`, or the one given. */
export const nextAnswer = (page: Page, answer: string, dailyWord?: string, answers?: string[]) =>
    page.evaluate(fixRandom, randomFor(answer, dailyWord, answers));

/** From the next page on, every animation waits at its start until `reach` or `finish`. */
export const holdAnimations = (page: Page) =>
    page.addInitScript(() => {
        const element: {
            animate: (this: Element, ...options: Parameters<Element['animate']>) => Animation;
        } = Element.prototype;
        const { animate } = element;
        Element.prototype.animate = function (...options) {
            const animation = animate.apply(this, options);
            animation.pause();
            return animation;
        };
    });

/** Opens a free game with its animations held. */
export async function openHeld(page: Page, answer?: string) {
    await holdAnimations(page);
    await openGame(page, answer);
}

/** Takes the animations held to this time, in ms from their start. The past ones finish. */
export const reach = (page: Page, time: number) =>
    page.evaluate((now) => {
        for (const animation of document.getAnimations()) {
            if (Math.round(Number(animation.effect?.getComputedTiming().endTime)) <= now) {
                animation.finish();
            } else {
                animation.currentTime = now;
            }
        }
    }, time);

export const finish = (page: Page) => reach(page, Infinity);

/** Ends the reveal of a win, with the animations held, and waits for its wave to begin. */
export async function reachWave(page: Page) {
    await finish(page);
    await expect(page.locator('[data-waving]')).toHaveCount(1);
}

/** Erases what the game saved, so that the next page opened starts another. */
export const forgetGame = (page: Page) =>
    page.evaluate(() => {
        localStorage.clear();
    });

/**
 * Takes the mouse over a control, brought into view first. Playwright would wait for one that is
 * disabled to answer.
 */
export async function pointAt(page: Page, control: Locator) {
    await control.scrollIntoViewIfNeeded();
    const { x, y, width, height } = await boxOf(control);
    await page.mouse.move(x + width / 2, y + height / 2);
    await expect.poll(() => control.evaluate((element) => element.matches(':hover'))).toBe(true);
}

/** Presses and releases the mouse over a control, as `pointAt`. */
export async function pressDisabled(page: Page, control: Locator) {
    await expect(control).toBeDisabled();
    await pointAt(page, control);
    await page.mouse.down();
    await page.mouse.up();
}

/** The letters on the board, one text for each row, with "." in the empty places. */
export async function boardOf(page: Page): Promise<string[]> {
    const letters = await pieces(page).evaluateAll((all) => all.map((one) => one.textContent));
    return Array.from({ length: 6 }, (_, row) =>
        letters
            .slice(row * 5, row * 5 + 5)
            .map((letter) => letter || '.')
            .join('')
    );
}

/** Waits for the rows given, and for nothing in the others. */
export async function expectBoard(page: Page, ...rows: string[]) {
    const expected = Array.from({ length: 6 }, (_, row) => (rows[row] ?? '').padEnd(5, '.'));
    await expect.poll(() => boardOf(page)).toEqual(expected);
}

/** Types with the physical keyboard. */
export async function type(page: Page, ...words: string[]) {
    for (const word of words) {
        for (const letter of word) {
            await page.keyboard.press(letter);
        }
    }
}

/** Types and sends each word with the physical keyboard. */
export async function send(page: Page, ...words: string[]) {
    for (const word of words) {
        await type(page, word);
        await page.keyboard.press('Enter');
    }
}

export const screenKey = (page: Page, name: string) =>
    page.getByRole('button', { name, exact: true });

/**
 * Reaches a control as a player does. `Shift+Tab` for one before the pointer: at the end of the
 * page Tab leaves it, which cancels a press going on.
 */
export async function tabTo(page: Page, name: string, key: 'Tab' | 'Shift+Tab' = 'Tab') {
    const control = screenKey(page, name);
    for (let press = 0; press < 40; press++) {
        await page.keyboard.press(key);
        if (await control.evaluate((element) => element === document.activeElement)) {
            return;
        }
    }
    throw new Error(`Tab does not reach ${name}`);
}

/** A finger on the screen. Real touches, which only Chromium can simulate. */
export type Finger = [id: number, x: number, y: number];

export async function fingersOf(page: Page) {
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
