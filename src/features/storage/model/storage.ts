import type { Game } from '../../game/model/game';
import type { DailyStats, FreeStats, Stats } from '../../stats/model/stats';

/** The version of every entry. */
const VERSION = 1;

/** The script of index.html reads it too, and has to accept the same themes. */
const CHOICES = 'token.choices';

export type Theme = 'dark' | 'light';

export type Mode = 'daily' | 'free';

export type Language = 'pt' | 'en';

/** What the player chose. Without a theme or a language, it follows the system or the browser. */
export interface Choices {
    readonly language?: Language;
    readonly theme?: Theme;
    readonly mode?: Mode;
}

export interface SavedGame {
    /** Tells this game apart from every other. */
    readonly id: string;
    /** The date of a daily game, in Brasília: `2027-01-05`. A free game has none. */
    readonly date?: string;
    readonly game: Game;
}

/** `saved` is null when there is no entry, or when it was not accepted. */
export interface Reading<Saved> {
    readonly saved: Saved | null;
    /** The browser did not allow it. */
    readonly refused: boolean;
}

type Fields = Partial<Record<string, unknown>>;

const isObject = (value: unknown): value is Fields => typeof value === 'object' && value !== null;

const isWord = (value: unknown): value is string =>
    typeof value === 'string' && value === value.normalize('NFC').toUpperCase();

/** A choice that is not valid counts as absent, and the others are kept. */
const choicesOf = ({ language, theme, mode }: Fields): Choices => ({
    ...(language === 'pt' || language === 'en' ? { language } : {}),
    ...(theme === 'dark' || theme === 'light' ? { theme } : {}),
    ...(mode === 'daily' || mode === 'free' ? { mode } : {}),
});

/** Whether it is a date that exists, such as `2027-01-05`. */
function isDate(value: unknown): value is string {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
    }
    // Some browsers take February 30 for March 2.
    const time = Date.parse(value);
    return !Number.isNaN(time) && new Date(time).toISOString().startsWith(value);
}

/** Whether the game can be played is up to `session`. */
function gameOf(mode: Mode, { id, date, game }: Fields): SavedGame | null {
    if (typeof id !== 'string' || id === '' || !isObject(game)) {
        return null;
    }
    const { answer, guesses, gaveUp } = game;
    if (
        !isWord(answer) ||
        !Array.isArray(guesses) ||
        !guesses.every(isWord) ||
        typeof gaveUp !== 'boolean'
    ) {
        return null;
    }
    const saved = { id, game: { answer, guesses, gaveUp } };
    if (mode === 'free') {
        return saved;
    }
    return isDate(date) ? { ...saved, date } : null;
}

const isCount = (value: unknown): value is number =>
    Number.isSafeInteger(value) && Number(value) >= 0;

function freeStatsOf({ last, wins, losses, streak, best }: Fields): FreeStats | null {
    if (
        typeof last !== 'string' ||
        last === '' ||
        !Array.isArray(wins) ||
        wins.length !== 6 ||
        !wins.every(isCount) ||
        !isCount(losses) ||
        !isCount(streak) ||
        !isCount(best)
    ) {
        return null;
    }
    const allWins = wins.reduce((total, one) => total + one, 0);
    return streak <= best && best <= allWins ? { last, wins, losses, streak, best } : null;
}

function dailyStatsOf({ first, results }: Fields): DailyStats | null {
    // At least one result, and one at each end.
    return isDate(first) &&
        typeof results === 'string' &&
        /^[1-6X](?:[1-6X-]*[1-6X])?$/.test(results)
        ? { first, results }
        : null;
}

function parse(text: string): unknown {
    try {
        return JSON.parse(text);
    } catch {
        return null;
    }
}

function read<Saved>(name: string, savedOf: (fields: Fields) => Saved | null): Reading<Saved> {
    let text: string | null;
    try {
        // Some browsers throw when it is only mentioned.
        text = localStorage.getItem(name);
    } catch {
        return { saved: null, refused: true };
    }
    const entry = text === null ? null : parse(text);
    const accepted = isObject(entry) && entry.version === VERSION;
    return { saved: accepted ? savedOf(entry) : null, refused: false };
}

/** Whether the browser allowed it. */
function write(name: string, saved: object): boolean {
    try {
        localStorage.setItem(name, JSON.stringify({ version: VERSION, ...saved }));
        return true;
    } catch {
        return false;
    }
}

/** Each slot has its own entry. */
const entryOf = (language: Language, mode: Mode) => `token.game.${mode}.${language}`;
const statsEntryOf = (language: Language, mode: Mode) => `token.stats.${mode}.${language}`;

export const readGame = (language: Language, mode: Mode) =>
    read(entryOf(language, mode), (fields) => gameOf(mode, fields));
export const writeGame = (language: Language, mode: Mode, { id, date, game }: SavedGame) =>
    write(entryOf(language, mode), { id, date, game });
export const readStats = (language: Language, mode: Mode): Reading<Stats> =>
    read<Stats>(statsEntryOf(language, mode), mode === 'free' ? freeStatsOf : dailyStatsOf);
export const writeStats = (language: Language, mode: Mode, stats: Stats) =>
    write(statsEntryOf(language, mode), stats);
export const readChoices = () => read(CHOICES, choicesOf);
export const writeChoices = ({ language, theme, mode }: Choices) =>
    write(CHOICES, { language, theme, mode });
