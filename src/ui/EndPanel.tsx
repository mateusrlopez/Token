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
    /**
     * The game ended just now, and not in an earlier visit: the title takes the focus, the page
     * shows the whole panel, and the button ignores touches at first.
     */
    arriving: boolean;
    /** A dialog is over it, so the focus and the page wait. */
    covered?: boolean;
    playAgain: string;
    onPlayAgain: () => void;
}

export function EndPanel({
    title,
    word = false,
    arriving,
    covered = false,
    playAgain,
    onPlayAgain,
}: EndPanelProps) {
    const panel = useRef<HTMLDivElement>(null);
    const heading = useRef<HTMLHeadingElement>(null);
    const answers = useDeafStart(arriving);
    /** Whether the pointer went down on the button when it already answered. */
    const pressed = useRef(false);
    /** Only once: after another dialog the focus is where it was. */
    const arrived = useRef(!arriving);

    useEffect(() => {
        if (!covered && !arrived.current) {
            arrived.current = true;
            heading.current?.focus({ preventScroll: true });
            panel.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
        }
    }, [covered]);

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
