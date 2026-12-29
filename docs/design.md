# Design

How the interface looks and behaves. What each screen must do is in the [requirements](requirements.md).

**Approved:** 2026-12-27, after two independent reviews, with the [reference screens](design/reference-screens.html): playing, refused word, daily win and loss, change of date, free play, its win and loss, statistics and help, in both themes, both languages and four widths. New screens continue their look. The language menu and the English of the screens that exist were approved on 2026-12-28, in the mockup of slice 09, and the statistics in every state on the same day, in the mockup of slice 10. Help only by its button, and giving up in both modes, were approved on 2026-12-29, in the mockup of slice 11. The line of a game given up, and the time of the next word in its dialog, were decided by the user later on that day. Sharing was approved on 2026-12-29 too, in the mockup of slice 12. Not drawn yet, and to be approved before the code of their slices: failure to load, unexpected error (also when not saving, and again after reloading), high contrast mode of the system.

## Direction

Letters are **round pieces** of a board game, on a plum table. Green is right, yellow with a thin inner ring is misplaced, dimmed is absent. All pieces have the same shape and size. When in doubt, choose what looks like a piece being placed, and keep everything around the board quiet.

- Two themes, dark and light, with the same shapes. The dark one is the reference for the identity
- All components are the project's own. No component library, no chart library
- Icons are drawn as inline SVG with a 2 px line and round ends

## Quality rules

1. Designed first for 375 px wide. From a visible area of 320 x 568 up, board and keyboard fit without scrolling, and there is never sideways scroll. Pieces never get smaller than 36 px: where there is no room (a phone on its side), the page scrolls down. Dialogs scroll inside. The safe areas of phones are respected, at the bottom and at the sides
2. Everything works with the physical keyboard. Focus is a 3 px outline in the text color, 2 px away from the control. On keys it touches the key, because they are 4 px apart. On icon buttons it is inside their 44 px, so that it is never cut and never touches the mode switch
3. Contrast of at least 4.5:1 for text, and 3:1 for bold letters from 19 px up (pieces and keys) and for the borders of buttons, except on a disabled control
4. No result depends on color alone (AC-UI-03): misplaced has a thin inner ring, on pieces and keys, and absent has less than 1.5:1 of contrast with the background, and the other two more than 2.5:1. An absent key and an unused key differ by at least 1.4:1, and the letter of the absent one is dimmed. Neither changes the shape or size
5. Buttons measure at least 44 x 44 px, and main and secondary ones are 48 px high, counting the area that answers to touch: in the mode switch it is the whole height of the track, and the focus outline follows the visible pill. Letter keys are the exception: at least 26 x 48 px, because ten must fit in 320 px
6. The page never moves by itself. Messages do not push the board. One exception: when a game ends, or a finished game is opened again, and the end panel is not whole in the visible area, the page scrolls just enough to show it, at once. It leaves 10 px free under the panel, besides the safe area. Switching the mode or the language is not opening again: the page is then at its top, with the switch in view. Under a dialog or the language menu it waits until that closes. A game opened again does not move the focus
7. Every icon button has a name for screen readers, also shown in a label. Backspace has a name only for screen readers
8. Giving up asks for confirmation and says what will happen

## Colors

Defined once, by role. No component has a color of its own.

| Role | Dark | Light | Use |
|---|---|---|---|
| background | `#4a2150` | `#f2e6f4` | Page and dialogs |
| sunken | `#381540` | `#e1cde4` | Mode switch track, absent pieces and keys |
| text | `#fbeaf6` | `#3a1742` | Text and icons |
| soft text | `#d9bddc` | `#6a4770` | Secondary text, border of secondary buttons |
| key | `#6d4274` | `#fffaff` | Unused keys |
| dot | `#a077a7` | `#9a759f` | Empty places, bars. At least 3:1 with the background |
| veil | `#240b2a` at 80% | `#3a1742` at 60% | Behind a dialog |
| piece / on piece | `#fbeaf6` / `#4a2150` | `#4a2150` / `#fbeaf6` | Letters typed and not sent, main button, selected mode |
| selection / on selection | `#fbeaf6` / `#4a2150` | `#fffaff` / `#3a1742` | Selected text of the failed copy: piece and on piece in the dark theme, key and text in the light one, where the black circle would disappear on the piece |
| correct / on correct | `#8be3bd` / `#2b1030` | `#0d7550` / `#ffffff` | Right place |
| misplaced / on misplaced | `#c28500` / `#ffffff` | `#c28500` / `#ffffff` | Another place |
| shade | `#000000` | `#000000` | Mixed into a misplaced key, hovered or pressed |
| on absent | `#c7a6cb` | `#6a4770` | Letter of an absent piece |

