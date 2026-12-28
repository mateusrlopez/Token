import { useEffect, useRef } from 'react';
import type { MouseEvent } from 'react';
import { Button } from './Button';
import styles from './EndPanel.module.css';

/** A second touch on Enter would land on the button. */
const DEAF_FOR = 500;

interface EndPanelProps {
    /** One text for a win. For a loss, the line above the answer and the answer. */
    title: string | { line: string; answer: string };
    /** The game ended just now: the title takes the focus, and the page shows the whole panel. */
    arriving: boolean;
    playAgain: string;
    onPlayAgain: () => void;
}

export function EndPanel({ title, arriving, playAgain, onPlayAgain }: EndPanelProps) {
    const panel = useRef<HTMLDivElement>(null);
    const heading = useRef<HTMLHeadingElement>(null);
    const answersFrom = useRef(Infinity);
    /** Whether the pointer went down on the button when it already answered. */
    const pressed = useRef(false);

    useEffect(() => {
        answersFrom.current = performance.now() + DEAF_FOR;
    }, []);

    useEffect(() => {
        if (arriving) {
            heading.current?.focus({ preventScroll: true });
            panel.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
        }
    }, [arriving]);

    const answers = () => performance.now() >= answersFrom.current;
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
                {typeof title === 'string' ? (
                    title
                ) : (
                    <>
                        <span className={styles.line}>{title.line}</span>{' '}
                        <span className={styles.answer}>{title.answer}</span>
                    </>
                )}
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
