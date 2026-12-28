import { useEffect } from 'react';
import { letterOf } from '../session';

const buttonOf = (target: EventTarget | null) =>
    target instanceof Element ? target.closest('button') : null;

/** The control with the focus. Only Tab gives it one: see `usePointerWithoutFocus`. */
const focusedControl = () => buttonOf(document.activeElement);

/**
 * No click or touch leaves a control with the focus, so that Enter keeps submitting the guess and
 * no outline appears (AC-INPUT-06).
 */
function usePointerWithoutFocus() {
    useEffect(() => {
        let onControl = false;
        const onPointerDown = (event: PointerEvent) => {
            onControl = buttonOf(event.target) !== null;
            focusedControl()?.blur();
        };
        // This is where browsers move the focus. After a touch it comes late, and the control
        // touched may be gone: then the focus stays on the title of the end panel.
        const onMouseDown = (event: MouseEvent) => {
            if (onControl || buttonOf(event.target)) {
                event.preventDefault();
            }
        };
        window.addEventListener('pointerdown', onPointerDown, true);
        window.addEventListener('mousedown', onMouseDown, true);
        return () => {
            window.removeEventListener('pointerdown', onPointerDown, true);
            window.removeEventListener('mousedown', onMouseDown, true);
        };
    }, []);
}

/**
 * The only listener of the physical keyboard. `onKey` receives a capital letter, `enter` or
 * `backspace`, except when Enter is for a control reached with Tab.
 */
export function usePhysicalKeyboard(playing: boolean, onKey: (key: string) => void) {
    usePointerWithoutFocus();

    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            const { key, repeat } = event;
            const control = focusedControl();
            const activates = key === 'Enter' || key === ' ';

            if (event.ctrlKey || event.altKey || event.metaKey) {
                // Browsers click the focused control even so.
                if (activates && control) {
                    event.preventDefault();
                }
                return;
            }
            if (activates) {
                // The click is made here, because browsers repeat theirs while Enter is held, and
                // space would scroll the page.
                event.preventDefault();
                if (repeat) {
                    return;
                }
                if (control) {
                    control.click();
                } else if (key === 'Enter') {
                    onKey('enter');
                }
                return;
            }
            if (key === 'Backspace') {
                event.preventDefault();
                onKey('backspace');
                return;
            }
            const letter = letterOf(key);
            if (letter !== null && playing && !repeat) {
                control?.blur();
                onKey(letter);
            }
        };
        // Firefox clicks the focused control when space is released, whatever happened before.
        const onKeyUp = (event: KeyboardEvent) => {
            if (event.key === ' ' && focusedControl()) {
                event.preventDefault();
            }
        };
        window.addEventListener('keydown', onKeyDown);
        window.addEventListener('keyup', onKeyUp);
        return () => {
            window.removeEventListener('keydown', onKeyDown);
            window.removeEventListener('keyup', onKeyUp);
        };
    }, [playing, onKey]);
}
