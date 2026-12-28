/** Every text of the game in one language: docs/design.md, Words. */
export interface Texts {
    modes: { daily: string; free: string };
    /** The names of the icon buttons. */
    actions: {
        language: string;
        lightTheme: string;
        darkTheme: string;
        statistics: string;
        help: string;
    };
    keys: { enter: string; backspace: string };
    messages: { missingLetters: string; notInList: string };
    end: {
        /** The line above the number of attempts, and that number with its noun. */
        won: (attempts: number) => { line: string; large: string };
        /** The line above the answer. */
        lost: string;
        playAgain: string;
    };
    /** The notice that the browser does not save. */
    notSaving: { title: string; text: string; close: string };
}
