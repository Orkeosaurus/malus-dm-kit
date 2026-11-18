---
name: dm-doors-lights-tokens
description: 2026-11-16 the Claude DM can open/close/lock doors, toggle lights and hide/reveal tokens via Ninjo foundry-mcp tools; door/light index file
metadata:
  type: project
  modified: 2026-11-16T02:50:40.777Z
---

2026-11-16 (thread "Let the DM control doors and lights"): Ninjo's Foundry MCP already had the tools, all tested in Malus with no errors or prompts: set-door-state, update-canvas-elements (light hidden true/false, config.dim etc.), update-token (hidden). Not tested: create-canvas-elements (cleanup would need a delete).
- Named door and light ids per scene: J:\warhammer fantasy roleplay\Malus DM\foundry\doors-and-lights.md. CLAUDE.md got "### Doors, lights and hidden things (mid-game)" (backup CLAUDE.md.pre-doors.bak). Combat section now says Ninjo combat tools exist but keep using `> Combat:` lines (panel banners depend on them).
- World backup: Backups\pre-doors-2026-11-16.
- Tutorial scenes are now "Tutorial 1 (Brennerhof market)" and "Tutorial 2: The chandlery cellar" (no "Crooked Anvil yard" scene any more).
- Door states fixed to match the Night of Blood book (Dustin, 2026-11-16): ferry gate and ferry house door open; all four upstairs bedrooms (10-13) locked.
