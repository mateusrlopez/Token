import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { Button, IconButton, Keyboard, ModeSwitch } from '.';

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
