# 0001. Rewrite from scratch

**Status:** accepted, 2026-12-27

**Context.** The first version, in Vue, was written by hand in one screen. It has no tests, marks repeated letters wrongly and knows 142 words. The new scope (two modes, two languages, saved progress) shares almost nothing with it.

**Decision.** Start again. The first version stays in the tag `legacy-v1`, and is not a source for the new code.

**Alternatives.** Improving it in place was cheaper, but would keep a structure made for one game in one language.

**Revisit when:** never. It is done once.
