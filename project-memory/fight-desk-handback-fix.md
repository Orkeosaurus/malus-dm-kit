---
name: fight-desk-handback-fix
description: #74 fight desk hand-back fix PASSED its PC step 2026-11-27 at f94dcdc, live (sandbox desk), #74 closed
metadata:
  type: project
---

Thread "Fix the fight desk fault" (coordinator pick on Dustin's "work on something", 2026-11-27). Issue #74.

**PASSED and LIVE 2026-11-27 at f94dcdc** (test-desk.mjs --only 3: parley handed back, DM answered; 873 panel tests on the PC; #74 closed). The "spoke of itself" path has not fired in a real run yet: only unit tests cover it. `fight_desk.HANDBACK` takes the
line without "> " (and `**Fight**:`); new `SELF`/`self_talk()` ("Fight:" label, "fight desk", "the DM"): in a desk
telling (turn kind in FD.KINDS, never the report turn) it is a hand-back with reason `its telling spoke of itself
("...")`; `_early_beat` never shows a reply that matches it. Streaming was already safe: `cut` tells the DM when an
early beat went out. Tests: 4 new in test_fight_desk.py (red without the fix); panel 832 OK, node 816 OK.

**PC step (owed):** after the orc camp thread's PC step (it was asked to message this thread): pull --rebase, push to
main, deploy, bridge restart, `node dm-kit/build-test/fight-desk/test-desk.mjs --only 3` (the parley hand-back). The
no-"> " case itself is proven by the unit tests (Haiku can't be made to drop it). Then close #74 and message the DM map ping thread (cmsg_01KARzM13gEMfH6PzGapfBBV5RyPExKa6DxZBiixJwCKxm), next in the PC queue.

Related: [[fight-desk-build]], [[roll-desk-build]], [[build-queue]]
