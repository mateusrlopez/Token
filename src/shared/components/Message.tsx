import { Control } from './Control';
import { Icon } from './Icon';
import type { IconName } from './Icon';
import styles from './Message.module.css';

interface MessageProps {
    icon?: Extract<IconName, 'attention' | 'check'>;
    text: string;
    onClose: () => void;
}

/** Touching it closes it. Tab does not reach it, because it leaves by itself. */
export function Message({ icon = 'attention', text, onClose }: MessageProps) {
    return (
        <Control className={styles.message} tabIndex={-1} onClick={onClose}>
            <Icon name={icon} />
            {text}
        </Control>
    );
}
