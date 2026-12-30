import { statusOf } from '../../game/model/game';
import { countDaily, countFree, type Stats } from '../../stats/model/stats';
import {
    readStats,
    writeStats,
    type Language,
    type Mode,
    type SavedGame,
} from '../../storage/model/storage';

/** The statistics of one slot, as this page knows them. */
interface Kept {
    /** The last ones read or counted. */
    stats: Stats | null;
    /**
     * What the browser refused. From then on they are only here, until the page closes. They are
     * written again at each game counted, unless they could not be read: that would erase the ones
     * saved, which nobody knows.
     */
    refused: 'nothing' | 'reading' | 'writing';
}

export interface Records {
    /** The last ones read or counted, or null when there are none. */
    known: (language: Language, mode: Mode) => Stats | null;
    /** Reads those that the browser saved, unless it has already refused. */
    read: (language: Language, mode: Mode) => void;
    /**
     * Counts a finished game, once. Any other is ignored, and so is a free game given up without
     * a guess.
     */
    count: (language: Language, mode: Mode, saved: SavedGame) => void;
}

/** What `saved` adds to the statistics of its slot. The same object when it was already counted. */
function counted(stats: Stats | null, { id, date, game }: SavedGame): Stats {
    const guesses = statusOf(game) === 'won' ? game.guesses.length : null;
    // `storage` gives each slot only the statistics of its mode.
    if (date === undefined) {
        const free = stats && 'last' in stats ? stats : null;
        return countFree(free, id, guesses);
    }
    const daily = stats && 'results' in stats ? stats : null;
    return countDaily(daily, date, guesses);
}

/** The statistics of the four slots. `onRefused`: the browser did not read or save them. */
export function openRecords(onRefused: () => void): Records {
    const records = new Map<string, Kept>();
    const recordOf = (language: Language, mode: Mode): Kept => {
        const slot = `${mode}.${language}`;
        const record = records.get(slot) ?? { stats: null, refused: 'nothing' };
        records.set(slot, record);
        return record;
    };

    const read = (language: Language, mode: Mode) => {
        const record = recordOf(language, mode);
        if (record.refused !== 'nothing') {
            return;
        }
        const { saved, refused } = readStats(language, mode);
        if (refused) {
            record.refused = 'reading';
            onRefused();
        } else {
            record.stats = saved;
        }
    };

    return {
        known: (language, mode) => recordOf(language, mode).stats,
        read,
        count: (language, mode, saved) => {
            const { game } = saved;
            const nothingPlayed = mode === 'free' && game.gaveUp && game.guesses.length === 0;
            if (statusOf(game) === 'playing' || nothingPlayed) {
                return;
            }
            // Another tab may have counted it.
            read(language, mode);
            const record = recordOf(language, mode);
            const stats = counted(record.stats, saved);
            if (stats === record.stats) {
                return;
            }
            record.stats = stats;
            if (record.refused !== 'reading' && !writeStats(language, mode, stats)) {
                record.refused = 'writing';
                onRefused();
            }
        },
    };
}
