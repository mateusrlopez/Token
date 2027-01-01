import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const headers = {
    'content-security-policy':
        "default-src 'self'; script-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'no-referrer',
};

const pages = [
    { path: '/', lang: 'en', title: 'Token' },
    { path: '/pt', lang: 'pt-BR', title: 'Token: a palavra do dia' },
    { path: '/en', lang: 'en', title: 'Token: the word of the day' },
];

for (const { path, lang, title } of pages) {
    test.describe(path, () => {
        test('opens in its language, with the headers and no error', async ({ page }) => {
            const errors: string[] = [];
            page.on('pageerror', (error) => errors.push(error.message));
            page.on('console', (message) => {
                // The icon arrives with slice 06.
                const missingIcon = message.location().url.endsWith('/favicon.ico');
                if (message.type() === 'error' && !missingIcon) errors.push(message.text());
            });

            const response = await page.goto(path, { waitUntil: 'networkidle' });

            expect(response?.status()).toBe(200);
            expect(response?.headers()).toMatchObject(headers);
            await expect(page.locator('html')).toHaveAttribute('lang', lang);
            await expect(page).toHaveTitle(title);
            expect(errors).toEqual([]);
        });

        test('has no accessibility violation', async ({ page }) => {
            await page.goto(path);
            const { violations } = await new AxeBuilder({ page })
                .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
                .analyze();

            expect(violations).toEqual([]);
        });
    });
}

test('/ links to each language', async ({ page }) => {
    await page.goto('/');

    for (const [name, lang, path] of [
        ['PT, Português', 'pt-BR', '/pt'],
        ['EN, English', 'en', '/en'],
    ]) {
        const link = page.getByRole('link', { name });
        await expect(link).toHaveAttribute('href', path);
        await expect(link).toHaveAttribute('lang', lang);
    }
});

for (const path of ['/pt', '/en']) {
    test(`${path} shows nothing`, async ({ page }) => {
        await page.goto(path);

        await expect(page.locator('body')).toHaveText('', { useInnerText: true });
    });
}
