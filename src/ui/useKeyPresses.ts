import { useCallback, useEffect, useRef } from 'react';
import type { MouseEvent, PointerEvent } from 'react';

/** How long Backspace is held before it deletes, and then between two letters. */
const HOLD = 500;
const REPEAT = 100;

interface Press {
    key: string;
    element: Element;
    pointerId: number;
    /** Backspace held, already deleting: its release deletes no more. */
    repeating: boolean;
    timer?: ReturnType<typeof setTimeout>;
}

function isOver(element: Element, { clientX, clientY }: { clientX: number; clientY: number }) {
    const { left, right, top, bottom } = element.getBoundingClientRect();
    return clientX >= left && clientX <= right && clientY >= top && clientY <= bottom;
}

/**
 * When a key of the screen acts: docs/design.md, Key. Not on `click`, which browsers do not send
 * for two fingers at once. Returns the handlers of each key.
 */
export function useKeyPresses(disabled: boolean, onKey: (key: string) => void) {
    // Only one: a second touch finishes the first.
    const current = useRef<Press | null>(null);
    const pointerType = useRef('');
    const send = useRef(onKey);

    useEffect(() => {
        send.current = onKey;
    });

    const cancel = useCallback(() => {
        clearTimeout(current.current?.timer);
        current.current = null;
    }, []);

    const finish = useCallback(() => {
        const press = current.current;
        cancel();
        if (press && !press.repeating) {
            send.current(press.key);
        }
    }, [cancel]);

    useEffect(() => {
        if (disabled) {
            return;
        }
        const isCurrent = (event: globalThis.PointerEvent) =>
            event.pointerId === current.current?.pointerId;
        const onMove = (event: globalThis.PointerEvent) => {
            if (current.current && isCurrent(event) && !isOver(current.current.element, event)) {
                cancel();
            }
        };
        const onUp = (event: globalThis.PointerEvent) => {
            onMove(event);
            if (isCurrent(event)) {
                finish();
            }
        };
        const onCancel = (event: globalThis.PointerEvent) => {
            if (isCurrent(event)) {
                cancel();
            }
        };
        // On the window, because a mouse is released anywhere.
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', onCancel);
        // A release in another window never arrives here.
        window.addEventListener('blur', cancel);
        return () => {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            window.removeEventListener('pointercancel', onCancel);
            window.removeEventListener('blur', cancel);
            cancel();
        };
    }, [disabled, cancel, finish]);

    return (key: string) => ({
        disabled,
        onPointerDown: (event: PointerEvent) => {
            pointerType.current = event.pointerType;
            if (disabled || event.button !== 0) {
                return;
            }
            finish();
            const press: Press = {
                key,
                element: event.currentTarget,
                pointerId: event.pointerId,
                repeating: false,
            };
            current.current = press;
            if (key === 'backspace') {
                const repeat = () => {
                    press.repeating = true;
                    press.timer = setTimeout(repeat, REPEAT);
                    send.current(key);
                };
                press.timer = setTimeout(repeat, HOLD);
            }
        },
        // Without a pointer: Enter or space on a key reached with Tab, or a screen reader.
        onClick: (event: MouseEvent) => {
            if (event.detail === 0) {
                onKey(key);
            }
        },
        onContextMenu: (event: MouseEvent) => {
            if (pointerType.current === 'mouse') {
                // The menu takes the release of the button.
                cancel();
            } else {
                // A finger that holds Backspace asks for no menu.
                event.preventDefault();
            }
        },
    });
}
