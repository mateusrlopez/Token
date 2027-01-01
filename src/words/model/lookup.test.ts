import { expect, test } from 'vitest';
import pt from '../data/pt.json';
import { findWord, withoutAccents } from './lookup';

test('AC-LANG-05 removes accents and cedilla from capitals and decomposed letters', () => {
    expect(withoutAccents('ÁÀÂÃÉÊÍÓÔÕÚÜÇ')).toBe('aaaaeeiooouuc');
    expect(withoutAccents('COC\u0327AR')).toBe('cocar');
});

test.each(['coçar', 'COCAR', 'cocar', 'coc\u0327ar'])(
    'AC-LANG-05 and AC-LANG-06 find the common spelling for %s',
    (word) => {
        expect(findWord(word, pt)).toBe('coçar');
    }
);

test('AC-LANG-06 returns the lowercase spelling from the supplied list', () => {
    expect(findWord('METRÔ', ['METRO'])).toBe('metro');
});

test.each(['zzzzz', '', 'coca', 'cocara'])('AC-LANG-06 refuses %j', (word) => {
    expect(findWord(word, pt)).toBeUndefined();
});
