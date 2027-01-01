import { expect, test } from 'vitest';
import en from '@/words/data/en.json';
import pt from '@/words/data/pt.json';
import { findWord } from '@/words/model/lookup';
import { enAnswers } from './en-answers';
import { ptAnswers } from './pt-answers';

const lists = [
    { name: 'Portuguese accepted words', words: pt, count: 8896 },
    { name: 'English accepted words', words: en, count: 6506 },
    { name: 'Portuguese answers', words: ptAnswers, count: 1033 },
    { name: 'English answers', words: enAnswers, count: 990 },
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

test.each([
    { language: 'Portuguese', answers: ptAnswers, accepted: pt },
    { language: 'English', answers: enAnswers, accepted: en },
])('AC-LANG-06 accepts every $language answer', ({ answers, accepted }) => {
    const acceptedGroups = new Set(accepted.map(group));
    expect(answers.filter((word) => !acceptedGroups.has(group(word)))).toEqual([]);
});

test.each([
    ['cocar', 'coçar'],
    ['louça', 'louca'],
    ['metrô', 'metro'],
    ['ópera', 'opera'],
    ['sabiá', 'sabia'],
])('AC-LANG-06 keeps the answer %s and accepts %s', (answer, spelling) => {
    expect(ptAnswers).toContain(answer);
    expect(findWord(answer, pt)).toBe(spelling);
});
