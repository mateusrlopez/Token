import { plainForm } from './plain';

export type Mark = 'correct' | 'misplaced' | 'absent';

const FIVE_LETTERS = /^[A-Z]{5}$/;

/** The plain form of a word of the game. Throws when it is not five letters from A to Z. */
export function plainWord(word: string): string {
    const plain = plainForm(word);
    if (!FIVE_LETTERS.test(plain)) {
        throw new Error(`Not a word of five letters: "${word}"`);
    }
    return plain;
}

/** One mark for each letter of the guess. Throws when a word is not five letters. */
export function marksOf(answer: string, guess: string): Mark[] {
    const answerLetters = Array.from(plainWord(answer));
    const guessLetters = Array.from(plainWord(guess));

    // Correct places count first, so only the other letters of the answer can be misplaced.
    const left = answerLetters.filter((letter, place) => letter !== guessLetters[place]);

    return guessLetters.map((letter, place) => {
        if (letter === answerLetters[place]) {
            return 'correct';
        }
        const found = left.indexOf(letter);
        if (found === -1) {
            return 'absent';
        }
        left.splice(found, 1);
        return 'misplaced';
    });
}
