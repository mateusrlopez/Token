# 0005. Limits of size and complexity, for every file

**Status:** accepted, 2026-12-30

**Context.** The page of the game had one function of 275 lines, the store of the game one of 294, and the page of states one of 353. Agents write and review this code: a long function takes them more to read, and hides what one change does to the rest. No check stopped it from growing.

**Decision.** ESLint refuses, in `src/` without the tests, functions and files over the limits in [Tools](../architecture.md#tools), and what the recommended rules of `eslint-plugin-sonarjs` and `eslint-plugin-react-you-might-not-need-an-effect` report. The limits are the same for every file, with no exception, and only the user changes them.

- **Complexity 15**, counted in two ways: the paths of a function, and how hard it is to follow
- **120 lines for a function and 300 for a file**, without blanks and comments, so that nobody saves lines by explaining less. A component is mostly markup, so its function needs more room than a rule does
- A part is made because it has one subject that its name says, not to lower a number. No tool can check that: it is up to review

**Alternatives.**

- **A freeze of what was already over them** (`eslint-suppressions.json`). The one of ESLint counts the cases of each file, and not their size: a function of 294 lines could go on growing. The code was divided first instead
- **eslint-plugin-react and eslint-plugin-jsx-a11y** declare no support for ESLint 10
- **react-doctor** sends telemetry unless it is told not to
- **Biome or Oxlint** are faster, but the limits between modules are an ESLint rule of this project

**Consequences.** Some code is in more files, and following one action may take opening two or three. What has to happen in one step, across those files, is in `tests/order.spec.ts`.

**Revisit when:** a file gets worse to read in order to fit, or a rule is wrong about good code.
