import { useCallback, useEffect, useReducer } from 'react';
import { bestMarks, marksOf, statusOf, type Mark, type Status } from '../game';
import { loadWords, type Words } from '../words';
import { reduce, type Refusal } from './state';

export interface MarkedLetter {
    letter: string;
    mark: Mark;
}

/** What the screens show of the current game, and what they can do with it. */
export interface GameSession {
    /** `loading` until the words arrive. If they do not, it stays so. */
    status: 'loading' | Status;
    /** The accepted guesses, with accents. */
    guesses: readonly (readonly MarkedLetter[])[];
    /** The letters of the current row, not sent yet. */
    typed: string;
    /** The best mark of each letter already used. */
    keyMarks: Readonly<Partial<Record<string, Mark>>>;
    /** Null until the game ends. */
    answer: string | null;
    /** Why the last guess was refused, until it is dismissed or a guess is accepted. */
    refusal: Refusal | null;
    /** Receives a capital letter, `enter` or `backspace`. Ignored out of a game. */
    press: (key: string) => void;
    dismissRefusal: () => void;
    playAgain: () => void;
}

/** The random choice of free play. Tests replace Math.random. */
function draw({ answers }: Words): string {
    const answer = answers[Math.floor(Math.random() * answers.length)];
    if (answer === undefined) {
        throw new Error('The words have no answers');
    }
    return answer;
}

/** A free game in Portuguese. */
export function useGame(): GameSession {
    const [play, dispatch] = useReducer(reduce, null);
    const words = play?.words;

    useEffect(() => {
        let wanted = true;
        loadWords('pt').then(
            (loaded) => {
                if (wanted) {
                    dispatch({ type: 'start', words: loaded, answer: draw(loaded) });
                }
            },
            () => {
                // The page stays as it is while loading. The message is slice 13.
            }
        );
        return () => {
            wanted = false;
        };
    }, []);

    const press = useCallback((key: string) => {
        dispatch({ type: 'press', key });
    }, []);
    const dismissRefusal = useCallback(() => {
        dispatch({ type: 'dismiss' });
    }, []);
    const playAgain = useCallback(() => {
        if (words) {
            dispatch({ type: 'start', words, answer: draw(words) });
        }
    }, [words]);

    const actions = { press, dismissRefusal, playAgain };
    if (!play) {
        return {
            status: 'loading',
            guesses: [],
            typed: '',
            keyMarks: {},
            answer: null,
            refusal: null,
            ...actions,
        };
    }

    const { game, typed, refusal } = play;
    const status = statusOf(game);
    return {
        status,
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
        refusal,
        ...actions,
    };
}
