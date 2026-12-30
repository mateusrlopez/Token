import { useEffect } from 'react';
import { flushSync } from 'react-dom';

/**
 * While `daily`, calls `update` at the start of each second, and when the page becomes visible: the
 * date may change with the daily word on the screen. `flushSync`, so that a press going on is
 * cancelled before anything else can finish it on the new board.
 */
export function useDateChange(daily: boolean, update: () => void) {
    useEffect(() => {
        if (!daily) {
            return;
        }
        const updateNow = () => {
            flushSync(update);
        };
        let timer: ReturnType<typeof setTimeout>;
        const wait = () => {
            // Until the next second begins, so that the time left skips none.
            timer = setTimeout(
                () => {
                    updateNow();
                    wait();
                },
                1000 - (Date.now() % 1000)
            );
        };
        const onVisibilityChange = () => {
            if (document.visibilityState === 'visible') {
                updateNow();
            }
        };
        wait();
        document.addEventListener('visibilitychange', onVisibilityChange);
        return () => {
            clearTimeout(timer);
            document.removeEventListener('visibilitychange', onVisibilityChange);
        };
    }, [daily, update]);
}
