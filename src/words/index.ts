import { plainForm } from '../game/plain';
import en from './en.txt?url';
import pt from './pt.txt?url';

export type Language = 'pt' | 'en';

/** The words of a language, in capitals, with composed accents (NFC). */
export interface Words {
    /** The form in which the guess is shown, or null when it is not in the list. */
    acceptedForm(guess: string): string | null;
    /** In their fixed order. */
    readonly answers: readonly string[];
}

const FILES: Record<Language, string> = { pt, en };

// Checked before the capitals, which would turn "ß" into "SS" and "ſ" into "S".
const FIVE_LETTERS = /^(?:[A-Za-z][\u0300-\u036f]*){5}$/;

/** Rejects when the list does not load. The next call requests it again. */
export async function loadWords(language: Language): Promise<Words> {
    // Not import(), whose failure a browser may remember.
    const response = await fetch(FILES[language]);
    if (!response.ok) {
        throw new Error(`The words did not load: status ${String(response.status)}`);
    }
    // Written by tools/words: the other words, an empty line, and the answers.
    const [others = [], answers = []] = (await response.text())
        .trim()
        .split('\n\n')
        .map((part) => part.split('\n'));

    // The other words come last: when one has the plain form of an answer, it is more common.
    const forms = new Map([...answers, ...others].map((word) => [plainForm(word), word]));

    return {
        acceptedForm: (guess) =>
            FIVE_LETTERS.test(guess.normalize('NFD'))
                ? (forms.get(plainForm(guess)) ?? null)
                : null,
        answers,
    };
}
