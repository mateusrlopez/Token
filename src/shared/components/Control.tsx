import type { ComponentProps } from 'react';
import styles from './Control.module.css';

interface ControlProps extends ComponentProps<'button'> {
    /** For one of a few options: whether it is the current one, which has other colors. */
    chosen?: boolean;
    /**
     * The focus shows only when the last thing the player used was the keyboard, for a button that
     * receives it from a script. It needs `lastInput.ts`.
     */
    outlineAfterKeyboard?: boolean;
}

/** The base of every button of the game: its colors when hovered or pressed, and its focus. */
export function Control({
    className,
    chosen,
    outlineAfterKeyboard = false,
    ...rest
}: ControlProps) {
    const classes = [
        styles.control,
        chosen && styles.chosen,
        outlineAfterKeyboard && styles.outlineAfterKeyboard,
        className,
    ];
    return (
        <button
            type="button"
            aria-pressed={chosen}
            {...rest}
            className={classes.filter(Boolean).join(' ')}
        />
    );
}
