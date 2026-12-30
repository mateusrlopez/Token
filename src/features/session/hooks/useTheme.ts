import { useLayoutEffect, useSyncExternalStore } from 'react';
import type { Theme } from '../model/choices';

const systemIsDark = () => window.matchMedia('(prefers-color-scheme: dark)');

/** The theme on the screen: the one of `data-theme` on `<html>`, or the one of the system. */
function themeInUse(): Theme {
    const chosen = document.documentElement.dataset.theme;
    if (chosen === 'dark' || chosen === 'light') {
        return chosen;
    }
    return systemIsDark().matches ? 'dark' : 'light';
}

function subscribe(onChange: () => void) {
    const system = systemIsDark();
    const chosen = new MutationObserver(onChange);
    system.addEventListener('change', onChange);
    chosen.observe(document.documentElement, { attributeFilter: ['data-theme'] });
    return () => {
        system.removeEventListener('change', onChange);
        chosen.disconnect();
    };
}

export function useTheme(): Theme {
    return useSyncExternalStore(subscribe, themeInUse);
}

/** Puts the theme the player chose on the page. Until then it follows the system. */
export function useChosenTheme(chosen: Theme | null) {
    useLayoutEffect(() => {
        if (chosen) {
            document.documentElement.dataset.theme = chosen;
        }
    }, [chosen]);
}
