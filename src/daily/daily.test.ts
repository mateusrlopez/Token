import { afterEach, describe, expect, test, vi } from 'vitest';
import { dateOf, positionOf, secondsLeft } from '.';

/** An instant, by the clock on a wall in Brasília. */
const at = (clock: string) => Date.parse(`${clock}-03:00`);

afterEach(() => {
    vi.unstubAllEnvs();
});

describe.each(['Asia/Tokyo', 'America/Los_Angeles', 'UTC'])(
    'AC-MODE-03: a device in %s',
    (zone) => {
        test.each([
            ['2027-01-05T23:59:59', '2027-01-05', 1],
            ['2027-01-05T23:59:59.999', '2027-01-05', 1],
            ['2027-01-06T00:00:00', '2027-01-06', 86_400],
            ['2027-01-05T19:47:24.001', '2027-01-05', 4 * 3600 + 12 * 60 + 36],
            ['2026-12-31T23:59:59', '2026-12-31', 1],
            ['2028-02-29T12:00:00', '2028-02-29', 12 * 3600],
        ])('at %s in Brasília', (clock, date, left) => {
            vi.stubEnv('TZ', zone);
            // Without this, the zone of the device would not be the one of the test.
            expect(new Date(0).getTimezoneOffset()).toBe(
                { 'Asia/Tokyo': -540, 'America/Los_Angeles': 480, UTC: 0 }[zone]
            );
            expect(dateOf(at(clock))).toBe(date);
            expect(secondsLeft(at(clock), date)).toBe(left);
        });
    }
);

test('AC-MODE-04: for any other date nothing is left, neither negative nor a whole day', () => {
    for (const now of ['2027-01-06T00:00:00', '2027-01-08T10:00:00', '2027-01-04T23:00:00']) {
        expect(secondsLeft(at(now), '2027-01-05')).toBe(0);
    }
});

describe('AC-MODE-02: the position of the answer of a date', () => {
    test.each([
        ['2027-01-01', 0],
        ['2027-01-02', 1],
        ['2026-12-31', 1032],
        ['2026-12-28', 1029],
        ['2024-01-01', 1033 - (1096 - 1033)],
        // After the last answer, the first again.
        ['2029-10-29', 1032],
        ['2029-10-30', 0],
        ['2032-08-28', 0],
    ])('%s', (date, position) => {
        expect(positionOf(date, 1033)).toBe(position);
    });
});
