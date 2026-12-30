import { bestMarks, statusOf, type Status } from '../../game/model/game';
import { marksOf, type Mark } from '../../game/model/marks';
import type { Summary } from '../../stats/model/stats';
import type { Language, Mode, Theme } from '../../storage/model/storage';
import type { Play, Refusal } from '../model/state';

export interface MarkedLetter {
    letter: string;
    mark: Mark;
}

/** What the screens show of the current game, and what they can do with it. */
export interface GameSession {
    /** Of the words and of the texts. */
    language: Language;
    /**
     * Also the current one, which the player then keeps. It is saved only once its words arrive, and
     * they are requested again if they had failed.
     */
    chooseLanguage: (language: Language) => void;
    mode: Mode;
    /** Each mode has its own game in each language, which is shown as it was left. */
    chooseMode: (mode: Mode) => void;
    /** `loading` until the words arrive. If they do not, it stays so. */
    status: 'loading' | Status;
    /** Tells this game apart from every other. Null while the words load. */
    id: string | null;
    /** Of a daily game, as `2027-01-05`: the one it started on. Null in free play. */
    date: string | null;
    /** The accepted guesses, with accents. */
    guesses: readonly (readonly MarkedLetter[])[];
    /** The letters of the current row, not sent yet. */
    typed: string;
    /** The best mark of each letter already used. */
    keyMarks: Readonly<Partial<Record<string, Mark>>>;
    /** Null until the game ends. */
    answer: string | null;
    /** The player ended it as a loss. */
    gaveUp: boolean;
    /** Why the last guess was refused, until it is dismissed or a guess is accepted. */
    refusal: Refusal | null;
    /** Receives a capital letter, `enter` or `backspace`. Ignored out of a game. */
    press: (key: string) => void;
    dismissRefusal: () => void;
    /** Another free game, or the daily word of the current date. */
    playAgain: () => void;
    /** Ends the game as a loss, unless the date has just put another in its place. */
    giveUp: () => void;
    /** The daily word on the screen, not finished, is of a date that is no longer the current one. */
    ofPastDate: boolean;
    /**
     * The seconds until the next daily word, or 0 when there is already another. Null when there
     * is nothing to wait for: in free play, and until the daily game ends.
     */
    nextWordIn: number | null;
    /** Of this mode and language, as last read or counted. They follow the date. */
    statistics: Summary;
    /** Reads what the browser saved of them, which another tab may have changed. */
    readStatistics: () => void;
    /** The theme the player chose, or null while it follows the system. */
    theme: Theme | null;
    chooseTheme: (theme: Theme) => void;
    /**
     * The browser did not save the game, the statistics or a choice. True once per visit, until
     * dismissed.
     */
    savingRefused: boolean;
    dismissSavingRefused: () => void;
}

type ShownGame = Pick<
    GameSession,
    'status' | 'id' | 'date' | 'guesses' | 'typed' | 'keyMarks' | 'answer' | 'gaveUp' | 'refusal'
>;

const LOADING: ShownGame = {
    status: 'loading',
    id: null,
    date: null,
    guesses: [],
    typed: '',
    keyMarks: {},
    answer: null,
    gaveUp: false,
    refusal: null,
};

/** What the screens show of a game, or of none while its words load. */
export function shownGame(play: Play | null): ShownGame {
    if (!play) {
        return LOADING;
    }
    const { id, game, typed, refusal } = play;
    const status = statusOf(game);
    return {
        status,
        id,
        date: play.date ?? null,
        guesses: game.guesses.map((guess) => {
            const letters = Array.from(guess);
            return marksOf(game.answer, guess).map((mark, place) => ({
                letter: letters[place] ?? '',
                mark,
            }));
        }),
        typed,
        keyMarks: bestMarks(game),
        answer: status === 'playing' ? null : game.answer,
        gaveUp: game.gaveUp,
        refusal,
    };
}
