import { useCallback, useState } from 'react';

/**
 * Whether to tell the player that the browser did not save something: from the first time it refuses
 * until dismissed, once per visit. `first`: it refused as the page opened.
 */
export function useSavingRefused(first: boolean) {
    const [refused, setRefused] = useState(first);
    const [dismissed, setDismissed] = useState(false);
    const refuse = useCallback(() => {
        setRefused(true);
    }, []);
    const dismissSavingRefused = useCallback(() => {
        setDismissed(true);
    }, []);
    return { savingRefused: refused && !dismissed, refuse, dismissSavingRefused };
}
