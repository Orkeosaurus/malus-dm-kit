---
name: world-cards-b3-build
description: World cards #114 Build 3 (matching by meaning): PASSED 12-20; what was built, choices, PC results
---

Thread "Build world cards Build 3" (2026-12-20, ran on Opus 5.5 medium, not Fable: told him). Brief
`project-files/briefs/world-cards.md` (Build 3 paragraph at its top), design [[world-cards-design]], B1 [[world-cards-build]],
B2 [[world-cards-b2-build]].

**State: LIVE, PC step PASSED 2026-12-20 ~04:30Z, first run, at 69d490b** (main 8c7cffa build, d6a1667 review fixes,
69d490b install through Windows, 56899d1 brief). His card "Yes, run it now" 03:05Z, paused for his game, "done" 04:21Z.
#114 CLOSED (all three builds live). PC freed ~04:30Z: the #123 Surprise fix thread told. Thread resolved on
Dustin's "ok", 2026-12-20 12:16 AM ET.

**PC results:** fastembed 0.9.1 + onnxruntime 1.23.2 in the bridge's Python 3.10.6 (28 packages new, typing_extensions
bumped); model 67.2 MB in J:\...\Malus DM\local-model\embed\. Threshold 0.56 from the test file (best ordinary 0.5591),
15 of 20 paraphrases (misses: innkeeper/smith/peddler lines scoring a toll card higher), 0 of 20 ordinary; bge's own
query prefix also 15/20 (switch keeps ""). A prompt 13-17 ms vs 200 cards; whole match 7-16 ms. Check Malus green.
Filed 12-20 as #126, FIXED and live 12-23 ([[wording-slips-build]]): in the real DM turn the prompt pointed to the seeded Hobb's Yard (known: false, never visited) and the
DM said "Nothing in my notes puts a place with a broken wheel..." and asked which place; maybe fine, maybe a slip of
B1's "never not-in-my-notes while the card is unread" rule. Told him; his call.

**What it is:** `dm-kit/panel/meaning.py` (Host loads the model in the background, never downloads; threshold from
`build-test/world-cards/meaning.json` vs `sandbox\start\` cards unless pinned in `panel/world-config.json`; max_ms <=300,
max_picks 1-2; vectors in `panel\cache\` keyed by text sha + model). Bridge adds one `[Maybe meant, matched by meaning,
not by name ...]` line after the world block, players' own lines/whispers only, once a conversation (`meant`), never a
card the prompt brought. `POST /meaning {hold}` (in memory, never via relay); GET /world "meaning"/"meant"; Check Malus
row "Meaning match"; usage "meaning". Guide part records/world-cards.md +1 bullet; the guide itself no line.

**Facts found:** fastembed 0.10 needs Python 3.11 (bridge is 3.10, so 0.9.1). Hugging Face is blocked in the cloud.
A pip install run as a child of a PC Remote Control session lands in the Claude app's private copy of %LOCALAPPDATA%
(where Python310 lives): install-meaning.mjs runs every Python call through Windows (startOutside + a .cmd, % doubled).
Test cards wc-*, wc2-*, wc3-* in sandbox\world are git-ignored.

**Re-run:** `node dm-kit/build-test/world-cards/install-meaning.mjs` (safe again), restart-bridge.mjs,
`node dm-kit/build-test/world-cards/test-world-cards-b3.mjs` (2 sandbox DM turns).
