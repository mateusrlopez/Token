import type { Texts } from './texts';

const guessesOf = (guesses: number) => `${String(guesses)} ${guesses === 1 ? 'guess' : 'guesses'}`;

const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');

export const en: Texts = {
    modes: { daily: 'Daily word', free: 'Free play' },
    languages: 'Language',
    actions: {
        language: 'Language: EN, English',
        lightTheme: 'Use light theme',
        darkTheme: 'Use dark theme',
        statistics: 'Statistics',
        help: 'How to play',
        giveUp: 'Give up',
    },
    keys: { enter: 'Enter', backspace: 'Delete letter' },
    messages: {
        missingLetters: 'Not enough letters',
        notInList: 'That word is not in the list',
        copied: 'Result copied',
    },
    end: {
        won: (guesses) => ({ line: 'You got it in', large: guessesOf(guesses) }),
        lost: 'The word was',
        gaveUp: 'You gave up. The word was',
        playAgain: 'Play again',
        nextWord: (time) => `Next word in ${time}`,
        newWord: "Today's word is here",
        playNow: 'Play now',
        share: 'Share',
    },
    shared: {
        slot: { daily: 'daily word in English', free: 'free play in English' },
        date: (date) => {
            const [year, month, day] = date.split('-').map(Number);
            return `${MONTHS[Number(month) - 1] ?? ''} ${String(day)}, ${String(year)}`;
        },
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
    help: {
        goal: 'Find the five-letter word in up to six guesses.',
        example: 'WOMEN',
        marks: {
            correct: { letters: 'MN', text: 'The letters M and N are in the right place.' },
            misplaced: { letters: 'OE', text: 'O and E are in the word, in another place.' },
            absent: { letters: 'W', text: 'The letter W is not in the word.' },
        },
        rules: [
            'Only words in the list count. Repeated letters are marked only as many times as they occur in the answer.',
            'There is a new word every day, at midnight in Brasília. In free play, you can play as many times as you like.',
        ],
    },
    giveUp: {
        title: 'Give up this game?',
        loss: 'It counts as a loss.',
        nextWord: 'The next daily word comes at midnight in Brasília.',
        notCounted: 'It will not count in your statistics.',
        keepPlaying: 'Keep playing',
    },
    copyFailed: { title: 'Could not copy', text: 'Copy the text below.' },
    close: 'Close',
    notSaving: {
        title: 'Your progress cannot be saved',
        text: 'The browser did not allow it. You can still play, but this game will be gone when you close the page.',
        close: 'Got it',
    },
};
