import { expect, test } from 'vitest';
import { addGuess, type Game } from './game';
import { keyMarks } from './key-marks';
import { markGuess } from './mark-guess';

const normalize = (spelling: string) => spelling.normalize('NFD').replace(/\p{M}/gu, '');
const absent = 'flits';
const present = 'close';
const correct = 'shook';

test.each([
    [absent, present, correct],
    [absent, correct, present],
    [present, absent, correct],
    [present, correct, absent],
    [correct, absent, present],
    [correct, present, absent],
])('AC-KEY-03 picks the best key mark in order %s / %s / %s', (...spellings) => {
    const game = spellings.reduce<Game>(
        (game, spelling) =>
            addGuess(game, spelling, markGuess(spelling, spelling === absent ? 'hatch' : 'shade')),
        []
    );

    expect(keyMarks(game, normalize).get('s')).toBe('correct');
});

test.each([
    ['ssata', 'present'],
    ['saass', 'correct'],
] as const)('AC-KEY-03 keeps the %s key’s best mark within one guess', (spelling, best) => {
    const game = addGuess([], spelling, markGuess(spelling, 'chase'));

    expect(keyMarks(game, normalize).get('s')).toBe(best);
});

test('AC-KEY-03 stores accented spelling while marking unaccented keys', () => {
    const spelling = 'maçãs';
    const game = addGuess([], spelling, markGuess('macas', 'macas'));

    expect(game[0].spelling).toBe(spelling);
    expect([...keyMarks(game, normalize)]).toEqual([
        ['m', 'correct'],
        ['a', 'correct'],
        ['c', 'correct'],
        ['s', 'correct'],
    ]);
});

test('AC-KEY-03 leaves unused keys unmarked in an empty game', () => {
    expect(keyMarks([], normalize).size).toBe(0);
});

test('AC-KEY-03 marks letters absent or present and omits a letter never guessed', () => {
    const game = addGuess([], 'stamp', markGuess('stamp', 'clone'));
    const keys = keyMarks(game, normalize);

    expect(keys.get('s')).toBe('absent');
    expect(keys.get('c')).toBeUndefined();
    expect(keyMarks(addGuess([], 'close', markGuess('close', 'shade')), normalize).get('s')).toBe(
        'present'
    );
});
