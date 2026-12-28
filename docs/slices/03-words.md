# Slice 03: words

**Goal:** one command builds the lists of both languages. They are committed, offered by `src/words/`, and reviewed.

**Criteria:** AC-GAME-08. Partial, shown on the screen in slice 05: AC-GAME-03, AC-PT-02, AC-PT-03

**Modules it may change:** `tools/words/`, `src/words/`. In small additions: `package.json` (script `words`), `public/licenses/`, `tests/`, configuration, documents.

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

- Sources: `fserb/pt-br`, commit `93ba2a6` (`lexico`, `conjugações`, `icf`), and `scowl-2020.12.07.tar.gz` from SourceForge (`english`, `american`, `british` `-words`, up to 70, in ISO-8859-1, without the words that have capitals). `npm run words` downloads them to a folder outside the repository, and refuses a file whose SHA-256 is not the one committed in the tool
- Regular forms, and two files kept by hand in Portuguese, added and removed: the rules are in the ADR
- Most common form: the lowest score in `icf`, then alphabetical order
- English words lose their accents
- The page loads plain text, up to 25,000 bytes (gzip) per language, answers included. Portuguese fits only if the same spelling is not repeated among the other words. The margin is small, so check the order and the separator

## Answers

A file kept by hand for each language, 950 to 1,050 words, following the ADR. An answer may be a less common form (`SABIÁ`).

1. The implementer chooses them, most common first, and shuffles them once. The tool never reorders them
2. Before the merge, the reviewer checks the English ones, and the user the Portuguese ones and the words added and removed by hand. The PR has these lists in alphabetical order. A refused answer is replaced in its position

## Risky cases

| Case | Result |
|---|---|
| `sabia`, `SÁBIA` | `SABIA`, also when `SABIÁ` is an answer |
| `audio`, `uteis`, `pizza` | `ÁUDIO`, `ÚTEIS`, `PIZZA` |
| `https`, `paulo`, `lucas`, `posts` | `null` |
| `maßa`, `ſabia`: letters that only capitals turn into A to Z | `null`, and never in a list |
| An answer that is not in the final list, removed by hand included, or two with one plain form | The tool fails and names it |
| A load fails, an answer such as 404 included, then `loadWords` is called again | Rejects, then requests the file again (`fetch`: browsers may remember a failed `import()`) |

## Changes in the documents

- Architecture, Limits: the sizes measured
- ADR 0003: versions of the sources, and the numbers

## How to verify

- `npm run words` twice: no difference in Git. Implementer and reviewer run it, since CI does not
- `npm run check`, and green CI. Tests on the committed lists: AC-GAME-08, five letters, one answer and one other word at most per plain form, the exact number of words, size, the cases above. The license notices are in `dist/`
- Break on purpose, and a test fails: repeat an answer with another accent, remove an accepted word, swap `SABIA` for `SÁBIA`

## Not in this slice

- Typing, messages, drawing an answer: slices 05 and 08
- Loading in real browsers, from the build: slice 05. Again after a failure: slice 13

## Decisions during the work

-
