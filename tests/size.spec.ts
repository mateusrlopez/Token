import { gzipSync } from 'node:zlib';
import { expect } from '@playwright/test';
import { test } from './helpers';

const LIMIT = 200_000;

test(`the files requested when the page opens add up to at most ${String(LIMIT)} bytes`, async ({
    page,
}) => {
    const responses = new Map<string, Promise<Buffer>>();
    page.on('response', (response) => {
        if (response.url().startsWith('http')) {
            responses.set(response.url(), response.body());
        }
    });

    await page.goto('./', { waitUntil: 'networkidle' });

    const files = await Promise.all(
        [...responses].map(async ([url, body]) => ({
            path: new URL(url).pathname,
            bytes: gzipSync(await body).length,
        }))
    );
    const total = files.reduce((sum, { bytes }) => sum + bytes, 0);
    const report = [...files, { path: 'total', bytes: total }]
        .map(({ path, bytes }) => `${String(bytes).padStart(9)}  ${path}`)
        .join('\n');
    console.log(report);

    // Without the script, what was measured is not the page.
    expect(files.length).toBeGreaterThan(1);
    expect(total, report).toBeLessThanOrEqual(LIMIT);
});
