# Build brief: a token's look changes when a stranger becomes known

Design thread: "Update token art when strangers become known", 2026-11-20 (Fable, high effort).
Build on Opus, in the repo (workflow rule 8), then the PC step.
Status: **BUILD 1 DONE: PC step PASSED in Foundry 2026-11-20 at c518a1f (every check of
`dm-kit/build-test/token-looks/test-looks.mjs --sandbox`; the sweep ran in both spaces; test scenes binned).
Build 2 DONE: PC step PASSED 2026-11-26 at dac7aff (contains f5ceaba; `test-looks.mjs --sandbox` 41 PASS 0 FAIL, section 4b included; `--cleanup` binned the test docs; `--sweep dry` 0 to change in both spaces, no named strangers on any map).** Thread "Update token art
when strangers become known". Not changed by Build 1: a token cast with no card (a crowd, a hireling with no card,
a lone `as` stranger) still wears its actor's picture, the Core Human's silhouette included. **Answered 2026-11-21 (#42):
"dont do question marks. just use token images": no NPC token wears a question mark any more, a hidden face included
(a masked picture); see `no-question-marks.md`, which replaces question 1's "unknown token for a hidden face".** Both rounds are answered by Dustin, 2026-11-20. Spec issue: #22 on the repo. Found while building: the Core
"Human" wears `systems/wfrp4e/tokens/unknown.png` (a silhouette), so a stranger whose actor wears a silhouette gets
a plain picture from the list instead (list field `blank`); the players' own pictures are kept off NPCs while any
other fits; Core `brigand.webp` is Black Bella's face and `sergeant.webp` is `cavalryman.webp`, so neither is in the
list. The sandbox cards: Marta `townsman`, Udo `stevedore`, Wilma `pedlar`; Udo is `met: true` (the party has his
name and his letter).

## Goal

Dustin, 2026-11-20, mid-playtest: "characters should have their token icon updated the second
they are not strangers anymore".

Every NPC token shows what the party believes about that person. A stranger has a plain picture
and a description for a name ("Hooded man"). The moment the party knows them, the same token gets
their name and a picture of their own, on every map, and the same picture shows in "People you've
met". It works for any campaign and uses the art in the modules Dustin owns before anything else.

What set it off (my reading; he did not name a token): in the sandbox the three people the party
already knows, Marta Holz, Udo Brenner and Wilma Rook, are all the Core "Human" under a new name,
so they look like any passer-by.

## What is there today (read from the code, main c126d99)

- "Known" already has one switch: an NPC card's `met: true` (`dm-kit/npcs/README.md`,
  `dm-kit/panel/npc_cards.py`). The bridge serves the met cards at `GET /people`, and
  `malus-narrator/people.js` builds the journal "People you've met" from them every 10 seconds on
  the table GM's client. A page shows a picture only when the card says `portrait: true`, and
  then it is the actor's sheet picture.
- Scene Maker `cast` (`dm-kit/foundry/scene-maker.js`) names a token from `label`, else from the
  actor. It sets no picture, reads no card and does not set who may see the name. `open` keeps the
  tokens of an existing (book) scene as they are and strips them from a catalogue map.
- An improvised person is the Core "Human" cast with a label, so many tokens share one actor.
  A token can only be tied to a card by a flag on the token.
- The sandbox's people (`dm-kit/sandbox/start/start.json`, `hub.people`) are `base: "Human"` with
  a name and a role; `sandbox.js` `person()` and `token()` place them.
- Art in the owned modules: `modules/wfrp4e-core/tokens/` holds about 130 round token pictures,
  about 75 of them people by trade (artisan, pedlar, guard, villager, townsman, watchman, priest,
  noble and so on), `unknown.webp`, and a bigger version of most in `tokens/popout/`. Some are
  named people of the rulebook (black-bella, dieter-kasegeier, kastor-erichson, pol-dankels,
  stellemar). Enemy in Shadows, Middenheim and Up in Arms keep their art under `assets/`.
- Nothing ties a token's name or picture to what the party knows, and nothing changes it later.

## Decisions (Dustin, 2026-11-20; do not re-ask)

Round 1, "recc" to all seven (07:18 UTC):

- **Q1 A stranger's picture** is the plain one for what the eye can tell: a villager, a dwarf, a
  guard in uniform. The Core "unknown" token is only for a hidden face (hooded, masked, in the dark).
