---
name: owed-fight
description: The sandbox test card line "owed-fight" (2026-12-03): one High Road fight that covers every "real fight owed" check; READY, PC step PASSED at b9aad38, not yet played
metadata:
  type: project
---

Thread "Run a real playtest fight" (Dustin's ask via coordinator 2026-12-03: "Set up one real playtest fight to cover the
features still marked 'real fight owed'").

**What it is:** test card line `owed-fight` (dm-kit/sandbox/test-card.json, Fights page) + its entry in
dm-kit/sandbox/tests.md. A player says "Run the owed fight": the DM opens The High Road, casts 5 Snotlings + 2 Forest
Goblins in the long grass and a Forest Goblin "Goblin archer" on the high ground (Tribes stat blocks), gives the archer a
Core Bow by order (its block has none), works out Surprise, `> Combat: start`. Covers: Deathblow (Snotling is Size Small
AND has Swarm, so PC hits and snotling hits both trigger it), Shooting into Melee (the archer shoots at a PC engaged with
snotlings), leaping/falling (the archer's rock), no Prone on a fail (#40), Surprise (#79), the Haiku fight desk (#33),
the minimized GM window clock (#52: Dustin plays from the "Play Malus (Player)" login with the Foundry app minimized).

**State:** PC step PASSED 2026-12-03 at b9aad38 (`node dm-kit/build-test/owed-fight/ready.mjs`, read-only but redraws the
test card). Found: no copy carries a ranged weapon (a PC shot into melee needs the player's order "give <PC> a bow and
arrows"); ready.mjs also lists binned "(bin) ... (Tutorial)" copies (noise only). Owed: Dustin plays it, then tick #40/#79
and the hidden-window/fight-desk notes; campaign desk stays Sonnet until his yes.

Related: [[future-fight-rules-test]], [[failed-tests-no-prone]], [[deathblow-shooting-into-melee]], [[leaping-falling]], [[hidden-window-clock]], [[fight-desk-build]], [[sandbox-design]]
