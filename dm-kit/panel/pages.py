"""Look-ups brought by code: the guide's short parts on the DM's prompt at the moment they are needed (guide
look-ups #89, Build 1; brief project-files/briefs/guide-lookups.md).

Pure code, no Foundry or Claude dependency (python -m unittest test_pages -v). The guide (dm-kit/CLAUDE.md) keeps
what matters on every turn; how-to needed only now and then lives in parts, dm-kit/guide/<subject>/<part>.md, each
3 KB at most, listed with the procedures in dm-kit/guide/parts.json. A part reaches the DM three ways:

1. Tied to an event (here). Where code raises the moment, the part rides on that prompt, so the steps arrive with
   the news and cost no extra request. The events are things the bridge already knows:
   - session_start: a session's first prompt (the bridge's own test, as for the table's state);
   - travel_drop: the digest's line for a PC's token dropped (or the GM's drag) on a travel map (watch.travel_line);
   - light_low, light_out: the lights' digest lines (malus-narrator lights-engine.js eventLine);
   - payday: the DM Helper's `Wages:` lines (payday tomorrow, owed today, not paid);
   - world_news: the world timeline's news, coming, today and anniversary lines (world-engine.js);
   - fear: Psychology's lines (#91; psych-engine.js startLine and combatPart, psych.js dmText): a fight's start, a
     "> Do: fear" line's answer, a result. The bridge also hands in a code-made "roll" prompt for it.
   - deathblow, shot_melee, fall: fight.js's lines for a Deathblow, a shot into a melee or a group, a fall (#108);
   - unasked_roll: roll_desk's digest fact for a roll nobody asked for, or the bridge's own word for a roll whose
     fields say no test was open or it came set at another difficulty than the line (unasked_event, #108);
   - failed_change: do_lines.py's FAIL_HEAD block (#108);
   - roll_desk_on, roll_desk_nudges: roll_desk.on_line, only while the desk is on (#108);
   - scribe: scribe.py's BLOCK_HEAD, only while the scribe is on (#108);
   - fight_start: combat.js's "Combat started ..." (or "Combat was already running; N joined") note for the DM's
     "> Combat: start": a fight's running lines come together, about 7 KB once (#108 Build 2);
   - fight_back: the same lines when a fight is the DM's and on: fight_desk's hand-back and failure heads, or the
     bridge's own word on any prompt while the table's fight runs (after a squeeze, a fresh conversation, a restart,
     a fight begun by hand in Foundry: still once a conversation);
   - round_counter: rounds-engine.js's lines while the counter runs (open, rounds stopped short, a round's end on
     it), or do_lines' fact for the DM's own "> Do: round start" (#108 B2);
   - round_end: round-end-engine.js's "[Round end, from the DM Helper" lines, in a fight or on the counter (#108 B2);
   - desk_report: fight_desk's report and failure heads, the fight back with the DM (#108 B2).
   - rolled: quirks.py's line for a card code has just rolled a character for (rolled character #96).
   - mount: mount-engine.js's digest lines for a PC's animal bought, or left outside a map indoors (mounts #111).
   - token_looks: looks.py's lines in the DM Helper's block (a token's look against its card, named book people with no
     card) and do_lines' fact for the DM's "> Do: Scene Maker meet" (guide room's Next to move, Build 3);
   - watch_set: do_lines' fact for the DM's "> Do: DM Helper watch" (its id), Build 3;
   - ready_check, huddle_back: the bridge's own word (no line is read): a ready check still waiting on someone (its
     two-minute word to the DM, a player's line while it is open), or the table back from a huddle (bridge._ready_events,
     back_to_play), Build 3. A check's close says "play on" itself and brings nothing: every session starts with one.
   - skycraft: sky-engine.js's lines for a skycraft bought, flown, hit or out of coal, or a crew cast (mounts #111 B3).
   - flying: sky-engine.js's lines for a flier up, unable to fly or falling, a mount bolting through the air, a journey on
     flying mounts, and the Flight note on an NPC's turn sheet (#214 Build 1).
   - air_journey: air-engine.js's lines for a journey by skycraft planned or flown, its gale, its coal (#148 B1).
   - air_fight: air-fight-engine.js's lines for an airship or a War Balloon in a fight: the part a hit strikes, a
     Critical on it, a fire, a Blast on her deck, a crash (#148 B2).
   - wreck: a cart, wagon or coach in a fight as vehicle-wreck.js tells it: a runaway, a mishap, a crash, one run at someone, a
     part hit; a shot its cover took or its wood stopped (#131 Build 2).
   - vehicle_blow: fight-words.js's line for a blow at a vehicle: how the books resolve it, or its driver's defence (#129).
   - adventure_list, adventure_scene: adventures.py's LIST_HEADER (the started adventures on a conversation's first
     prompt), its line for one now at another part, WAITING (a pack's place reached before it was started), and HEADER
     (a place's scene notes), the blocks the bridge puts on top (guide room Build 4);
   - door_failed: do_lines.fail_line for a "> Do: door", "light", "hide" or "show" line that did not happen (Build 4).
   - surprise: someone is Surprised (issue #124): do_lines' fact for the DM's "> Do: condition <token>, Surprised" (do.js),
     a foe's turn sheet (npc-rules.js allowance), or the digest's line for the Condition set by another hand (watch.py).
   - drinking: drunk.js's line for a Consume Alcohol Test or the Stinking Drunk die, or do_lines' fact for "> Do: drink" (#182).
   - grudge: a Dwarf's Book of Grudges: grudges.js's line (one inked, settled or passed on, a culprit in sight) or the DM
     Helper's status of what is open.
   - at_sea, sea_chase, big_ship: the voyage's line, a chase's, or a crewed ship's own (ship-lines.js), from sail.js
     (sailing #132), on the bridge's block or in the DM Helper's status.
   - magi_vote: fight-words.js's line for a foe's blow that waited for code's own MAGI vote (#113).
   Only code-made text is read for events (the digest, the alerts, the blocks code puts on top), never a player's line.
4. Tied to words (guide room #108, brief project-files/briefs/guide-room.md). For a moment only a player's words
   announce (a jump, one PC attacking another, help offered), parts.json's "words" on a part: plain words or short
   phrases, matched whole-word and without case on what a player said only (said_by: the "[As <PC>...]" lines and a
   private whisper's text), never on the DM's reply or code-made text. Each word may take an ending (s, es, ed, d,
   ing) and a possessive ('s). "{pc}" stands for another PC's name or first name, never the speaker's own. Once a conversation, as events.
2. Tied to a tool (Build 2). Where the DM calls the DM Helper or the Scene Maker anyway, the answer carries the
   part for that action (parts.json "tool": "DM Helper/hire", "Scene Maker/cast", "DM Helper/world/history" for
   one op only). The macro's loader asks the bridge (GET /part, lookups.js in malus-narrator); the bridge answers
   only for a call it saw the DM make this turn (its own execute-macro, read from the stream), so a Do line, a
   helper or a test that runs the same action is brought nothing and uses nothing up.
3. Opened by the DM from the guide's "Look-ups" table: counted from its Read calls (parts_read).

Bringer: one per DM conversation's memory (one per mode in the bridge). A part is brought once a conversation, and
again only when its file changed. A conversation's first prompt starts the memory over; so do a refresh and a
squeeze (the bridge calls reset()). The fight desk has a Bringer of its own for each fight, which brings only the parts
its config lists (fight-config.json "look_ups", #130). The roll desk is brought nothing.
"""
import hashlib
import json
import os
import re
import threading

