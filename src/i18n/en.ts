import type { Texts } from './texts';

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
        won: (attempts) => ({
            line: 'You got it in',
            large: `${String(attempts)} ${attempts === 1 ? 'guess' : 'guesses'}`,
        }),
        lost: 'The word was',
        playAgain: 'Play again',
        nextWord: (time) => `Next word in ${time}`,
        newWord: "Today's word is here",
        playNow: 'Play now',
    },
    notSaving: {
        title: 'Your progress cannot be saved',
        text: 'The browser did not allow it. You can still play, but this game will be gone when you close the page.',
        close: 'Got it',
    },
};
