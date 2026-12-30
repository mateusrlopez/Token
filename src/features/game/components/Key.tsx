import type { ComponentProps } from 'react';
import type { Mark } from '../model/marks';
import { Control } from '../../../shared/components/Control';
import { Icon } from '../../../shared/components/Icon';
import styles from './Key.module.css';

type KeyProps = Pick<
    ComponentProps<'button'>,
    'disabled' | 'onPointerDown' | 'onClick' | 'onContextMenu'
> & {
    /** Releasing it here will act. */
    pressed?: boolean;
};

const wide = [styles.key, styles.wide].join(' ');

export function LetterKey({
    letter,
    mark,
    pressed = false,
    ...rest
}: KeyProps & { letter: string; mark?: Mark | undefined }) {
    return (
        <Control {...rest} data-pressed={pressed} className={styles.key} data-mark={mark}>
            {letter}
        </Control>
    );
}

export function EnterKey({ text, pressed = false, ...rest }: KeyProps & { text: string }) {
    return (
        <Control {...rest} data-pressed={pressed} className={wide}>
            {text}
        </Control>
    );
}

/** Its name is only for screen readers: a label would cover the keys above. */
export function BackspaceKey({ name, pressed = false, ...rest }: KeyProps & { name: string }) {
    return (
        <Control {...rest} data-pressed={pressed} className={wide} aria-label={name}>
            <Icon name="backspace" />
        </Control>
    );
}
