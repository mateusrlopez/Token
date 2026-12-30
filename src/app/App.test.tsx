import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { App } from './App';

let systemIsDark: boolean;
let systemChanged: () => void;

beforeEach(() => {
    systemIsDark = true;
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['pt-BR']);
    vi.stubGlobal('matchMedia', (query: string) => ({
        get matches() {
            return query.includes('dark') && systemIsDark;
        },
        addEventListener: (_: string, listener: () => void) => {
            if (query.includes('dark')) {
                systemChanged = listener;
            }
        },
        removeEventListener: () => undefined,
    }));
});

afterEach(() => {
    delete document.documentElement.dataset.theme;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

const themeButton = () => screen.getByRole('button', { name: /^Usar tema/ }).ariaLabel;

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

test('the theme button follows the system, and data-theme replaces it', async () => {
    render(<App />);
    expect(themeButton()).toBe('Usar tema claro');

    act(() => {
        systemIsDark = false;
        systemChanged();
    });
    expect(themeButton()).toBe('Usar tema escuro');

    document.documentElement.dataset.theme = 'dark';
    await screen.findByRole('button', { name: 'Usar tema claro' });

    document.documentElement.dataset.theme = 'light';
    await screen.findByRole('button', { name: 'Usar tema escuro' });
});
