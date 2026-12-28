# Slice 05: first game

**Goal:** a visitor plays free games in Portuguese, from the first letter to "play again", with either keyboard. Nothing is saved.

**Criteria:** AC-GAME-02, 03, 06, 07 (giving up: slice 11), AC-PT-01 to 03, AC-INPUT-01 to 04, AC-INPUT-06 (its part about dialogs, and AC-INPUT-05: slice 07, the first dialog)

**Modules it may change:** `src/session/`, `src/i18n/`, `src/ui/`, `src/` root. New files in `tests/`. In small additions: documents

**Read:** [architecture](../architecture.md), [design](../design.md) except Motion

**Mockup:** [first-game.html](05-first-game/first-game.html), playable. The options selected when it opens are the approved ones

## Decisions already made

- Free play is the selected mode. "Palavra do dia" and the four icon buttons stay visible and do nothing until their slices
- The end panel has only "Jogar de novo", as wide as the panel. Sharing is slice 12
- The answer is drawn with `Math.random` among all the answers. Tests replace it with a constant, because React calls it too. The build has no other door for tests
- `i18n` has only the Portuguese texts, ready to receive English in slice 09
- If the list does not load, the page stays as it is while loading, with no uncaught error. The message is slice 13
- An accepted guess removes a message still on the screen. The message is not reached with Tab
- The exception of AC-INPUT-06 is for a control whose focus came neither from a pointer nor from the game itself. `:focus-visible` does not tell: Chromium turns it on after a click followed by Backspace. Any click or touch ends the exception and leaves no control with the focus
- During a game, a letter of the physical keyboard ends it too, even a sixth one, and the control loses the focus, so that no outline promises what Enter no longer does. Enter or space on a key of the screen reached with Tab does not end it
- After "Jogar de novo" no control has the focus. The message is drawn over the label of a button
- When a key on the screen acts, and how Backspace repeats, is in the Key row of the design

## Risky cases

| Case | Result |
|---|---|
| Click a key, then Enter or space, also with Backspace, Shift or an arrow pressed in between | Enter submits, space does nothing, no outline appears |
| A second key touched before the first is released | Both letters, in the order touched |
| A touch that starts on a key and slides away, also at 740 x 360 | Nothing is typed or submitted, and the page does not scroll |
| Backspace on the screen held, then released | No extra letter is deleted on release. It also stops when the touch is cancelled |
| Tab to a key, then Enter or space | That key acts, once, even if held. A second Enter types it again |
| Tab to a key, then a letter on the physical keyboard, or a click on another key, then Enter | Enter submits |
| Shift+Enter | The same as Enter |
| Right or middle button of the mouse on a key | Nothing |
| Space at 740 x 360, during a game and after its end | The page does not scroll |
| Enter held on a refused guess | One message, gone after 2 s. Pressed again, the 2 s start over |
| The physical Enter that ends the game, held or pressed again | No new game starts |
| The touch on "Enviar" that ends the game | No new game starts, though "Jogar de novo" appears under the finger, and the title keeps the focus |
| A second touch on the same place, less than 500 ms after the end panel appears | Nothing. After that, a new game starts |
| `á`, `Ç`, `ñ` typed | `A`, `C`, `N` |
| `ß`, `ſ`, `ı`, a dead key alone, a digit | Ignored |
| Ctrl, Alt or Meta with a letter, Enter, space or Backspace, also with the focus on a key | The game does nothing, not even with the click that browsers make on a focused key. Option+C on a Mac is refused too |
| Sixth letter, or keys while loading | Ignored, never kept for later |
| Answer `SABIÁ`, guess `SABIA` | Won, showing `SABIÁ`. With another answer, it shows `SABIA` |
| Right word in the sixth attempt | Won |
| Win in one attempt | "Você acertou em 1 tentativa" |
| 740 x 360, scrolled to the keyboard | The message is inside the visible area |
| End of the game | The title has the focus, with no outline. In the 4 sizes of the captures, nothing moves |
| End of the game at 740 x 360, page at the top, physical keyboard | The page scrolls at once, with no animation, until the whole end panel is visible |

## Changes in the documents

- Architecture: how `session` offers the game to the screens, and who listens to the physical keyboard. It only records what was built. Plan: the status

## How to verify

- `npm run check`, and green CI. In the three browsers, on the build: the list loads, a win and a loss with each keyboard alone, the cases above, and axe in both themes on a game in progress, with a message, won and lost
- Two fingers, sliding, and a held or cancelled touch need real touches, which Playwright gives only in Chromium (CDP). There they are required. Firefox and WebKit check taps and the mouse, and never count an invented event as proof
- The states page has the outlined row, both messages, and the end panel won and lost
- Captures in the PR, in both themes, at 320 x 568, 375 x 740, 768 x 1024 and 1200 x 760: playing, message, won, lost. Also a message at 740 x 360
- Break on purpose, and a check fails: keys that act on `click`, an end panel that answers at once, a clicked key answers to Enter, a held letter repeats, also Enter held on a key reached with Tab, the message stays at the top of a scrolled page

## Not in this slice

- The flag of giving up, not shown yet: 11. Motion: 06. What screen readers announce: 14. Never drawing the daily word: 08

## Decisions during the work

-