MAX_PART_BYTES = 3072        # the brief's 3 KB: the cap test fails a bigger part; this is only the safety cut
EVENTS = ("session_start", "travel_drop", "light_low", "light_out", "payday", "world_news", "fear",
          "deathblow", "shot_melee", "fall", "unasked_roll", "failed_change", "roll_desk_on", "roll_desk_nudges", "scribe",
          "fight_start", "fight_back", "round_counter", "round_end", "desk_report",
          "magic_cast", "pc_cast", "pc_pray", "dispel", "area", "area_attack", "summon", "hop", "ritual", "tainted", "dark_voice", "infection", "sickness", "drinking", "mail", "carrying", "rolled", "mount", "mount_fight",
          "token_looks", "watch_set", "ready_check", "huddle_back", "skycraft", "flying", "air_journey", "air_fight", "vehicle", "wreck", "vehicle_blow",
          "boat", "boat_trouble",
          "world_card", "scene_seam", "old_records",
          "adventure_list", "adventure_scene", "door_failed", "surprise", "grudge", "at_sea", "sea_chase", "big_ship", "magi_vote")
MAX_WORDS = 10               # the brief: a part's words list has ten entries or fewer
HEADER = ("[Look-up, brought by code for this moment: {file}. Nobody typed this; it is yours alone. "
          "It is the guide's own text: follow it for what has just happened.]")
WORDS_HEADER = ("[Look-up, brought by code because a player's words touch on it: {file}. Nobody typed this; it is yours "
                "alone. It is the guide's own text: use it only if it fits what the player is doing.]")
TOOL_HEADER = ("[Look-up, brought by code with this answer to your {key} call: {file}. Once a conversation; the "
               "players never see it. It is the guide's own text: follow it for what comes next.]")

