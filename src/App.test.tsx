import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { App } from './App';

test('the page has one heading, with the name of the game', () => {
    render(<App />);

    const headings = screen.getAllByRole('heading');
    expect(headings.map((heading) => heading.textContent)).toEqual(['Token']);
});

test.each([1, 2])('nothing is left on the page by the test before: time %i', () => {
    expect(document.body.innerHTML).toBe('');

    render(<App />);
    expect(screen.getByRole('heading').textContent).toBe('Token');
});