- **Q2 A stranger's token name** is a plain description ("Hooded man", "Innkeeper"), never the
  real name.
- **Q3 The moment.** They stop being a stranger when the party gets a name to call them by, or
  has real dealings with them (a deal, a hire, fighting beside them), whichever comes first. A
  passer-by who swaps a word stays a stranger. It is the same moment they go into "People you've
  met", so map and journal always agree.
- **Q4 The known picture**, in this order: the person's own art when a book he owns gives them
  one; else a module token that fits their trade (Wilma the pedlar, Udo the artisan); a woodcut
  made for them only when he asks for one, for somebody who matters.
- **Q5 Only one PC knows.** The token stays a stranger until that PC shares it at the table.
- **Q6 False names and disguises.** The token shows what the party BELIEVES. A liar wears the
  false name until found out, then changes again. A known person in disguise is a stranger again
  until recognised.
- **Q7 Who it covers.** Any NPC who can have a name, friend or foe ("Bandit 2" becomes Klaus).
  Crowds, beasts and nameless foes keep plain tokens. Players' own tokens are never touched.

Round 2, "recc" to all six (07:35 UTC):

- **R2-1 Book maps.** Anyone on a map the party hasn't met wears the stranger look from the moment
  the map is opened or they are cast, and gets their own look back when met. Someone the PCs would
  know on sight (a famous ruler, a PC's own contact) starts as known.
- **R2-2 The people already known.** One pass over the campaign and the sandbox, after a world
  backup and with nobody in the game. Everyone on a met card gets their name and a fitting
  picture, Dustin gets the list, and it can be put back.
- **R2-3 "People you've met"** shows the same picture by itself whenever the person has one.
- **R2-4 Picking.** The DM picks by trade, species and sex from a list of the module token
  pictures, made once. Two smiths may share a picture, but not two people on one map when another
  fits. "Give Marta a different picture" is done by the DM and sticks on every map and in the journal.
- **R2-5 Quiet.** Picture and name change in place within a few seconds of the DM's words. No
  popup, no sound.
- **R2-6 Names.** Every player sees an NPC's name on pointing at the token. PC tokens keep their setting.

Settled from standing rules, not asked: the DM never speaks or chooses for a PC; map tools never
add people by themselves (this decides how a token LOOKS, never who is on a map); Foundry and
module art first, made art last; generic for any campaign; nothing private on a shared page; the
world is backed up before a build changes it and left alone while players are in.

## Design

### Words

- **Look**: the name under a token and its picture.
- **Stranger look**: a description and a plain picture. **Known look**: the name the party knows
  them by and that person's picture.
- **Tie**: a flag on a token, `flags.world.malusLook`, that says which card it belongs to.

### One rule for what a token shows

A pure function, the engine, answers for any token: what name, what picture. It is the same code
for `cast`, for the moment of meeting, for the background sync and for the journal picture, so
they can never disagree. No Foundry calls inside it; it is tested with plain node.

A token is **known** when it is not in disguise and either its card says `met: true` or the DM has
told the map so (`meet`, below). Once shown as known it never drops back by itself: a card that
still says `met: false` does not undo a `meet`, it is reported (see "The safety net").

Known look:
1. Name: the card's `name` (what the party knows them by, false names included). With no card yet,
   the name given to `meet`.
2. Picture, first that exists: the card's `token:`; the picture given to `meet`; the person's own
   art when they have their own actor and its token picture is not a generic one (a book NPC);
   a pick from the picture list (below).

Stranger look:
1. Name: the description given at `cast` (`as:` or `label:`); else the card's `seen_as:`; else,
   for a generic actor, the name it has; else "Stranger".
2. Picture, first that exists: the one given at `cast` or the card's `seen_token:` (a uniform the
   eye can tell); `unknown` when the face is hidden; the actor's own picture when it is a generic
   one (the Core "Human"); a plain picture for the species from the list, so own art never gives
   a named person away.

Every token the engine dresses also gets `displayName` = hovered by anyone (R2-6). A token whose
actor has a player owner is never read or changed.

### The card (the record)

Two new lines in the card's top block, and one old line retired:

