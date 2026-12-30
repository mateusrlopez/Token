import type { RefObject } from 'react';
import styles from './Board.module.css';
import { Piece } from './Piece';
import type { PieceContent } from './Piece';

interface BoardProps {
    rows: readonly (readonly PieceContent[])[];
    /** The board, whose children are the rows, to move them. */
    ref?: RefObject<HTMLDivElement | null>;
    /** The row doing the wave of a win. */
    waving?: number | undefined;
}

/** Six rows of five pieces. */
export function Board({ rows, ref, waving }: BoardProps) {
    return (
        <div ref={ref} className={styles.board}>
            {rows.map((row, index) => (
                <div
                    key={index}
                    className={styles.row}
                    data-waving={index === waving ? true : undefined}>
                    {row.map((piece, place) => (
                        <Piece key={place} {...piece} />
                    ))}
                </div>
            ))}
        </div>
    );
}
