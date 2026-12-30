# Slice G2: code guards

**Goal:** unused code, copied code, weak tests, and a page that reaches inside the store fail `npm run check:fast`. `tools/` and `eslint/` get the limits that `src/` has, and a command shows which mistakes the unit tests would miss.

**Criteria:** none new. Nothing changes for the player.

**Modules it may change:** `eslint/`, where a second file is fine, `tools/`, `tests/`, the configuration files and the documents. In `src/`, only what the two copied styles need, in `Control`, `Button`, `IconButton`, `Dialog`, `LanguageMenu` and `ModeSwitch`, the word `export` of `MarkedLetter`, the sample of the help in `app/states`, and the check of five letters in `game/model/plain.ts` and `words/model/words.ts`.

**Read:** [architecture](../architecture.md): Modules, Styles, Tools. [ADR 0005](../adr/0005-code-guards.md).

## Decisions already made

Approved by the user on 2026-12-30. All but Stryker was tried on 6f48f0a, the code of G1, and the numbers come from there. Stryker was tried on 683cadd, where the four `model/` it reads are the same.

- **New development dependencies:** `@vitest/eslint-plugin` 1, `eslint-plugin-playwright` 2, `knip` 6, `jscpd` 5, `@stryker-mutator/core` and `@stryker-mutator/vitest-runner` 10
- **Rules**, in `eslint.config.js`, all as errors. Some of the `recommended` sets come as warnings and have to be raised:

| Where | Rules |
|---|---|
| Everywhere | `eqeqeq`, `no-param-reassign`, and of typescript-eslint `no-shadow`, `switch-exhaustiveness-check`, `consistent-type-imports`. And `noInlineConfig`: no comment turns a rule off, in the tests either |
| `tools/`, `eslint/`, without tests | `recommended` of sonarjs, the limits of `src/` with the same values, and `no-unsafe-type-assertion`, also in a `.jsx`, as in `src/`. Not `no-console`: the tools write to the terminal |
| `*.test.ts(x)` | `recommended` of Vitest, with `valid-expect` accepting a message (`maxArgs: 2`) |
| `tests/` | `flat/recommended` of Playwright. `expect-expect` also counts the helpers whose name begins with `expect`. The two named `check` get such a name, because `check` is also what Playwright calls a click on a checkbox. `no-skipped-test` with `allowConditional`, for `test.skip(condition, reason)` |

- **Off, with the reason beside each:** in `tools/`, `sonarjs/no-os-command-from-path` and `sonarjs/no-alphabetical-sort`. In `tests/`, `no-wait-for-timeout` (some tests let time pass), `no-conditional-in-test` (they differ by browser and size), `no-networkidle` (the network of the game does become quiet, because it only downloads its own files, and the test of the size needs all of them; the rule also misses `page.reload`), and `no-conditional-expect` only until G3, which corrects its 46 cases and turns it on
- **`check:unused`** runs knip. What only a test uses counts as used
- **`check:copies`** runs jscpd on the `ts`, `tsx` and `css` of `src/`, `tools/` and `eslint/`, without tests. A copy of 50 tokens or more fails, in any number of lines: the 5 lines that jscpd asks by default become 1. It ends well even with copies, unless `--exit-code=1`. A `ts` and a `tsx` are compared too (`crossFormats`)
- **The `boundaries` of jscpd**, in the same command: code of `src/features/*/model/` may not appear, copied or with other names, out of its folder. It adds to `eslint/module-boundaries.ts` and does not replace it: that one sees who imports, and this one who copies. With its default values, and `semantic` disabled, because it needs a model of 548 MB
- **`app/states` may use `i18n/model`**, as `app/pages` does: a new entry in the table of the architecture, in the rule and in its test
- Both enter `check:fast`
- **`check:mutation`** runs Stryker on `src/features/{game,stats,daily,storage}/model/`, with no minimum. It keeps its last result in a file ignored by Git, and tries again only what changed. By hand: not in `check`, nor in CI
- **The page and the store:** from `session/stores`, `app/pages` may use only `useGame.ts`, and the types of `gameSession.ts`. Any other file there is refused, also only its types. `import type` from `useGame.ts` is fine. The other parts keep what they may use. The rule reads paths, not names, so what `useGame.ts` exports again is left to review
- No exception by file, no freeze, no looser value. If a rule is wrong about good code, ask
- **Everything reported today**, to settle here:

