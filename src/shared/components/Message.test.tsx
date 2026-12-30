import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { Message } from './Message';

test('a message closes when touched, and Tab does not reach it', () => {
    const onClose = vi.fn();
    render(<Message text="Faltam letras" onClose={onClose} />);
    const message = screen.getByRole('button', { name: 'Faltam letras' });
    expect(message.tabIndex).toBe(-1);
    fireEvent.click(message);
    expect(onClose).toHaveBeenCalledTimes(1);
});
