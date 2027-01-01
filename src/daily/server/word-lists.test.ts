import { expect, test } from 'vitest';
import en from '@/words/data/en.json';
import pt from '@/words/data/pt.json';
import { enAnswers } from './en-answers';
import { ptAnswers } from './pt-answers';

const lists = [
    { name: 'Portuguese accepted words', words: pt, count: 8896 },
    { name: 'English accepted words', words: en, count: 6506 },
    { name: 'Portuguese answers', words: ptAnswers, count: 1028 },
    { name: 'English answers', words: enAnswers, count: 989 },
];

function group(word: string): string {
    return word.normalize('NFD').replace(/\p{M}/gu, '');
}

test.each(lists)('AC-LANG-05 and AC-LANG-06 validate $name', ({ words, count }) => {
    expect(words).toHaveLength(count);

    const keys = words.map((word) => {
        expect(word).toBe(word.toLowerCase());
        expect(word).toBe(word.normalize('NFC'));
        expect(word).not.toMatch(/\p{M}/u);
        const key = group(word);
        expect(key).toMatch(/^[a-z]{5}$/u);
        return key;
    });

    expect(new Set(keys).size).toBe(count);
    expect(keys).toEqual(keys.toSorted());
});

const portugueseSpellings = new Map([
    ['cocar', 'coçar'],
    ['louça', 'louca'],
    ['metrô', 'metro'],
    ['ópera', 'opera'],
    ['sabiá', 'sabia'],
]);

test.each([
    { language: 'Portuguese', answers: ptAnswers, accepted: pt, spellings: portugueseSpellings },
    { language: 'English', answers: enAnswers, accepted: en, spellings: new Map<string, string>() },
])(
    'AC-LANG-06 accepts every $language answer with its expected spelling',
    ({ answers, accepted, spellings }) => {
        const answerWords = new Set<string>(answers);
        const acceptedWords = new Set(accepted);
        expect([...spellings.keys()].filter((word) => !answerWords.has(word))).toEqual([]);
        expect(answers.filter((word) => !acceptedWords.has(spellings.get(word) ?? word))).toEqual(
            []
        );
    }
);
