import type { Texts } from '../../i18n/model/texts';
import { Dialog } from '../../../shared/components/Dialog';
import styles from './Help.module.css';
import { Piece } from './Piece';

const MARKS = ['correct', 'misplaced', 'absent'] as const;

interface HelpProps {
    title: string;
    /** The name of the X. */
    closeName: string;
    texts: Texts['help'];
    onClose: () => void;
}

/** The dialog with the rules, over the page while it is rendered. */
export function Help({ title, closeName, texts, onClose }: HelpProps) {
    const { goal, example, marks, rules } = texts;
    const markOf = (letter: string) =>
        MARKS.find((mark) => marks[mark].letters.includes(letter)) ?? 'absent';

    return (
        <Dialog title={title} closeName={closeName} onClose={onClose}>
            <div className={styles.help}>
                <p>{goal}</p>
                {/* Read as one word. What it shows is in the sentences. */}
                <div className={styles.example} role="img" aria-label={example}>
                    {Array.from(example, (letter) => (
                        <Piece key={letter} state={markOf(letter)} letter={letter} />
                    ))}
                </div>
                {/* Safari takes a list without marks for plain text, unless it has the role. */}
                <ul role="list" className={styles.marks}>
                    {MARKS.map((mark) => (
                        <li key={mark} className={styles.mark}>
                            <div className={styles.piece} aria-hidden="true">
                                <Piece state={mark} letter={marks[mark].letters.charAt(0)} />
                            </div>
                            <span>{marks[mark].text}</span>
                        </li>
                    ))}
                </ul>
                {rules.map((rule) => (
                    <p key={rule}>{rule}</p>
                ))}
            </div>
        </Dialog>
    );
}
