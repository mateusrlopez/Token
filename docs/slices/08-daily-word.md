# Slice 08: daily word

**Goal:** the player switches between the daily word and free play, each with its own game, and the daily word changes at midnight in Brasília.

**Criteria:** AC-MODE-01 to 06 and AC-MODE-08 to 10, in Portuguese. Partial: AC-DATA-02 (English: 09)

**Modules it may change:** `src/daily/` (new), `src/session/`, `src/storage/`, `src/ui/`. In small additions: `src/i18n/`, `src/` root, `tests/`, documents

**Read:** [architecture](../architecture.md): Flows, Saved data. [Design](../design.md): Components (End panel, Mode switch), Motion, Screens, Words

**Mockup:** [daily.html](08-daily-word/daily.html), playable, as selected when it opens

## Decisions already made

- `token.game.daily.pt`: `{ version: 1, id, date, game }`, with `date` as `2027-01-05`, the date in Brasília. `token.choices` gains `mode`, `daily` or `free`, written when the player switches. Its version stays 1. An invalid `mode` or `theme` counts as absent and keeps the other
- A game is read, or started and saved, when its slot is first shown. Typed letters stay in memory
- The date of a board is compared with the current one when the slot is shown, each second while it is on the screen, when the page becomes visible, and before each key. Any other date counts as changed, an earlier one included
- A changed date replaces a board without accepted guesses, and any board when the slot is first shown after loading. Otherwise the game stays, and once finished its panel offers the new word
- "Jogar agora" starts the word of the date in which it is pressed
- Switching ends the motion going on and removes the message. The slot appears still, as a saved game does. The page is at its top and the focus stays. The button of a panel answers at once
- The daily panel keeps the room of "Compartilhar" and "Estatísticas" empty

## Risky cases

| Case | Result |
|---|---|
| First visit, and first visit after slice 07 with a free game saved | The daily word opens. The free game is there after switching |
| Letters typed in both modes, switching back and forth, then a reload | Each keeps its letters. After the reload, the last mode, with guesses and no letters |
| Switching during a reveal or the wave of a win, and back | Everything still, with the guess and, if it ended, the panel. The focus does not go to the title |
| Pressing the mode already selected | Nothing, not even the end of a reveal |
| Switching while the words load | The mode changes, and its game opens when they arrive. The date is compared then, not before |
| Switching to a game going on, after "play again" was used before | The keys answer at once: the 500 ms are only for a new game started by a button |
| Key of the screen held, Backspace included, while the physical keyboard switches (Tab, Enter), or while the date replaces the board | The press is cancelled. Nothing reaches either board. A second finger does not switch, because browsers send no click for it: as today with the other buttons |
| Both games with the same number of guesses, and more letters typed in one | After switching, no letter hops |
| Phone on its side, switching to a finished game, and then a guess ends the other one | Switching leaves the page at its top, with the switch in view. The end of the game scrolls to its panel, as today |
| Mouse held on the button of a panel while the keyboard switches to the other finished game | Releasing it does nothing |
| Key of the screen reached with Tab when the date replaces the board | It keeps the focus |
| A win in free play | Also the 3 px of the design between the line and the large text |
| Double touch on "Jogar agora" | One new game, with no letter typed |
| Device in Tokyo, Los Angeles or UTC, at 23:59:59 and 00:00:00 in Brasília | The same date, word and time left as in Brasília |
| 2026-12-31, 2027-01-01, and the day after the last answer | Position: the last one, the first, the first again |
| Counter reaches zero with the finished game on the screen | The text and "Jogar agora", as wide as the panel, with no movement and no change of focus. The button ignores touches for 500 ms. The time is rounded up to the second, and is never negative nor 24:00:00 for the old game, and skips no second |
| Date changes with three guesses | Nothing changes. After the last guess, the panel already offers the new word. The game is saved with its own date |
| Date changes during the reveal of the first guess | The guess was accepted: the game stays |
| Date changes with letters typed and no guess | The new word, with an empty board and no message. The same when the device slept and the first thing that happens is a key: that key is lost |
| Date changes in free play, and then the player switches | Daily board without guesses: new word. With guesses, already shown: it stays |
| Free play open since yesterday, and yesterday's unfinished daily game never shown | Switching shows the word of today |
| Finished yesterday, reload today | The word of today |
| Finished today, reload today | The same board and panel, with the time left. No way to play again |
| "Jogar agora" pressed two days later | The word of that day |
| Clock of the device goes back a day, with a finished game | The word of that date is offered. If the clock returns to the date of the finished game, the time left is back, and a press on the button at that instant starts nothing |
| Saved daily game with a date that does not exist, no date, given up (AC-MODE-08), or damaged | A new game for today. Free play and theme are kept |
| Saved game of today whose answer is not the one of the list | It goes on with its own answer |
| Free play when the draw would give the daily word of the current date | Another answer. All the others have the same chance, with one call to `Math.random`: repeating the draw would never end in the tests |
| Theme changed, mode switched, theme changed, reload | Both choices are kept |
| Saving refused | Both modes work in memory, each with its game. One notice for both |
| Writing the mode fails when the player switches to a finished game | The notice. After it closes, the focus returns to the switch if it was there, and not to the title |

## Changes in the documents

- Architecture: Saved data, Session, Opening, Dialog, and the clock in When something fails. Plan: the status

## How to verify

- `npm run check`, `npm run check:webkit` and green CI
- The cases above. Every page test sets the clock, and those of free play choose the mode. Adapting to that the helpers, and what tests expect of `token.choices`, weakens nothing
- Captures in the PR, both themes, at 320 x 568, 375 x 740, 740 x 360, 768 x 1024 and 1200 x 760: a daily win and loss with the time left, and the new word offered. A win in free play at 375 x 740
- Break on purpose, and a check fails: the zone of the device in place of Brasília, the remainder of a negative number, comparing dates only when loading, the title taking the focus after switching, the draw that does not skip the daily word

## Not in this slice

- Two tabs: 13. Until then the last tab wins
- English: 09. Statistics and their button: 10. Giving up: 11. Sharing: 12. What screen readers announce: 14

## Decisions during the work

-