# code-made lines that raise a moment (each tested in test_pages.py against the code that writes it)
TRIGGERS = {
    "travel_drop": re.compile(r"\) dropped their token on \"|^(?:- )?The GM \([^)]*\) dragged .+'s token on \"", re.M),
    "light_low": re.compile(r" began to gutter at .+ left now; the flame flickers low on the map\."),
    "light_out": re.compile(r" (?:burnt out|ran dry|faded) at .+; (?:the token is dark|its light is gone)\."),
    "payday": re.compile(r"^(?:- )?Wages: (?:payday tomorrow\.|.+ is owed .+ today, |.+ was not paid on )", re.M),
    "world_news": re.compile(r"^(?:- )?(?:World news \(|World, coming in |World, today, here \(|On this day in \d|Holy day, |Holy days gone by in these )", re.M),
    "fear": re.compile(r"Fear and Terror, (?:started by code:|from the DM Helper:)|\b(?:Fear|Terror) \d+, [^:\n]+: [^\n]*"
                       r"(?:tests? Cool|not tested \(|nobody to test)"),
    # fight.js deathblowNote, strayText, groupText, fallText (#108)
    "deathblow": re.compile(r"Deathblow \(Core p\. 160, on at this table\)"),
    "shot_melee": re.compile(r"Shooting into (?:Melee \(Core p\. 162, on at this table\)|a Group \(Core p\. 162\))"),
    "fall": re.compile(r"\bfell \d+ (?:yards?|feet)[^\n]{0,20}\(Core p\. 166\)"),
    # roll_desk.unasked_fact (the desk on), the bridge's own UNASKED line otherwise (#108)
    "unasked_roll": re.compile(r" rolled [^\n]+ unasked[:.]|\(unasked\)$", re.M),
    # do_lines.FAIL_HEAD (#108)
    "failed_change": re.compile(r"\[DM Helper: (?:a change|\d+ changes) you asked for did not happen\."),
    # roll_desk.on_line: rolls alone ("on.") or a list that names rolls; nudges or watches (#108)
    "roll_desk_on": re.compile(r"\[Roll desk: on(?:\.| for rolls\b)"),
    "roll_desk_nudges": re.compile(r"\[Roll desk: on for [a-z ,]*\b(?:quiet nudges|watches)\b"),
    # scribe.BLOCK_HEAD (#108)
    "scribe": re.compile(r"\[Scribe's notes, from the DM Helper's scribe\."),
    # combat.js "> Combat: start": its note's head, at a line's start or after "[Roll made in Foundry] " (#108 B2)
    "fight_start": re.compile(r"(?:^|\] )Combat (?:started\b|was already running; \d+ joined\b)", re.M),
    # fight_desk.back_block ("handback") and failed_block: the fight is the DM's again, still on (#108 B2)
    "fight_back": re.compile(r"The fight is still on and it is yours to finish\.|, so the fight is yours again, still on\."),
    # rounds-engine.js openedLine and its line for rounds stopped short; round-end-engine.js's round's end on the
    # counter (a counter that outlived a squeeze brings its part again with its next line); do_lines.fact_line for the
    # DM's "> Do: round start" (#108 B2)
    "round_counter": re.compile(r"\[Round counter, from the DM Helper: (?:open on \"|moved \d+ of )"
                               r"|\[Round end, from the DM Helper: round \d+ on the round counter"
                               r"|^- Your line \"\s*>\s*Do:\s*round start\b", re.M | re.I),
    # round-end-engine.js: a round's end in a fight or on the counter, and a roll made after its line (#108 B2)
    "round_end": re.compile(r"\[Round end, from the DM Helper(?::|, after round)"),
    # fight_desk.back_block and failed_block: any fight the desk told, back with the DM (#108 B2)
    "desk_report": re.compile(r"\[The fight desk's report\. Nobody typed this\.|\[The fight desk failed \("),
    # magic-engine.js TAG: an NPC's cast, channel or prayer by code, or a magic line refused (#93)
    "magic_cast": re.compile(r"\[Magic, from the DM Helper\."),
    # magic-engine.js PC_TAG, WAIT_TAG, HOLD_TAG: a player's cast or channel by code, its miscast's wait, held power (#93 B2a)
    "pc_cast": re.compile(r"\[Magic, from the DM Helper: (?:a player's cast|held power)"),
    # magic-engine.js PRAY_TAG, PRAY_WAIT_TAG: a player's prayer by code, its Wrath's wait (#93 B2b)
    "pc_pray": re.compile(r"\[Magic, from the DM Helper: a player's prayer"),
    # magic-engine.js DISPEL_TAG (a PC may dispel an NPC's cast) and dispelText (a dispel in a cast's answer) (#93 B2b)
    "dispel": re.compile(r"\[Magic, from the DM Helper: a dispel waits|\bdispel(?:led)? it \(Opposed Language \(Magick\) Test"),
    # area-engine.js TAG (what an area on the map did) and a cast's answer with an area in it (area.js) (#178)
    "area": re.compile(r"\[Areas, from the DM Helper\.|\[Magic, from the DM Helper[^\]\n]*\][^\n]*(?:\bThe area: |\bA random vortex, |\bIts mark is on the map, |\bneeds a (?:spot|way to go): )"),
    # fight-words.js areaLine, howlLine, whirlLine, bloodLine, fight-area-engine.js shortWords and askType, and a cast that is
    # a Breath attack (magic.js, magic-pc.js): one attack at several (#178 Build 2)
    "area_attack": re.compile(r", one roll against (?:each of the \d+|the one) it takes in\.|\): it reaches everyone living within \d+ yards"
                              r"|\bspins into a Whirlwind of Death: | sprays everyone Engaged with it, 1d10 Damage each\."
                              r"|\bhas \d+ Advantage and its [^\n]+? takes (?:all it has|\d)|\bBreath has no type on it|\bIt is a Breath attack at "),
    # summon-engine.js TAG (what summoned creatures did, or their end) and a cast's answer that calls some up, or asks which (#176)
    "ritual": re.compile(r"\[(?:Magic|Summoning), from the DM Helper[^\]\n]*\][^\n]*\b(?:Conjuration of the (?:Bloody Hidesman|Jack O' Cinders|Incarnate Elemental)|Materiali[sz]e the Living Swamp|Create Construct|Invocate Daemon|Create Familiar)", re.I),
    "summon": re.compile(r"\[Summoning, from the DM Helper\.|\[Magic, from the DM Helper[^\]\n]*\][^\n]*(?:\bThe summoning: |\bbring <one of them>)"),
    "hop": re.compile(r"\[A spell that moves somebody, from the DM Helper\.|\[Magic, from the DM Helper[^\]\n]*\][^\n]*(?:\bThe jump: |\bto <a token or a place of the map>)"),
    # corruption-engine.js taintedLine: a fight with a Corruption-trait creature ended (#92)
    "tainted": re.compile(r"\[Fight's end, from the DM Helper: Tainted: "),
    # dark_voice.nudge: something may whisper to a PC whose Corruption has climbed (#187)
    "dark_voice": re.compile(r"^- Something may whisper to [^\n]+ now \(Corruption \d+ of \d+", re.M),
    # sick-engine.js fightEndText: the infection tests a fight's end gave, a Disease-trait creature named (#94 B2)
    "infection": re.compile(r"\[Fight's end, from the DM Helper: (?:Infection|Disease): "),
    # sick.js's dawn and clock lines when a hand moved the calendar (the digest), and do_lines.fact_line for the
    # DM's "> Do: disease" (#94 B2)
    # sick.js carryLine (the DM Helper's status), its morning line's head in the dawn lines, a bone's end test (#94 B2)
    "carrying": re.compile(r"^(?:- )?Carrying \(count it in a test it bears on|: the Endurance Test at its end\b|, Endurance Test at its end \(", re.M),
    # quirks.py TOLD and TOLD_HIRELING: a card code has just rolled a character for (rolled character #96)
    "rolled": re.compile(r"^(?:- )?(?:Rolled by code for .+, true and yours alone|.+'s card \(.+\) now carries the lines their hire rolled)", re.M),
    # mount-engine.js L.paid, L.given (one won in the story, #214) and L.digestLeft: a PC's animal bought, or waiting outside a map indoors (mounts #111)
    "mount": re.compile(r"^(?:- )?.+ is theirs: \".+\" was made from the (?!Dwarfs sheet|Sea of Claws sheet with).+ sheet\b(?!.*\bboards and takes the reins\b)| is theirs: \".+\" was made from .+, Trained \([^)\n]+\), owned by |: .+ went onto a map indoors or underground, where no mount goes\.", re.M),
    # mount-engine.js F.startPart, F.noLine, F.offTracker, F.thrown, F.bolting, F.castOn: a mounted pair in a fight, or
    # a mounted NPC cast (mounts #111 Build 2)
    "mount_fight": re.compile(r"Ridden mounts take no line of their own: | takes no line on the tracker: | came off the tracker: "
                              r"| is thrown from [^\n]+\): | is Broken \d+ under |\bMounted: [^\n]+ rides "),
    # looks.py TokenLooks.lines (the DM Helper's block): named book people with no card, a token shown as known with no
    # card or a card met: false, a card newly met with no token; and do.js macroResult's word back for the DM's own
    # "> Do: Scene Maker meet" line, a fact only when the card must still say something (guide room Build 3)
    "token_looks": re.compile(r"named people of the book with no NPC card show as strangers: "
                              r"| is shown as known(?: but has no NPC card|, but its card )"
                              r"|\.md is now met: true but no token is tied to it"
                              r"|^- Your line \"\s*>\s*Do:\s*Scene\s+Maker\s+meet\b", re.M | re.I),
    # do.js macroResult's "watch added as w3" for the DM's own "> Do: DM Helper watch" line (guide room Build 3)
    "watch_set": re.compile(r"^- Your line \"\s*>\s*Do:\s*DM\s+Helper\s+watch\b", re.M | re.I),
    # adventures.py LIST_HEADER (the started adventures), its line for one moved to another part, WAITING (a pack's place
    # reached before it was started), and HEADER (a place's scene notes) (Build 4)
    "adventure_list": re.compile(r"\[Started adventures \(adventures\\\)\. |\[Adventure .+ is now at part \d+: read "
                                r"|This adventure is loaded but not started: once the party takes its hook"),
    "adventure_scene": re.compile(r"\[Scene notes from a loaded adventure, from the DM Helper\. "),
    # do_lines.fail_line for a door, light, hide or show line that did not happen (Build 4)
    "door_failed": re.compile(r"^- \"\s*>\s*Do:\s*(?:door|light|hide|show)\b", re.M | re.I),
    # do.js's fact for "> Do: condition <token>, Surprised", npc-rules.js allowance's turn-sheet note, watch.py's digest
    # line ("<actor> is now Prone, Surprised."): someone is Surprised (issue #124). "no longer Surprised" is not it.
    "surprise": re.compile(r"\bis Surprised \(Core p\. 169\)|\bSurprised: no Move and no Action this Turn \(p\. 169\)"
                           r"|\bis now (?:[^.;\n]*, )?Surprised\b"),
    # sky-engine.js S.paid, S.takeoff, S.takeoffFail, S.landFail, S.burstFail, S.crew, S.critical, S.coalHour, S.coalOut:
    # a skycraft bought, flown, hit or out of coal, or an NPC crew put aboard (mounts #111 Build 3)
    "skycraft": re.compile(r"\bwas made from the Dwarfs sheet, owned by their player\b| took off in [^\n]+: \d+ yards? up"
                           r"| failed the (?:take-off|landing|burst) Test for |\bAboard [^\n]+ its pilot\)"
                           r"|\bNobody aboard has advances in Sail \(Skycraft\)|\bA Critical on [^\n]+ while it flies "
                           r"| has about an hour of coal left| is out of coal: it must come down"),
    # sky-engine.js S.flew, S.grounded, S.thrownHigh, S.endsSoon, mount-engine.js F.bolted and L.flight, and npc-rules.js's
    # note on a flier's turn sheet: somebody flies who is no craft (flying mounts #214 Build 1)
    "flying": re.compile(r"^(?:- )?[^\[\n][^\n]* is \d+ yards? up(?:, its rider with it)?\.$| and cannot fly: [^\n]+How far it falls is yours"
                         r"| falls from [^\n]+\), \d+ yards? up\.|'s Flight ends within a Round, and | bolted \d+ yards? through the air, "
                         r"|^(?:- )?By air, [\d.,]+ miles in a straight line |\bflies as its Move over obstacles and people\b", re.M),
    # air-engine.js S.plan, S.leg, S.gale, S.owed, S.takeoffOwed, S.tookOff, S.out, S.night: a journey by skycraft planned
    # or flown, its gale, its coal (airship journeys #148)
    "air_journey": re.compile(r"\bflies [\d.]+ hours? (?:on vanes and fins|on steam|under her engine) at [\d,]+ feet\b"
                              r"|\bA gale: a very strong (?:side|head) wind on |\bSail \(Skycraft\) to [^\n]+: the flight waits\b"
                              r"|\bTest to take off in [^\n]+: the flight waits\b| up: [\d,]+ feet\b"
                              r"|\bis out of coal: the steam and the heat are gone\b|\bnobody aboard can relieve them \(table rule\b"
                              r"|\bAt the controls: [^\n]+\. Aboard: "),
    # air-fight-engine.js S.at, S.crit, S.atZero, S.kindled, S.fireSet, S.burned, S.fireRoll, S.dodgeOwed, S.crashHead: an
    # airship or a War Balloon in a fight (airship journeys #148 Build 2)
    "air_fight": re.compile(r"\bIt strikes [^\n]+'s (?:hull|deck|engine|balloon) \((?:1d100 = |the dice reversed, )\d+, from the "
                            r"|\bA Critical on [^\n]+'s (?:Hull|Deck|Engine|Balloon)\b"
                            r"|\bis at 0 Wounds: every hit on her from now on is a Critical\b"
                            r"|\bthe coal in [^\n]+'s hull alight: \d+ Ablaze\b|'s (?:hull|deck|balloon) burns: \d+ Ablaze\b"
                            r"| burns: \d+ Wounds? off her \(|\bFire Intensity, (?:hull|deck|balloon) \("
                            r"|\bDodge Test to get clear of the Blast on the deck\b"
                            r"| strikes: everyone aboard[^\n]* takes a Challenging \(\+0\) Dexterity Test or goes overboard\b"),
    # vehicle-drive.js S.paid, S.digestLeft, S.reins, S.hitched, S.crew, S.drove and S.driveFailed, vehicle-road.js plan: a
    # cart, wagon or coach bought, hitched, driven, cast with its people or on a journey (driven vehicles #131 Build 1)
    "vehicle": re.compile(r"\bThe player hitches led animals, boards and takes the reins on their panel\b"
                          r"|: .+ went onto a map indoors or underground, where no vehicle goes\."
                          r"| took the reins of [^\n]+\.| hitched [^\n]+ to [^\n]+\.|\bAboard [^\n]+ drives\)"
                          r"| drove [^\n]+ yards, a (?:Walk|Trot|Run): | failed the Drive Test\b|\bBy [^\n]+ sets? the pace at Move \d"),
    # vehicle-wreck-engine.js L and vehicle-engine.js vehicleCrit: a cart, wagon or coach in a fight (#131 Build 2)
    "wreck": re.compile(r" is Out of Control \(|\bVehicle Mishap \(rolled \d+\): | drives [^\n]+ at [^\n]+: Drive against [^\n]+'s Dodge\."
                        r"| is Broken: it goes nowhere until it is mended| Crashes: it goes nowhere until it is mended"
                        r"| Drive Test to keep [^\n]+ on the road|: a vehicle takes no Critical Wound\. \S"
                        r"| does no appreciable Damage to |: it strikes [^\n]+, their cover \(Up in Arms\)"),
    # fight-words.js resultLine with vehicle-engine.js blowAt's reason, or a pilot's defence (#129)
    "vehicle_blow": re.compile(r" did not defend \([^\n]*: (?:Dwarfs, Vehicle Rules|Enemy in Shadows Companion|Sea of Claws)\)"
                               r"| defended with [^\n:]+'s Sail \(Skycraft\):"),
    # boat-engine.js B.paid, B.took, B.crew, B.rowed, B.isDeck, B.handleFailed, B.plan, B.hired and B.failed: a river boat bought, taken in
    # hand, cast with its crew, or on a journey (#131 Build 3)
    "boat": re.compile(r"\bwas made from the Sea of Claws sheet with the Death on the Reik Companion's numbers\b"
                       r"| took the (?:oars|tiller) of [^\n]+\.|\bAboard [^\n]+ has her in hand\)| yards: their Move for the Round \(table rule\)\."
                       r"|\" is the deck of [^\n]+: the marker at the tiller | failed the Boat Handling Test \("
                       r"|\bBy [^\n]+, (?:under sail|at the oars): Move \d|\bBy a hired barge \(Move \d|: the river has something for "),
    # boat-engine.js B.groundRoll, B.aground, B.holed, B.lastChance, B.goesDown, B.inWater, B.keels, B.ablaze, B.crit, B.hull: what harms a boat
    "boat_trouble": re.compile(r" Damage to her hull, \d+ Wounds?: | is hard aground: a dead stop\.| is holed and fills: | is going down \(\d+ of \d+\): "
                               r"|(?:^|[ \]-])\S[^\n]* goes down\.(?: In the water: [^\n]+\.)? What was in her | is in the water and (?:owes a Swim Test|cannot swim)"
                               r"| heels over and takes on water: | Ablaze in the [^\n]+\. Each Round's end she takes | A Critical on [^\n]+ on her sheet with its own words\."
                               r"|^A Critical on [^\n]+ on her sheet with its own words\.", re.M),
    # grudges.js tell, and grudges-engine.js statusLine in the DM Helper's status
    "grudge": re.compile(r"\[Book of Grudges, from the DM Helper: |^(?:- )?Book of Grudges \(yours alone\): ", re.M),
    # sail-lines.js statusLine and sail-boats.js chaseLine: a boat at sea, a chase there (sailing #132)
    "at_sea": re.compile(r"^At sea: ", re.M),
    "sea_chase": re.compile(r"^At sea, a chase: ", re.M),
    "big_ship": re.compile(r"^[^\n\[\]]{1,60}'s crew: [^\n]*Manann's Mood, yours alone: ", re.M),
    # fight-words.js blowHeld and blowDecided: a foe's blow at an Unconscious PC, held for code's own vote (#113)
    "magi_vote": re.compile(r"\" waits: the MAGI voted on it\.|: the MAGI's answer holds: "),
    # world_cards.HEADER and NAMES_HEADER: world cards on the prompt, or the first prompt's list of them (#114); and
    # meaning.LINE_LEAD: a card a player's words matched by meaning (Build 3)
    # active.HEADER: the active list that stands in that list's place on a first prompt (campaign memory, Build 2)
    "world_card": re.compile(r"^\[(?:World cards(?:, from the DM Helper\.| on file \()|Maybe meant, matched by meaning"
                             r"|Active cards, from the DM Helper)", re.M),
    # world_cards.REMIND and REMIND_LONG: a seam passed with no scene summary (#114)
    "scene_seam": re.compile(r"^\[Scene summary, from the DM Helper: ", re.M),
    # old_records.HEAD: the record lines code found for a question about an earlier session (#177)
    "old_records": re.compile(r"^\[Old records, searched by code because ", re.M),
    "sickness": re.compile(r"^(?:- )?Sickness and injuries(?: at dawn)?[ :(]|^- Your line \"\s*>\s*Do:\s*disease\b", re.M | re.I),
    # drunk.js tell (a Test's result, Stinking Drunk's die, a clock moved by hand), and do_lines' fact for "> Do: drink" (#182)
    "drinking": re.compile(r"^\[Drinking, from the DM Helper: |^- Your line \"\s*>\s*Do:\s*drink\b", re.M | re.I),
    # mail.js arrival (a hand on the calendar: the digest), handouts.py ask_send, and do_lines' fact for a mail line (#183)
    "mail": re.compile(r"^(?:- )?Mail \(the DM's alone\): |\(they pressed Send; no turn was taken for it\)"
                       r"|^- Your line \"\s*>\s*Do:\s*DM Helper mail\b", re.M | re.I),
}
PREFIX_EVENTS = ("fight_back", "desk_report")   # read on the blocks waiting for the top of a prompt (bridge._fight_events)
DIFFICULTY = re.compile(r"\b(Very Easy|Easy|Average|Challenging|Difficult|Very Hard|Hard)\b", re.I)
SET_AT = re.compile(r"\(set at ([A-Za-z ]+?)(?: [+-]\d+|,|\))")
SPEAKER = re.compile(r"^\[As ([^,\]]+)[^\]]*\]\s?(.*)$")
WHISPER = re.compile(r"^\[Private whisper from .*?Only you and (.+?)'s player can see it;.*?\]\n(.*)\Z", re.S)


