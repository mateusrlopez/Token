import { useState } from 'react';
import type { GameSession } from '../stores/gameSession';
import type { Language, Mode } from '../model/choices';

/**
 * The changes of game that the player asks for, and what the page has to know about the last one:
 * how the game on the screen came to be there. It was played here, opened with the page, chosen
 * with another mode or language, or asked for after another ended, and that decides what the page
 * does for it.
 */
export function useGameChanges(game: GameSession) {
    const { id, status } = game;
    // Only the game that was going on here can end: a saved one opens with its end panel, and so
    // does the one of another mode or language.
    const [playedHere, setPlayedHere] = useState<string | null>(null);
    if (status === 'playing' && playedHere !== id) {
        setPlayedHere(id);
    }
    const [switched, setSwitched] = useState(false);
    const [replayed, setReplayed] = useState(false);
    const [languageChosen, setLanguageChosen] = useState(false);

    const switchGame = () => {
        setReplayed(false);
        setPlayedHere(null);
        setSwitched(true);
        window.scrollTo({ top: 0, behavior: 'instant' });
    };
    const reasonOfOther = switched ? 'switch' : 'opening';

    return {
        /** Why its end panel appears: see EndPanel. */
        endReason: playedHere === id ? 'end' : reasonOfOther,
        /** Its keyboard took the place of the button that was touched to ask for it. */
        replayed,
        languageChosen,
        playAgain: () => {
            setReplayed(true);
            game.playAgain();
        },
        chooseMode: (mode: Mode) => {
            if (mode !== game.mode) {
                switchGame();
                game.chooseMode(mode);
            }
        },
        chooseLanguage: (language: Language) => {
            setLanguageChosen(true);
            if (language !== game.language) {
                switchGame();
            }
            // Also the current one: it is a choice, and its words may have failed to load.
            game.chooseLanguage(language);
        },
    } as const;
}
