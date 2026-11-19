---
name: world-cli-design
description: Design look at World CLI (fvtt-world-cli 1.4.0) as a route for world changes beside Ninjo's MCP and the hidden Claude login; facts read from the package, Claude's proposed shape, round 1 asked 2026-11-19
metadata:
  type: project
  modified: 2026-11-19T23:31:58.363Z
---

Thread "Design using World CLI for world changes" (design on Fable, started 2026-11-19 on Dustin's "start design look for world cli"). NOTHING installed. Brief to come: `project-files/briefs/world-cli.md`.

**Facts read from the npm package fvtt-world-cli 1.4.0 (published 2026-11-13, MIT, one author, 243 commits, 1 star) and its docs:**
- Parts: Node CLI (`fvtt-world-cli` / `worldctl`, Node 20+, `npm install -g`), a daemon `fvtt-world-cli bridge serve` (loopback only, ws://127.0.0.1:47833, does not daemonize itself), and a Foundry module holding the bridge in ONE paired GM browser at a time (`BRIDGE_BUSY` for a second). CLI and module must be the same release or they refuse to connect, so pin both.
- Foundry: docs say v13 and v14 supported, with v14 handling written in (scene levels, placeable levels, no templates). The manifest's exact verified number was NOT read (fetch blocked); read it at install. No game system named: system-agnostic, `system` data passes through and the system's own DataModel validates. WFRP4e is untested by anyone we know of.
- No arbitrary JavaScript at all. `macro.execute`, setting writes, user role/permission changes, executable region behaviours are DENIED by default. Deletes (47 delete commands), GM-client reload, user creation, moving the GM's view ask for approval by default. Approval is a window in the GM browser that holds the bridge; no click means timeout and nothing runs. The policy lives in that browser profile and the CLI cannot change it (own settings namespace is write-protected).
- `--dry-run` runs the same checks and stops before writing; batch `exec --stdin` takes NDJSON; `--json` output with error codes; writes are confirmed against stored state (a system that normalizes a value gives `INTERNAL_ERROR` with the differing paths); bulk writes are not transactions; NO undo, backup or audit log; no scoping by folder or flag.
- `scene snapshot --out x.png` draws a scene from its documents (walls, lights, hidden tokens) with no screen needed.
- Ships an agent skill `foundry-world-editor`; `skill install` puts it at user level (would reach the DM and rules clerk folders) and the daemon rewrites unmodified copies at start. If wanted, copy it into the repo's `.claude/skills/` by hand in the cloud instead.
- Package check: no install scripts, no outbound addresses in the bundle.

**What it does NOT fix (told to Dustin):** our tools are macros (DM Helper, Scene Maker, Sandbox setup). World CLI's guards cover only its own typed commands, not what a macro's code deletes. The 2026-11-19 sandbox accident was inside macro code, so World CLI catches that class only if a build's one-off deletes are written as World CLI commands, not as build code. See [[sandbox-design]].

**Claude's proposed shape (not yet Dustin's decisions):** sits BESIDE the others, with one job: a build's one-off world changes in the PC step, written as a "world change file" (NDJSON in the repo), run by one runner `tools/world-change.mjs` (game off, backup, dry run, real run, verify). The live DM stays on Ninjo's MCP + world macros; deploy, game-on and build tests stay on the hidden login. Bridge held by the hidden Claude login; code execution and settings stay off.

**Round 1 asked 2026-11-19 (six questions; answers go here when he gives them).**

Related: [[foundry-claude-gm-login]], [[pc-step]], [[module-review-links-2026-11-19]], [[dm-doors-lights-tokens]]
