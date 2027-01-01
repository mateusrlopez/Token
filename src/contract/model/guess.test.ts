import { expect, test } from 'vitest';
import { isGuessReply } from './guess';

const correct = Array.from({ length: 5 }, () => 'correct');
const marked = { result: 'marked', marks: correct, word: 'metro', answer: 'metrô' };

test('AC-FAIR-01 accepts the three reply forms and ignores extra fields', () => {
    expect(isGuessReply({ ...marked, extra: true })).toBe(true);
    expect(isGuessReply({ result: 'marked', marks: Array(5).fill('absent'), word: 'coçar' })).toBe(
        true
    );
    expect(isGuessReply({ result: 'unknown-word', extra: true })).toBe(true);
    expect(isGuessReply({ result: 'new-day', day: '2024-02-29', msToNextDay: 1 })).toBe(true);
});

test.each([
    { result: 'marked', marks: correct, word: 'metro' },
    { ...marked, marks: correct.slice(1) },
    { ...marked, marks: [...correct, 'correct'] },
    { ...marked, marks: ['other', ...correct.slice(1)] },
    { ...marked, marks: Array(5) },
    { ...marked, word: 'ab12ç' },
    { ...marked, answer: null },
    { result: 'other' },
    { result: 'new-day', day: '2026-04-31', msToNextDay: 1 },
    { result: 'new-day', day: '2026-04-30', msToNextDay: 0 },
])('AC-FAIR-01 rejects malformed reply %#', (value) => {
    expect(isGuessReply(value)).toBe(false);
});
