import { useCallback, useEffect } from 'react';
import type { Refusal } from '../model/state';

const MESSAGE_TIME = 2000;

/**
 * The message over the modes, which leaves by itself: why a guess was refused, or that the result
 * was copied. Each one is a new object, so that the same text again starts its time over.
 * `onDismissRefusal` and `onDismissCopied` have to stay the same: with others, its time starts over
 * each time the page is drawn, and never ends while the page is drawn again before it does.
 */
export function useMessage(
    refusal: Refusal | null,
    copied: object | null,
    onDismissRefusal: () => void,
    onDismissCopied: () => void
) {
    const message = refusal ?? copied;
    const closeMessage = useCallback(() => {
        onDismissRefusal();
        onDismissCopied();
    }, [onDismissRefusal, onDismissCopied]);
    useEffect(() => {
        if (!message) {
            return;
        }
        const timer = setTimeout(closeMessage, MESSAGE_TIME);
        return () => {
            clearTimeout(timer);
        };
    }, [message, closeMessage]);

    /** What it is about, or null when there is none. */
    const says: Refusal['reason'] | 'copied' | null = message && (refusal?.reason ?? 'copied');
    return { says, closeMessage };
}
