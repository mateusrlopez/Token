import { describe, expect, it } from 'vitest';
import { isLanguage, languageCodes, languages } from './languages';

describe('languages', () => {
    it('has Portuguese and English, each with the title of its page', () => {
        expect(languageCodes).toEqual(['pt', 'en']);
        expect(languages.pt.texts.pageTitle).toBe('Token: a palavra do dia');
        expect(languages.en.texts.pageTitle).toBe('Token: the word of the day');
    });

    it('knows only its own codes', () => {
        expect(isLanguage('pt')).toBe(true);
        expect(isLanguage('fr')).toBe(false);
        expect(isLanguage('toString')).toBe(false);
    });
});
