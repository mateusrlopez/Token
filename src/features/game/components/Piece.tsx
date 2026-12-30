import type { Mark } from '../model/marks';
import styles from './Piece.module.css';

export type PieceContent =
    /** `current`: in the row that receives the letters. */
    { state: 'empty'; current?: boolean } | { state: 'typed' | Mark; letter: string };

export function Piece(content: PieceContent) {
    return (
        <div
            className={styles.piece}
            data-state={content.state}
            data-current={content.state === 'empty' && content.current ? true : undefined}>
            {content.state !== 'empty' && content.letter}
        </div>
    );
}