```
seen_as: <how the party would describe them before they know them: "Hooded man">
seen_token:              # optional: a plain picture key for the stranger look ("watchman"), or "unknown"
token:                   # the known picture: a key from the picture list ("pedlar") or a file path (a woodcut)
```

- `met: true` now means "the party knows who this is": met in play, or known on sight (R2-1).
- `name` stays "the name the party knows them by". A false name goes here and the real one stays
  in `role` or Secrets; when the party finds out, the DM changes `name` and the tokens follow.
- `portrait:` is retired. The journal shows the known picture whenever there is one (R2-3). The
  parser ignores an old `portrait:` line; the template and README lose it.
- The picker never reads `role` (it may be secret, and a "cult agent" must not get the cultist
  picture). It reads `token:`, then the words of `seen_as`.

### The picture list

`dm-kit/foundry/token-pictures.json`, in the repo: file paths and my own tags, never art.

- `pictures`: one entry per GENERIC picture: `key`, `token` (path), `portrait` (the bigger
  version when the module has one, for the journal), `trades` (words it fits), `species`, `sex`
  when the picture shows one, `plain: true` for the ones that say nothing (villager, townsman).
- A picture of a named person is never in `pictures`: nobody else may wear Josef Quartjin's face.
- `named` (Build 2): for each owned bestiary pack, the actors who are named people of a book.
- Made the way the maps were marked: a PC step script lists files and pack actors, Claude looks at
  contact sheets of the pictures (staged with the folder tools, never committed) and writes the
  tags. Build 1 does `wfrp4e-core/tokens`. A module bought later is added through
  `tools/premium-module.mjs` (Build 2).
- The pick is the same everywhere without being stored: best match of `seen_as` words to
  `trades`, then species and sex from the actor's sheet, never the picture the person wore as a
  stranger when another fits, not one already worn by a known person on the same map when another
  fits, ties broken by the card's slug. With nothing fitting: a plain one.

### Scene Maker (the DM's hands)

- `cast` gains, for each entry in `who`: `card: "<slug>"` (tie to this card), `as: "<description>"`
  (the stranger name; `label` keeps working and means the same), `picture: "<key>"`,
  `face: "hidden"`, `known: true` (known on sight). A `name` or `label` that is a card's name or
  alias ties to that card by itself. After the tokens are made the engine dresses them, so a
  carded person cast before they are met arrives as a stranger and a met one as themselves.
- New `meet {who, name?, picture?, card?, place?}`: the party now knows this token's person.
  `who` is the token's name now, or its id. It ties the token (and the same person's tokens on
  other maps of that space), applies the known look at once, and answers in words: who, which
  picture, and the exact card lines that must be true (`met: true`, `token: <key>`, `seen_as`).
  Two tokens answering to `who` and no id: it changes nothing and lists them. Called again with a
  new `name` or `picture`, it changes them (a false name found out, "a different picture").
- New `disguise {who, as, face?, picture?}`: a known person is a stranger again on that token
  until `meet` is called on it. `meet {who, known: false}` takes back a mistaken `meet`.
- New `faces {want?: "dwarf smith", who?}`: the fitting pictures from the list, by key.
- `where` says each tied token's state: `Hooded man (stranger; card rolf-brandt)`. That line is
  the DM's alone.
- `meet {op: "sweep", dry?: true}`: reads every NPC token in the space, ties the ones that are
  plainly a card's person (their own actor, or a token named as the card), dresses them, and
  lists what it tied, what it changed and what it could not decide. It never guesses between two.
  This is the pass of R2-2 and the way a new campaign is brought in line.
- The Scene Maker reads the cards from the bridge (`GET /looks`, below). Bridge not running: it
  works from the arguments and the flags and says so.

### The bridge and the module

- `npc_cards.py` parses the new lines. New `GET /looks?mode=campaign|tutorial`: for EVERY card,
  met or not: slug, name, aliases, met, seen_as, seen_token, token, actor, and a revision. It is
  read only by GM windows on the PC. `GET /people` gains nothing secret: the module works the
  journal picture out with the engine.
