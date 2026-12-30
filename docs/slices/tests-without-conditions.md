# Slice G3: tests without conditions

**Goal:** in `tests/`, no result is checked only under a condition, and `npm run check:fast` keeps it so. An `expect` inside an `if` may never run, and the test passes without having proved anything.

**Criteria:** none new. Nothing changes in the game, and every test proves the same as before, or more.

**Modules it may change:** `tests/`, the block of `tests/` in `eslint.config.js`, and the documents. Nothing in `src/`.

**Read:** [architecture](../architecture.md), Tools. [Design](../design.md), when what a row expects is not clear from the test.

## Decisions already made

`playwright/no-conditional-expect` on, with its cases corrected in a pull request only of tests, was approved by the user on 2026-12-30, and then this spec, with the second rule and the changes in `eslint.config.js` and in documents. The numbers are of 7b33aa1.

- **The rules**, both as errors, for `tests/`:
  - `playwright/no-conditional-expect`, off since G2
  - `no-restricted-syntax`, for what the first does not see: a helper whose name begins with `expect` (`expectBoard`, `expectColor`), called under a condition inside a `test(...)`. Tried on 7b33aa1, it reports the 9 cases below and nothing else:
    `CallExpression[callee.name="test"] :matches(IfStatement, ConditionalExpression, LogicalExpression, SwitchStatement) CallExpression[callee.name=/^expect./]`
- **A result** is what the test exists to prove, after the action. It never depends on a condition. Three ways to write it, in this order of preference:
  1. **The same check in every row**, with the value in the table of the test, or worked out before: `toHaveCount(wins ? 1 : 0)`. When a row had no check, it gets one, of what is right there. The matcher stays: `toBeFocused` or `toBeVisible` is not replaced by one that proves less, such as `toHaveCount`
  2. **Each row has its own check**, a function in the table, when what is looked at differs: `then: async (page) => { await expect(title(page)).toBeFocused(); }`
  3. **Two tests**, when the rows have little in common. Each has a name that says what it proves. A test may go only through the rows it is about, with the table filtered before it
- **A step** takes the page to the state that the test needs, and waits for it: the wave of a win began, the button has the focus. It may depend on a condition, in a helper with a name that says where it goes, such as `reachWave`. The `expect` stays in it, because it is what waits. The helper is declared outside the `test(...)`, where both rules accept it: `start`, in `languages` 1292, moves out. A result is never moved to such a helper: that only hides the condition from the rule
- An `expect` after an early `return` is under a condition too, though no rule sees it. The 3 of today go with the others
- Each row keeps its own tolerance: an exact value does not become approximate because another row is
- **Everything to settle:**

| What | Where |
|---|---|
| Results, 36 | `daily` 596, 598, 1164, 1249, 1250. `game` 433, 436, 1220. `giving-up` 614, 950, 951, 976, 977, 979, 980, 981. `help` 189. `languages` 599, 1310, 1311. `layout` 48, 303. `look` 391, 415, 425, 438, 677, 682. `motion` 402, 403, 407, 410, 656, 657. `sharing` 257. `statistics` 762 |
| Steps, 10 | `daily` 316. `game` 450, 1209. `giving-up` 262. `motion` 176, 378, 406, 641, 651. `saving` 1062 |
| Helpers `expect...` inside an `if`, 9 | Results: `game` 434, 437. `help` 192. `languages` 597. `look` 392. `motion` 652. `saving` 479. `statistics` 765. Step: `languages` 1296 |
| Early `return`, 3 | `daily` 1165. `look` 400, in `innerBorder`. `motion` 653 |
| A helper with another name, which no rule sees, 1 | Result: `giving-up` 616, the `else` of 614 |

## Risky cases

| Case | Result |
|---|---|
| A row that had no check gets one | It is right by the design, and not only what the page does today. If they differ, stop and ask |
| `saving` 479: the board after the reload is the only proof that refused choices open the daily word | A result: the board expected after the reload is in the table, empty, or MILHO for "blue". The click on "Jogo livre" is a step |
| `layout` 303: a label shows only while its control has the focus, after 0.4 s | The test goes through the controls in the order of the page, in parts: those with a label, and those without. In each it presses Tab and waits for the focus on that control, and in the parts with a label also for the label to be seen. That the others have no label is not proved, as today |
| `look` 415, 425, 438 and 682, the border inside an unused key. The misplaced key and the modes have an `::after` of their own | A test only for the unused keys (3). Nothing new is expected of the other controls |
| `look` 677: the other mode becomes the selected one when touched | Its row expects the color of the selected mode |
| `layout` 48: the design gives an exact width, 36, only at 740 x 360 | A minimum and a maximum in the table, 36 and 36 there, and the limits of today in the other sizes. No width measured on the page |
| `daily` 1249 and 1250: at 740 x 360 the page scrolls to the panel | The table says whether it scrolls, and what is above the panel is compared by its place in the document, not in the window |
| `motion` 388, "keeps the focus until a letter" | In the three rows, the control reached with Tab is looked at just before the last animation ends, also in "a win, wave", which did not have it. Then the title has the focus after a win, and the control after a guess |
| Two checks change order, or one that waited no longer waits | The order stays. `toBeFocused`, `toHaveCount` and the others that wait are not replaced by a single reading |
| A test is divided, or a name changes | No row is lost: the list of tests of each browser, before and after, has the same cases, or more |

## How to verify

- `npm run check` and `npm run check:webkit` pass
- **Each result really runs:** for each of those in the table, put a wrong expected value, or break the game, and see that very row fail. For a check that a row did not have, the same
- **A check that something is absent** (`toHaveCount(0)`, `not.`) passes at once, perhaps before the thing could appear, and a wrong value does not show that. It comes after a wait for something that is there, and is verified by breaking the game
- A table in the pull request: each place, what it proved, how it was rewritten (1, 2, 3 or step), and what it proves now
- `WEBKIT=1 npx playwright test --list` before and after, without the line numbers, compared for each of the three browsers
- Plant in a test of `tests/` an `expect` and an `expectBoard` inside an `if`, in a ternary and after a `&&`: ESLint reports the six, each with the name of its rule

## Lasting facts

- `docs/architecture.md`, Tools: a result is not checked under a condition, and what is left to review: a condition hidden in a helper, a helper that checks and has no `expect` in its name, and an early `return`. In Unused and copied code: jscpd also obeys its ignore marks inside a string, which no rule refuses, so it is left to review, as the comment in a style
- `AGENTS.md`, Conventions: a test checks its results in every case, with the value in its table

## Not in this slice

- `playwright/no-conditional-in-test` stays off: steps and values may depend on a condition
- New cases for the tests, and any change in the game

## Decisions during the work

- None yet
