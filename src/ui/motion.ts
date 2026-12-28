import { useSyncExternalStore } from 'react';

/** The movements of docs/design.md, Motion: their curves, and how long each one takes, in ms. */
interface Movement {
    duration: number;
    keyframes: Keyframe[];
}

export const HOP: Movement = {
    duration: 100,
    keyframes: [
        { transform: 'none', easing: 'ease-out' },
        { transform: 'translateY(-12%)', easing: 'ease-in' },
        { transform: 'none' },
    ],
};

export const SHAKE: Movement = {
    duration: 300,
    keyframes: [0, -6, 6, -5, 4, -2, 0].map((x) => ({ transform: `translateX(${String(x)}px)` })),
};

const angle = (degrees: number) => `perspective(420px) rotateX(${String(degrees)}deg)`;

/** The first half of a turn, until the piece is seen edge-on. Its end is when the result shows. */
export const TURN_AWAY: Movement = {
    duration: 225,
    keyframes: [{ transform: angle(0), easing: 'ease-in' }, { transform: angle(90) }],
};

/** The second half, with the result. */
export const TURN_BACK: Movement = {
    duration: 225,
    keyframes: [{ transform: angle(-90), easing: 'ease-out' }, { transform: angle(0) }],
};

/** From the turn of a piece to the turn of the next one. */
export const TURN_EVERY = 200;

export const WAVE: Movement = {
    duration: 320,
    keyframes: [
        { transform: 'none', easing: 'cubic-bezier(.2, .7, .4, 1)' },
        { transform: 'translateY(-32%)', offset: 0.42, easing: 'cubic-bezier(.6, 0, .8, .4)' },
        { transform: 'none', offset: 0.8, easing: 'ease-out' },
        { transform: 'translateY(-5%)', offset: 0.9, easing: 'ease-in' },
        { transform: 'none' },
    ],
};

/** From the hop of a piece in the wave to the hop of the next one. */
export const WAVE_EVERY = 70;

export const move = (element: Element, { duration, keyframes }: Movement, delay = 0) =>
    element.animate(keyframes, { duration, delay });

/** Resolves when every animation is over: finished, or cancelled by anyone. */
export const over = (animations: Animation[]) =>
    Promise.allSettled(animations.map(({ finished }) => finished));

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)');

function subscribe(onChange: () => void) {
    const query = reducedMotion();
    query.addEventListener('change', onChange);
    return () => {
        query.removeEventListener('change', onChange);
    };
}

/** Whether the device asks for no movement, also when that changes with the page open. */
export const useReducedMotion = () =>
    useSyncExternalStore(subscribe, () => reducedMotion().matches);