- New `malus-narrator/looks.js`, on the table GM's client only (the same test as `people.js`):
  on a new revision, on `createToken`, on `canvasReady`, and every 3 seconds, it dresses every
  tied token whose look differs from the engine's answer, campaign cards on campaign scenes and
  sandbox cards on sandbox scenes (`space.js`). One batched update a scene, no animation, nothing
  written when nothing differs. So a card that changes by itself (a new `name`, `met: true`, a
  new `token:`) reaches every map within about 5 seconds, and `meet` is instant because it
  applies the same answer itself.
- `people.js` puts the known picture (`portrait`, else `token`) on the person's page.
- After a `rebuild` or a sandbox reset puts old tokens back, the sync dresses them again. A
  token put back without its flag is tied again when it stands for a person's own actor; an
  improvised one is on the rebuild's "Taken off" list and comes back through `cast` with `card`.

### The safety net

The DM does two things in the reply where someone becomes known: `meet`, and the card. Code
catches a missed half:

- `looks.js` reports the tied tokens to the bridge. The next DM prompt carries one line, in the
  DM Helper's block, for each mismatch: a token shown as known whose card is missing or says
  `met: false`; a card that turned `met: true` this turn with no token tied to it ("if he is on a
  map: meet {who: <token>, card: <slug>}"). Each is said once, and again only if it still stands
  20 turns later.
- A card with `met: true` and its own actor needs no `meet`: the sync dresses it.

### The DM's instructions (`dm-kit/CLAUDE.md`, `npcs/README.md`, `SANDBOX.md`)

Short additions; every existing DM rule stays as it is.

- A token's name is always what the party can see or has been told. Label anyone whose book or
  bestiary name would give them away.
- In the SAME reply in which the party gets a name for someone or has real dealings with them:
  call `meet`, and make or update their card (`met: true`, `token:`, `seen_as`, "Players know").
  Not "straight after the scene".
- Something only one PC knows changes nothing on the map until it is shared at the table.
- Prep: a book person the party is about to meet gets a card with `met: false` and `seen_as`
  before their map is opened.
- Pick the picture by what the party believes the person is, never by a secret role. `faces`
  lists what fits. Dustin or a player asks for another picture: `meet` with `picture`, and put it
  on the card.
- A woodcut is made only when Dustin asks for one; its file path goes in `token:`.

## Out of scope

- Making art. No picture is generated by this build.
- Sheet portraits and actor names. Only tokens and the journal page change; actors and their
  prototype tokens are left as the books made them.
- Players' own tokens, creatures, crowds and nameless foes.
- Where a token stands (the token placement build, `briefs/token-placement.md`).
- Hiding the tie from someone who opens the browser console. Token flags are sent to every
  client, as all world data already is.
- A popup, sound or chat line when someone becomes known (R2-5).

## Builds

**Build 1:** the engine and its tests; the card lines, `/looks`, `looks.js`, the journal
picture; `cast`, `meet`, `disguise`, `faces`, `where`, the sweep; the Core picture list, looked
at; the sandbox's three people given their pictures and ties in `start.json` and their cards;
the DM's instructions; the safety net; the sweep run in the PC step with its list for Dustin.

**Build 2:** the `named` list for every owned bestiary pack and the pictures of the other
modules, so a named book person cast or found on a map with no card is still shown as "Stranger"
and the DM is told; the hook in `tools/premium-module.mjs`.

Build 2 as built (2026-11-26), the builder's readings:
- `token-pictures.json` has 195 generic pictures (from Core, Enemy in Shadows, Middenheim, Sea of Claws,
  Dwarf Bundle, Up in Arms, Winds of Magic) and a `named` list of 235 book people across the nine tagged modules.
- A named person with no card shows as "Stranger", or the book's label for them (Guard, Road warden, Thug,
  Brigand) as `seen_as`, with a plain picture; the DM's own cast label stays unless it holds a word of the real name.
- Named greenskins, skaven, ogres, trolls, beastmen, fimir show their kind with a picture of that kind (`like`);
  named beasts and daemons keep their own picture and change only their name.
- A named person who has a card ties to it first. The actor is never changed; the token's book look is kept in
  `malusPlain.was`, and `meet {known: true}` gives it back.
- The DM is told in the cast answer and, once a map, by the safety net (`looks.py`); the sweep lists them.
- `premium-module.mjs` step 5 lists a new module's people and pictures to tag (also on `--dry-run`).
- Left out of the generic pictures as giveaways or wrong colours: cult magus, Tzeentch mage, the mutants,
  dark emissary, blue scribes, truthsayer, Aqshy soldier, chanter, ancestral, queen, battles, Duke Feuerberg.

