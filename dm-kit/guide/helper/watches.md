When: setting, listing or clearing a watch, its kinds and fields, naming a door (code brings this with a `watch` or `name-door` answer, and with your `watch` line's word back).
# Watches: your own tripwires (from the guide)
Write the `note` as a message to your future self
(what the table perceives, what is still hidden). Where the roll desk tells watches (`guide/rolls/nudges.md`),
it tells the moment from that note, so add `mine: true` when tripping it starts a fight or needs anything
changed in Foundry. Every call is
`args: {action: "watch", op: "add", kind: ..., note: "...", ...}` and answers with the watch's id;
an `add` is best a line, `> Do: DM Helper watch {"op": "add", ...}` (its id comes on your next prompt).
| kind | extra fields | trips when |
|---|---|---|
| `area` | `region: "<Region on the scene>"`, or `rect: {x, y, w, h}` (yards from the map's top-left) and `name` (the helper then makes a Region players can't see) | a token's centre enters it |
| `door` | `door: "<label or wall id>"`, `on: "open"` (default) or `"any"` | that door opens (or changes) |
| `near` | `token: "<token name>"`, `within: <yards>`, `los: true` to also need a clear line of sight | a PC comes that close; works for hidden tokens |
| `vital` | `actor: "<name>"` or `"pcs"`, `field` (wounds, fortune, fate, resolve, resilience, corruption), `atOrBelow: N` or `atOrAbove: N` | the value crosses it |
| `condition` | `actor`, `name: "<condition>"` | they gain it |
| `item` | `actor` or `"pcs"`, `name: "<item>"`, `lost: true` to watch for losing it | they gain (or lose) it |
Common fields: `scene` (default: the scene the players are on), `who` (for area and near:
`"pcs"` default, `"anyone"`, or a token name), `once` (default true; spent after it fires),
`cooldown` minutes for `once: false` (default 5), `label` (a short name for it).
`{op: "list"}` shows them all with ids, `{op: "remove", id: "w3"}` drops one, `{op: "clear",
scene: "<name>"}` drops a scene's (and the Regions the helper made for them). Remove a scene's
watches when the party is done with it. `{action: "name-door", door: "<wall id>", name:
"cellar hatch"}` gives a door a label for digests, status and watches; `status` and the
"no door" answer list the doors.
