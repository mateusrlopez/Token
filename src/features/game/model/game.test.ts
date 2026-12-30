// @vitest-environment node
import { describe, expect, test } from 'vitest';
import { addGuess, bestMarks, giveUp, startGame, statusOf, type Game } from './game';
import { marksOf } from './marks';
import { plainForm } from './plain';

const WRONG = ['LILAS', 'VILLA', 'AREAL', 'PORTA', 'NUVEM', 'TERÇO'];

function play(answer: string, guesses: string[]): Game {
    return guesses.reduce(addGuess, startGame(answer));
}

/** The marks as one letter each: Correct, Misplaced, Absent. */
function marks(answer: string, guess: string) {
    return marksOf(answer, guess)
        .map((mark) => mark.charAt(0).toUpperCase())
        .join('');
}

describe('a whole game', () => {
    test('AC-GAME-01, AC-GAME-07: a win, after which nothing changes', () => {
        let game = startGame('LIMÃO');
        expect(game).toEqual({ answer: 'LIMÃO', guesses: [], gaveUp: false });
        expect(statusOf(game)).toBe('playing');

        game = addGuess(game, 'LILAS');
        expect(statusOf(game)).toBe('playing');

        game = addGuess(game, 'LIMAO');
        expect(statusOf(game)).toBe('won');
        expect(game.guesses).toEqual(['LILAS', 'LIMÃO']);

        expect(addGuess(game, 'VILLA')).toBe(game);
        expect(giveUp(game)).toBe(game);
    });

    test('AC-GAME-01, AC-GAME-07: a loss, on the sixth guess and not before', () => {
        let game = startGame('LIMÃO');
        for (const guess of WRONG) {
            expect(statusOf(game)).toBe('playing');
            game = addGuess(game, guess);
        }
        expect(statusOf(game)).toBe('lost');
        expect(game.guesses).toEqual(WRONG);

        expect(addGuess(game, 'LIMAO')).toBe(game);
        expect(giveUp(game)).toBe(game);
    });

    test('AC-GAME-07: the sixth guess can win', () => {
        const game = play('LIMÃO', [...WRONG.slice(0, 5), 'LIMAO']);
        expect(game.guesses).toHaveLength(6);
        expect(statusOf(game)).toBe('won');
        expect(giveUp(game)).toBe(game);
    });

    test.each([[[]], [['LILAS', 'VILLA']]])(
        'AC-MODE-07: a game given up is lost, after the guesses %j',
        (guesses) => {
            const game = giveUp(play('LIMÃO', guesses));
            expect(game).toEqual({ answer: 'LIMÃO', guesses, gaveUp: true });
            expect(statusOf(game)).toBe('lost');

            expect(addGuess(game, 'LIMAO')).toBe(game);
            expect(giveUp(game)).toBe(game);
        }
    );

    test('a finished game ignores even a word that is not five letters', () => {
        for (const game of [play('LIMÃO', ['LIMAO']), play('LIMÃO', WRONG)]) {
            expect(addGuess(game, 'LIMA')).toBe(game);
        }
    });

    test('no function changes the game it receives', () => {
        const game: Game = Object.freeze({
            answer: 'LIMÃO',
            guesses: Object.freeze(['LILAS']),
            gaveUp: false,
        });
        expect(addGuess(game, 'LIMAO')).not.toBe(game);
        expect(giveUp(game)).not.toBe(game);
        bestMarks(game);
        statusOf(game);
        expect(game).toEqual({ answer: 'LIMÃO', guesses: ['LILAS'], gaveUp: false });
    });
});

