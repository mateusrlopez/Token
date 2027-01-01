# Requirements

What the system does, not how.

**Approved:** 2026-12-31, by the user

## Purpose

A daily word guessing game for the browser, in Portuguese and English. It is published for real, on a free service, to complement a portfolio. The project is also the test of the process that builds it.

Anyone with the link plays, without an account. It succeeds when the game is online, works well for whoever opens the link, and costs nothing to run. When goals conflict, the smaller scope wins, as long as the published game works well.

## Terms

- **Day:** from 00:00 to 24:00 UTC, by the clock of the server.
- **Answer:** the word to discover. Each language has one for each day.
- **Game:** the attempts of one player at the answer of one day in one language.
- **Finished game:** a game won or lost.
- **Accepted word:** a word in the list of its language, which is the only kind that can be a guess.

## Criteria

### Game (GAME)

| ID | Input or state | Observable result |
|---|---|---|
| AC-GAME-01 | A player opens the game in a language, with no game of the day | An empty board of 6 attempts of 5 letters |
| AC-GAME-02 | An accepted word is sent | Each letter is marked as correct, present in another position, or absent, and one attempt is used |
| AC-GAME-03 | The guess repeats a letter more times than the answer has it | Correct positions are marked first, then present ones from left to right, never more times than the letter exists in the answer. The rest are absent |
| AC-GAME-04 | The guess has fewer than 5 letters | It is refused with a message, and no attempt is used |
| AC-GAME-05 | The guess is not an accepted word | It is refused with a message, no attempt is used, and the letters stay for editing |
| AC-GAME-06 | The guess is the answer | The game is won, and no other guess is accepted |
| AC-GAME-07 | The sixth guess is not the answer | The game is lost, and no other guess is accepted |
| AC-GAME-08 | The game is finished | The result and the answer are shown |
| AC-GAME-09 | The page is reloaded, or closed and opened again on the same day in the same browser | The game is as it was, finished or not. Letters typed and not sent may be lost |
| AC-GAME-10 | The server does not answer, or answers with an error | A message says so, the typed guess stays, and the player can send it again |
| AC-GAME-11 | The saved game is damaged and cannot be read | An empty game starts, without an error |
| AC-GAME-12 | The browser does not let the page save | A message says so when the page opens, and the game works until the page is closed or reloaded |

### Day (DAY)

| ID | Input or state | Observable result |
|---|---|---|
| AC-DAY-01 | Two players play the same language on the same day | Both have the same answer |
| AC-DAY-02 | The day changes | Each language has a new answer |
| AC-DAY-03 | The clock or the time zone of the player's device is changed | The answer of the day does not change |
| AC-DAY-04 | A guess is sent in a game of an earlier day | It is not evaluated, a message says that there is a new word, and the board starts again empty, for the current day |
| AC-DAY-05 | The page is opened with an unfinished game of an earlier day | The game of the current day starts, empty |
| AC-DAY-06 | The answers of a language over the days, with the same list of answers | None repeats before all of them were used |

### Fairness (FAIR)

| ID | Input or state | Observable result |
|---|---|---|
| AC-FAIR-01 | The game is played in the page and is not finished | Nothing sent to the browser contains the answer or allows it to be calculated, other than the marks of the guesses |
| AC-FAIR-02 | Someone reads the whole repository | They cannot find out the answer of the current day or of a future one |

### Languages (LANG)

| ID | Input or state | Observable result |
|---|---|---|
| AC-LANG-01 | The player changes the language | Texts, keyboard and game are those of the chosen language |
| AC-LANG-02 | The player changes the language in the middle of a game and comes back on the same day | The first game is as it was |
| AC-LANG-03 | The first visit | The game opens in Portuguese if the preferred language of the browser is Portuguese, of any country, and in English otherwise. The control to change it is visible |
| AC-LANG-04 | A later visit in the same browser | The last language used opens |
| AC-LANG-05 | A word in Portuguese has accents or cedilla | It is typed without them, and a letter with and without them is the same letter. Once the guess is accepted, the board shows the correct spelling |
| AC-LANG-06 | Words in Portuguese differ only in accents or cedilla | They count as one accepted word, always shown in its most common spelling during the game. If the answer is one of them in another spelling, that spelling appears only when the game is finished |

