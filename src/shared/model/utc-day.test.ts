import { expect, test } from 'vitest';
import { utcDay } from './utc-day';

test('AC-DAY-03 runs in the configured non-UTC zone', () => {
    const offset = new Date('2026-12-31T00:00:00Z').getTimezoneOffset();
    expect(offset, 'Run tests outside UTC').not.toBe(0);
    expect(offset, 'Run tests in the project time zone').toBe(
        Number(process.env.TOKEN_TEST_ZONE_OFFSET)
    );
});

test.each([
    ['2026-12-31T23:59:59.999Z', '2026-12-31', 1],
    ['2027-01-01T00:00:00.000Z', '2027-01-01', 86_400_000],
    ['2026-04-30T23:59:59.999Z', '2026-04-30', 1],
    ['2026-05-01T00:00:00.000Z', '2026-05-01', 86_400_000],
    ['2028-02-28T23:59:59.999Z', '2028-02-28', 1],
    ['2028-02-29T00:00:00.000Z', '2028-02-29', 86_400_000],
    ['2028-02-29T23:59:59.999Z', '2028-02-29', 1],
    ['2028-03-01T00:00:00.000Z', '2028-03-01', 86_400_000],
])('AC-DAY-03 UTC day at %s', (time, day, msToNextDay) => {
    expect(utcDay(Date.parse(time))).toEqual({ day, msToNextDay });
});
