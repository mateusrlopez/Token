import { addGuess, startGame, statusOf, type Game } from '../game';
import type { Words } from '../words';

const WORD_LENGTH = 5;

/** Why a guess was not accepted. Each refusal is a new object, so that a repeated one is noticed. */
export interface Refusal {
    readonly reason: 'missingLetters' | 'notInList';
}

/** A game being played, with the letters typed and not sent. */
export interface Play {
    readonly words: Words;
    readonly game: Game;
    readonly typed: string;
    readonly refusal: Refusal | null;
}

export type Action =
    | { type: 'start'; words: Words; answer: string }
    /** A capital letter, `enter` or `backspace`. */
    | { type: 'press'; key: string }
    | { type: 'dismiss' };

function submit(play: Play): Play {
    const refused = (reason: Refusal['reason']) => ({ ...play, refusal: { reason } });
    if (play.typed.length < WORD_LENGTH) {
        return refused('missingLetters');
    }
    const guess = play.words.acceptedForm(play.typed);
    if (guess === null) {
        return refused('notInList');
    }
    return { ...play, game: addGuess(play.game, guess), typed: '', refusal: null };
}

/** The state is null while the words load: nothing pressed then has an effect, not even later. */
export function reduce(play: Play | null, action: Action): Play | null {
    if (action.type === 'start') {
        const { words, answer } = action;
        return { words, game: startGame(answer), typed: '', refusal: null };
    }
    if (!play) {
        return play;
    }
    if (action.type === 'dismiss') {
        return { ...play, refusal: null };
    }
    if (statusOf(play.game) !== 'playing') {
        return play;
    }
    switch (action.key) {
        case 'enter':
            return submit(play);
        case 'backspace':
            return { ...play, typed: play.typed.slice(0, -1) };
        default:
            return play.typed.length < WORD_LENGTH
                ? { ...play, typed: play.typed + action.key }
                : play;
    }
}
