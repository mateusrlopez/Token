import { useCallback, useRef, useState } from 'react';
import { writeChoices, type Choices, type Theme } from '../../storage/model/storage';

/** What the player chose, saved at each choice. `saved`: what was read as the page opened. */
export function useChoices(saved: Choices | null, onRefused: () => void) {
    const choices = useRef<Choices>(saved ?? {});
    const [theme, setTheme] = useState(saved?.theme ?? null);

    const choose = useCallback(
        (chosen: Choices) => {
            choices.current = { ...choices.current, ...chosen };
            if (!writeChoices(choices.current)) {
                onRefused();
            }
        },
        [onRefused]
    );
    const chooseTheme = useCallback(
        (chosen: Theme) => {
            setTheme(chosen);
            choose({ theme: chosen });
        },
        [choose]
    );
    return { choose, theme, chooseTheme };
}
