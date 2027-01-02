When: session zero, a player joins, a number looks wrong, between adventures, campaign settings, a new campaign.
# DM Helper: rare actions (from the guide)
| What | Call | When |
|---|---|---|
| Sheet check | `args: {action: "sheet-check"}` | Session zero, or a number looks wrong. Reports only. |
| Player pages | `args: {action: "pages", op: "setup"}` ("Party notes" plus private notes per PC); `{op: "write", page, text}` (a page players can read); `args: {action: "geo", op: "add", place, note?, links: [{to, days, by?}]}` ("Places you know") | Setup: session zero and when a player joins. |
| Between adventures | `args: {action: "downtime", op: "event", roll?, place?}`; `{op: "income", pc}` | `procedures/between-adventures.md`. Read Core p. 198 before Income. |
| Campaign settings | `args: {action: "config"}` to read; `{action: "config", set: {...}}` to change; `{action: "config", reset: true}` to clear | The only campaign-specific part, and it lives in Foundry, not in the code. `pressure: N` makes travel events likelier everywhere (the party is hunted, the land is at war): raise it as the campaign's danger rises. `regions: {"<name>": {eventOn: [8, 9], table: "<world roll table>"}}` gives a region its own odds and, if you made one with `create-roll-table`, its own event table instead of the Core one. `hirelingWeights: {town: [["Seasoned Mercenary", 6], ["Porter", 2]]}` changes who turns up. |

- New campaign: `config {reset: true}`, `forget {all: true}`, `watch {op: "clear"}`,
  `offstage {op: "clear"}`, `wages {op: "clear"}`, `accounts {op: "clear"}`, `geo {op: "clear"}`, `people {op: "clear"}`, `mail {op: "clear"}`, `market {op: "clear", all: true}` and `nemesis {op: "clear"}`, then set
  that campaign's regions and pressure. Move `npcs\` to `npcs-archive\<campaign name>\`, with `world\`, `scenes\`, `sessions\`, `arc\` and
  `chapters.md` inside it (a new `chapters.md` comes with the first chapter). Nothing else needs changing. The world timeline carries over
  with its date and all it holds: leave it.
- Code: `foundry/dm-helper.js` (the copy that runs is
  `Data\worlds\malus\dm-helper\dm-helper.js`, loaded from this file by a build; the macro is only a loader).
- Quests: `create-quest-journal` / `update-quest-journal` for quest trackers. For anything
  players should hold in their hands, use a player handout (next section).
  The campaign log file stays the master record.
- Dustin can switch the table back to the old Talk to the DM panel (the Malus Narrator setting
  "Play through"). Then players type in-game lines in the panel and every chat line is table talk;
  their lines reach you the same way.
