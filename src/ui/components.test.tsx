import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { Button, EndPanel, IconButton, Keyboard, Message, ModeSwitch } from '.';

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

test('the mode switch says which mode is selected, and calls with the one touched', () => {
    const onSelect = vi.fn();
    const options = [
        { mode: 'daily', text: 'Palavra do dia' },
        { mode: 'free', text: 'Jogo livre' },
    ] as const;
    render(<ModeSwitch options={options} selected="daily" onSelect={onSelect} />);

    const pressed = screen.getAllByRole('button').map((button) => button.ariaPressed);
    expect(pressed).toEqual(['true', 'false']);
    fireEvent.click(screen.getByRole('button', { name: 'Jogo livre' }));
    expect(onSelect.mock.calls).toEqual([['free']]);
});

test('main, secondary and icon buttons call when touched', () => {
    const onClick = vi.fn();
    render(
        <>
            <Button kind="main" text="Jogar" onClick={onClick} />
            <Button kind="secondary" text="Sair" onClick={onClick} />
            <IconButton name="Como jogar" onClick={onClick}>
                ?
            </IconButton>
        </>
    );

    for (const name of ['Jogar', 'Sair', 'Como jogar']) {
        fireEvent.click(screen.getByRole('button', { name }));
    }
    expect(onClick).toHaveBeenCalledTimes(3);
});

test('a message closes when touched, and Tab does not reach it', () => {
    const onClose = vi.fn();
    render(<Message text="Faltam letras" onClose={onClose} />);
    const message = screen.getByRole('button', { name: 'Faltam letras' });
    expect(message.tabIndex).toBe(-1);
    fireEvent.click(message);
    expect(onClose).toHaveBeenCalledTimes(1);
});

test.each(['end', 'opening', 'switch'] as const)('the title of the end panel: %s', (reason) => {
    Element.prototype.scrollIntoView = vi.fn();
    render(
        <EndPanel
            title={{ line: 'A palavra era', large: 'LIMÃO' }}
            reason={reason}
            button={{ kind: 'main', text: 'Jogar de novo' }}
            onButton={vi.fn()}
        />
    );
    const title = screen.getByRole('heading', { name: 'A palavra era LIMÃO' });
    expect(document.activeElement === title).toBe(reason === 'end');
});

describe('the label of an icon button', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        render(
            <IconButton name="Como jogar" onClick={vi.fn()}>
                ?
            </IconButton>
        );
    });
    afterEach(() => vi.useRealTimers());

    const button = () => screen.getByRole('button', { name: 'Como jogar' });
    const shown = () => screen.queryByText('Como jogar') !== null;

    test('appears after 0.4 s of pointer, and leaves with it', () => {
        fireEvent.pointerEnter(button(), { pointerType: 'mouse' });
        wait(399);
        expect(shown()).toBe(false);
        wait(1);
        expect(shown()).toBe(true);

        fireEvent.pointerLeave(button());
        expect(shown()).toBe(false);
    });

    test('never appears when the pointer left before', () => {
        fireEvent.pointerEnter(button(), { pointerType: 'mouse' });
        wait(300);
        fireEvent.pointerLeave(button());
        wait(1000);
        expect(shown()).toBe(false);
    });

    test('never appears on touch', () => {
        fireEvent.pointerEnter(button(), { pointerType: 'touch' });
        wait(1000);
        expect(shown()).toBe(false);
    });

    test('Esc hides it until the next time', () => {
        fireEvent.pointerEnter(button(), { pointerType: 'mouse' });
        wait(400);
        fireEvent.keyDown(document.body, { key: 'Escape' });
        wait(1000);
        expect(shown()).toBe(false);

        fireEvent.pointerLeave(button());
        fireEvent.pointerEnter(button(), { pointerType: 'mouse' });
        wait(400);
        expect(shown()).toBe(true);
    });

    test('Esc during the wait cancels it', () => {
        fireEvent.pointerEnter(button(), { pointerType: 'mouse' });
        wait(200);
        fireEvent.keyDown(document.body, { key: 'Escape' });
        wait(1000);
        expect(shown()).toBe(false);
    });
});

describe('two icon buttons', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        render(
            <>
                <IconButton name="Estatísticas" onClick={vi.fn()}>
                    1
                </IconButton>
                <IconButton name="Como jogar" onClick={vi.fn()}>
                    2
                </IconButton>
            </>
        );
    });
    afterEach(() => vi.useRealTimers());

    const enter = (name: string) =>
        fireEvent.pointerEnter(screen.getByRole('button', { name }), { pointerType: 'mouse' });
    const labels = () =>
        ['Estatísticas', 'Como jogar'].filter((name) => screen.queryByText(name) !== null);

    test('show one label at a time, the latest to appear', () => {
        enter('Estatísticas');
        wait(400);
        expect(labels()).toEqual(['Estatísticas']);

        enter('Como jogar');
        wait(399);
        expect(labels()).toEqual(['Estatísticas']);
        wait(1);
        expect(labels()).toEqual(['Como jogar']);
    });
});
