import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';

const before = '2026-12-31T23:59:59.999Z';
const after = '2027-01-01T00:00:00.000Z';
const lastDay = { day: '2026-12-31', msToNextDay: 1 };
const newDay = { day: '2027-01-01', msToNextDay: 86_400_000 };

test('AC-DAY-03 the built server changes day without restarting', async ({ request }) => {
    const first = await request.get('/api/day', { headers: { 'x-test-now': before } });
    expect(first.status()).toBe(200);
    expect(first.headers()).toMatchObject({
        'content-type': 'application/json',
        'cache-control': 'no-store',
    });
    expect(await first.json()).toEqual(lastDay);

    const second = await request.get('/api/day', { headers: { 'x-test-now': after } });
    expect(second.status()).toBe(200);
    expect(await second.json()).toEqual(newDay);
});

test('AC-DAY-03 request dates and zones do not change the server day', async ({ request }) => {
    const response = await request.get('/api/day?day=2000-01-01&tz=Pacific%2FAuckland&extra=1', {
        headers: {
            'x-test-now': before,
            date: 'Sat, 01 Jan 2000 00:00:00 GMT',
            'x-time-zone': 'Pacific/Auckland',
        },
    });
    expect(await response.json()).toEqual(lastDay);
});

test('AC-DAY-03 concurrent requests have separate clocks', async ({ request }) => {
    const [first, second] = await Promise.all([
        request.get('/api/day', { headers: { 'x-test-now': before } }),
        request.get('/api/day', { headers: { 'x-test-now': after } }),
    ]);
    expect(await first.json()).toEqual(lastDay);
    expect(await second.json()).toEqual(newDay);
});

test('AC-DAY-03 the test clock isolates overlapping HTTP handlers', () => {
    expect(() => {
        execFileSync(
            process.execPath,
            ['--import', './tests/day-clock.ts', './tests/day-clock-probe.ts'],
            { env: { ...process.env, TZ: 'Asia/Tokyo' } }
        );
    }).not.toThrow();
});

test('AC-DAY-03 POST is not allowed', async ({ request }) => {
    const response = await request.post('/api/day');
    expect(response.status()).toBe(405);
});

test('AC-DAY-03 the countdown is calculated for every call on the same day', async ({
    request,
}) => {
    const first = await request.get('/api/day', { headers: { 'x-test-now': before } });
    const second = await request.get('/api/day', {
        headers: { 'x-test-now': '2026-12-31T23:59:59.998Z' },
    });
    expect(await first.json()).toEqual(lastDay);
    expect(await second.json()).toEqual({ ...lastDay, msToNextDay: 2 });
});
