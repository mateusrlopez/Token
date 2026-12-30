// This file imports nothing: the word lists and the tool that builds them use it alone.

// Checked before the capitals, which would turn "ß" into "SS" and "ſ" into "S".
const FIVE_LETTERS = /^(?:[A-Za-z][\u0300-\u036f]*){5}$/;

/** Whether the word has five letters from A to Z, in either case, with or without accents. */
export function isFiveLetters(word: string): boolean {
    return FIVE_LETTERS.test(word.normalize('NFD'));
}

const ACCENTS_AND_CEDILLAS = /[\u0300-\u036f]/g;

/** The word in capitals, without accents, with Ç as C. Anything else stays as it is. */
export function plainForm(word: string): string {
    return word.normalize('NFD').replace(ACCENTS_AND_CEDILLAS, '').normalize('NFC').toUpperCase();
}
