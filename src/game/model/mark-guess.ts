import { wordLength, type Mark } from './rules';

export function markGuess(guess: string, answer: string): readonly Mark[] {
    const remaining = answer.split('');

    // Reserve exact matches before assigning any misplaced letters.
    const exact = Array.from({ length: wordLength }, (_, index) => {
        const matches = guess[index] === answer[index];
        if (matches) remaining[index] = '';
        return matches;
    });

    return exact.map((matches, index) => {
        if (matches) return 'correct';

        const match = remaining.indexOf(guess[index]);
        if (match === -1) return 'absent';

        remaining[match] = '';
        return 'present';
    });
}
