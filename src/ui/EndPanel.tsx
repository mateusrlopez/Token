import { useCallback, useLayoutEffect, useRef, useState } from 'react';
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
    /** One of the other kind, in its place, is another button. */
    button: { kind: 'main' | 'secondary'; text: string };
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
    /** What had the focus in the panel when something covered it, which will give it back. */
    const held = useRef<Element | null>(null);
    /** The button is not the one that appeared with the panel. */
    const [first] = useState(button.kind);
    const [changed, setChanged] = useState(false);
    if (button.kind !== first && !changed) {
        setChanged(true);
    }
    const focusTitle = useCallback(() => {
        heading.current?.focus({ preventScroll: true });
    }, []);

    // Before the browser draws the panel, so that the page is never seen elsewhere.
    useLayoutEffect(() => {
        if (covered) {
            // The dialog comes later in the page, so it has not taken the focus yet.
            const focused = document.activeElement;
            held.current = panel.current?.contains(focused) ? focused : null;
            return;
        }
        if (held.current && !held.current.isConnected) {
            // The focus has nowhere to return to.
            focusTitle();
        }
        held.current = null;
        if (!shown.current) {
            shown.current = true;
            if (reason === 'end') {
                focusTitle();
            }
            if (reason !== 'switch') {
                panel.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
            }
        }
    }, [reason, covered, focusTitle]);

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
            <PanelButton
                key={button.kind}
                {...button}
                deafStart={reason === 'end' || changed}
                onPress={onButton}
                onFocusLost={focusTitle}
            />
        </div>
    );
}

interface PanelButtonProps {
    kind: 'main' | 'secondary';
    text: string;
    /** It took the place of what the player was touching, or appeared where nothing was. */
    deafStart: boolean;
    onPress: () => void;
    /** It leaves with the focus. */
    onFocusLost: () => void;
}

function PanelButton({ kind, text, deafStart, onPress, onFocusLost }: PanelButtonProps) {
    const button = useRef<HTMLButtonElement>(null);
    const answers = useDeafStart(deafStart);
    /** Whether the pointer went down on the button when it already answered. */
    const pressed = useRef(false);

    useLayoutEffect(() => {
        const element = button.current;
        return () => {
            // It is still on the page.
            if (element === document.activeElement) {
                onFocusLost();
            }
        };
    }, [onFocusLost]);

    return (
        <Button
            ref={button}
            kind={kind}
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
