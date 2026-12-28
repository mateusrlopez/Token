import type { Mark } from '../game';
import { BackspaceKey, EnterKey, LetterKey } from './Key';
import styles from './Keyboard.module.css';

interface KeyboardProps {
    /** The mark of each letter already used, by its capital letter. */
    marks: Readonly<Partial<Record<string, Mark>>>;
    /** The text of Enter, and the name of Backspace, which shows an icon. */
    texts: { enter: string; backspace: string };
    /** While the words load, the keyboard does not answer. */
    loading: boolean;
    /** Receives a capital letter, `enter` or `backspace`. */
    onKey: (key: string) => void;
}

export function Keyboard({ marks, texts, loading, onKey }: KeyboardProps) {
    const propsOf = (key: string) => ({
        disabled: loading,
        onClick: () => {
            onKey(key);
        },
    });
    const letters = (row: string) =>
        Array.from(row, (letter) => (
            <LetterKey key={letter} letter={letter} mark={marks[letter]} {...propsOf(letter)} />
        ));

    return (
        <div className={styles.keyboard} data-loading={loading}>
            <div className={styles.row}>{letters('QWERTYUIOP')}</div>
            <div className={styles.row}>{letters('ASDFGHJKL')}</div>
            <div className={styles.row}>
                <EnterKey text={texts.enter} {...propsOf('enter')} />
                {letters('ZXCVBNM')}
                {/* A disabled button may miss the pointer leaving, so its label starts again. */}
                <BackspaceKey
                    key={loading ? 'loading' : 'ready'}
                    name={texts.backspace}
                    {...propsOf('backspace')}
                />
            </div>
        </div>
    );
}
