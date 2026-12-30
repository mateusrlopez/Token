import { useLayoutEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { flushSync } from 'react-dom';
import type { GameSession } from '../stores/gameSession';
import {
    HOP,
    SHAKE,
    TURN_AWAY,
    TURN_BACK,
    TURN_EVERY,
    WAVE,
    WAVE_EVERY,
    move,
    over,
    useReducedMotion,
} from '../utils/motion';

type Marks = GameSession['keyMarks'];

/** What the page already shows of the game, which `session` knows at once. */
interface Shown {
    /** Which game it is, or null while the words load. */
    id: string | null;
    /** The guesses whose motion is over. */
    guesses: number;
    /** The marks of the keys after those guesses. */
    keyMarks: Marks;
    /** The places of the next guess that already show their result. */
    turned: readonly number[];
    /** What the next guess is doing. The wave is only of a win. */
    step: 'turning' | 'waving' | 'over';
}

/** Everything at rest. */
const still = (id: string | null, guesses: number, keyMarks: Marks): Shown => ({
    id,
    guesses,
    keyMarks,
    turned: [],
    step: 'turning',
});

export interface BoardMotion {
    /** The last guess is still being revealed or celebrated, so the game takes no key. */
    busy: boolean;
    /** The places of the last guess that show their result, or null when all do. */
    turned: readonly number[] | null;
    waving: boolean;
    keyMarks: Marks;
}

const stop = (animations: Animation[]) => {
    for (const animation of animations) {
        animation.cancel();
    }
};

/**
 * Moves the board as an answer to the player, and says how much of the last guess the page shows
 * meanwhile. Only the animations decide when each step ends: held, they release nothing, and
 * cancelled, they release it at once. `board`: the element whose children are the rows. `covered`:
 * the language menu or a dialog that the player opened covers it, which ends what moves.
 */
export function useBoardMotion(
    game: Pick<GameSession, 'id' | 'status' | 'guesses' | 'typed' | 'refusal' | 'keyMarks'>,
    board: RefObject<HTMLElement | null>,
    covered = false
): BoardMotion {
    const { id, status, typed, refusal, keyMarks } = game;
    const reduced = useReducedMotion();
    const stopped = reduced || covered;
    const row = game.guesses.length;
    const [shown, setShown] = useState(() => still(null, 0, {}));

    // One guess more in the game that is shown was just sent. Another game appears still.
    const { step } = shown;
    const sentNow = id === shown.id && row === shown.guesses + 1;
    const busy = sentNow && step !== 'over' && !stopped;
    if (!busy && (id !== shown.id || row !== shown.guesses)) {
        setShown(still(id, row, keyMarks));
    }

    const won = status === 'won';
    const waving = busy && step === 'waving';

    // The reveal, and then the wave. `flushSync`, so that a result appears in the very frame in
    // which its piece is edge-on, and the first key after the end is not lost.
    useLayoutEffect(() => {
        const sent = board.current?.children[row - 1];
        if (!busy || !sent) {
            return;
        }
        const pieces = Array.from(sent.children);
        let wanted = true;
        const after = (animations: Animation[], change: (now: Shown) => Shown) => {
            void over(animations).then(() => {
                if (wanted) {
                    flushSync(() => {
                        setShown(change);
                    });
                }
            });
        };

        const running: Animation[] = [];
        if (waving) {
            running.push(...pieces.map((piece, place) => move(piece, WAVE, place * WAVE_EVERY)));
            after(running, (now) => ({ ...now, step: 'over' }));
        } else {
            // The shake of a refusal, if it still goes on.
            stop(sent.getAnimations());
            for (const [place, piece] of pieces.entries()) {
                const start = place * TURN_EVERY;
                const away = move(piece, TURN_AWAY, start);
                running.push(away, move(piece, TURN_BACK, start + TURN_AWAY.duration));
                after([away], (now) => ({ ...now, turned: [...now.turned, place] }));
            }
            after(running, (now) => ({ ...now, step: won ? 'waving' : 'over' }));
        }
        return () => {
            wanted = false;
            stop(running);
        };
    }, [board, busy, waving, row, won]);

    const before = useRef({ id, row, typed, refusal });
    useLayoutEffect(() => {
        const last = before.current;
        before.current = { id, row, typed, refusal };
        if (id !== last.id) {
            // Another game appears still: what moves is of the one that was here.
            stop(board.current?.getAnimations({ subtree: true }) ?? []);
            return;
        }
        const current = board.current?.children[row];
        if (!current || row !== last.row) {
            return;
        }
        // The place of a deleted letter is still.
        for (let place = typed.length; place < last.typed.length; place++) {
            stop(current.children[place]?.getAnimations() ?? []);
        }
        if (stopped) {
            return;
        }
        for (let place = last.typed.length; place < typed.length; place++) {
            const piece = current.children[place];
            if (piece) {
                move(piece, HOP);
            }
        }
        // Each refusal is a new object.
        if (refusal && refusal !== last.refusal) {
            stop(current.getAnimations());
            move(current, SHAKE);
        }
    }, [board, id, row, typed, refusal, stopped]);

    // A motion going on when the device asks for none, or when something covers the board.
    useLayoutEffect(() => {
        if (stopped) {
            stop(board.current?.getAnimations({ subtree: true }) ?? []);
        }
    }, [board, stopped]);

    return {
        busy,
        turned: busy && !waving ? shown.turned : null,
        waving,
        keyMarks: busy && !waving ? shown.keyMarks : keyMarks,
    };
}
