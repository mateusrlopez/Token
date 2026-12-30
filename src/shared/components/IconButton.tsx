import { useEffect, useId, useState } from 'react';
import type { ComponentProps, MouseEvent, PointerEvent, ReactNode } from 'react';
import { Control } from './Control';
import styles from './IconButton.module.css';
import { lastInputWasKeyboard } from '../utils/lastInput';

const DELAY = 400;

/** How to hide each label on the screen, and the button it belongs to. */
const shown = new Map<() => void, string>();

/**
 * True once `active` has lasted for the delay. Esc, or the label of another button, makes it false
 * until the next time.
 */
function useLasting(active: boolean, button: string): boolean {
    const [lasting, setLasting] = useState(false);

    useEffect(() => {
        if (!active) {
            return;
        }
        const stop = () => {
            clearTimeout(timer);
            shown.delete(stop);
            setLasting(false);
        };
        const timer = setTimeout(() => {
            for (const [hide, owner] of shown) {
                if (owner !== button) {
                    hide();
                }
            }
            shown.set(stop, button);
            setLasting(true);
        }, DELAY);
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                stop();
            }
        };
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('keydown', onKeyDown);
            stop();
        };
    }, [active, button]);

    return lasting;
}

interface IconButtonProps extends Pick<
    ComponentProps<typeof Control>,
    'ref' | 'disabled' | 'onPointerDown' | 'outlineAfterKeyboard'
> {
    /** For screen readers, and shown in a label. */
    name: string;
    onClick: (event: MouseEvent) => void;
    /** Whether what it opens is open. */
    expanded?: boolean;
    /** The language menu is open: no label shows, and one hidden by it stays so when it closes. */
    covered?: boolean | undefined;
    /** The press going on does not count, so it does not show. */
    ignoresPress?: boolean;
    /** An icon, or up to two letters. */
    children: ReactNode;
}

export function IconButton({
    name,
    expanded,
    covered,
    ignoresPress = false,
    disabled = false,
    children,
    ...rest
}: IconButtonProps) {
    const button = useId();
    const [hovered, setHovered] = useState(false);
    const [focused, setFocused] = useState(false);
    if (covered && (hovered || focused)) {
        // As with Esc, until the pointer or the focus comes again.
        setHovered(false);
        setFocused(false);
    }
    // Apart, so that Esc on a hovered button does not hide the label of a later focus.
    const byPointer = useLasting(hovered && !disabled, button);
    const byKeyboard = useLasting(focused, button);

    return (
        <Control
            {...rest}
            className={styles.button}
            disabled={disabled}
            aria-label={name}
            aria-expanded={expanded}
            data-pressed={ignoresPress ? false : undefined}
            onPointerEnter={(event: PointerEvent) => {
                setHovered(event.pointerType !== 'touch');
            }}
            onPointerLeave={() => {
                setHovered(false);
            }}
            onFocus={() => {
                // `:focus-visible` does not tell for a focus given by a script, as in a dialog.
                setFocused(lastInputWasKeyboard());
            }}
            onBlur={() => {
                setFocused(false);
            }}>
            {children}
            {!covered && (byPointer || byKeyboard) && (
                <span className={styles.label} aria-hidden="true">
                    {name}
                </span>
            )}
        </Control>
    );
}
