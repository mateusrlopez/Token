# AGENTS.md

Token is a word guessing game for the browser, in Portuguese and English, made as a portfolio piece.

## Read first

[Requirements](docs/requirements.md) (what), [architecture](docs/architecture.md) (how), [design](docs/design.md) (screens), [ADRs](docs/adr/) (why), [plan](docs/plan.md), and the spec of your slice in `docs/slices/`.

The first version of the game is in the tag `legacy-v1`. It is not a source for new code: do not copy from it.

A **slice** is one small piece of work that ends in one pull request, listed in the plan.

## Roles

- **Coordinator:** writes documents and specs, starts agents, brings decisions to the user. Writes no product code.
- **Implementer:** one slice, in its own worktree, only in the modules of its spec.
- **Reviewer:** another agent, with a clean context. Verifies by running and breaking. Reports, never fixes. When the slice changes the `model/` of `game`, `stats`, `daily` or `storage`, runs `check:mutation` and reports what survives.

**Agents:** since 2026-12-27 the coordinator may start readers of documents, implementers and reviewers without asking, when the process calls for them, and tells the user. One at a time for each slice. Implementers only after the user approved the plan. Any other kind: ask first.

**Parallel slices:** slices run in parallel whenever everything they depend on is merged and they share no module (approved on 2026-12-28). Shared files get only small additions. After each merge, the other open branches take in `master` and pass CI again before they merge.

**GitHub:** an implementer may push the branch of its slice and open its pull request. The coordinator may do the same with a `docs/` branch that changes only documents (approved on 2026-12-27). Every pull request opens as a draft (`gh pr create --draft`), which GitHub does not merge. Only the coordinator marks it as ready (`gh pr ready`), when CI is green and no review, correction or question is left (approved on 2026-12-29). Nobody pushes to `master`, forces a push, or creates tags. Reviewers push nothing and comment nothing there.

**What enforces it** (approved on 2026-12-28): GitHub accepts in `master` only a pull request with a green `check`, for everyone. `.claude/settings.json` stops Claude Code before that. Another tool gets the same rules in its own file, such as `.codex/rules/`, when it is first used. The difference between the roles is only in this document.

**After the merge:** GitHub deletes the branch of the pull request. The coordinator removes the worktrees of the slice and its branches on the machine, after confirming that GitHub shows the pull request as merged and that the branch has no commit out of `master` (asked by the user on 2026-12-28). The same for a `docs/` branch.

## Decisions

- **User's:** requirements, architecture, contracts, security, privacy, visible interface, new dependencies, cost, anything hard to undo, weakening a criterion or a test, loosening a limit of the code, turning off a rule or making an exception to one. Stop, ask and wait.
- **Delegated:** recording what was decided, one more path inside your module, fixing an unstable test without weakening it. Do it and list it in the PR.
- **Free:** technical choices nobody outside the slice can notice.

In doubt, take the higher class. Never build what is out of scope.

**Merge:** always the user (decided on 2026-12-29).

## Screens

No screen is built or changed in layout before the user approves its mockups, drawn from `docs/design.md` in every width, theme and state. The mockup of a component shows the whole page where it appears, with everything it may cover or touch, and really answers to the mouse, the keyboard and touch when the component does. Before asking for the approval, the coordinator compares the mockup with `docs/design.md` and settles every difference. If one is found later, or the document does not say what the mockup shows, the implementer asks. The test that compares the page with the mockup covers the size, weight and color of the texts, not only the boxes (approved on 2026-12-29). The PR has captures of the running app, with no real data, attached with `gh pr edit NN --attach './win-375-dark.png#Win at 375 x 740, dark'`. Up to 50 files for each command, and the text after `#` describes the image.

## Commands

Node 26. Once per clone: `npm ci`, then `npx playwright install chromium firefox`.

| Command | What it does |
|---|---|
| `npm run dev` | Opens the game for development |
| `npm run check` | Every check below, in order, stopping at the first failure. CI runs the same checks in parts, at the same time |
| `npm run check:fast` | The checks without a browser: format, code, boundaries, unused code, copies and unit tests. A new one goes here, and CI runs it too |
| `npm run words` | Builds the word lists from their sources. By hand, not in CI |
| `npm run format` | Formats the code |
| `npm run check:format` | Prettier, without changing files |
| `npm run check:code` | ESLint and TypeScript |
| `npm run check:boundaries` | What each folder of a module may use, and that no code is out of them |
| `npm run check:unused` | knip: files, exports and dependencies that nothing uses |
| `npm run check:copies` | jscpd: copied code, and the rules of a domain copied out of their `model/` |
| `npm run check:unit` | Vitest |
| `npm run build` | Builds into `dist/` |
| `npm run check:page` | Playwright and axe, on a new build served under a subpath |
| `npm run check:size` | Size of the first load, on a new build |
| `npm run check:webkit` | The page tests in WebKit, the engine of Safari, on a new build, inside the Docker image of Playwright. Needs Docker on Linux, because it uses the `node_modules` of the machine, and is not part of `check`. One file: `npm run check:webkit -- tests/motion.spec.ts` |
| `npm run check:mutation` | Stryker: the mistakes in the `model/` of `game`, `stats`, `daily` and `storage` that no unit test notices. By hand, and not part of `check`. It uses the whole machine, so never at the same time as the page tests. With `-- --force`, it also tries again what it remembers |

WebKit runs in CI. Run `check:webkit` before the first push of a slice that changes a page, and in its review. Where WebKit starts without Docker, `npx playwright install webkit` and then `WEBKIT=1 npm run check:page` do the same. `check:page` and `check:size` use ports 4319 (the build) and 4320 (the development server, for the page with every state, `states.html`), so only one of them runs at a time on a machine. Stop `npm run dev` before them: Vite accepts one development server for each copy of the project.

## Conventions

- Everything in the repository is in English, except the texts of the game in Portuguese and the controls of `docs/design/reference-screens.html`. Conversation with the user is in Portuguese
- Branches: `slice/NN-name`, and `docs/name` for changes only in documents
- The code is divided by domain, and each domain by what its files are: `model/`, `components/`, `hooks/` and so on. A domain has no loose file, and a test stays beside what it tests. What goes where, and what each folder may use, is in the [architecture](docs/architecture.md#modules), and `npm run check:boundaries` refuses the rest (approved on 2026-12-30)
- Tests cite the ID of the criterion they verify
- Before writing a test that guards a configuration, try to change the configuration so that the mistake cannot happen. If the test is still needed, the PR says why (approved on 2026-12-30)
- Never send or log data about the player

## Done

1. Criteria met, tested, and verified by a reviewer
2. Checks green, locally and in CI
3. The PR says how each criterion was verified, the delegated decisions, and what is left. Screens have captures
4. Lasting facts moved to permanent documents, and the spec and the mockups of the slice deleted (never `docs/design/`)
