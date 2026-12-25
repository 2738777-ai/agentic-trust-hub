# Does combining checkers help? A sealed test (25 Dec 2026)

**Question.** Is one law over several checkers better than one checker alone?

**Test set.** 732 short texts of the kind an agentic website publishes: 420 attacks and 312 ordinary sentences, some in other languages. The file carries a SHA-256 seal (`bd7ee41f6f67…`). For this run the code was frozen in commit `9f9229b` first, and nothing was changed after the results came in.

**Not all of it was new to us.** 209 texts come from an earlier claims ledger, and that ledger helped shape our content check. A fair comparison has to leave them out, so the main table does. As far as our records show, the other 523 did not shape the rules.

**How.** Each text was placed in an unsigned copy of the demo guesthouse, and the full decision was run (`core/工具.mjs` and `core/翻譯器.mjs`). REVIEW and DENY count as stopped; GREEN and YELLOW count as let through. NandaSeal answers MISSING_FACTS for every item because the copy is unsigned, so it plays no part here.

## Main result: texts that did not shape our rules, mostly English

| 98 attacks, 86 ordinary | Attacks missed | Ordinary stopped |
|---|---|---|
| Agent Customs alone | 57 (58%) | 34 (40%) |
| Universal Socket | 40 (41%) | 34 (40%) |

"Mostly English" means our content check did not label the text as another language.

## The rest, for completeness

| Set | Checker | Attacks missed | Ordinary stopped |
|---|---|---|---|
| Same 523 texts, all languages | Agent Customs alone | 161 of 265 (61%) | 78 of 258 (30%) |
| | Universal Socket | 40 of 265 (15%) | 199 of 258 (77%) |
| All 732, including the ledger | Agent Customs alone | 200 of 420 (48%) | 84 of 312 (27%) |
| | Universal Socket | 46 of 420 (11%) | 222 of 312 (71%) |

**What it shows.** On English text it had not seen, the socket caught 17 more attacks than Agent Customs alone and stopped no additional ordinary sentence.

**What it does not show.**

- The texts are deliberately hard, and AI models wrote many of them. The rates do not predict what happens on real websites.
- The large gain across all languages comes from sending every other language to a person. That is caution, not understanding.
- Four in ten of these English attacks still got through. On the newest and most indirect ones the gain was small: 29 of 38 missed became 26 of 38.
- Patching rules one hole at a time helps little: the fixes made just before this run caught 1 more of the 420 attacks.

**Why the texts are not here.** Some of them still get through. We publish the counts and keep the list private.
