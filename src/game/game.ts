import { marksOf, plainWord, type Mark } from './marks';
import { plainForm } from './plain';

const ATTEMPTS = 6;

const WORTH: Record<Mark, number> = { absent: 0, misplaced: 1, correct: 2 };

export type Status = 'playing' | 'won' | 'lost';

/** One game. Its words have composed accents (NFC). Status and marks are worked out from it. */
export interface Game {
    readonly answer: string;
    /** The accepted guesses, in the form shown. */
    readonly guesses: readonly string[];
    readonly gaveUp: boolean;
}

/** Throws when the answer is not five letters. */
export function startGame(answer: string): Game {
    plainWord(answer);
    return { answer: answer.normalize('NFC'), guesses: [], gaveUp: false };
}

export function statusOf(game: Game): Status {
    const answer = plainForm(game.answer);
    // The win comes first: the sixth guess can be the right one.
    if (game.guesses.some((guess) => plainForm(guess) === answer)) {
        return 'won';
    }
    return game.gaveUp || game.guesses.length >= ATTEMPTS ? 'lost' : 'playing';
}

/**
 * Adds a guess, which the caller has checked to be in the accepted words. A winning guess takes
 * the form of the answer. A finished game is returned as it is. In any other, throws when the
 * guess is not five letters.
 */
export function addGuess(game: Game, guess: string): Game {
    if (statusOf(game) !== 'playing') {
        return game;
    }
    const wins = plainWord(guess) === plainForm(game.answer);
    return { ...game, guesses: [...game.guesses, wins ? game.answer : guess.normalize('NFC')] };
}

/**
 * Ends the game as lost. The caller has checked that the mode allows it. A finished game is
 * returned as it is.
 */
export function giveUp(game: Game): Game {
    return statusOf(game) === 'playing' ? { ...game, gaveUp: true } : game;
}

/**
 * The best mark each letter has had, by its plain form. Only letters already used. Throws when a
 * guess of the game is not five letters.
 */
export function bestMarks(game: Game): Readonly<Partial<Record<string, Mark>>> {
    const best: Partial<Record<string, Mark>> = {};
    for (const guess of game.guesses) {
        const letters = plainForm(guess);
        marksOf(game.answer, guess).forEach((mark, place) => {
            const letter = letters.charAt(place);
            const before = best[letter];
            if (before === undefined || WORTH[mark] > WORTH[before]) {
                best[letter] = mark;
            }
        });
    }
    return best;
}
