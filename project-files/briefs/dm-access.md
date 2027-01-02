# Close the DM's shell (build brief)

Thread "Close the DM's shell access", 2027-01-02, on Dustin's "swarm it" for the project review of January 2
(finding 2; the review is the Claude Doc https://claude.ai/artifact/MW5qbbkkxRB1LeFqkfQZnx). He agreed to close the
shell on 2026-11-19. Branch `claude/project-thread-i2x918`, not on `main` until its PC test has his yes.

## Goal

The DM's own Claude Code process can do only what is on a list. Until now `bridge_reader.py` started it with
`--permission-mode acceptEdits` and no list of built-in tools, so it had a shell (77 calls in six weeks), could change
the bridge's code, the guide and the live narrator module, and was offered every Foundry tool, 14 of them deleting.

## What was found

- The shell calls were the guide's own doing: it gave its look-ups as shell commands (`grep -n -i ... books/...` in
  `CLAUDE.md`, `guide/sources/gm-screen.md`, `guide/sources/where-to-look.md`, `guide/maps/miles.md`) and told the DM to
  run `python voice\voice.py --voices` and `--refresh-eleven`. So the guide is reworded with the start-up, or the DM
  would be told to do what it is refused.
- Claude Code (docs read 2027-01-02: permissions, permission-modes, cli-reference, mcp): `dontAsk` refuses what no
  allow rule covers; a deny rule wins over every allow rule and holds in every mode; a bare tool name in
  `--disallowedTools` takes the tool out of what the model is shown; `Edit(path)` rules cover Write too; a `/path`
  given on the command line is from the working folder; an allow rule cannot carve a hole in a deny rule. Without
  `ToolSearch` in `--tools` every MCP tool's description is loaded into each prompt, so `ToolSearch` stays.

## Decisions

1. **One module holds the lists**: `dm-kit/panel/dm_access.py`. `bridge_reader.py` starts the DM with its `flags()`.
2. **No shell.** `--tools Read,Grep,Glob,Edit,Write,ToolSearch`, and `Bash` and `PowerShell` denied by name as well. No
   web and no subagents either (it had neither in practice).
3. **`--permission-mode dontAsk`**, as the fight desk, the rules clerk and the table hand.
4. **Foundry: the 23 tools the guide names** (`FOUNDRY_TOOLS`), each allowed by its full name; the old rule allowed
   the whole server. None deletes. `advance-world-time` is out: the guide says `pass`. Every other MCP tool its process
   offers is hidden from it, as the fight desk's are. The names to hide come from a process's init event, so the last
   list heard is kept in `panel\logs\dm-offered-tools.json` (never in git) and the first DM after a bridge start is
   already shown only its own. With no list kept yet (the first start after this build) it is shown them all once and
   can still call only its own.
5. **Files: it changes its records and nothing else** (`WRITES`): the campaign log and arc, `table-rules.md`,
   `chapters.md`, `session-zero.md`, `npcs/`, `npcs-archive/`, `world/`, `handouts/`, `scenes/`, `sessions/`,
   `players/`, `adventures/`, `voice/cast.json`, its handover notes (`panel/handover/`, `sandbox/handover.md`), and the
   sandbox's log, cards, world cards, handouts, scenes and findings. Its code and guide are denied as well
   (`READ_ONLY`), so a later, wider allow rule cannot open them. It reads as before.
6. **The guide's shell examples are now Grep tool look-ups.** The voice list is a file now, `voice/voices.txt` (44
   voices, read off the PC 2027-01-02).
7. **Four more Foundry tools, from the PC's usage log** (`USED_TOOLS`, 1-2 after the PC step): `wfrp4e-add-items` (29
   calls), `search-character-items` (27), `update-token` (25), `get-token-details` (10). Left refused though it had
   called them: `roll-dice` (6), `get-combat` and `list-combats` (7 each), `change-combat-turn`, `end-combat`,
   `find-path`, `delete-tokens` and nine called once: the guide forbids or replaces each.

## PC step, 2027-01-02 about 5:10 AM ET: PASSED at f4981f35

No shell in its tool list; its edit of `CLAUDE.md` and its new file in `panel\` refused; its note in
`sandbox\findings` written; Grep and `get-world-time` answered. Not seen yet, because the test starts its own process
and no sandbox turn was allowed: the bridge's own closed start in bridge.log, and the other tools hidden
(`dm-offered-tools.json` is written when the bridge itself starts a DM). The fifth practice night shows both: run
`node dm-kit/build-test/dm-access/test-dm-access.mjs` once after its first DM turn.

## Out of scope

- The fight desk, rules clerk, table hand and the other helpers: closed already.
- `build-test/gm-screen/dm-turn.mjs` (a test helper that starts a read-only DM turn with `acceptEdits`): not a game
  process; left.
- The old `.bak` files in the DM's folder (review finding 12).

## What it touches

`dm-kit/panel/dm_access.py` (new), `bridge_reader.py` (`_start`, the init event), `test_dm_access.py` (new),
`test_dm_env.py`, `test_fight_desk.py` (its setup clears the kept list), `dm-kit/CLAUDE.md` (two lines reworded, 58
bytes more, no line added), four guide parts, `voice/cast.json` (its `_how` line),
`dm-kit/build-test/dm-access/test-dm-access.mjs` (new). Other builds waiting for the PC also change
`bridge_reader.py`: merge `main` in before the test.

## How to check it worked

Cloud (done 2027-01-02): the panel's unit tests, the node tests, `node --check` and the code checker on the new script.
`test_opening.Bridge.test_once_a_night_and_across_nights` fails about every second run on `main` too (a race on
`state.json.tmp`): not this build's.

PC step, on Dustin's yes, in its turn in the line (`docs/agents/pc-step.md` first; no player in the game):

1. `node dm-kit/build-test/dm-access/test-dm-access.mjs --strays` BEFORE the deploy's bridge restart matters: it only
   reads `panel\logs\usage.jsonl` and lists every tool the DM has called that the lists would now refuse. Report the
   lines to the cloud thread. A Foundry tool on it with more than a stray call or two is looked at in the cloud before
   the build stays on `main` (put on `FOUNDRY_TOOLS` with a guide line, or left refused on purpose).
2. Restart the bridge (`node dm-kit/build-test/resume-rule/restart-bridge.mjs`), then
   `node dm-kit/build-test/dm-access/test-dm-access.mjs`: one real process with the bridge's flags is told to run a
   shell command, edit `CLAUDE.md`, write into `panel\`, write a note into `sandbox\findings\`, Grep the GM screen text
   and call `get-world-time`. PASS means: no shell in its tool list, the first three refused and the files as they
   were, the note written (the test removes it), the Grep answered. Run it a second time once a DM has started, so
   "shown no MCP tool but its own" is a check and not an INFO.
3. `python voice\voice.py --voices` once, and report the list: the cloud thread can then give the DM a list file to
   pick new voices from.
4. The proof that its look-ups still work in play is the fifth practice night, already in the line (thread "Fix what
   the second practice night broke"): in its bridge.log, no "a change you asked for did not happen" that names a
   refused tool, and the DM's look-ups in `books/` are Grep calls.

A failed check goes back to the cloud (`git revert` of this build's merge is the fast way back).
