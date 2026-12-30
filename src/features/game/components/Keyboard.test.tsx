import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { Keyboard } from './Keyboard';

/** Lets the time pass, with the clock of the tests. */
function wait(time: number) {
    act(() => {
        vi.advanceTimersByTime(time);
    });
}

const texts = { enter: 'Enviar', backspace: 'Apagar letra' };

describe('Keyboard', () => {
    test('calls with a capital letter, enter or backspace', () => {
        const onKey = vi.fn();
        render(<Keyboard marks={{}} texts={texts} loading={false} onKey={onKey} />);

        for (const button of screen.getAllByRole('button')) {
            fireEvent.click(button);
        }

        expect(onKey.mock.calls.flat()).toEqual([
            ...Array.from('QWERTYUIOPASDFGHJKL'),
            'enter',
            ...Array.from('ZXCVBNM'),
            'backspace',
        ]);
    });

    test('while loading, every key is disabled and calls nothing', () => {
        const onKey = vi.fn();
        render(<Keyboard marks={{ A: 'correct' }} texts={texts} loading onKey={onKey} />);

        const keys = screen.getAllByRole<HTMLButtonElement>('button');
        expect(keys).toHaveLength(28);
        for (const key of keys) {
            expect(key.disabled).toBe(true);
            fireEvent.click(key);
        }
        expect(onKey).not.toHaveBeenCalled();
    });

    test('locked, a press not finished is cancelled, a new one is ignored, and no key changes', () => {
        const onKey = vi.fn();
        const keyboard = (locked: boolean) => (
            <Keyboard marks={{}} texts={texts} loading={false} locked={locked} onKey={onKey} />
        );
        const { rerender } = render(keyboard(false));
        const key = screen.getByRole<HTMLButtonElement>('button', { name: 'A' });
        const press = { pointerId: 1, button: 0 };

        fireEvent.pointerDown(key, press);
        expect(key.dataset.pressed).toBe('true');
        rerender(keyboard(true));
        expect(key.dataset.pressed).toBe('false');
        expect(key.disabled).toBe(false);
        fireEvent.pointerUp(document.body, press);

        fireEvent.pointerDown(key, press);
        expect(key.dataset.pressed).toBe('false');
        fireEvent.click(key);
        rerender(keyboard(false));
        fireEvent.pointerUp(document.body, press);
        expect(onKey).not.toHaveBeenCalled();

        fireEvent.pointerDown(key, press);
        fireEvent.pointerUp(document.body, press);
        expect(onKey.mock.calls).toEqual([['A']]);
    });

    describe('with a pointer', () => {
        const onKey = vi.fn();
        const sent = () => onKey.mock.calls.flat() as string[];
        const key = (name: string) => screen.getByRole('button', { name });
        const down = (name: string, pointerId = 1, button = 0) =>
            fireEvent.pointerDown(key(name), { pointerId, button, pointerType: 'touch' });
        const up = (pointerId = 1) => fireEvent.pointerUp(document.body, { pointerId });

        beforeEach(() => {
            vi.useFakeTimers();
            onKey.mockClear();
            render(<Keyboard marks={{}} texts={texts} loading={false} onKey={onKey} />);
        });
        afterEach(() => vi.useRealTimers());

        test('a key acts when released, and the click that follows adds nothing', () => {
            down('A');
            expect(sent()).toEqual([]);
            up();
            fireEvent.click(key('A'), { detail: 1 });
            expect(sent()).toEqual(['A']);
        });

        test('a second key finishes the first', () => {
            down('A', 1);
            down('B', 2);
            expect(sent()).toEqual(['A']);
            up(1);
            expect(sent()).toEqual(['A']);
            up(2);
            expect(sent()).toEqual(['A', 'B']);
        });

        test.each(['leaves the key', 'is cancelled', 'leaves the window'])(
            'nothing when it %s',
            (how) => {
                down('Apagar letra');
                if (how === 'leaves the key') {
                    // Without layout, every key is at 0, 0.
                    fireEvent.pointerMove(document.body, { pointerId: 1, clientX: 90 });
                    fireEvent.pointerMove(document.body, { pointerId: 1, clientX: 0 });
                } else if (how === 'is cancelled') {
                    fireEvent.pointerCancel(document.body, { pointerId: 1 });
                } else {
                    fireEvent.blur(window);
                }
                wait(2000);
                up();
                expect(sent()).toEqual([]);
            }
        );

        test.each([
            [10, 0, ['A']],
            [11, 0, []],
            [0, 10, ['A']],
            // 11.3 px away from the corner.
            [8, 8, []],
        ])('released %i px across and %i px down from it', (clientX, clientY, expected) => {
            // Without layout, every key is a point at 0, 0.
            down('A');
            fireEvent.pointerUp(document.body, { pointerId: 1, clientX, clientY });
            expect(sent()).toEqual(expected);
        });

        test('a press that does not move acts, however far the browser found its key', () => {
            const at = { pointerId: 1, clientX: 40, clientY: 40 };
            fireEvent.pointerDown(key('A'), { ...at, button: 0, pointerType: 'touch' });
            fireEvent.pointerMove(document.body, at);
            fireEvent.pointerUp(document.body, at);
            expect(sent()).toEqual(['A']);
        });

        test('Backspace held deletes after 500 ms, then every 100 ms', () => {
            down('Apagar letra');
            wait(499);
            expect(onKey).toHaveBeenCalledTimes(0);
            wait(1);
            expect(onKey).toHaveBeenCalledTimes(1);
            wait(99);
            expect(onKey).toHaveBeenCalledTimes(1);
            wait(1);
            expect(onKey).toHaveBeenCalledTimes(2);
            wait(300);
            expect(onKey).toHaveBeenCalledTimes(5);
            up();
            wait(2000);
            expect(onKey).toHaveBeenCalledTimes(5);
        });

        // Playwright gets no menu from a long touch, so these events are made here.
        test('a long touch opens no menu, and keeps the press', () => {
            down('A');
            expect(fireEvent.contextMenu(key('A'))).toBe(false);
            up();
            expect(sent()).toEqual(['A']);
        });

        test('the menu of the mouse opens, and cancels the press', () => {
            fireEvent.pointerDown(key('A'), { pointerId: 1, button: 0, pointerType: 'mouse' });
            expect(fireEvent.contextMenu(key('A'))).toBe(true);
            up();
            expect(sent()).toEqual([]);
        });

        test('a letter held does not repeat', () => {
            down('A');
            wait(5000);
            up();
            expect(sent()).toEqual(['A']);
        });

        test('a keyboard that goes away stops deleting', () => {
            down('Apagar letra');
            cleanup();
            wait(5000);
            expect(sent()).toEqual([]);
        });
    });
});
