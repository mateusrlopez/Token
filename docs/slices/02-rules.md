# Slice 02: rules

**Goal:** a whole game can be played by calling functions of `src/game/`, with tests.

**Criteria:** AC-GAME-01, 04, 05. Partial, completed on the screen in slice 05: AC-GAME-06, 07, AC-PT-01. Of AC-PT-03, only the winning guess; slice 03 has the rest

**Modules it may change:** `src/game/`. In small additions: `eslint/`, the architecture as below, row 02 of the plan (status).

**Read:** [requirements](../requirements.md): Terms, GAME, PT, AC-MODE-07. [Architecture](../architecture.md): Modules, Flows (a guess), Saved data

## Contract

```ts
type Mark = 'correct' | 'misplaced' | 'absent';
type Status = 'playing' | 'won' | 'lost';
interface Game { answer: string; guesses: string[]; gaveUp: boolean } // all readonly

startGame(answer): Game
addGuess(game, guess): Game
giveUp(game): Game
statusOf(game): Status
marksOf(answer, guess): Mark[]
bestMarks(game): { [plainLetter]: Mark } // only letters already used
plainForm(word): string
```

Marks and status are worked out, never kept in the game. Identifier and date go beside the game, never inside it. `src/game/index.ts` exports everything; `plainForm` lives in `src/game/plain.ts`.

## Decisions already made

- Pure functions, which never change what they receive
- The plain form removes accents and cedillas and uses capitals. Anything else stays, and it never throws
- The game stores words with composed accents (NFC). A winning guess is stored in the form of the answer, any other as received
- A game given up is lost
- The caller has checked that the guess is accepted, and that the mode allows giving up
- `words` and `tools/words` may use only `plain.ts`, not even types of other files. That file imports no file and no package, and the boundary check enforces it

## Risky cases

| Case | Result |
|---|---|
| Answer `LIMAO`, guess `LILAS` | L correct, I correct, L absent, A correct, S absent |
| Answer `LIMAO`, guess `AREAL` | A absent, R absent, E absent, A correct, L misplaced |
| Answer `LIMAO`, guess `VILLA` | V absent, I correct, L misplaced, L absent, A misplaced |
| Answer `LIMAO`, guesses `LILAS`, `VILLA` | Best mark of L: correct. With `VILLA` alone: misplaced |
| Answer `SABIÁ`, guess `SÁBIA` | Won, stored as `SABIÁ` |
| Win on the sixth guess | Won, not lost |
| Any guess, or giving up, after the end | The same object |
| `startGame`, `marksOf`, or `addGuess` in an unfinished game, with a word whose plain form is not five letters A to Z (`LIMA`, `D'AGU`) | Throws: a defect of the caller |
| Giving up without guesses | Lost |

## Changes in the architecture

- Modules: remove the "Until slice 02" item, and name `plain.ts` where `words` and `tools/words` may use the plain form
- Flows: `game` returns the new state, and the marks are worked out from it
- Saved data: words in NFC, and the winning guess in the form of the answer

## How to verify

- `npm run check`, and green CI
- Tests play a whole win, a whole loss and a game given up
- Boundary tests for the last decision, with and without the extension, types included
- Break on purpose, and `npm run check` fails: mark in one pass from left to right, let a later mark lower a letter, check the loss before the win, import a file in `plain.ts`

## Not in this slice

- Typing, "letters are missing" and the keyboard: slice 05
- Word lists, and the most common form: slice 03
- Checking saved data: slice 07
- Statistics of a game given up: slices 10 and 11

## Decisions during the work

-
