---
name: dm-access-build
description: The DM's closed shell (review 1-2 finding 2): LIVE, PC step PASSED 1-2; how it works, what is owed
metadata:
  type: project
---

Thread "Close the DM's shell access" (1-2, on Dustin's "swarm it" for the January 2 review, [[project-review-jan02]]
finding 2; he agreed to close the shell 11-19). Brief: repo `project-files/briefs/dm-access.md`. No issue filed.

**State:** LIVE on main (a784748). PC step PASSED 1-2 about 5:10 AM ET at f4981f35 on his typed "yes run the pc test
for the closed shell": no shell in the DM's tool list, its edit of CLAUDE.md and a new file in panel\ refused, a note
in sandbox\findings written, Grep and get-world-time answered. The bridge was restarted, so every DM start since is
closed.

**Owed (asked of the fourth night's fixes thread, for the fifth practice night):** one run of
`node dm-kit/build-test/dm-access/test-dm-access.mjs` after a DM turn, to see the bridge's own start line with
`--permission-mode dontAsk` and the other 120 MCP tools hidden (`panel\logs\dm-offered-tools.json` is written only
when the bridge itself starts a DM; the PC test starts its own, and no sandbox turn was allowed because two stopped
fights of Dustin's stand there). And any tool error in play that names a refused tool.

**What it is:** `dm-kit/panel/dm_access.py` holds the DM process's lists; `bridge_reader.py` starts it with
`--permission-mode dontAsk` (was `acceptEdits`), `--tools Read,Grep,Glob,Edit,Write,ToolSearch`, 27 Foundry tools
allowed by full name (23 the guide names, `FOUNDRY_TOOLS`; 4 it really used, `USED_TOOLS`: wfrp4e-add-items,
search-character-items, update-token, get-token-details), every other MCP tool hidden, Edit only in its records
(`WRITES`), its code and guide denied. A build that teaches the DM a new Foundry tool adds it to `FOUNDRY_TOOLS`, a
new record place to `WRITES`; `test_dm_access.py` fails for a tool the guide names that is not listed.

**Refused on purpose though the DM had called them (usage log 1-2):** Bash 74, PowerShell 4, roll-dice 6, get-combat
and list-combats 7 each, change-combat-turn, end-combat, find-path 3, delete-tokens 1, nine others once.

**Found:** the shell calls came from the guide itself (look-ups written as shell `grep`, `python voice\voice.py
--voices`). They are Grep tool look-ups now; the voices are a file, `dm-kit/voice/voices.txt` (44 from the PC; the
narrator's en-GB-Ryan and three more in cast.json are not on the PC's list but work). On the PC plain `python` is
3.12 without edge_tts; the bridge's Python 3.10 has it.

**Claude Code facts (docs read 1-2):** leaving `ToolSearch` out of `--tools` loads every MCP tool's description
upfront; a deny rule can't be carved by an allow rule; `Edit(/x)` on the command line is from the working folder and
covers Write; a bare name in `--disallowedTools` removes the tool from what the model sees.
`test_opening.Bridge.test_once_a_night_and_across_nights` is flaky on main (#224), not this build's.

Never resolve the thread yourself: ask Dustin once the practice night's run is in.
