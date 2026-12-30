import { plainForm } from '../../src/features/game/model/plain.ts';

// Checked before the capitals, which would turn "ß" into "SS" and "ſ" into "S".
const FIVE_LETTERS = /^(?:[a-z][\u0300-\u036f]*){5}$/;

function isPlayable(word: string): boolean {
    return FIVE_LETTERS.test(word.normalize('NFD'));
}

export function linesOf(text: string): string[] {
    return text
        .normalize('NFC')
        .split(/\r?\n/)
        .filter((line) => line !== '');
}

/** How a regular form ends, and how the words it can come from end. */
const REGULAR_FORMS: [ending: RegExp, base: string][] = [
    [/s$/, ''],
    [/(?<=[rsz])es$/, ''],
    [/ns$/, 'm'],
    [/ões$/, 'ão'],
    [/ães$/, 'ão'],
    [/is$/, 'l'],
    [/is$/, 'il'],
    [/eis$/, 'il'],
    // These also change the accent: anéis, sóis, meses.
    [/éis$/, 'el'],
    [/óis$/, 'ol'],
    [/eses$/, 'ês'],
    [/as?$/, 'o'],
];

/** Whether a word is a regular plural or feminine of a word of the dictionary. */
export function isRegularForm(word: string, dictionary: ReadonlySet<string>): boolean {
    return REGULAR_FORMS.some(
        ([ending, base]) => ending.test(word) && dictionary.has(word.replace(ending, base))
    );
}

export interface PortugueseSources {
    /** Words of the dictionary. */
    lexico: string[];
    /** Verb forms. */
    conjugations: string[];
    /** Lines "word,score". The lower the score, the more common the word. */
    icf: string[];
    /** Kept by hand. */
    added: string[];
    removed: string[];
}

function scoresOf(icf: string[]): Map<string, number> {
    return new Map(
        icf.map((line) => {
            const comma = line.lastIndexOf(',');
            return [line.slice(0, comma), Number(line.slice(comma + 1))];
        })
    );
}

/** Every accepted spelling, the most common first. */
export function portugueseWords(sources: PortugueseSources): string[] {
    const { lexico, conjugations, icf, added, removed } = sources;
    const dictionary = new Set(lexico);
    const scores = scoresOf(icf);
    const regular = [...scores.keys()].filter(
        (word) => isPlayable(word) && isRegularForm(word, dictionary)
    );
    const words = new Set([...lexico, ...conjugations, ...regular].filter(isPlayable));

    for (const word of added) {
        if (!isPlayable(word) || words.has(word)) {
            throw new Error(`Added by hand, but not five letters or already in the list: ${word}`);
        }
        words.add(word);
    }
    for (const word of removed) {
        if (!words.delete(word)) {
            throw new Error(`Removed by hand, but not in the list: ${word}`);
        }
    }

    const scoreOf = (word: string) => scores.get(word) ?? Number.MAX_VALUE;
    return [...words].sort((a, b) => scoreOf(a) - scoreOf(b) || (a < b ? -1 : 1));
}

/** Every accepted word, without accents, from the files of SCOWL. */
export function englishWords(files: ReadonlyMap<string, Uint8Array>): string[] {
    const latin1 = new TextDecoder('latin1');
    const words = new Set<string>();
    for (const region of ['english', 'american', 'british']) {
        for (const size of [10, 20, 35, 40, 50, 55, 60, 70]) {
            const name = `scowl-2020.12.07/final/${region}-words.${String(size)}`;
            const file = files.get(name);
            if (!file) {
                throw new Error(`SCOWL has no file ${name}`);
            }
            for (const word of linesOf(latin1.decode(file)).filter(isPlayable)) {
                words.add(plainForm(word).toLowerCase());
            }
        }
    }
    return [...words].sort();
}

/**
 * The file the page loads, in capitals: the words that are not answers, an empty line, and the
 * answers in their order. This order and one word per line keep it small enough (gzip). Of the
 * words with one plain form, only the first is kept, and it is not repeated when it is an answer.
 * Throws, naming it, when an answer cannot be used.
 */
export function listFile(words: string[], answers: string[]): string {
    const spellings = new Set(words);
    const answerOf = new Map<string, string>();
    for (const answer of answers) {
        const plain = plainForm(answer);
        const other = answerOf.get(plain);
        if (other !== undefined) {
            throw new Error(`Two answers have the same plain form: ${other} and ${answer}`);
        }
        if (!spellings.has(answer)) {
            throw new Error(`This answer is not in the list: ${answer}`);
        }
        answerOf.set(plain, answer);
    }

    const mostCommon = new Map<string, string>();
    for (const word of words) {
        const plain = plainForm(word);
        if (!mostCommon.has(plain)) {
            mostCommon.set(plain, word);
        }
    }

    const others = [...mostCommon]
        .filter(([plain, word]) => answerOf.get(plain) !== word)
        .map(([, word]) => word)
        .sort();
    return `${others.join('\n')}\n\n${answers.join('\n')}\n`.toUpperCase();
}
