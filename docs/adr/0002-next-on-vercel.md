# 0002: Next.js with a server, on Vercel

**Status:** accepted on 2026-12-31 by the user

## Context

AC-FAIR-01 keeps the answer out of the browser until the end, and AC-DAY-03 does not trust the clock of the device. Both need a server. The cost must be zero.

## Decision

One Next.js application on the Hobby plan of Vercel. Pages are static. Only the day and the guesses use functions. Styles are in CSS Modules.

## Alternatives

| Alternative | Advantage | Why not |
|---|---|---|
| Only static files | No limit of calls | The answer could be found in the browser |
| Cloudflare Workers | 100,000 requests a day | Needs an adapter for Next.js, and has 10 ms of processing for each request |
| Netlify | Same model | Credits hard to predict, and every site of the account stops when they end |
| Tailwind for the styles | Common, fast to write | One more dependency, and most of the look is drawn by the project |

## Consequences

- The free plan does not allow commercial use, and the game can stop if its limits end
- Nothing that exists only in Vercel is used in the code, so that moving stays possible

## Revisit when

- The use in a month passes 70% of any free limit
- The first mark takes more than 1 second in more than 5% of the guesses
