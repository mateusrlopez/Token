import { DEAF_FOR } from './useDeafStart';

let answersFrom = 0;
/** Where presses are ignored, or null for the whole page. */
let place: Element | null = null;
/** Whether the press going on, or the last one, began too early. */
let ignoring = false;

function setIgnoring(now: boolean) {
    ignoring = now;
    // Read by the look of a pressed control.
    document.documentElement.toggleAttribute('data-ignored-press', now);
}

const OF_A_PRESS = ['pointerdown', 'mousedown', 'click'] as const;

function onPress(event: MouseEvent) {
    if (event.type === 'pointerdown') {
        const early = performance.now() < answersFrom;
        setIgnoring(early && (!place || place.contains(event.target as Node)));
        if (!early) {
            for (const type of OF_A_PRESS) {
                window.removeEventListener(type, onPress, true);
            }
        }
    }
    // A click without a pointer has no detail: it comes from the keyboard.
    if (ignoring && (event.type !== 'click' || event.detail > 0)) {
        event.stopImmediatePropagation();
        if (event.type !== 'pointerdown') {
            // The focus stays where it is.
            event.preventDefault();
        }
    }
}

/**
 * From now on, for 500 ms, the whole page ignores touches and clicks, looking as usual: the second
 * touch of a double one would land on what has just appeared. A press begun then does not count
 * later, and neither does one already going on: browsers send the click of a touch only when the
 * finger leaves, to what is under it by then. The keyboard is not affected.
 *
 * `only`: the presses ignored are those begun in this element, and the one going on.
 */
export function ignorePresses(only: Element | null = null) {
    place = only;
    answersFrom = performance.now() + DEAF_FOR;
    setIgnoring(true);
    for (const type of OF_A_PRESS) {
        // On the window and before anything else. Adding the same listener again does nothing.
        window.addEventListener(type, onPress, true);
    }
}
