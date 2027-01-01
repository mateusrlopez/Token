# 0004: order of the answers from a secret

**Status:** accepted on 2026-12-31 by the user, and made simpler on 2027-01-01

## Context

Everyone gets the same answer on the same day (AC-DAY-01), none repeats before all were used (AC-DAY-06), and reading the public repository does not reveal it (AC-FAIR-02). There is no database.

## Decision

The answers are sorted by a code calculated from a secret that only the server has. The day gives the position. There is one list for each language and one secret. A change in them changes the order at once.

## Alternatives

| Alternative | Advantage | Why not |
|---|---|---|
| A draw each day | Simple | Repeats, or needs to remember the earlier ones |
| The list in order, out of the repository | No calculation | The list would be a secret of thousands of letters, hard to review and to test |
| Editions: each change starts on a later day, and the earlier lists and secrets stay | No recent answer comes back, and the word never changes in the middle of the day | Much more code, tests and checks, for a list that will hardly change |

## Consequences

- Any day can be calculated without storing anything
- The secret cannot be lost: without it, the order cannot be made again, and a new one could repeat recent answers
- After publishing, a change of the list or of the secret can change the word of the current day and repeat a recent one

## Revisit when

- Someone must choose the word of a certain day by hand
