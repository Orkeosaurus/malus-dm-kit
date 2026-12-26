---
name: fallen-chaos-build
description: Fallen to Chaos #82 Build 1: PASSED 12-13, how it is built, what the PC runs taught, what is still owed
metadata:
  type: project
---

Thread "Build fallen to Chaos Build 1" (Fable medium, swarm). Design: [[fallen-pc-design]], facts: [[fallen-pc-facts]].

**State: Build 1 LIVE, PASSED in Foundry 2026-12-13** (main e27f334 to a606a2a, brief marked cff7bc9; fifth PC run, 37
checks, 0 FAIL, on sandbox copies; campaign unchanged). PC test: `node dm-kit/build-test/fallen/test-fall.mjs
[--scene "<name>"] [--cleanup]`. Build 2 (clock fields, the fallen's own mutate, hireling takeover, "no clock"
reminder) NOT started.

**Build 2 (the hook): LIVE, PASSED in Foundry 2026-12-17** (main 5d3eb50, on Dustin's "Yes, run it now"; 64 checks,
0 FAIL, sandbox copies and a sandbox hireling; campaign unchanged; #82 closed). Thread "Build fallen to Chaos Build 2".
PC lesson: just after `claude-login.mjs` the hidden login is "ready" a few seconds before the module's late imports
(`MalusFallen` was null twice at check 0); a test's first check should wait and retry (test-fall.mjs now does). What it adds:
- `offstage add` with `fallen: "<NPC name>"`: 3 to 5 steps each with a trace (refused otherwise), one clock per fallen,
  source defaults to "fallen PC (Core p. 183)"; `lastWaitsFor` is set by code to the old player's login (kept sheet's
  record) and holds the LAST step (days and `advance`) until `MalusFallen.hasPC(login, space)`; only
  `offstage edit {id, lastWaitsFor: ""}` lifts it.
- "Fallen: X has no clock" in due/status until a clock, dead (sheet or card) or `fallen {op: "caught", who}`.
- `> Do: mutate <the fallen>, body|mind[, choice <name>]`: table rolled hidden, on the NPC sheet, no card.
- `fallen {op: "takeover", hireling, player, extraFate, extraResilience}`: only a hireling on the wage ledger, only a
  player with no PC; first call asks how the player places the Extra Points (Core p. 33 table in `ATTRS`; Gnome from
  Rough Nights); new character sheet flag `world.takenOver`, old NPC sheet to the Build bin, wage line closed "left".
  `fallen {op: "untake", who}` puts it back; the sandbox reset does too.
- Guide part `guide/corruption/hook.md`; PC test check 9 in test-fall.mjs.
- Reading told to Dustin: a taken-over hireling in the SANDBOX is only proved as a sheet change (it is no "(Tutorial)"
  copy, so sandbox play with it is not supported).

**Owed / not tested:** check 11, Character Creation on a real player login (needs a player); Dustin's own look at the
mutation card at a sandbox night (test card line `fall-to-chaos`, "Corrupt me until I fall").

**How it is built (don't re-derive):**
- `fallen-engine.js` (pure) + `fallen.js` in the narrator module; `globalThis.MalusFallen`.
- Card state = flag `world.mutationCard` on the PC, written by the pressing player's own window; `world.falling` set only
  by the player's Take; kept sheet flag `world.fallen` (record for undo: name, folder, ownership, tokens with link,
  name, picture); NPC sheet flag `world.fallenFrom`; folders "Fallen" / "Fallen (Sandbox)".
- Do lines `> Do: mutate <PC>[, other][, body|mind][, choice <name>]` and `> Do: fall <PC>`.
- DM Helper actions `mutations`, `fallen {op: list|undo|test}` (test = the Sandbox check's rehearsal, sandbox copies only).
- The FALLING line reaches the DM as an urgent alert (`DMHelperWatch.tell`, watch.py `alert_items`); bridge `/digest`
  lists waiting alerts. Alerts live in the bridge's memory: a sandbox reset does not drop them, a bridge restart does.
- Guide: three parts in `dm-kit/guide/corruption/` (exposure.md, mutation.md, fall.md); guide at 148,990 of 149,000.

**What the PC runs taught (Foundry v14, applies to other builds):**
- v14 TableResult: read `documentUuid` only; the old `documentCollection`/`documentId` read throws on a text row.
- One `actor.update` mixing `ownership: {...}`, `ownership.-=<id>` and `flags.world.-=x` answered with no error and
  changed NOTHING. Split such updates, use `unsetFlag`, and look at the document before saying "done".
- A Do line's answer is cut at 600 letters (do_lines.py): put what the DM must act on first.
- looks.js shows an NPC nobody has met as "Stranger" with a plain picture, so a `> Move:` by name fails: a token handed
  to a new NPC sheet needs `flags.world.malusLook = {known: true, name, shown: <picture>}`.
- A token put away by NPC movement keeps `malusState.gone` + hidden through a sandbox reset; bring it back with
  `MalusNPC.bringBack`.
- On the PC `dm-kit` is a junction: a build-test script imports `tools/claude-login.mjs` from `process.cwd()`.
- reload-gm lives at `dm-kit/build-test/reload-gm/reload-gm.mjs`; reload the hidden login too (`node dm-kit/panel/claude-login.mjs`).

**Known, not fixed:** the Sandbox check's rehearsal (`testFall`) gives up after 12 mutations and can go red by chance
(seen once 12-25, green in the two runs after; likely mutations that raise the Willpower Bonus, not proved). An unlinked PC token would lose its own Wounds at the handover (PC tokens are linked today).
