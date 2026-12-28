# Slice 05: first game

**Goal:** a visitor plays free games in Portuguese, from the first letter to "play again", with either keyboard. Nothing is saved.

**Criteria:** AC-GAME-02, 03, 06, 07 (giving up: slice 11), AC-PT-01 to 03, AC-INPUT-01 to 04, AC-INPUT-06 (its part about dialogs, and AC-INPUT-05: slice 10, the first dialog)

**Modules it may change:** `src/session/`, `src/i18n/`, `src/ui/`, `src/` root. In small additions: `tests/`, documents

**Read:** [architecture](../architecture.md), [design](../design.md) except Motion

**Mockup:** [first-game.html](05-first-game/first-game.html), playable. The options selected when it opens are the approved ones

## Decisions already made

- Free play is the selected mode. "Palavra do dia" and the four icon buttons stay visible and do nothing until their slices
- The end panel has only "Jogar de novo", as wide as the panel. Sharing is slice 12
- The answer is drawn with `Math.random` among all the answers, so tests replace it. The build has no other door for tests
- `i18n` has only the Portuguese texts, ready to receive English in slice 09
- If the list does not load, the page stays as it is while loading, with no uncaught error. The message is slice 13
- An accepted guess removes a message still on the screen. The message is not reached with Tab
- When typing a letter ends the exception of AC-INPUT-06, the control loses the focus, so that no outline promises what Enter no longer does
- On the screen, Backspace deletes when pressed and, held, repeats after 500 ms, every 100 ms, until released or left

## Risky cases

| Case | Result |
|---|---|
| Click a key, then Enter or space | Enter submits, space does nothing |
| Tab to a key, then Enter or space | That key acts, once, even if held. After typing a letter, Enter submits |
| Enter held on a refused guess | One message, gone after 2 s |
| The Enter that ends the game, held or pressed again | No new game starts |
| `á`, `Ç`, `ñ` typed | `A`, `C`, `N` |
| `ß`, a dead key alone, a digit | Ignored |
| Ctrl, Alt or Meta with a letter, Enter or Backspace | The game does nothing, the browser does its own |
| Sixth letter, or keys while loading | Ignored, never kept for later |
| Answer `SABIÁ`, guess `SABIA` | Won, showing `SABIÁ`. With another answer, it shows `SABIA` |
| Right word in the sixth attempt | Won |
| Win in one attempt | "Você acertou em 1 tentativa" |
| 740 x 360, scrolled to the keyboard | The message is inside the visible area |
| End of the game, every size | The board does not move, and the title has the focus, with no outline |

## Changes in the documents

- Architecture: how `session` offers the game to the screens, and who listens to the physical keyboard. Plan: the status

## How to verify

- `npm run check`, and green CI. In the three browsers, on the build: the list loads, a win and a loss with each keyboard alone, the cases above, and axe on a game in progress, with a message, won and lost
- The states page has the outlined row, both messages, and the end panel won and lost
- Captures in the PR, in both themes and the 4 widths: playing, message, won, lost. Also a message at 740 x 360
- Break on purpose, and a check fails: a clicked key answers to Enter, a held letter repeats, the message stays at the top of a scrolled page

## Not in this slice

- Motion: 06. What screen readers announce: 14. Never drawing the daily word: 08

## Decisions during the work

-
