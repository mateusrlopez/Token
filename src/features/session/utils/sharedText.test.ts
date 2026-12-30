import { expect, test } from 'vitest';
import { addGuess, giveUp, startGame, statusOf } from '../../game/model/game';
import { marksOf } from '../../game/model/marks';
import { sharedText } from './sharedText';

const LOSS = ['ÁUDIO', 'MILHO', 'LIMPO', 'LENÇO', 'LINHO', 'LIMBO'];
const LOSS_LINES = [
    '🟡⚫⚫🟡🟢',
    '🟡🟢🟡⚫🟢',
    '🟢🟢🟢⚫🟢',
    '🟢⚫⚫⚫🟢',
    '🟢🟢⚫⚫🟢',
    '🟢🟢🟢⚫🟢',
];
const WON = '🟢🟢🟢🟢🟢';

function shared(
    guesses: string[],
    {
        gaveUp = false,
        language = 'pt',
        date = null,
    }: Partial<Parameters<typeof sharedText>[0]> & {
        gaveUp?: boolean;
    } = {}
) {
    const played = guesses.reduce(addGuess, startGame('LIMÃO'));
    const game = gaveUp ? giveUp(played) : played;
    return sharedText({
        language,
        mode: date === null ? 'free' : 'daily',
        status: statusOf(game),
        date,
        guesses: game.guesses.map((guess) => {
            const letters = Array.from(guess);
            return marksOf(game.answer, guess).map((mark, place) => ({
                letter: letters[place] ?? '',
                mark,
            }));
        }),
    });
}

test.each([
    ['won in 1', ['LIMÃO'], false, '1/6', [WON]],
    ['won in 6', [...LOSS.slice(0, 5), 'LIMÃO'], false, '6/6', [...LOSS_LINES.slice(0, 5), WON]],
    ['lost', LOSS, false, 'X/6', LOSS_LINES],
    ['given up after 2', LOSS.slice(0, 2), true, 'X/6', LOSS_LINES.slice(0, 2)],
])('AC-SHARE-01: %s', (_, guesses, gaveUp, result, lines) => {
    const free = [`Token ${result}, jogo livre em português`, ...lines].join('\n');
    expect(shared(guesses, { gaveUp })).toBe(free);
    const daily = [`Token ${result}, daily word in English, Jan 5, 2027`, ...lines].join('\n');
    expect(shared(guesses, { gaveUp, language: 'en', date: '2027-01-05' })).toBe(daily);
});

test('AC-SHARE-01: the twelve months in English', () => {
    const dates = Array.from({ length: 12 }, (_, month) => {
        const date = `2027-${String(month + 1).padStart(2, '0')}-09`;
        const [first = ''] = shared(['LIMÃO'], { date, language: 'en' }).split('\n');
        return first.replace('Token 1/6, daily word in English, ', '');
    });
    expect(dates).toEqual([
        'Jan 9, 2027',
        'Feb 9, 2027',
        'Mar 9, 2027',
        'Apr 9, 2027',
        'May 9, 2027',
        'Jun 9, 2027',
        'Jul 9, 2027',
        'Aug 9, 2027',
        'Sep 9, 2027',
        'Oct 9, 2027',
        'Nov 9, 2027',
        'Dec 9, 2027',
    ]);
});

test.each([
    ['2027-01-05', '05/01/2027', 'Jan 5, 2027'],
    ['2026-12-29', '29/12/2026', 'Dec 29, 2026'],
    ['2028-02-29', '29/02/2028', 'Feb 29, 2028'],
])('AC-SHARE-01: the date %s in both languages', (date, inPortuguese, inEnglish) => {
    const [first] = shared(['LIMÃO'], { date }).split('\n');
    expect(first).toBe(`Token 1/6, palavra do dia em português, ${inPortuguese}`);
    const [other] = shared(['LIMÃO'], { date, language: 'en' }).split('\n');
    expect(other).toBe(`Token 1/6, daily word in English, ${inEnglish}`);
});
