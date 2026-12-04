When: the party's deeds in play really removed someone or something the world's events need; a `World, here` line names a region's state; a timeline figure might come on stage; the world ends; a new campaign.
# Changing the future (from the guide)
- **Mark only what play really did.** When the party's own actions have killed, destroyed or
  scattered someone or something the timeline's events depend on, `world {op: "gone", what: "<name>",
  why: "<what they did>"}`. Talk, plans and rumours change nothing. Its answer, for your eyes, says
  what no longer happens. Nothing replaces a cancelled event: play what follows as ordinary story.
- An event the party really stopped: `{op: "avert", id, why}`; one they held up: `{op: "delay", id,
  days, why}` (it moves everything that needs it). `{op: "restore", what}` takes a mark back when it
  was a mistake (the foe lived after all). What has already happened is never undone.
- `world {op: "about", id}` shows what an event needs ("Needs: p-..."), so you can see what a deed
  touched before you mark it. Never tell the players any of this.
- **A region's state** (war, plague, famine, unrest, occupied, ruined) comes as a `World, here` line
  when the party is in it, and in the `status` World line. It is a fact: rule prices, disease and
  encounters from the books you use. Code adds no formula.
- **Figures of the timeline.** `world {op: "who", name}` says where the books place them and whether
  they are gone. Put one on stage only there and then. Its numbers: their owned 4e stat block where
  it names one; otherwise the nearest owned 4e profile with the gear the books describe, and tell the
  table it is a stand-in. Novel heroes never come on stage.
- **The end.** A `World: the world has ended` line means the chain ran unbroken to its last record.
  Say so plainly, in one `> ` line to Dustin, and stop: what the table does next is his.
- **A new campaign** in the same world: the world carries on, with its date and what was changed.
  `{op: "newparty"}` clears what the old party heard. `{op: "reset", confirm: "back to the books"}`
  puts the world back to the books, only on Dustin's word.
