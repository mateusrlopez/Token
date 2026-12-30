import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { readChoices, readGame, readStats, writeChoices, writeGame, writeStats } from './storage';

const GAME = 'token.game.free.pt';
const DAILY = 'token.game.daily.pt';
const CHOICES = 'token.choices';

const saved = {
    id: 'one',
    game: { answer: 'LIMÃO', guesses: ['ÁUDIO', 'MILHO'], gaveUp: false },
};
const daily = { ...saved, id: 'two', date: '2027-01-05' };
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
    expect(writeGame('pt', 'free', saved)).toBe(true);
    expect(entry(GAME)).toEqual({ version: 1, ...saved });
    expect(writeChoices({ theme: 'dark' })).toBe(true);
    expect(entry(CHOICES)).toEqual({ version: 1, theme: 'dark' });
    expect(writeGame('pt', 'daily', daily)).toBe(true);
    expect(entry(DAILY)).toEqual({ version: 1, ...daily });
    expect(localStorage).toHaveLength(3);

    expect(readGame('pt', 'free')).toEqual({ saved, refused: false });
    expect(readGame('pt', 'daily')).toEqual({ saved: daily, refused: false });
    expect(readChoices()).toEqual({ saved: { theme: 'dark' }, refused: false });

    const all = { language: 'en', theme: 'light', mode: 'free' } as const;
    expect(writeChoices(all)).toBe(true);
    expect(entry(CHOICES)).toEqual({ version: 1, ...all });
    expect(readChoices()).toEqual({ saved: all, refused: false });
});

test('AC-MODE-01: each language has its own entries', () => {
    const others = { ...saved, id: 'three' };
    expect(writeGame('pt', 'free', saved)).toBe(true);
    expect(writeGame('en', 'free', others)).toBe(true);
    expect(entry('token.game.free.en')).toEqual({ version: 1, ...others });
    expect(readGame('pt', 'free').saved).toEqual(saved);
    expect(readGame('en', 'free').saved).toEqual(others);
    expect(readGame('en', 'daily')).toEqual(nothing);
    expect(writeGame('en', 'daily', daily)).toBe(true);
    expect(entry('token.game.daily.en')).toEqual({ version: 1, ...daily });
    expect(readGame('pt', 'daily')).toEqual(nothing);
});

test('with nothing saved, there is nothing, and nothing is refused', () => {
    expect(readGame('pt', 'free')).toEqual(nothing);
    expect(readGame('pt', 'daily')).toEqual(nothing);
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
        expect(readGame('pt', 'free')).toEqual(nothing);
    });

    test.each<[string, unknown]>([
        ['another version', { version: 2, theme: 'dark' }],
        ['null', null],
    ])('choices: %s', (_, value) => {
        localStorage.setItem(CHOICES, JSON.stringify(value));
        expect(readChoices()).toEqual(nothing);
    });

    test.each<[string, unknown]>([
        ['no date', undefined],
        ['a number', 20270105],
        ['a date that does not exist', '2027-02-30'],
        ['a month that does not exist', '2027-13-01'],
        ['another form', '2027-1-5'],
        ['an instant', '2027-01-05T00:00Z'],
    ])('daily game: %s', (_, date) => {
        localStorage.setItem(DAILY, JSON.stringify({ version: 1, ...daily, date }));
        expect(readGame('pt', 'daily')).toEqual(nothing);
    });

    test.each<[object, object]>([
        [{ theme: 'blue', mode: 'free' }, { mode: 'free' }],
        [{ theme: 'dark', mode: 'weekly' }, { theme: 'dark' }],
        [{ theme: 1, mode: null, language: 'PT' }, {}],
        [
            { language: 'fr', theme: 'dark', mode: 'free' },
            { theme: 'dark', mode: 'free' },
        ],
        [{ language: 'pt', theme: 'blue' }, { language: 'pt' }],
    ])('one choice of %j does not lose the others', (choices, accepted) => {
        localStorage.setItem(CHOICES, JSON.stringify({ version: 1, ...choices }));
        expect(readChoices()).toEqual({ saved: accepted, refused: false });
    });

    test('not JSON', () => {
        localStorage.setItem(GAME, '{"version":1');
        localStorage.setItem(CHOICES, 'dark');
        expect(readGame('pt', 'free')).toEqual(nothing);
        expect(readChoices()).toEqual(nothing);
    });
});

