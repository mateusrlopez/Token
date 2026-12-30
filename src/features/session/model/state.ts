import { addGuess, giveUp, startGame, statusOf, type Game } from '../../game/model/game';
import { plainForm } from '../../game/model/plain';
import type { SavedGame } from '../../storage/model/storage';
import type { Words } from '../../words/model/words';

const WORD_LENGTH = 5;

/** Why a guess was not accepted. Each refusal is a new object, so that a repeated one is noticed. */
export interface Refusal {
    readonly reason: 'missingLetters' | 'notInList';
}

/** A game being played, with the letters typed and not sent. */
export interface Play extends SavedGame {
    readonly words: Words;
    readonly typed: string;
    readonly refusal: Refusal | null;
}

export type Action =
    /** A new game, or a saved one. */
    | { type: 'start'; words: Words; saved: SavedGame }
    /** A capital letter, `enter` or `backspace`. */
    | { type: 'press'; key: string }
    | { type: 'giveUp' }
    | { type: 'dismiss' };

/** Different from every other, also where Math.random is a constant. */
function newId(): string {
    // crypto.randomUUID exists only on https and localhost.
    return Array.from(crypto.getRandomValues(new Uint32Array(4)), (part) => part.toString(36)).join(
        '-'
    );
}

/** The date is only of a daily game. */
export const newGame = (answer: string, date?: string): SavedGame => ({
    id: newId(),
    ...(date === undefined ? {} : { date }),
    game: startGame(answer),
});

/**
 * The random choice of free play, with one call to Math.random, which tests replace. The answer at
 * the position `skipped`, the daily word, is never drawn, and all the others have the same chance.
 */
export function draw(answers: readonly string[], skipped: number): string {
    const position = Math.floor(Math.random() * (answers.length - 1));
    const answer = answers[position < skipped ? position : position + 1];
    if (answer === undefined) {
        throw new Error('The words have no answers');
    }
    return answer;
}

const sameGame = (one: Game, other: Game) =>
    one.answer === other.answer &&
    one.gaveUp === other.gaveUp &&
    one.guesses.length === other.guesses.length &&
    one.guesses.every((guess, index) => guess === other.guesses[index]);

/** Whether the rules give this very game when it is played again. */
export function canBePlayed(game: Game): boolean {
    try {
        const played = game.guesses.reduce(addGuess, startGame(game.answer));
        return sameGame(game.gaveUp ? giveUp(played) : played, game);
    } catch {
        return false;
    }
}

function submit(play: Play): Play {
    const refused = (reason: Refusal['reason']) => ({ ...play, refusal: { reason } });
    if (play.typed.length < WORD_LENGTH) {
        return refused('missingLetters');
    }
    const { answer } = play.game;
    // The answer of a saved game may have left the list.
    const guess =
        play.words.acceptedForm(play.typed) ?? (play.typed === plainForm(answer) ? answer : null);
    if (guess === null) {
        return refused('notInList');
    }
    return { ...play, game: addGuess(play.game, guess), typed: '', refusal: null };
}

/** The state is null while the words load: nothing pressed then has an effect, not even later. */
export function reduce(play: Play | null, action: Action): Play | null {
    if (action.type === 'start') {
        const { words, saved } = action;
        return { words, ...saved, typed: '', refusal: null };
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
    if (action.type === 'giveUp') {
        return { ...play, game: giveUp(play.game), typed: '', refusal: null };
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
