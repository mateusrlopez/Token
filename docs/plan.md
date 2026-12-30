# Plan

Risks to answer first:

1. **Words.** A poor list of answers, or common words refused, spoils the game whatever the code does. Slice 03.
2. **Board and keyboard on a small phone**, with the approved look, running in real browsers. Slices 04 and 05.
3. **Date, saved data and several tabs.** Most of what the document reviews found was here. Slices 07, 08 and 13.

Slices run in parallel whenever the rule in [AGENTS.md](../AGENTS.md) allows it. Criteria are listed in the slice that completes them.

## Phase 1: a game that can be played

| # | Slice | Goal | Depends on | Modules | Criteria | Status |
|---|---|---|---|---|---|---|
| 01 | Base | The old app is gone. An empty React page builds, and one command and CI run every check, including module boundaries and size | - | configuration, `src/` root | - | done (#3) |
| 02 | Rules | A whole game can be played by calling functions, tested. The boundary check limits `words` and `tools/words` to the plain form | 01 | `game/` | GAME-01, GAME-04, GAME-05 | done (#4) |
| 03 | Words | Both lists are built from their sources, and the answers were reviewed | 02 | `tools/words/`, `words/` | GAME-08 | done (#6) |
| 04 | Look | Themes, font, pieces, keys and page frame, seen on one page with every state. The real icon of the page, approved with its mockups | 01 | `ui/` | UI-02, UI-03 | done (#7) |
| 05 | First game | Free play from the first letter to "play again", in Portuguese, with both keyboards. Nothing is saved yet | 02, 03, 04 | `session/`, `ui/`, `i18n/` | GAME-02, GAME-03, GAME-06, GAME-07, PT-01 to 03, INPUT-01 to 04 | done (#8) |
| 06 | Motion | Typing, reveal, refusal and win move as designed | 05 | `ui/`, `i18n/` | UI-05 | done (#10) |

## Phase 2: the complete game

| # | Slice | Goal | Depends on | Modules | Criteria | Status |
|---|---|---|---|---|---|---|
| 07 | Saving | Game and theme survive a reload, and the game works when saving is refused | 05 | `storage/`, `session/`, `ui/` | DATA-01, DATA-03, PREF-03, INPUT-05, INPUT-06 | done (#13) |
| 08 | Daily word | Daily word and free play, each with its own game, and the change of date | 07 | `daily/`, `session/`, `ui/` | MODE-01 to 06, MODE-09, MODE-10 | done (#15) |
| 09 | Languages | English and the choice of language. `lang` of the page follows the language | 08 | `i18n/`, `session/`, `ui/` | PREF-01, PREF-02, PREF-04, DATA-02 | done (#16) |
| 10 | Statistics | Numbers, streaks and bars for each slot | 09 | `stats/`, `storage/`, `session/`, `ui/` | STAT-01, STAT-02 | done (#18) |
| 11 | Help and giving up | Help explains the rules when the player asks, and a game can be given up in both modes | 10 | `session/`, `ui/` | HELP-01, MODE-07 | done (#19, #20) |
| 12 | Sharing | The result is copied without giving the word away | 11 | `ui/`, `session/`, `i18n/` | SHARE-01, SHARE-02 | done (#21) |

## Phase 3: finish

| # | Slice | Goal | Depends on | Modules | Criteria | Status |
|---|---|---|---|---|---|---|
| G1 | Reduce the code | All of `src/` fits the limits of size and complexity, checked from now on. Nothing changes for the player | 12 | `app/`, `session/`, `shared/`, `stats/` | - | done (#25) |
| G2 | Code guards | Unused code, copies and weak tests fail the checks, `tools/` and `eslint/` get the limits, and a command shows what the tests miss | G1 | configuration, `tools/`, `eslint/`, `tests/`, and the copied styles of `src/` | - | done (#26) |
| G3 | Tests without conditions | No `expect` of `tests/` depends on a condition, and a rule keeps it so | G2 | `tests/` | - | todo |
| G4 | Agent guards | Claude Code shows an agent its mistakes at each edit, and before it ends | G3 | `tools/agents/`, configuration | - | todo |
| 13 | Hard cases | Two tabs, damaged or newer data, lists that do not load, repeated errors | G4 | `storage/`, `session/`, `app/` | DATA-04 | todo |
| 14 | Reading and small screens | High contrast mode of the system, text enlarged by the browser, small windows | 13 | `game/`, `stats/`, `session/`, `shared/`, `app/` | UI-06 | todo |
| 15 | Access and real devices | Screen reader, keyboard only, Safari, real phone | 14 | `game/`, `stats/`, `session/`, `shared/`, `app/` | UI-01, UI-04 | todo |
| 16 | README | A visitor understands the project, sees it, and runs it, in one page | 15 | `README.md` | - | todo |

### Points left by earlier slices

Each one moves to the spec of its slice, and leaves this list then.

**13, Hard cases**

- The notice says that the browser did not allow saving, which is false when the saved data is of a newer version. That case needs its own text, from the user
- A host may let the browser keep a 404 for some minutes, so trying again could be answered from its cache
- Check in the three browsers that the list loads after a first failure
- A list that is only slow shows an empty board with no word about it: consider a message for that too
- After one refused write, a tab goes on from memory and can erase dates another tab counted. The architecture says two things (Statistics, Two tabs): settle it in the spec
- The message of a refused guess is not removed when the notice of not saving opens, and may come back when it closes. The design says that it does not. Read in the code, not reproduced

**14, Reading and small screens**

- At 320 px, "Compartilhar" fits its button of 144 px with the text up to 125%, and takes 161 px at 150% and 215 px at 200%. Two buttons one under the other do not fit the 156 px of the end panel. Look at the whole game and settle one rule, with a mockup
- In high contrast mode the bars of the statistics disappear: a border
- In high contrast mode, a draft with `forced-color-adjust: none` on the pieces and on the keys with a mark makes the game readable. The selected mode still needs a solution
- The language menu can open out of view, with the focus on its button and the page scrolled, and then Enter opens it instead of sending the guess. In Firefox, a click on the button while the page still glides opens and closes it at once
- In Firefox and WebKit, a window of about 300 x 190 opens the notice already scrolled to its button
- On a slow connection, the text of the first dialog may change font for a moment, because weight 500 is requested only then

**15, Access and real devices**

- The phrase "Copie o texto abaixo" is not tied to its dialog for screen readers (`aria-describedby`)
- Decide the order of Tab on a computer (icons before modes)
- Safari with a scrollbar that takes room: the color of its strip under a dialog
- On a real Android phone, going back twice in the first 500 ms of a dialog may close it
- On a phone on its side, a guess in the first rows turns out of view, and the message covers part of the board
- On a real phone, two thumbs typing fast lose no letter: so far only simulated
- Copying the result by hand worked on one phone on 2026-12-29, model and browser not noted. Try it on another system

In the slices done, `ui/` is the module that #24 divided among the domains, `shared/` and `app/`. Status: todo, doing, done (with the PR), dropped. Details are in the spec while the slice is open, and in its PR afterwards.

**Waits for the user inside a slice:** approval of mockups before the code (04 to 14, only what is not drawn yet), and the review of the Portuguese answers (03).
