## Places on the fly (Scene Maker)

Puts a place on the table in seconds: `execute-macro {macroId: "Scene Maker", args: {action, ...}}`.
Every answer is a few plain lines. It never deletes anything and never changes a stat block.

| Action | Use |
|---|---|
| `find {want: "roadside inn at night", indoor?}` | Up to five ready maps that fit, best first, with what is on each. "Nothing fits" means play it in words. |
| `open {place: "The Red Moon", map: "<id from find>", way_in?, time?, season?, weather?, mood?, without?: ["<PC>"], with?: ["<actor>"], go?}` | Copies the map under the place's name (folder "Places"), lit for the hour and season, and puts each player's own PC at the way in. A title card and the soundscape go with it. `go: false` prepares it quietly. With the same name again, it reopens the place as it was left. |
| `cast {who: [{name, count?, at?, hidden?, side?}]}` | Foes or folk from the owned bestiaries, unchanged and by exact name, placed hidden and numbered. An unclear name returns the choices. |
| `reveal {who: "Bandit"}` | Shows them once a PC could see them. `hidden: true` hides them again. |
| `where {}` | Ways in, spots and tokens of the current place, in yards. |
| `journey {op: "show", map?, at?}`, `{op: "move", to, via?}`, `{op: "pin", name, at?, note?}`, `{op: "where"}` | The Journey scene: the owned region map (the Reikland first) with one party marker. `move` answers with the miles by that map's scale, which is a straight line, so a real route is longer. `pin` marks a place the party now knows, with one line in the journal "Places you've been". `where` also lists names printed on the module's map that the party may not know; never say one of those until they learn it. |
| `town {place, map?, at?}` and the same `move`, `pin`, `where` with `place` | A town from a book (Bögenhafen, Altdorf, Weissbruck, Middenheim) on its own map, with the marker and pins only for places the party knows. |
| `dress {props: [{kind, at?, count?, rot?, lit?}]}` | Props on any place: camp, campfire, bonfire, brazier, cart, crates, barrels, supplies, stall, tables, barricade, fence, well, hay, bedrolls and more. A fire gets a light; a cart, well, barricade or fence blocks movement. `op: "douse"` or `"light"` for the fires. |
| `build {place, kind: "room", rooms: ["taproom", "cellar"]}` or `{kind: "yard", buildings: [...], props?}` | A piece-built map for a place no ready map fits. Ahead of time or in a break only (it refuses while players are on). Look at it with `get-scene-image` before play. |
| `places {}` | Places made so far. `{older: N}` is a tidy-up list for Dustin; it deletes nothing. |

- Put a map up only when positions matter: a fight, a sneak, a chase. Arriving somewhere, a talk,
  a shop or an uneventful road is words, or the Journey scene.
- Order of choice: the book's own scene for a published place; else `find` and `open` the best
  ready map under the place's name; else words. Never `build` during play.
- Write the story beat and one question to a named PC first, then call `open`. Never describe a
  map before `open` has answered, and describe only what is on it (its line from `find`, the way in).
- Foes: choose who and how many by the fight rule, `cast` them hidden, `reveal` when a PC could see
  them, then `> Combat:` lines as now. A published encounter uses the book's numbers.
- Never describe a map's features before `find` or `open` has answered.
- A generic foe with no bestiary entry (a bandit, a thug, a guard) is the Core "Human" (or the closest Core
  entry) cast with a `label`, unchanged.
- The PCs arrive together at the way in; the players move their own tokens. Never move a PC's
  token for them.
- A journey played by Stages: `journey show` at the start, `journey move` each Stage. Pin a place
  when the party learns its name, and add it to "Places you know" (`geo`) as well.
- A named town from a book: only what the owned books say about it. A place from Dustin's own
  plan has no book map: play it in words, and `open` a street, market or inn map when positions matter.
- Before the session, while refreshing "Next up": mark each likely scene `map ready` (prepared with
  `open ... go: false`), `map on arrival` (a catalogue id noted) or `words only`. This is the time
  for `build` and `dress`.
