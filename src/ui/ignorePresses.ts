import { DEAF_FOR } from './useDeafStart';

let answersFrom = 0;
/** Whether the last press began too early. */
let ignoring = false;

const OF_A_PRESS = ['pointerdown', 'mousedown', 'click'] as const;

function onPress(event: MouseEvent) {
    if (event.type === 'pointerdown') {
        ignoring = performance.now() < answersFrom;
        document.documentElement.toggleAttribute('data-ignored-press', ignoring);
        if (!ignoring) {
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
 * later. The keyboard is not affected.
 */
export function ignorePresses() {
    answersFrom = performance.now() + DEAF_FOR;
    for (const type of OF_A_PRESS) {
        // On the window and before anything else. Adding the same listener again does nothing.
        window.addEventListener(type, onPress, true);
    }
}
