import { positionOf } from '../../daily/model/daily';
import { statusOf } from '../../game/model/game';
import { readGame, writeGame, type Language, type Mode } from '../../storage/model/storage';
import type { Words } from '../../words/model/words';
import type { Records } from './records';
import { canBePlayed, draw, newGame, reduce, type Action, type Play } from '../model/state';

/** Each language has its own game in each mode. */
export interface Slot {
    language: Language;
    mode: Mode;
}

export interface Games {
    /** Null until it is first shown with its words. */
    known: (slot: Slot) => Play | null;
    /**
     * Saves the game as soon as it changes, and then counts it if it ended, so before anything
     * moves on the screen.
     */
    act: (slot: Slot, action: Action) => void;
    /** Another free game, or the daily word of `today`. */
    startNew: (slot: Slot, words: Words, today: string) => void;
    /**
     * Compares the game of the slot, which is on the screen, with the current date: the first time
     * it is shown, opens the one saved, or a new one, and later moves an unfinished daily board
     * without guesses to the word of today. Returns whether another game took its place. `words`:
     * null while they are not here, and then nothing changes.
     */
    update: (slot: Slot, words: Words | null, today: string) => boolean;
}

/** Whether the game stays on the screen on this date. */
const stays = ({ date, game }: Play, mode: Mode, today: string) =>
    mode === 'free' || date === today || game.guesses.length > 0 || statusOf(game) !== 'playing';

/** The games already shown since the page loaded. `onRefused`: the browser did not read or save one. */
export function openGames(records: Records, onRefused: () => void): Games {
    const plays: Record<Language, Record<Mode, Play | null>> = {
        pt: { daily: null, free: null },
        en: { daily: null, free: null },
    };
    const known = ({ language, mode }: Slot) => plays[language][mode];
    /** Returns whether the game itself changed, and not only what surrounds it. */
    const change = (slot: Slot, action: Action): boolean => {
        const before = known(slot);
        const after = reduce(before, action);
        plays[slot.language][slot.mode] = after;
        return after?.game !== before?.game;
    };

    const act = (slot: Slot, action: Action) => {
        const { language, mode } = slot;
        const changed = change(slot, action);
        const play = known(slot);
        if (play && changed) {
            if (!writeGame(language, mode, play)) {
                onRefused();
            }
            records.count(language, mode, play);
        }
    };

    const startNew = (slot: Slot, words: Words, today: string) => {
        const { answers } = words;
        const position = positionOf(today, answers.length);
        const saved =
            slot.mode === 'daily'
                ? newGame(answers[position] ?? '', today)
                : newGame(draw(answers, position));
        act(slot, { type: 'start', words, saved });
    };

    /** Opens the game that the browser saved, unless there is none for this date. */
    const openSaved = (slot: Slot, words: Words, today: string): boolean => {
        const { language, mode } = slot;
        const { saved, refused } = readGame(language, mode);
        if (refused) {
            onRefused();
        }
        if (!saved || !canBePlayed(saved.game)) {
            return false;
        }
        // Its end may have been saved without being counted, also on an earlier date.
        records.count(language, mode, saved);
        if (mode === 'daily' && saved.date !== today) {
            return false;
        }
        change(slot, { type: 'start', words, saved });
        return true;
    };

    return {
        known,
        act,
        startNew,
        update: (slot, words, today) => {
            const play = known(slot);
            if (!words || (play && stays(play, slot.mode, today))) {
                return false;
            }
            if (play || !openSaved(slot, words, today)) {
                startNew(slot, words, today);
            }
            return true;
        },
    };
}
