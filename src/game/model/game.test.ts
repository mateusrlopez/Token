import { expect, test } from 'vitest';
import { addGuess, gameStatus, type Game } from './game';
import { markGuess } from './mark-guess';

const answer = 'stare';
const wrongGuesses = ['aster', 'doubt', 'crane', 'flint', 'bound', 'shard'];
const correct = ['correct', 'correct', 'correct', 'correct', 'correct'] as const;

function play(guesses: readonly string[]): Game {
    return guesses.reduce<Game>(
        (game, spelling) => addGuess(game, spelling, markGuess(spelling, answer)),
        []
    );
}

test('AC-GAME-02 AC-GAME-06 marks a first-attempt win and keeps the old game', () => {
    const initial: Game = Object.freeze([]);
    const won = addGuess(initial, answer, markGuess(answer, answer));

    expect(won).toEqual([{ spelling: answer, marks: correct }]);
    expect(gameStatus(won)).toBe('won');
    expect(initial).toEqual([]);
    expect(gameStatus(initial)).toBe('open');
});

test('AC-GAME-02 marks an entirely misplaced guess and leaves the game open', () => {
    const game = play(['aster']);

    expect(game).toEqual([
        {
            spelling: 'aster',
            marks: ['present', 'present', 'present', 'present', 'present'],
        },
    ]);
    expect(gameStatus(game)).toBe('open');
});

test('AC-GAME-06 AC-GAME-07 plays a game won on the sixth attempt', () => {
    const five = play(wrongGuesses.slice(0, 5));
    expect(five).toHaveLength(5);
    expect(gameStatus(five)).toBe('open');

    const won = addGuess(five, answer, markGuess(answer, answer));
    expect(won).toHaveLength(6);
    expect(gameStatus(won)).toBe('won');
    expect(five).toHaveLength(5);
    expect(gameStatus(five)).toBe('open');
});

test('AC-GAME-07 plays a game lost on the sixth attempt', () => {
    const lost = play(wrongGuesses);

    expect(lost).toHaveLength(6);
    expect(gameStatus(lost)).toBe('lost');
});

test.each([
    ['won', [answer]],
    ['lost', wrongGuesses],
])('AC-GAME-06 AC-GAME-07 rejects a new guess after the game is %s', (status, guesses) => {
    const finished = play(guesses);
    const before = structuredClone(finished);

    expect(gameStatus(finished)).toBe(status);
    expect(() => addGuess(finished, answer, correct)).toThrow('The game is finished');
    expect(finished).toEqual(before);
});

test('AC-GAME-02 keeps prior guesses when adding a guess and copies incoming marks', () => {
    const open = play(['aster']);
    const before = structuredClone(open);
    const marks = [...correct];
    const won = addGuess(open, answer, marks);
    marks.pop();

    expect(open).toEqual(before);
    expect(won).toEqual([...before, { spelling: answer, marks: correct }]);
});
