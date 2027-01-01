# 0005: word lists reused, and looked up in the page

**Status:** accepted on 2026-12-31 by the user

## Context

Each language needs accepted words and answers, with a license that allows publishing them. A refused word is the most common mistake of a game, and the calls to the server are limited.

## Decision

The lists of the earlier version are reused as data, with their licenses, after an independent check against the new requirements. The page downloads the accepted words of its language and refuses a word by itself. The server checks too.

| | Portuguese | English |
|---|---|---|
| Source | [fserb/pt-br](https://github.com/fserb/pt-br), commit `93ba2a6`, MIT | [SCOWL](http://wordlist.aspell.net/) 2020.12.07, up to size 70, permissive with notice |
| Accepted, without counting accents | 8,896 | 6,506 |
| Answers | 1,033 | 990 |

## Alternatives

| Alternative | Advantage | Why not |
|---|---|---|
| Make the lists again | Nothing of the earlier version | The same sources would give almost the same lists, and about a thousand answers to review again |
| Look up only in the server | One place, no download | 12 more calls for each player in the worst case, and a wait for each mistake |

## Consequences

- 15 KB more to download in Portuguese and 11 KB in English, after the board appears
- The page and the server use the same list and the same function
- The earlier files keep the answers apart, inside the list of the page. They are organized again: one list for the page, in alphabetical order, with all the accepted words, the answers included, and a second list with the answers, only in the server
- The notices of the licenses are published with the game

## Revisit when

- Players report common words refused, or answers that no one knows
