const DAY = 86_400_000;

/** One place for each number of guesses of a win. */
const NO_WINS: readonly number[] = [0, 0, 0, 0, 0, 0];

const LOSS = 'X';
const NONE = '-';

/** The totals of free play. */
export interface FreeStats {
    /** The identifier of the last game counted. */
    readonly last: string;
    /** Six numbers, by number of guesses. */
    readonly wins: readonly number[];
    readonly losses: number;
    readonly streak: number;
    readonly best: number;
}

/** The result of every date of the daily word. */
export interface DailyStats {
    /** The date of the first result: `2027-01-05`. */
    readonly first: string;
    /** One character for each date from it on: `1` to `6` for a win, `X` for a loss, `-` for none. */
    readonly results: string;
}

export type Stats = FreeStats | DailyStats;

/** What the player sees. */
export interface Summary {
    readonly games: number;
    /** The percentage of wins, rounded down. */
    readonly won: number;
    readonly streak: number;
    readonly best: number;
    /** Six numbers, by number of guesses. */
    readonly wins: readonly number[];
}

const sum = (numbers: readonly number[]) => numbers.reduce((total, one) => total + one, 0);

/** How many dates `date` is after `first`. */
const daysFrom = (first: string, date: string) =>
    Math.round((Date.parse(date) - Date.parse(first)) / DAY);

/**
 * Counts a finished game of free play, unless it was the last one counted: then returns the same
 * object. `guesses`: how many a win took, or null for a loss.
 */
export function countFree(stats: FreeStats | null, id: string, guesses: number | null): FreeStats {
    if (stats?.last === id) {
        return stats;
    }
    const { wins, losses, streak, best } = stats ?? {
        wins: NO_WINS,
        losses: 0,
        streak: 0,
        best: 0,
    };
    if (guesses === null) {
        return { last: id, wins, losses: losses + 1, streak: 0, best };
    }
    return {
        last: id,
        wins: wins.map((games, place) => (place === guesses - 1 ? games + 1 : games)),
        losses,
        streak: streak + 1,
        best: Math.max(best, streak + 1),
    };
}

/**
 * Counts the finished game of a date, unless that date already has a result: then returns the same
 * object. `guesses`: how many a win took, or null for a loss.
 */
export function countDaily(
    stats: DailyStats | null,
    date: string,
    guesses: number | null
): DailyStats {
    const result = guesses === null ? LOSS : String(guesses);
    if (!stats) {
        return { first: date, results: result };
    }
    const { first, results } = stats;
    const place = daysFrom(first, date);
    if (place < 0) {
        return { first: date, results: result + NONE.repeat(-place - 1) + results };
    }
    if (place >= results.length) {
        return { first, results: results + NONE.repeat(place - results.length) + result };
    }
    return results.charAt(place) === NONE
        ? { first, results: results.slice(0, place) + result + results.slice(place + 1) }
        : stats;
}

const isWin = (result: string) => result !== '' && result !== LOSS && result !== NONE;

/** The dates won in a row, from the current one back. A pending one is skipped. */
function currentStreak({ first, results }: DailyStats, today: string, open: string | null) {
    const pending = [today, ...(open === null ? [] : [open])].map((date) => daysFrom(first, date));
    let streak = 0;
    for (let place = daysFrom(first, today); place >= 0; place--) {
        const result = results.charAt(place);
        if (isWin(result)) {
            streak++;
        } else if (result === LOSS || !pending.includes(place)) {
            break;
        }
    }
    return streak;
}

function dailySummary(stats: DailyStats, today: string, open: string | null): Summary {
    const wins = [...NO_WINS];
    let losses = 0;
    let run = 0;
    let longest = 0;
    for (const result of stats.results) {
        if (isWin(result)) {
            const place = Number(result) - 1;
            wins[place] = (wins[place] ?? 0) + 1;
        } else if (result === LOSS) {
            losses++;
        }
        run = isWin(result) ? run + 1 : 0;
        longest = Math.max(longest, run);
    }
    const streak = currentStreak(stats, today, open);
    // A streak that skips a date without a result is longer than any run.
    return { ...totals(wins, losses), streak, best: Math.max(longest, streak) };
}

function totals(wins: readonly number[], losses: number) {
    const games = sum(wins) + losses;
    return { games, won: games === 0 ? 0 : Math.floor((100 * sum(wins)) / games), wins };
}

/**
 * The numbers to show, zeros when nothing was counted. `today`: the current date. `open`: the date
 * of a daily game that can still be finished. Both only matter to the daily word, where they do not
 * end the streak while they have no result.
 */
export function summaryOf(stats: Stats | null, today: string, open: string | null): Summary {
    if (!stats) {
        return { ...totals(NO_WINS, 0), streak: 0, best: 0 };
    }
    if ('results' in stats) {
        return dailySummary(stats, today, open);
    }
    const { wins, losses, streak, best } = stats;
    return { ...totals(wins, losses), streak, best };
}
