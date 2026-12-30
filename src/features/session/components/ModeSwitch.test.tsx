import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { ModeSwitch } from './ModeSwitch';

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
