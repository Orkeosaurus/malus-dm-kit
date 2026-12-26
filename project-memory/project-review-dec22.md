---
name: project-review-dec22
description: Whole-project review of 2026-12-22, its ten ranked suggestions and what Dustin picked
metadata:
  type: project
---

Thread "Review the whole project for changes" (Opus 5.6, 12-22 ET), on Dustin's "holistic review of the project to
suggest any changes". The review is a Claude Doc: https://claude.ai/artifact/YVLnw6Fx2i9stKFxH4EyV5. Suggestions
only: NOTHING in it is decided until he picks. Card posted 12-22 for 1 and 2 ("Yes, both next" recommended).

Ranked: 1 move world backups off C: (2.7 GB free 12-22 10:23 PM ET, was 12.7 on 12-10, cause unknown) to J:, one copy
off the PC. 2 Foundry 14.371 (security release 11-26; full reinstall, he downloads the installer; `keepId: true` can no
longer make a document that already exists: sandbox.js, scene-maker.js, shop.js, import-macros.mjs use it, read as
fine, needs the test). 3 a date with Sable and Riki. 4 the tutorial finished once by stand-ins (stuck on `doors`).
5 usage kept free for game night (weekly limit seen to stop work ~11-30, 12-14, 12-20, back Tuesdays ~7 PM ET;
inferred). 6 a code check on the DM's words for Rule Zero (design round first). 7 loose ends: DM launch has no
`--disallowedTools Bash` (he agreed 11-19), guide says Riki has no user, campaign log says session 1 began, Check
Malus scribe row, ~35 old guide `.bak` in the DM's folder, CONTEXT.md world cards. After the first real night:
8 split bridge.py and fight.js. 9 trim records (build-queue.md is cut at 20,000 bytes when loaded, so its open items
at the end are lost; this index is 19 KB). 10 hold WFRP4e 10.2.1 (18 module files lean on 10.1.2 internals).

His picks (12-22 11:54 PM ET, "work on 1, 2, 6, 8", then "10"; this replaced a "Neither yet" tap a minute before):
1 DONE 12-23 ([[world-backups]]); 2 waits for his installer download, 10 the hold is live ([[foundry-14371-update]]);
8 DONE 12-23 ([[split-bridge-fight-design]]); 6 DONE 12-25 ([[rule-zero-check-build]]). 3, 4, 5, 7 and 9 not picked.

**Second pass 12-25** (Dustin 8:36 PM ET "review more"): same doc, top section, items 11 to 20. He picked 19 and 16
(12-25 8:55 PM ET "do 19 and 16"); the rest are not picked. 19 DONE, live 12-25 (main 8d735dfa); the
players' guide says the MAGI vote is sandbox only: change that line when the campaign switch goes on. 16 DONE 12-25
9:45 PM ET: 14,934 chat messages, 310 actors, 210 scenes deleted for good (`dm-kit/build-test/clear-out/clear-out.mjs`,
main efd10d93; never run it again without his word). Copies of each and the whole world before:
`J:\Malus Backups\clear-out-20261226-023724` (keep it; nothing prunes it). Left: 5,331 messages (2,925 "not sure"),
98 in the bin (binned that day, or still used). 11 clear C: (1.68 GB free 12-25 8:42 PM ET). 12 show the table when the DM's turn fails (role "error" goes only to
the panel's log, hidden while playing through chat; the strip says "Your move."; Claude Code's `rate_limit_event` is not
read by the bridge): started 12-26 on his "sawrm it", coded, PC test owed ([[dm-stopped-build]]). 13 rehearse campaign mode once (last campaign DM turn 2026-11-20 02:04 ET): started 12-26 on his "sawrm it", PC run owed ([[campaign-rehearsal-build]]). 14 one whole stand-in
fight on Sonnet (`fight-night.mjs`; last was 12-15). 15 one sandbox evening for the 14 looks he owes. 16 empty the bin and
old test chat (world data 87 MB: chat 26, actors 23). 17 a ten-minute join test by Sable and Riki. 18 repeat the quiet
player reminder (`spotlight.py` tells it once, never after a moment). 19 four wrong record lines. 20 the 29 practice
scenarios of 34 never run.
