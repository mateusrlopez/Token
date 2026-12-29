# Slice 10: statistics

**Goal:** the player sees, for the mode and language on the screen, games, wins, streaks and wins by number of guesses.

**Criteria:** AC-STAT-01, AC-STAT-02, except for games given up (slice 11)

**Modules it may change:** `src/stats/` (new), `src/storage/`, `src/session/`, `src/ui/`. In small additions: `src/i18n/`, `src/` root, `tests/`, documents

**Read:** [architecture](../architecture.md): Flows, Saved data, When something fails. [Design](../design.md): Dialog, Label, End panel, Screens, Words

**Mockup:** [statistics.html](10-statistics/statistics.html). The design wins where they differ

## Decisions already made

- Four new entries, in the form of [Saved data](../architecture.md#saved-data)
- A game is counted in the step that saves its end, after the game. A finished game read from the browser and not counted yet is counted then, also a daily one of an earlier date, before the new word replaces it
- An entry is read when the dialog opens and right before counting. Once reading or writing it is refused, its last known numbers go on in memory until the page closes. Each game counted tries to write them again, unless it was reading that failed
- Current streak of the daily word: from the current date back. That date, and the one of a game of that slot still open in this page, are skipped while they have no result. Later dates, left by a wrong clock, are ignored. Best streak: the longest run of dates won, never less than the current one
- Until slice 12, the end panel of the daily word has "Estatísticas" / "Statistics" alone, secondary, in the whole width, while there is time left
- When it and "Play now" take the place of each other, the one that comes is a new button, with its 500 ms. The focus, if it was on the one that left, or has to return to it, goes to the title of the panel
- The label of the X shows on opening only when the last input was the keyboard. The focus given back shows none, as with the language menu
- Screen readers get each number with its name, and each bar as "4 tentativas: 8" / "4 guesses: 8", the highlighted one with `aria-current`

## Risky cases

| Case | Result |
|---|---|
| No finished game | Zeros, 0% and six pills of 26 px |
| 21 wins in 22 games | 95% |
| A win, a loss, a win, in free play | Streak 1, best 1 |
| Daily: won on days 1, 2 and 3, and today is day 4, not finished | Streak 3. On day 5, without playing, 0 when the statistics are opened. Best 3 |
| Daily: won on day 1, nothing on day 2, won today, day 3 | Streak 1 |
| Daily: a loss today, after three wins | Streak 0, best 3 |
| Days 1 and 2 won, and day 3 open with guesses when day 4 begins | Streak still 2. A win counts for day 3, and the streak is 3. Then day 4 can make it 4 |
| The same, but the page is loaded again on day 4 | Day 3 has no result, and the streak is 0 |
| Clock ahead, a win, and the clock back | The win is in the games and in the best streak, and not in the current one. When that date comes, it is not counted again |
| Days 1, 2 and 4 won, 4 with the clock ahead, and day 3 still open when day 4 comes | Streak 3, best 3. After a reload on day 4, 1 and 2 |
| Clock back to a date before `first` | Its result is added at the beginning, and no other changes |
| A win with the clock at 1970, and the clock back | Counted. The entry gets about 20 KB, and nothing else changes |
| Reload after the end, many times | Counted once |
| Two tabs with the same free game, and both finish it, one right after the other | Counted once. With another game between them, slice 13 |
| Two tabs with the same daily word, won in 3 in one and then in 5 in the other | The 3 stays. The highlighted bar is always the one of the game on the screen |
| A daily game finished, its statistics refused, and the page loaded again on the next day | Counted for its date, and the new word comes |
| The page closed during the last reveal | Counted |
| Opened during a reveal, by the icon | The motion ends, and the numbers already have the game. If it was the last guess, closing gives the focus to the title of the panel |
| Opened while the words load | The numbers of that slot, and no bar highlighted. When the words arrive, both follow the game that opens under it |
| Unfinished game, or a loss | No bar highlighted |
| A finished win, after a reload or after switching mode and coming back | Its bar is highlighted |
| Playing in one slot | The other three do not change |
| Midnight in Brasília with the dialog open, also over a game of an earlier date, whose board does not change | The numbers follow the new date, the dialog stays, and the board follows its rules |
| The time left reaches zero with a press going on over "Statistics" | Nothing opens, and no new word starts |
| Saving refused | The numbers grow during the visit. The notice waits until the dialog closes |
| Saving starts to be refused in the middle of a visit | No game counted before is lost from the screen |
| A damaged entry of statistics | That slot starts from zero, and a finished game saved in it is counted again. The game and the other slots stay |
| Double touch on the icon, and on the X | The dialog stays open. It closes, and nothing under it is pressed |
| Opened with the keyboard | The outline is on the X. Tab stays there. Enter, space and one Esc close it, even with a label showing, and not while still held since it opened |
| 740 x 360 | The dialog scrolls inside, by touch, wheel and arrow keys, and the page behind does not |
| 1248 games, at 320 px | Nothing is cut or overlaps |

## Changes in the documents

- Architecture: Session, Dialog, When something fails. Plan: the status. Design: End panel (its room is no longer empty), and a resize closes the language menu only when it scrolls the page. `states.html` gets the dialog in its states

## How to verify

- The cases above. The streaks by dates in `src/stats/`, and also by playing: a missed date, a loss, and a game open at midnight
- Two tests left by slice 09, for the language menu: a wheel where the page does not scroll leaves it open, and, after such a wheel, a press outside and then Enter send the guess
- Break on purpose: count twice, skip a missed date, and take the current date as missed

## Not in this slice

- Giving up (11), sharing (12), saves of other tabs shown at once and newer versions (13)
