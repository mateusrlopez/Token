# Slice 09: languages

**Goal:** the player chooses Portuguese or English for words and interface, each with its own games.

**Criteria:** AC-PREF-01, AC-PREF-02, AC-PREF-04, AC-DATA-02. The criteria already done now hold in English too

**Modules it may change:** `src/i18n/`, `src/session/`, `src/storage/`, `src/ui/`. In small additions: `src/` root, `tests/`, `playwright.config.ts`, documents

**Read:** [architecture](../architecture.md): Flows, Saved data, When something fails. [Design](../design.md): Language menu, Dialog, quality rule 6, Words

**Mockup:** [languages.html](09-languages/languages.html). The design wins where they differ

## Decisions already made

- New entries `token.game.daily.en` and `token.game.free.en`. `token.choices` gains `language`, `pt` or `en`. The version stays 1. An invalid one counts as absent and keeps the others
- After a choice in the menu, the language on the screen is saved once its list is loaded, even if it did not change. Until then `language` stays as it was. While absent, each load follows the browser (AC-PREF-02), by the first part of each tag, in any case: `pt-PT`, `EN-us`
- Both languages share the mode. Switching the language does to the board what switching the mode does
- Only the list of the language on the screen is requested, once, also while it is on its way. One that failed is requested again when its language is chosen, even if it is the current one
- `lang` is `pt-BR` or `en`, on the page and on each option. The menu is a named group, its button has `aria-expanded`, and its options `aria-pressed`
- Opening the menu ends the motion going on. The notice of not saving, and the scroll and focus of the end panel, wait until it closes

## Risky cases

| Case | Result |
|---|---|
| Browser with `fr, pt-PT, en`; `fr`; `en-GB, pt`; an empty list | Portuguese; English; English; English |
| Choices of slice 08, with no language | The language of the browser. Theme, mode and games are kept |
| Letters typed in the four slots, going around them, then a reload | Each keeps its own. After the reload, the last mode and language, with guesses and no letters |
| Choosing a language whose list takes long | Texts, `lang` and code change at once, over an empty board and a dimmed keyboard. The mode can be switched |
| The same, and a reload before the list arrives | The language of before |
| The same, and a theme or mode chosen meanwhile | They are saved, with the language of before |
| Portuguese, English and Portuguese again before the English list arrives | `language` becomes `pt`. When the list arrives the Portuguese game stays, no English game is started or saved, and there was one request |
| Another language chosen while the first list still loads | The game of the first is neither started nor saved |
| The list of the other language fails | The board stays empty and the language is not saved. Choosing it again requests the list again. Going back shows the game as it was, and saves that language |
| Double touch in one place: on the button, and on an option | The menu stays open. One language chosen, and nothing under the menu is pressed |
| A press outside: on a key, the mode, the theme, the button of the end panel | Only closes the menu |
| Opened with a click, closed with Esc, then Enter | The guess is sent: the button did not have the focus. |
| Opened with the keyboard, closed with a press outside, then Enter | The guess is sent |
| Browser in English, nothing saved, and English chosen in the menu | It is saved, and stays when the browser changes |
| Enter held on the button | The menu opens, and stays open |
| Opened and closed in the same language with a key held | The physical Backspace goes on deleting. A key of the screen is cancelled |
| A key of the screen, or the physical Backspace, held while the menu opens or the language changes | Nothing reaches the other board |
| Opened during the last reveal, of a win or of a loss, and closed | Then the page shows the end panel and its title takes the focus, also when the button had it. If another language was chosen, neither, also when coming back |
| Saving refused during a reveal, with the menu open | The notice comes when the menu closes, in the language on the screen |
| The date changes with the menu open | The daily board under it follows its rules. The menu and the focus stay |
| The date changes in one language, and then the player switches | The other daily slot follows the rules of a slot being shown |
| Finished daily words in both languages | Each has its own panel, and the same time left |
| Free play in English, when the draw would give the daily word in English | Another answer |
| `ç`, `á` or `ß` on the keyboard, in English | As in Portuguese: C, A, and nothing |
| English at 320 x 568 | No text is cut or wraps, except in the notice |
| The label of the button | Does not show while the menu is open |

## Changes in the documents

- Architecture: Session, Input, Dialog (what the menu shares with it), Motion, Opening, Saved data. Plan: the status. `states.html` gets a button that opens the menu

## How to verify

- `npm run check`, `npm run check:webkit`, green CI and the cases above. The tests of today stay in Portuguese, by the language of their browser, in Vitest too. In English: a refused word, a win and a loss in both modes, a reload, and the change of date.
- Two tests left by slice 08: the physical Backspace goes on deleting when held across the notice of not saving, or across a reveal (letters typed after it)
- Captures, in both themes: the menu at 320 x 568, 375 x 740, 740 x 360, 768 x 1024 and 1200 x 760. In English, at 320 and 1200 px: a refused word, a daily win and loss, the new word offered, and the notice
- Break on purpose, and a check fails: the order of the browser languages, saving before the list loads, an entry shared by both languages, the draw that skips the word of the other one, the second touch after the menu closes

## Not in this slice

- The message when a list does not load, and two tabs: 13. What screen readers announce, and the back gesture of Android: 14

## Decisions during the work

-
