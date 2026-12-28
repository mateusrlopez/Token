import type { ComponentProps } from 'react';
import styles from './Control.module.css';

/** The base of every button of the game: its colors when hovered or pressed, and its focus. */
export function Control({ className, ...rest }: ComponentProps<'button'>) {
    return (
        <button
            type="button"
            {...rest}
            className={[styles.control, className].filter(Boolean).join(' ')}
        />
    );
}
