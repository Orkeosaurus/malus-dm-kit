---
name: music-fit-design
description: Music that fits the moment ("the score"), designed 2026-11-19 - Dustin's decisions, the brief and tag files, build asked for 2026-11-19
metadata:
  type: project
---

Design thread "Make the music fit the mood and map" (2026-11-19, Fable). Dustin: "work on having the
music fit the mood, context, map, etc". BRIEF READY TO BUILD (Opus, repo then PC step):
`project-files/briefs/music-fit.md`, with `music-fit-tags.json` (draft cues, foe words, place lines,
a tag line per track) and `music-fit-tags.md` (the list for him to skim). Build asked for 2026-11-19 ("build it"). Every
decision with his words is in the brief; the short form:

**Decided by Dustin 2026-11-19 (don't re-ask):**
- Tracks are tagged by what they fit and the game plays the fitting one AT MOMENTS (arriving, a fight,
  dread, a death, a win), ambience in between. Fitting tagged tracks MAY start on their own; the full
  shuffle of "foundry" stays only when he asks (this changes his same-night "only when I ask" in part).
- The game picks from scene, time, weather, fights and foes; the DM only names the story mood; his
  word overrides; no local model. Fight music by itself on initiative, built-in Combat as fallback.
- Choir and heavy instrumentals may auto-play (heavy in fights only); songs with words and harsh-vocal
  metal only when asked. Music drops to half under the narrator.
- His words: "skaven, orc, goblin music should be the terrifying music that's classical that was used
  in the shining", "chaos fits those tracks too maybe", "creepy crawly enemies also fit that like
  spiders". That set also takes the same-style pieces not in the film (Threnody, Fluorescences,
  Kosmogonia, Ligeti Kyrie, Xenakis). It starts when the DM brings those foes into the story.
  Total War Skaven and Chaos tracks and A Band of Orcs: only when asked.
- The match table for undead, beastmen, human foes, Kislev, courts, peace, sorrow, a win: in the brief.
- Claude tags every track; the DM tags tracks he adds later; a wrong pick is remembered when he says so.
- "miri's theme is flogging molly and inis mona" (Devil's Dance Floor + Inis Mona, both in his live
  playlist), plus his link youtu.be/ysUhh-JQZRw "also miri". Lambert's waits for session zero. "khazad dum also for my dwarf" "and dwarf related
  fights": Gundrik's second theme and the dwarf-fight music.
- Links (count as his music outside the playlist): youtu.be/eQ31R5B8-Eo "this could be a corruption
  track"; youtu.be/zSDFaw078Hc "slaanesh related corruption"; youtu.be/KdV05cskpc4 "skaven tunnel"
  (Claude's reading, told to him: the AMBIENCE of places made or held by Skaven).

**Settled last (his "ok" 2026-11-19 to Claude's picks, as Claude told him it read that "ok"):**
(14) Miri's theme plays when Sable has Miri do something daring; (15) a dwarf fight is one in a dwarf
place or with other dwarfs among foes or allies, plus the DM cueing Khazad-dum for Gundrik's big
moment; (16) corruption music plays when a PC gains a Corruption point or the DM brings something
corrupting in; the Skaven tunnel link is ambience. Then "build it": a build thread on Opus was asked
for. Still open: his look at the tag list (25 tracks are "not sure", ask-only until confirmed).

**Facts:** Foundry Tube sets volume per client (`_applyVolume(tab)`: GM mix times the player's
master), so fades and the dip under the narrator are done locally on each client. YouTube and
r.jina.ai are blocked from cloud containers: titles of his links and new playlist tracks are read on
the PC. Places the Scene Maker makes now get an ambience mood by themselves (Build 1).

**BUILD 1 BUILT 2026-11-19** (cloud thread "Build mood-fitting music", 6ac9644 on main; PC step waits
for the sandbox rerun). What was built and the choices made: [[music-fit-build]].

Related: [[youtube-music]], [[table-extras-design]], [[map-maker-design]], [[party-characters-and-art]]

**GitHub issue #43 (2026-11-21):** Dustin's look at the 25 `check: true` tracks (ready-for-human).
