import { describe, expect, test } from 'vitest';
import { preferredLanguage } from '.';

describe('AC-PREF-02: the language of the browser', () => {
    test.each<[string[], string]>([
        [['fr', 'pt-PT', 'en'], 'pt'],
        [['fr'], 'en'],
        [['en-GB', 'pt'], 'en'],
        [[], 'en'],
        [['PT-br'], 'pt'],
        [['EN-us', 'pt'], 'en'],
        [['pt'], 'pt'],
        // Papiamento and Middle English begin with the same letters.
        [['pap', 'enm', 'pt-BR'], 'pt'],
    ])('%j: %s', (tags, language) => {
        expect(preferredLanguage(tags)).toBe(language);
    });
});