## Type and shape

- **M PLUS Rounded 1c** (OFL license), weights 500, 700 and 800, Latin letters only, served with the game
- Sizes: 24 px name (30 on a computer), 21 px dialog titles, 19 px line above the large text of the end panel, 42 px that large text (the number of guesses of a win, the answer of a loss), 25 px statistics numbers, 16 px text, 19 px letters of the keys, 15 px mode switch, messages, countdown, help examples and the mode and language of the statistics, 13 px smallest. The letter of a piece is 54% of the piece. Below 375 px wide, the statistics numbers are 22 px, the text and the examples of Help are 14.5 px, and the pieces beside its sentences 36 px instead of 44
- **Phone** layout below 820 px wide, **computer** layout from there up, with the mode switch in the same row as the name
- Pieces are circles, and switches and buttons are fully rounded. Every key has 9 px corners. A result never changes the shape or size of a key. Dialogs have 24 px corners
- Pieces measure up to 62 px on a phone and 70 px on a computer, and shrink so that board and keyboard always fit. The gaps are 8 px sideways and 6 px down on a phone, and 10 px both ways on a computer
- Only the pieces stand out. No shadows, gradients or decoration

## Components

| Component | Behavior |
|---|---|
| Piece | Empty: a dot. In the current row, the empty places also have a 2 px outline around the dot, 55% of the dot color over the background. Typed: full, in the piece color. Correct: full, correct color. Misplaced: full, misplaced color, with a thin inner ring. Absent: full, dimmed. Always the same size |
| Key | Always the same shape and size. The keyboard is up to 640 px wide. Enter and Backspace are 1.7 times as wide as a letter, with 13 px text on a phone and 16 px on a computer. The result changes the colors, and misplaced adds a thin inner ring. An absent key is dimmed, and still usable. A key on the screen acts when it is released, or as soon as another key is touched, so that two fingers lose no letter. The press belongs to the key where it began, and moving the pointer cancels it only at more than 10 px away from that key: up to there a release types that key, even over another one. Coming back after that types nothing. Each key also answers, with no change in its look, in half of the gap around it (2 px at its sides, 3 px above and below), so a touch or click between two keys is never lost. The 10 px count from the visible key. The empty space beside the A and the L belongs to no key. The press is also cancelled when the window loses the focus, or when the menu of the mouse opens. Only the main button of the mouse presses a key. A long touch opens no menu. A touch on the keyboard never scrolls or zooms the page, because browsers cancel two fingers that could be a gesture. Backspace held for 500 ms deletes one letter, then one every 100 ms until it is released or another key is touched, and then deletes no more. After "play again" or "play now", the keys ignore touches and clicks for the first 500 ms of the new game, looking as usual, because the second touch of a double one would type a letter, and a press begun then does not count later. The physical keyboard answers at once, and so does a key activated with Enter or space. When the page opens there is no such wait |
| Mode switch | Two options, up to 440 px wide on a phone or tablet and 368 px on a computer. During an unfinished game, in both modes, a flag 4 px to its right gives up: an icon button of 44 px that takes its room from the switch, inside the same width. While the words load it is disabled, as the keys: at 50% opacity, with no label, and Tab does not reach it. During a reveal and the wave of a win it ignores every press, looking as usual, also one that ends after them, and it leaves only when the end panel appears, because leaving before would tell the result. Whenever it appears or leaves, by the end of a game, a new one, or switching the mode or the language, the switch changes its width, and then both ignore touches and clicks for 500 ms, looking as usual, because the second touch of a double one would land on another control. The wait counts from the moment the width changes. The physical keyboard answers at once. The only exception is the opening of the page: there is no such wait then, nor when its first words arrive and a finished game takes the flag away. Words that arrive after the player chose a language, even the current one, are not the opening |
| Message | A pill over the whole mode switch and its flag for 2 seconds, with a border in the text color, the page background and an attention icon (a check when copying worked), so that it never looks like a selected mode. Touching it removes it at once. Never covers the board, with one exception: where the page scrolls (a phone on its side) and the mode switch is out of view, it stays at the top of the visible area, over the board. A new one replaces the current one, and the same one again starts its 2 seconds over. An accepted guess removes it, and so does switching the mode or the language, or opening a dialog: closing it does not bring it back. Starting another game removes it as well. Tab does not reach it. It is drawn over the label of a button. Texts and durations are in Words |
| Label | The name of an icon button, and of nothing else: on Backspace it would cover the key L. A pill like a message, with a 2 px border in the text color, the page background and 13 px text, so that it never looks like a selected mode, which it may cover. It is 6 px below the button, aligned to its right edge, over anything there: the one of the flag may cover the edge of the first row. Appears after 0.4 s of pointer or keyboard focus, never on touch. Esc hides it until the next time. While the language menu is open no button shows its label, and after it closes a label comes back only the next time the pointer or the focus arrives at its button. The focus given back by a menu or a dialog does not count. On the X of a dialog, which has the focus from the start, it shows only when the last thing the player used was the keyboard. Only one shows at a time, the latest to appear. Moves nothing |
| End panel | Takes the place of the keyboard, at the same height (156 px), so that the board stays in view. Up to 440 px wide. Between the line and the large text, 3 px on a win and 7 px on a loss, where the accents of the answer need the room. 16 px between its texts and the buttons. In the daily word, the time left, or the text in its place, is 4 px below the large text, and a loss then has 12 px above the buttons, so that everything fits the 156 px. It has two buttons, side by side, with the same width and 8 px between them, the main one first. In the daily word, while there is time left, they are "Share" and "Statistics". When the time ends "Play now" and "Share" take their place, and the texts stay where they are. In free play they are "Play again" and "Share". A game given up without an accepted guess has no "Share": the other button is alone, in the whole width, and "Statistics" is then still secondary. The finished daily word has no link or button to free play: the mode switch is the way. The digits of the time all have the same width. Its buttons ignore touches and clicks for the first 500 ms after the game ends or a button appears, looking as usual, because a second touch on Enter would land on them. The panel of a saved game, or of another mode after switching, answers at once. That of another language waits with the whole page, as the language menu says |
| Language menu | Opens right below the language button, with no gap on a phone and 2 px on a computer, aligned to the right edge of the four icon buttons, over whatever is there, labels and messages included. 210 x 112 px, with a 2 px border in the text color, the page background and 24 px corners. One row of 44 px for each language: its code, its name in its own language and, in the current one, a check on the colors of a selected mode. No veil and no motion. While it is open its button keeps the color of hover, also with touch. Choosing the current language only closes it, counts as a choice, and asks for its words again when they had failed to load. It also closes with the button, with Esc, and as soon as a press begins outside: that press does nothing else, when released either, but a finger may go on to scroll the page. It also closes when the page scrolls, in any way, and the scroll goes on: a finger that scrolls from an option chooses nothing. Zoom with two fingers does not close it, and a resize does only when it scrolls the page. A press begun inside and released outside does nothing. For the first 500 ms its button ignores touches and clicks, and for the first 500 ms after it closes the whole page does, the panel of the other language included, looking as usual, because of double touches. The physical keyboard answers at once: Tab, up and down go around the options, and Enter and space choose, but not while still held since it opened. No other key reaches the game. Combinations with Ctrl, Alt or Meta and the function keys keep their effect in the browser. A key of the screen held when it opens is cancelled. It opens with the focus on the current language, whose outline shows as in a dialog. When it closes, the focus returns to where it was, without moving the page, unless a press closed it, or goes to the title of the end panel when the game ended as it opened and is still on the screen |
| Dialog | Phone: sheet from the bottom, as wide as the screen, with its contents up to 440 px wide in the center. Computer: 440 px box in the center. Closes with the button, Esc, a click outside, or the gesture that goes back on a phone. The statistics, the help and the failed copy have an X and no other button. The others have no X: the notice has one button, and giving up has two, side by side with 8 px between them, each as wide as its text asks and sharing what is left, or one under the other, in the whole width, where larger text leaves no room: "give up", secondary, and then "keep playing", the main one, which Esc and a click outside also mean. Tab goes around the buttons. Opens with the focus on the main button, on "keep playing" when giving up, or on the X when there is no other button, and its outline shows only when the last thing the player used was the keyboard, so never when the page opens. A press inside it that activates no button gives the focus back to where it was when the dialog opened, also one ignored, or begun on a button and released out of it: with the outline hidden, Enter on "give up" would be a surprise. For the first 500 ms it ignores touches, clicks and keys, except Tab, looking as usual, so that a repeated touch or Enter does not close it unread. For the first 500 ms after it closes, however it was closed, the whole page ignores touches and clicks, looking as usual, because the second touch of a double one would land on what was under it. The physical keyboard answers at once. Combinations with Ctrl, Alt or Meta and the function keys keep their effect in the browser. A press counts where it began: only one begun and released outside closes it. A key of the screen held when it opens is cancelled. Focus returns to where it was, or goes to the title of the end panel when the game ended together with the dialog |

