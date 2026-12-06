---
name: xp-by-the-book-build
description: XP by the book #97 BUILT and PASSED 2026-12-06: what was built, how to test it, what still waits for Dustin's first real session
metadata:
  type: project
---

Thread "Build XP by the book" (Opus, 2026-12-06, Dustin's "build smth"). PASSED in the PC step at a9ecfe3
(build 60cd7b2; test fixes 60c0d51, c36d3c4, a9ecfe3; product fix 6623357). Design: [[xp-by-the-book-design]].

**What it is:** `panel/awards.py` + bridge GET/POST /awards hold every `> Do: xp` line and Fate/Resilience rise
in an "ask" mode (do-config.json `awards` campaign default ask, `sandbox_awards` default now) on a proposal book
(`panel/state-awards-<mode>.json`, gitignored). Approve only from a human GM login on the PC (never relay, never
the Claude login); kept rows run as Do lines with `award: true` so the tripwire ignores them. `malus-narrator/awards.js`:
the card (#malus-awards, Approve/Later), an "XP waiting" mark, the tripwire notice, a read-only socket probe.
DM Helper `ambitions` (read-only). Guide part `session/xp.md`; closing/records/start, table rules, players' guide.

**Test:** `node dm-kit/build-test/xp-by-the-book/test-xp.mjs [--dm] [--keep]` (sandbox only; sets the sandbox
gate to ask in memory, resets every copy at the end, moves the proposal file aside).

**Learned:** a restarted bridge says "unreachable" until hand.js reports again (wait on GET /hand). The sandbox
DM is told when its gate is ask (AW.SANDBOX_ASK), else SANDBOX.md makes it say XP is on at once. Check 7 needs
a fresh sandbox conversation (POST /new). "Away" = missed the play, not left before the Check-In (xp.md).

**Still waits for Dustin's first real session:** his look at the card in his own Gamemaster window, and the
tripwire notice there (no GM window was open in the PC step; the test said INFO).
