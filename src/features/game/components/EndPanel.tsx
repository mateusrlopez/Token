import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import { Button } from '../../../shared/components/Button';
import styles from './EndPanel.module.css';
import { useDeafStart } from '../../../shared/hooks/useDeafStart';

interface PanelButtonOf {
    kind: 'main' | 'secondary';
    text: string;
    onPress: () => void;
}

interface EndPanelProps {
    /** A small line and, under it, what stands out: read aloud, they are one sentence. */
    title: { line: string; large: string };
    /** What stands out is a word, with more space between its letters and for their accents. */
    word?: boolean;
    /**
     * Why it appears. `end`: the game ended just now, so the title takes the focus, the page shows
     * the whole panel, and the buttons ignore touches at first. `opening`: a saved game, so the
     * page only shows the panel. `switch`: the game of another mode or language, so nothing moves.
     */
    reason: 'end' | 'opening' | 'switch';
    /** Under a dialog or the language menu. What the page does for the panel waits until it is not. */
    covered?: boolean;
    /** The time until the next word, or what takes its place. Only in the daily word. */
    note?: string;
    /** One or two, side by side. */
    buttons: readonly PanelButtonOf[];
    /** When it changes, all the buttons are others, also where the text is the same. */
    buttonsId?: string;
}

export function EndPanel({
    title,
    word = false,
    reason,
    covered = false,
    note,
    buttons,
    buttonsId,
}: EndPanelProps) {
    const panel = useRef<HTMLDivElement>(null);
    const heading = useRef<HTMLHeadingElement>(null);
    /** Only once: after another dialog the page and the focus are where they were. */
    const shown = useRef(false);
    /** What had the focus in the panel when something covered it, which will give it back. */
    const held = useRef<Element | null>(null);
    /** The buttons are not the ones that appeared with the panel. */
    const [first] = useState(buttonsId);
    const [changed, setChanged] = useState(false);
    if (buttonsId !== first && !changed) {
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
            <div key={buttonsId} className={styles.buttons}>
                {buttons.map((button) => (
                    <PanelButton
                        key={button.text}
                        {...button}
                        deafStart={reason === 'end' || changed}
                        onFocusLost={focusTitle}
                    />
                ))}
            </div>
        </div>
    );
}

interface PanelButtonProps extends PanelButtonOf {
    /** It took the place of what the player was touching, or appeared where nothing was. */
    deafStart: boolean;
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
