# Slice 01: Base

**Goal:** the old version is gone, an empty Next.js page opens in `/pt` and `/en`, and one command and CI run every check.

**Criteria:** none.

## Risk

```yaml
risk:
  level: medium
  reasons:
    - "A check that passes without checking lets mistakes into every later slice."
    - "It guards the server code, but there is no secret yet, and nothing is published."
```

## Scope

**Modules:** `src/app/`, `src/i18n/`.

**Shared files:** all the configuration, `.github/` and `tests/`.

**Read:** `docs/architecture.md` (Overview, Modules, Limits, Security and data, Tests), `AGENTS.md` (Commands, Conventions).

## Decisions already made

- **Branch:** the pull request goes into `docs/rewrite-requirements`, and then the user merges PR 28. Exception approved on 2026-12-31.
- **Remove** everything of the old version. Slice 03 takes the word lists from the commit `3e64e80`. Keep `docs/`, `AGENTS.md`, `.claude/`, `README.md` and `.prettierrc`.
- **Pages:** `/pt` (`lang="pt-BR"`) and `/en` (`lang="en"`) have the title of `docs/design.md` and show nothing. `/` has `lang="en"`, the title "Token" and the links "PT, Português" (`lang="pt-BR"`) and "EN, English". Any other address is the default 404 of Next.js, without style because of the headers, and out of the page checks. Slice 10 finishes both.
- **Texts** are in `src/i18n/model/`, with a unit test.
- **Headers** in every page: `Content-Security-Policy` with `default-src 'self'; script-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'`, `X-Content-Type-Options: nosniff` and `Referrer-Policy: no-referrer`. The development server may add what it needs.
- **Packages:** the tools of the architecture and what they need. Anything else: ask. `eslint-config-next` warns about ESLint 10 when it installs: accepted.
- **ESLint:** `core-web-vitals` and `typescript` of Next.js, and the recommended sets of `typescript-eslint` and `sonarjs`. Warnings fail.
- **Limits:** jscpd, 50 tokens in code and styles and 100 in tests, from 1 line. axe, WCAG A and AA up to 2.2. JavaScript, 200,000 bytes in brotli 11, of all that `/pt` requests until the network is idle.
- **WebKit:** where it does not start, `check:page` uses the Docker image of Playwright, in the same version. CI installs it.
- **Port:** `PORT`, 3000 by default, and 4401 here. `check` never uses a server already running.
- **CI:** the job `check` keeps its name.
- Prettier ignores `docs/`, `AGENTS.md` and `.conductor/`.
- **Architecture:** the pull request adds that no other site shows the game in a frame, and that ESLint, besides the build, stops the use of `server/`.

## Risky cases

| Case | Result |
|---|---|
| A module uses another that the tables do not allow, by a relative path, an alias, a type or a dynamic import | `check:code` fails |
| `model/` uses React, `window`, `fetch`, `Date.now()`, `new Date()`, `Math.random()` or `process.env`, each one tried | `check:code` fails |
| A file of code in `src/` is out of a known domain or folder | `check:code` fails |
| A file in `server/` does not have `import 'server-only'` | `check:code` fails |
| A page, a layout or any component uses a file of `server/`. The build does not notice it when only the server draws it | `check:code` fails |
| A component with `'use client'` uses a file of `server/` | `build` fails |
| A unit test uses a file of `server/` | It runs |
| A comment turns a rule off (ESLint, TypeScript or jscpd), or a test is focused or skipped | `check` fails |
| Two files have the same block of code, or of styles, even in one line | `check:copies` fails |
| jscpd finds no file to compare | `check:copies` fails |
| A test fails, in each of the three browsers | `check:page` fails |
| One of the three browsers cannot run | `check:page` fails and says why |
| An accessibility mistake, such as a page without `lang` | `check:page` fails |
| A header is missing or different, or `/`, `/pt` or `/en` has an error in the console. The icon that does not exist until slice 06 does not count | `check:page` fails |
| The page sends more JavaScript than the limit, or the total is zero | `check:size` fails, and prints the total |
| A domain has code in `model/`, and no test of it runs | `check:unit` fails |
| None of `game/`, `daily/`, `stats/` and `words/` has a `model/` | `check:mutation` passes, and says that there was nothing to check |
| The only rule in those four has a weak test, or none | `check:mutation` fails |
| A job of CI fails, is cancelled or is skipped, or is not among those that `check` waits for | The job `check` fails |
| The shell has `NODE_ENV=development` | `npm run check` still works |
| Two worktrees run `check` at the same time, with different ports | Both pass |

## How to verify

- In a new clone: `npm ci`, `npx playwright install chromium firefox`, `npm run check`. Every command of `AGENTS.md` exists, and CI runs all the parts of `check`.
- `npm run dev` opens the three pages without an error in the console.
- For each row above, put the mistake, see it fail for that reason, and undo it. For CI, use commits in the draft pull request. List the results in it.
- Mutation testing: skipped, because there is no rule yet.

## Not in this slice

- Server functions, Vercel: slice 02. Look, icon: slice 06. README: slice 17
