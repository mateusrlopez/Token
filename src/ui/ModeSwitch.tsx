import { useLayoutEffect, useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import { Control } from './Control';
import { Icon } from './Icon';
import { IconButton } from './IconButton';
import { ignorePresses } from './ignorePresses';
import styles from './ModeSwitch.module.css';

interface FlagProps {
    name: string;
    /** The words load. */
    disabled?: boolean;
    /** No press counts, and one not finished is cancelled. It looks as usual. */
    locked?: boolean;
    /** The language menu is open: see IconButton. */
    covered?: boolean;
    /** The game it gives up. When another takes its place, a press is cancelled. */
    board?: string | null;
    onClick: () => void;
}

interface ModeSwitchProps<Mode extends string> {
    options: readonly { mode: Mode; text: string }[];
    selected: Mode;
    onSelect: (mode: Mode) => void;
    /** The button that gives up, only during a game. It takes its room from the switch. */
    flag?: FlagProps | undefined;
}

export function ModeSwitch<Mode extends string>({
    options,
    selected,
    onSelect,
    flag,
}: ModeSwitchProps<Mode>) {
    const both = useRef<HTMLDivElement>(null);
    const now = !flag ? 'gone' : flag.disabled ? 'disabled' : 'there';
    const before = useRef(now);

    useLayoutEffect(() => {
        const last = before.current;
        before.current = now;
        const changesWidth = (last === 'gone') !== (now === 'gone');
        // Not when the words arrive and the game was finished.
        if (changesWidth && last !== 'disabled') {
            // The second touch of a double one would land on another control.
            ignorePresses(both.current, 'begunThere');
        }
    }, [now]);

    return (
        <div ref={both} className={styles.both}>
            <div className={styles.track}>
                {options.map(({ mode, text }) => (
                    <Control
                        key={mode}
                        className={styles.option}
                        aria-pressed={mode === selected}
                        onClick={() => {
                            onSelect(mode);
                        }}>
                        {text}
                    </Control>
                ))}
            </div>
            {flag && <Flag {...flag} />}
        </div>
    );
}

function Flag({ name, disabled, locked = false, covered, board = null, onClick }: FlagProps) {
    /** The press going on, or the last one, began while locked, or for another game. */
    const [cancelled, setCancelled] = useState(false);
    const [last, setLast] = useState({ locked, board });
    if (locked !== last.locked || board !== last.board) {
        setLast({ locked, board });
        setCancelled(true);
    }

    return (
        <IconButton
            name={name}
            disabled={disabled}
            covered={covered}
            ignoresPress={cancelled}
            onPointerDown={() => {
                setCancelled(locked);
            }}
            onClick={(event: MouseEvent) => {
                // A click without a pointer has no detail: it comes from the keyboard.
                if (!locked && !(cancelled && event.detail > 0)) {
                    onClick();
                }
            }}>
            <Icon name="flag" />
        </IconButton>
    );
}
