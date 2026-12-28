import type { ComponentProps } from 'react';
import type { Mark } from '../game';
import { Control } from './Control';
import { Icon } from './Icon';
import styles from './Key.module.css';

type KeyProps = Pick<
    ComponentProps<'button'>,
    'disabled' | 'onPointerDown' | 'onClick' | 'onContextMenu'
>;

const wide = [styles.key, styles.wide].join(' ');

export function LetterKey({
    letter,
    mark,
    ...rest
}: KeyProps & { letter: string; mark?: Mark | undefined }) {
    return (
        <Control {...rest} className={styles.key} data-mark={mark}>
            {letter}
        </Control>
    );
}

export function EnterKey({ text, ...rest }: KeyProps & { text: string }) {
    return (
        <Control {...rest} className={wide}>
            {text}
        </Control>
    );
}

/** Its name is only for screen readers: a label would cover the keys above. */
export function BackspaceKey({ name, ...rest }: KeyProps & { name: string }) {
    return (
        <Control {...rest} className={wide} aria-label={name}>
            <Icon name="backspace" />
        </Control>
    );
}