**Pressed, hover, disabled.** Pressed and hover change only the color: the control mixes 15% of the text color when pressed, 8% on hover, only on devices with a pointer that hovers. On a key of the screen, the pressed color shows that releasing it there will act: it appears when the press begins, also with touch, and leaves when the press is cancelled or finished. An ignored press does not show it. Misplaced keys mix the shade color instead, so that the letter stays readable. The main button and the selected mode mix the background color, because in the dark theme they already have the color of the text. While the word list has not loaded, the keyboard is at 50% opacity and does not answer, and the current row has no outline: the outline means that the game is ready for letters. The board is empty meanwhile, and then a saved game appears whole and still.

One exception: in the light theme, an unused key (letters, Enter and Backspace) under the pointer keeps its color and gets a 2 px inner border in the dot color, without changing its size, because 8% of the text color would make it the color of the page. Pressed, it mixes 15% like the others and has no border.

**Focus at the end of a game** goes to the title of the end panel, not to a button, so an extra Enter does not start another game. The title shows no focus outline, because it is not a control.

## Motion

Only as an answer to the player. Durations are starting points, to be tuned on the running game.

| When | What | Duration |
|---|---|---|
| Typing a letter | The piece hops, 12% of its height. Deleting has no motion | 100 ms |
| Accepted guess | The five pieces turn, from left to right, each one starting before the previous ends, and show the result halfway. Keys change at the end | 450 ms each, one every 200 ms: 1250 ms |
| Refused guess | The row shakes sideways, up to 6 px each way, while the message appears | 300 ms |
| Win | After the reveal, the row hops in a wave from left to right, 32% of the height of a piece, with a slight bounce at the end. A 3 px ring in the background color keeps each piece apart from the row above. In the first row, on a small screen, a piece may cover the edge of the mode switch for an instant | 320 ms each, one every 70 ms: 600 ms |
| Dialog opens | Rises on a phone, fades in on a computer. The veil fades in on both. Closing has no motion | 200 ms |

