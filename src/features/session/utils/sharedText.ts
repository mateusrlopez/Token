import { TEXTS } from '../../i18n/model/languages';
import type { GameSession } from '../stores/gameSession';

const SYMBOLS = { correct: '🟢', misplaced: '🟡', absent: '⚫' } as const;

/** The result of a finished game, without its letters: docs/design.md, Words. */
export function sharedText({
    language,
    mode,
    status,
    date,
    guesses,
}: Pick<GameSession, 'language' | 'mode' | 'status' | 'date' | 'guesses'>): string {
    const { slot, date: written } = TEXTS[language].shared;
    const attempts = status === 'won' ? String(guesses.length) : 'X';
    const when = date === null ? '' : `, ${written(date)}`;
    return [
        `Token ${attempts}/6, ${slot[mode]}${when}`,
        ...guesses.map((guess) => guess.map(({ mark }) => SYMBOLS[mark]).join('')),
    ].join('\n');
}
