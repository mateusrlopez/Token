import { useCallback, useMemo, useState } from 'react';
import type { RefObject } from 'react';
import { dateOf, secondsLeft } from '../../daily/model/daily';
import { statusOf } from '../../game/model/game';
import { summaryOf, type Stats } from '../../stats/model/stats';
import type { Games, Slot } from './games';
import { shownGame } from './gameSession';
import type { Records } from './records';
import type { Play } from '../model/state';

/** What is on the screen. */
interface Shown extends Slot {
    /** Null while the words load. */
    play: Play | null;
    nextWordIn: number | null;
    stats: Stats | null;
    /** The current date, in Brasília. */
    today: string;
}

function nextWordOf(play: Play | null): number | null {
    const ended = play?.date !== undefined && statusOf(play.game) !== 'playing';
    return ended ? secondsLeft(Date.now(), play.date) : null;
}

const isSame = (one: Shown, other: Shown) =>
    one.language === other.language &&
    one.mode === other.mode &&
    one.play === other.play &&
    one.nextWordIn === other.nextWordIn &&
    one.stats === other.stats &&
    one.today === other.today;

/**
 * The game and the statistics on the screen, which follow those of `slot` only when `show` is
 * called. `first`: the slot with which the page opens.
 */
export function useShown(first: Slot, slot: RefObject<Slot>, games: Games, records: Records) {
    const [shown, setShown] = useState<Shown>(() => ({
        ...first,
        play: null,
        nextWordIn: null,
        stats: null,
        today: dateOf(Date.now()),
    }));
    const show = useCallback(() => {
        const { language, mode } = slot.current;
        const play = games.known(slot.current);
        const now = {
            language,
            mode,
            play,
            nextWordIn: nextWordOf(play),
            stats: records.known(language, mode),
            today: dateOf(Date.now()),
        };
        setShown((before) => (isSame(before, now) ? before : now));
    }, [slot, games, records]);

    const { language, mode, play, nextWordIn, stats, today } = shown;
    // A daily game that can still be finished does not end the streak, whatever its date.
    const openDate = play && statusOf(play.game) === 'playing' ? (play.date ?? null) : null;
    const statistics = useMemo(() => summaryOf(stats, today, openDate), [stats, today, openDate]);
    const onScreen = {
        ...shownGame(play),
        language,
        mode,
        nextWordIn,
        ofPastDate: openDate !== null && openDate !== today,
        statistics,
    };
    return { onScreen, show };
}
