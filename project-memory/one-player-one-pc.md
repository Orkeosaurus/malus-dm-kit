---
name: one-player-one-pc
description: Rule Zero tightened 2026-12-03 (one player's "we" moves only their own PC; no outcome before its roll; Helpless blows still rolled), where it lives and its PC-step proof
metadata:
  type: project
  modified: 2026-12-03T10:19:34.626Z
---

Thread "Stop the DM acting for player characters" (2026-12-03), from Dustin's request relayed by the
coordinator. Cause: two slips in the GM guide reread's rehearsals ([[gm-guide-reread]]): the DM walked
both PCs into the tunnels when only Bo said "we head down", and told a cut hamstring before any roll.

**What changed (b573a9b on main):** dm-kit/CLAUDE.md Rule Zero gained "One player, one PC" (a
player's we/us/let's moves only their own PC; ask the others by name) and "Results only from the
roll" (no wound, cut, fall, death, success or failure told before the deciding roll). The Helpless
bullet (Core p. 162) no longer says "call none": the blow is called as a plain test (not an attack,
so code asks no defence), location from the reversed roll, Wounds = weapon Damage + SL, "+0 on a
failed roll" (MY READING, not in the book: told to Dustin), named in a `> Damage:` line. One
sentence added to bridge.py SANDBOX_PROMPT, CAMPAIGN_PROMPT and fight_desk.py RULE_ZERO.

**Test:** dm-kit/build-test/one-player-one-pc/test-one-player-one-pc.mjs (`--no-turn` in cloud;
four DM turns a-d on the PC). The bridge prompts reach a running DM only after a bridge restart.

**Status:** pushed 2026-12-03; PC step started (Remote Control) the same day. Update this line
with its result.
