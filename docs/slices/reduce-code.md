# Slice G1: reduce the code

**Goal:** all the code of `src/`, apart from its tests, fits the limits below, and the limits fail `npm run check:code` from now on, with no exception for any file.

**Criteria:** none new. Nothing changes for the player, and no criterion may break.

**Modules it may change:** `app/`, `session/`, `shared/`, `stats/components`, `tests/` only for new tests, and `eslint.config.js`, `package.json`, its lock file and the documents.

**Read:** [architecture](../architecture.md): Modules, Flows, When something fails, Styles, Tools. The reasons for each order of steps are in the comments of the code: they move with it.

## Decisions already made

Approved by the user on 2026-12-30. The numbers were measured on 683cadd.

- **New development dependencies:** `eslint-plugin-sonarjs` 4 and `eslint-plugin-react-you-might-not-need-an-effect` 1
- **Rules for `src/` without tests**, all as errors: `recommended` of both, `no-console`, `no-unsafe-type-assertion` of typescript-eslint, and the limits:

| Limit | Value |
|---|---|
| `complexity` and `sonarjs/cognitive-complexity`, for each function | 15 |
| `max-lines-per-function`, without blanks and comments | 120 |
| `max-lines`, for each file, without blanks and comments | 300 |
| `max-depth` | 3 |
| `max-params` | 4 |

- `noInlineConfig` for all of `src/`, tests included: a comment cannot turn a rule off. There is none today
- **Off, with the reason beside each:** `sonarjs/prefer-read-only-props`, because the rules of hooks already refuse changing props, and `sonarjs/different-types-comparison`, because it is wrong about the press on the veil in `Dialog.tsx`
- No `eslint-suppressions.json`, no exception by file, and no value looser than these. If a file cannot fit without getting worse to read, or a rule is wrong about good code, ask
- **Everything these rules report today:**

| File | Why |
|---|---|
| `GamePage.tsx` | complexity 53, cognitive 34, function 275, file 370, one nested conditional |
| `useGame.ts` | function 294, file 361 |
| `StatesPage.tsx` | function 353, file 516 |
| `Dialog.tsx` | complexity 20, function 126 |
| `LanguageMenu.tsx` | complexity 19, one type assertion |
| `usePhysicalKeyboard.ts` | complexity 20, cognitive 18 |
| `ignorePresses.ts` | cognitive 16, one type assertion |
| `records.ts`, `ModeSwitch.tsx`, `Statistics.tsx` | two nested conditionals, one nested conditional, one type assertion |

- **Where the parts go:** what the page only draws, in `app/pages`. The state of sharing, of the dialogs and of the message, in `session/hooks`. Parts of `useGame`, in `session/stores`, and `useGame` stays the only one the page uses. `StatesPage` is divided in `app/states`, one file for each domain and one for `shared/`, each with several sections: the page keeps today's order, and its styles stay in one file. Parts of components that already exist are not added to it. The table of the architecture does not change
- A part is made because it has one subject that its name says, not to lower a number

## Risky cases

| Case | Result |
|---|---|
| Order in `useGame`: save the game, count it, show it | The same, before anything moves on the screen |
| The date changes with a press going on | `flushSync` still cancels the press before it ends on the new board |
| The words of a language arrive after the player chose another | They are kept, and the screen does not change |
| The browser confirms or refuses a copy with another game, a dialog, the menu or the notice on the screen | As in the [design](../design.md), Copy failed and Message: no late message. The dialog waits only while something covers the page or moves on it: over another game, it opens at once |
| The language menu opens while "Resultado copiado" is on the screen | The menu does not remove it. Its 2 seconds, a touch on it, the notice, a dialog and another game still do |
| "Resultado copiado" after a daily game, whose time left changes each second | The message still leaves after 2 seconds |
| The state changed while drawing (`setDialog`, `setCopied`, `setNotCopied`, `setPlayedHere`) goes to another hook | No extra frame is seen, no loop, and the notice still comes before the dialog of the failed copy |
| Callbacks passed to `useEffect`, or to `Dialog`, change at each drawing | They stay stable: the time of a message does not start over, listeners are not replaced |
| A component is divided, and React mounts it again | The focus, the animations and `key={id}` of the end panel stay as they are |

## How to verify

- No existing test changes, except the path of an import. `npm run check` and `npm run check:webkit` pass
- Each risky case has a test. Where none exists, write it first, in a new file, and see it pass on the code of today. Known to be missing: the message and the menu, the message and the time left, a copy confirmed under the notice, and probably the `flushSync` of `useGame`
- The HTML inside `#root`, and the attributes of `<html>`, are the same before and after, with the clock and the random choice held as in `tests/helpers.ts`, at 375 x 740 and 1200 x 760: loading, playing, refused word, won, lost, given up, each dialog, the menu, the notice, in both modes and languages. The same for `states.html`
- The first load, which `check:size` prints, does not grow by more than 1 kB over 683cadd
- Break on purpose: count before saving, remove the `flushSync` of `useGame`, and show a late confirmation of a copy. A test must notice each
- Plant in `src/` a function over each limit, a nested conditional, an `eslint-disable` and an effect that is not needed. `check:code` must fail for each, which also shows that both `recommended` sets are really on

## Lasting facts

- `AGENTS.md`: loosening a limit, turning off a rule or making an exception is a decision of the user
- `docs/architecture.md`: the limits and the two tools, in Tools, `stores/` with its new files, and what will be false: that `GamePage` gives the text to the clipboard (Sharing), and that the page decides how long a message stays (Session). ADR `0005-code-guards.md`: why these limits, why without a freeze (the one of ESLint counts cases, so a long file could go on growing), and why not eslint-plugin-react and jsx-a11y (no declared support for ESLint 10), react-doctor (telemetry by default), Biome or Oxlint (the boundaries are an ESLint rule)

## Not in this slice

- `tools/`, `eslint/`, tests, unused code, copies and mutation: G2 and G3
- Any correction of behavior. What looks wrong is reported, not fixed

## Decisions during the work

- None yet