test('choices without any choice are accepted', () => {
    localStorage.setItem(CHOICES, '{"version":1}');
    expect(readChoices()).toEqual({ saved: {}, refused: false });
});

describe('AC-DATA-03: the browser refuses', () => {
    const refuse = () => {
        throw new DOMException('no', 'SecurityError');
    };

    test('to read and to write', () => {
        vi.stubGlobal('localStorage', {
            get getItem() {
                return refuse();
            },
            get setItem() {
                return refuse();
            },
        });
        expect(readGame('pt', 'free')).toEqual({ saved: null, refused: true });
        expect(readChoices()).toEqual({ saved: null, refused: true });
        expect(writeGame('pt', 'free', saved)).toBe(false);
        expect(writeChoices({ theme: 'dark' })).toBe(false);
    });

    test('only to write', () => {
        writeGame('pt', 'free', saved);
        vi.spyOn(Storage.prototype, 'setItem').mockImplementation(refuse);
        expect(readGame('pt', 'free')).toEqual({ saved, refused: false });
        expect(writeGame('pt', 'free', saved)).toBe(false);
    });
});

describe('the statistics', () => {
    const free = { last: 'one', wins: [0, 2, 6, 8, 4, 1], losses: 1, streak: 5, best: 12 };
    const dates = { first: '2027-01-05', results: '3X-4' };

    test('AC-STAT-01: each slot has its own entry, in the approved form', () => {
        expect(readStats('pt', 'free')).toEqual(nothing);
        expect(readStats('pt', 'daily')).toEqual(nothing);
        expect(writeStats('pt', 'free', free)).toBe(true);
        expect(writeStats('en', 'daily', dates)).toBe(true);
        expect(entry('token.stats.free.pt')).toEqual({ version: 1, ...free });
        expect(entry('token.stats.daily.en')).toEqual({ version: 1, ...dates });
        expect(localStorage).toHaveLength(2);
        expect(readStats('pt', 'free')).toEqual({ saved: free, refused: false });
        expect(readStats('en', 'daily')).toEqual({ saved: dates, refused: false });
        expect(readStats('en', 'free')).toEqual(nothing);
        expect(readStats('pt', 'daily')).toEqual(nothing);
    });

    test.each<[string, object]>([
        ['another version', { version: 2 }],
        ['no last game', { last: undefined }],
        ['an empty last game', { last: '' }],
        ['five numbers of wins', { wins: [1, 1, 1, 1, 12] }],
        ['wins that are not numbers', { wins: [0, 2, 6, 8, 4, '1'] }],
        ['wins below zero', { wins: [-1, 2, 6, 8, 4, 1] }],
        ['wins that are not whole', { wins: [0.5, 2, 6, 8, 4, 1] }],
        ['no losses', { losses: undefined }],
        ['losses below zero', { losses: -1 }],
        ['a streak above the best', { streak: 13 }],
        ['a best above all the wins', { best: 22 }],
    ])('AC-DATA-04: free play with %s counts as absent', (_, change) => {
        localStorage.setItem(
            'token.stats.free.pt',
            JSON.stringify({ version: 1, ...free, ...change })
        );
        expect(readStats('pt', 'free')).toEqual(nothing);
    });

    test.each<[string, object]>([
        ['another version', { version: 2 }],
        ['no first date', { first: undefined }],
        ['a date that does not exist', { first: '2027-02-30' }],
        ['no results', { results: undefined }],
        ['empty results', { results: '' }],
        ['only a date without a result', { results: '-' }],
        ['another character', { results: '37' }],
        ['a zero', { results: '0' }],
        ['no result at the beginning', { results: '-3' }],
        ['no result at the end', { results: '3-' }],
        ['a line break', { results: '3\n' }],
    ])('AC-DATA-04: the daily word with %s counts as absent', (_, change) => {
        localStorage.setItem(
            'token.stats.daily.pt',
            JSON.stringify({ version: 1, ...dates, ...change })
        );
        expect(readStats('pt', 'daily')).toEqual(nothing);
    });

    test.each(['3', 'X', '16', '1X------6'])('results that are accepted: %s', (results) => {
        writeStats('pt', 'daily', { ...dates, results });
        expect(readStats('pt', 'daily').saved).toEqual({ ...dates, results });
    });
});
