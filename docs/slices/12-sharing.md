# Slice 12: sharing

**Goal:** after a game ends, one button copies its result as text, without giving the word away.

**Criteria:** AC-SHARE-01, AC-SHARE-02 (the copy by hand on a real phone is confirmed in slice 14)

**Modules it may change:** `ui/`, `session/`, `i18n/`. Shared files in small additions only.

**Read:** in [design](../design.md), Components (Message, End panel, Dialog), Screens (End, Copy failed), Motion and Words. In [architecture](../architecture.md), Session, Input and Dialog.

**Mockup:** [mockup.html](12-sharing/mockup.html), approved on 2026-12-29. Its scenes are in "Cena". "Texto copiado: Resultado no fim" was refused.

## Decisions already made

- The first line has the result right after the name, so that it stays beside it when a chat breaks the line. The exact forms are in the design, Words
- Dates: `05/01/2027` in Portuguese, `Jan 5, 2027` in English. It is the date of the game, not the current one
- The lines are separated by one line break, with none at the end, and the text has no address
- No link or button from the finished daily word to free play
- When copying fails, the text is already selected, so that Ctrl+C is enough

## Risky cases

| Case | Result |
|---|---|
| Win in 1, win in 6, loss, given up after 2 guesses | `1/6`, `6/6`, `X/6` with six lines, `X/6` with two lines |
| Given up without an accepted guess, in both modes | No "Share", also after a reload |
| Finished daily word, and then the date changes | "Play now" and "Share", and the text keeps the date of the game. Given up without a guess: "Play now" alone |
| The date changes while "Share" or "Statistics" is pressed, or has the focus | Both buttons are replaced by others, also where the kind is the same. The press does nothing. The title of the panel takes the focus only if one of them had it |
| A finished game opened again after a reload | The same text as before it |
| Device in a time zone behind or ahead of Brasília | The date in the text is the one of the game |
| Second touch of the Enter that ended the game | Lands on no button for 500 ms from the moment the panel appears |
| "Share" pressed twice | Copied again, and the 2 seconds of the message start over |
| `navigator.clipboard` does not exist (`http`), throws or refuses | The dialog of the failed copy |
| The browser confirms the copy while another game is on the screen, or a dialog or the language menu is open | No message, also later. If the player is already back at that game, with nothing over it, the message shows |
| The browser refuses it in that same moment | The dialog of the failed copy waits until nothing covers the page and no reveal or wave is running, and then opens, with the text of the game that was shared, also over another game. Its title and phrase are in the language of the page at that moment. After two refusals, only the last text shows. The notice of not saving comes first |
| Dialog of the failed copy: click or touch on the text, outside the text, and Tab | The whole text stays selected. In WebKit, the `blur` that `Dialog` makes on Tab erases the selection |
| The selection was lost or changed, as with Ctrl+A or Shift and an arrow, and then a click or touch on the text | The whole text is selected again. `user-select: all` alone does not do it, because `Dialog` prevents `mousedown`. The test has to clear the selection first |
| Copied by hand from the dialog, also after Ctrl+A, a right click, or with only a part selected | Always the whole shared text, as plain text: no title, no colors, no background |
| Dialog closed | The focus returns to "Share" if it was there |
| Phone on its side, page scrolled to the panel | The message shows at the top of the visible area |

## How to verify

- In the three engines, paste what the button copied, and what Ctrl+C copied from the dialog, into a field that accepts formatting (`contenteditable`), because a plain one hides the colors. Chromium needs the permission `clipboard-write`, only in its own project: the other two refuse to start with it
- Every scene of the mockup beside the running game. Captures in the pull request: each scene at 375 x 740, and the end of a loss in the daily word, the end of free play and the failed copy of six lines at 320 x 568, 740 x 360, 768 x 1024 and 1200 x 760, with both themes and both languages among them
- `states.html` shows the panel with two buttons and with one, the message with the check, and the dialog
- Break on purpose: use the current date instead of the date of the game. A test must notice

## Not in this slice

- The sharing menu of the phone (`navigator.share`): the criterion asks for a copy
- Announcing the message to screen readers, and the long touch on a real phone: slice 14
- The notice for data of a newer version, and lists that do not load: slice 13

## Decisions during the work

- None yet
