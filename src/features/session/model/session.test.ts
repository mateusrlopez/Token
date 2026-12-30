import { afterEach, describe, expect, test, vi } from 'vitest';
import { startGame, statusOf, type Game } from '../../game/model/game';
import type { Words } from '../../words/model/words';
import { letterOf } from './letter';
import { canBePlayed, draw, newGame, reduce, type Play } from './state';

const FORMS: Record<string, string> = { AUDIO: 'ÁUDIO', LIMAO: 'LIMÃO', SABIA: 'SABIA' };
const words: Words = {
    acceptedForm: (guess) => FORMS[guess] ?? null,
    answers: ['LIMÃO', 'SABIÁ'],
};

function start(answer = 'LIMÃO'): Play {
    const play = reduce(null, { type: 'start', words, saved: newGame(answer) });
    if (!play) {
        throw new Error('The game did not start');
    }
    return play;
}

/** Each letter is a key. "!" is Enter, and "<" is Backspace. */
function press(play: Play, keys: string): Play {
    return Array.from(keys).reduce((before, one) => {
        const key = { '!': 'enter', '<': 'backspace' }[one] ?? one;
        return reduce(before, { type: 'press', key }) ?? before;
    }, play);
}

describe('letterOf', () => {
    test.each([
        ['a', 'A'],
        ['Z', 'Z'],
        ['á', 'A'],
        ['a\u0301', 'A'],
        ['Ç', 'C'],
        ['ñ', 'N'],
    ])('AC-INPUT-02: %s types %s', (character, letter) => {
        expect(letterOf(character)).toBe(letter);
    });

    test.each(['ß', 'ſ', 'ı', '7', ' ', '', '´', '\u0301', 'Dead', 'F1', 'ab', 'æ', 'ж'])(
        'AC-INPUT-02: "%s" types nothing',
        (character) => {
            expect(letterOf(character)).toBeNull();
        }
    );
});

describe('a game being played', () => {
    test('before the words, a key does nothing and is not kept', () => {
        expect(reduce(null, { type: 'press', key: 'A' })).toBeNull();
        expect(reduce(null, { type: 'dismiss' })).toBeNull();
    });

    test('AC-INPUT-02: letters and Backspace, up to five letters', () => {
        expect(press(start(), 'AUDIOS').typed).toBe('AUDIO');
        expect(press(start(), 'AUDIOS<').typed).toBe('AUDI');
        expect(press(start(), '<A').typed).toBe('A');
    });

    test('AC-GAME-02 and AC-GAME-03: a refused guess stays, and uses no attempt', () => {
        const missing = press(start(), 'LIMA!');
        expect(missing).toMatchObject({ typed: 'LIMA', refusal: { reason: 'missingLetters' } });
        const unknown = press(missing, 'X!');
        expect(unknown).toMatchObject({ typed: 'LIMAX', refusal: { reason: 'notInList' } });
        expect(unknown.game.guesses).toEqual([]);
    });

    test('a repeated refusal is a new one, and an accepted guess removes it', () => {
        const first = press(start(), '!');
        const second = press(first, '!');
        expect(second.refusal).toEqual(first.refusal);
        expect(second.refusal).not.toBe(first.refusal);
        expect(press(second, 'AUDIO!').refusal).toBeNull();
        expect(reduce(second, { type: 'dismiss' })?.refusal).toBeNull();
    });

    test('AC-PT-02 and AC-PT-03: the accented form, and on a win the one of the answer', () => {
        const play = press(start('SABIÁ'), 'AUDIO!SABIA!');
        expect(play.game.guesses).toEqual(['ÁUDIO', 'SABIÁ']);
        expect(press(start(), 'SABIA!').game.guesses).toEqual(['SABIA']);
    });

    test('AC-GAME-07: after the end nothing is accepted, and another game starts empty', () => {
        const won = press(start(), 'LIMAO!');
        expect(statusOf(won.game)).toBe('won');
        expect(press(won, 'A!<')).toBe(won);
        const lost = press(start(), 'AUDIO!'.repeat(6));
        expect(statusOf(lost.game)).toBe('lost');
        expect(reduce(lost, { type: 'start', words, saved: newGame('SABIÁ') })).toMatchObject({
            typed: '',
            refusal: null,
            game: { answer: 'SABIÁ', guesses: [] },
        });
    });
});

