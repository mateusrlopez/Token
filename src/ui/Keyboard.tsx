import type { Mark } from '../game';
import { BackspaceKey, EnterKey, LetterKey } from './Key';
import styles from './Keyboard.module.css';
import { useKeyPresses } from './useKeyPresses';

interface KeyboardProps {
    /** The mark of each letter already used, by its capital letter. */
    marks: Readonly<Partial<Record<string, Mark>>>;
    /** The text of Enter, and the name of Backspace, which shows an icon. */
    texts: { enter: string; backspace: string };
    /** While the words load, the keyboard does not answer. */
    loading: boolean;
    /** It took the place of "Jogar de novo" just now, so it ignores touches at first. */
    deafStart?: boolean;
    /** Receives a capital letter, `enter` or `backspace`. */
    onKey: (key: string) => void;
}

export function Keyboard({ marks, texts, loading, deafStart = false, onKey }: KeyboardProps) {
    const propsOf = useKeyPresses(loading, deafStart, onKey);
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
                <BackspaceKey name={texts.backspace} {...propsOf('backspace')} />
            </div>
        </div>
    );
}
