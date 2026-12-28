# 0003. Word lists

**Status:** accepted, 2026-12-27

**Context.** Each language needs a large list of accepted guesses and a smaller one of answers that people know. The license must allow redistribution, and Portuguese needs accents and a measure of how common each word is.

**Decision.**

| | Portuguese | English |
|---|---|---|
| Source | [fserb/pt-br](https://github.com/fserb/pt-br) | [SCOWL](http://wordlist.aspell.net/), American and British, up to size 70 |
| License | MIT | Permissive, with notice |
| Accepted | dictionary words and verb forms, plus regular plurals and feminines: about 9,000 | about 6,500 |
| Common first | frequency score of the same source | the size of the list in which a word appears |

The Portuguese dictionary lacks common plurals and feminines (`vezes`, `todas`, `ações`). A rule adds words of the frequency list that are a regular form of a dictionary word: 407 in the measurement. A small file kept by hand adds what still lacks (`meses`, `úteis`) and removes what should not be there.

Answers: about 1,000 per language, chosen from the most common, one per plain form, without names, foreign words, offensive words, and most plurals and verb forms. An agent filters both languages. The user reviews the Portuguese answers before they are merged, and a second agent reviews the English ones.

**Alternatives.** The LibreOffice dictionary (MPL in the version examined) lacks verb forms and includes names. Lists taken from other games have no clear license.

**Revisit when:** players report common words being refused.
