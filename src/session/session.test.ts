import { describe, expect, test } from 'vitest';
import { statusOf } from '../game';
import type { Words } from '../words';
import { letterOf } from '.';
import { reduce, type Play } from './state';

const FORMS: Record<string, string> = { AUDIO: 'ÁUDIO', LIMAO: 'LIMÃO', SABIA: 'SABIA' };
const words: Words = {
    acceptedForm: (guess) => FORMS[guess] ?? null,
    answers: ['LIMÃO', 'SABIÁ'],
};

function start(answer = 'LIMÃO'): Play {
    const play = reduce(null, { type: 'start', words, answer });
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
        expect(reduce(lost, { type: 'start', words, answer: 'SABIÁ' })).toMatchObject({
            typed: '',
            refusal: null,
            game: { answer: 'SABIÁ', guesses: [] },
        });
    });
});
