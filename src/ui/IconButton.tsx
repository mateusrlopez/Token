import type { ReactNode } from 'react';
import styles from './IconButton.module.css';
import { Labeled } from './Labeled';

interface IconButtonProps {
    name: string;
    onClick: () => void;
    /** An icon, or up to two letters. */
    children: ReactNode;
}

export function IconButton(props: IconButtonProps) {
    return <Labeled {...props} side="below" className={styles.button} />;
}
