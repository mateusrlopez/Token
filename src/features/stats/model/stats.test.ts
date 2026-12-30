import { describe, expect, test } from 'vitest';
import { countDaily, countFree, summaryOf, type DailyStats, type FreeStats } from './stats';

/** The date of a day of January 2027. */
const day = (number: number) => `2027-01-${String(number).padStart(2, '0')}`;

/** Plays free games in a row: a number of guesses for each win, or null for a loss. */
const free = (...games: (number | null)[]) =>
    games.reduce<FreeStats | null>((stats, guesses, index) => {
        return countFree(stats, `game ${String(index)}`, guesses);
    }, null);

/** Finishes daily games in this order. */
const daily = (...games: [date: string, guesses: number | null][]) =>
    games.reduce<DailyStats | null>(
        (stats, [date, guesses]) => countDaily(stats, date, guesses),
        null
    );
const won = (...days: number[]) => daily(...days.map((one): [string, number] => [day(one), 3]));

const streaks = (stats: DailyStats | null, today: string, open: string | null = null) => {
    const { streak, best } = summaryOf(stats, today, open);
    return [streak, best];
};

describe('AC-STAT-01: the numbers', () => {
    test('with no game: zeros, and 0% of wins', () => {
        expect(summaryOf(null, day(1), null)).toEqual({
            games: 0,
            won: 0,
            streak: 0,
            best: 0,
            wins: [0, 0, 0, 0, 0, 0],
        });
    });

    test('2 wins in 3 games are 66%, rounded down', () => {
        expect(summaryOf(free(3, null, 3), day(1), null).won).toBe(66);
        const stats = daily([day(1), 3], [day(2), null], [day(3), 3]);
        expect(summaryOf(stats, day(3), null).won).toBe(66);
    });

    test('21 wins in 22 games are 95%', () => {
        const wins = [0, 2, 6, 8, 4, 1];
        const stats = { last: 'one', wins, losses: 1, streak: 5, best: 12 };
        expect(summaryOf(stats, day(1), null)).toEqual({
            games: 22,
            won: 95,
            streak: 5,
            best: 12,
            wins,
        });
    });

    test('only losses are 0%, and only wins are 100%', () => {
        expect(summaryOf(free(null, null), day(1), null)).toMatchObject({ games: 2, won: 0 });
        expect(summaryOf(free(1, 6), day(1), null)).toMatchObject({
            games: 2,
            won: 100,
            wins: [1, 0, 0, 0, 0, 1],
        });
    });

    test('the daily word counts wins by number of guesses, and losses', () => {
        const stats = daily([day(1), 1], [day(2), 6], [day(4), null], [day(5), 6]);
        expect(stats).toEqual({ first: day(1), results: '16-X6' });
        expect(summaryOf(stats, day(5), null)).toEqual({
            games: 4,
            won: 75,
            streak: 1,
            best: 2,
            wins: [1, 0, 0, 0, 0, 2],
        });
    });
});

describe('AC-STAT-02: free play', () => {
    test('a win, a loss and a win: streak 1, best 1', () => {
        expect(free(3, null, 4)).toEqual({
            last: 'game 2',
            wins: [0, 0, 1, 1, 0, 0],
            losses: 1,
            streak: 1,
            best: 1,
        });
    });

    test('a loss ends the streak, and keeps the best', () => {
        expect(free(3, 3, 3, null, 3)).toMatchObject({ streak: 1, best: 3 });
        expect(free(3, null, 3, 3)).toMatchObject({ streak: 2, best: 2 });
    });

    test('the last game counted is not counted again', () => {
        const stats = countFree(null, 'one', 3);
        expect(countFree(stats, 'one', 5)).toBe(stats);
        expect(countFree(stats, 'two', 3)).toMatchObject({ last: 'two', streak: 2 });
    });
});

describe('AC-STAT-02: the dates won in a row', () => {
    test('the current date, not finished, does not end the streak. A missed one does', () => {
        const stats = won(1, 2, 3);
        expect(streaks(stats, day(3))).toEqual([3, 3]);
        expect(streaks(stats, day(4))).toEqual([3, 3]);
        expect(streaks(stats, day(5))).toEqual([0, 3]);
        expect(streaks(won(1, 3), day(3))).toEqual([1, 1]);
    });

    test('a loss ends it, also today', () => {
        const stats = daily([day(1), 3], [day(2), 3], [day(3), 3], [day(4), null]);
        expect(streaks(stats, day(4))).toEqual([0, 3]);
        expect(streaks(stats, day(5))).toEqual([0, 3]);
    });

    test('the date of a game still open does not end it while it has no result', () => {
        const stats = won(1, 2);
        expect(streaks(stats, day(4), day(3))).toEqual([2, 2]);
        // Without the open game, as after a reload.
        expect(streaks(stats, day(4))).toEqual([0, 2]);
        expect(streaks(won(1, 2, 3), day(4))).toEqual([3, 3]);
        expect(streaks(won(1, 2, 3, 4), day(4))).toEqual([4, 4]);
        // Two dates later, only the open one and the current one are skipped.
        expect(streaks(stats, day(5), day(3))).toEqual([0, 2]);
        const lost = daily([day(1), 3], [day(2), 3], [day(3), null]);
        expect(streaks(lost, day(4), day(3))).toEqual([0, 2]);
    });

    test('the best is never less than a streak over an open date', () => {
        expect(streaks(won(1, 2, 4), day(4), day(3))).toEqual([3, 3]);
        expect(streaks(won(1, 2, 4), day(4))).toEqual([1, 2]);
    });

    test('later dates, of a clock that was ahead, are only in the games and in the best', () => {
        const stats = won(1, 2, 10, 11, 12);
        expect(streaks(stats, day(3))).toEqual([2, 3]);
        expect(summaryOf(stats, day(3), null).games).toBe(5);
        expect(streaks(stats, day(12))).toEqual([3, 3]);
        expect(streaks(won(10), day(3))).toEqual([0, 1]);
    });

    test('the order in which the games end does not matter', () => {
        expect(won(3, 1, 4, 2)).toEqual({ first: day(1), results: '3333' });
        expect(won(1, 2, 3, 4)).toEqual(won(4, 3, 2, 1));
    });

    test('a date is counted once, with its first result', () => {
        const stats = won(1, 2, 4);
        expect(countDaily(stats, day(2), 5)).toBe(stats);
        expect(countDaily(stats, day(4), null)).toBe(stats);
    });

    test('a date before the first is added at the beginning, and no other changes', () => {
        const stats = daily([day(5), 3], [day(6), null]);
        expect(countDaily(stats, day(2), 4)).toEqual({ first: day(2), results: '4--3X' });
        expect(countDaily(stats, day(4), null)).toEqual({ first: day(4), results: 'X3X' });
    });

    test('the clock at 1970: about 20 KB, and the other dates are the same', () => {
        const stats = countDaily(won(4, 5), '1970-01-01', 2);
        expect(stats.first).toBe('1970-01-01');
        expect(stats.results).toMatch(/^2-+33$/);
        expect(stats.results).toHaveLength(20_824);
        expect(streaks(stats, day(5))).toEqual([2, 2]);
        expect(countDaily(stats, day(6), 1).results).toMatch(/-331$/);
    });

    test('months and leap days are whole', () => {
        const stats = daily(['2028-02-28', 3], ['2028-02-29', 3], ['2028-03-01', 3]);
        expect(stats?.results).toBe('333');
        expect(streaks(stats, '2028-03-01')).toEqual([3, 3]);
    });
});
