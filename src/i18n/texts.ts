/** Every text of the game in one language: docs/design.md, Words. */
export interface Texts {
    modes: { daily: string; free: string };
    /** The name of the language menu. */
    languages: string;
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
        /** Under the end of a daily game: the time in hours, minutes and seconds. */
        nextWord: (time: string) => string;
        /** In the place of that time, once the date has changed, and its button. */
        newWord: string;
        playNow: string;
    };
    /** Of the dialog, whose title is the name of its button. */
    statistics: {
        /** The mode and the language whose numbers they are. */
        slot: { daily: string; free: string };
        games: string;
        won: string;
        streak: string;
        best: string;
        /** The title of the bars. */
        bars: string;
        /** A bar, for screen readers: how many games were won with this number of guesses. */
        bar: (guesses: number, games: number) => string;
    };
    /** The name of the X of a dialog. */
    close: string;
    /** The notice that the browser does not save. */
    notSaving: { title: string; text: string; close: string };
}
