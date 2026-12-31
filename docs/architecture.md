# Architecture

**Status:** approved on 2026-12-27, after two independent reviews. How the system in the [requirements](requirements.md) is built. The reasons are in the [ADRs](adr/).

## Overview

A static page. There is no server: everything runs in the browser, and the build produces files that any static host can serve, from any path. The only requests are for the game's own files. Fonts are part of the build, so no third party learns who plays.

At runtime the only libraries are React and React DOM. State, translation and storage are small enough to be the project's own code.

## Modules

The code is divided by domain, after [Bulletproof React](https://github.com/alan2207/bulletproof-react/blob/master/docs/project-structure.md), with stricter limits: they are set for each **part**, a folder of a domain, and not for the whole domain. So the screens of a domain may use buttons and texts while its rules still use nothing. Why, and when to choose another structure: [ADR 0004](adr/0004-code-by-domain.md).

Everything goes one way: `src/shared/` → `src/features/` → `src/app/`.

### What each one is

| Module | Responsibility |
|---|---|
| `src/features/game/` | One game: plain form, marks, attempts, win, loss, giving up. Its board, keyboard, end panel and help |
| `src/features/stats/` | Statistics and streaks from finished games, and their dialog |
| `src/features/daily/` | Current date in Brasília, time left, answer of a date. Receives the time |
| `src/features/words/` | The lists of each language, loaded on demand: is it accepted, its accented form, its answers |
| `src/features/storage/` | Reads, checks and writes saved data. The only place that touches `localStorage`, except the script of the theme in `index.html` (see Styles) |
| `src/features/i18n/` | Texts in both languages and the choice of language |
| `src/features/session/` | Joins the domains above for the current slot, and offers it to the screens. What the player chooses, how the game moves, and what is shared |
| `src/shared/` | Buttons, dialog, icons and input, which know nothing of the game |
| `src/app/` | The entry, the page of the game, the page with every state, and the styles of the whole page |
| `tools/words/` | Builds the word lists from their sources. Runs by hand, never in the browser |
| `tools/webkit/` | Runs the page tests in WebKit, inside the Docker image of Playwright. Runs by hand |

### What goes in each folder

A domain has only the folders it needs, and no loose file.

| Folder | What goes there |
|---|---|
| `model/` | Rules and data, without React. In `game`, `stats` and `daily`, pure functions, without the browser either |
| `components/` | What is drawn, with its styles beside it |
| `hooks/` | React hooks of the screens |
| `stores/` | What holds the state and saves it. Only `session` has one: `useGame`, with its parts. `games.ts` has the games of the four slots, `records.ts` their statistics and `lists.ts` the words, all three without React. `gameSession.ts` is what the screens receive. `useShown` is what is on the screen, `useDateChange` notices another date, `useChoices` keeps what the player chose, and `useSavingRefused` the notice of not saving |
| `utils/` | Functions and constants that draw nothing |
| `assets/` | Files that are not code |

A test stays beside what it tests. There is no `index.ts`: each file is imported by its own path, because an index hides which part is used, and the check could not see it.

### What each part may use

A part may use itself. What is not here is refused. "Shared" is the three folders of `src/shared/`.

| Part | May use |
|---|---|
| `game/model`, `daily/model`, `i18n/model` | nothing |
| `stats/model` | types of `game/model` |
| `words/model` | `game/model/plain.ts`, and `words/assets` |
| `storage/model` | types of `game/model` and `stats/model` |
| `session/model` | `game/model`, types of `storage/model` and `words/model` |
| `session/stores` | every `model` |
| `session/utils` | `i18n/model`, types of `session/stores` |
| `session/hooks` | shared, `session/model`, `session/utils`, types of `session/stores` |
| `session/components` | shared, `i18n/model`, types of `session/model` |
| `game/hooks` | shared, types of `game/model` |
| `game/components` | shared, `game/hooks`, types of `game/model` and `i18n/model` |
| `stats/components` | shared, types of `stats/model` and `i18n/model` |
| `shared/components` | `shared/hooks`, `shared/utils` |
| `shared/utils` | `shared/hooks` |
| `shared/hooks` | nothing |
| `app/pages` | shared, `i18n/model`, every part of `session` but `session/stores`, of which only `useGame.ts` and the types of `gameSession.ts`, the components of `game` and `stats`, types of `game/model` |
| `app/states` | shared, `app/styles`, `i18n/model`, the components of `game`, `stats` and `session`, `session/hooks` |
| `app`, the files right in it | `app/pages`, `app/styles` |
| `tools/words` | `game/model/plain.ts` |
| `tools/webkit` | nothing |

So, apart from types, only `session/stores` reaches what is saved, the words, the date and the counting, and only the page of the game may use it.

`npm run check:boundaries` fails when a part uses one it may not. Its rule, `eslint/module-boundaries.ts`, reads this table in `eslint/may-use.ts`, so both change together. A new part, or a new line of what one may use, is approved by the user, as any change in the architecture (decided on 2026-12-30, in place of the freeze of 2026-12-28). Code in a folder that is not in the table is refused, also in `words/assets` and `app/styles`, which hold none. Test files are exempt, so no other file may import them. No `model` may use React. A path the rule cannot read (`import.meta.glob`, or an `import()` that is not plain text) is refused too. `plain.ts` has the plain form and the check of the five letters. It imports no file and no package, not even types, so whoever uses it gets nothing else. A file or folder that could be loaded in place of one that the table names (`plain.mts`, `useGame/`) is refused.

What the check does not see is left to review:

- Scripts inside `index.html`
- Files loaded in ways the rule takes for a package or a plain call: `createRequire`, a renamed `require`, `module.require`, `import.meta.resolve`, `/// <reference>`, `declare module`, a `file://` address and a `#` alias of `package.json`
- Code inside a folder named `node_modules`, which ESLint skips
- What `useGame.ts` exports again from the other files of `session/stores`, and the types of those files that `session/hooks` or `session/utils` export again, because the rule reads paths and not names
- The use of the browser or of the clock in the pure rules (`game`, `stats`, `daily`)
- Styles, fonts and tests out of place, because the check reads only code, and tests are exempt

## Flows

**A guess.** The page sends letters to `session`. On Enter, `session` asks `words` for the accepted form, `game` returns the new state, the marks are worked out from it, `session` saves it in the same step, before the page is drawn again, and the page reveals it. The result is decided and saved before the animation starts, so closing the page during it loses nothing. Switching mode or language, or opening a dialog, ends the animation at once. The exception is the notice of not saving: it always waits for the end of a reveal, and of the wave of a win.

**Session.** `useGame` keeps the game of each of the four slots, and gives the screens one object with the one on the screen: its language, its mode, the identifier of the game, the status (`loading` until the words arrive), the accepted guesses with their marks, the letters typed, the best mark of each key, the answer once the game ends, whether it was given up, the date of a daily game, with which the page builds the shared text, why the last guess was refused, and, once a daily game ends, the seconds until the next word, which are 0 when the date has changed. For a daily game that has not ended, `ofPastDate` tells whether its date is no longer the current one. It also has the statistics of the slot, as last read or counted, which follow the date and the game on the screen. It is changed only by `press` (a capital letter, `enter` or `backspace`, from either keyboard), `chooseMode`, `chooseLanguage`, `playAgain` (another free game, or the daily word of the current date), `giveUp`, which compares the date first, as `press` does, and gives up nothing when the board changed, `dismissRefusal` and `readStatistics`, called when their dialog opens, and by the date. Letters typed and not sent stay in memory, in the game of their slot, until it is given up. The mode is shared by both languages. What a press does is a pure function, `state.ts`. The same object has the theme the player chose (null while it follows the system), `chooseTheme`, and `savingRefused`: one for every game, the statistics and the choices, true from the first refusal until the notice is closed with `dismissSavingRefused`, and never again in that visit. The game still tries to save at each change. How long a message stays is up to `useMessage`, of the screens.

**Statistics.** A game is counted in the step that saves its end, right after it. The only one never counted, also when it is read from the browser, is a free game given up without an accepted guess. One read from the browser already finished, whose statistics were not saved, is counted then, also a daily one of an earlier date, before the new word takes its place. The entry is read right before counting, because another tab may have counted that game, and when the dialog opens. `records.ts` keeps the last numbers known of each slot. Once the browser refuses to read or write an entry, they go on only there, until the page closes. Each game counted tries to write them again, unless it was reading that failed, because that would erase numbers that nobody knows. The current streak of the daily word goes back from the current date. That date, and the one of a daily game still open in this page, are skipped while they have no result, and later dates, left by a wrong clock, are ignored. The best streak is the longest run of dates won, and never less than the current one, which may skip an open date.

**Input.** One listener on the window, `usePhysicalKeyboard`, receives the physical keyboard. It changes in the same step that draws the board, so no letter is lost from the moment the outline of the row shows. It also makes the click of a control reached with Tab, because browsers repeat theirs while Enter is held. No click or touch gives a control the focus, so a control has it only when it came from the keyboard, or when a closed dialog or language menu gave it back, and only then Enter and space are for it (AC-INPUT-06). `:focus-visible` does not tell: Chromium turns it on after a click followed by Backspace. During a game a letter takes the focus away, even a sixth one. The keys of the screen act on pointer events, in `useKeyPresses`, because browsers send no `click` for two fingers at once. A `click` counts there only without a pointer (`detail` 0).

**Dialog.** `Dialog` is a `<dialog>` opened with `showModal`, which keeps the page behind out of reach and gives the focus back when it closes. It gives the focus to its main button or, when it has none, to its X. Enter and space activate the button with the focus, which Tab moves among those of the dialog. Every press gives it back to the one that had it at first, as it begins, also a press that the page ignores: `lastInput.ts` tells the dialog. Esc closes it, which when giving up means to keep playing. The dialog of giving up belongs to one game, and closes when another identifier takes its place. The arrow keys scroll what does not fit. While it is open the listeners of the page are off, and it has its own for the keyboard, because browsers would close it with a second Esc even when the first was prevented. The language menu, `LanguageMenu`, is not a dialog: the page behind is not inert, and the menu closes as soon as it scrolls. It shares with the dialog that the listeners of the page are off and it has its own, and the two files below. It catches on the window a press begun outside, closes, and lets nothing else have that press. The notice of not saving, and what the end panel does, wait until it closes, and so they do for the statistics, the help, the dialog of giving up and the one of the failed copy, which waits for the others too. `lastInput.ts` writes on `<html>` whether the last input was the keyboard, which decides the outline of that button and of the options, the label of a button that receives the focus, and whether the closing menu gives the focus back. `ignorePresses.ts` makes the whole page ignore touches and clicks for 500 ms, when a dialog opens and when it closes: it catches them on the window, before anything else. The same goes for a press that was going on at that moment. When the language menu opens, only that press and its button are ignored, and when the width of the mode switch changes, only the switch and its flag. Where two of these meet, the whole page wins. While a dialog is open, the strip of a scrollbar that takes room has the color of the veil over the page, painted by the background of `<html>`. The end panel scrolls the page until it is whole, also for a saved finished game, and takes the focus only when the game has just ended: both only when no dialog and no menu covers it, and only once. Its buttons in the daily word are others when the date changes, so a press going on over an old one does nothing. When an old one had the focus, or a dialog has to give it back, the title takes it. After switching the mode or the language it does neither, also under a notice that opens with the switch: the page is at its top, and the focus stays on the control that switched, if it was there.

**Sharing.** `sharedText.ts` builds the text from the game on the screen, and `useSharing` gives it to `navigator.clipboard` in the press itself, as browsers ask. The answer may take long, so what is on the screen is looked at again when it arrives. Confirmed, the message shows only over the same game with nothing covering it, and otherwise never. Refused, or with no clipboard, as on `http`, the text waits until nothing covers the page and nothing is being revealed, and then opens `CopyFailed`. Only the last text waits. The one already in the open dialog does not open it again, and that of another game waits until it closes. In that dialog the whole text is selected as it opens, at each click on it, and each time a control gets the focus, because WebKit erases the selection when the X loses it. `user-select: all` alone would not do it, because `Dialog` prevents `mousedown`. A listener of `copy` always gives the whole text, as plain text, whatever is selected.

**Motion.** `session` has the result at once, and `useBoardMotion` delays only what the page shows of it: the results of the five pieces, the keys, the end panel and the input. Each step is released when its animations are over, finished or cancelled by anyone, never by a timer beside them, so the game is never stuck. A turn is two animations, one for each half, because the end of the first is when the result shows. Only one guess more in the same game moves. Another game, new or saved, has another identifier, and always appears still, with the colors of its own keys: what was moving stops. A press going on belongs to that identifier too, so it is cancelled when another game takes the place, by switching or by the date. That includes Backspace held on the physical keyboard, whose repeats then do nothing until it is pressed again. Opening the language menu, the statistics or the help ends what is moving, and shows its result at once. With reduced motion no animation is created, and turning it on cancels those that are running. The curves and durations are in `motion.ts`, except those of a dialog, which are in its styles because they depend on the width of the page.

**Opening.** Choose the language (the one saved, or the first of the browser that the game has) and the mode, load the list, read the slot, compare the date (daily only), then show the board. A game is read, or started and saved, when its slot is first shown. The page frame appears before the list arrives, and the mode and the language can already be switched.

**Choice of language.** The texts and `lang` change at once, over an empty board until the list arrives. Only the list of the language on the screen is requested, and once: `session` remembers those that arrived and those on their way, and forgets one that failed, so that choosing its language, even the current one, asks again. A list that arrives after the player has left its language is kept, and starts and saves no game. After a choice in the menu, the language on the screen is saved when its list is there, so a reload before that opens the language of before. Without a choice, nothing is saved, and each load follows the browser.

**Change of date.** The date of the daily board is compared with the current one when its slot is shown, at the start of each second while it is on the screen, when the page becomes visible, and before each key. Any other date counts as changed, an earlier one included. The first time the slot is shown since the page loaded, a changed date replaces any game. Later it replaces only an unfinished board without accepted guesses (AC-MODE-09), and a key that finds it changed is lost, because it was for the old board. A game with guesses stays, with its own date, and its panel offers the new word, which is the one of the date in which the button is pressed. If the clock is back at the date of the finished game, the button starts nothing.

**Daily word.** The answers of each language have a fixed, shuffled order. The number of days since a fixed first date, in the `America/Sao_Paulo` zone, picks the position, and starts over at the end of the list. The first date is 2027-01-01, and the remainder is never negative, so earlier dates also have a word. The time left takes a day in Brasília as 24 hours, because Brazil has had no daylight saving time since 2019: if it returns, the time left is an hour wrong on the days it begins or ends, and the date and the word are still right. Changing the list or its order changes which word belongs to each date, so new answers are only added at the end. That protects the dates until the list first starts over, almost three years with 1,000 answers. An answer that has to leave is replaced by another in the same position.

**Free play.** A random position among the answers, skipping the daily word of the current date: one draw among all the others, never repeated, because the tests replace `Math.random` by a constant.

## Saved data

In `localStorage`, in JSON. For each slot, one entry with the current game and another with the statistics. One more for the choices (language, theme, last mode). Each has a version number:

| Entry | Content |
|---|---|
| `token.game.free.pt`, `token.game.free.en` | `{ version: 1, id, game }`, saved when the game starts, at each accepted guess and when it is given up |
| `token.game.daily.pt`, `token.game.daily.en` | `{ version: 1, id, date, game }`, saved in the same moments. The date is the one in Brasília, as `2027-01-05` |
| `token.stats.free.pt`, `token.stats.free.en` | `{ version: 1, last, wins, losses, streak, best }`. `last` is the identifier of the last game counted, and `wins` has six numbers, by number of guesses. Valid: a `last` that is not empty, whole numbers from 0 up, and `streak` ≤ `best` ≤ all the wins |
| `token.stats.daily.pt`, `token.stats.daily.en` | `{ version: 1, first, results }`. `first` is a date, and `results` has one character for each date from it on: `1` to `6` for a win, `X` for a loss, `-` for none. Valid: at least one result, no other character, and no `-` at either end. A date before `first` is added at the beginning |
| `token.choices` | `{ version: 1, language, theme, mode }`, each one only after the player chooses it. `language` is `pt` or `en`, and `mode` is `daily` or `free`. One that is not valid counts as absent, and the others are kept |

A saved game is checked in two steps. `storage` checks the entry: JSON, version, types, words in capitals and NFC, and a date that exists. `session` plays the game again with the rules, giving up included, and refuses it when they throw or give a different game. A daily game of today goes on with its own answer, even when the list has another. A refused entry counts as absent, and a new game takes its place. Saving is refused when reading or writing throws.

Older versions are converted, never erased. An entry of a newer version, left by a newer build in another tab, is never overwritten: the game works without saving, with the notice. That comes with slice 13: until then it is replaced, and no version 2 exists yet.

The entry of a game holds its identifier, its date (daily only) and, beside them, the game of `game/model`: its answer, its accepted guesses in the form shown and whether it was given up. The identifier and the date never go inside that game. The identifier comes from `crypto.getRandomValues`, because `crypto.randomUUID` does not exist on `http`, and tests replace `Math.random`. Words are stored with composed accents (NFC), and a winning guess in the form of the answer. Marks are calculated again when read, never stored. A finished game is counted once: the statistics of free play keep the totals, both streaks and the identifier of the last game counted. Those of the daily word keep the result of every date played, one character per date since the first, and everything shown is worked out from it and the current date. So the order in which games end does not matter, and no date counts twice.

**Two tabs** (comes with slice 13; until then each tab writes what it knows, without reading again): when another tab saves the same slot, this one shows the saved game. The exception is an unfinished daily game: its tab ignores saves of another date, finishes it, counts it, and does not overwrite the game of the newer date. Before each write, and when the page becomes visible again, the saved data is read again: only what changed is replaced, and a game already finished or replaced in another tab is not brought back. Language, theme and mode chosen in one tab reach the others when they load.

## Limits

| What | Limit |
|---|---|
| Accepted words, without counting accents | 8,896 (Portuguese) and 6,506 (English), measured |
| List of one language, compressed (gzip) | up to 25,000 bytes, checked by `npm run check:unit`. Measured: 24,253 (Portuguese) and 17,907 (English). In Portuguese there is room for about 200 more words |
| First load, compressed (gzip), with one language | up to 200 KB (200,000 bytes, checked by `npm run check:size`): React 69, fonts 67, list 25, and 39 for the code and styles of the game |
| Saved data | under 20 KB in total, far below what browsers allow. Daily results take less than 1 KB a year for both languages. A daily game finished with the clock of the device decades away fills the years between, about 20 KB for 1970, and is accepted |
| Reveal of a guess | up to 2 seconds, and typing the next guess is accepted as soon as it ends |

## Styles

CSS Modules, one file beside each component. The colors of both themes are variables named by role, defined in one file, `src/app/styles/themes.css`, and no component has a color of its own: `check:unit` refuses a literal color anywhere else in `src/`. The theme follows the system. `data-theme="dark"` or `"light"` on `<html>` replaces it. A small script in the `<head>` of `index.html` puts there the theme chosen before, ahead of the first paint: on a slow first load, the modules arrive about a second after it, and the other theme would flash (decided on 2026-12-28). It only reads the theme, changes nothing else, and does nothing when `storage` would not accept the choice, or cannot read it.

`states.html`, at the root, shows every component in each state it can receive at rest, not in motion, except the page frame, the game page and its parts (the files beside it in `src/app/pages/`), with a button to change the theme. It is only for development: `npm run dev` serves it at `/states.html`, and the build never includes it. A new component, or a new state, goes there too, in the file of its domain in `src/app/states/`.

The page frame reaches the edges of the screen (`viewport-fit=cover`) and keeps everything out of the safe areas at the bottom and at the sides. At the top, only the message counts it. It also decides the size of the pieces: its style has the sum of the heights around the board, which changes with them.

## When something fails

| What fails | What the player sees |
|---|---|
| The word list does not load | From slice 13, a message with "try again". The board does not accept letters. The language can still be changed, and a new language is saved as the choice only after its list loads |
| Storage is refused or full | The game works, with one notice that progress will not be kept. The statistics go on growing until the page closes |
| Saved data is damaged | That entry starts again, and the others are untouched. Statistics that start again count the finished game saved in their slot |
| Saved data is of a newer version | From slice 13, it is left as it is, and the game works with one notice that progress will not be kept |
| The answer of a saved game left the lists | It is still accepted as a guess in that game |
| Copying the result | The text appears, to be copied by hand |
| An unexpected error in a screen | From slice 13, a message with a button to reload. Saved data is kept. If it happens again after the reload, a second button starts the current game again and keeps the statistics |
| The clock of the device goes back | The daily word of that date is shown, or offered when there is a game with guesses on the screen. Back at the date of a finished game, the time left returns. Dates already counted are not counted again |

## Word lists

Sources and licenses are in [ADR 0003](adr/0003-word-lists.md). The generated lists are committed, so building the game needs no download. Their license notices, in `public/licenses/`, go with the build.

`npm run words` builds them again. It downloads the sources once, to the folder `token-words` of the temporary folder of the system, and refuses a file whose SHA-256 is not the one in `tools/words/sources.ts`. The files kept by hand are beside it: the answers of each language, and the Portuguese words added and removed. An answer that is not in the final list, or two with one plain form, stop the tool.

The page loads `pt.txt` or `en.txt`, of `src/features/words/assets/`, with `fetch`, because browsers may remember a failed `import()`. An answer that is not a list, such as a page with status 200, counts as a failure. Each has the other words, an empty line, and the answers in their fixed order, which the tool never changes. An answer appears among the other words only as another spelling, when that one is more common (`SABIA` for the answer `SABIÁ`). This order and one word per line are what keep Portuguese under its limit.

## Tests

| Level | Tool | Covers |
|---|---|---|
| Rules | Vitest | `game`, `stats`, `daily`, `words`, `storage`. Most of the tests are here |
| Components | Testing Library, on Vitest | Keyboard, labels, messages. Dialogs and the game in English are tested in the browsers |
| Whole game | Playwright, with axe | Main paths: a win, a loss, reload, switching slots, Enter after clicking a key, 320 px without sideways scroll, accessibility in both themes |

Whole-game tests run in Chromium, Firefox and WebKit (the engine of Safari), in phone and computer sizes. Playwright does not officially support Arch Linux, the author's system, so WebKit does not start there: `npm run check:webkit` runs it inside the Docker image of Playwright, and it has to pass on GitHub. Tests set the date and the random choice themselves (`tests/helpers.ts` gives every page its own clock), and never depend on the date or on how fast the machine is. Some let time pass for real, to see that nothing happens or that a whole motion ends. The random choice is `Math.random`, replaced by a constant, because React calls it too: the build has no other door for tests. Two fingers, sliding, and a held or cancelled touch are tested with real touches, which Playwright gives only in Chromium. An event made by a script does not count as proof of them. What was copied is pasted into a field that accepts formatting, which a plain one would hide. Chromium has the permission `clipboard-write`, only in its own project, because the others refuse to start with it. The browser of the tests prefers Portuguese, except where a test says another language, as in `tests/languages.spec.ts`. Every test runs with reduced motion, except those of `tests/motion.spec.ts` and the groups with motion of `tests/saving.spec.ts`, `tests/daily.spec.ts`, `tests/languages.spec.ts`, `tests/statistics.spec.ts`, `tests/giving-up.spec.ts`, `tests/help.spec.ts` and `tests/sharing.spec.ts`, which hold the animations at a chosen time or let them run.

## Tools

Vite builds, npm installs, ESLint and Prettier check, typescript-eslint and eslint-plugin-react-hooks included, and GitHub Actions runs everything on each pull request. TypeScript stays on version 6.0 while typescript-eslint does not accept 7 (checked on 2026-12-27). The tools named in this document are approved dependencies, with these support packages, used only in development (approved on 2026-12-27): `@vitejs/plugin-react`, `jsdom`, `@testing-library/dom`, `@types/react`, `@types/react-dom`, `@types/node`, `@eslint/js` and `globals`. Any other needs the user.

**Limits of the code.** `npm run check:code` refuses in `src/`, `tools/` and `eslint/`, apart from the tests, what is over these limits (approved on 2026-12-30). Why these: [ADR 0005](adr/0005-code-guards.md).

| Limit | Value |
|---|---|
| `complexity` and `sonarjs/cognitive-complexity`, for each function | 15 |
| `max-lines-per-function`, without blanks and comments | 120 |
| `max-lines`, for each file, without blanks and comments | 300 |
| `max-depth` | 3 |
| `max-params` | 4 |

The same code follows the recommended rules of `eslint-plugin-sonarjs`, and has no type assertion that TypeScript cannot check. `src/` also follows those of `eslint-plugin-react-you-might-not-need-an-effect`, and writes nothing to the console. The unit tests follow the recommended rules of `@vitest/eslint-plugin`, and the page tests those of `eslint-plugin-playwright`: they refuse a test that calls no `expect`, and one left alone with `.only` or left out with `.skip` or `fixme`. In a page test, no result is checked under a condition, where it may never be: `playwright/no-conditional-expect` refuses an `expect` there, and `no-restricted-syntax` a helper named `expect...` (approved on 2026-12-30). A step that only takes the page to a state may depend on a condition, in a helper outside the test. Every rule is an error, and no comment turns one off anywhere. Those that are off have the reason beside them, in `eslint.config.js`. Comments that make jscpd or knip stop reporting are refused too (approved on 2026-12-30). The other ways to write a test that never runs or proves nothing are left to review, such as `test.skip(true)`, `test.fail`, `test.todo`, `test.skipIf`, or a helper named `expect...` that expects nothing. So are the results under a condition that the rules do not see: a condition hidden in a helper, a helper that checks and has no `expect` in its name, or is called as a member of an object or in a `catch`, an `expect` after an early `return`, a condition in a `beforeEach`, and a loop that may run zero times.

**Unused and copied code.** `npm run check:unused` runs knip, which refuses a file of code, an export or a dependency that nothing uses. What only a test uses counts as used. It does not see styles: a `.css` file, or a class in one, that nothing uses is left to review. So is a `knip` key in `package.json`, which knip joins with `knip.json` even when the command names that file. `npm run check:copies` runs jscpd on the `ts`, `tsx` and `css` of `src/`, `tools/` and `eslint/`, without the tests, and refuses a copy of 50 tokens or more. ESLint does not read `.css`, so a comment in a style that hides a copy from jscpd is left to review. So is one of the marks of jscpd inside a string, which it obeys too, and no rule refuses. Its `boundaries` also refuse code of a `model/` that appears out of its folder, copied or with other names. That adds to the limits between modules, which see who imports and not who copies. A path there that matches no file protects nothing, and jscpd only warns.

These development dependencies were approved on 2026-12-30: the plugins of ESLint above, `knip` and `jscpd`.
