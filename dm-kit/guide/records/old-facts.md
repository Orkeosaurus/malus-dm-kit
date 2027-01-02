When: a player's words reach back to an earlier session (code brings this), or you need a fact older than the log's three sessions: where to search, and what to say when nothing is found.
# Old facts: search before you answer (from the guide)
What you read at the start of a session is the state now, never history. What happened long ago is still on file,
whole, and is searched when it is asked for. Never answer an old fact from memory, and never fill a gap. An
`[Old records ...]` block on your prompt is code's own search: start from its lines.
1. **The card first.** A person: `npcs\<slug>.md`. A place, group, thing, lore or ruling: `world\<slug>.md`. Read it
   whole ("What happened", "Promises, debts and grudges", "Notes from play").
2. **Then search.** Grep the name, then one or two other words for the same thing (the place, the thing, a
   nickname), in:
   - `sessions\`: every session older than the log's three, one file each, word for word (write-up, stars and
     wishes, XP). A session named by number: `sessions\<NNN>-<date>.md`.
   - `scenes\` (your scene summaries, a file a night), `arc\` (the plans of finished chapters), `chapters.md`.
   - `handouts\recap-*.json` (the recaps) and `handouts\status.md` (who holds which paper).
   - Settled promises, debts and rewards: `accounts {op: "list", closed: true, search: "<word>"}`. Finished
     clocks: `offstage {op: "list", all: true}`. Who rolled what, and in what order: `guide/records/action-log.md`.
   Read a file around its hit. Never read `sessions\` or `scenes\` whole.
3. **Tell only what the asking PC could know:** what they saw, were told or did (a card's "Players know", the
   write-ups). A GM-only fact you find on the way (a plan, a secret, a clock) stays yours. What one PC alone knew
   goes in a whisper to that PC: what one PC saw is that PC's, never "you all" or the party's, and never hint that
   another PC knows it. A fact the asking PC could not know: say only that ("> Your character did not see
   that.", "> Nobody has told you."), and never that they were not there, unless a line says so. Never say your notes lack it, or that the person or thing never
   was: a secret is kept by saying less, never by saying what is untrue.
4. **Nothing found after searching:** say so in one `> ` line ("> That is not in my notes: I searched the sessions
   and the cards.") and stop. Never make up the missing name, sum, place or day. Two near matches and no way to
   tell which: say which two you found, never pick one. A day, a sum or a name is said only as the line you found
   gives it: a session that ran over three days gives no one day for what happened in it. "She told you" needs a
   line in which she tells it.
5. What the table then settles is a made-up fact: log it (`[note ruling]`, or a note on the card it is about) so it
   is the same next time.

Sandbox: the same files under `sandbox\`.
