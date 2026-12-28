# Slice 03: words

**Goal:** the lists of both languages are built from their sources by one command, committed, and offered by `src/words/`. The answers were reviewed.

**Criteria:** AC-GAME-08, AC-PT-03. Partial, completed on the screen in slice 05: AC-GAME-03, AC-PT-02

**Modules it may change:** `tools/words/`, `src/words/`. In small additions: `package.json` (script `words`), `public/licenses/`, the documents as below.

**Read:** [ADR 0003](../adr/0003-word-lists.md). [Requirements](../requirements.md): Terms, GAME, PT. [Architecture](../architecture.md): Modules, Flows (daily word), Limits, When something fails

## Contract

```ts
type Language = 'pt' | 'en';
interface Words {
    acceptedForm(guess: string): string | null; // null: not in the list
    answers: readonly string[]; // in their fixed order
}
loadWords(language: Language): Promise<Words>
```

Words come out in capitals, with composed accents (NFC). `acceptedForm` takes any spelling of the plain form, and gives the most common form.

## Decisions already made

- Sources: `fserb/pt-br` at commit `93ba2a6` (`lexico`, `conjugações`, `icf`) and SCOWL 2020.12.07 (`english`, `american` and `british` `-words`, up to 70). The tool downloads them, checks their hash, and leaves them out of Git
- Most common form: the lowest score in `icf`. A tie goes to alphabetical order
- English words lose their accents (`CAFES`): AC-PT-02 is only for Portuguese
- The answers of each language are a file kept by hand in `tools/words/`, already shuffled. The tool checks it and never reorders it
- What the page loads does not repeat the answers among the accepted words. Repeated, Portuguese takes 26 KB, over the limit; otherwise 24 KB
- Offensive words stay accepted as guesses, and are never answers

## Choosing the answers

1. The implementer goes through the candidates, most common first, and applies the ADR, until about 1,000 in each language. Names in lower case (`samoa`), foreign words (`dance`) and verb forms (`leiam`) are in the Portuguese source
2. Another agent reviews the English answers, and the user the Portuguese ones, before the merge

## Risky cases

| Case | Result |
|---|---|
| `sabia`, `SÁBIA` | `SABIA`, the most common |
| `audio` | `ÁUDIO` |
| `meses`, `uteis` | Accepted, from the file kept by hand |
| `https`, `paulo` | `null` |
| A word that does not have five letters A to Z in its plain form, before or after capitals (`maßa`) | Never in a list. As a guess, `null` |
| An answer that is not accepted, or two with one plain form | The tool fails and names it |
| A load fails, and `loadWords` is called again | It rejects, then tries again, in every browser |
| The tool runs twice | The same files |

## Changes in the documents

- Architecture, Limits: the sizes measured
- ADR 0003: the versions of the sources, and the number of words

## How to verify

- `npm run words` leaves no difference in Git
- `npm run check`, and green CI. Tests check the committed lists: AC-GAME-08, five letters, one entry per plain form, and up to 25 KB (gzip) for each language
- The license notices are in `dist/`
- Break on purpose, and a check fails: repeat an answer with another accent, remove an accepted word from the list, choose the least common form

## Not in this slice

- Typing, messages and showing the accented row: slice 05
- Choosing the answer of a date or of a free game: slices 08 and 05
- The screen of a list that did not load: slice 13

## Decisions during the work

-
