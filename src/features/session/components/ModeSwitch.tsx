import { useLayoutEffect, useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import { Control } from '../../../shared/components/Control';
import { Icon } from '../../../shared/components/Icon';
import { IconButton } from '../../../shared/components/IconButton';
import { ignorePresses } from '../../../shared/utils/ignorePresses';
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
    /**
     * The player has chosen no language since the page opened, so the words that arrive are the
     * first ones.
     */
    opening?: boolean;
}

function stateOf(flag: FlagProps | undefined) {
    if (!flag) {
        return 'gone';
    }
    return flag.disabled ? 'disabled' : 'there';
}

export function ModeSwitch<Mode extends string>({
    options,
    selected,
    onSelect,
    flag,
    opening = false,
}: ModeSwitchProps<Mode>) {
    const both = useRef<HTMLDivElement>(null);
    const now = stateOf(flag);
    const before = useRef(now);

    useLayoutEffect(() => {
        const last = before.current;
        before.current = now;
        const changesWidth = (last === 'gone') !== (now === 'gone');
        // The page opens with a finished game, which takes away the flag of the page without words.
        const opens = opening && last === 'disabled';
        if (changesWidth && !opens) {
            // The second touch of a double one would land on another control.
            ignorePresses(both.current, 'begunThere');
        }
    }, [now, opening]);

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
