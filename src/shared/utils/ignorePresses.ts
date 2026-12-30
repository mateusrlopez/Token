import { DEAF_FOR } from '../hooks/useDeafStart';

/** Until when the whole page ignores presses, and until when each place that does it alone. */
let pageFrom = 0;
const placesFrom = new Map<Element, number>();
/** Whether the press going on, or the last one, is ignored. */
let ignoring = false;
/** Where it began. Kept, because what was pressed may leave the page before the release. */
let begunIn: readonly EventTarget[] = [];

window.addEventListener(
    'pointerdown',
    (event) => {
        begunIn = event.composedPath();
    },
    true
);

function setIgnoring(now: boolean) {
    ignoring = now;
    // Read by the look of a pressed control.
    document.documentElement.toggleAttribute('data-ignored-press', now);
}

const OF_A_PRESS = ['pointerdown', 'mousedown', 'click'] as const;

/** Decides whether the press that begins is ignored, and stops listening when no other can be. */
function onBegin(target: EventTarget | null) {
    const now = performance.now();
    for (const [place, from] of placesFrom) {
        if (now >= from) {
            placesFrom.delete(place);
        }
    }
    const early = now < pageFrom;
    const inPlace = (place: Element) => target instanceof Node && place.contains(target);
    setIgnoring(early || Array.from(placesFrom.keys()).some(inPlace));
    if (!early && placesFrom.size === 0) {
        for (const type of OF_A_PRESS) {
            window.removeEventListener(type, onPress, true);
        }
    }
}

function onPress(event: MouseEvent) {
    if (event.type === 'pointerdown') {
        onBegin(event.target);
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
 * `only`: the presses ignored are those begun in this element, which never shortens the time of the
 * whole page. `goingOn`: the press going on is ignored wherever it began, or only if it was there.
 */
export function ignorePresses(
    only: Element | null = null,
    goingOn: 'anywhere' | 'begunThere' = 'anywhere'
) {
    const from = performance.now() + DEAF_FOR;
    if (only) {
        placesFrom.set(only, from);
    } else {
        pageFrom = from;
    }
    setIgnoring(ignoring || goingOn === 'anywhere' || (only !== null && begunIn.includes(only)));
    for (const type of OF_A_PRESS) {
        // On the window and before anything else. Adding the same listener again does nothing.
        window.addEventListener(type, onPress, true);
    }
}
