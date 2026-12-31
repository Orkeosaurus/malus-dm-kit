---
name: summoning-survey
description: Necromancy and summoning spells: what works, what is by hand (12-30 look)
metadata:
  type: project
---

Dustin asked 12-30 "and necromancy works?", "or any kind of summoning?". Read-only look (code on main 2e12e31 + the owned spell items).

**Works by code (#93):** the cast itself for an NPC or a PC (roll, CN, miscast, overcast, dispel, the Dhar look). Not proved in Foundry with a summoning spell; an NPC's Raise Dead ran on a mock.
**By hand:** the owned items for Raise Dead, Reanimate, Vanhel's Call, Manifest Lesser Daemon, Creeping Menace, Shadowsteed, Summon Mount, King of the Wild, Howl of the Wolf, Produce Small Animal have NO script; the Winds of Magic summoning rituals script only the caster's sacrifice. So the answer says "No scripted effect" and the DM counts, places (Scene Maker `cast`, `appears: true`, `side`), sets Prone, adds to the fight. The stat blocks are owned. No code ends them (sunrise, Rounds, caster dead or Unconscious) or runs the control tests.
**Bug found, not filed:** a PC's spell with nothing to target (Raise Dead, Reanimate, Shadowsteed, King of the Wild) stays on its gold button "target someone, then apply" (magic-engine.js needsTarget); targeting their own token lets it through.
**No ready Necromancer sheet:** Core says Human profile + Spellcaster (Necromancy).

**State: DESIGNED 12-30; BUILT in the cloud 12-31, not on main, PC test owed ([[summoning-build]]).** Until that is live, "By hand" above holds. Brief `project-files/briefs/summoning.md` READY (main 613ade2), spec issue #176, two builds at the END of the queue ([[build-queue]]). Thread "Design summoning spells by code". Design calls told to him: the caster's fall ends only Raise Dead and Reanimate (as their text says); a Necromancer's sheet takes a level of Core's Witch career when the DM names one, because the plain Human profile cannot cast Raise Dead without channelling first.

His thirteen answers, word for word where he used any, are in the brief under "Decisions". Don't re-ask.

Related: [[magic-build]], [[magic-pc-casting-build]], [[mounts-design]]
