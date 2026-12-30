import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { SavedGame } from '../../storage/model/storage';
import { openRecords } from './records';

const FREE = 'token.stats.free.pt';
const DAILY = 'token.stats.daily.pt';

const won = (id: string, date?: string): SavedGame => ({
    id,
    ...(date === undefined ? {} : { date }),
    game: { answer: 'LIMÃO', guesses: ['MILHO', 'LIMÃO'], gaveUp: false },
});
const playing = (id: string): SavedGame => ({
    id,
    game: { answer: 'LIMÃO', guesses: ['MILHO'], gaveUp: false },
});
const lost: SavedGame = {
    id: 'lost',
    game: { answer: 'LIMÃO', guesses: Array.from({ length: 6 }, () => 'MILHO'), gaveUp: false },
};
const entry = (name: string) => JSON.parse(localStorage.getItem(name) ?? 'null') as unknown;
const refuse = (what: 'getItem' | 'setItem') =>
    vi.spyOn(Storage.prototype, what).mockImplementation(() => {
        throw new DOMException('No', 'SecurityError');
    });

beforeEach(() => {
    localStorage.clear();
});
afterEach(() => {
    vi.restoreAllMocks();
});

describe('what is counted', () => {
    test('AC-STAT-01: a finished game, once, in the entry of its slot', () => {
        const records = openRecords(vi.fn());
        records.count('pt', 'free', playing('one'));
        expect(localStorage).toHaveLength(0);
        records.count('pt', 'free', won('one'));
        records.count('pt', 'free', won('one'));
        records.count('pt', 'free', lost);
        records.count('pt', 'daily', won('two', '2027-01-05'));
        records.count('pt', 'daily', won('three', '2027-01-05'));
        expect(entry(FREE)).toEqual({
            version: 1,
            last: 'lost',
            wins: [0, 1, 0, 0, 0, 0],
            losses: 1,
            streak: 0,
            best: 1,
        });
        expect(entry(DAILY)).toEqual({ version: 1, first: '2027-01-05', results: '2' });
        expect(localStorage).toHaveLength(2);
    });

    test('AC-MODE-07: given up, it is a loss, except a free game without guesses', () => {
        const givenUp = (guesses: string[], date?: string): SavedGame => ({
            ...won('given up', date),
            game: { answer: 'LIMÃO', guesses, gaveUp: true },
        });
        const records = openRecords(vi.fn());
        records.count('pt', 'free', won('one'));
        const before = entry(FREE);
        records.count('pt', 'free', givenUp([]));
        expect(entry(FREE)).toEqual(before);
        records.count('pt', 'free', givenUp(['MILHO']));
        expect(entry(FREE)).toMatchObject({ last: 'given up', losses: 1, streak: 0 });
        records.count('pt', 'daily', givenUp([], '2027-01-05'));
        records.count('pt', 'daily', givenUp(['MILHO'], '2027-01-06'));
        expect(entry(DAILY)).toEqual({ version: 1, first: '2027-01-05', results: 'XX' });
    });

    test('what another tab counted before is kept', () => {
        const [one, other] = [openRecords(vi.fn()), openRecords(vi.fn())];
        one.count('pt', 'free', won('one'));
        other.count('pt', 'free', won('two'));
        one.count('pt', 'free', won('two'));
        one.count('pt', 'free', won('three'));
        expect(one.known('pt', 'free')).toMatchObject({ last: 'three', streak: 3 });
        expect(other.known('pt', 'free')).toMatchObject({ last: 'two', streak: 2 });
        other.read('pt', 'free');
        expect(other.known('pt', 'free')).toEqual(one.known('pt', 'free'));
    });
});

describe('AC-DATA-03: refused', () => {
    test('writing: the numbers go on, and each game counted tries again', () => {
        const onRefused = vi.fn();
        const records = openRecords(onRefused);
        records.count('pt', 'free', won('one'));
        const refusal = refuse('setItem');
        records.count('pt', 'free', won('two'));
        records.read('pt', 'free');
        expect(records.known('pt', 'free')).toMatchObject({ last: 'two', streak: 2 });
        expect(entry(FREE)).toMatchObject({ last: 'one' });
        expect(onRefused).toHaveBeenCalledTimes(1);

        refusal.mockRestore();
        records.count('pt', 'free', won('two'));
        expect(entry(FREE)).toMatchObject({ last: 'one' });
        records.count('pt', 'free', won('three'));
        expect(entry(FREE)).toMatchObject({ last: 'three', streak: 3 });
    });

    test('reading: the last ones known go on, and those saved are never replaced', () => {
        const onRefused = vi.fn();
        const records = openRecords(onRefused);
        records.count('pt', 'free', won('one'));
        const refusal = refuse('getItem');
        records.count('pt', 'free', won('two'));
        records.count('en', 'free', won('two'));
        refusal.mockRestore();
        records.count('pt', 'free', won('three'));
        records.count('en', 'free', won('three'));
        expect(records.known('pt', 'free')).toMatchObject({ last: 'three', streak: 3 });
        expect(records.known('en', 'free')).toMatchObject({ last: 'three', streak: 2 });
        expect(entry(FREE)).toMatchObject({ last: 'one' });
        expect(entry('token.stats.free.en')).toBeNull();
        expect(onRefused).toHaveBeenCalledTimes(2);
    });
});
