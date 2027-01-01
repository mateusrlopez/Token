import { maxAttempts, wordLength, type Mark } from '@/game/model/rules';
import { isLanguage, type Language } from '@/i18n/model/languages';
import { isDay, isDayReply, type DayReply } from './day';

export type Guess = { language: Language; day: string; attempt: number; word: string };

type Marked = { result: 'marked'; marks: readonly Mark[]; word: string; answer?: string };
export type GuessReply = Marked | { result: 'unknown-word' } | ({ result: 'new-day' } & DayReply);

export function isGuess(value: unknown): value is Guess {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;

    return (
        'language' in value &&
        typeof value.language === 'string' &&
        isLanguage(value.language) &&
        'day' in value &&
        isDay(value.day) &&
        'attempt' in value &&
        typeof value.attempt === 'number' &&
        Number.isInteger(value.attempt) &&
        value.attempt >= 1 &&
        value.attempt <= maxAttempts &&
        'word' in value &&
        typeof value.word === 'string' &&
        value.word.length === wordLength &&
        /^[a-z]+$/u.test(value.word)
    );
}

function isSpelling(value: unknown): value is string {
    return typeof value === 'string' && value.length === wordLength && /^\p{Ll}+$/u.test(value);
}

function isMark(value: unknown): value is Mark {
    return value === 'correct' || value === 'present' || value === 'absent';
}

export function isGuessReply(value: unknown): value is GuessReply {
    if (
        typeof value !== 'object' ||
        value === null ||
        Array.isArray(value) ||
        !('result' in value)
    ) {
        return false;
    }

    if (value.result === 'unknown-word') return true;
    if (value.result === 'new-day') return isDayReply(value);
    if (value.result !== 'marked') return false;

    return (
        'marks' in value &&
        Array.isArray(value.marks) &&
        value.marks.length === wordLength &&
        Array.from(value.marks).every(isMark) &&
        'word' in value &&
        isSpelling(value.word) &&
        ('answer' in value
            ? isSpelling(value.answer)
            : !value.marks.every((mark) => mark === 'correct'))
    );
}