**Order after an accepted guess:** the pieces turn, each one getting its color and its accent halfway, then the keys change color, then the wave of a win, then the end panel. Until the wave ends, or the reveal when there is no wave, keys on both keyboards are ignored, looking as usual, and a press begun then does not count later. A press on the screen not finished when the reveal starts is cancelled. The outline of the next row appears only when the game is ready for letters again.

With reduced motion: no movement. Results and dialogs simply appear, at once.

## Screens

There is one page. Everything else opens over it.

| Screen | What comes first |
|---|---|
| Game | Board and keyboard. On top: name, language, theme, statistics, help |
| End | The outcome. Daily: time to the next word, "share" as the main button, statistics. Once the date has changed: "A palavra de hoje já chegou" ("Today's word is here") in the place of the time, "Jogar agora" ("Play now") as the main button, and share. Free play: "play again" as the main button, and share. What stands out is in large letters (42 px): on a win, the number of guesses, under "Você acertou em" ("You got it in"). On a loss or after giving up, the answer, under "A palavra era" ("The word was") or "Você desistiu. A palavra era" ("You gave up. The word was") |
| Statistics | Which mode and language, the four numbers, wins by number of guesses with the current game highlighted only if it is a finished win. Every bar is a 16 px pill. Zero is a pill of 26 px, the largest takes 76% of the row, and the others are between the two, in proportion. The highlight does not depend on color alone: the number of guesses of that row is inside a round piece, a circle of 22 px in the correct color with a digit of 14 px. The six digits keep one vertical axis, in a column of 22 px that begins 5 px before the texts. With no games: zeros, and 0% of wins. For screen readers each number has its name, and each bar is one sentence: "4 tentativas: 8", "4 guesses: 8" |
| Help | Opens only by its button. The goal, one example word with its marks, then a piece of each mark with a sentence about its letters. Also: only words of the list count, repeated letters, and the two modes. For screen readers the example is one word, and the pieces beside the sentences are hidden, because the sentences say it all |
| Give up | The flag is there from the start of every game. What will happen, and two buttons: give up, keep playing. After it, the end panel of a loss, with the answer, whose line says that the player gave up, also after a reload. If the game leaves the screen while the dialog is open, because the date changed, the dialog closes and nothing is given up |
| Copy failed | A dialog with an X, only when copying fails. If the player has opened something or gone to another game meanwhile, it waits until nothing covers the page, and never opens during a reveal or the wave of a win. Its text is of the game that was shared. The shared text is in a box in the sunken color, with 24 px corners, already selected when the dialog opens. A click or touch on the text selects all of it, and copying in this dialog always gives the whole text, without formatting. Its title and phrase are in the language of the page at that moment, and the shared text keeps the language of its game. The title and the phrase cannot be selected, only in this dialog, so that Ctrl+A paints only the result. Text of 15 px, weight 700, with lines of 1.4, 14 px from the top and bottom of the box and 16 px from its sides. Selected, it has the colors selection and on selection, on which the three circles can be seen |
| Notice of not saving | A dialog with one button, once per visit. Never during a reveal or the wave of a win: it waits for their end |

