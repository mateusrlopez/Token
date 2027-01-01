# 0003: everything saved in local storage, without cookies

**Status:** accepted on 2026-12-31 by the user

## Context

There are no accounts. The game must survive a reload (AC-GAME-09), and the free plan limits processing.

## Decision

The game, the statistics and the language stay in local storage. The server keeps nothing and trusts the attempt number that the page sends.

## Alternatives

| Alternative | Advantage | Why not |
|---|---|---|
| Cookie encrypted by the server | The server limits the attempts, and the page arrives with the game | Erasing the cookie already allows starting again, so it protects little. Each page would be made by the server |
| Database with an anonymous player | Resists restoring old data | One more service, with limits and data to care for, and a private window still starts again |

## Consequences

- Pages are the same for everyone and come from the CDN
- Whoever changes the data, or calls the server directly, can find out the answer. Accepted
- The saved game enters only after the page loads and the server tells the day
- Safari can erase the data after 7 days of use without interaction with the site

## Revisit when

- Rankings, accounts or anything that compares players enters the scope
