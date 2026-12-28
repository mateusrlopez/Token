# Slice 01: base

**Goal:** the old app is gone. An empty React page builds, and one command, locally and in CI, runs every check.

**Criteria:** none. The checks below are the result.

**Modules it may change:** configuration, tests, `src/` root, `.github/`. In documents: Commands in `AGENTS.md`, the row in the plan, this spec, and lasting facts in the architecture.

**Read:** [architecture](../architecture.md): Modules, Limits, Styles, Tests, Tools

## Decisions already made

- The old app and its configuration are removed, `yarn.lock` and `public/favicon.ico` included. `docs/`, `AGENTS.md`, the empty `README.md` and the style in `.prettierrc` stay
- The page has the title and one heading, "Token", no styling, and declares an empty icon
- The build works from any path of a host
- Node 26, declared in the project and used by CI
- `.agents/` goes in `.gitignore`

## What `npm run check` does

It stops at the first failure. Each check also runs alone.

1. Prettier, in check mode, except `docs/` and `AGENTS.md`
2. ESLint and TypeScript, strict
3. Module boundaries, by a small ESLint rule of our own: the "May use" column of the architecture, for all modules, although none exists yet. Where the column says "types", only type imports pass. `src/` root may use only `ui`. The `react` packages are refused in `game`, `stats` and `daily`, and `localStorage` outside `storage`. Test files are exempt
4. Vitest, with one component test of the page
5. Build
6. Playwright, on the build served under a subpath, at 320 x 568, 375 x 667 and 1280 x 800: the page opens with no console error or failed request, and passes axe
7. Size: every file requested when the page opens, each compressed with gzip, adds up to at most 200,000 bytes

CI runs it on pull requests and `master`, with Chromium, Firefox and WebKit. Locally, WebKit runs only when asked for.

## Risky cases

- A forbidden import written as `import()`, `export from` or a path with `..` -> refused
- A value import where only types are allowed -> refused
- A clean clone with `npm ci` -> the command passes, once the browsers are installed as `AGENTS.md` says
- Firefox does not run on the author's system -> ask, do not make it optional

## How to verify

- `npm run check` on a clean clone, and green CI
- Boundary tests: one allowed and one refused import for each module
- Break on purpose, running each check alone: a type error, bad formatting, a forbidden import, a page without its heading, without `lang` (axe), with a `console.error`, with an absolute asset path, and importing 200 KB of random binary data

## Not in this slice

- Any module, color, font or text of the game: slices 02 to 05
- The real icon: none until the user approves one, with the mockups of slice 04
- Limiting `words` and `tools/words` to the plain form of `game`: slice 02, which creates it

## Decisions during the work

-
