import type { ComponentProps } from 'react';
import { Control } from './Control';
import styles from './Button.module.css';

interface ButtonProps extends Pick<
    ComponentProps<typeof Control>,
    'ref' | 'onClick' | 'onPointerDown' | 'outlineAfterKeyboard'
> {
    kind: 'main' | 'secondary';
    text: string;
}

export function Button({ kind, text, ...rest }: ButtonProps) {
    return (
        <Control {...rest} className={styles.button} data-kind={kind}>
            {text}
        </Control>
    );
}