def load(kit_dir):
    """parts.json's parts: [{file, when, event}]; [] when it is missing or broken (nothing is brought then)."""
    try:
        with open(os.path.join(kit_dir, "guide", "parts.json"), encoding="utf-8-sig") as f:
            data = json.load(f)
        return [p for p in data.get("parts", []) if isinstance(p, dict) and p.get("file")]
    except Exception:
        return []


def events_in(texts):
    """The events these code-made texts raise, in EVENTS order (no repeats)."""
    joined = "\n".join(t for t in texts if t)
    return [e for e in EVENTS if e in TRIGGERS and TRIGGERS[e].search(joined)]


def unasked_event(fields, text=""):
    """True when a roll's fields (panel.js offers.rollFields: src "test", offer {asked, line}) say no test of the DM's
    was open for it, or it came "(set at ...)" another difficulty than the DM's line gave."""
    if not isinstance(fields, dict) or fields.get("src") != "test":
        return False
    offer = fields.get("offer") if isinstance(fields.get("offer"), dict) else {}
    if not offer.get("asked"):
        return True
    m, want = SET_AT.search(str(text or "")), DIFFICULTY.search(str(offer.get("line") or ""))
    return bool(m and want) and m.group(1).strip().lower() != want.group(1).lower()


def said_by(text):
    """What players said in a prompt's text: [(the speaker's PC or "", their words)]. Only the "[As <PC>...]" lines
    (with the lines that follow up to the next bracketed line) and a private whisper's own text; nothing code wrote."""
    out = []
    t = str(text or "")
    m = WHISPER.match(t.lstrip())
    if m:
        return [(m.group(1).strip(), m.group(2))]
    cur = None
    for line in t.splitlines():
        sp = SPEAKER.match(line)
        if sp:
            cur = [sp.group(1).strip(), sp.group(2)]
            out.append(cur)
        elif cur is not None and line.strip() and not line.lstrip().startswith("["):
            cur[1] += "\n" + line
        else:
            cur = None
    return [(a, b) for a, b in out]


