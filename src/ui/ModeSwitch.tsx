import { Control } from './Control';
import styles from './ModeSwitch.module.css';

interface ModeSwitchProps<Mode extends string> {
    options: readonly { mode: Mode; text: string }[];
    selected: Mode;
    onSelect: (mode: Mode) => void;
}

export function ModeSwitch<Mode extends string>({
    options,
    selected,
    onSelect,
}: ModeSwitchProps<Mode>) {
    return (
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
    );
}
