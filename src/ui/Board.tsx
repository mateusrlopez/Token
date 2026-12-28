import styles from './Board.module.css';
import { Piece } from './Piece';
import type { PieceContent } from './Piece';

/** Six rows of five pieces. */
export function Board({ rows }: { rows: readonly (readonly PieceContent[])[] }) {
    return (
        <div className={styles.board}>
            {rows.flatMap((row, rowIndex) =>
                row.map((piece, place) => (
                    <Piece key={`${String(rowIndex)}-${String(place)}`} {...piece} />
                ))
            )}
        </div>
    );
}
