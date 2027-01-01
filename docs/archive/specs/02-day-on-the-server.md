# Slice 02: Day on the server

**Goal:** `GET /api/day` answers on Vercel, and we know whether the free hosting is fast enough.

**Criteria:** AC-DAY-03 (partial: the day. The answer is in slice 05).

## Risk

```yaml
risk:
  level: high
  reasons:
    - "Later slices depend on this contract."
    - "A reply kept by a cache shows the wrong day to everyone."
```

## Scope

**Modules:** `src/app/`, `src/daily/`, `src/contract/`, `src/shared/`.

**Shared files:** `vercel.json`, `tsconfig.json`, `vitest.config.ts`, `playwright.config.ts` and `tests/`. The coordinator writes the results in the architecture.

**Read:** `docs/architecture.md` (Modules, Contract, Limits, Tests), ADR 0002, `AGENTS.md`.

## Decisions already made

- **Where each part goes:** the calculation of days in `shared/model/`, the reply in `daily/server/`, its type and check in `contract/model/`. The route only passes the time.
- **Check of the reply:** `day` is a real date such as `2026-12-31`, and `msToNextDay` an integer from 1 to 86,400,000. Other fields are ignored.
- **Limits:** `maxDuration = 5` in the route, and `gru1` in `vercel.json`.
- **Vercel connected to GitHub.** `vercel.json` turns off the deployments of `master`.
- **Order:** the first deployment is always public. So the user imports the repository once this code is reviewed, and the empty pages of `master` go online, as authorized. Nothing else enters `master` meanwhile. Then the user creates a deployment of this branch in Vercel, and it is measured only if marked Preview.
- **Clock of the tests:** a file in `tests/` replaces it in the built server, from outside.
- **Tests of the built server** stay in `tests/page/`, which every job of CI runs.
- **Measurement:** `node tests/hosting/measure.ts <address>`, without a new package. It makes 90 calls in a row, then 10 pauses of 30 minutes with one call after each, always in a new connection, timed from connecting to the end of the reply. It prints time, status and region of each, and the totals, with the 10 apart. The pause can be shortened.

## Risky cases

| Case | Result |
|---|---|
| 23:59:59.999 UTC | The day that ends, and 1 |
| 00:00:00.000 UTC | The new day, and 86,400,000 |
| End of a month, of a year, and February 29 | The right next day |
| The computer of the server is in another time zone | The same reply |
| The built server gets a call before midnight and another after, without restarting | The second has the new day |
| The request brings a date, a time zone or parameters | They change nothing |
| The reply | Status 200, JSON, `no-store`, and only the two fields |
| `POST /api/day` | 405 |
| The check gets `2026-02-30`, 0, 86,400,001, 1.5, a text in the place of the number, a missing field, `null` or a list | Refused |
| Two tests choose different times at the same time | Each gets its own |
| A page or a component uses `daily/server/` | `check:code` fails |
| The unit tests and the built server | They run in a time zone other than UTC, which would hide a mistake with local time. In UTC, a test fails and says so |
| A call of the measurement has an error, a redirect, a status other than 200, more than 10 seconds, or a body that the check refuses | It counts as a failure, never left out |
| `x-vercel-cache` is missing, or is not `MISS` | Failure |
| The day or the time left differs from the UTC clock of this computer by more than 1 minute | Failure |
| `x-vercel-id` is missing, or is `gru1::cle1::id`, received in São Paulo and run in another region | Failure. The region is the last one before the identifier |

## How to verify

- `npm run check`.
- **Mutation testing:** by hand, because Stryker does not cover these modules. Faults: local time in place of UTC, midnight moved by 1 ms, a reply that is kept, and a check that accepts 86,400,001 or `2026-02-30`.
- The reviewer tries the measurement on a local server with each failure above.
- **On Vercel, by the coordinator, from Brazil,** with its login off only meanwhile: at least 95 of the 100 calls take up to 1 second, in `gru1`, and the deployment shows the 5 seconds. Within 6 hours of the end, the user reads there the Active CPU of the route, divided by its calls: up to 30 ms.
- Passing is enough to go on: slices 05 and 18 measure again. If a limit is not met, or a number is missing, the user decides.
- **Going back:** revert all but `vercel.json`, or the merge publishes.

## Not in this slice

- Answers, `POST /api/guess`: slice 05. The page asking for the day: slice 07. Limit of calls: slice 16. Publishing: slice 18
