import { expect, test } from 'vitest';
import { isDayReply } from './day';

const valid = { day: '2028-02-29', msToNextDay: 86_400_000 };

test('AC-DAY-03 accepts both limits and ignores extra fields', () => {
    expect(isDayReply(valid)).toBe(true);
    expect(isDayReply({ ...valid, msToNextDay: 1, extra: true })).toBe(true);
});

test.each(
    [
        { ...valid, day: '2026-02-30' },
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
