# Plan

**Approved:** 2026-12-31, by the user

Risks to answer first:

1. **The free hosting.** The first mark must appear in 1 second, and 500 players must fit in the free limits. It depends on functions running in São Paulo on the free plan, on the time to start one after a pause, and on the processing of each call. If it fails, the architecture changes. Slice 02 measures the simplest call, before any screen exists, and slice 05 measures the real guess.
2. **The secret order of the answers.** After the game is published, a mistake in it cannot be corrected without changing the word of someone. Slice 05.
3. **Day, saved game and several tabs.** Many cases that happen at the same time. Slices 09, 11 and 15.

## Phase 1: the server, measured on the real hosting

| # | Slice | Goal | Criteria | Depends on | Modules | Shared files owned | Status |
|---|---|---|---|---|---|---|---|
| 01 | Base | The old version is gone. An empty page opens in `/pt` and `/en`, and one command and CI run every check, including the boundaries between modules | - | - | `app/`, `i18n/` | `package.json`, `package-lock.json`, `next.config.ts`, `tsconfig.json`, `eslint.config.js`, `.github/workflows/check.yml` | done ([spec](archive/specs/01-base.md), [PR 29](https://github.com/mateusrlopez/Wordle-Clone/pull/29)) |
| 02 | Day on the server | `GET /api/day` answers on Vercel. Region, start after a pause and processing are measured and compared with the limits | AC-DAY-03 (partial) | 01 | `app/`, `daily/`, `contract/`, `shared/` | `vercel.json`, `tsconfig.json`, `vitest.config.ts`, `playwright.config.ts`, `tests/` | done ([spec](archive/specs/02-day-on-the-server.md), [PR 30](https://github.com/mateusrlopez/Wordle-Clone/pull/30)) |
| 03 | Words | The two lists of each language are organized again and checked against the requirements, and a word is found without accents. The notices of the licenses go with the game | AC-LANG-05 (partial), AC-LANG-06 (partial) | 02 | `words/`, `daily/` | - | todo |
| 04 | Rules | A whole game can be played by calling functions: marks, repeated letters, end, best mark of each key | AC-GAME-02 (partial), AC-GAME-03, AC-GAME-06 (partial), AC-GAME-07 (partial), AC-KEY-03 (partial) | 01 | `game/` | - | todo |
| 05 | Answers | `POST /api/guess` marks a guess of the secret word of the day. CI protects the editions. Measured again on Vercel, with the real guess | AC-DAY-01, AC-DAY-02, AC-DAY-03 (partial), AC-DAY-06, AC-FAIR-01 (partial), AC-FAIR-02 | 03, 04 | `daily/`, `contract/`, `app/` | - | todo |

## Phase 2: a game that can be played

| # | Slice | Goal | Criteria | Depends on | Modules | Shared files owned | Status |
|---|---|---|---|---|---|---|---|
| 06 | Look | Colors, font, icon, header, board, pieces, keys, button and window exist as approved, in every state | - | 04 | `shared/`, `game/`, `i18n/`, `app/` | - | todo |
| 07 | First game | The word of the day is played from the first letter to the result, with both keyboards, in both addresses. Nothing is saved yet | AC-GAME-01, AC-GAME-02 (partial), AC-GAME-04, AC-GAME-05, AC-GAME-06 (partial), AC-GAME-07 (partial), AC-GAME-08, AC-GAME-10, AC-FAIR-01 (partial), AC-KEY-01, AC-KEY-02, AC-KEY-03 (partial), AC-LANG-05 (partial), AC-LANG-06 (partial) | 05, 06 | `play/`, `app/`, `game/`, `i18n/` | - | todo |
| 08 | Motion | Reveal, refusal, win and keys move as designed, and nothing moves for who asked for it | - | 07 | `game/`, `play/`, `shared/` | - | todo |
| 09 | Saving | The game survives a reload, and works when the browser does not save or the saved game is damaged | AC-GAME-09, AC-GAME-11, AC-GAME-12, AC-DAY-05 | 08 | `storage/`, `play/`, `i18n/` | - | todo |
| 10 | Languages | The player changes the language without losing a game, and `/` opens the right one | AC-LANG-01, AC-LANG-02, AC-LANG-03, AC-LANG-04 | 09 | `play/`, `storage/`, `app/`, `i18n/` | - | todo |
| 11 | New word | The countdown, and the change of day with the page open | AC-DAY-04, AC-END-01 | 10 | `play/`, `shared/`, `i18n/` | - | todo |

## Phase 3: the complete game

| # | Slice | Goal | Criteria | Depends on | Modules | Shared files owned | Status |
|---|---|---|---|---|---|---|---|
| 12 | Statistics | Each finished game counts once, and the window shows the numbers, the streak and the bars | AC-STAT-01, AC-STAT-02 (partial), AC-STAT-03, AC-STAT-04, AC-STAT-05 | 11 | `stats/`, `storage/`, `play/`, `i18n/` | - | todo |
| 13 | Sharing | The result is copied without any letter, or shown when it cannot be copied | AC-END-02, AC-END-03 | 12 | `share/`, `play/`, `i18n/` | - | todo |
| 14 | Help | The window explains the rules and the time of the new word | AC-HELP-01, AC-HELP-02 | 13 | `help/`, `play/`, `i18n/` | - | todo |

## Phase 4: ready for everyone

| # | Slice | Goal | Criteria | Depends on | Modules | Shared files owned | Status |
|---|---|---|---|---|---|---|---|
| 15 | Hard cases | Two tabs, data of a newer version, late replies and a device that sleeps behave as in the architecture | AC-STAT-02 (partial) | 14 | `play/`, `storage/` | - | todo |
| 16 | Operation | The hourly test warns by email, and the limit of calls by address works | - | 05 | `.github/` | `.github/workflows/hourly.yml` | todo |
| 17 | README | A visitor understands the project, sees it and runs it, in one page | - | 15 | `README.md` | - | todo |
| 18 | Publication | The checks by hand of the architecture pass on real devices and on Vercel, and the game counts as published | - | 15, 16, 17 | documents, and what the checks find | - | todo |

Slices 03 and 04 can run at the same time, and so can 16 and any slice after 05. The others share a module, mostly `play/`, so they run one after another.

Status: todo, doing, done (with the PR), dropped. Each slice changes only its modules, and a shared file passes to another slice only after the one that owns it is merged.

## Numbers of the requirements

They have no ID, so they are listed here.

| Number | Slice |
|---|---|
| Cost, and 500 players a day | 02 and 05 measure the server. 18 measures a whole player |
| Content visible in 2.5 s | 01 puts the limit of JavaScript in CI. 18 measures it |
| First mark in 1 s | 02 and 05 measure the server. 18 measures it on the screen |
| Accessibility, width from 320 px, browsers | Every slice with a screen, from 06 on, by automatic tests. 18 on real devices and with a screen reader |

## What waits for the user

- Every spec, and the merge of every slice that is not of low risk
- 02: the account and the project on Vercel, and the authorization to put the first version on an address used only for tests
- 03: any word that the check finds doubtful in the lists of answers
- 05: the secret of the answers, created and kept by the user
- 06 to 14: mockups, only of what the reference screens do not show
- 16: the rule of the firewall on Vercel
- 18: the devices, and the authorization to publish
