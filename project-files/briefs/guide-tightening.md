# Brief: the DM guide in tightened English

Spec issue: see the issue that links this file. Design: thread "Free up room in the DM guide again", 2026-12-19
(Opus 5.5; Fable was not this session's model). Memory: `guide-tightening-design.md`.

## Goal

Rewrite the DM's guide (`dm-kit/CLAUDE.md`) in tightened plain English so every DM request carries fewer tokens,
without changing anything the DM knows or does.

## Why

The guide rides on every DM request. Guide room Builds 1-3 moved rare text into look-ups (148,982 -> 125,329 bytes);
what is left is read in nearly every conversation, so it can only get shorter by saying the same thing in fewer
words. Dustin, 2026-12-19 1:53-1:54 PM ET: "What if you converted the language of the dm guide to something it can
understand but uses less tokens", "What about a computer language", "Tightened English then".

**Trial (main 85ae649):** four sections rewritten with every fact, number, page and line format kept:
"Your voice" 1,459 -> 1,110 bytes, "Sharing the spotlight" 1,623 -> 1,333, the difficulty bullet 3,423 -> 2,778,
"Fights you make up" 951 -> 774: 7,456 -> 5,995 (-20%). Estimate for the whole guide (MY estimate; tables are
already dense and RULE ZERO stays): 19-23 KB less, about 6,500-7,800 tokens on every DM request (1 KB is about
340 tokens).

## Decisions (Dustin, 2026-12-19 1:56 PM ET, "Recc" to all seven)

1. **Scope:** the whole guide, except the RULE ZERO section (word for word) and Dustin's own quoted words (text in
   quotes after his name, or quoted as his ruling), which stay as written. The look-up parts (`dm-kit/guide/`) wait:
   they are read only when needed.
2. **Style:** cut filler and things said twice, merge short sentences, digits for numbers ("2-5 paragraphs"). No new
   abbreviations beyond those the guide and books already use (PC, NPC, DM, GM, SL, SB, TB, "Core p."). No
   code-like notation (no symbols for words, no JSON-ish shorthand).
3. **"(Dustin)" tags:** all kept. They tell the DM which rules are his standing decisions.
4. **Proof nothing is lost:** a map from every old sentence to the new line that carries it, checked by code (no
   old sentence unmapped, every mapped new text really in the new guide); Haiku judges each pair "same instruction?"
   (about $1-2 once) and Claude reads every "no"; then guide room's three situation scripts and one whole practice
   night before it passes.
5. **Desks:** the fight desk, the roll desk and the practice judge cut the guide by line starts. Their lists change
   in the same build where a line start changes, so each desk gets the tightened text and loses nothing.
6. **When:** coded now on its own branch; merged and PC-tested after the builds already waiting on the PC that add
   a guide line (12-18 practice slips #116, mounts B3 skycraft, world cards #114 B1). Their lines are tightened at
   the merge.
7. **Cap:** the new size plus 8 KB, rounded up to the next 1,000 (guide room decision 7).

## The rules of the rewrite

- **Keep word for word:** the RULE ZERO section; Dustin's quoted words; every heading; every line start a desk or
  the practice rubric cuts by (`fight-config.json`, `roll-config.json`, `dm-kit/practice/rubric.json`), so their
  cuts still find their lines; every machine line and its format (`> Test for ...`, `> Do: ...`, `[note ...]` and
  the rest), everything in backticks, file paths, page numbers, numbers, names of tools, macros, actions and blocks.
- **Keep every fact:** each rule, exception, number, page, example and "why" that changes what the DM does. An
  example may get shorter only if it still shows the same thing.
- **Cut:** filler ("Use them lightly:", "so you can see what was used"), restatements of a sentence nearby, a
  "see X" when X is the next line, double phrasing ("never ... and never ..." where one says it).
- **Don't:** reorder sections (the desks and parts point at them), invent a rule, soften a "never", or turn a rule
  into advice.
- Tables stay tables; a long prose list may become a table only if it gets shorter.

## Out of scope

The look-up parts; the desks' head files; the players' guide; the rules clerk's guide; `sandbox/SANDBOX.md`; any
rule change (a slip a test finds is filed, not fixed here).

## What it touches

`dm-kit/CLAUDE.md`; `dm-kit/panel/test_pages.py` (GUIDE_CAP) and the repo `CLAUDE.md` cap line; the desks' line
lists if a line start had to change; panel tests that assert a guide sentence (updated to the new wording, the rule
they guard still asserted); new `dm-kit/build-test/guide-tight/`: `map.json` (old sentence -> new text), `check_map.py`
(the cloud check), `same-meaning.mjs` (the PC's Haiku check, pairs in batches).

## How to check it worked

1. Cloud: `check_map.py` passes: every sentence of the old guide (as `nothing_lost.py` splits it) is in the map; each
   map entry's new text is in the new guide; RULE ZERO byte for byte; every heading and every desk/rubric entry found
   (`nothing_lost.py`'s desk check, 0 entries not found); panel and node tests green; the guide at or under the cap.
2. PC: `node dm-kit/build-test/guide-tight/same-meaning.mjs`: Haiku answers each pair; every "no" read and either
   fixed or shown not to change an instruction. Written result per "no".
3. PC: guide room's `situations.mjs`, `fight-situations.mjs` and `next-to-move.mjs` pass on the new guide.
4. PC: one whole practice night (fight and scene), its checks clean or each break shown not to come from the rewrite.
5. The size: the guide before and after, the new cap, the conversation's start before and after (`next-to-move.mjs`
   start A/B against the guide before the merge).
