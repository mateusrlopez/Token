import { useEffect, useRef } from 'react';
import type { MouseEvent } from 'react';
import { Button } from './Button';
import styles from './EndPanel.module.css';
import { useDeafStart } from './useDeafStart';

interface EndPanelProps {
    /** A small line and, under it, what stands out: read aloud, they are one sentence. */
    title: { line: string; large: string };
    /** What stands out is a word, with more space between its letters. */
    word?: boolean;
    /** The game ended just now: the title takes the focus, and the page shows the whole panel. */
    arriving: boolean;
    playAgain: string;
    onPlayAgain: () => void;
}

export function EndPanel({ title, word = false, arriving, playAgain, onPlayAgain }: EndPanelProps) {
    const panel = useRef<HTMLDivElement>(null);
    const heading = useRef<HTMLHeadingElement>(null);
    const answers = useDeafStart(true);
    /** Whether the pointer went down on the button when it already answered. */
    const pressed = useRef(false);

    useEffect(() => {
        if (arriving) {
            heading.current?.focus({ preventScroll: true });
            panel.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
        }
    }, [arriving]);

    const onClick = (event: MouseEvent) => {
        // A click without a pointer has no detail: it comes from the keyboard.
        const byPointer = event.detail > 0;
        if (answers() && (pressed.current || !byPointer)) {
            onPlayAgain();
        }
    };

    return (
        <div ref={panel} className={styles.panel}>
            <h2 ref={heading} className={styles.title} tabIndex={-1}>
                <span className={styles.line}>{title.line}</span>{' '}
                <span className={styles.large} data-word={word}>
                    {title.large}
                </span>
            </h2>
            <Button
                kind="main"
                text={playAgain}
                onPointerDown={() => {
                    pressed.current = answers();
                }}
                onClick={onClick}
            />
        </div>
    );
}
