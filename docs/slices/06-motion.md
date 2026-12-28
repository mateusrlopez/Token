# Slice 06: motion

**Goal:** typing, the reveal of a guess, a refusal and a win move as designed, and the end of a win weighs as much as the end of a loss.

**Criteria:** AC-UI-05

**Modules it may change:** `src/ui/`. `src/i18n/`, only the title of a win. In small additions: `src/` root, `playwright.config.ts`, `tests/`, documents

**Read:** [design](../design.md): Motion, Screens (End) and the Key and End panel rows. [Architecture](../architecture.md): Flows, Limits, Styles

**Mockup:** [motion.html](06-motion/motion.html), playable. The options selected when it opens are the approved ones, and its curves are the reference

## Decisions already made

- `session` does not change: it has the result at once, and `ui` only delays showing it
- A new game appears still, and so will a saved one
- The title of a win has the two parts of a loss: "Você acertou em", then "4 tentativas" in 42 px, with no extra space between letters. Read aloud, it is one sentence
- The end panel appears with no motion of its own. Its focus, its scroll and its 500 ms without answering start when it appears
- The animations themselves decide when the result of each piece, the keys, the panel and the input are released, never a timer beside them. An animation that is cancelled or removed releases them too, so the game is never stuck
- Tests that are not about motion run with reduced motion, and keep everything they check. One changes: in `look.spec.ts`, the title of a win is 19 px, then 42 px. The false `matchMedia` of `App.test.tsx` may learn to tell the two questions apart. The motion has its own tests
- The curves live in the code after the mockup is deleted

## Risky cases

| Case | Result |
|---|---|
| Letters, Enter or Backspace of the game during the reveal or the wave, on either keyboard | Ignored, never kept for later. The keys look as usual, and do not show the pressed color |
| A key of the screen touched during the reveal or the wave, and released after | Nothing is typed |
| A press on the screen not finished when the reveal starts: a letter touched while another finger is on "Enviar", or a key held while the physical Enter submits | Cancelled: it types and deletes nothing. With reduced motion there is no reveal, so it types, as today |
| A letter as soon as the reveal ends | Typed |
| A control reached with Tab, during any reveal or wave | Keeps the focus and the outline. A letter takes them away, though it is not typed, and so does the title of the end panel when it appears. A button of the header still receives Enter |
| Guess `AUDIO` | Each piece changes color and gets its accent halfway through its own turn |
| A letter that already has a color on the keyboard | Keeps it until the five pieces have turned |
| Letters typed fast, or typed during a shake | None is lost or delayed. Each hop and the shake go on to their end |
| Refused twice in a row | The row shakes again from the start |
| Refused, then accepted before the shake ends | The shake stops and the reveal starts |
| A letter deleted while it hops | The empty place is still |
| A guess accepted with a message on the screen | The message leaves as the reveal starts |
| Loss | No wave: the panel comes right after the reveal |
| The tab is hidden during the reveal, for longer than it | On return the reveal is over and the game goes on. The wave of a win may still play |
| Reduced motion | No animation runs, and result, keys and panel appear together. The next letter is typed at once |
| Reduced motion turned on during a motion | It jumps to its end, and the game goes on |
| 740 x 360, scrolled to the keyboard, guess in the first rows | The page does not move to show them: rule 6 of the design |
| 320 x 568 and 320 x 640, any motion | No sideways scroll |

## Changes in the documents

- Architecture: how `ui` delays the result, in a few lines. Plan: the status

## How to verify

- `npm run check` and green CI. In the three browsers, with motion: a win, a loss and a refusal, and the cases above. Two fingers only in Chromium, with real touches, and the hidden tab by hand
- Durations are read from the animations of the page, not timed with a clock. With the animations held, nothing is released; when they finish, everything is
- The states page has the new title of a win. It shows pieces at rest, not in motion
- Captures in the PR, in both themes: a win at 320 x 568, 375 x 740, 768 x 1024, 1200 x 760 and 740 x 360. At 375 x 740, also the reveal held at 500 ms and the wave held at 300 ms, each from its own start
- Break on purpose, and a check fails: letters accepted during the reveal, keys colored before its end, the panel before the wave, an animation left with reduced motion

## Not in this slice

- Dialogs and their motion: from 07. Ending a motion by changing mode, language or opening a dialog: with the slice that adds each one. What screen readers announce: 14

## Decisions during the work

-
