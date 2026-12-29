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
| 08 | Daily word | Daily word and free play, each with its own game, and the change of date | 07 | `daily/`, `session/`, `ui/` | MODE-01 to 06, MODE-08 to 10 | done (#15) |
| 09 | Languages | English and the choice of language. `lang` of the page follows the language | 08 | `i18n/`, `session/`, `ui/` | PREF-01, PREF-02, PREF-04, DATA-02 | done (#16) |
| 10 | Statistics | Numbers, streaks and bars for each slot | 09 | `stats/`, `storage/`, `session/`, `ui/` | STAT-01, STAT-02 | done (#18) |
| 11 | Help and giving up | Help explains the rules when the player asks, and a game can be given up in both modes | 10 | `session/`, `ui/` | HELP-01, MODE-07 | done (#19, #20) |
| 12 | Sharing | The result is copied without giving the word away | 11 | `ui/`, `session/`, `i18n/` | SHARE-01, SHARE-02 | done (#21) |

## Phase 3: finish

| # | Slice | Goal | Depends on | Modules | Criteria | Status |
|---|---|---|---|---|---|---|
| 13 | Hard cases | Two tabs, damaged or newer data, lists that do not load, repeated errors | 12 | `storage/`, `session/`, `ui/` | DATA-04 | todo |
| 14 | Access and browsers | Screen reader, keyboard only, high contrast mode of the system, Safari engine, real phone (copying the result by hand included), text enlarged by the browser (from 150% at 320 px, the texts of the buttons of the end panel spill out) | 13 | `ui/` | UI-01, UI-04, UI-06 | todo |
| 15 | README | A visitor understands the project, sees it, and runs it, in one page | 14 | `README.md` | - | todo |

Status: todo, doing, done (with the PR), dropped. Details are in the spec while the slice is open, and in its PR afterwards.

**Waits for the user inside a slice:** approval of mockups before the code (04 to 13, only what is not drawn yet), and the review of the Portuguese answers (03).
