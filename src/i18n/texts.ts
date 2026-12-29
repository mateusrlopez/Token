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
        giveUp: string;
    };
    keys: { enter: string; backspace: string };
    messages: { missingLetters: string; notInList: string };
    end: {
        /** The line above the number of attempts, and that number with its noun. */
        won: (attempts: number) => { line: string; large: string };
        /** The line above the answer. */
        lost: string;
        /** The same, after giving up. */
        gaveUp: string;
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
    /** Of the dialog, whose title is the name of its button. */
    help: {
        /** The goal, before the example. */
        goal: string;
        /** A guess, with five different letters. The answer is not shown. */
        example: string;
        /** The letters of the example with each mark, and what they say. */
        marks: Record<'correct' | 'misplaced' | 'absent', { letters: string; text: string }>;
        /** The paragraphs after the example. */
        rules: readonly string[];
    };
    /** Of the dialog, whose other button has the name of the flag. */
    giveUp: {
        title: string;
        loss: string;
        /** Only of the daily word, while its date is the current one. */
        /** Its last words never part, so that no short one is alone in the last line. */
        nextWord: string;
        /** Free play, without guesses. */
        notCounted: string;
        keepPlaying: string;
    };
    /** The name of the X of a dialog. */
    close: string;
    /** The notice that the browser does not save. */
    notSaving: { title: string; text: string; close: string };
}
