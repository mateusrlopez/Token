# Slice 04: look

**Goal:** opening the game shows its page frame, with an empty board and the keyboard, in the approved look. A second page, only for development, shows every state of every component.

**Criteria:** AC-UI-02, AC-UI-03, for what exists here. Later slices keep them true for their screens

**Modules it may change:** `src/ui/`, `src/` root. In small additions: `index.html`, `states.html`, `public/`, `tests/`, configuration, the documents as below.

**Read:** [design](../design.md), except Motion. [Architecture](../architecture.md): Modules, Limits, Styles

**Mockups:** [look.html](04-look/look.html) (every state, and the page in 4 widths), [icon.svg](04-look/icon.svg), [label.html](04-look/label.html) (option 1)

## Components

| Component | Receives |
|---|---|
| Piece | Letter, and state: empty, typed, correct, misplaced, absent |
| Board | Six rows of five pieces |
| Key, Keyboard | Mark of each letter, texts of Enter and Backspace, whether it is loading, what to call with a letter, `enter` or `backspace` |
| Mode switch, icon button, main and secondary button | Text or name, whether it is selected, what to call |
| Label | The name of its button |
| Page frame | Name, icon buttons, mode switch, board, and the area of the keyboard |

They keep no game state and know no rule. Texts arrive from outside, because `i18n` starts in slice 05.

## Decisions already made

- The theme follows the system, also when it changes with the page open. `data-theme="dark"` or `"light"` on `<html>` replaces it, for slice 07. Nothing is saved
- Until slice 05, the controls of the game page do nothing, and the keyboard looks ready. Its texts are in Portuguese, and `lang` is `pt-BR`
- Font: the three weights of the Latin files of Google Fonts, committed with their license notice in `public/licenses/`. About 67 KB, no new dependency
- `states.html` is never in `dist/`. Page tests open it on a development server, port 4320. It shows one theme at a time, with a button to switch, and every component except the page frame
- The icon is `icon.svg` as approved
- Hover, pressed and focus are real, never drawn by a class
- The mode switch is two buttons, both reached with Tab

## Risky cases

| Case | Result |
|---|---|
| 320 x 568 | Board and keyboard fit without scrolling. Pieces of at least 36 px, letter keys of at least 26 x 48 |
| Phone on its side, 740 x 360 | Pieces of 36 px, and the page scrolls down, never sideways |
| 819 and 820 px wide | Phone layout, then computer layout |
| Phone with a bottom safe area (`viewport-fit=cover`) | The keyboard stays above it. Tested only in Chromium |
| `Á`, `Ç` in a piece | Not cut, on the same baseline as `A` and `C` |
| Font not loaded | The letters appear in another font, and no piece, key or button changes size |
| Label at 320 px, on every button | Whole, inside the page |
| Keyboard loading | 50% opacity, and its keys are `disabled` |

## Changes in the documents

- Architecture: the states page, `data-theme`, and the size of the fonts. `AGENTS.md`: port 4320. Plan: the status

## How to verify

- `npm run check`, and green CI. Page tests, in every browser: the first four cases, no sideways scroll, and axe in both themes, on both pages
- Tests measure every key, compare the colors of `design.md` with the running page, check the contrasts of its quality rules 3 and 4 at rest, and refuse a literal color in the CSS of `src/ui/` outside the file of the themes
- Captures in the PR, in both themes: the game page in the 4 widths, the states page, and one control of each kind hovered, pressed and focused
- Break on purpose, and a check fails: remove the ring of misplaced, widen the keys beyond 320 px, write a color in a component

## Not in this slice

- Typing, messages, end panel, what screen readers say of pieces and marks: slices 05 and 14
- Motion: slice 06. Theme button and saving it: slice 07
- The flag that gives up, and dialogs: slices 10 and 11

## Decisions during the work

-

## Waiting for the user

- Names of the icon buttons and of Backspace, for `design.md`, Words
