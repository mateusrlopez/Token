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

**Regular forms.** The Portuguese dictionary (`lexico`) lacks common plurals and feminines (`vezes`, `todas`, `ações`). The build adds the words of the frequency list (`icf`) that are a regular form of a dictionary word, about 350:

- Plurals: `-s`; `-es` after r, s, z; `-ns` from m; `-ões` and `-ães` from `-ão`; `-is` from l or il (`fuzis`); `-eis` from il (`úteis`)
- Feminines: `-a` from `-o`, and their plurals

**Kept by hand, in Portuguese** (what stays was decided on 2026-12-28):

- Added: Portuguese words among the 500 most common five-letter words of `icf` still refused (`meses`), and foreign ones by the rule below
- Removed, one spelling at a time, from the whole list: what is only a name (`lucas`), and foreign words with a common Portuguese equivalent (`posts`, `looks`)
- Not removed: foreign words without one (`pizza`, `mouse`, `blues`), adapted words (`hotel`) and Portuguese verb forms (`dance`, from `dançar`). In doubt, the word stays

Answers: about 1,000 per language, chosen from the most common, one per plain form, without names, foreign words, offensive words, and most plurals and verb forms. An agent filters both languages. The user reviews the Portuguese answers before they are merged, and a second agent reviews the English ones.

**Alternatives.** The LibreOffice dictionary (MPL in the version examined) lacks verb forms and includes names. Lists taken from other games have no clear license.

**Revisit when:** players report common words being refused.