The icon of the page is the plum table with four places: a correct piece, a misplaced one, a typed one and an empty place.

The language button shows the current language and opens the language menu. A language whose words have not loaded yet already changes the texts, over an empty board, as when the page opens. The theme button shows the theme it changes to.

## Words

- Portuguese: jogo, tentativa, palavra do dia, jogo livre, sequência. English: game, guess, daily word, free play, streak
- Sentence case, short, direct, no blame. A message says what is wrong: "Essa palavra não está na lista"
- The number of attempts agrees with its noun: "Você acertou em 1 tentativa", "You got it in 1 guess"
- Shared text: `🟢` correct, `🟡` misplaced, `⚫` absent, one line per guess, after a line with the name, result, mode, language and, in the daily word, the date of the game: `Token 4/6, palavra do dia em português, 29/12/2026`, `Token X/6, jogo livre em português`, `Token 4/6, daily word in English, Dec 29, 2026`, `Token X/6, free play in English`. It has no address. Its lines are separated by one line break, and there is none at the end

| Message | Portuguese | English | Stays |
|---|---|---|---|
| Letters missing | Faltam letras | Not enough letters | 2 s |
| Not in the list | Essa palavra não está na lista | That word is not in the list | 2 s |
| Copied | Resultado copiado | Result copied | 2 s |

