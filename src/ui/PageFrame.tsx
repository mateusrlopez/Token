import type { ReactNode } from 'react';
import styles from './PageFrame.module.css';

interface PageFrameProps {
    /** The name of the game. */
    name: string;
    /** The icon buttons at the top. */
    actions: ReactNode;
    modes: ReactNode;
    board: ReactNode;
    /** The keyboard, or what takes its place. */
    keyboard: ReactNode;
}

/** The places of the page. It also decides the size of the pieces, so that everything fits. */
export function PageFrame({ name, actions, modes, board, keyboard }: PageFrameProps) {
    return (
        <div className={styles.frame}>
            <header className={styles.header}>
                <h1 className={styles.name}>{name}</h1>
                <div className={styles.actions}>{actions}</div>
                <div className={styles.modes}>{modes}</div>
            </header>
            <main className={styles.main}>
                <div className={styles.board}>{board}</div>
                <div>{keyboard}</div>
            </main>
        </div>
    );
}