def _names(pc):
    pc = re.sub(r"\s*\(Tutorial\)\s*$", "", str(pc or ""), flags=re.I).strip()
    return {n.lower() for n in (pc, pc.split()[0] if pc.split() else "") if n}


def _phrase_re(phrase, others):
    """A words entry as a pattern: each word whole, an ending allowed; {pc} as any of the other PCs' names."""
    bits = []
    for w in str(phrase).split():
        if w == "{pc}":
            if not others:
                return None
            bits.append("(?:" + "|".join(re.escape(n) for n in sorted(others, key=len, reverse=True)) + ")(?:'s|')?")
        else:
            bits.append(re.escape(w) + "(?:s|es|ed|d|ing)?(?:'s|')?")     # "the mutant's body" too
    return re.compile(r"(?<![\w'])" + r"\s+".join(bits) + r"(?![\w'])", re.I)


def words_match(part, said, pcs=()):
    """True when one of a part's words is in what a player said. said: said_by's pairs; pcs: the PCs' names."""
    every = set()
    for p in pcs or ():
        every |= _names(p)
    for speaker, words in said or ():
        others = every - _names(speaker)
        for phrase in (part.get("words") or [])[:MAX_WORDS]:
            r = _phrase_re(phrase, others)
            if r is not None and r.search(words or ""):
                return True
    return False