| Where | What |
|---|---|
| `eslint/module-boundaries.ts` | 6 `no-unsafe-type-assertion`, 1 `no-nested-conditional`, 1 `super-linear-regex` |
| `tools/words/sources.ts` | 1 `super-linear-regex` |
| `tests/` | 9 `no-shadow`, 5 `no-force-option`, 2 `consistent-spacing-between-blocks`, 1 `prefer-to-have-count`, 1 `prefer-web-first-assertions`, and 8 comments that turn `unbound-method` off. They keep `setItem`, `getItem` or `animate` to call it later. The rule accepts it in two steps: `Storage.prototype` in a constant whose type has the function as a property, with its `this`, and the function taken from there |
| knip | The type `MarkedLetter` is exported and only its own file uses it |
| jscpd | Two pieces of style: the colors of the chosen option (`LanguageMenu` and `ModeSwitch`), and the outline that shows only after the keyboard (`LanguageMenu` and `Dialog`). All these buttons are a `Control`, so each piece goes there once, and only a button that asks for it gets it: no other changes |
| jscpd, `ts` with `tsx` | The texts of the help, in `i18n/model/pt.ts` and as a sample in `app/states/gameStates.tsx`. The page of states uses the real ones |
| jscpd, `boundaries` | `isPlayable` of `tools/words/lists.ts` and `isFiveLetters` of `words/model/words.ts`. One function, in `game/model/plain.ts`, which both may use. The tool still takes only small letters, and the game both |

- `eslint/module-boundaries.ts` is near two limits: 263 of 300 lines, and 111 of 120 in `create`. The table written again in its test changes too
- **Two tests that are missing**, found in the review of G1. The game is right, and no test would notice the mistake. Both are page tests, in `tests/`:
  - The player chooses a language while its words load, and they arrive with a finished game: the flag leaves, the mode switch grows, and it ignores presses for 500 ms. The mistake is `languageChosen` of `useGameChanges.ts` never being set. `useGame.ts` has another with the same name, which is not the one
  - The page opens with an unfinished game, free or of the current date: its entry is only read, never written. With a browser that refuses to write, the notice of not saving does not appear. The mistake is in `openSaved`, of `games.ts`

## Risky cases

| Case | Result |
|---|---|
| A copied style moves to one place, and the order of the styles changes, which differs between the build and `states.html` | Every element computes the same styles as before, in both |
| The 5 `force` press or point at controls that are disabled | The test still presses there, with the real mouse at that place, brought into view first, and confirms that the pointer is over the control. It still proves that nothing answers |
| A test is corrected for a rule | It proves the same as before, or more. In `sharing.spec.ts`, the text of the box is still compared with its line breaks, which `toHaveText` ignores. In `game.spec.ts:284`, the count is still read once: a message leaves by itself in 2 seconds, and `toHaveCount` would wait for that |
| The page imports `gameSession.ts` not only for its types, `games.ts`, or the folder `session/stores`, in each way of writing an import that the rule reads | Refused |
| `states.html`, which only the development server opens, and tools that only a script calls | Not reported as unused |
| Stryker stops halfway and leaves its temporary folder or its reports in the project | Git and every other check ignore them. The folder is not inside `node_modules`, where Stryker finds no tests |
| `eslint.boundaries.config.js` | Works alone, as before |
| The path of a rule of `boundaries` matches no file | jscpd only warns, and passes. The planted copies show that the rule protects the seven `model/`. In the trial, `src/features/*/model` protected nothing, and `src/features/*/model/**` did |
| One check of five letters, for the tool and the game | Both answer as before, for every word of the lists, and for capitals, accents, "ß" and "ſ" |

## How to verify

- `npm run check` and `npm run check:webkit` pass. The time of `check:fast` before and after is in the pull request
- Plant one case for each row of the table of rules, for each limit in `tools/` and `eslint/`, a test without `expect` and one with `.only` in Vitest and in Playwright, an unused file, export and dependency, a copy in `ts`, in `css` and from a `ts` to a `tsx`, a function of a `model/` copied to `app/pages` as it is and with other names, and each refused import of the page. `check:fast` must fail for each, by the rule or tool meant for it
- Compare the computed styles of every button before and after: in both themes, at rest, chosen, under the mouse, and with the focus of the mouse and of the keyboard, in the page and in `states.html`
- Break the game for each of the two new tests, and see it fail
- `check:mutation` ends with a report. In the trial, before G1: 505 mutants, 16 survived and 1 had no test, in 95 seconds with 4 at a time. The pull request lists those that survive

## Lasting facts

- `AGENTS.md`: the new commands, and what `check:fast` has. The reviewer runs `check:mutation` when a slice changes one of the four `model/`, and reports what survives
- `docs/architecture.md`: the rows of `app/pages` and `app/states`, and in the list of what is left to review, the line on `session/stores` is now only about what `useGame.ts` exports again. In Tools, the limits of `tools/` and `eslint/`, and the new tools
- ADR 0005: its Decision, which says only `src/`, the new tools, why mutation is not in CI (its number is not a goal, and it takes minutes), and why not fallow (no independent comparison found)

## Not in this slice

- The 46 `expect` that depend on a condition: G3. Hooks of Claude Code: G4
- Tests for the mutants that survive, and any change of behavior: they are reported

## Decisions during the work

- 2026-12-30, by the user, with the slice already begun: `ts` and `tsx` are compared, `app/states` may use `i18n/model`, and the `boundaries` of jscpd are added to the rule of ESLint
