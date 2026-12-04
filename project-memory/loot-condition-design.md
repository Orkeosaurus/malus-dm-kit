---
name: loot-condition-design
description: Design of looted-gear condition and money rewards (thread "Design loot and monetary rewards", 2026-12-04): book facts found, Looting module recheck, round 1 asked and NOT yet answered, Reddit thread unread
metadata:
  type: project
  modified: 2026-12-04T11:13:27.424Z
---

Thread "Design loot and monetary rewards" (Fable design, 2026-12-04). No brief, no issue, nothing queued yet.

**Dustin's words (2026-12-04, about 4:56 AM ET):** "as far as loot goes i imagine code could handle percentage
chances. like maybe a weapon is useless because it broke in the fight or its rusty. etc. i dont know if the book
handles that already." He also asked "how does loot work", whether the wfrp4e-looting module is useful, and to
read a Reddit thread on monetary rewards for a long 4e campaign (r/warhammerfantasyrpg, comments/gkhoqk).

**Reddit thread NOT read:** reddit.com is blocked from the cloud container (the fetch tool refuses it, and going
round the block by mirrors or archives is refused too). No Chrome was connected. Asked him to paste the text.

**Book facts (so nobody re-reads). The books give the STATES and the CAUSES in a fight, but no roll for the
state of a dead foe's gear, and no random treasure tables:**
- Core p. 296 Weapon Damage: each point is -1 Damage; at +0 the weapon counts as Improvised; a damaged Improvised
  weapon is useless. Causes: the Oops! table (p. 160, 21-40: 1 Damage), spells.
- Core p. 299 Armour Damage: each point is -1 AP at that location; 0 AP is useless there. Causes: Hack (p. 297,
  every hit damages the struck armour or shield by 1), Critical Deflection (the wearer's choice), spells, talents.
- Core p. 298 Trap Blade: an Astounding Success breaks the blade unless Unbreakable.
- Core p. 292 Item Flaws: Shoddy (breaks on a failed test that rolls a double; Shoddy armour breaks on a Critical
  Hit to its location), Unreliable, Bulky, Ugly. Each Flaw halves the price. Durable soaks damage points and gives
  a save against breaking (errata: the example's save is 7+).
- Core p. 291 Selling: base is half the list price; second-hand is "a quarter to half". Shopping #95's `find`
  with `flaws: N` already works out a flawed thing's price.
- Tinker talent (Core p. 145 area) and Trade tests repair broken items.
- Up in Arms, "Uniforms and Equipment" (Soldiers chapter): gear "taken from dead comrades or looted from the
  enemy" is often poor quality; everyday items likely Shoddy, uniforms Ugly, expensive kit Shoddy, Unreliable or
  Bulky. The nearest thing to a book rule for looted gear, and it names the Flaws to use.
- Tribes: goblin armour is scavenged bits, weapons crude; orcs cobble mail together, crude "choppas".
- The word "rusty" has no rule in the owned books; the Flaws above are the book's way to say it.

**Round 1 asked 12-04, NO ANSWER YET (the recommendations are mine until he answers):**
1. Two sources of condition: damage done in the fight carries onto the loot by the book with no roll; then one
   percentage roll a weapon or armour piece for its state before the fight, giving only book Flaws.
2. Odds by who owned it, three bands (well kept; ordinary; scavengers such as greenskins, beastmen, mutants). The
   numbers are a house rule (the books give none), proposed in the brief for his OK.
3. Never rolled: anything a book adventure places or describes, and a named book NPC's gear.
4. Rolled by code when the body is searched; the DM is told and describes it; the Flaw goes on the item so the
   system applies it and #95 prices it.

**Not yet asked (waits on the Reddit thread):** coin on foes with no purse listed, and reward sizes over a long
campaign.

Related: [[module-vetting]], [[automation-items-design]], [[build-queue]], [[world-roll-tables]]
