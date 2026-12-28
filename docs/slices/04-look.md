# Slice 04: look

**Goal:** opening the game shows its page frame, with an empty board and the keyboard, in the approved look. A second page, only for development, shows every component in each state it can receive.

**Criteria:** AC-UI-02, AC-UI-03, for what exists here. Later slices keep them true for their screens

**Modules it may change:** `src/ui/`, `src/` root. In small additions: `index.html`, `states.html`, `public/`, `tests/`, configuration, documents.

**Read:** [design](../design.md), except Motion. [Architecture](../architecture.md): Modules, Limits, Styles

**Mockups:** [look.html](04-look/look.html) (states, and the page in 4 widths), [label.html](04-look/label.html) (option 1), [icon.svg](04-look/icon.svg)

## Components

| Component | Receives |
|---|---|
| Piece, Board | Letter and state of each piece: empty, typed, correct, misplaced, absent |
| Key, Keyboard | Mark of each letter, texts of Enter and Backspace, whether it is loading, what to call with a letter, `enter` or `backspace` |
| Mode switch, icon button with its label, main and secondary button | Text or name, whether it is selected, what to call |
| Page frame | What goes in the top, the board and the area of the keyboard |

They keep no game state and know no rule. Texts arrive from outside, because `i18n` starts in slice 05.

## Decisions already made

- The theme follows the system, also when it changes with the page open. `data-theme="dark"` or `"light"` on `<html>` replaces it, for slice 07. The theme button is there, and its icon and name follow the theme in use: only its action waits
- Until slice 05, the controls of the game page do nothing, the daily word is selected, and the keyboard looks ready. Texts are in Portuguese, Enter is `Enviar`, and `lang` is `pt-BR`
- Font: the three weights of the Latin files of Google Fonts, committed, with their license in `public/licenses/`. 67 KB, no new dependency
- `states.html` is never in `dist/`. Page tests open it on a development server, port 4320. One theme at a time, with a button to switch. Every component except the page frame
- Hover, pressed, focus and labels appear by using the component, never by a class
- The mode switch is two buttons with `aria-pressed`, both reached with Tab

## Risky cases

| Case | Result |
|---|---|
| 320 x 568 | Everything fits without scrolling. Pieces of at least 36 px, letter keys of at least 26 x 48 |
| 740 x 360, a phone on its side | Pieces of 36 px. The page scrolls down, never sideways |
| 819 and 820 px wide | Phone layout, then computer layout |
| Safe areas, bottom and sides (`viewport-fit=cover`) | Nothing is under them. Tested only in Chromium |
| `Á`, `Ç` in a piece | Not cut, on the same baseline as `A` and `C` |
| Font not loaded | No piece, key or button changes size |
| Labels of the game page at 320 px | Whole, inside the page |
| Keyboard loading | 50% opacity, and its keys are `disabled` |

## Changes in the documents

- Architecture: the states page, `data-theme`. `AGENTS.md`: port 4320. Plan: the status

## How to verify

- `npm run check`, and green CI. In every browser: the cases above, and axe in both themes, on both pages
- Tests measure every key, compare the colors of `design.md` with the page, check the contrasts of its rules 3 and 4 at rest and the colors hovered and pressed, and refuse a literal color in `src/ui/`, CSS or TSX, outside the file of the themes
- Captures in the PR, in both themes: the game page in 4 widths, the states page, and one control of each kind hovered, pressed and focused
- Break on purpose, and a check fails: remove the ring of misplaced, widen the keys beyond 320 px, write a color in a component

## Not in this slice

- Typing, messages, end panel, what screen readers say of pieces: slices 05 and 14
- Motion: 06. Theme button: 07. Flag and dialogs: 10 and 11

## Decisions during the work

-
