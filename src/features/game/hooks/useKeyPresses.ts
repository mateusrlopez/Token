import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { MouseEvent, PointerEvent } from 'react';
import { useDeafStart } from '../../../shared/hooks/useDeafStart';

/** How long Backspace is held before it deletes, and then between two letters. */
const HOLD = 500;
const REPEAT = 100;

/** How far from the key, in px, a finger that rolls may go. */
const TOLERANCE = 10;

interface Point {
    clientX: number;
    clientY: number;
}

interface Press {
    key: string;
    element: Element;
    pointerId: number;
    start: Point;
    /** Backspace held, already deleting: its release deletes no more. */
    repeating: boolean;
    timer?: ReturnType<typeof setTimeout>;
}

/**
 * A press that did not move never left, wherever it is: browsers may give a touch to a key that is
 * only near it.
 */
function hasLeft({ element, start }: Press, { clientX, clientY }: Point) {
    if (clientX === start.clientX && clientY === start.clientY) {
        return false;
    }
    const { left, right, top, bottom } = element.getBoundingClientRect();
    const across = Math.max(left - clientX, 0, clientX - right);
    const down = Math.max(top - clientY, 0, clientY - bottom);
    return Math.hypot(across, down) > TOLERANCE;
}

interface KeyPressesOptions {
    disabled: boolean;
    /** No press counts, and one not finished is cancelled. The keys look as usual. */
    locked: boolean;
    /** Touches and clicks are ignored at first. */
    deafStart: boolean;
    /** The board that receives the keys. When another takes its place, a press is cancelled. */
    board: string | null;
    onKey: (key: string) => void;
}

/**
 * When a key of the screen acts: docs/design.md, Key. Not on `click`, which browsers do not send
 * for two fingers at once. Returns the properties of each key.
 */
export function useKeyPresses({ disabled, locked, deafStart, board, onKey }: KeyPressesOptions) {
    const answers = useDeafStart(deafStart);
    // The key that will act when released. `:active` does not tell: it stays after the pointer
    // leaves, and with touch it may come only after the release.
    const [pressed, setPressed] = useState<string | null>(null);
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
        setPressed(null);
    }, []);

    const finish = useCallback(() => {
        const press = current.current;
        cancel();
        if (press && !press.repeating) {
            send.current(press.key);
        }
    }, [cancel]);

    useLayoutEffect(() => cancel, [board, cancel]);

    const ignores = disabled || locked;
    useEffect(() => {
        if (ignores) {
            return;
        }
        const isCurrent = (event: globalThis.PointerEvent) =>
            event.pointerId === current.current?.pointerId;
        const onMove = (event: globalThis.PointerEvent) => {
            if (current.current && isCurrent(event) && hasLeft(current.current, event)) {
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
    }, [ignores, cancel, finish]);

    return (key: string) => ({
        disabled,
        pressed: pressed === key,
        onPointerDown: (event: PointerEvent) => {
            pointerType.current = event.pointerType;
            if (ignores || event.button !== 0 || !answers()) {
                return;
            }
            finish();
            const press: Press = {
                key,
                element: event.currentTarget,
                pointerId: event.pointerId,
                start: { clientX: event.clientX, clientY: event.clientY },
                repeating: false,
            };
            current.current = press;
            setPressed(key);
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
            if (event.detail === 0 && !ignores) {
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
