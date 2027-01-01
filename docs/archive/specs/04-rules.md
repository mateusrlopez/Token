# Slice 04: Rules

**Goal:** a whole game can be played by calling functions.

**Criteria:** AC-GAME-03, and the rule, without the screen, of AC-GAME-02 (partial), AC-GAME-06 (partial), AC-GAME-07 (partial) and AC-KEY-03 (partial). The screen is in slice 07.

## Risk

```yaml
risk:
  level: medium
  reasons:
    - "A wrong mark makes the game impossible to solve."
    - "Pure functions, without data or publication, easy to correct."
```

## Scope

**Modules:** `src/game/`, only `model/`.

**Shared files:** none.

**Read:** `docs/requirements.md` (Game, Keyboard), `docs/architecture.md` (Modules, Contract, Tests), `AGENTS.md`.

## Decisions already made

- **Marks:** `correct`, `present` and `absent`.
- **Marking** receives the guess and the answer, both in lowercase, without accents and with 5 letters, and gives 5 marks. Who calls it prepares and checks the words. Only the server calls it, because the page never has the answer.
- **The game** is the list of its guesses, each with its **spelling**, which may have accents because it is what the board shows, and its marks. The answer is not part of it. Won, lost or still open is calculated from the marks, and never kept apart, so that the two cannot disagree. So the page knows the end without knowing the answer.
- **Adding a guess** receives the spelling and the marks that the server sent, and gives a new game, without changing the one received. In a finished game it is a mistake of who calls, and throws an error.
- **Keys:** from the guesses, the best mark of each letter used. A letter not used has none. The keys have no accents, so this function also receives another one, which takes a whole spelling and returns its 5 letters in lowercase, without accents. That one belongs to `words/`, made at the same time, and the tests here use their own.
- The 5 letters and the 6 attempts are defined once in `game/`, for the modules that may use it.

## Risky cases

| Case | Result |
|---|---|
| Answer `abbey`, guess `kebab` | absent, present, correct, present, present |
| Answer `where`, guess `eerie` | present, absent, present, absent, correct |
| Answer `carro`, guess `arara` | present, present, absent, correct, absent |
| The guess is the answer | Five correct, and the game is won |
| The guess has the letters of the answer in other places | Five present, and the game is open |
| No letter in common | Five absent |
| Right at the sixth attempt | Won, not lost |
| Wrong at the sixth attempt | Lost |
| Wrong at the fifth | Open |
| A guess after winning or losing | Error, and the game is as it was |
| A letter is absent in one guess, present in another and correct in a third, in every order | Its key is correct |
| A letter is present and absent in the same guess | Its key is present |
| A letter is correct and absent in the same guess | Its key is correct |
| A guess with the spelling `maçãs`, all correct | The game keeps `maçãs`, and the keys `m`, `a`, `c` and `s` are correct |
| A game without guesses | Open, and no key has a mark |

## How to verify

- `npm run check`.
- One test plays a whole game won and another a whole game lost, only through these functions.
- **Mutation testing:** Stryker, which now has rules to change, at 80% or more, and each change that no test noticed explained in the pull request. By hand: present before correct, a letter counted more times than the answer has it, present letters marked from right to left, the limit in the fifth or seventh attempt, and the last mark of a key in place of the best.
- **Going back:** revert the pull request. Nothing uses these functions yet.

## Not in this slice

- Looking up a word: slice 03. The marks sent by the server: slice 05. Board, keys and messages: slices 06 and 07. Saving: slice 09
