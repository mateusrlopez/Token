# Slice 07: saving

**Goal:** the free game and the chosen theme survive a reload, and a refusal to save gives a notice, not a broken game.

**Criteria:** AC-DATA-01, AC-DATA-03, AC-PREF-03, AC-INPUT-05, AC-INPUT-06. Partial: AC-DATA-02 (other slots: 08, 09), AC-PREF-04 (language: 09), AC-DATA-04 (the rest: 13)

**Modules it may change:** `src/storage/` (new), `src/session/`, `src/ui/`. In small additions: `src/i18n/`, `src/` root, `index.html`, `tests/`, documents

**Read:** [architecture](../architecture.md): Flows, Saved data, When something fails. [Design](../design.md): Components (Dialog), Motion, Screens, Words

**Mockup:** [saving.html](07-saving/saving.html), playable, as selected when it opens. Its saving is simulated

## Decisions already made

- Two entries of `localStorage`, in JSON. `token.game.free.pt`: `{ version: 1, id, game }`. `token.choices`: `{ version: 1, theme }`, without `theme` until the player chooses
- The game is saved when it starts, "play again" included, and at each accepted guess, before its reveal
- Two steps check a saved game. `storage` checks the entry: JSON, version, types, words in capitals and NFC. `session` plays the game again with `src/game/`, giving up included, and refuses it when that throws or gives a different game. A refused entry counts as absent, and a new game takes its place
- Saving is refused when reading or writing throws. The notice opens once per visit, as soon as that is known, even while the words load, or after the reveal and wave going on. The game goes on in memory, and still tries to save at each change
- `session` also gives the screens the identifier of the game, the chosen theme and how to choose it, and `savingRefused`, one for game and theme, true until the notice is closed
- A script in the `<head>` of `index.html` applies the chosen theme before the first paint, as in the architecture (Styles)
- `useBoardMotion` tells games apart by the identifier. Another game always appears still
- A saved finished game opens with its end panel, with no move of the focus or the page and no 500 ms wait

## Risky cases

| Case | Result |
|---|---|
| Reload with three guesses and two letters typed | The three guesses, with marks, accents and colors of the keys. No letters |
| Reload during a reveal | The guess is there, still |
| Reload after a win or a loss | The same board and end panel. "Play again" starts another game, which survives the next reload |
| A saved game with one guess, right after opening | It appears still, with no reveal |
| "Play again", and then the first guess | Only that guess is revealed, and the keys have no old color during it |
| `Math.random` constant, as in the tests | Two games still have different identifiers |
| The page served by `http` from another machine | Works: `crypto.randomUUID` does not exist there. The test removes it |
| The answer of the saved game left the list | It is accepted as a guess in that game, and wins |
| Entry that is not JSON, has another version, lacks a field, has a word of four letters or in small letters, seven guesses, or a guess after the win | A new game. The theme is kept, and nothing breaks |
| An entry of a newer version | Replaced as well, only until 13: no version 2 exists yet |
| Choices damaged | The theme follows the system. The game is kept |
| `localStorage` throws when it is read, not only when written to | The game opens and can be played to the end. One notice |
| Writing starts to fail at a guess | The reveal, the wave of a win, and then the notice |
| The notice and the end panel appear together | Behind the notice nothing moves. When it closes, the title gets the focus, and the page scrolls to show the panel |
| Finished game, theme button reached with Tab and activated, and writing fails | After the notice closes, the focus is on the theme button |
| Writing fails at the fourth guess, and the page is reloaded | The last game saved returns, with three guesses. Accepted, though the notice says that the game is lost. The same when only the theme, or only "play again", could not be saved |
| Writing fails when the theme is chosen | The theme changes on the page, and the notice opens, after a reveal going on |
| Failing again after the notice was closed | No second notice until the page is loaded again |
| Letters, Enter or Backspace with the notice open, on the physical keyboard | Nothing reaches the board |
| Notice closed by a click, a touch, Enter, space or Esc, then letters and Enter on the physical keyboard, at once | They type and submit |
| Double touch on "Entendi" or outside the notice, over "Jogar de novo" or a key | The notice closes, and nothing else happens. A press begun in those 500 ms does not count later |
| Enter held while the notice closes | Submits nothing |
| Click on the text of the notice, then Enter | The button still has the focus, and the notice closes |
| Two Esc in the first 500 ms | The notice stays. Chromium lets a second Esc close a `<dialog>` even when the first was prevented |
| A letter or a click on the text, with the notice open | The button keeps the focus, which today both take away |
| Backspace or a letter of the screen held by a finger while the notice opens | Cancelled: it deletes and types nothing |
| Press begun on the notice and released outside, or begun in the first 500 ms and released after | The notice stays |
| Notice open when the page loads | The button has the focus, with no outline |
| Tab with the notice open, also in the first 500 ms | Never reaches the page behind, and the button shows the outline |
| Notice open at 740 x 360 | The page behind does not scroll |
| Theme chosen, opposite to that of the system, and the modules of the page arrive late | The first paint already has the chosen theme |
| The script of the theme finds `localStorage` refused, damaged choices, or another version with a valid theme | No error, and the theme of the system, as `storage` decides |
| Theme never chosen, and the system changes | The page follows |
| Theme chosen equal to that of the system, and then the system changes | The page keeps the choice |

## Changes in the documents

- Architecture: the two steps that check a game, the names of the entries, Session, Input (a dialog gives the focus), and the limit in Motion that this slice removes. Plan: the status

## How to verify

- `npm run check`, `npm run check:webkit` and green CI
- The cases above, with `localStorage` throwing on reading, and only on writing. The ones of the notice in Playwright: jsdom has no modal dialog
- No request goes to another origin or carries data of the player
- The states page opens the dialog with a button
- Captures in the PR, both themes, of the notice at 320 x 568, 375 x 740, 740 x 360, 768 x 1024 and 1200 x 760, and of a saved game after a reload at 375 x 740
- Break on purpose, and a check fails: remove the script of the theme, save after the reveal, skip the second check of a game, let the notice open during a reveal, tell games apart by the number of guesses (only a test of `useBoardMotion` alone can see it)

## Not in this slice

- Two tabs, saved data of a newer version, and restarting a game after repeated errors: 13. Until then the last tab wins
- Daily word and last mode: 08. Choice of language: 09. Statistics: 10. Help before the notice: 11

## Decisions during the work

-
