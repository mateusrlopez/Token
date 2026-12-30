import { plainForm } from '../../game/model/plain';

// Checked before the capitals, which would turn "ß" into "SS", "ſ" into "S" and "ı" into "I".
const LETTER = /^[A-Za-z][\u0300-\u036f]*$/;

/** The letter from A to Z that a character types, or null: `ç` types C, and `ß` types nothing. */
export function letterOf(character: string): string | null {
    return LETTER.test(character.normalize('NFD')) ? plainForm(character) : null;
}
