import { useCallback, useEffect, useRef, useState } from 'react';
import { dateOf } from '../../daily/model/daily';
import { preferredLanguage } from '../../i18n/model/preferred';
import { readChoices, type Language, type Mode } from '../../storage/model/storage';
import { openGames, type Slot } from './games';
import type { GameSession } from './gameSession';
import { openLists } from './lists';
import { openRecords } from './records';
import { useChoices } from './useChoices';
import { useDateChange } from './useDateChange';
import { useSavingRefused } from './useSavingRefused';
import { useShown } from './useShown';
import type { Action } from '../model/state';

const today = () => dateOf(Date.now());

/** The game of each language and mode, one of them on the screen: the one saved, or a new one. */
export function useGame(): GameSession {
    const [opening] = useState(readChoices);
    const { savingRefused, refuse, dismissSavingRefused } = useSavingRefused(opening.refused);
    const { choose, theme, chooseTheme } = useChoices(opening.saved, refuse);

    const [records] = useState(() => openRecords(refuse));
    const [games] = useState(() => openGames(records, refuse));
    const [lists] = useState(openLists);
    const [first] = useState<Slot>(() => ({
        language: opening.saved?.language ?? preferredLanguage(navigator.languages),
        mode: opening.saved?.mode ?? 'daily',
    }));
    /** What is true now, for what comes before the next render. */
    const slot = useRef(first);
    /** The player chose a language in this visit, so the one on the screen is to be saved. */
    const languageChosen = useRef(false);

    const { onScreen, show } = useShown(first, slot, games, records);

    /** Compares the game on the screen with the current date: see `openGames`. */
    const update = useCallback((): boolean => {
        const words = lists.known(slot.current.language);
        const another = games.update(slot.current, words, today());
        show();
        return another;
    }, [games, lists, show]);

    const act = useCallback(
        (action: Action) => {
            games.act(slot.current, action);
            show();
        },
        [games, show]
    );
    /** What the player does was for the board that was there: it is lost if the date changed it. */
    const actOnBoard = useCallback(
        (action: Action) => {
            if (!update()) {
                act(action);
            }
        },
        [act, update]
    );
    const press = useCallback(
        (key: string) => {
            actOnBoard({ type: 'press', key });
        },
        [actOnBoard]
    );
    const giveUp = useCallback(() => {
        actOnBoard({ type: 'giveUp' });
    }, [actOnBoard]);
    const dismissRefusal = useCallback(() => {
        act({ type: 'dismiss' });
    }, [act]);
    const playAgain = useCallback(() => {
        const words = lists.known(slot.current.language);
        const date = today();
        // The clock of the device may have gone back to the date of the game that ended.
        if (words && games.known(slot.current)?.date !== date) {
            games.startNew(slot.current, words, date);
        }
        show();
    }, [games, lists, show]);
    const readStatistics = useCallback(() => {
        records.read(slot.current.language, slot.current.mode);
        show();
    }, [records, show]);

    /** Requests the words of the language on the screen, unless they are here or on their way. */
    const request = useCallback(() => {
        const wanted = slot.current.language;
        lists.request(wanted, () => {
            // The player may have chosen another meanwhile.
            if (slot.current.language === wanted) {
                if (languageChosen.current) {
                    choose({ language: wanted });
                }
                update();
            }
        });
    }, [choose, lists, update]);
    useEffect(request, [request]);
    useDateChange(onScreen.mode === 'daily', update);

    const chooseMode = useCallback(
        (mode: Mode) => {
            if (mode === slot.current.mode) {
                return;
            }
            // The message is of the board that leaves.
            dismissRefusal();
            slot.current = { ...slot.current, mode };
            choose({ mode });
            update();
        },
        [choose, dismissRefusal, update]
    );
    const chooseLanguage = useCallback(
        (language: Language) => {
            const switches = language !== slot.current.language;
            if (switches) {
                // The message is of the board that leaves.
                dismissRefusal();
                slot.current = { ...slot.current, language };
            }
            languageChosen.current = true;
            if (lists.known(language)) {
                choose({ language });
            } else {
                request();
            }
            if (switches) {
                update();
            }
        },
        [choose, dismissRefusal, lists, request, update]
    );

    return {
        ...onScreen,
        chooseLanguage,
        chooseMode,
        press,
        dismissRefusal,
        playAgain,
        giveUp,
        readStatistics,
        theme,
        chooseTheme,
        savingRefused,
        dismissSavingRefused,
    };
}
