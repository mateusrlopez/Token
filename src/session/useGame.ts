import { useCallback, useEffect, useRef, useState } from 'react';
import { bestMarks, marksOf, statusOf, type Mark, type Status } from '../game';
import { readChoices, readGame, writeChoices, writeGame, type Theme } from '../storage';
import { loadWords, type Words } from '../words';
import { canBePlayed, newGame, reduce, type Action, type Play, type Refusal } from './state';

export interface MarkedLetter {
    letter: string;
    mark: Mark;
}

/** What the screens show of the current game, and what they can do with it. */
export interface GameSession {
    /** `loading` until the words arrive. If they do not, it stays so. */
    status: 'loading' | Status;
    /** Tells this game apart from every other. Null while the words load. */
    id: string | null;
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
    /** The theme the player chose, or null while it follows the system. */
    theme: Theme | null;
    chooseTheme: (theme: Theme) => void;
    /** The browser did not save the game or the theme. True once per visit, until dismissed. */
    savingRefused: boolean;
    dismissSavingRefused: () => void;
}

/** The random choice of free play. Tests replace Math.random. */
function draw({ answers }: Words): string {
    const answer = answers[Math.floor(Math.random() * answers.length)];
    if (answer === undefined) {
        throw new Error('The words have no answers');
    }
    return answer;
}

/** A free game in Portuguese: the one saved, or a new one. */
export function useGame(): GameSession {
    const [play, setPlay] = useState<Play | null>(null);
    /** The same, for the presses that come before the next render. */
    const latest = useRef<Play | null>(null);
    const [opening] = useState(readChoices);
    const [theme, setTheme] = useState(opening.saved?.theme ?? null);
    const [refused, setRefused] = useState(opening.refused);
    const [dismissed, setDismissed] = useState(false);

    /** Saves the game as soon as it changes, so before anything moves on the screen. */
    const act = useCallback((action: Action, alreadySaved = false) => {
        const before = latest.current;
        const after = reduce(before, action);
        latest.current = after;
        setPlay(after);
        if (after && after.game !== before?.game && !alreadySaved && !writeGame(after)) {
            setRefused(true);
        }
    }, []);

    useEffect(() => {
        let wanted = true;
        loadWords('pt').then(
            (words) => {
                if (!wanted) {
                    return;
                }
                const { saved, refused: notRead } = readGame();
                if (notRead) {
                    setRefused(true);
                }
                if (saved && canBePlayed(saved.game)) {
                    act({ type: 'start', words, saved }, true);
                } else {
                    act({ type: 'start', words, saved: newGame(draw(words)) });
                }
            },
            () => {
                // The page stays as it is while loading. The message is slice 13.
            }
        );
        return () => {
            wanted = false;
        };
    }, [act]);

    const press = useCallback(
        (key: string) => {
            act({ type: 'press', key });
        },
        [act]
    );
    const dismissRefusal = useCallback(() => {
        act({ type: 'dismiss' });
    }, [act]);
    const playAgain = useCallback(() => {
        if (latest.current) {
            const { words } = latest.current;
            act({ type: 'start', words, saved: newGame(draw(words)) });
        }
    }, [act]);
    const chooseTheme = useCallback((chosen: Theme) => {
        setTheme(chosen);
        if (!writeChoices({ theme: chosen })) {
            setRefused(true);
        }
    }, []);
    const dismissSavingRefused = useCallback(() => {
        setDismissed(true);
    }, []);

    const always = {
        press,
        dismissRefusal,
        playAgain,
        theme,
        chooseTheme,
        savingRefused: refused && !dismissed,
        dismissSavingRefused,
    };
    if (!play) {
        return {
            status: 'loading',
            id: null,
            guesses: [],
            typed: '',
            keyMarks: {},
            answer: null,
            refusal: null,
            ...always,
        };
    }

    const { id, game, typed, refusal } = play;
    const status = statusOf(game);
    return {
        status,
        id,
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
        ...always,
    };
}
