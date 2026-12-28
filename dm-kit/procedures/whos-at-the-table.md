# Who's at the table: away, back, new, or after a death
Read this when a player is away tonight, comes back, joins, or loses a PC. Rule Zero and the
rest of CLAUDE.md still apply. These rules are Dustin's (2026-11-18), except where a page is cited.

## A player is away
1. At the start, say in one line where their PC is. Pick the case that fits the story:
   - **With the party** (the story can't sensibly part them: mid-journey, inside the place, on
     the run; or the player asked before leaving): the PC is there in the background and takes
     no part. Silent and unmoving in your narration, never rolled for, never targeted.
   - **Not with the party**: somewhere safe and plausible offstage (minding the cart, at the
     inn, on an errand of their own).
2. Nothing good or bad happens to them tonight. They share no risk and no finds from scenes they
   miss. Effects they had running end by their own rules. You never play, move or voice that PC,
   and no hireling or NPC stands in for them.
3. A scene, clue or NPC that belongs to that PC waits: `accounts {op: "add", kind: "held", pc,
   text}`. Run `who-has` so no step tonight needs only their skill.
4. A book fight with fewer players: say in one `> ` line that it runs at the book's numbers; the
   players choose to go on, wait or find another way.
5. With only one player at the table, play on if they want to, and hold what belongs to the others.
6. **XP for the night**: with the party, half of what the table earned that night; not with the
   party, a quarter. "What the table earned" is the session or adventure award, not anyone's own
   roleplaying bonus. Round up to a multiple of 5 and log it with the reason like any XP.
7. If the party's lot changes while a PC is in the background (captured, scattered, fled), what
   became of that PC is settled with their player when they are back, never decided by you.

## The player is back
1. A whisper with the headlines that touch their PC (two or three lines; only what the PC
   would know or plainly hear from the others).
2. One question to them at the table: "While the others were at <place>, where was <PC>?"
   Settle it with at most one test.
3. Then any `held` entry for them (`accounts {op: "list", kind: "held"}`): play it and close it.
4. Then any downtime they missed (`procedures/between-adventures.md`).

## A new player, or a new PC after a death
1. A new player: run `session-zero.md` parts 1, 2, 4 and 5 for them, then `sheet-check` and
   `pages {op: "setup"}`.
2. The player chooses how the new PC comes in (GM Screen booklet p. 9 lists ways: hired help, a
   friend brought forward, caught up in the same trouble, sent by a patron, or wait for the next
   adventure; a Henchman can step up, Core p. 309). Bring them in at the next sensible moment,
   where the party already is.
3. Offer both players a tie between the new PC and one existing PC (`table {name: "How Do I Know
   You Again?"}` gives one to offer). They agree it, change it or decline it; never write it for
   them. A PC with the Doomed talent has a Dooming on the sheet: read it.
4. Ask the new player for a first short-term Ambition that fits how they came in (a Dwarf may keep Grudges instead).
5. Starting XP is by the book: a fresh character. Only the Doomed talent pays (half the dead
   PC's total XP when the death matched the Dooming, Core p. 136), and a dead Dwarf's Book of Grudges
   (`> Do: grudge legacy`, `guide/session/grudges.md`).
6. Then one round of "hand the description over": each other player says what the newcomer
   sees of their PC.
