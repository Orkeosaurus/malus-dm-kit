---
name: summoning-build
description: Summoning by code #176, both builds LIVE: files, what the PC test showed, traps for whoever changes it
metadata:
  type: project
---

Spec #176, brief `project-files/briefs/summoning.md` ("Built differently", "What the PC test showed"), Dustin's 13 answers in
[[summoning-survey]]. Thread "Build summoning spells by code" (`cmsg_01KARzM13gEMfH6PzGapfBBVQRGkKQV27dEF29rtWm58SS`), Opus 5.6, not Fable.

**State: BOTH BUILDS LIVE, PASSED on the PC 12-31 about 5:10 AM ET** (main 8b25145, fixes 2ca7114 to 33c006f; his card "Yes, at
its turn in the line"). Nine runs: test-summoning 61 checks in one go, test-rituals 31, the ten older tests it touches, the
sandbox check 219 lines green. Owed: his look, ten Skeletons in one fight (`project-files/playtest/sandbox-night.md`).

**What it does:** Build 1: Raise Dead, Reanimate, Vanhel's Call, Manifest Lesser Daemon, Creeping Menace, Shadowsteed, Summon
Mount, King of the Wild, Howl of the Wolf; the stuck "target someone" button; a Necromancer or Daemonologist sheet when the DM
casts one. Build 2: the incarnate elementals, minor elementals, Living Swamp, Create Construct, Invocate Daemon, Create Familiar.
The DM's lines: `> Do: summon ...`; guide parts guide/magic/summoning.md and guide/magic/rituals.md, one guide row.

**Files:** narrator module `summon-engine.js` (pure, the table), `summon.js`, `summon-fight.js`, `group-turn.js`, `mount-spell.js`.
A cast is one record; its creatures are unlinked tokens flagged `malus-narrator.summon {id, hold, lent}`; `isLent(token)` says a
player's. hold: full (the player's), order (one command), swarm, still, feral (everyone's foe).

**PC test:** `node dm-kit/build-test/magic/test-summoning.mjs` (4 minutes; `--only 2,7` for parts), `test-rituals.mjs` beside it
(1.5 minutes). Its check 10 fails for nothing when the sandbox DM's conversation starts afresh meanwhile (it counts every entry).

**Merging:** r6xktb (#194 to #204) clashes most (fight-settle, fight-table, fight, hand, hands, hands-engine, magic, move-limit,
npc, turn-check), then blioii (#178 B2: do_lines, pages, do, fight-attack, fight-settle, fight, magic, magic-pc) and cfm96h (fight,
magic, mount-engine, psych, tests). They settle it as they merge main in.

**Traps:**
- A lent creature has a player owner but is no PC: code that asks "has a player owner" must ask `isLent` too.
- The one turn is done by hiding a group's other lines for the moment the tracker picks the next; code that reckons "who is
  next" by itself must call `skips(c)` (group-turn.js). WHICH of a group holds its one turn is arbitrary: a test waits for any.
- `roundAndNext` says "Next: still <caster>'s Skeleton group's turn" till each of a group has struck.
- A free blow passes `keeps: true` to npcAttack, or it uses up the creature's own Action.
- An owned sheet may carry a trait switched off (Giant Rat's Swarm): the Scene Maker's giveTrait switches it on.
- Two tokens never share a square: a PC test that puts one on a taken square finds it beside.
- A flag's KEY must have no dot (an actor's uuid has): Foundry splits it. psych.js lost every overcome Fear that way (#91), mended.

Related: [[build-queue-history]], [[area-of-effect-build]], [[magic-pc-casting-build]], [[pc-step]]