describe('AC-MODE-07: giving up', () => {
    const giveUp = (play: Play) => reduce(play, { type: 'giveUp' });

    test.each(['', 'AUDIO!'])('after "%s", it is lost, and the letters typed leave', (keys) => {
        const play = press(start(), `${keys}LI!`);
        const after = giveUp(play);
        expect(after).toMatchObject({ typed: '', refusal: null, id: play.id });
        expect(after?.game).toEqual({ ...play.game, gaveUp: true });
        expect(statusOf(after?.game ?? play.game)).toBe('lost');
        // Nothing more is accepted.
        expect(press(after ?? play, 'A!')).toBe(after);
    });

    test('a finished game stays as it is, and before the words nothing happens', () => {
        const won = press(start(), 'LIMAO!');
        expect(giveUp(won)).toBe(won);
        expect(reduce(null, { type: 'giveUp' })).toBeNull();
    });
});

describe('AC-MODE-06: the draw of free play', () => {
    const answers = ['A', 'B', 'C', 'D', 'E'];

    afterEach(() => {
        vi.restoreAllMocks();
    });

    test.each([0, 2, 4])(
        'never gives the daily word, at %i, and gives each of the others once',
        (skipped) => {
            // The middle of each of the equal parts, one for each of the other answers.
            const drawn = [0.125, 0.375, 0.625, 0.875].map((random) => {
                const once = vi.spyOn(Math, 'random').mockReturnValue(random);
                once.mockClear();
                const answer = draw(answers, skipped);
                expect(once).toHaveBeenCalledTimes(1);
                return answer;
            });
            expect(drawn).toEqual(answers.filter((_, position) => position !== skipped));
        }
    );
});

describe('a saved game', () => {
    afterEach(() => {
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    test('two games have different identifiers, on http and with Math.random constant', () => {
        vi.spyOn(Math, 'random').mockReturnValue(0.5);
        const { crypto } = globalThis;
        vi.stubGlobal('crypto', {
            getRandomValues: (parts: Uint32Array<ArrayBuffer>) => crypto.getRandomValues(parts),
        });
        expect(newGame('LIMÃO').id).not.toBe(newGame('LIMÃO').id);
    });

    const saved = (changes: Partial<Game>): Game => ({ ...startGame('LIMÃO'), ...changes });
    const FIVE = Array.from({ length: 5 }, () => 'ÁUDIO');

    test.each<[string, Partial<Game>]>([
        ['without guesses', {}],
        ['with guesses', { guesses: ['ÁUDIO', 'MILHO'] }],
        ['won', { guesses: ['ÁUDIO', 'LIMÃO'] }],
        ['lost', { guesses: [...FIVE, 'MILHO'] }],
        ['given up', { guesses: ['ÁUDIO'], gaveUp: true }],
    ])('AC-DATA-02: %s, it is accepted', (_, changes) => {
        expect(canBePlayed(saved(changes))).toBe(true);
    });

    test.each<[string, Partial<Game>]>([
        ['a guess of four letters', { guesses: ['LIMA'] }],
        ['an answer of four letters', { answer: 'LIMA' }],
        ['seven guesses', { guesses: [...FIVE, 'MILHO', 'MILHO'] }],
        ['a guess after the win', { guesses: ['LIMÃO', 'ÁUDIO'] }],
        ['a win without the accent of the answer', { guesses: ['LIMAO'] }],
        ['given up after the win', { guesses: ['LIMÃO'], gaveUp: true }],
        ['given up after the loss', { guesses: [...FIVE, 'MILHO'], gaveUp: true }],
    ])('AC-DATA-04: with %s, it is refused', (_, changes) => {
        expect(canBePlayed(saved(changes))).toBe(false);
    });

    test('an answer that left the list is accepted in that game, and wins', () => {
        const play = press(start('PLUMÃ'), 'PLUMA!');
        expect(play.game.guesses).toEqual(['PLUMÃ']);
        expect(statusOf(play.game)).toBe('won');
        expect(press(start(), 'PLUMA!').refusal).toEqual({ reason: 'notInList' });
    });
});
