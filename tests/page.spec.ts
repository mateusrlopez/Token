import { createRequire } from 'node:module';
import { expect, test } from '@playwright/test';
import type { AxeResults } from 'axe-core';

const axePath = createRequire(import.meta.url).resolve('axe-core/axe.min.js');

const sizes = [
    { width: 320, height: 568 },
    { width: 375, height: 667 },
    { width: 1280, height: 800 },
];

for (const viewport of sizes) {
    test.describe(`${String(viewport.width)} x ${String(viewport.height)}`, () => {
        test.use({ viewport });

        test('the page opens with no error and passes axe', async ({ page }) => {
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

            await page.goto('./', { waitUntil: 'networkidle' });

            expect(problems).toEqual([]);
            await expect(page).toHaveTitle('Token');
            await expect(page.getByRole('heading')).toHaveText(['Token']);

            await page.addScriptTag({ path: axePath });
            const violations = await page.evaluate(async () => {
                const { axe } = window as unknown as {
                    axe: { run: () => Promise<AxeResults> };
                };
                const results = await axe.run();
                return results.violations.map(({ id, help, nodes }) => ({
                    id,
                    help,
                    where: nodes.map(({ html }) => html),
                }));
            });
            expect(violations).toEqual([]);
        });
    });
}
