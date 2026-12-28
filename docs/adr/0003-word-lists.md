# 0003. Word lists

**Status:** accepted, 2026-12-27

**Context.** Each language needs a large list of accepted guesses and a smaller one of answers that people know. The license must allow redistribution, and Portuguese needs accents and a measure of how common each word is.

**Decision.**

| | Portuguese | English |
|---|---|---|
| Source | [fserb/pt-br](https://github.com/fserb/pt-br), commit `93ba2a6` | [SCOWL](http://wordlist.aspell.net/) 2020.12.07, common, American and British words, up to size 70, without those that have capitals |
| License | MIT | Permissive, with notice |
| Accepted | dictionary words and verb forms, plus regular plurals and feminines: 8,940 without counting accents | 6,506, without accents |
| Common first | frequency score of the same source | the size of the list in which a word appears |

**Regular forms.** The Portuguese dictionary (`lexico`) lacks common plurals and feminines (`vezes`, `todas`, `ações`). The build adds the words of the frequency list (`icf`) that are a regular form of a dictionary word, 380:

- Plurals: `-s`; `-es` after r, s, z; `-ns` from m; `-ões` and `-ães` from `-ão`; `-is` from l or il (`fuzis`); `-eis` from il (`úteis`)
- Plurals that also change the accent: `-éis` from `-el` (`anéis`), `-óis` from `-ol`, `-eses` from `-ês` (`meses`)
- Feminines: `-a` from `-o`, and their plurals

**Kept by hand, in Portuguese** (what stays was decided on 2026-12-28):

- Added: take the five-letter words of `icf` whose plain form is still refused after the dictionary, the verb forms and the regular forms, before any change by hand. Sort them from the most common to the least, and read the first 500. Of these, the Portuguese words are added (`anciã`, `sopão`), and the foreign ones of daily use without a common Portuguese equivalent (`email`, `wafer`). Names, and brands that are only brands, are not
- Also added, outside those 500: `super`, because the dictionary has only `súper`, and the current spelling of a word removed below, when no source has it (`noias`)
- Removed, one spelling at a time, from the whole list: what is only a name (`lucas`), foreign words with a common Portuguese equivalent (`posts`, `looks`), and spellings from before the spelling agreement (`jóias`, `uréia`, `enjôo`), so that the current one is shown. Words that end in `-éis`, `-ói` or `-óis` are correct today
- Not removed: foreign words without one (`pizza`, `mouse`, `blues`), adapted words (`hotel`) and Portuguese verb forms (`dance`, from `dançar`). In doubt, the word stays

Of the words with one plain form, the most common is shown: the lowest score in `icf`, then alphabetical order.

Answers: about 1,000 per language (1,033 and 990), chosen from the most common, one per plain form, without names, foreign words, offensive words, and most plurals and verb forms. An agent filters both languages. The user reviews the Portuguese answers before they are merged, and a second agent reviews the English ones.

**Alternatives.** The LibreOffice dictionary (MPL in the version examined) lacks verb forms and includes names. Lists taken from other games have no clear license.

**Revisit when:** players report common words being refused.
