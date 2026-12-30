import { describe, expect, test } from 'vitest';
import { isFiveLetters } from './plain';

describe('AC-GAME-01: five letters', () => {
    test.each(['limão', 'LIMÃO', 'Limão', 'limão'.normalize('NFD'), 'açaís'])(
        '%s has them',
        (word) => {
            expect(isFiveLetters(word)).toBe(true);
        }
    );

    test.each(['', 'lima', 'limões', 'maßa', 'ſabia', 'li-ma', ' lima', 'limao\n', '\u0301limao'])(
        '%j does not',
        (word) => {
            expect(isFiveLetters(word)).toBe(false);
        }
    );
});
