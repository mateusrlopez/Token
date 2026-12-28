import type { Game } from '../game';

/** The version of every entry. */
const VERSION = 1;

const GAME = 'token.game.free.pt';
/** The script of index.html reads it too, and has to accept the same themes. */
const CHOICES = 'token.choices';

export type Theme = 'dark' | 'light';

/** What the player chose. Without a theme, it follows the system. */
export interface Choices {
    readonly theme?: Theme;
}

export interface SavedGame {
    /** Tells this game apart from every other. */
    readonly id: string;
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

function choicesOf({ theme }: Fields): Choices | null {
    if (theme === undefined) {
        return {};
    }
    return theme === 'dark' || theme === 'light' ? { theme } : null;
}

/** Whether the game can be played is up to `session`. */
function gameOf({ id, game }: Fields): SavedGame | null {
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
    return { id, game: { answer, guesses, gaveUp } };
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

export const readGame = () => read(GAME, gameOf);
export const writeGame = ({ id, game }: SavedGame) => write(GAME, { id, game });
export const readChoices = () => read(CHOICES, choicesOf);
export const writeChoices = ({ theme }: Choices) => write(CHOICES, { theme });
