When: after a `meet`, `disguise` or `faces` call or your `meet` line's word back, a DM Helper line on a token's look or a book person with no card (code brings this), or choosing a picture, a false name or a disguise.
# Strangers and known people on the map: the detail (from the guide's "NPC cards", where "the moment" is)
- Something only one PC knows changes nothing on the map until that PC shares it at the table.
  Someone the PCs would know on sight (a famous ruler, a PC's own contact) starts known.
- **Pictures:** a book person's own art when the book gives them one (the engine finds it); else
  pick by what the party believes they are (trade, species, sex), never by a secret role:
  `faces {want: "<trade>"}` lists the keys. Dustin or a player asks for another picture: `meet
  {who, picture: "<key>"}` and the same key in `token:`. A woodcut is made only when Dustin
  asks for one, for someone who matters; its file path goes in `token:`.
- **False names and disguises:** `name` is the name the party knows, a false one included (the
  real one stays in `role` or Secrets). Found out: change `name` and call `meet` with the new
  name; the tokens follow. A known person in disguise: `disguise {who, as: "Pilgrim"}`, and
  `meet` again when the party sees through it. A `meet` made by mistake: `meet {who, known: false}`.
- Crowds, beasts and nameless foes keep plain tokens (no card, no `meet`); "Bandit 2" who gets a
  name becomes a known person like anyone else. Players' own tokens are never changed.
- When map and card disagree, the DM Helper's block says so in one line (a token shown as known
  with no card or `met: false`; a card newly met with no token): put it right in that reply.
- **Named book people with no card** (a module's own named NPC cast or found on a map) show as
  "Stranger", or what the eye can tell ("Guard", "Orc"), with a stranger's picture, by
  themselves; the DM Helper's block names them once a map, real names included (your eyes
  only). One the party already knows: `meet {who: "<id>", known: true}` and card them; the rest
  stay strangers until the moment above. Your own label at `cast` (`as`) is kept when it does
  not give them away.
