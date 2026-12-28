# Slice 06: motion

**Goal:** typing, the reveal of a guess, a refusal and a win move as designed, and the end of a win weighs as much as the end of a loss.

**Criteria:** AC-UI-05

**Modules it may change:** `src/ui/`. `src/i18n/`, only the title of a win. In small additions: `src/` root, `playwright.config.ts`, `tests/`, documents

**Read:** [design](../design.md): Motion, Screens (End) and the Key and End panel rows. [Architecture](../architecture.md): Flows, Limits, Styles

**Mockup:** [motion.html](06-motion/motion.html), playable. The options selected when it opens are the approved ones, and its curves are the reference

## Decisions already made

- `session` does not change: it has the result at once, and `ui` only delays showing it
- Motion answers a press. What is on the board without one, such as a new game, appears still
- The title of a win has the two parts of a loss: "Você acertou em", then "4 tentativas" in 42 px, with no extra space between letters. Read aloud, it is one sentence
- The end panel appears with no motion of its own. Its focus, its scroll and its 500 ms without answering start when it appears
- Tests that are not about motion run with reduced motion, and keep everything they check. The motion has its own tests

## Risky cases

| Case | Result |
|---|---|
| Letters, Enter or Backspace during the reveal or the wave, on either keyboard | Ignored, never kept for later. The keys do not look disabled |
| A key of the screen touched during the reveal and released after it | Nothing is typed |
| A letter as soon as the reveal ends | Typed |
| A control reached with Tab before the reveal | Keeps the focus and the outline during it |
| Guess `AUDIO` | Each piece changes color and gets its accent halfway through its own turn |
| A letter that already has a color on the keyboard | Keeps it until the five pieces have turned |
| Letters typed fast, or typed during a shake | None is lost or delayed |
| Refused twice in a row | The row shakes again from the start |
| A guess accepted with a message on the screen | The message leaves before the reveal |
| Loss | No wave: the panel comes right after the reveal |
| The tab is hidden during the reveal | On return, the game goes on and is never stuck |
| Reduced motion | No animation runs, and result, keys and panel appear together. The next letter is typed at once |
| 320 x 568, any motion | No sideways scroll |

## Changes in the documents

- Architecture: how `ui` delays the result, in a few lines. Plan: the status

## How to verify

- `npm run check` and green CI. In the three browsers, with motion: a win, a loss and a refusal, and the cases above
- Durations are read from the animations of the page, not timed with a clock
- The states page has the new title of a win
- Captures in the PR, in both themes: a win at 320 x 568, 375 x 740, 768 x 1024, 1200 x 760 and 740 x 360. Halfway through the reveal and the wave at 375 x 740
- Break on purpose, and a check fails: letters accepted during the reveal, keys colored before its end, the panel before the wave, an animation left with reduced motion

## Not in this slice

- Dialogs and their motion: from 07. Ending a motion by changing mode, language or opening a dialog: with the slice that adds each one. What screen readers announce: 14

## Decisions during the work

-
