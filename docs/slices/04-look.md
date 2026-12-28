# Slice 04: look

**Goal:** opening the game shows its page frame, with an empty board and the keyboard, in the approved look. A second page, only for development, shows every state of every component.

**Criteria:** AC-UI-02, AC-UI-03, for what exists here. Later slices keep them true for their screens

**Modules it may change:** `src/ui/`, `src/` root. In small additions: `index.html`, `states.html`, `public/`, `tests/`, configuration, the documents as below.

**Read:** [design](../design.md), except Motion and Words. [Architecture](../architecture.md): Modules, Limits, Styles

**Mockups:** [look.html](04-look/look.html) (every state, and the page in 4 widths), [icon.svg](04-look/icon.svg)

## Components

| Component | Receives |
|---|---|
| Piece | Letter, and state: empty, typed, correct, misplaced, absent |
| Board | Six rows of five pieces |
| Key, Keyboard | Mark of each letter, whether it is loading, what to call when a key is pressed |
| Mode switch, icon button, main and secondary button | Text or name, whether it is selected, what to call |
| Page frame | Name, icon buttons, mode switch, board, and the area of the keyboard |

They keep no game state and know no rule. Texts arrive from outside, because `i18n` starts in slice 05.

## Decisions already made

- The theme follows the system. An attribute on `<html>` replaces it, for slice 07. Nothing is saved
- Until slice 05, the controls of the game page do nothing. Its texts are in Portuguese, and `lang` is `pt-BR`
- Font: the three weights of the Latin files of Google Fonts, committed with their license notice in `public/licenses/`. About 67 KB, no new dependency
- `states.html` is served by `npm run dev` and is never in `dist/`
- The icon is `icon.svg` as approved
- The states page shows hover, pressed and focus as they really happen, not drawn by a class

## Risky cases

| Case | Result |
|---|---|
| 320 x 568 | Board and keyboard fit without scrolling. Pieces of at least 36 px, letter keys of at least 26 x 48 |
| Phone on its side, 740 x 360 | Pieces of 36 px, and the page scrolls down, never sideways |
| 819 and 820 px wide | Phone layout, then computer layout |
| Phone with a bottom safe area | The keyboard stays above it |
| `Á`, `Ç` in a piece | Not cut, and centered as the others |
| Font not loaded | The letters appear in another font, and nothing changes size |
| Keyboard loading | 50% opacity, and it does not answer to touch or keyboard |

## Changes in the documents

- Architecture: the states page, and the size of the fonts measured

## How to verify

- `npm run check`, and green CI. Page tests, in every browser: the first four cases, no sideways scroll, and axe in both themes, on both pages
- A test compares the colors of `design.md` with the running page, and the contrasts of its quality rules 3 and 4
- Captures of both pages in the PR, in both themes and the 4 widths, compared with the mockups
- Break on purpose, and a check fails: remove the ring of misplaced, widen the keys beyond 320 px, write a color in a component

## Not in this slice

- Typing, messages, end panel, texts in two languages: slice 05
- Motion: slice 06. Theme button and saving it: slice 07
- The flag that gives up, and dialogs: slices 10 and 11

## Decisions during the work

-
