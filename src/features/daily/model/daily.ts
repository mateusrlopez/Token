const DAY = 86_400_000;

/** The date of the first answer of each list. */
const FIRST_DATE = '2027-01-01';

/** What a clock on a wall in Brasília shows, whatever the zone of the device. */
const BRASILIA = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Sao_Paulo',
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
});

function clockOf(now: number) {
    const parts = BRASILIA.formatToParts(now);
    const read = (type: Intl.DateTimeFormatPartTypes) =>
        parts.find((part) => part.type === type)?.value ?? '';
    return {
        date: `${read('year')}-${read('month')}-${read('day')}`,
        seconds: Number(read('hour')) * 3600 + Number(read('minute')) * 60 + Number(read('second')),
    };
}

/** The date in Brasília at an instant, in ms since 1970: `2027-01-05`. */
export const dateOf = (now: number): string => clockOf(now).date;

/**
 * The seconds until a date ends in Brasília, rounded up, so that a clock counts down to 1. Zero
 * when the current date is any other, also an earlier one.
 */
export function secondsLeft(now: number, date: string): number {
    const clock = clockOf(now);
    // The seconds of the clock are rounded down. Brazil has no daylight saving time since 2019.
    return clock.date === date ? DAY / 1000 - clock.seconds : 0;
}

/** The position of the answer of a date in a list with this many answers. */
export function positionOf(date: string, count: number): number {
    const days = Math.round((Date.parse(date) - Date.parse(FIRST_DATE)) / DAY);
    // The remainder of a negative number is negative.
    return ((days % count) + count) % count;
}
