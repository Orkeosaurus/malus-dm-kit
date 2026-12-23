---
name: magi-design
description: AI parts named after Evangelion's MAGI (Melchior 1 local, Balthasar 2 Haiku, Casper 3 Sonnet) and the later 2-of-3 vote: decisions and state
---

Thread "Rename the AI parts after the MAGI" (design, 2026-12-16; ran on Opus 5.5, told him).

**Dustin's idea (12-16):** rename the AI systems after the MAGI; **the local AI is Melchior 1**. Roles (Rush's
Hemispheres): Melchior the scientist (Apollo, reason: rules, dice, quick calls, strict); Casper the woman (Dionysus,
drive: drama, NPC voices, twists); Balthasar the mother (Cygnus, balance: players, pacing, fairness, settles splits).
Small calls to Melchior; big calls (PC death, ruling the rules don't cover, major plot turn) to a 2-of-3 vote, a
split may show players ("Casper dissents"), Rule Zero above it. **The vote is its own later build.**

**DECIDED, "recc" to all six, 12-16 1:05 AM ET (don't re-ask):** 1 names follow the MODEL: Melchior 1 = local model
(Gemma today, can't start: KoboldCpp gone; #104 big model later), Balthasar 2 = Haiku 5.5 (gate, table hand, rules
clerk, roll/fight desks, stand-in when Melchior is off), Casper 3 = Sonnet 5.5 story DM; a job changes name when #104
moves it. 2 practice stand-ins + judge are outside the MAGI. 3 names on Dustin's side only (Check Malus MAGI board,
usage report); players keep "The DM", "Rules clerk", "Table help" until the vote build. 4 rename = no behaviour
change; temperaments written by the vote build. 5 vote: spec #113, designed 12-23, brief READY ([[magi-vote-design]]). 6 rename build in
the NEXT FREE SLOT: brief `project-files/briefs/magi-names.md` READY, spec #112 (ready-for-agent), main 015ccb8.

**The MAGI board** (artifact "MAGI system", his asks 12-16): see [[magi-board]].

**OPEN (asked 12-16 ~06:15 UTC):** Build 2 of #112, the bridge writes `panel\logs\magi.json` (format in the brief)
so the board shows what Balthasar and Melchior are doing live; recc yes, right after Build 1.

**The vote's design (#113, 12-23): [[magi-vote-design]].** Where it came from: Dustin linked github.com/gabriellsdev/MAGI-System 12-16. MIT, three LLM
agents debate software decisions (Gemini/Groq/Ollama/OpenAI-style, no Claude); 278 tests pass, offline mock gives
canned answers; not usable as-is. Idea worth weighing: no blind 2-of-3, a strong objection can carry, and a
"minority report" keeps the dissent and what would reverse it. In the brief's vote section.

#104 Build 6 stays as decided and gated; its own design round looks at it under the MAGI roles.
Related: [[magi-board]], [[local-dm-offload-design]], [[local-model-design]], [[build-queue]]
