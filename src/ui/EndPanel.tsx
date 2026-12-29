import { useLayoutEffect, useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import { Button } from './Button';
import styles from './EndPanel.module.css';
import { useDeafStart } from './useDeafStart';

interface EndPanelProps {
    /** A small line and, under it, what stands out: read aloud, they are one sentence. */
    title: { line: string; large: string };
    /** What stands out is a word, with more space between its letters and for their accents. */
    word?: boolean;
    /**
     * Why it appears. `end`: the game ended just now, so the title takes the focus, the page shows
     * the whole panel, and the button ignores touches at first. `opening`: a saved game, so the
     * page only shows the panel. `switch`: the game of another mode or language, so nothing moves.
     */
    reason: 'end' | 'opening' | 'switch';
    /** Under a dialog or the language menu. What the page does for the panel waits until it is not. */
    covered?: boolean;
    /** The time until the next word, or what takes its place. Only in the daily word. */
    note?: string;
    /** Without one, its room is empty. */
    button: string | null;
    onButton: () => void;
}

export function EndPanel({
    title,
    word = false,
    reason,
    covered = false,
    note,
    button,
    onButton,
}: EndPanelProps) {
    const panel = useRef<HTMLDivElement>(null);
    const heading = useRef<HTMLHeadingElement>(null);
    /** Only once: after another dialog the page and the focus are where they were. */
    const shown = useRef(false);
    /** The button was not there when the panel appeared, or left it for a while. */
    const [waited, setWaited] = useState(false);
    if (button === null && !waited) {
        setWaited(true);
    }

    // Before the browser draws the panel, so that the page is never seen elsewhere.
    useLayoutEffect(() => {
        if (!covered && !shown.current) {
            shown.current = true;
            if (reason === 'end') {
                heading.current?.focus({ preventScroll: true });
            }
            if (reason !== 'switch') {
                panel.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
            }
        }
    }, [reason, covered]);

    return (
        <div ref={panel} className={styles.panel} data-tight={word && note !== undefined}>
            <div>
                <h2 ref={heading} className={styles.title} tabIndex={-1}>
                    <span className={styles.line}>{title.line}</span>{' '}
                    <span className={styles.large} data-word={word}>
                        {title.large}
                    </span>
                </h2>
                {note !== undefined && <p className={styles.note}>{note}</p>}
            </div>
            <div className={styles.place}>
                {button !== null && (
                    <PanelButton
                        text={button}
                        deafStart={reason === 'end' || waited}
                        onPress={onButton}
                    />
                )}
            </div>
        </div>
    );
}

interface PanelButtonProps {
    text: string;
    /** It took the place of what the player was touching, or appeared where nothing was. */
    deafStart: boolean;
    onPress: () => void;
}

function PanelButton({ text, deafStart, onPress }: PanelButtonProps) {
    const answers = useDeafStart(deafStart);
    /** Whether the pointer went down on the button when it already answered. */
    const pressed = useRef(false);

    return (
        <Button
            kind="main"
            text={text}
            onPointerDown={() => {
                pressed.current = answers();
            }}
            onClick={(event: MouseEvent) => {
                // A click without a pointer has no detail: it comes from the keyboard.
                const byPointer = event.detail > 0;
                if (answers() && (pressed.current || !byPointer)) {
                    onPress();
                }
            }}
        />
    );
}
