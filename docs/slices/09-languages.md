# Slice 09: languages

**Goal:** the player chooses Portuguese or English, which changes the words and the interface together, and each language has its own games.

**Criteria:** AC-PREF-01, AC-PREF-02, AC-PREF-04, AC-DATA-02. In English, also the criteria of the game and of the modes that are already done

**Modules it may change:** `src/i18n/`, `src/session/`, `src/storage/`, `src/ui/`. In small additions: `src/` root, `tests/`, `playwright.config.ts`, documents

**Read:** [architecture](../architecture.md): Flows, Saved data, When something fails. [Design](../design.md): Language menu, Dialog, quality rule 6, Words

**Mockup:** [languages.html](09-languages/languages.html), playable. The design wins where they differ

## Decisions already made

- New entries `token.game.daily.en` and `token.game.free.en`, like those of Portuguese. `token.choices` gains `language`, `pt` or `en`. Its version stays 1, and an invalid one counts as absent and keeps the others
- The language is saved only after the player chooses another one and its list has loaded. Until a choice is saved, each load follows the browser (AC-PREF-02), comparing only the first part of each tag, in any case: `pt-PT`, `EN-us`. A change in the browser counts on the next load
- The mode is one for both languages. Switching the language keeps it, and does to the board what switching the mode does
- Only the list of the language on the screen is loaded. One already loaded is not requested again, and one that failed is, when the language is chosen again. The message for that is slice 13
- `lang` of the page is `pt-BR` or `en`. Each option of the menu has its own
- Opening the menu ends the motion going on. While it is open, the notice of not saving, and what the end panel does to the page and the focus, wait

## Risky cases

| Case | Result |
|---|---|
| Browser with `fr, pt-PT, en`; `fr`; `en-GB, pt`; an empty list | Portuguese; English; English; English |
| Choices of slice 08, with no language | The language of the browser. Theme, mode and games are kept |
| Letters typed in the four slots, going around them, then a reload | Each keeps its own. After the reload, the last mode and language, with guesses and no letters |
| Choosing a language whose list takes long | Texts, `lang` and code change at once, over an empty board and a dimmed keyboard. The mode can be switched |
| The same, and a reload before the list arrives | The language of before |
| The same, and a theme or mode chosen meanwhile | They are saved, with the language of before |
| Portuguese, English and Portuguese again before the English list arrives | The Portuguese game stays when it arrives, and no English game is started or saved |
| Another language chosen while the first list still loads | The game of the first is neither started nor saved |
| The list of the other language fails | The board stays empty, the menu works, and going back shows the game as it was |
| Double touch on the button, and on an option | The menu stays open. One language chosen, and nothing under the menu is pressed |
| A press outside: on a key, the mode, the theme, the button of the end panel | Only closes the menu |
| Opened with a click, closed with Esc, then Enter | The guess is sent: the button did not have the focus |
| A key of the screen, or the physical Backspace, held while the menu opens or the language changes | Nothing reaches the other board |
| Opened during the last reveal, of a win or of a loss, and closed | Then the page shows the end panel and its title takes the focus. If another language was chosen, neither, also when coming back |
| Saving refused during a reveal, with the menu open | The notice comes when the menu closes, in the language on the screen |
| The date changes with the menu open | The daily board under it follows its rules. The menu and the focus stay |
| The date changes in one language, and then the player switches | The other daily slot follows the rules of a slot being shown |
| Finished daily words in both languages | Each has its own panel, and the same time left |
| Free play in English, when the draw would give the daily word in English | Another answer |
| `ç`, `á` or `ß` on the keyboard, in English | As in Portuguese: C, A, and nothing |
| English at 320 x 568 | No text is cut or wraps, except in the notice |
| The label of the button | Does not show while the menu is open |

## Changes in the documents

- Architecture: Session, Opening, Dialog (what the menu shares with it), Saved data. Plan: the status

## How to verify

- `npm run check`, `npm run check:webkit` and green CI
- The cases above. The tests of today keep running in Portuguese, now chosen by the locale of the browser.
- Two tests left by slice 08: the physical Backspace held across the notice of not saving, and across an accepted guess with motion, goes on deleting
- Captures in the PR, in both themes: the menu open at 320 x 568, 375 x 740, 740 x 360, 768 x 1024 and 1200 x 760. In English, at 320 x 568 and 1200 x 760: a refused word, a daily win and loss with the time left, the new word offered, and the notice
- Break on purpose, and a check fails: the order of the languages of the browser, the language saved before its list loads, an entry shared by both languages, the draw that skips the word of the other language, the second touch after the menu closes

## Not in this slice

- The message when a list does not load, and two tabs: 13. Statistics: 10. Help: 11. What screen readers announce: 14

## Decisions during the work

-
