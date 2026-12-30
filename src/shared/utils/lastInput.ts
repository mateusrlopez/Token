/**
 * `data-last-input` on <html>: "keyboard" or "pointer", and nothing until the player does
 * something. `:focus-visible` does not tell: browsers turn it on for a focus given by a script when
 * the page opens. Listens from the start, because a dialog asks for what came before it.
 */
const says = (input: string) => () => {
    document.documentElement.dataset.lastInput = input;
};

export const lastInputWasKeyboard = () => document.documentElement.dataset.lastInput === 'keyboard';

const listeners = new Set<() => void>();

/**
 * Calls `listener` as each press begins, also one that the page ignores: see ignorePresses, whose
 * listeners come after these. Returns how to stop.
 */
export function onEveryPress(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

window.addEventListener('keydown', says('keyboard'), true);
window.addEventListener('pointerdown', says('pointer'), true);
window.addEventListener(
    'pointerdown',
    () => {
        for (const listener of listeners) {
            listener();
        }
    },
    true
);
