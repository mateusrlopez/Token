import type { Mark } from '../game';
import styles from './Piece.module.css';

export type PieceContent = { state: 'empty' } | { state: 'typed' | Mark; letter: string };

export function Piece(content: PieceContent) {
    return (
        <div className={styles.piece} data-state={content.state}>
            {content.state !== 'empty' && content.letter}
        </div>
    );
}
