# 0004. Code divided by domain, with limits for each part

**Status:** accepted, 2026-12-30

**Context.** The domains had limits checked by code, but all the screens were in one module, `ui`, with 52 loose files. The structure should tell what a file is before it is opened, keep every limit, because agents rely on them to stay inside their work, and serve as a pattern for other projects in React.

**Decision.** The structure of [Bulletproof React](https://github.com/alan2207/bulletproof-react/blob/master/docs/project-structure.md): `shared`, `features` and `app`, in one direction, and the same folders inside each domain. With four changes:

- **Limits for each part**, such as `stats/model`, and not for the whole domain. With the screens inside the domain, a limit for the whole of it would let the counting use buttons, texts and React
- **A domain may use another**, when the table of the architecture allows it. Bulletproof React advises against it, but `session` exists to join the others
- **`model/`**, a name of Feature-Sliced Design, for the rules and the data, without React
- **`stores/` apart from `hooks/`**, so that the hooks of the screens do not reach what is saved

The limits are checked by `eslint/module-boundaries.ts`.

**Alternatives.**

- [Feature-Sliced Design](https://github.com/feature-sliced/documentation) has fixed layers and its own linter. It begins with the pages, and its linter suggests joining to a page what only that page uses: this game has one page, so the domains would tend to disappear. It also advises against folders named `components` and `hooks`, and its linter has no rule for types only, for React or for `localStorage`
- [Nx](https://nx.dev/docs/concepts/decisions/project-dependency-rules) checks limits by tags, and is made for a repository with many projects
- Folders only inside `ui` was the smallest change, but one module would still hold the screens of every domain

**Which one to choose in another project**

| Project | Structure |
|---|---|
| One or few pages, clear domains, and limits such as types only or rules without React | This one, with its table and its rule |
| Many pages that use the same features, or a large team that needs a ready standard | Feature-Sliced Design with its linter, Steiger, and a rule of our own only for what it does not check |

**Consequences.** The table and the rule are ours to maintain, and to take to each project. In exchange, they check what the ready ones do not.

**Revisit when:** there are many pages, or keeping the table costs more than it protects.