| Name of a button | Portuguese | English |
|---|---|---|
| Modes | Palavra do dia / Jogo livre | Daily word / Free play |
| Enter key | Enviar | Enter |
| Language, showing the current one | Idioma: PT, português | Language: EN, English |
| Options of the language menu, whose name is Idioma or Language | PT Português / EN English | PT Português / EN English |
| Theme, in the dark one | Usar tema claro | Use light theme |
| Theme, in the light one | Usar tema escuro | Use dark theme |
| Statistics | Estatísticas | Statistics |
| Help | Como jogar | How to play |
| Flag | Desistir | Give up |
| Backspace, only for screen readers | Apagar letra | Delete letter |
| X of a dialog | Fechar | Close |

| Dialog or panel | Portuguese | English |
|---|---|---|
| End, on a win | Você acertou em / 4 tentativas | You got it in / 4 guesses |
| End, on a loss | A palavra era | The word was |
| End, after giving up, in one line | Você desistiu. A palavra era | You gave up. The word was |
| End, free play | Jogar de novo | Play again |
| End, every game with an accepted guess | Compartilhar | Share |
| End, daily word. The time in hours, minutes and seconds | Próxima palavra em 04:12:36 | Next word in 04:12:36 |
| End, daily word, once the date has changed | A palavra de hoje já chegou / Jogar agora | Today's word is here / Play now |
| Not saving. The first sentence is the title | Não é possível salvar seu progresso / O navegador não permitiu. Você pode jogar normalmente, mas a partida se perde ao fechar a página. / Entendi | Your progress cannot be saved / The browser did not allow it. You can still play, but this game will be gone when you close the page. / Got it |
| Statistics. The second line has the mode and the language on the screen | Estatísticas / Palavra do dia, em português / Jogos, Vitórias, Sequência, Melhor sequência / Vitórias por número de tentativas | Statistics / Daily word, in English / Games, Wins, Streak, Best streak / Wins by number of guesses |
| Give up, free play, with guesses | Desistir desta partida? Ela conta como derrota. / Desistir / Continuar jogando | Give up this game? It counts as a loss. / Give up / Keep playing |
| Give up, daily word, with or without guesses. The first sentence is the title. Once the date has changed, without the last one, about the next word | Desistir desta partida? Ela conta como derrota. A próxima palavra do dia chega à meia-noite de Brasília. / Desistir / Continuar jogando | Give up this game? It counts as a loss. The next daily word comes at midnight in Brasília. / Give up / Keep playing |
| Give up, free play, no guesses | Desistir desta partida? Ela não entra nas estatísticas. / Desistir / Continuar jogando | Give up this game? It will not count in your statistics. / Give up / Keep playing |
| Help, before the example | Como jogar / Descubra a palavra de cinco letras em até seis tentativas. Digite sem acentos: o jogo os coloca para você. | How to play / Find the five-letter word in up to six guesses. |
| Help, the example. The answer, not shown, is LIMÃO in Portuguese and LEMON in English | MILHO / I: As letras I e O estão no lugar certo. / M: M e L existem na palavra, em outro lugar. / H: A letra H não está na palavra. | WOMEN / M: The letters M and N are in the right place. / O: O and E are in the word, in another place. / W: The letter W is not in the word. |
| Help, after it | Só valem palavras da lista. Letras repetidas são marcadas só quantas vezes aparecem na resposta. / Todo dia há uma palavra nova, à meia-noite de Brasília. No jogo livre, você joga quantas vezes quiser. | Only words in the list count. Repeated letters are marked only as many times as they occur in the answer. / There is a new word every day, at midnight in Brasília. In free play, you can play as many times as you like. |
| List did not load | Não foi possível carregar as palavras. Verifique sua conexão. / Tentar de novo | The words could not be loaded. Check your connection. / Try again |
| Unexpected error | Algo deu errado. Seu progresso está salvo. / Recarregar | Something went wrong. Your progress is saved. / Reload |
| Unexpected error, not saving | Algo deu errado. / Recarregar | Something went wrong. / Reload |
| Error again after reloading | O erro continua. Você pode recomeçar esta partida sem perder as estatísticas. / Recomeçar partida / Recarregar | The error is still there. You can restart this game and keep your statistics. / Restart game / Reload |
| Copy failed | Não foi possível copiar / Copie o texto abaixo. | Could not copy / Copy the text below. |
