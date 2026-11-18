---
name: player-character-gundrik
description: Dustin's WFRP4e PC Gundrik Gimlisnev (Dwarf Fence/Broker), stats at creation and how to read the sheet from world files
metadata:
  type: project
---

Dustin's PC, created 2026-11-10 with the Foundry generator: **Gundrik Gimlisnev**, male Dwarf, age 67, Rogues class, Fence career level 1 (Broker, Silver 1). Motivation: Glory.

Characteristics at creation: WS 42, BS 28, S 27, T 49, I 30, Ag 20, Dex 42, Int 30, WP 46, Fel 15. Wounds 14. Move 3. XP 100 unspent.
Skills: Dodge +10, Gossip +10, Haggle +10, Evaluate +15, Endurance +5, Trade (unspecified) +5, Language (Khazalid) +3, Lore (Dwarfs) +3, Lore (Metallurgy) +3. No Melee (Basic) advances.
Talents: Magic Resistance, Night Vision, Sturdy, Read/Write, Strong-minded, Dealmaker.
Gear: hand weapon, dagger, sling bag, candles, matches, hood/mask, stolen goods, 4 shillings.

As first read, Fate was 0 and Resilience 2 (2 extra points apparently unassigned), current wounds 8/14, token image still the default. Advised Dustin to fix these (both extra points into Fate for solo play). Check whether done.

**How to read the sheet from the cloud:** the world folder is `Data\worlds\malus` (not My-first-world). Stage `malus\data\actors\*.log` (LevelDB write-ahead log) and parse the log records; values are plain JSON. Actor id fMVNybaCDUCG6HQU. The same file holds Night of Blood NPC actors, so don't recite the actor list to Dustin (spoilers). See [[dm-play-setup]].

**Art (done 2026-11-12, verified):** Gundrik, Ulli Brandauer and (2026-11-13) Miri Starling (Sable's wood elf, actor POtoXLYNHuWV1Ji6, no placed tokens yet) and (2026-11-13) Lambert Georgroch (human Student, actor InzbcdVEGwwjsdaa, no placed tokens yet) have portraits, prototype tokens and placed tokens (Reikwald road + Hooded Man scenes) set to `Data\worlds\malus\assets\characters\<name>-portrait.webp` / `<name>-token.webp` (copies in /mnt/project-files/gundrik-art/). Applied by logging in as the Claude GM user, see [[foundry-claude-gm-login]]. A file-drop auto-run Foundry module was blocked by the permission classifier; don't retry.
- 2026-11-12: Dustin chose his Trade: **Trade (Gemcutter)**. Not yet entered on the Foundry sheet. 100 XP and hand weapon/dagger still open.
- 2026-11-12: Dustin approved Claude finishing Gundrik itself: 100 XP mostly Haggle/Evaluate/Melee, equip hand weapon + dagger, Trade (Gemcutter), entered on the Foundry sheet. Handed to a separate thread via the coordinator; check it for the outcome.
