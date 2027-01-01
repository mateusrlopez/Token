import { msPerDay } from '@/shared/model/utc-day';

export type DayReply = {
    day: string;
    msToNextDay: number;
};

export function isDay(value: unknown): value is string {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

    const date = new Date(value + 'T00:00:00.000Z');
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function isDayReply(value: unknown): value is DayReply {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;

    return (
        'day' in value &&
        isDay(value.day) &&
        'msToNextDay' in value &&
        typeof value.msToNextDay === 'number' &&
        Number.isInteger(value.msToNextDay) &&
        value.msToNextDay >= 1 &&
        value.msToNextDay <= msPerDay
    );
}
