import { expect, test } from 'vitest';
import { markGuess } from './mark-guess';

test.each([
    ['abbey', 'kebab', ['absent', 'present', 'correct', 'present', 'present']],
    ['where', 'eerie', ['present', 'absent', 'present', 'absent', 'correct']],
    ['carro', 'arara', ['present', 'present', 'absent', 'correct', 'absent']],
])(
    'AC-GAME-03 reserves exact matches and allocates remaining letters for %s / %s',
    (answer, guess, marks) => {
        expect(markGuess(guess, answer)).toEqual(marks);
    }
);

test('AC-GAME-02 marks five absent letters when the words share none', () => {
    expect(markGuess('stamp', 'clone')).toEqual(['absent', 'absent', 'absent', 'absent', 'absent']);
});
