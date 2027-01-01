# 0004: order of the answers from a secret

**Status:** accepted on 2026-12-31 by the user

## Context

Everyone gets the same answer on the same day (AC-DAY-01), none repeats before all were used (AC-DAY-06), and reading the public repository does not reveal it (AC-FAIR-02). There is no database.

## Decision

The answers are sorted by a code calculated from a secret that only the server has. The day gives the position. A change of list or secret is a new edition, with a future first day, which puts first the answers used fewer times, and leaves the ones of the last 365 days for later.

## Alternatives

| Alternative | Advantage | Why not |
|---|---|---|
| A draw each day | Simple | Repeats, or needs to remember the earlier ones |
| The list in order, out of the repository | No calculation | The list would be a secret of thousands of letters, hard to review and to test |
| Change that takes effect at once | No edition to keep | Changes the word in the middle of the day |

## Consequences

- Any day can be calculated without storing anything
- The secret cannot be lost: without it, the order cannot be made again, and a new one could repeat recent answers
- All the earlier editions stay in the project, and their secrets in the variables, because each order depends on the ones before

## Revisit when

- Someone must choose the word of a certain day by hand
