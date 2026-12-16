---
name: magi-design
description: AI parts named after Evangelion's MAGI (Melchior 1 local, Balthasar 2 Haiku, Casper 3 Sonnet), the MAGI board artifact, the later 2-of-3 vote: decisions and state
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
change; temperaments written by the vote build. 5 vote filed unqueued: spec #113 (needs-triage). 6 rename build in
the NEXT FREE SLOT: brief `project-files/briefs/magi-names.md` READY, spec #112 (ready-for-agent), main 015ccb8.

**MAGI BOARD (12-16, his words: "an overlay here on claude", "dont put it in the game", "design an artifact for
it", "base it off that video" = YouTube "HACK:MAGI / Re:WORK" by UNKNOWNMAER, not watchable from the cloud):**
artifact "MAGI system" https://claude.ai/artifact/63wUeypEtrhqdon9qabcJQ (slug 28e6c0dc-8bbb-4cb0-a82a-8553662f56bd),
source `project-files/magi/magi-system.html` (republish from it). Capabilities desktop (full-access, overlay) + db.
Installed as an app from the Claude desktop app on the PC, it reads the bridge (curl /state, /gate) and usage.jsonl,
floats on top, and mirrors to db doc `magi/now` so the project/phone view is live. Not yet installed or tested on
the PC. Mods (panels beside the chat) don't run in claude.ai chats, so an artifact was the route.

**OPEN (asked 12-16 ~06:15 UTC):** Build 2 of #112, the bridge writes `panel\logs\magi.json` (format in the brief)
so the board shows what Balthasar and Melchior are doing live; recc yes, right after Build 1.

#104 Build 6 stays as decided and gated; its own design round looks at it under the MAGI roles.
Related: [[local-dm-offload-design]], [[local-model-design]], [[build-queue]]