## What it touches

- New: the engine (one copy that the Scene Maker and the module both load; the builder picks
  where, as `scene-maker-dungeon.js` is loaded today), `dm-kit/foundry/token-pictures.json`,
  `malus-narrator/looks.js`, `tools/test/looks.test.mjs`, `dm-kit/build-test/token-looks/`.
- Changed: `dm-kit/foundry/scene-maker.js` (cast, where, open for an existing scene, new
  actions, the help line), `dm-kit/panel/npc_cards.py` and its test, `dm-kit/panel/bridge.py`
  (`/looks`, the report, the prompt line), `malus-narrator/people.js` and `narrator.js`,
  `dm-kit/foundry/sandbox.js`, `dm-kit/sandbox/start/start.json`, the cards in
  `dm-kit/sandbox/npcs/` and `dm-kit/sandbox/start/npcs/`, `dm-kit/npcs/README.md` and
  `_template.md`, `dm-kit/CLAUDE.md`, `dm-kit/sandbox/SANDBOX.md`, `tools/deploy-map.json`.
- In the Foundry world, by the PC step after a world backup: token names, pictures, name display
  and flags of NPC tokens; the pages of "People you've met". Nothing is deleted.
- Other builds in these files: token placement (designed, not built) also changes `cast`,
  `where`, `sandbox.js` and `start.json`. Whichever is built second pulls first; this build keeps
  its change to `cast` to the arguments above and one call after the tokens are made.

## How to check it worked

In the cloud, before the push (`node --test tools/test/*.test.mjs`, the panel tests, `node
--check`, a parse of each changed JSON file):

- The engine, on made-up cards and tokens: a stranger gets its description and plain picture; a
  hidden face gets `unknown`; `met: true` gives the card's name and `token:`; a card with no
  `token:` gets the same pick every time and never the picture it wore as a stranger; `role:
  cult agent` never yields the cultist picture; a book person's own art is used when known and
  never when a stranger; two known smiths on one map get different pictures when two fit.
- Disguise: a met person in disguise shows the description; `meet` shows them again.
- A false name: the card's `name` changes and the look follows; the old name is nowhere.
- `meet` then a card still at `met: false`: the token stays known and the mismatch is reported once.
- A PC's token passed in comes back unchanged, whatever its name.
- Two tokens called "Innkeeper" and a `meet` by name: nothing changes, both are listed.
- `npc_cards.py`: the new lines parse; an old `portrait:` line is ignored; `/people` carries no
  `role`, `seen_as` of an unmet card or real name of an unmet card.
- `token-pictures.json`: every key is unique, every entry has a path and tags, no entry is one
  of the rulebook's named people.

In the PC step (`docs/agents/pc-step.md`; players out, world backup first), a script in
`dm-kit/build-test/token-looks/` on a scene "zz Looks test":

- `cast` a Core "Human" as "Hooded man": the token reads "Hooded man", a player window sees that
  name on pointing at it, the picture is the plain one. `meet` with a name and "pedlar": name and
  picture are changed when `meet` answers.
- Write a test card with `met: false` for a second token, then flip it to `met: true` with no
  `meet`: the token changes within 5 seconds. Change its `name`: it follows.
- `disguise`, then `meet`: stranger, then known again. A second map with the same person: both change.
- `rebuild` the test scene: the looks are back within 5 seconds.
- Roll a test from a stranger's token and read the chat card as a player: it must not show the
  real name or the real portrait. If it does, stop and bring it back to the design thread.
- The page in "People you've met" for the test card shows the same picture.
- A PC copy on the scene is exactly as it was. A fight on the scene still starts and the tracker
  shows the stranger's description.
- The sandbox after a reset: Marta, Udo and Wilma wear three different pictures and their names.
- The sweep, first with `dry: true`, then for real: its list goes to Dustin in the reply.
- `get-scene-image` of the test scene and the sandbox hub, LOOKED AT.
- The test scene and test card are binned by the script's `--cleanup` (only what it flagged).

Finished (workflow rule 5) when the PC step has passed, it is pushed, the reply says what was
checked, and project memory (`token-art-known-design.md`) says it is live.