describe('the marks of a guess', () => {
    test.each([
        ['LIMAO', 'LIMAO', 'CCCCC'],
        ['LIMAO', 'LILAS', 'CCACA'],
        ['LIMAO', 'AREAL', 'AAACM'],
        ['LIMAO', 'VILLA', 'ACMAM'],
        // The answer has the letter twice, so it is marked twice.
        ['AREAL', 'SALTA', 'AMMAM'],
        ['AREAL', 'CASAS', 'AMACA'],
        ['LIMAO', 'TERÇO', 'AAAAC'],
        ['LIMAO', 'PULGE', 'AAMAA'],
    ])('AC-GAME-04, AC-GAME-05: answer %s, guess %s: %s', (answer, guess, expected) => {
        expect(marks(answer, guess)).toBe(expected);
    });

    test.each([
        ['AÇÚDE', 'ACUDE', 'CCCCC'],
        ['ACUDE', 'AÇÚDE', 'CCCCC'],
        ['LIMÃO', 'ÁUDIO', 'MAAMC'],
        ['LIMÃO', 'áudio'.normalize('NFD'), 'MAAMC'],
    ])('AC-PT-01: accents and case do not matter: %s, %s: %s', (answer, guess, expected) => {
        expect(marks(answer, guess)).toBe(expected);
    });
});

describe('the best mark of each letter', () => {
    test('AC-GAME-06: only letters already used have one', () => {
        expect(bestMarks(startGame('LIMÃO'))).toEqual({});
        expect(bestMarks(play('LIMÃO', ['VILLA']))).toEqual({
            V: 'absent',
            I: 'correct',
            L: 'misplaced',
            A: 'misplaced',
        });
    });

    test('AC-GAME-06: a later guess raises a mark, and never lowers it', () => {
        const both = { L: 'correct', I: 'correct', A: 'correct', S: 'absent', V: 'absent' };
        expect(bestMarks(play('LIMÃO', ['LILAS', 'VILLA']))).toEqual(both);
        expect(bestMarks(play('LIMÃO', ['VILLA', 'LILAS']))).toEqual(both);
    });

    test('AC-GAME-06, AC-PT-01: letters with accents count as their plain letter', () => {
        expect(bestMarks(play('LIMÃO', ['terço', 'ÁUDIO']))).toEqual({
            T: 'absent',
            E: 'absent',
            R: 'absent',
            C: 'absent',
            O: 'correct',
            A: 'misplaced',
            U: 'absent',
            D: 'absent',
            I: 'misplaced',
        });
    });
});

describe('the form of the words', () => {
    test('AC-PT-03: a winning guess is stored in the form of the answer', () => {
        const game = play('SABIÁ', ['SÁBIA']);
        expect(statusOf(game)).toBe('won');
        expect(game.guesses).toEqual(['SABIÁ']);
    });

    test('any other guess is stored as received', () => {
        expect(play('LIMÃO', ['ÁUDIO', 'AUDIO']).guesses).toEqual(['ÁUDIO', 'AUDIO']);
    });

    test('words are stored with composed accents', () => {
        const game = play('LIMÃO'.normalize('NFD'), ['ÁUDIO'.normalize('NFD'), 'LIMAO']);
        expect(game.answer).toBe('LIMÃO'.normalize('NFC'));
        expect(game.guesses).toEqual(['ÁUDIO'.normalize('NFC'), 'LIMÃO'.normalize('NFC')]);
    });

    test.each([
        ['ação', 'ACAO'],
        ['ÀÁÂÃÄ', 'AAAAA'],
        ['éêíóôõúüç', 'EEIOOOUUC'],
        ['Ção'.normalize('NFD'), 'CAO'],
        ["d'água-3 ~^", "D'AGUA-3 ~^"],
        ['Ø 한 😀', 'Ø 한 😀'],
        ['\ud800', '\ud800'],
        ['', ''],
    ])('AC-PT-01: the plain form of %j is %j', (word, expected) => {
        expect(plainForm(word)).toBe(expected);
    });
});

test.each(['', 'LIMA', 'LIMOES', "D'AGU", 'LIM O', 'LIMA0', 'LIMAØ', 'LIMAO\n'])(
    'AC-GAME-01: a word that is not five letters is a defect of the caller: %j',
    (word) => {
        const message = 'Not a word of five letters';
        expect(() => startGame(word)).toThrow(message);
        expect(() => addGuess(startGame('LIMÃO'), word)).toThrow(message);
        expect(() => marksOf(word, 'LIMAO')).toThrow(message);
        expect(() => marksOf('LIMAO', word)).toThrow(message);
    }
);
