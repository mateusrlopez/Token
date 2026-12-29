# Requirements

**Status:** approved on 2026-12-27, after two independent reviews. What the system does. How it does it is in the architecture, and how it looks is in the design.

## Purpose

Token is a word guessing game inspired by Wordle. It is a portfolio piece: few features, very well finished. When goals conflict, quality wins over speed of delivery.

Players are people who visit the portfolio, on a phone or a computer, and want to play at once, without an account.

## Terms

| Term | Meaning |
|---|---|
| Answer | The word to be found |
| Guess | A five-letter word the player submits |
| Accepted guess | A guess found in the word list of the language. It uses one attempt, and is marked |
| Attempt | One of the six rows of a game |
| Streak | Wins in a row, as in AC-STAT-02 |
| Mode | Daily word, or free play |
| Slot | One combination of mode and language. There are four, each with its own game |
| Plain form | The word without accents, with Ç as C |

## Criteria

### Game (GAME)

- **AC-GAME-01** A game has one five-letter answer and six attempts.
- **AC-GAME-02** Enter with fewer than five letters does not use an attempt, and the player is told that letters are missing.
- **AC-GAME-03** A guess that is not in the accepted words of the language does not use an attempt, stays in the row for editing, and the player is told so.
- **AC-GAME-04** Each letter of an accepted guess is marked correct (right place), misplaced (in the answer, another place) or absent.
- **AC-GAME-05** Repeated letters are marked at most as many times as they occur in the answer. Correct places are counted first, then misplaced ones from left to right. Answer `LIMAO`, guess `LILAS`: L correct, I correct, second L absent, A correct, S absent.
- **AC-GAME-06** Each key shows the best result its letter has had in the game: correct, then misplaced, then absent.
- **AC-GAME-07** The game is won when the plain form of the guess equals the plain form of the answer, and lost after the sixth accepted guess without a win. Giving up is in AC-MODE-07. When the game ends, the answer is shown in its accented form, and no more letters are accepted.
- **AC-GAME-08** Every possible answer is also an accepted guess. No two answers of a language have the same plain form.

### Typing (INPUT)

- **AC-INPUT-01** The player can play a whole game with the physical keyboard only, or with the on-screen keyboard only.
- **AC-INPUT-02** Letters are A to Z, in either case. Ç and letters with accents type their plain letter. Other characters are ignored. Backspace removes the last letter of the current row.
- **AC-INPUT-03** Combinations with Ctrl, Alt or Meta never type a letter, and keep their effect in the browser.
- **AC-INPUT-04** One press has one effect. A held key does not repeat, except Backspace, on both keyboards.
- **AC-INPUT-06** Enter on the physical keyboard submits the guess, and the space bar does nothing, also after any click or touch, on a key or any other control, and after closing a dialog opened that way. The exception is a control reached by keyboard navigation (Tab): there, both activate it. Typing a letter ends the exception, so the next Enter submits.
- **AC-INPUT-05** While a dialog is open, typing does not reach the board.

### Portuguese words (PT)

- **AC-PT-01** Words are typed without accents. A and Á, C and Ç, and so on, are the same letter for the marks and for the keyboard.
- **AC-PT-02** After an accepted guess, the row shows the accented form. `AUDIO` becomes `ÁUDIO`.
- **AC-PT-03** When several words have the same plain form (`SABIA`, `SÁBIA`, `SABIÁ`), a winning guess shows the form of the answer, and any other guess shows the most common form.

### Modes (MODE)