def tool_key(macro, action, op=""):
    """"<macro>/<action>[/<op>]", the form parts.json's "tool" uses; "" with no action."""
    action = str(action or "").strip().lower()
    if not action:
        return ""
    op = str(op or "").strip().lower()
    return f"{str(macro or '').strip()}/{action}" + (f"/{op}" if op else "")


def tool_matches(entry, key):
    """A part's tool entry against a call's key: "DM Helper/world" takes every op, "DM Helper/world/history" only
    that one. Macro names compare without case."""
    e, k = str(entry or "").lower(), str(key or "").lower()
    return bool(e) and (k == e or k.startswith(e + "/"))


def macro_call(name, inp):
    """The tool key of one of the DM's tool calls when it is an execute-macro, else ""."""
    if not str(name or "").endswith("execute-macro") or not isinstance(inp, dict):
        return ""
    args = inp.get("args") if isinstance(inp.get("args"), dict) else {}
    return tool_key(inp.get("macroId"), args.get("action"), args.get("op"))


def _norm(path):
    return str(path or "").replace("\\", "/")


def parts_read(paths, parts):
    """The parts (files as parts.json names them) among the paths the DM's Read calls opened, in order, no repeats."""
    out = []
    files = [p["file"] for p in parts]
    for path in paths or []:
        n = _norm(path)
        for f in files:
            if (n == f or n.endswith("/" + f)) and f not in out:
                out.append(f)
    return out


