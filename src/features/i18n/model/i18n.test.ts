import { describe, expect, test } from 'vitest';
import { marksOf } from '../../game/model/marks';
import { TEXTS } from './languages';
import { preferredLanguage } from './preferred';

describe('AC-PREF-02: the language of the browser', () => {
    test.each<[string[], string]>([
        [['fr', 'pt-PT', 'en'], 'pt'],
        [['fr'], 'en'],
        [['en-GB', 'pt'], 'en'],
        [[], 'en'],
        [['PT-br'], 'pt'],
        [['EN-us', 'pt'], 'en'],
        [['pt'], 'pt'],
        // Papiamento and Middle English begin with the same letters.
        [['pap', 'enm', 'pt-BR'], 'pt'],
    ])('%j: %s', (tags, language) => {
        expect(preferredLanguage(tags)).toBe(language);
    });
});

test.each([
    ['pt', 'LIMÃO'],
    ['en', 'LEMON'],
] as const)(
    'AC-HELP-01: the example in %s has the marks that the game gives',
    (language, answer) => {
        const { example, marks } = TEXTS[language].help;
        const given = marksOf(answer, example);
        for (const mark of ['correct', 'misplaced', 'absent'] as const) {
            const letters = Array.from(example).filter((_, place) => given[place] === mark);
            expect(Array.from(marks[mark].letters).sort()).toEqual(letters.sort());
            for (const letter of letters) {
                expect(marks[mark].text).toMatch(new RegExp(`\\b${letter}\\b`));
            }
        }
    }
);
