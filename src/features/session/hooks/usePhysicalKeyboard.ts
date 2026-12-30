import { useEffect, useLayoutEffect, useRef } from 'react';
import { activatesControl, isCombination } from '../../../shared/utils/keyboard';
import { letterOf } from '../model/letter';

const buttonOf = (target: EventTarget | null) =>
    target instanceof Element ? target.closest('button') : null;

/** The control with the focus. Only Tab gives it one: see `usePointerWithoutFocus`. */
const focusedControl = () => buttonOf(document.activeElement);

/**
 * No click or touch leaves a control with the focus, so that Enter keeps submitting the guess and
 * no outline appears (AC-INPUT-06).
 */
function usePointerWithoutFocus(covered: boolean) {
    useEffect(() => {
        if (covered) {
            return;
        }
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
    }, [covered]);
}

/**
 * The only listener of the physical keyboard, except in a dialog and in the language menu, which
 * have their own. `onKey` receives a capital letter, `enter` or `backspace`, except when Enter is
 * for a control reached with Tab. `playing`: a letter is for the game, so it takes the focus from a
 * control, even where `onKey` ignores it. `covered`: one of them is open, so nothing here is for
 * the page. `board`: which one receives the keys, so that Backspace held for one never deletes from
 * another.
 */
export function usePhysicalKeyboard(
    playing: boolean,
    covered: boolean,
    board: string | null,
    onKey: (key: string) => void
) {
    usePointerWithoutFocus(covered);

    /** Whether the last Backspace pressed may still repeat. Its release may never arrive. */
    const repeats = useRef(false);
    useLayoutEffect(
        () => () => {
            repeats.current = false;
        },
        [board]
    );

    // In the step that draws the board: a letter typed as soon as its outline is there counts.
    useLayoutEffect(() => {
        const activate = (event: KeyboardEvent, control: HTMLButtonElement | null) => {
            // The click is made here, because browsers repeat theirs while Enter is held, and
            // space would scroll the page.
            event.preventDefault();
            if (event.repeat) {
                return;
            }
            if (control) {
                control.click();
            } else if (event.key === 'Enter') {
                onKey('enter');
            }
        };
        const onKeyDown = (event: KeyboardEvent) => {
            const { key, repeat } = event;
            if (key === 'Backspace' && !repeat) {
                // Also under a dialog, which may close before the release.
                repeats.current = true;
            }
            if (covered) {
                return;
            }
            const control = focusedControl();
            const activates = activatesControl(key);

            if (isCombination(event)) {
                // Browsers click the focused control even so.
                if (activates && control) {
                    event.preventDefault();
                }
                return;
            }
            if (activates) {
                activate(event, control);
                return;
            }
            if (key === 'Backspace') {
                event.preventDefault();
                if (repeats.current) {
                    onKey('backspace');
                }
                return;
            }
            const letter = letterOf(key);
            if (letter !== null && playing && !repeat) {
                control?.blur();
                onKey(letter);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => {
            window.removeEventListener('keydown', onKeyDown);
        };
    }, [playing, covered, onKey]);
}