class Bringer:
    """What one DM conversation has been brought. only: the parts it may bring (the fight desk's list); None: every one."""

    def __init__(self, kit_dir, log=None, only=None):
        self.kit_dir, self.log, self.only = kit_dir, log, only
        self.lock = threading.Lock()     # the stream's reader and the bridge's /part answer both use it
        self.reset()

    def reset(self):
        with self.lock:
            self.brought = {}   # file -> sha of the text brought (or read by the DM) in this conversation
            self.calls = []     # the DM's macro calls this turn not yet answered: tool keys (macro_call)
            self.test_calls = []  # the PC step's stand-ins (POST /part-test): brought the same, counted nowhere
            self.last_was_test = False

    def parts(self):
        """parts.json's parts, as far as they are this conversation's."""
        return [p for p in load(self.kit_dir) if self.only is None or p["file"] in self.only]

    def saw(self, name, inp):
        """One of the DM's tool calls, from its stream (before the tool runs). An execute-macro is remembered for
        its answer's look-up; a Read of a part counts as brought, so its answer does not bring it again."""
        key = macro_call(name, inp)
        with self.lock:
            if key:
                self.calls.append(key)
            elif name == "Read" and isinstance(inp, dict):
                for f in parts_read([inp.get("file_path")], load(self.kit_dir)):
                    text = self._read(f)
                    if text is not None:
                        self.brought[f] = hashlib.sha1(text.encode("utf-8")).hexdigest()

    def end_turn(self):
        """A turn ended: a call it made that never asked for its look-up is forgotten."""
        with self.lock:
            self.calls = []

    def for_tool(self, macro, action, op=""):
        """(the block for this macro call's answer, the files) when the DM made this call this turn, else ("", []).
        The call is used up either way; a part already brought or read this conversation is not brought again."""
        key = tool_key(macro, action, op)
        with self.lock:
            self.last_was_test = False
            hit = next((c for c in self.calls if c.lower() == key.lower()), None) if key else None
            if hit is not None:
                self.calls.remove(hit)
            else:
                hit = next((c for c in self.test_calls if c.lower() == key.lower()), None) if key else None
                if hit is None:
                    return "", []
                self.test_calls.remove(hit)
                self.last_was_test = True
            out, files = [], []
            for p in self.parts():
                if not any(tool_matches(t, key) for t in (p.get("tool") or [])) or p["file"] in files:
                    continue
                text = self._read(p["file"])
                if text is None:
                    continue
                sha = hashlib.sha1(text.encode("utf-8")).hexdigest()
                if self.brought.get(p["file"]) == sha:
                    continue
                self.brought[p["file"]] = sha
                files.append(p["file"])
                out.append(TOOL_HEADER.format(file=p["file"], key=hit) + "\n" + text.strip())
            return "\n\n".join(out), files

    def block(self, texts, first=False, session_start=False, events=(), said=(), pcs=()):
        """(the block for this prompt, the files brought). texts: the code-made texts this prompt carries (the
        digest, the alerts, the blocks code puts on top). first: a conversation's first prompt (the memory starts
        over). session_start: a session's first prompt. events: ones the bridge knows itself (unasked_roll).
        said: what players said (said_by's pairs), for the words; pcs: the PCs' names, for "{pc}". A part brought by
        words is named {"file", "by": "words"} in the files; one brought by an event by its file alone."""
        if first:
            self.reset()
        with self.lock:
            return self._block(texts, session_start, events, said, pcs)

    def _block(self, texts, session_start, extra=(), said=(), pcs=()):
        events = (["session_start"] if session_start else []) + [e for e in events_in(texts) if e != "session_start"]
        events += [e for e in EVENTS if e in (extra or ()) and e not in events]
        parts = self.parts()
        out, files, done = [], [], set()

        def bring(p, header, by=None):
            if p["file"] in done:
                return
            text = self._read(p["file"])
            if text is None:
                return
            sha = hashlib.sha1(text.encode("utf-8")).hexdigest()
            if self.brought.get(p["file"]) == sha:
                return
            self.brought[p["file"]] = sha
            done.add(p["file"])
            files.append({"file": p["file"], "by": by} if by else p["file"])
            out.append(header.format(file=p["file"]) + "\n" + text.strip())

        for ev in events:
            for p in parts:
                if ev in (p.get("event") or []):
                    bring(p, HEADER)
        if said:
            for p in parts:
                if p.get("words") and words_match(p, said, pcs):
                    bring(p, WORDS_HEADER, "words")
        return "\n\n".join(out), files

    def _read(self, rel):
        try:
            with open(os.path.join(self.kit_dir, *rel.split("/")), encoding="utf-8-sig") as f:
                text = f.read()
        except Exception as e:
            if self.log:
                self.log(f"look-up {rel}: not read ({e!r})")
            return None
        b = text.encode("utf-8")
        if len(b) > MAX_PART_BYTES:
            text = b[:MAX_PART_BYTES].decode("utf-8", "ignore") + "\n(cut: the part is over 3 KB; read the file)"
        return text