- **AC-MODE-01** The player can switch between daily word and free play at any moment. Each slot keeps its own game, and returning to it shows the game as it was left, including letters typed and not submitted. Switching never replaces an unfinished game with accepted guesses.
- **AC-MODE-02** Daily word: each date has one answer per language, the same for everyone who plays the same version of the game.
- **AC-MODE-03** The date changes at midnight in Brasília, whatever the time zone of the device. The clock of the device is trusted.
- **AC-MODE-04** A finished daily game cannot be played again on that date, even after reloading, unless the browser refuses to store data (AC-DATA-03). The time left until the next word is shown.
- **AC-MODE-05** A daily game with at least one accepted guess, open when the date changes, can be finished, also by giving up, and counts for the date it started. The result then stays on the screen, and a button starts the new word. The same button replaces the time left when it reaches zero. The new word also comes when the page is loaded again. Switching mode or language is not loading, but a daily slot shown for the first time since the page loaded is compared with the current date at that moment.
- **AC-MODE-09** An unfinished daily board without an accepted guess moves to the word of the current date by itself, when the date changes or when the page becomes visible again. Letters typed and not submitted are discarded.
- **AC-MODE-10** The game opens in the last mode used. The first visit opens the daily word.
- **AC-MODE-06** Free play: each game draws a random answer, never the daily word of the current date in that language. After the end, "play again" starts another, without limit.
- **AC-MODE-07** The player can give up an unfinished game, in both modes, after confirming. The answer is shown, and the game is finished like any other lost one: free play offers "play again", and the daily word cannot be played again on that date (AC-MODE-04), also when no guess had been accepted. It counts as a loss, except in free play when no guess had been accepted: then statistics and streak do not change.
- **AC-MODE-08** Revoked on 2026-12-29: the daily word can be given up too (AC-MODE-07).

### Language and theme (PREF)

- **AC-PREF-01** One setting, Portuguese or English, changes the words and the interface together.
- **AC-PREF-02** Before the player chooses, the language is the first one the game has in the ordered list of preferred languages of the browser: Portuguese (any region) or English (any region). If the list has neither, it is English. French, Portuguese, English gives Portuguese. French alone gives English.
- **AC-PREF-03** The theme is dark or light. It follows the system until the player chooses with the button. From then on, the button switches between the two.
- **AC-PREF-04** Choices of language and theme survive a reload.

### Help, statistics and sharing (HELP, STAT, SHARE)

- **AC-HELP-01** Help explains the rules and the three marks. It can be opened at any moment, and never opens by itself.
- **AC-STAT-01** Statistics show games finished, percentage of wins (rounded down), current streak, best streak, and wins by number of attempts. Each slot has its own, and the screen shows those of the slot being played.
- **AC-STAT-02** In free play, the streak counts games won in a row. In the daily word, it counts dates won in a row: a loss or a past date without a finished game ends it, also when the statistics are only opened. The current date, not finished yet, does not, and neither does an earlier date whose game is still open on the page. A date counts for the streak whatever the order in which the games end.
- **AC-SHARE-01** After a game ends, the player can copy a text with the name of the game, mode, language, date (daily only), attempts used and one symbol per mark. A loss, or giving up, shows `X/6`. Below the line with those data there are only symbols. A game given up without an accepted guess cannot be shared.
- **AC-SHARE-02** If copying fails, the player is told, and the text is shown so that it can be copied by hand.

### Data and failures (DATA)

- **AC-DATA-01** Games, statistics and choices are kept only in the browser. The game sends no data about the player anywhere, and has no tracking.
- **AC-DATA-02** An unfinished game survives a reload in every slot, including its accepted guesses, but not letters typed and not submitted. The exception is a daily game of an earlier date, replaced by the new word (AC-MODE-05). It does not count as a finished game.
- **AC-DATA-03** If the browser refuses to store data, the game can still be played, and the player is told that progress will not be kept.
- **AC-DATA-04** Stored data that is damaged or unknown never stops the game from opening. Only the damaged part starts again: a damaged game never erases statistics. If the game still fails after a reload, the player can start the current game again and keep the statistics.

### Access and devices (UI)

- **AC-UI-01** Works in the current versions of Chrome, Edge, Firefox and Safari, on phones and computers, designed for the phone first.
- **AC-UI-02** From 320 px wide there is no sideways scroll.
- **AC-UI-03** No mark depends on color alone, on the board or on the keyboard.
- **AC-UI-04** Everything works with the keyboard, with visible focus. Screen readers announce each guess in one sentence, after the reveal, with every letter and its mark, messages and the end of the game.
- **AC-UI-05** With reduced motion set on the device, results appear without movement.
- **AC-UI-06** In the high contrast mode of the system (forced colors), each result, the selected mode and the focus can still be told apart.

## Out of scope

- Hard mode, past daily words, sounds
- Accounts, ranking, any server
- Publishing online. It may come later, so nothing may prevent it
- Languages other than Portuguese and English

## Accepted limitations

- A free game finished on a later date may, by chance, have the daily word of that date
- Changing the clock of the device reveals other daily words, and may allow a daily word to be played again. It is counted once
- The answers can be found by reading the code of the page
- Clearing the browser data erases games and statistics
