import type { Mark } from '../game';
import { Control } from './Control';
import { Icon } from './Icon';
import styles from './Key.module.css';
import { Labeled } from './Labeled';

interface KeyProps {
    disabled?: boolean;
    onClick: () => void;
}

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

export function BackspaceKey({ name, ...rest }: KeyProps & { name: string }) {
    return (
        <Labeled {...rest} name={name} side="above" className={wide}>
            <Icon name="backspace" />
        </Labeled>
    );
}
