# Slice 03: words

**Goal:** one command builds the lists of both languages. They are committed, offered by `src/words/`, and reviewed.

**Criteria:** AC-GAME-08. Partial, shown on the screen in slice 05: AC-GAME-03, AC-PT-02, AC-PT-03

**Modules it may change:** `tools/words/`, `src/words/`. In small additions: `package.json` (script `words`), `public/licenses/`, `tests/`, configuration, the documents as below.

**Read:** [ADR 0003](../adr/0003-word-lists.md). [Requirements](../requirements.md): Terms, GAME, PT. [Architecture](../architecture.md): Modules, Flows (daily word), Limits

## Contract

```ts
type Language = 'pt' | 'en';
interface Words {
    acceptedForm(guess: string): string | null; // null: not in the list
    answers: readonly string[]; // in their fixed order
}
loadWords(language: Language): Promise<Words>
```

Words come out in capitals, with composed accents (NFC).

## Building the lists

- Sources: `fserb/pt-br`, commit `93ba2a6` (`lexico`, `conjugações`, `icf`), and `scowl-2020.12.07.tar.gz` from SourceForge (`english`, `american`, `british` `-words`, up to 70, in ISO-8859-1). Downloaded outside the repository, and refused if their SHA-256 changes
- Regular forms added in Portuguese: words of `icf` whose base is in `lexico`. Plurals: `-s`; `-es` after r, s, z; `-ns` from m; `-ões`, `-ães` from `-ão`; `-is` from l. Feminines: `-a` from `-o`, and their plurals. About 350
- By hand, in Portuguese: add the words that belong among the 500 most common of `icf` still refused (`meses`). Remove, from the whole list, what is only a name (`lucas`) or a foreign word in its foreign spelling (`blues`). What is also a Portuguese word or verb form stays (`dance`, from `dançar`), and so does what is adapted (`hotel`). In doubt, it stays
- Most common form: the lowest score in `icf`, then alphabetical order
- English words lose their accents: AC-PT-02 is only for Portuguese
- The page loads plain text, up to 25,000 bytes (gzip) per language, answers included. Portuguese fits only if they are not repeated among the accepted words

## Answers

A file kept by hand for each language, 950 to 1,050 words, following the ADR. An answer may be a less common form (`SABIÁ`): other guesses still show `SABIA`.

1. The implementer chooses them, most common first, then shuffles them once. The tool never reorders them
2. Before the merge, the reviewer checks the English ones, and the user the Portuguese ones and the words removed by hand, in alphabetical order. A refused answer is replaced in its position

## Risky cases

| Case | Result |
|---|---|
| `sabia`, `SÁBIA` | `SABIA`, also when `SABIÁ` is an answer |
| `audio`, `uteis` | `ÁUDIO`, `ÚTEIS` |
| `https`, `paulo`, `lucas`, `blues`, `email` | `null` |
| `maßa`, five letters only before capitals | `null`, and never in a list |
| An answer missing from the sources and additions, or two with one plain form | The tool fails and names it |
| A load fails, then `loadWords` is called again | Rejects, then requests the file again (`fetch`: browsers may remember a failed `import()`) |

## Changes in the documents

- Architecture, Limits: the sizes measured
- ADR 0003: versions, the rules above, and the numbers

## How to verify

- `npm run words` twice: no difference in Git. Implementer and reviewer run it, since CI does not
- `npm run check`, and green CI. Tests on the committed lists: AC-GAME-08, five letters, one entry per plain form, number of words, size, the cases above. The license notices are in `dist/`
- Break on purpose, and a test fails: repeat an answer with another accent, remove an accepted word, swap `SABIA` for `SÁBIA`

## Not in this slice

- Typing, messages, the accented row, and drawing an answer: slices 05 and 08
- Loading again in real browsers: slice 13

## Decisions during the work

-