### Keyboard (KEY)

| ID | Input or state | Observable result |
|---|---|---|
| AC-KEY-01 | The player uses the physical keyboard | Letters, delete and send work |
| AC-KEY-02 | The player uses the keyboard on the screen | Letters, delete and send work |
| AC-KEY-03 | A letter was used in a guess | Its key on the screen shows the best mark it has received: correct, then present, then absent |

### End of the game (END)

| ID | Input or state | Observable result |
|---|---|---|
| AC-END-01 | The game is finished | A countdown shows the time left until the next word, by the clock of the server |
| AC-END-02 | The player asks to share a finished game | A text is copied with the game, the language, the day, the number of attempts and the marks as emojis, without any letter of the guesses or of the answer |
| AC-END-03 | The text cannot be copied | A message says so, and the text is shown for copying by hand |

### Statistics (STAT)

Each language has its own.

| ID | Input or state | Observable result |
|---|---|---|
| AC-STAT-01 | The player opens the statistics | They show games finished, percentage of wins, current streak and wins by number of attempts |
| AC-STAT-02 | A game is finished | It counts once, however many times the page is reloaded |
| AC-STAT-03 | A game is interrupted by the change of day | It is not a finished game and counts as a day not played |
| AC-STAT-04 | The current streak | It is the number of consecutive days won, up to today, or up to yesterday while the game of today is not finished. A loss or a day not played takes it to zero |
| AC-STAT-05 | No game was finished | The statistics show zeros, without an error |

### Help (HELP)

| ID | Input or state | Observable result |
|---|---|---|
| AC-HELP-01 | The player opens the help, at any moment | It explains the attempts, the meaning of each mark, the time of the new word and what happens to an open game then |
| AC-HELP-02 | The player closes the help | The game is as it was |

## Numbers

| What | Value | When it applies |
|---|---|---|
| Cost | Zero | Always |
| Content of the page visible | Up to 2.5 s | First visit, on a phone with a 4G connection |
| First mark of a guess shown after sending it | Up to 1 s in 95% of the guesses | Normal use, including the first call after a time without visits |
| Players supported | 500 a day, within the free limits of the hosting | Every day of a month, all of them finishing the game in both languages, with one refused word in each attempt. Measured before publishing |
| Accessibility | WCAG 2.2, level AA | Every screen. The whole game works by keyboard and with a screen reader, and no mark depends only on color |
| Width of the screen | From 320 px | Every screen |
| Browsers | Current versions of Chrome, Firefox, Safari and Edge | Computer and phone |

## Data and privacy

- No account, and no personal data asked for.
- The game, the statistics and the language are kept only in the player's browser.
- The server receives only what it needs to mark a guess, and does not keep it. The statistics are never sent.
- There are no cookies.
- Guesses and the content of saved games are never written to logs.
- No analytics and no advertising.

## Out of scope

- Accounts, and the same game or statistics on more than one device
- Hard mode
- A control to change the theme
- Free games, and games of past days
- Rankings and any contact between players
- Commercial use, which the free plan of the hosting does not allow

## Accepted limitations

- Whoever deletes or restores the data of the browser, or opens a private window, can play the same day again. Without an account it cannot be prevented. Accepted by the user on 2026-12-31.
- Statistics are lost with the data of the browser. It follows from having no account. Safari can erase them after 7 days of use without opening the game. Accepted by the user on 2026-12-31.
- Whoever changes the data saved in the browser, or calls the server without the page, can play again or find out the answer of the day. It harms no other player, and preventing it is not worth its cost. Decided by the user on 2026-12-31.
- The word changes at 21:00 in Brasília, and an open game is lost then. Decided by the user on 2026-12-31.
- Above the free limits of the hosting, the game can be offline for weeks, until it is turned on again by hand. It follows from the cost of zero. Accepted by the user on 2026-12-31.
