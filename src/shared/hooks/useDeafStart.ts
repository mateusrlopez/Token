import { useCallback, useLayoutEffect, useRef } from 'react';

/** The second touch of a double one would land on what has just appeared. */
export const DEAF_FOR = 500;

/**
 * What appears in the place of what was touched ignores touches and clicks at first. Returns
 * whether it already answers.
 */
export function useDeafStart(deaf: boolean): () => boolean {
    const answersFrom = useRef(deaf ? Infinity : 0);

    // As it appears: React may run other effects a moment later.
    useLayoutEffect(() => {
        answersFrom.current = deaf ? performance.now() + DEAF_FOR : 0;
    }, [deaf]);

    return useCallback(() => performance.now() >= answersFrom.current, []);
}
