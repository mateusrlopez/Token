import { createRequire } from 'node:module';
import type { Locator, Page } from '@playwright/test';
import type { AxeResults } from 'axe-core';

const axePath = createRequire(import.meta.url).resolve('axe-core/axe.min.js');

/** The page with every state, on the development server: the build does not have it. */
export const STATES = 'http://localhost:4320/states.html';

/** Opens a page and waits for its fonts. */
export async function open(page: Page, url: string) {
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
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
