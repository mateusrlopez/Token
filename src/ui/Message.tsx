import { Control } from './Control';
import { Icon } from './Icon';
import styles from './Message.module.css';

/** Touching it closes it. Tab does not reach it, because it leaves by itself. */
export function Message({ text, onClose }: { text: string; onClose: () => void }) {
    return (
        <Control className={styles.message} tabIndex={-1} onClick={onClose}>
            <Icon name="attention" />
            {text}
        </Control>
    );
}
