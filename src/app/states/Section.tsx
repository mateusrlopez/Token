import type { ReactNode } from 'react';
import styles from './StatesPage.module.css';

/** A part of the page of states, with its title. */
export function Section({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section aria-label={title}>
            <h2>{title}</h2>
            {children}
        </section>
    );
}

/** One state, with its name under it. */
export function Item({ caption, children }: { caption: string; children: ReactNode }) {
    return (
        <figure className={styles.item}>
            {children}
            <figcaption>{caption}</figcaption>
        </figure>
    );
}
