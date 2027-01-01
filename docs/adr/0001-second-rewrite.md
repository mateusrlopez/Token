# 0001: second rewrite, from new requirements

**Status:** accepted on 2026-12-31 by the user

## Context

The version in the history up to commit `3e64e80` works, but was made for other requirements, such as free games, two themes and no server. The project is also the test of the process that builds it.

## Decision

Start again from new requirements. Nothing of the earlier version is a source, except the word lists ([0005](0005-word-lists.md)).

## Alternatives

| Alternative | Advantage | Why not |
|---|---|---|
| Change the current version | Less work | Would keep decisions made for other requirements, and would not test the whole process |

## Consequences

- Known defects of the earlier version are not investigated
- Data saved by it in a browser is not read

## Revisit when

Never. It is done once.
