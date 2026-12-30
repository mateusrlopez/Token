import type { CSSProperties } from 'react';
import type { Texts } from '../../i18n/model/texts';
import { Dialog } from '../../../shared/components/Dialog';
import type { Summary } from '../model/stats';
import styles from './Statistics.module.css';

interface StatisticsProps {
    title: string;
    /** The name of the X. */
    closeName: string;
    summary: Summary;
    /** The mode and the language they are of. */
    slot: string;
    texts: Omit<Texts['statistics'], 'slot'>;
    /** The number of guesses of the game on the screen, whose bar stands out, when it was won. */
    current: number | null;
    onClose: () => void;
}

/** The dialog with the statistics, over the page while it is rendered. */
export function Statistics({
    title,
    closeName,
    summary,
    slot,
    texts,
    current,
    onClose,
}: StatisticsProps) {
    const { wins } = summary;
    const most = Math.max(1, ...wins);
    const numbers = [
        [texts.games, String(summary.games)],
        [texts.won, `${String(summary.won)}%`],
        [texts.streak, String(summary.streak)],
        [texts.best, String(summary.best)],
    ] as const;

    return (
        <Dialog title={title} closeName={closeName} onClose={onClose}>
            <p className={styles.slot}>{slot}</p>
            <dl className={styles.numbers}>
                {numbers.map(([name, number]) => (
                    <div key={name} className={styles.number}>
                        <dt>{name}</dt>
                        <dd>{number}</dd>
                    </div>
                ))}
            </dl>
            <h3 className={styles.title}>{texts.bars}</h3>
            {/* Safari takes a list without marks for plain text, unless it has the role. */}
            <ol role="list" className={styles.bars}>
                {wins.map((games, index) => {
                    const guesses = index + 1;
                    return (
                        <li
                            key={guesses}
                            className={styles.row}
                            aria-current={guesses === current ? 'true' : undefined}>
                            <span className={styles.spoken}>{texts.bar(guesses, games)}</span>
                            <span className={styles.guesses} aria-hidden="true">
                                {guesses}
                            </span>
                            <span
                                className={styles.bar}
                                style={{ '--part': games / most } as CSSProperties}
                            />
                            <span aria-hidden="true">{games}</span>
                        </li>
                    );
                })}
            </ol>
        </Dialog>
    );
}
