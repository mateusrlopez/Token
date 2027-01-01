import { brotliCompressSync, constants } from 'node:zlib';
import { expect, test, type Response } from '@playwright/test';

const limit = 200_000;

const compressedSize = async (response: Response) =>
    brotliCompressSync(await response.body(), {
        params: { [constants.BROTLI_PARAM_QUALITY]: 11 },
    }).length;

test('the JavaScript of /pt is within the limit', async ({ page }) => {
    const scripts: Response[] = [];
    page.on('response', (response) => {
        if (response.headers()['content-type']?.includes('javascript')) scripts.push(response);
    });
    await page.goto('/pt', { waitUntil: 'networkidle' });

    const sizes = await Promise.all(scripts.map(compressedSize));
    const total = sizes.reduce((sum, size) => sum + size, 0);
    console.log(`JavaScript of /pt: ${total} bytes in brotli, of ${limit} allowed.`);

    // Zero would mean that the scripts were not seen, not that there are none.
    expect(total).toBeGreaterThan(0);
    expect(total).toBeLessThanOrEqual(limit);
});
