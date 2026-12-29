import { expect } from '@playwright/test';
import { STATES, axeViolations, open, test } from './helpers';

const sizes = [
    { width: 320, height: 568 },
    { width: 375, height: 667 },
    { width: 1280, height: 800 },
];

for (const viewport of sizes) {
    for (const colorScheme of ['dark', 'light'] as const) {
        test.describe(`${String(viewport.width)} x ${String(viewport.height)}, ${colorScheme}`, () => {
            test.use({ viewport, colorScheme });

            test('the page opens with no error and passes axe', async ({ page, browserName }) => {
                expect(`${browserName} ${colorScheme} ${String(viewport.width)}`).not.toBe(
                    'firefox dark 320'
                );
                const problems: string[] = [];
                page.on('console', (message) => {
                    if (message.type() === 'error') {
                        problems.push(`console: ${message.text()}`);
                    }
                });
                page.on('pageerror', (error) => problems.push(`uncaught: ${error.message}`));
                page.on('requestfailed', (request) => problems.push(`failed: ${request.url()}`));
                page.on('response', (response) => {
                    if (response.status() >= 400) {
                        problems.push(`${String(response.status())}: ${response.url()}`);
                    }
                });

                await open(page, './');

                expect(problems).toEqual([]);
                await expect(page).toHaveTitle('Token');
                await expect(page.getByRole('heading')).toHaveText(['Token']);
                await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
                expect(await axeViolations(page)).toEqual([]);
            });

            test('the states page passes axe, with no sideways scroll', async ({ page }) => {
                await open(page, STATES);

                await expect(page.getByRole('heading', { level: 1 })).toHaveText('States');
                expect(await axeViolations(page)).toEqual([]);
                expect(
                    await page.evaluate(() => document.documentElement.scrollWidth)
                ).toBeLessThanOrEqual(viewport.width);
            });
        });
    }
}

test('the build has the icon and the license of the font, and not the states page', async ({
    request,
}) => {
    expect((await request.get('./icon.svg')).status()).toBe(200);
    expect((await request.get('./licenses/m-plus-rounded-1c.txt')).status()).toBe(200);
    expect((await request.get('./states.html')).status()).toBe(404);
});
