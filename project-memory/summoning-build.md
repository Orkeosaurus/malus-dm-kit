---
name: summoning-build
description: Summoning by code #176, both builds: state, files, PC test, traps for whoever merges after it
metadata:
  type: project
---

Spec #176, brief `project-files/briefs/summoning.md` ("Built differently" says what the code settled), Dustin's 13 answers in
[[summoning-survey]]. Thread "Build summoning spells by code" (`cmsg_01KARzM13gEMfH6PzGapfBBVQRGkKQV27dEF29rtWm58SS`), Opus 5.6, not Fable.

**State: BOTH BUILDS CLOUD-DONE 12-31 on branch claude/project-thread-hogntf, NOT on main.** Main (with #168 and #185) merged in,
code review done and its nine findings fixed, every cloud check passed. Nothing has run in Foundry yet. PC line 22
([[build-queue]]), on his yes.

**What it does:** Build 1: Raise Dead, Reanimate, Vanhel's Call, Manifest Lesser Daemon, Creeping Menace, Shadowsteed, Summon
Mount, King of the Wild, Howl of the Wolf; the stuck "target someone" button; a Necromancer or Daemonologist sheet when the DM
casts one. Build 2: the incarnate elementals, minor elementals, Living Swamp, Create Construct, Invocate Daemon, Create Familiar.
The DM's lines: `> Do: summon ...`; guide parts guide/magic/summoning.md and guide/magic/rituals.md, one guide row.

**Files:** narrator module `summon-engine.js` (pure, the table), `summon.js`, `summon-fight.js`, `group-turn.js`, `mount-spell.js`.
A cast is one record; its creatures are unlinked tokens flagged `malus-narrator.summon {id, hold, lent}`; `isLent(token)` says a
player's. hold: full (the player's), order (one command), swarm, still, feral (everyone's foe).

**PC test (about an hour, a guess):** restart the bridge (do_lines.py, pages.py), reload GM windows, background sounds off, no
player in: `node dm-kit/build-test/magic/test-summoning.mjs`, then `test-rituals.mjs` beside it. Both put the sandbox back.
Then the older ones it touches: test-areas, test-magic-lines, test-pc-casting, mounts, move-limit, hands, sandbox check.
Four things the code takes on trust until then are probed at the start of test-summoning.

**Merging (looked at 12-31):** clashes with blioii (#178 B2: do_lines, pages, do, fight-attack, fight-settle, fight, magic,
magic-pc), 9hf7gd (#179: fight-attack, fight-settle, fight, move-limit, npc, sandbox-night), cfm96h (fight, magic, mount-engine,
tests), 6z3ig3 (fight.js only), and the most with r6xktb (#194 to #204: fight-settle, fight-table, fight, hand, hands, hands-engine,
magic, move-limit, npc, turn-check). None with jlegg2, pdm37g. Summoning goes last, so it settles them.

**Traps:**
- A lent creature has a player owner but is no PC: code that asks "has a player owner" must ask `isLent` too.
- The one turn is done by hiding a group's other lines for the moment the tracker picks the next; code that reckons "who is
  next" by itself must call `skips(c)` (group-turn.js).
- A free blow passes `keeps: true` to npcAttack, or it uses up the creature's own Action.

**Owed after it:** his look, ten Skeletons in one fight (`project-files/playtest/sandbox-night.md`).

Related: [[build-queue]], [[area-of-effect-build]], [[magic-pc-casting-build]], [[pc-step]]
