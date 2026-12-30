import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import type { Mark } from '../../game/model/marks';
import { useBoardMotion } from './useBoardMotion';

type Game = Parameters<typeof useBoardMotion>[0];

beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({
        matches: false,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
    }));
});

afterEach(() => {
    vi.unstubAllGlobals();
});

const board = { current: null };

function game(id: string, guesses: number, mark: Mark = 'absent'): Game {
    const guess = Array.from('MILHO', (letter) => ({ letter, mark }));
    return {
        id,
        status: 'playing',
        guesses: Array.from({ length: guesses }, () => guess),
        typed: '',
        refusal: null,
        keyMarks: guesses > 0 ? { M: mark } : {},
    };
}

const loading: Game = { ...game('', 0), id: null, status: 'loading' };

const show = (first: Game) =>
    renderHook((now: Game) => useBoardMotion(now, board), { initialProps: first });

test('one guess more in the same game is revealed', () => {
    const { result, rerender } = show(game('one', 1));
    rerender(game('one', 2));
    expect(result.current.busy).toBe(true);
});

test.each([0, 1, 2, 3])('another game appears still, with %i guesses after 1', (guesses) => {
    const { result, rerender } = show(game('one', 1));
    act(() => {
        rerender(game('other', guesses, 'correct'));
    });
    expect(result.current.busy).toBe(false);

    // The keys during its next reveal are those of that game.
    rerender(game('other', guesses + 1, 'misplaced'));
    expect(result.current.busy).toBe(true);
    expect(result.current.keyMarks).toEqual(guesses > 0 ? { M: 'correct' } : {});
});

test('a saved game with one guess appears still when the words arrive', () => {
    const { result, rerender } = show(loading);
    rerender(game('one', 1));
    expect(result.current.busy).toBe(false);
});

test('letters of another game do not hop, with as many guesses', () => {
    const animate = vi.fn(() => ({ cancel: () => undefined }));
    const row = document.createElement('div');
    row.append(...Array.from({ length: 5 }, () => document.createElement('div')));
    for (const piece of row.children) {
        Object.assign(piece, { animate, getAnimations: () => [] });
    }
    const element = document.createElement('div');
    element.append(row);
    Object.assign(element, { getAnimations: () => [] });
    const { rerender } = renderHook((now: Game) => useBoardMotion(now, { current: element }), {
        initialProps: { ...game('one', 0), typed: 'M' },
    });
    rerender({ ...game('other', 0), typed: 'LIM' });
    expect(animate).not.toHaveBeenCalled();
    rerender({ ...game('other', 0), typed: 'LIMA' });
    expect(animate).toHaveBeenCalledTimes(1);
});
