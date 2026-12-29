# Slice 11: Help and giving up

**Goal:** the help button explains the rules, and a flag gives up the current game, in both modes, after a confirmation.

**Criteria:** AC-HELP-01, AC-MODE-07. AC-MODE-04, AC-MODE-05, AC-MODE-09 and AC-STAT-02 again, for a daily game given up.

**Modules it may change:** `session/`, `ui/`. Small additions in `i18n/`, `src/StatesPage.tsx` and `tests/`, and the comment of `giveUp` in `game/`, which will no longer be true.

**Read:** in the [design](../design.md), Mode switch, Message, Label, Dialog, Screens and Words. In the [architecture](../architecture.md), Session, Statistics, Input, Dialog, Motion, Change of date and Saved data. Those documents already say what this slice does.

**Mockup:** [mockup.html](11-help/mockup.html), approved on 2026-12-29. Open it in a browser. The documents win where they differ. It does not show the date changing under the dialog, nor the switch ignoring touches.

## Decisions already made

- Help never opens by itself. Nothing about it is saved
- Giving up the daily word is always a loss, even without guesses. In free play without guesses it changes no number
- A daily game given up is a finished one, saved and read as such. Today `useGame.ts` refuses it, and a case of `tests/daily.spec.ts` ("was given up") says so: replace that case by one that expects it back, and take the revoked AC-MODE-08 out of the title of its group
- Letters typed and not sent leave the board when the game is given up
- **A defect to fix here.** When the words arrive, the current row shows its outline a moment before the physical keyboard accepts letters, because `usePhysicalKeyboard` changes its listener in an effect that runs later. The first letters typed are lost. CI failed on `master` because of it (run 52445091089, WebKit). From the moment the outline is on the page, no letter may be lost. The test holds the messages of `MessageChannel`, with which React schedules that effect, from the moment the outline is there, types, and only then lets them go: without the correction it fails every time
- Tests that change, without getting weaker: `daily.spec.ts:243` switches the mode with the keyboard, because the switch now ignores that click; `layout.spec.ts:288` has the flag in the order of Tab; `game.spec.ts:440` closes the help it opens

## Risky cases

| Case | Result |
|---|---|
| The date changes with the dialog of giving up open, daily, no guess | The new word takes the board and the dialog closes. The new word is not given up, even by a press at that instant |
| The same, with guesses | The game stays, and the text of the dialog is only "Ela conta como derrota.". Giving up counts for the date of the game, and the panel offers "play now" |
| Daily game given up without guesses, then the date changes | The result stays, with "play now", as in any finished game |
| Daily game given up, then reload on the same date, and on the next | The result, with the answer and no flag. Then the new word. Counted once |
| Free game given up without guesses, then reload | The same result, and the statistics still unchanged |
| Flag pressed during the reveal of the last guess, by touch or keyboard | Nothing, and the flag does not leave before the panel |
| Help opened during a reveal | The motion ends and shows its result, as with the statistics |
| Double touch on a mode, between a finished game and an unfinished one, in both directions, where the other option or the flag takes the place touched | Only the first touch counts: the mode changes once, and no dialog opens |
| Flag touched as the end panel appears | The mode does not change |
| Two modes chosen quickly, both with unfinished games | Both count: the width did not change |
| Enter held on the flag, or pressed twice in 500 ms | The dialog opens once and stays open |
| Tab to "Desistir", then Enter, then space | The game is given up once, and nothing else is pressed |
| Giving up | The focus goes to the title of the end panel. "Keep playing", Esc or a click outside give it back to the flag only if it was there |
| The browser refuses to save as the game is given up | The panel appears, and the notice opens after the dialog closes |
| The browser refuses to save while Help is open | The notice opens after Help closes, never over it |
| The last guess is sent and saving is refused: the panel and the notice come together | The whole page ignores touches for 500 ms, not only the switch |
| Words that do not load | The flag stays dimmed and does nothing. Help opens |
| 740 x 360 | Help scrolls inside, with the arrow keys too. Giving up fits |

## How to verify

- Every width, theme and language of the mockup, against the running page. `states.html` has the flag and both dialogs
- `npm run check`, and `npm run check:webkit` before the first push
- Break on purpose: count a free game given up without guesses, and see a test fail

## Not in this slice

- Sharing, also of a game given up: slice 12
- Two tabs, and the message for words that do not load: slice 13
- High contrast mode, and the order of Tab among the icons: slice 14

## Decisions during the work
