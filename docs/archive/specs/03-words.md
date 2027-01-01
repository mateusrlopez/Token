# Slice 03: Words

**Goal:** the game has its two lists for each language, checked, and finds a word typed without accents.

**Criteria:** AC-LANG-05 (partial: the same letter with and without accents. Typing and the board are in slice 07), AC-LANG-06 (partial: one accepted word and its common spelling. The spelling of the answer is in slices 05 and 07).

## Risk

```yaml
risk:
  level: medium
  reasons:
    - "A wrong list refuses a good word, or gives an answer that cannot be typed."
    - "Nothing is published yet, and a list is easy to correct."
```

## Scope

**Modules:** `src/words/`, `src/daily/`.

**Shared files:** `public/licenses/` and `tests/page/`.

**Read:** `docs/architecture.md` (Modules, Answers, Tests), ADR 0005, `AGENTS.md`.

## Decisions already made

- **Source:** only these files of the commit `3e64e80`, as data: `src/features/words/assets/pt.txt` and `en.txt`, `tools/words/pt-answers.txt` and `en-answers.txt`, `public/licenses/fserb-pt-br.txt` and `scowl.txt`. The rest of it stays closed.
- **Accepted words:** `src/words/data/pt.json` and `en.json`, each with every word of the source, the answers included: in lowercase, one for each group of spellings, in alphabetical order without counting accents. In the source, the answers come after the blank line. Where a group has two spellings, the one before it is the common one.
- **Answers:** one TypeScript file for each language in `src/daily/server/`, with `import 'server-only'`, which a JSON file cannot have. In lowercase, each in its own spelling, in alphabetical order without counting accents, so that the order of the source is not kept. Slice 05 puts them in an edition. A word that the user refuses in the review leaves the answers and stays accepted. The pull request lists it, and the coordinator updates the number in ADR 0005.
- **Functions,** in `words/model/`: one takes every accent and the cedilla off a word, and another finds, in a list that it receives, the common spelling of a word, or nothing. Both accept capitals and return lowercase.
- **No page loads the lists yet.** `words/model/` does not import them, so that in slice 07 the page downloads only the one of its language.
- **Licenses:** the two notices, unchanged, at `/licenses/fserb-pt-br.txt` and `/licenses/scowl.txt`.
- No program to make the lists stays in the repository.

## Risky cases

| Case | Result |
|---|---|
| `coçar`, `COCAR`, `cocar` | Find `coçar` in Portuguese |
| `metrô`, which is an answer | The accepted word is `metro`, and the answer keeps `metrô` |
| `cocar`, `louça`, `metrô`, `ópera` and `sabiá` in the answers | They keep this spelling, and the accepted ones are `coçar`, `louca`, `metro`, `opera` and `sabia` |
| A word that is not in the list, an empty text, or one of 4 or 6 letters | Nothing |
| The accent comes as a separate character | The same as the letter with it |
| Number of accepted words | 8,896 in Portuguese and 6,506 in English |
| Number of answers | 1,033 and 990, less the ones that the user refuses |
| A word in any list does not have 5 letters from `a` to `z` after taking off the accents, has a capital, repeats a group, or has an accent as a separate character | A test fails |
| A list is out of order | A test fails |
| An answer is not accepted | A test fails |
| Something in `src/words/` tells which words are answers | Refused in the review |
| A component uses the answers | `check:code` fails |
| The notices in the built game | Status 200 and the whole text |

## How to verify

- `npm run check`.
- **Against the source:** the reviewer compares each list with the files of the commit, with a throwaway script, letter for letter and accents included, except for capitals and order. The notices are equal byte for byte.
- **Answers, read once:** the reviewer reads the two lists and reports only the doubtful ones: offensive, a name, misspelled, or a word that few people know. The user decides each one before the merge.
- **Mutation testing:** by Stryker in `words/model/`, and by hand in the lists: a word with an accent moved to where the plain order of the codes puts it, one answer replaced in the accepted words by a new word, and one repeated group.
- **Going back:** revert the pull request. Nothing uses the lists yet.

## Not in this slice

- Order of the answers, editions, `POST /api/guess`: slice 05. Typing, downloading the list and the message of a refused word: slice 07
