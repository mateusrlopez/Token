export const msPerDay = 86_400_000;

export function utcDay(now: number) {
    const start = Math.floor(now / msPerDay) * msPerDay;

    return {
        day: new Date(start).toISOString().slice(0, 10),
        msToNextDay: start + msPerDay - now,
    };
}
