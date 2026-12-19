When: calling a DM Tools action (`narrate`, `date`, `weather`, `clock`, `card`, `show`, `say`, `fx`, `effect`) for its args and when it fits.
# The "DM Tools" macro: its actions (from the guide's "Foundry tools")
`execute-macro {macroId: "DM Tools", args: {action: ..., ...}}`, or a `> Do: DM Tools <action> {<args>}` line.

| What | Call | When |
|---|---|---|
| Narration on screen (Narrator Tools) | `args: {action: "narrate", text: "Rain lashes the Reikwald road."}` (`kind: "describe"` for a quieter caption) | Opening a scene or a big moment. One short line (under ~20 words); the full narration still goes in your reply and is spoken as usual. |
| Date | `args: {action: "date"}` | Same as `get-world-time`, nicely formatted. |
| Weather (Simple Weather) | `args: {action: "weather"}` | It rolls new weather by itself on each new day; read it after advancing a day and describe it. |
| Threat clocks (Global Progress Clocks) | `clock` | A visible countdown players can see: `guide/tools/clocks.md`. |
| Title card (Scene Transitions) | `args: {action: "card", title: "The Hooded Man", text: "Night, 12 Brauzeit", seconds: 4}` | When the party reaches a new place, just before `switch-scene`. It doesn't change the scene. |
| Show a picture or journal (core share) | `args: {action: "show", image: "path/to/art.webp", title: "..."}` or `{action: "show", journal: "name"}` | Something everyone sees at once. Paper the PCs keep is still a handout (see Player handouts). |
| NPC line in a language (Polyglot) | `say` | A line some PCs shouldn't understand: `guide/tools/languages.md`. Every PC speaks Reikspiel and their species' own tongue (a Dwarf Khazalid, an Elf Elthárin, a Halfling Mootish) without the skill (Core p. 124), so a Reikspiel line reaches them all. |
| Scene weather FX (FXMaster) | `fx` | The weather on an outdoor scene changes: `guide/tools/weather-fx.md`. |
| Effect on the map (Sequencer, JB2A) | `args: {action: "effect", name: "smoke", at: "<token name>"}`; `at` may be `"x,y"` yards from the map's top-left; `to: "<token or spot>"` turns it that way (lightning goes from `at` to `to`) | A picture for one beat outside a fight: fire, smoke, explosion, flash, lightning, sparks, rockfall, splash, blood, glow. It changes nothing (harm is a `> Damage:` line). Attacks, spells, prayers, miscasts and Ablaze show by themselves: never call one for them, and never describe an animation. A hidden token is refused. |
