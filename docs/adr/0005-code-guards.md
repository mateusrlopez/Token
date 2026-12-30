# 0005. Limits of size and complexity, and guards against unused code, copies and weak tests

**Status:** accepted, 2026-12-30

**Context.** The page of the game had one function of 275 lines, the store of the game one of 294, and the page of states one of 353. Agents write and review this code: a long function takes them more to read, and hides what one change does to the rest. No check stopped it from growing.

**Decision.** ESLint refuses, in `src/`, `tools/` and `eslint/` without the tests, functions and files over the limits in [Tools](../architecture.md#tools), and what the recommended rules of `eslint-plugin-sonarjs` report. In `src/`, also those of `eslint-plugin-react-you-might-not-need-an-effect`. The limits are the same for every file, with no exception, and only the user changes them.

- **Complexity 15**, counted in two ways: the paths of a function, and how hard it is to follow
- **120 lines for a function and 300 for a file**, without blanks and comments, so that nobody saves lines by explaining less. A component is mostly markup, so its function needs more room than a rule does
- A part is made because it has one subject that its name says, not to lower a number. No tool can check that: it is up to review
- **The tests have rules too**, of `@vitest/eslint-plugin` and `eslint-plugin-playwright`. A test that expects nothing passes for ever
- **knip** refuses what nothing uses, and **jscpd** what is copied. An agent that does not find a function writes it again. The rules of a domain may not appear out of their `model/` in any size that jscpd compares
- **Stryker** shows the mistakes that the unit tests of the rules would miss. It runs by hand, by the reviewer of a slice that changes them, and not in CI: its number is not a goal, because some of the mistakes change nothing that a player could see, and it takes minutes

**Alternatives.**

- **A freeze of what was already over them** (`eslint-suppressions.json`). The one of ESLint counts the cases of each file, and not their size: a function of 294 lines could go on growing. The code was divided first instead
- **eslint-plugin-react and eslint-plugin-jsx-a11y** declare no support for ESLint 10
- **react-doctor** sends telemetry unless it is told not to
- **fallow**, which looks for unused code and copies in one tool: no independent comparison of it was found
- **Biome or Oxlint** are faster, but the limits between modules are an ESLint rule of this project

**Consequences.** Some code is in more files, and following one action may take opening several. What has to happen in one step, across those files, is in `tests/order.spec.ts`.

**Revisit when:** a file gets worse to read in order to fit, or a rule is wrong about good code.
