import { useEffect, useState } from 'react';
import type { PointerEvent, ReactNode } from 'react';
import { Control } from './Control';
import styles from './Labeled.module.css';

const DELAY = 400;

/** True once `active` has lasted for the delay. Esc makes it false until the next time. */
function useLasting(active: boolean): boolean {
    const [lasting, setLasting] = useState(false);

    useEffect(() => {
        if (!active) {
            return;
        }
        const timer = setTimeout(() => {
            setLasting(true);
        }, DELAY);
        const stop = () => {
            clearTimeout(timer);
            setLasting(false);
        };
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
    }, [active]);

    return lasting;
}

interface LabeledProps {
    name: string;
    /** Where the label appears. */
    side: 'above' | 'below';
    className?: string | undefined;
    disabled?: boolean;
    onClick: () => void;
    children: ReactNode;
}

/** A button without its name written on it: the name is for screen readers and in a label. */
export function Labeled({ name, side, children, ...rest }: LabeledProps) {
    const [hovered, setHovered] = useState(false);
    const [focused, setFocused] = useState(false);
    // Apart, so that Esc on a hovered button does not hide the label of a later focus.
    const byPointer = useLasting(hovered);
    const byKeyboard = useLasting(focused);

    return (
        <Control
            {...rest}
            aria-label={name}
            onPointerEnter={(event: PointerEvent) => {
                setHovered(event.pointerType !== 'touch');
            }}
            onPointerLeave={() => {
                setHovered(false);
            }}
            onFocus={(event) => {
                setFocused(event.currentTarget.matches(':focus-visible'));
            }}
            onBlur={() => {
                setFocused(false);
            }}>
            {children}
            {(byPointer || byKeyboard) && (
                <span className={styles.label} data-side={side} aria-hidden="true">
                    {name}
                </span>
            )}
        </Control>
    );
}
