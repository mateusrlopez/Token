import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { readChoices, readGame, writeChoices, writeGame } from '.';

const GAME = 'token.game.free.pt';
const CHOICES = 'token.choices';

const saved = {
    id: 'one',
    game: { answer: 'LIMÃO', guesses: ['ÁUDIO', 'MILHO'], gaveUp: false },
};
const nothing = { saved: null, refused: false };

beforeEach(() => {
    localStorage.clear();
});

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

const entry = (name: string) => JSON.parse(localStorage.getItem(name) ?? 'null') as unknown;

test('AC-DATA-01: the entries have the approved names and form', () => {
    expect(writeGame(saved)).toBe(true);
    expect(entry(GAME)).toEqual({ version: 1, ...saved });
    expect(writeChoices({ theme: 'dark' })).toBe(true);
    expect(entry(CHOICES)).toEqual({ version: 1, theme: 'dark' });
    expect(localStorage).toHaveLength(2);

    expect(readGame()).toEqual({ saved, refused: false });
    expect(readChoices()).toEqual({ saved: { theme: 'dark' }, refused: false });
});

test('with nothing saved, there is nothing, and nothing is refused', () => {
    expect(readGame()).toEqual(nothing);
    expect(readChoices()).toEqual(nothing);
});

describe('AC-DATA-04: an entry that is not accepted counts as absent', () => {
    const { game } = saved;
    test.each<[string, unknown]>([
        ['null', null],
        ['a list', []],
        ['a number', 7],
        ['another version', { version: 2, ...saved }],
        ['no version', saved],
        ['no identifier', { version: 1, game }],
        ['an empty identifier', { version: 1, id: '', game }],
        ['no game', { version: 1, id: 'one' }],
        ['no answer', { version: 1, id: 'one', game: { ...game, answer: undefined } }],
        ['no guesses', { version: 1, id: 'one', game: { ...game, guesses: undefined } }],
        ['guesses in a text', { version: 1, id: 'one', game: { ...game, guesses: 'ÁUDIO' } }],
        ['no gaveUp', { version: 1, id: 'one', game: { ...game, gaveUp: undefined } }],
        ['a guess that is a number', { version: 1, id: 'one', game: { ...game, guesses: [1] } }],
        ['small letters', { version: 1, id: 'one', game: { ...game, guesses: ['milho'] } }],
        ['loose accents', { version: 1, id: 'one', game: { ...game, answer: 'LIMA\u0303O' } }],
    ])('game: %s', (_, value) => {
        localStorage.setItem(GAME, JSON.stringify(value));
        expect(readGame()).toEqual(nothing);
    });

    test.each<[string, unknown]>([
        ['another version', { version: 2, theme: 'dark' }],
        ['an unknown theme', { version: 1, theme: 'blue' }],
        ['null', null],
    ])('choices: %s', (_, value) => {
        localStorage.setItem(CHOICES, JSON.stringify(value));
        expect(readChoices()).toEqual(nothing);
    });

    test('not JSON', () => {
        localStorage.setItem(GAME, '{"version":1');
        localStorage.setItem(CHOICES, 'dark');
        expect(readGame()).toEqual(nothing);
        expect(readChoices()).toEqual(nothing);
    });
});

test('choices without a theme are accepted', () => {
    localStorage.setItem(CHOICES, '{"version":1}');
    expect(readChoices()).toEqual({ saved: {}, refused: false });
});

describe('AC-DATA-03: the browser refuses', () => {
    const refuse = () => {
        throw new DOMException('no', 'SecurityError');
    };

    test('even to mention the storage', () => {
        vi.spyOn(window, 'localStorage', 'get').mockImplementation(refuse);
        vi.stubGlobal('localStorage', {
            get getItem() {
                return refuse();
            },
            get setItem() {
                return refuse();
            },
        });
        expect(readGame()).toEqual({ saved: null, refused: true });
        expect(readChoices()).toEqual({ saved: null, refused: true });
        expect(writeGame(saved)).toBe(false);
        expect(writeChoices({ theme: 'dark' })).toBe(false);
    });

    test('only to write', () => {
        writeGame(saved);
        vi.spyOn(Storage.prototype, 'setItem').mockImplementation(refuse);
        expect(readGame()).toEqual({ saved, refused: false });
        expect(writeGame(saved)).toBe(false);
    });
});
