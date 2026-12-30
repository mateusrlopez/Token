import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { dateOf, positionOf, secondsLeft } from '../../daily/model/daily';
import { bestMarks, statusOf, type Status } from '../../game/model/game';
import { marksOf, type Mark } from '../../game/model/marks';
import { preferredLanguage } from '../../i18n/model/preferred';
import { summaryOf, type Stats, type Summary } from '../../stats/model/stats';
import {
    readChoices,
    readGame,
    writeChoices,
    writeGame,
    type Choices,
    type Language,
    type Mode,
    type Theme,
} from '../../storage/model/storage';
import { loadWords, type Words } from '../../words/model/words';
import { openRecords } from '../model/records';
import {
    canBePlayed,
    draw,
    newGame,
    reduce,
    type Action,
    type Play,
    type Refusal,
} from '../model/state';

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

/** What is on the screen. */
interface Shown {
    language: Language;
    mode: Mode;
    /** Null while the words load. */
    play: Play | null;
    nextWordIn: number | null;
    stats: Stats | null;
    /** The current date, in Brasília. */
    today: string;
}

/** The game of each language and mode, one of them on the screen: the one saved, or a new one. */
export function useGame(): GameSession {
    const [opening] = useState(readChoices);
    const choices = useRef<Choices>(opening.saved ?? {});
    const [theme, setTheme] = useState(opening.saved?.theme ?? null);
    const [refused, setRefused] = useState(opening.refused);
    const [dismissed, setDismissed] = useState(false);

    const [shown, setShown] = useState<Shown>(() => ({
        language: opening.saved?.language ?? preferredLanguage(navigator.languages),
        mode: opening.saved?.mode ?? 'daily',
        play: null,
        nextWordIn: null,
        stats: null,
        today: dateOf(Date.now()),
    }));
    /** What is true now, for what comes before the next render. */
    const mode = useRef(shown.mode);
    const language = useRef(shown.language);
    /** The player chose a language in this visit, so the one on the screen is to be saved. */
    const languageChosen = useRef(false);
    /** The words of each language, or `coming` while they are on their way. */
    const lists = useRef(new Map<Language, Words | 'coming'>());
    /** The games already shown since the page loaded. */
    const plays = useRef<Record<Language, Record<Mode, Play | null>>>({
        pt: { daily: null, free: null },
        en: { daily: null, free: null },
    });

    const [records] = useState(() =>
        openRecords(() => {
            setRefused(true);
        })
    );

    /** The words of the language on the screen, or null while they are not here. */
    const wordsNow = useCallback((): Words | null => {
        const list = lists.current.get(language.current);
        return list === undefined || list === 'coming' ? null : list;
    }, []);

    const show = useCallback(() => {
        const now = { language: language.current, mode: mode.current };
        const play = plays.current[now.language][now.mode];
        const nextWordIn =
            play?.date !== undefined && statusOf(play.game) !== 'playing'
                ? secondsLeft(Date.now(), play.date)
                : null;
        const stats = records.known(now.language, now.mode);
        const today = dateOf(Date.now());
        setShown((before) =>
            before.language === now.language &&
            before.mode === now.mode &&
            before.play === play &&
            before.nextWordIn === nextWordIn &&
            before.stats === stats &&
            before.today === today
                ? before
                : { ...now, play, nextWordIn, stats, today }
        );
    }, [records]);

    /**
     * Saves the game as soon as it changes, and then counts it if it ended, so before anything
     * moves on the screen.
     */
    const act = useCallback(
        (action: Action, alreadySaved = false) => {
            const now = mode.current;
            const games = plays.current[language.current];
            const before = games[now];
            const after = reduce(before, action);
            games[now] = after;
            if (after && after.game !== before?.game && !alreadySaved) {
                if (!writeGame(language.current, now, after)) {
                    setRefused(true);
                }
                records.count(language.current, now, after);
            }
            show();
        },
        [records, show]
    );

    const startNew = useCallback(
        (words: Words, today: string) => {
            const { answers } = words;
            const position = positionOf(today, answers.length);
            const saved =
                mode.current === 'daily'
                    ? newGame(answers[position] ?? '', today)
                    : newGame(draw(answers, position));
            act({ type: 'start', words, saved });
        },
        [act]
    );

    /**
     * Compares the game on the screen with the current date: the first time it is shown, opens the
     * one saved, or a new one, and later moves an unfinished daily board without guesses to the
     * word of today. Returns whether another game took its place.
     */
    const update = useCallback((): boolean => {
        const now = mode.current;
        const play = plays.current[language.current][now];
        const words = wordsNow();
        const today = dateOf(Date.now());
        const stays =
            play &&
            (now === 'free' ||
                play.date === today ||
                play.game.guesses.length > 0 ||
                statusOf(play.game) !== 'playing');
        if (!words || stays) {
            show();
            return false;
        }
        if (!play) {
            const { saved, refused: notRead } = readGame(language.current, now);
            if (notRead) {
                setRefused(true);
            }
            if (saved && canBePlayed(saved.game)) {
                // Its end may have been saved without being counted, also on an earlier date.
                records.count(language.current, now, saved);
                if (now === 'free' || saved.date === today) {
                    act({ type: 'start', words, saved }, true);
                    return true;
                }
            }
        }
        startNew(words, today);
        return true;
    }, [act, records, show, startNew, wordsNow]);

    const choose = useCallback((chosen: Choices) => {
        choices.current = { ...choices.current, ...chosen };
        if (!writeChoices(choices.current)) {
            setRefused(true);
        }
    }, []);

    /** Requests the words of the language on the screen, unless they are here or on their way. */
    const request = useCallback(() => {
        const wanted = language.current;
        if (lists.current.has(wanted)) {
            return;
        }
        lists.current.set(wanted, 'coming');
        loadWords(wanted).then(
            (words) => {
                lists.current.set(wanted, words);
                // The player may have chosen another meanwhile.
                if (language.current === wanted) {
                    if (languageChosen.current) {
                        choose({ language: wanted });
                    }
                    update();
                }
            },
            () => {
                // The page stays as it is while loading. The message is slice 13.
                lists.current.delete(wanted);
            }
        );
    }, [choose, update]);
    useEffect(request, [request]);

    // The date may change while the daily word is on the screen. `flushSync`, so that a press
    // going on is cancelled before anything else can finish it on the new board.
    useEffect(() => {
        if (shown.mode !== 'daily') {
            return;
        }
        const updateNow = () => {
            flushSync(update);
        };
        let timer: ReturnType<typeof setTimeout>;
        const wait = () => {
            // Until the next second begins, so that the time left skips none.
            timer = setTimeout(
                () => {
                    updateNow();
                    wait();
                },
                1000 - (Date.now() % 1000)
            );
        };
        const onVisibilityChange = () => {
            if (document.visibilityState === 'visible') {
                updateNow();
            }
        };
        wait();
        document.addEventListener('visibilitychange', onVisibilityChange);
        return () => {
            clearTimeout(timer);
            document.removeEventListener('visibilitychange', onVisibilityChange);
        };
    }, [shown.mode, update]);

    const press = useCallback(
        (key: string) => {
            // The key was for the board that is no longer there.
            if (!update()) {
                act({ type: 'press', key });
            }
        },
        [act, update]
    );
    const dismissRefusal = useCallback(() => {
        act({ type: 'dismiss' });
    }, [act]);
    const giveUp = useCallback(() => {
        // The player gave up the board that is no longer there.
        if (!update()) {
            act({ type: 'giveUp' });
        }
    }, [act, update]);
    const playAgain = useCallback(() => {
        const words = wordsNow();
        const today = dateOf(Date.now());
        // The clock of the device may have gone back to the date of the game that ended.
        if (words && plays.current[language.current][mode.current]?.date !== today) {
            startNew(words, today);
        } else {
            show();
        }
    }, [show, startNew, wordsNow]);

    const readStatistics = useCallback(() => {
        records.read(language.current, mode.current);
        show();
    }, [records, show]);

    const chooseTheme = useCallback(
        (chosen: Theme) => {
            setTheme(chosen);
            choose({ theme: chosen });
        },
        [choose]
    );
    const chooseMode = useCallback(
        (chosen: Mode) => {
            if (chosen === mode.current) {
                return;
            }
            // The message is of the board that leaves.
            act({ type: 'dismiss' });
            mode.current = chosen;
            choose({ mode: chosen });
            update();
        },
        [act, choose, update]
    );
    const chooseLanguage = useCallback(
        (chosen: Language) => {
            const switches = chosen !== language.current;
            if (switches) {
                // The message is of the board that leaves.
                act({ type: 'dismiss' });
                language.current = chosen;
            }
            languageChosen.current = true;
            if (wordsNow()) {
                choose({ language: chosen });
            } else {
                request();
            }
            if (switches) {
                update();
            }
        },
        [act, choose, request, update, wordsNow]
    );
    const dismissSavingRefused = useCallback(() => {
        setDismissed(true);
    }, []);

    const { play, nextWordIn, stats, today } = shown;
    // A daily game that can still be finished does not end the streak, whatever its date.
    const openDate = play && statusOf(play.game) === 'playing' ? (play.date ?? null) : null;
    const statistics = useMemo(() => summaryOf(stats, today, openDate), [stats, today, openDate]);
    const always = {
        language: shown.language,
        chooseLanguage,
        mode: shown.mode,
        chooseMode,
        nextWordIn,
        press,
        dismissRefusal,
        playAgain,
        giveUp,
        ofPastDate: openDate !== null && openDate !== today,
        statistics,
        readStatistics,
        theme,
        chooseTheme,
        savingRefused: refused && !dismissed,
        dismissSavingRefused,
    };
    if (!play) {
        return {
            status: 'loading',
            id: null,
            date: null,
            guesses: [],
            typed: '',
            keyMarks: {},
            answer: null,
            gaveUp: false,
            refusal: null,
            ...always,
        };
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
        ...always,
    };
}
