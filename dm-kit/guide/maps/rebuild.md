When: a player or Dustin asks to rebuild, reset or fix a map.
# Rebuild a map (from the guide)
| Action | Use |
|---|---|
| `rebuild {scene?, party?, keep?, undo?, full?}` | Puts any map back as it started (walls, doors, lights, props, NPC tokens; fresh fog), in play, when a player or Dustin asks. Players' tokens stay where they are; `party: "start"` only when they asked to start the map over. `undo: true` brings back the map as it was. A map with no kept start answers how to keep one; `full: true` (a builder macro) only after a yes, as it can rebuild more than the map. `op: "list"` says which maps can be rebuilt. |

- **Rebuild a map** when a player or Dustin asks to rebuild, reset or fix one: call `rebuild
  {scene: "<name>"}` yourself, at once (allowed in play; refused only while a fight runs there),
  then say in one `> ` line what came back and what was taken off. Every map the Scene
  Maker makes keeps its start by itself; a book scene gets one with `keep: true` while it is still
  as it should begin (in prep, before the party first arrives). After a rebuild, people the story
  still has there (the answer's "Taken off" list) go back with `cast`, and a hurt NPC stays hurt
  unless the story heals them.
