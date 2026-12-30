// This file imports nothing: the word lists and the tool that builds them use it alone.

const ACCENTS_AND_CEDILLAS = /[\u0300-\u036f]/g;

/** The word in capitals, without accents, with Ç as C. Anything else stays as it is. */
export function plainForm(word: string): string {
    return word.normalize('NFD').replace(ACCENTS_AND_CEDILLAS, '').normalize('NFC').toUpperCase();
}
