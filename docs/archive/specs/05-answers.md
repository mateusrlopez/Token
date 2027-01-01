# Slice 05: Answers

**Goal:** `POST /api/guess` marks a guess of the secret word of the day.

**Criteria:** AC-DAY-01, AC-DAY-02, AC-DAY-03 (partial: the answer. The day is done, the page is in slice 07), AC-DAY-06, AC-FAIR-01 (partial: what the server sends. The page is in slice 07), AC-FAIR-02.

## Risk

```yaml
risk:
  level: high
  reasons:
    - "A mistake here shows the answer before the end."
    - "The order cannot be corrected after publishing without changing the word of a day."
    - "The page of the next slices depends on this contract."
```

## Scope

**Modules:** `src/daily/`, `src/contract/`, `src/app/`.

**Shared files:** `next.config.ts`, `.env.development`, `.gitignore` and `tests/`.

**Read:** `docs/architecture.md` (Contract, Answers, When something fails, Security and data, Tests), ADR 0004, `AGENTS.md`.

## Decisions already made

- **One list and one secret**, without editions.
- **`ANSWERS_SECRET`:** 64 hexadecimal digits in lowercase. The key of the HMAC is the 32 bytes that they write. Both functions refuse to work without it in this form: status 500, and an error in the log without the value.
- **Build on Vercel** (`VERCEL` is set): fails without it. Other builds do not ask for it. Before the first push, the user creates it there, one for Production and another for Preview.
- **Secrets that are not real:** one in `.env.development`, only for `npm run dev`, and one for the tests, written in `tests/` and again in the unit tests, which cannot import from there. Each says so beside it. Git ignores `.env*.local`.
- **Limits:** the same of the day, 5 seconds and `no-store`, in every reply of both functions, except the 405 of Next.js.
- **Order of the checks:** secret, format, day, word.
- **Format of the guess:** JSON up to 1,024 bytes, with a language of the game, a real date, a whole attempt from 1 to 6, and a word of 5 letters from `a` to `z` in lowercase. Other fields are ignored.
- **The page has a check of the reply**, in `contract/model/`: one of the three forms, exactly 5 marks, words of 5 letters that may have accents, an `answer` when the 5 marks are correct, and for `new-day` the same rules of `GET /api/day`. Other fields are ignored.
- **The marks and the lookup** are the ones of `game/` and `words/`.

## Risky cases

| Case | Result |
|---|---|
| The same day and language, in two calls and in two servers with the same secret | The same answer |
| 23:59:59.999 UTC and the next millisecond, without restarting | The answer of each day, in each language |
| The address or the headers bring another date or time zone | The same answer |
| As many days in a row as the list has answers, from any day | Each answer once, in each language |
| The day after the last answer | The first again, in the same order |
| Another secret | Another order |
| The secret of the tests and three fixed days, in each language | The answers written in the test, so that no later change moves the order without a failure |
| A wrong word, attempts 1 to 5 | `marked`, only with the marks and the word. Nothing else in the body or in the headers |
| A wrong word, attempt 6 | Also the answer |
| The right word, any attempt | Also the answer |
| The answer is `metrô` and the guess is `metro` | Five correct, word `metro`, answer `metrô` |
| `cocar` is sent | The word comes as `coçar` |
| A word not accepted, also at attempt 6 | `unknown-word` and nothing else |
| Any other day, such as yesterday or tomorrow, with a good word or an unknown one | `new-day`, with the day and the time left, and nothing else |
| No body, broken JSON, a list, `null`, a field missing or of another type, `2026-04-31`, attempt 0, 7 or 1.5, `Metro`, `metrô`, 4 or 6 letters, a language such as `fr` or `toString` | 400, without saying more |
| 1,025 bytes, also with letters of more than one byte and without `Content-Length` | 400 |
| `GET /api/guess` | 405 |
| The secret is missing, empty, shorter, or has a capital or a space | 500 in both functions. The value is not in the log nor in the reply |
| A guess of any kind | Nothing about it in the log |
| Two calls to `GET /api/day` on the same day, at different times | Each has its own time left |
| The check of the reply gets five correct marks without `answer`, 4 or 6 marks, an unknown mark, or an unknown `result` | Refused |
| A page or a component uses `daily/server/` | `check:code` fails |

## How to verify

- `npm run check`. The cases of the replies run on the built server too, in `tests/page/`, except the ones with another secret, without one, or about the log, which are only in the unit tests.
- **Fixed answers:** a reviewer calculates them again from the architecture, without the code of the slice.
- **Build:** with `VERCEL=1`, it fails without the secret and with a wrong one, and passes with a good one.
- **No secret:** in the files and the history of the branch, only the two secrets above have 64 hexadecimal digits. They are not in the built files, and the JavaScript of the pages has no list of answers.
- **Mutation testing,** by hand: local time in place of UTC, the day moved by one, the key as text in place of bytes, a code without the language, the list not sorted, the answer sent at attempt 5 or with `unknown-word`, the word checked before the day, and a limit counted in letters in place of bytes.
- **Going back:** before publishing, revert the pull request. After it, also check that the answer of the day is the same.

## Not in this slice

- The page that sends the guess: slice 07. The limit of calls by address, and the hourly test: slice 16. Publishing: slice 18
