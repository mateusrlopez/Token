import styles from './Button.module.css';
import { Control } from './Control';

interface ButtonProps {
    kind: 'main' | 'secondary';
    text: string;
    onClick: () => void;
}

export function Button({ kind, text, onClick }: ButtonProps) {
    return (
        <Control className={styles.button} data-kind={kind} onClick={onClick}>
            {text}
        </Control>
    );
}
