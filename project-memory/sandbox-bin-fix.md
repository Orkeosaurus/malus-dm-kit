---
name: sandbox-bin-fix
description: Sandbox setup build bins (never deletes) and refuses while another build's "...Test"-flagged pieces are in the sandbox; PASSED and LIVE 2026-11-28 at de25637
metadata:
  type: project
  modified: 2026-11-28T10:37:56.732Z
---

Thread "Stop sandbox rebuild deleting test pieces" (Dustin 2026-11-28, "sandbox rebuild"). Cause: on 2026-11-28 ~06:09Z
token placement Build 2's PC test ran "Sandbox setup" build, which DELETED NPC movement Build 2's "zz Movement test"
scene and "zz Hand" actor (backup malus-20261128-060900; Dustin had already OK'd binning them).

**PASSED and LIVE 2026-11-28 at de25637** (commits dd6e524, 24d7626, 766edf9, 967071c, 47dd87d, de25637). PC test
`node dm-kit/build-test/sandbox-bin/test-bin.mjs` all green; Sandbox check 145/145 green after it.
- `build` (and `dry`) STOPS before any change when a sandbox scene, actor or journal carries a set world flag
  matching `/^[a-z][A-Za-z0-9]*Test$/` (movementTest, placementTest, lightsTest, ...), naming each. The fix is that
  build's own `--cleanup` (it bins them), never `force`. Rule written in docs/agents/pc-step.md: a test's own sandbox
  pieces carry `<name>Test`. Token placement test scripts FAIL on a build refusal.
- `build` BINS the old sandbox: "(bin) <name>", "Build bin" folder, `buildBin {name, folder, by: "Sandbox setup build",
  at, navigation?, world: <its old world flags>, ownership: <old owners>}`; world flags taken off; GM only. World CLI's
  unbin restores name/folder only (flags and owners by hand from the bin flag). Each piece is read back; one not binned
  stops the build before anything new is made. "Binned" = bin flag AND in the Build bin folder.
- Lessons (v14): `ownership.-=<user>` is refused and the WHOLE update is dropped silently (no throw): send ownership as
  one mapping. `flags.world.-=k` works but logs a v14 deprecation (ForcedDeletion) - worth moving later. A binned copy
  still owned by a player was read as a PC by realPCs() (fixed: anything with buildBin is never a PC; copies drop it).
- An NPC made from nothing on the hidden login hangs on WFRP4e "Add Basic Skills?": make it from Core "Human".
- The Build bin grows by ~45 pieces a rebuild; Dustin empties it himself. Three "(bin) zz Bin test piece" sit there.

See [[sandbox-design]], [[world-cli-design]], [[npc-build-2-state]], [[token-placement-build-2]].
