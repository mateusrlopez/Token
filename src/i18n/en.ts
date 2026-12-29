import type { Texts } from './texts';

const guessesOf = (guesses: number) => `${String(guesses)} ${guesses === 1 ? 'guess' : 'guesses'}`;

export const en: Texts = {
    modes: { daily: 'Daily word', free: 'Free play' },
    languages: 'Language',
    actions: {
        language: 'Language: EN, English',
        lightTheme: 'Use light theme',
        darkTheme: 'Use dark theme',
        statistics: 'Statistics',
        help: 'How to play',
    },
    keys: { enter: 'Enter', backspace: 'Delete letter' },
    messages: {
        missingLetters: 'Not enough letters',
        notInList: 'That word is not in the list',
    },
    end: {
        won: (guesses) => ({ line: 'You got it in', large: guessesOf(guesses) }),
        lost: 'The word was',
        playAgain: 'Play again',
        nextWord: (time) => `Next word in ${time}`,
        newWord: "Today's word is here",
        playNow: 'Play now',
    },
    statistics: {
        slot: { daily: 'Daily word, in English', free: 'Free play, in English' },
        games: 'Games',
        won: 'Wins',
        streak: 'Streak',
        best: 'Best streak',
        bars: 'Wins by number of guesses',
        bar: (guesses, games) => `${guessesOf(guesses)}: ${String(games)}`,
    },
    close: 'Close',
    notSaving: {
        title: 'Your progress cannot be saved',
        text: 'The browser did not allow it. You can still play, but this game will be gone when you close the page.',
        close: 'Got it',
    },
};
