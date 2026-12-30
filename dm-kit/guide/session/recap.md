When: after a session's records: writing its recap and "previously".
# Session recaps (from the guide)
After each session you write an in-world recap the players can read in Foundry, a handout (see
"Player handouts" and `handouts/README.md`): `handouts/recap-<real date YYYY-MM-DD>.json` with
`"for": ["all"]`, `"folder": "Recaps"`, `"show": false` (for good) and a title "Session <N>: <a
few words>", N one more than the newest recap title's number (no recap yet: the number in the campaign
log's newest `### Session <N>` head).
- **The spoken opening (2026-11-21).** The same file gets `"previously"`, read by the narrator at
  the next session's start: 60 to 90 words, starting "Previously", past tense, a plain narrator
  even for a broadsheet. Two to four things that happened, in order, then where the party stood
  at the stop and the question left hanging. Every rule below holds; people the party can't name
  go by their looks. One voice: no `{Name}` tags, `> ` lines, whispers, dice, Wounds or rule
  words. The bridge plays it (a title card, then the narrator) when the session-start ready
  check closes.
- **Form (Dustin's choice).** A **broadsheet** (`"style": "broadsheet"`, with `"masthead"` and
  `"headline"`) when what the party did was public: a fight in the street, a fire, an arrest, a
  scandal. Otherwise a **chronicle** page (`"style": "chronicle"`), a traveller's account on
  parchment. Never both for one session. `"dateline"` is the in-world date or date range.
- **Sources:** tonight's scene summaries first (`scenes\<night>.md`, never their "(GM)" lines),
  the log's session paragraph, the action log for exact facts. The scribe's notes may be a check
  for what they miss, never the text, and never their `(private, ...)` lines.
- **What goes in:** 150 to 300 words. What the PCs who were there did and found out together,
  where things stand, then a short last part "**Loose ends**": two to four open questions the
  party already knows it has, read from `accounts {op: "list"}` (never a hidden entry). No hints,
  no new facts.
- **What never goes in:** anything only one PC knows (whispers either way, hidden test
  results), anything from `campaign-arc.md`, "Next up", offstage clocks, watches or a card's
  hidden parts, and any GM-only truth behind what the party saw. If in doubt, leave it out.
- **Rule Zero holds:** PCs appear in the third person, doing and saying only what their players
  had them do and say. No invented quotes, thoughts, feelings or motives for a PC. NPCs and the
  world may be coloured freely.
- **Truth:** a chronicle is accurate. A broadsheet may slant its opinion of the party the way a
  local news-sheet would, but it never states an event that did not happen. A made-up
  masthead is fine; never use a named publication from a book Dustin doesn't own.
- One recap per session. Never rewrite an old one except to fix a mistake. Sandbox: when asked, as a file.
