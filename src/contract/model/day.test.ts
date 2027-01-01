import { expect, test } from 'vitest';
import { utcDay } from '@/shared/model/utc-day';
import { isDayReply } from './day';

const valid = { day: '2028-02-29', msToNextDay: 86_400_000 };

test('AC-DAY-03 accepts both limits and ignores extra fields', () => {
    expect(isDayReply(valid)).toBe(true);
    expect(isDayReply({ ...valid, msToNextDay: 1, extra: true })).toBe(true);
});

test.each(
    [
        { ...valid, day: '2026-02-30' },
        { ...valid, day: '2027-02-29' },
        { ...valid, day: '2026-2-01' },
        { ...valid, day: '2026-13-01' },
        { ...valid, msToNextDay: 0 },
        { ...valid, msToNextDay: 86_400_001 },
        { ...valid, msToNextDay: 1.5 },
        { ...valid, msToNextDay: '1' },
        { day: valid.day },
        { msToNextDay: valid.msToNextDay },
        null,
        [valid],
    ].map((value) => [value])
)('AC-DAY-03 rejects %j', (value) => {
    expect(isDayReply(value)).toBe(false);
});

test('AC-DAY-03 produces valid replies at both ends of every day in 2027 and 2028', () => {
    const dayStart = new Date(Date.UTC(2027, 0, 1));

    while (dayStart.getUTCFullYear() < 2029) {
        const day = dayStart.toISOString().slice(0, 10);
        const nextStart = dayStart.setUTCDate(dayStart.getUTCDate() + 1);

        for (const msToNextDay of [86_400_000, 1]) {
            const reply = utcDay(nextStart - msToNextDay);
            const context = `${day}, ${msToNextDay} ms until midnight`;
            expect(reply, context).toEqual({ day, msToNextDay });
            expect(isDayReply(reply), context).toBe(true);
        }
    }
});
