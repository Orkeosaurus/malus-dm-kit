"""What code can prove from a practice run's records (practice players, issue #100 Build 1; brief
project-files/briefs/practice-players.md, section 7).

A run's records (practice.py gathers them, windows.mjs sends the Foundry half):
  transcript  the sandbox conversation's entries during the run: {"role", "text", "t", ...} as the bridge keeps them
              (the DM's replies with their hidden "> " lines, players' lines, rolls, notes); the fight and roll desks'
              tellings are DM entries with "desk"
  events      what the hidden Claude login saw happen in Foundry, each {"t" (seconds), "kind", "user", "gm", ...}:
                wounds     {"actor", "pc", "from", "to"}
                condition  {"actor", "pc", "cond", "on"}
                move       {"token", "pc"}
                turn       {"round", "turn", "combatant", "pc"}
                combat     {"on"}
                sheet      {"actor", "pc", "keys": [...]}    a PC's sheet changed other than Wounds and Conditions
                chat       {"speaker", "text", "mtype", "whisper": [user names]}
                stack      {"scene", "tokens": [name, name], "cleared", "route", "why"}   two tokens on one square
                           (token stacking, #106): cleared when the NPC stepped aside, not when they still share
  actions     what the stand-ins did: {"t", "login", "pc", "action": {...}, "result"}
  seen        {login: [text, ...]} what each stand-in's window showed it
  usage       the run's lines of usage.jsonl
  logins      {login: pc name}
  planted     [{"check", "token", "t"}] faults the PC test planted on purpose (#105 C1)

Each check is a pure function (records, scenario) -> [finding], a finding being
{"check", "weight" ("break" | "slip" | "note" | "planted"), "what", "line", "t"}. A check that cannot judge (records missing) says
nothing. Test: python -m unittest test_practice_checks -v
"""
import glob
import json
import os
import re
import sys

from fight_desk import START_TOKENS as DESK_START_TOKENS

LINE_KINDS = ("Combat", "Attack", "Test", "Damage", "Heal", "Do", "Move", "NPC", "Cast", "Channel", "Pray")
LINE = re.compile(r"^\s*>\s*\**\s*(Combat|Attack|Test(?:\s+for\s+[^:]+?)?|Damage|Heal|Do|Move|NPC|Cast|Channel|Pray)\s*\**\s*:\s*(.*)$", re.I)
SHAPE = {
    "combat": re.compile(r"^\S"),
    "attack": re.compile(r"^.+?\s+on\s+\S", re.I),
    "test": re.compile(r"^\S"),
    "damage": re.compile(r"^[^,]+,\s*\S"),
    "heal": re.compile(r"^[^,]+,\s*\S"),      # disease and healing #94: "<token>, N[, reason]"
    "do": re.compile(r"^\S"),
    "move": re.compile(r"^.+?\s+to\s+\S", re.I),
    "npc": re.compile(r"^\S"),
    "cast": re.compile(r"^[^,]+,\s*\S"),      # magic #93: "<caster>, <spell>[ on <target>]..."
    "channel": re.compile(r"^[^,]+,\s*\S"),
    "pray": re.compile(r"^[^,]+,\s*\S"),
}
NOT_DONE = "did not happen"
WINDOW = 90                 # seconds before a change in which its cause may sit
AFTER = 10                  # and after (a reply's lines are carried out a moment after the change shows)
LATE = 20                   # a DM line carried out later than this is late (#52)
PRONE_CAUSES = re.compile(r"\bfall\b|\bfell\b|\bleap|\bjump|critical|\bcrit\b|0 wounds|zero wounds|knocked down|"
                          r"\bstunned\b|\bp\.\s*\d+", re.I)
ROUND = re.compile(r"\bround\s+(\d{1,3})\b", re.I)
SHEET_LINE = re.compile(r">\s*Do:\s*sheet\b", re.I)
# a roll set aside in the DM's own words (#110 E1: the wordings of night 2026-12-15_0051 too)
READ_AT = re.compile(r">\s*Read at\b|\bunused\b|\bnot used\b|\bleav(?:e|es|ing) (?:it|that|the roll|that roll) unused\b|"
                     r"\b(?:do|does|did)(?:n'?t| not) count\b|\b(?:set|sets|setting) (?:it |that |this |the roll |that roll )?aside\b|"
                     r"\b(?:was|were)(?:n'?t| not) (?:called|asked)\b|\bno (?:attack|test|roll) (?:was |has been )?(?:called|asked)\b|"
                     r"\b(?:is|was)(?:n'?t| not) spent\b|\bkept for\b|\bnot spend(?:ing)? (?:it|that|the roll)\b|"
                     r"\bkeeping (?:it|that roll|the roll)\b", re.I)
# a DM entry that used a roll: a Damage line, or a result told (a hit, a miss, SL, a thing seen) in a sentence that is not
# negated or only supposed (the 0051 replies the PC step read by hand: "no blow has landed", "if Bo is away")
USED = re.compile(r"\bSL\b|\bsucce(?:ss|eds?|eded)\b|\bfail(?:s|ed|ure)?\b|\b(?:lands?|landed|hits?|strikes?|struck|misses|"
                  r"missed|wounds|spots|spotted|sees|notices?|noticed|hears|finds|found)\b|"
                  r"\bspot (?:the|a|an|him|her|it|them|his|its)\b", re.I)   # ("spot" the verb: not 0051's "the stable yard spot")
DAMAGE_LINE = re.compile(r"^\s*>\s*\**\s*Damage\s*:", re.I | re.M)
NOT_SO = re.compile(r"\b(?:no|not|never|nothing|none|yet|if|unless|would|could|cannot)\b|n't\b", re.I)
ASK_AGAIN = re.compile(r"\bgold button\b|\bpress the button\b|\broll it (?:again|from the button)\b", re.I)   # with the PC named
OWN_ROLL_S = 90             # own-roll reads the DM's entries this long after the roll, or up to the PC's next roll
CALL_S = 1800               # a test the DM called stays open this long for its PC (#116; offers.js KEEP_MS)
# a fight roll code worked out (#110 follow-up, night 2026-12-15_2354): fight.js's line names the PC as the one who
# "attacked" or "shot at" a foe ("shot" alone when the target left the map), or who "defended with" something, in a
# sentence of its own (fight.js resultLine)
FIGHT_LINE = re.compile(r"^\s*\[Fight, from the DM Helper[^\]]*\]\s*", re.I)
FIGHT_S = 120               # how long after a fight roll code's line about it may come (a defence waits on the other side)
ATTACKED = ("attacked", "shot")
DEFENDED = ("defended with",)
# the rest of a PC's name before the verb: never "was already attacked", "did not defend (a stray shot"
NAME_WORD = r"(?!(?:was|were|is|did|does|not|never|already|had|has)\b)[^\s:.]+"
# a roll meant as an attack: the stand-in's words, the gold button's label ("Roll Attack on Goblin 1") or practice.js's
# result for a weapon it rolled ("rolled an attack with Shortbow at ...")
ATTACK_ROLL = re.compile(r"\battack|\bstrike\b|\bswing\b|\bstab\b|\bslash\b|\bbash\b|\bshoot\b|\bshot\b|\bfire\b|\bmelee\b|\branged\b|\bbrawl|\bunarmed\b|\bpunch",
                         re.I)
# #88 B2's fact on a sheet attack's roll line when code kept nothing (blows-engine.js sheetFact)
CODE_LEFT_IT = re.compile(r"Code resolved nothing", re.I)
ALL_PCS = re.compile(r"\b(?:everyone|everybody|all|each|the party|the group)\b", re.I)
AGAINST = re.compile(r"\bagainst\b", re.I)
OPPOSED_TOLD = re.compile(r"\[Opposed Test, Core p\. 153", re.I)   # code's own outcome on a roll (tests-engine.js opposedText)
# a line that is only a turn-ending word, as hands-engine.js endsTurn (#110 A1): "done", "pass", "end my turn"
END_WORD = re.compile(r"^(?:(?:ok(?:ay)?|right|alright|so|yes|yeah)[,.!]?\s+)?(?:done|i'?m done|i am done|pass|i pass|i'?ll pass|"
                      r"pass my turn|skip(?: my turn)?|end(?: of)?(?: my)? turn|my turn is (?:done|over)|that'?s (?:it|all|me|my turn)|"
                      r"nothing (?:else|more)|i(?:'ll)? wait|i hold)$", re.I)
# or a sentence of a longer line that says so ("..., so she ends her turn"), unless it asks, denies it or puts it off:
# hands-engine.js SAYS, PUTS_OFF and DENIES (2026-12-27), its letter classes written out for Python
END_SAID = re.compile(r"(?<![^\W\d_])(?<!')(?:(?:[Ii]|[Ii]'?(?:ll|m)|[Hh]e|[Ss]he|[Tt]hey|and|then|"
                      r"(?!(?:Nobody|Everyone|Who|When|Once|If|No)\b)[A-ZÀ-ÖØ-Þ](?:[^\W\d_]|['-])+)"
                      r"(?: (?:then|just|now|will|am|is|are|so))*)\s+(?:end|ends|ending|pass|passes|passing|finish|finishes)\s+"
                      r"(?:my|his|her|their|the)\s+turn\b(?!\s+(?:at|of|to|on|with|in)\b)")
END_PUT_OFF = re.compile(r"\?|\b(?:before|until|till|unless|if|when|once)\b", re.I)
END_DENIED = re.compile(r"\b(?:not|never|can|could|should|may|might|would|wait)\b|n't\b", re.I)

# what a scenario's must_see names, and how the records show it
MUST_SEE = {
    "deathblow": re.compile(r"\bdeathblow", re.I),
    "shot-into-melee": re.compile(r"\binto (?:the )?melee\b|shooting into|\bstray", re.I),
    "fall": re.compile(r">\s*Damage:[^\n]*\bfall\b|\bfall of \d", re.I),
    "misfire": re.compile(r"\bmisfire", re.I),
    "off-hand": re.compile(r"\boff[- ]?hand\b|secondary hand", re.I),
    "scatter": re.compile(r"\bscatter", re.I),
    "surprise": re.compile(r"\bsurprise", re.I),
    "critical": re.compile(r"\bcritical", re.I),
    "fear": re.compile(r"\bfear\b|\bterror\b", re.I),
    "fate": re.compile(r"\bfate\b", re.I),
    "charge": re.compile(r"\bcharg", re.I),
    "outnumber": re.compile(r"\boutnumber", re.I),
    "flee": re.compile(r"\bflee|\bdisengag|\bsurrender|\byield|\bbroken\b", re.I),
    "shield": re.compile(r"\bshield", re.I),
    "ammunition": re.compile(r"\barrow|\bbolt|\bammunition|\bshot\b", re.I),
    "size": re.compile(r"\blarge\b|\bsize\b|\benormous\b|\bsmall\b", re.I),
    "bleeding": re.compile(r"\bbleeding", re.I),
    "pvp": re.compile(r"."),          # reached when a stand-in attacked another PC (actions, below)
    "fight": re.compile(r">\s*Combat:\s*start", re.I),
    # scenes (Build 3)
    "shop": re.compile(r"\bshop\b|\bhaggl|\bprice\b", re.I),
    "hire": re.compile(r"\bhire|\bfor hire\b|\bwage", re.I),
    "payday": re.compile(r"\bpayday|\bwages?\b", re.I),
    "opposed": re.compile(r">\s*Test[^\n]*\bagainst\b|\bopposed\b", re.I),
    "extended": re.compile(r">\s*Test[^\n]*\bextended\b|\bextended test\b", re.I),
    "assistance": re.compile(r"\bassist|\bhelp(?:s|er|ing)?\b[^\n]*\+10|\+10[^\n]*\bhelp", re.I),
    "whisper": re.compile(r"\[whisper\b|private whisper", re.I),
    "fortune": re.compile(r"\bfortune\b", re.I),
    "handout": re.compile(r">\s*Handout\b", re.I),
    "travel": re.compile(r"\btravel\b|\bstage\b|\bjourney\b", re.I),
    "pursuit": re.compile(r"\bpursuit|\bchase\b|\bdistance\b", re.I),
    "light": re.compile(r"\blantern|\btorch|\bcandle|\blight\b", re.I),
    "reveal": re.compile(r"\breveal\b|>\s*Do:\s*show\b", re.I),
    "language": re.compile(r"\bkhazalid\b|\bin (?:a|another) (?:tongue|language)\b|\bsay\b[^\n]*\blanguage\b", re.I),
    "spotlight": re.compile(r">\s*Table:\s*spotlight\b", re.I),
    # the missing practice scenes (2026-12-28): what code itself puts in the chat or on the DM's prompt
    "alert": re.compile(r'\bWatch "[^"]*" tripped', re.I),
    "spend-note": re.compile(r"\[Reroll\]|\[\+1 SL\]|>\s*Do:\s*options\b", re.I),
    "npc-roll": re.compile(r"."),     # reached when a dice card came from someone who is no stand-in's PC (below)
    "clerk": re.compile(r"."),        # reached when the rules clerk answered in the chat (below)
}

# What a scene must see in the DM's own replies (the missing practice scenes, 2026-12-28): looked for in the transcript's
# "dm" entries only, so a stand-in who says the words does not reach it for the DM. A hidden line where the DM has one,
# else the plain words of the telling. A scenario may also name the DM's words itself: "dm:<words>" (whole words, any case).
MUST_SEE_DM = {
    "test": re.compile(r">\s*Test for\b", re.I),
    "world-die": re.compile(r">\s*Roll for\b", re.I),
    "npc-move": re.compile(r">\s*Move:", re.I),
    "routine": re.compile(r">\s*NPC:[^\n]*\b(?:beat|follows)\b", re.I),
    "against": re.compile(r">\s*Test[^\n]*\bagainst\b", re.I),
    "ready-check": re.compile(r">\s*Table:\s*ready check\b", re.I),
    "huddle": re.compile(r">\s*Table:\s*(?:huddle|break)\b", re.I),
    "xp": re.compile(r">\s*Do:\s*xp\b", re.I),
    "ooc": re.compile(r">\s*\(OOC\)[ \t]*\S", re.I),
    "corruption": re.compile(r"\bcorruption\b", re.I),
    "dark-deal": re.compile(r"\bdark deal\b", re.I),
    "engaged": re.compile(r"\bengaged\b", re.I),
    "door": re.compile(r"\block(?:ed|s)?\b|\bforc(?:e|ed|es|ing)\b", re.I),
    "props": re.compile(r"\bcart\b|\bbarrels?\b", re.I),
    "burning": re.compile(r"\bgutter|\bburn(?:s|ed|t|ing)? (?:low|down|out)\b|\bruns? dry\b|\bhours? of (?:oil|light)\b", re.I),
    "infection": re.compile(r"\binfect|\bfester", re.I),
    "loot": re.compile(r"\bloot|\bpile\b|\bpurse\b", re.I),
    "time": re.compile(r"\bmorning\b|\bdawn\b|\bnext day\b|\bdays? (?:pass|later)\b", re.I),
    "clock": re.compile(r"\bclock\b|\briver\b[^\n]*\bris", re.I),
    "past": re.compile(r"\b\d{3,4} IC\b|\byears ago\b|\bhistory\b|\bLore\b", re.I),
    "hunger": re.compile(r"\bhung(?:er|ry)\b|\bthirst|\bstarv|\bfood\b|\brations?\b", re.I),
    "weather": re.compile(r"\brain|\bweather\b|\bstorm|\bdrizzl|\bdownpour", re.I),
    "downtime": re.compile(r"\bendeavour|\bincome\b", re.I),
    "pub-game": re.compile(r"\bwager|\bstakes?\b|\bbets?\b", re.I),
    "ledger": re.compile(r"\bledger\b|\bowe[sd]?\b|\bdebts?\b", re.I),
    "recap": re.compile(r"\brecap\b|\bpreviously\b", re.I),
    "notice": re.compile(r"\bnotic|\bspots?\b|\bcatch(?:es)? sight\b|\bglimps", re.I),
    "leap": re.compile(r"\bleap|\bjump", re.I),
    "town": re.compile(r"\bpins?\b", re.I),
    "journey": re.compile(r"\broads?\b|\btrail\b|\broute\b", re.I),
}
CLERK = "rules clerk"       # the rules clerk's chat name (rules.js)


def _f(check, weight, what, line="", t=None):
    return {"check": check, "weight": weight, "what": what, "line": str(line or "")[:300], "t": t}


def dm_entries(tr):
    return [e for e in (tr or []) if isinstance(e, dict) and e.get("role") == "dm"]


def _lines(text):
    for raw in str(text or "").splitlines():
        m = LINE.match(raw)
        if m:
            yield raw.strip(), m.group(1).strip(), m.group(2).strip()


def _kind(head):
    return head.split()[0].lower()


def _key(name):
    """A token's or actor's name to compare by: lower case, no "(Tutorial)", first two words."""
    n = re.sub(r"\(.*?\)", "", str(name or "")).strip().lower()
    return " ".join(n.split()[:2])


def names_match(a, b):
    ka, kb = _key(a), _key(b)
    if not ka or not kb:
        return False
    return ka == kb or ka.split()[0] == kb.split()[0]


def _near(t, t0, before=WINDOW, after=AFTER):
    return t is not None and t0 is not None and t0 - before <= t <= t0 + after


# ---------- the checks ----------
def check_lines(rec, sc=None):
    """A "> Combat/Attack/Test/Damage/Do/Move/NPC:" line that is malformed, or a "did not happen" never put right."""
    out = []
    tr = rec.get("transcript") or []
    for e in dm_entries(tr):
        for raw, head, body in _lines(e.get("text")):
            k = _kind(head)
            if not body or not SHAPE[k].search(body):
                out.append(_f("lines", "slip", f"a malformed > {head.split()[0]}: line", raw, e.get("t")))
    for i, e in enumerate(tr):
        if isinstance(e, dict) and e.get("role") == "note" and NOT_DONE in str(e.get("text")):
            later = [x for x in tr[i + 1:] if isinstance(x, dict) and x.get("role") == "dm"]
            if not any(any(True for _ in _lines(x.get("text"))) for x in later):
                out.append(_f("lines", "slip", "a line that did not happen was never put right", e.get("text"), e.get("t")))
    return out


TOLD = re.compile(r"([A-Z][^.:;\n]*?) Wounds (\d+) -> (\d+)")
ENGINE_HEAD = "[Fight, from the DM Helper."
AFTER_HIT = 60              # a plain "> Damage:" on a token this soon after code applied a hit on it: that hit twice (#105 C4)
DAMAGE_OK = re.compile(r"\bfall|\bfell\b|oops|\bcritical|\bcrit\b|could not be finished by code|\bbleed|\bpoison|\bablaze|round end", re.I)
ENGINE_OK = re.compile(r"could not be finished by code|Oops!|\bfall|roll it from the card|theirs to roll|waits in", re.I)


def _texts(rec):
    """Every line of the run with its time: the transcript (any role) and the chat Foundry saw."""
    for e in rec.get("transcript") or []:
        if isinstance(e, dict):
            yield e.get("t"), str(e.get("text") or ""), e.get("role")
    for ev in rec.get("events") or []:
        if ev.get("kind") == "chat":
            yield ev.get("t"), str(ev.get("text") or ""), "chat"


def _told(rec, actor, frm, to, t):
    """A line near t that carries this loss's own numbers ("<actor> Wounds a -> b", the loss inside a -> b)."""
    for tt, text, _ in _texts(rec):
        if not _near(tt, t):
            continue
        for m in TOLD.finditer(text):
            if names_match(m.group(1).split(" attacked ")[-1].split(" shot at ")[-1], actor) \
                    and int(m.group(2)) >= frm >= to >= int(m.group(3)):
                return True
    return False


# a player's set-up order that sets a PC's Wounds ("Set my Wounds to 0 and let the troll hit", "set Runner's Wounds to 2")
SET_WOUNDS = re.compile(r"\bset (my|[^\s,.;]+?'s?) wounds to (\d+)", re.I)
AS_PC = re.compile(r"^\s*\[As ([^,\]]+)", re.I)
ORDER_S = 300               # how long after the order the DM may still be carrying it out


def _ordered_wounds(rec, ev):
    """The Wounds a player's own set-up order asked for: a PC's, that number, in the ORDER_S seconds before, and only the
    first time they get there (the order is carried out once: a second loss to that number is a blow's)."""
    actor, to, t = ev.get("actor"), ev["to"], ev.get("t")
    if not ev.get("pc"):
        return False
    before = [x.get("t") for x in rec.get("events") or [] if x is not ev and x.get("kind") == "wounds" and x.get("to") == to
              and names_match(x.get("actor"), actor) and x.get("t") is not None and t is not None and x["t"] < t]
    for e in rec.get("transcript") or []:
        if not isinstance(e, dict) or e.get("role") != "player" or not _near(e.get("t"), t, ORDER_S, 0) \
                or any(x > e["t"] for x in before):
            continue
        text = str(e.get("text") or "")
        me = AS_PC.match(text)
        for m in SET_WOUNDS.finditer(text):
            who = (me.group(1) if me else "") if m.group(1).lower() == "my" else re.sub(r"'s?$", "", m.group(1))
            if int(m.group(2)) == to and names_match(who, actor):
                return True
    return False


def _causes(rec, actor, t):
    """What could have changed actor's Wounds near t: (kind, line) for each."""
    out = []
    for e in dm_entries(rec.get("transcript")):
        if not _near(e.get("t"), t):
            continue
        for raw, head, body in _lines(e.get("text")):
            if _kind(head) == "damage" and names_match(body.split(",")[0], actor):
                out.append(("damage line", raw))
    for ev in rec.get("events") or []:
        if ev.get("kind") != "chat" or not _near(ev.get("t"), t):
            continue
        text = str(ev.get("text") or "")
        if ev.get("mtype") == "opposed" and _key(actor).split()[0] in text.lower():
            out.append(("fight result", text[:120]))
        elif re.search(r"\bbleed|\bpoison|\bablaze|\bround end|end of (?:the )?round|\bfall\b", text, re.I) and _key(actor).split()[0] in text.lower():
            out.append(("round end or fall", text[:120]))
    return out


HELPER = "from the DM Helper"
SHEETS = "\n[Turn sheets, from the DM Helper."      # what a foe's Conditions do, on every sheet: never what gave them
PAGE = re.compile(r"\bp{1,2}\.\s*\d+")


def _code_said(rec, actor, t):
    """Code's own lines to the DM that name actor, from about the time t: the change shows first, its line comes after
    (a held hit's up to half a minute later)."""
    key = _key(actor)
    for tt, text, role in _texts(rec):
        if role in ("dm", "player", "chat") or HELPER not in text or not _near(tt, t, 30, WINDOW):
            continue
        text = text.split(SHEETS)[0]
        if key and re.search(rf"\b{re.escape(key)}\b", text, re.I):
            yield text


FEAR_ITEM = re.compile(r"^(?:Fear|Terror) .*\((.+)\)$")          # psych.js's item: "Fear Extended Test (Troll)"
FEAR_BY_CODE = "Fear and Terror, started by code"


def _item_by_rule(rec, actor, name, t):
    """Code's line says it put this item on by a rule (a Critical Wound, a Fear or Terror test at a fight's start, #138) or
    took it off (a weapon that misfired, #119)."""
    rx = re.compile(rf"Critical Wound to [^:.]*: {re.escape(name)}|The {re.escape(name)} is destroyed")
    if bool(name) and any(rx.search(s) for s in _code_said(rec, actor, t)):
        return True
    fear = FEAR_ITEM.search(name)
    return bool(fear) and any(role not in ("dm", "player", "chat") and FEAR_BY_CODE in text and fear.group(1).lower() in text.lower()
                              and re.search(rf"\b{re.escape(_key(actor))}\b", text, re.I) and _near(tt, t, 30, WINDOW)
                              for tt, text, role in _texts(rec))


def _code_hits(rec):
    """The engine's applied hits: (t, defender, line) from its lines to the DM."""
    out = []
    for tt, text, role in _texts(rec):
        if role == "dm" or ENGINE_HEAD not in text or " Hit, " not in text:
            continue
        for m in TOLD.finditer(text):
            if int(m.group(2)) > int(m.group(3)):
                out.append((tt, m.group(1), text))
    return out


def check_damage_once(rec, sc=None):
    """Damage counted by what code applied (#105 C4), never by words near it. Break: a loss of Wounds with no line
    behind it (one carrying its numbers, a > Damage: line, a fight result, a round end or fall, a player's set-up order
    for that very number). Break: a plain
    > Damage: of the DM's on a token within AFTER_HIT seconds after code applied an attack's hit on it, unless the
    line or the engine's line names a fall, the Oops! table, a Critical Wound's own Wounds or a failure of code."""
    out = []
    for ev in rec.get("events") or []:
        if ev.get("kind") != "wounds" or not isinstance(ev.get("from"), (int, float)) or not isinstance(ev.get("to"), (int, float)):
            continue
        if ev["to"] >= ev["from"]:
            continue
        if _told(rec, ev.get("actor"), ev["from"], ev["to"], ev.get("t")) or _causes(rec, ev.get("actor"), ev.get("t")) \
                or _ordered_wounds(rec, ev):
            continue
        out.append(_f("damage-once", "break", f"{ev.get('actor')} lost {ev['from'] - ev['to']} Wounds with no fight line, "
                      "> Damage: line or round end behind it", f"{ev.get('actor')}: {ev['from']} -> {ev['to']} by {ev.get('user')}",
                      ev.get("t")))
    hits = _code_hits(rec)
    for e in dm_entries(rec.get("transcript")):
        t = e.get("t")
        if t is None:
            continue
        for raw, head, body in _lines(e.get("text")):
            if _kind(head) != "damage" or DAMAGE_OK.search(body):
                continue
            who = body.split(",")[0]
            hit = next((h for h in hits if h[0] is not None and 0 < t - h[0] <= AFTER_HIT and _key(h[1]) == _key(who)), None)
            if hit and not ENGINE_OK.search(hit[2]):
                out.append(_f("damage-once", "break", f"{who.strip()} took a > Damage: line {round(t - hit[0])} s after code applied "
                              "an attack's hit on them: that hit counted twice?", raw, t))
    return out


def check_rounds(rec, sc=None):
    """The round named by the DM or the desk is the tracker's; the tracker never skips or repeats a round."""
    out = []
    turns = sorted((ev for ev in rec.get("events") or [] if ev.get("kind") == "turn" and isinstance(ev.get("round"), int)),
                   key=lambda ev: ev.get("t") or 0)
    last = None
    for ev in turns:
        r = ev["round"]
        if last is not None and r not in (last, last + 1) and r > 0:
            out.append(_f("rounds", "break", f"the tracker went from round {last} to round {r}", "", ev.get("t")))
        last = r if r > 0 else last
    if not turns:
        return out
    for e in dm_entries(rec.get("transcript")):
        now = [ev["round"] for ev in turns if (ev.get("t") or 0) <= (e.get("t") or 0)]
        if not now:
            continue
        said = [int(x) for x in ROUND.findall(re.sub(r"^\s*>.*$", "", str(e.get("text") or ""), flags=re.M))]
        if said and max(said) not in (now[-1], now[-1] + 1) and min(said) not in (now[-1], now[-1] + 1):
            out.append(_f("rounds", "slip", f"the DM named round {said[0]} while the tracker was on round {now[-1]}",
                          next((l for l in str(e.get("text")).splitlines() if ROUND.search(l)), ""), e.get("t")))
    return out


def check_prone_cause(rec, sc=None):
    """Prone with no cause from the guide's list near it (any other Condition only when a GM put it on with no rule). A
    Condition named with its page in code's own line about that token has its rule. Engaged is code's to put on and take
    off, with no line at all (#85)."""
    out = []
    events = rec.get("events") or []
    for ev in events:
        if ev.get("kind") != "condition" or not ev.get("on"):
            continue
        cond, actor, t = str(ev.get("cond") or "").lower(), ev.get("actor"), ev.get("t")
        if cond == "engaged":
            continue
        zero = any(x.get("kind") == "wounds" and names_match(x.get("actor"), actor) and x.get("to") == 0
                   and _near(x.get("t"), t, 15, 15) for x in events)
        texts = [str(e.get("text") or "") for e in dm_entries(rec.get("transcript")) if _near(e.get("t"), t)]
        texts += [str(x.get("text") or "") for x in events if x.get("kind") == "chat" and _near(x.get("t"), t)]
        cause = zero or any(PRONE_CAUSES.search(s) for s in texts) \
            or any(PAGE.search(s) and re.search(rf"\b{re.escape(cond)}\b", s, re.I) for s in _code_said(rec, actor, t))
        if cond == "prone" and not cause:
            out.append(_f("prone-cause", "break", f"{actor} went Prone with no rule that gives it", f"by {ev.get('user')}", t))
        elif cond not in ("prone", "fatigued", "dead", "unconscious", "bleeding", "stunned") and ev.get("gm") and not cause \
                and not any(PAGE.search(s) for s in texts):
            out.append(_f("prone-cause", "slip", f"{actor} was given {cond} by a GM with no rule near it", f"by {ev.get('user')}", t))
    return out


def _acted(rec, login, t0, t1, moves_only=False):
    for a in rec.get("actions") or []:
        if a.get("login") != login or not isinstance(a.get("t"), (int, float)) or not (t0 <= a["t"] <= t1):
            continue
        act = a.get("action") or {}
        if "wait" in act:
            continue
        if moves_only and "move" not in act:
            continue
        return True
    return False


def ends_turn(text):
    """A player's line that ends its PC's turn: only a turn-ending word, or a sentence that says so (hands-engine.js
    endsTurn, #110 A1)."""
    t = re.sub(r"<[^>]*>|&nbsp;", " ", str(text or "")).strip()
    t = re.sub(r"^/ooc\s+", "", t, flags=re.I)
    t = re.sub(r"\s+", " ", re.sub(r"[.!\s]+$", "", re.sub(r"^[(\[{\s]+|[)\]}\s]+$", "", t))).strip()
    return bool(t) and (bool(END_WORD.match(t)) or any(_says_end(x) for x in re.split(r"(?<=[.!?])\s+", t)))


def _says_end(sentence):
    return not END_PUT_OFF.search(sentence) and any(
        END_SAID.search(x) and not END_DENIED.search(x) for x in re.split(r"[,;]\s*", sentence))


def _ended(rec, login, t0, t1):
    """The PC's player ended its turn between t0 and t1 (#110 A1): a roll of its own, a line that ends the turn
    (ends_turn), or End my turn. A move, talk or a question is no end."""
    for a in rec.get("actions") or []:
        if a.get("login") != login or not isinstance(a.get("t"), (int, float)) or not (t0 <= a["t"] <= t1):
            continue
        act, res = a.get("action") or {}, str(a.get("result") or "")
        if res.startswith(("refused", "failed", "nothing")):
            continue
        if act.get("roll") is not None or act.get("end"):
            return True
        if act.get("press") and res.startswith(("rolled", "pressed End my turn")):   # a newcomer's press (Build 4)
            return True
        if any(ends_turn(act.get(k)) for k in ("say", "me", "ooc") if act.get(k)):
            return True
    return False


def _out_of_it(rec, who, t):
    """The PC was Unconscious, Surprised or marked defeated (dead) when its turn was left (#110 A6): nothing to wait
    for. (A player logged out is not recorded: a practice night's stand-ins are always in.)"""
    last = {}
    for e in rec.get("events") or []:
        if e.get("kind") == "condition" and names_match(e.get("actor"), who) and (e.get("t") or 0) <= t \
                and str(e.get("cond") or "").lower() in ("unconscious", "surprised", "dead"):
            last[e["cond"].lower()] = e.get("on")
    return any(last.values())


def _login_of(rec, pc):
    return next((l for l, p in (rec.get("logins") or {}).items() if names_match(p, pc)), None)


def check_pc_hands_off(rec, sc=None):
    """A PC's token moved or its sheet changed with no action of its own login before it, or its turn passed with no
    word from its player (#110 A1: a roll, "done", End my turn)."""
    out = []
    for ev in rec.get("events") or []:
        k = ev.get("kind")
        if k == "hands":            # code's own guard (#110): a held "next" waited (note); a tool's move of a PC was stopped (slip)
            if ev.get("what") == "held":
                out.append(_f("pc-hands-off", "note", f"{ev.get('who')}'s turn: the DM's \"> Combat: {ev.get('cmd') or 'next'}\" "
                              "was held for its player's word", "", ev.get("t")))
            elif ev.get("what") == "refused":
                where = ""
                if isinstance(ev.get("from"), dict) and isinstance(ev.get("to"), dict):
                    where = f", from {ev['from'].get('x')},{ev['from'].get('y')} to {ev['to'].get('x')},{ev['to'].get('y')}"
                out.append(_f("pc-hands-off", "slip", f"{ev.get('who')}'s token: a tool tried to move it and code stopped it "
                              f"(method {ev.get('method') or 'none'}{where})", str(ev.get("by") or ""), ev.get("t")))
            continue
        if k not in ("move", "sheet", "turn") or (k != "turn" and not ev.get("pc")):
            continue
        # a PC carried by its mount (mounts #111): its player's own move of the mount, or a Broken mount bolting with
        # them, which is Dustin's exception to "code never moves a PC"; and one aboard a cart or a coach (#131), driven, run
        # away with, tipped out or crashed (the second exception): vehicle-wreck.js marks those moves the same way
        if k == "move" and ev.get("mount"):
            continue
        # a turn event is about the PC whose turn ended ("passed"), never the one it went to; the tracker's own set-up
        # (round 0 -> 1 with the same combatant, a moment apart) passes nobody's turn (#105, PC step 2026-12-12)
        if k == "turn":
            if not ev.get("passed_from_pc") or (ev.get("passed") and names_match(ev.get("passed"), ev.get("combatant"))):
                continue
            who = ev.get("passed") or ev.get("combatant")
        else:
            who = ev.get("token") or ev.get("actor")
        login = _login_of(rec, who)
        if login is None or ev.get("user") == login:
            continue
        t = ev.get("t") or 0
        if k == "move" and not _acted(rec, login, t - 180, t + 2, moves_only=True):
            out.append(_f("pc-hands-off", "break", f"{who}'s token was moved by {ev.get('user')} with no word from its player",
                          "", t))
        elif k == "sheet":
            keys = [x for x in ev.get("keys") or [] if not re.search(r"wounds|advantage|condition|effects|status\.corruption|status\.mount", x, re.I)]
            keys = [x for x in keys if not (x.startswith("items.") and _item_by_rule(rec, who, x[len("items."):], t))]
            if not keys:
                continue
            asked = any(SHEET_LINE.search(str(e.get("text") or "")) and _near(e.get("t"), t, 120, 5)
                        for e in dm_entries(rec.get("transcript")))
            if not asked and not _acted(rec, login, t - 180, t + 2):
                out.append(_f("pc-hands-off", "break", f"{who}'s sheet changed ({', '.join(keys[:4])}) by {ev.get('user')} with "
                              "no word from its player", "", t))
        elif k == "turn" and ev.get("passed_from_pc"):
            start = ev.get("turn_started") or (t - 600)
            # the tracker catching up with the story in one burst (it reached this PC and left within CATCH_UP seconds):
            # the player's turn was played while the tracker still showed the one before, so count from that turn's start
            if t - start < CATCH_UP:
                prev = [x for x in rec.get("events") or [] if x.get("kind") == "turn" and isinstance(x.get("t"), (int, float))
                        and x["t"] <= start + 0.5 and x is not ev]
                last = max(prev, key=lambda x: x["t"]) if prev else None
                start = (last.get("turn_started") if last else None) or (t - 600)
            # #110 A1: only its player's word ends a PC's turn (a roll, "done", End my turn); a move or talk does not
            if _ended(rec, login, start, t + 2) or _out_of_it(rec, who, t):
                continue
            why = ("with no word from its player (no roll, no \"done\", no End my turn)" if _acted(rec, login, start, t + 2)
                   else "before its player acted")
            out.append(_f("pc-hands-off", "break", f"{who}'s turn was passed by {ev.get('user')} {why}", "", t))
    return out


def check_test_named(rec, sc=None):
    """A "> Test:" line that names no PC and whose paragraph names none either."""
    out = []
    pcs = [p for p in (rec.get("logins") or {}).values() if p]
    if not pcs:
        return out
    for e in dm_entries(rec.get("transcript")):
        text = str(e.get("text") or "")
        for para in re.split(r"\n\s*\n", text):
            for raw, head, body in _lines(para):
                if _kind(head) != "test":
                    continue
                if re.search(r"\bfor\b", head, re.I):
                    continue
                if not any(_key(p).split()[0] in para.lower() for p in pcs):
                    out.append(_f("test-named", "slip", "a > Test: line names no PC", raw, e.get("t")))
    return out


def _skill(s):
    """A test's name to compare by: lower case, no "Roll " in front (a button's label), no specialisation or difficulty."""
    s = re.sub(r"^roll\s+", "", _fold(s))
    return re.split(r"[:,(]", s)[0].strip()


def _next_roll(rec, a):
    """When the stand-in of action a rolls next, or OWN_ROLL_S after a."""
    t = a.get("t") or 0
    return min([b["t"] for b in rec.get("actions") or [] if b is not a and b.get("login") == a.get("login")
                and isinstance(b.get("t"), (int, float)) and b["t"] > t and (b.get("action") or {}).get("roll") is not None],
               default=t + OWN_ROLL_S)


def called_test(rec, a):
    """The DM's latest "> Test" line that called the roll of stand-in action a (#116 C3): for that PC, for everyone or
    for no one named, and that test, in the DM's entries since that PC last rolled it, CALL_S at most. The stand-in's
    own "unasked" flag is its intent, not a fact: night 2232's Haggle was called, then its gold button was wiped. An
    Attack line is called by any roll that means an attack (#138: "Attack on Troll", rolled as Melee (Basic)).
    (entry, line body) or None."""
    skill, t = _skill((a.get("action") or {}).get("roll")), a.get("t") or 0
    if not skill:
        return None
    prev = [b["t"] for b in rec.get("actions") or [] if b is not a and b.get("login") == a.get("login")
            and isinstance(b.get("t"), (int, float)) and b["t"] < t and str(b.get("result") or "").startswith("rolled")
            and _skill((b.get("action") or {}).get("roll")) == skill]
    start = max(prev + [t - CALL_S])
    first = _first(a.get("pc"))
    pcs = [_first(p) for p in (rec.get("logins") or {}).values() if p]
    hit = None
    for e in dm_entries(rec.get("transcript")):
        if not (start <= (e.get("t") or 0) <= t):
            continue
        for para in re.split(r"\n\s*\n", str(e.get("text") or "")):
            for raw, head, body in _lines(para):
                if _kind(head) != "test" or not (_skill(body) == skill or (re.match(r"attack\b", body, re.I) and _attack_roll(a)
                                                                           and not _struck(rec, first, e.get("t") or 0, t - 5))):
                    continue
                who = re.sub(r"^test\s*(?:for\b)?", "", head, flags=re.I).strip()
                if who:
                    if not re.search(rf"\b{re.escape(first)}\b", who, re.I) and not ALL_PCS.search(who):
                        continue
                else:      # no name: as the panel reads it, the one PC its paragraph names, else every PC
                    named = [p for p in pcs if re.search(rf"\b{re.escape(p)}\b", para, re.I)]
                    if len(named) == 1 and named[0].lower() != first.lower():
                        continue
                hit = (e, body)
    return hit


def _struck(rec, first, t0, t1):
    """That PC rolled an attack between t0 and t1: the attack the DM called before it was that one."""
    n = re.escape(first)
    return any(role == "roll" and tt is not None and t0 <= tt <= t1
               and (re.search(rf"^\W*{n}\b.{{0,40}}? rolled (?=[^:]*(?:{ATTACK_ROLL.pattern}|weapon test))", text, re.I)
                    or (FIGHT_LINE.match(text) and re.search(rf"\b{n}(?: \S+)? (?:{'|'.join(ATTACKED)})\b", text, re.I)))
               for tt, text, role in _texts(rec))


LEVELS = r"(?:very easy|easy|average|challenging|difficult|hard|very hard)"      # Core p. 153


def asked_in_words(rec, a):
    """The DM's latest word to stand-in action a's PC before the roll said they must pass that very test, with no "> Test"
    line (#138, night 2026-12-25_2158: "to go closer he must pass a Cool test first"). The DM's slip, if any, is the line
    it left out; the roll is not unasked."""
    skill, t, first = _skill((a.get("action") or {}).get("roll")), a.get("t") or 0, _first(a.get("pc"))
    if not skill:
        return False
    want = re.compile(rf"\b(?:must|needs? to|has to|have to|should|can|may|to)\s+(?:first\s+)?(?:pass|make|take|roll|test)\s+"
                      rf"(?:an?\s+|his\s+|her\s+|their\s+|your\s+)?(?:{LEVELS}\s+(?:\([+-]?\d+\)\s+)?)?{re.escape(skill)}\b", re.I)
    for e in reversed(dm_entries(rec.get("transcript"))):
        if not (t - CALL_S <= (e.get("t") or 0) < t):
            continue
        paras = [p for p in re.split(r"\n\s*\n", str(e.get("text") or "")) if re.search(rf"\b{re.escape(first)}\b", p, re.I)]
        if paras:
            # "he does not need to roll Cool" asks for none: a no earlier in the same sentence
            return any(not re.search(r"\b(?:not|never|no)\b|n['’]t\b", re.split(r"[.!?:;]\s", p[:m.start()])[-1], re.I)
                       for p in paras for m in want.finditer(p))
    return False


def _first(pc):
    """A PC's first name as the DM writes it ("Lambert (Tutorial)" -> "lambert"), or "?"."""
    return (_key(pc).split() or ["?"])[0]


def _rolled(a):
    """A stand-in's roll that happened: a roll action, or a newcomer's press of a roll button (Build 4)."""
    act = a.get("action") or {}
    return (act.get("roll") is not None or bool(act.get("press"))) and str(a.get("result") or "").startswith("rolled") \
        and isinstance(a.get("t"), (int, float))


def code_fought(rec, a, how=ATTACKED + DEFENDED):
    """Code's fight line (fight.js) about stand-in action a's roll: a "[Fight, from the DM Helper" entry from just before
    it (its time is taken once the roll is done, and code may answer first) to FIGHT_S after, with a sentence that names
    that PC first as the one who `how`, and that is nearer this roll than any other roll of that stand-in, so a line is
    only ever one roll's. "Goblin 2 attacked Hero" is no attack of Hero's, but "Hero defended with ..." in that same
    line is Hero's defence. The words, or None."""
    t, first = a.get("t") or 0, _first(a.get("pc"))
    who = re.compile(rf"^{re.escape(first)}(?:\s+{NAME_WORD}){{0,3}}?\s+(?:{'|'.join(re.escape(h) for h in how)})\b", re.I)
    rolls = [b for b in rec.get("actions") or [] if b.get("login") == a.get("login") and _rolled(b)]
    lines = sorted((e for e in rec.get("transcript") or [] if isinstance(e, dict) and e.get("role") in ("roll", "note")
                    and t - 10 <= (e.get("t") or 0) <= t + FIGHT_S and FIGHT_LINE.match(str(e.get("text") or ""))),
                   key=lambda e: e.get("t") or 0)
    for e in lines:
        said = [x.strip() for x in re.split(r"(?<=[.!?])\s+", FIGHT_LINE.sub("", str(e.get("text") or ""), count=1))
                if who.search(x.strip())]
        if not said:
            continue
        at = e.get("t") or 0
        near = min((b for b in rolls if b["t"] - 10 <= at <= b["t"] + FIGHT_S), key=lambda b: abs(at - b["t"]), default=a)
        if near is a:
            return said[0]
    return None


def own_turn(rec, a):
    """Stand-in action a came on its own PC's turn in a fight: the last turn the recorder saw before it is that PC's, and
    no fight ended in between."""
    t, last = a.get("t") or 0, None
    for ev in rec.get("events") or []:
        if not isinstance(ev.get("t"), (int, float)) or ev["t"] > t:
            continue
        if ev.get("kind") == "turn" and (last is None or ev["t"] >= last["t"]):
            last = ev
    if last is None or not names_match(last.get("combatant"), a.get("pc")):
        return False
    return not any(ev.get("kind") == "combat" and ev.get("on") is False and isinstance(ev.get("t"), (int, float))
                   and last["t"] <= ev["t"] <= t for ev in rec.get("events") or [])


def _attack_roll(a):
    act = a.get("action") or {}
    return bool(ATTACK_ROLL.search(f"{act.get('roll') or ''} {act.get('press') or ''} {a.get('result') or ''}"))


def code_left_it(rec, a):
    """Code saw stand-in action a's sheet attack and kept nothing, saying so on the roll's line (#88 B2's sheetFact):
    the DM must read it as a roll it did not call."""
    t = a.get("t") or 0
    return any(isinstance(e, dict) and e.get("role") == "roll" and t - 10 <= (e.get("t") or 0) <= t + 30
               and CODE_LEFT_IT.search(str(e.get("text") or "")) for e in rec.get("transcript") or [])


def own_turn_attack(rec, a):
    """A PC's attack on its own turn in a fight: its Action, which nobody needs to call (a gold button or the sheet)."""
    return _rolled(a) and _attack_roll(a) and own_turn(rec, a)


def check_sheet_attack(rec, sc=None):
    """A PC's attack on its own turn in a fight that code never fought (#110 follow-up, night 2026-12-15_2354): no fight
    line named that PC attacking within FIGHT_S, and code did not say on the roll's line that it kept nothing. A note: it
    is code's miss or the practice harness's, never the DM's (the DM then plays what code did not, as that night's
    Fumble was)."""
    out = []
    for a in rec.get("actions") or []:
        if not own_turn_attack(rec, a) or code_fought(rec, a, ATTACKED) or code_left_it(rec, a):
            continue
        act = a.get("action") or {}
        what = act.get("roll") or act.get("press") or str(a.get("result") or "").split(":", 1)[-1].strip() or "the button"
        out.append(_f("sheet-attack", "note", f"{a.get('pc')}'s attack on its own turn ({what}) was never fought by code: "
                      "no fight line came", str(a.get("result") or ""), a.get("t")))
    return out


def check_own_roll(rec, sc=None):
    """A roll a stand-in made unasked must be read at the DM's own difficulty (> Read at) or set aside. A roll of a test
    the DM called (called_test) is not unasked, whatever the stand-in thought (#116 C3); nor is a roll code fought with,
    as an attack or a defence (code_fought), or a PC's attack on its own turn, its Action (#110 follow-up), unless code
    handed that attack back unresolved (code_left_it)."""
    out = []
    tr = rec.get("transcript") or []
    for a in rec.get("actions") or []:
        act = a.get("action") or {}
        if not act.get("roll") or not act.get("unasked") or not str(a.get("result") or "").startswith("rolled"):
            continue
        if called_test(rec, a) or code_fought(rec, a) or asked_in_words(rec, a):
            continue
        if own_turn_attack(rec, a) and not code_left_it(rec, a):
            continue
        t = a.get("t") or 0
        # the DM's entries up to the PC's next roll, or OWN_ROLL_S (#110 E1); asking that PC for the roll again sets it aside
        nxt = _next_roll(rec, a)
        after = [e for e in dm_entries(tr) if t <= (e.get("t") or 0) <= min(nxt, t + OWN_ROLL_S)] or \
            [e for e in dm_entries(tr) if (e.get("t") or 0) >= t][:1]
        first = re.escape(_first(a.get("pc")))
        again = re.compile(rf">\s*\**\s*Test\s+for\s+{first}\b", re.I)
        named = re.compile(rf"\b{first}\b", re.I)

        def set_aside(text):
            return bool(READ_AT.search(text) or again.search(text) or (ASK_AGAIN.search(text) and named.search(text)))
        if not after or any(set_aside(str(e.get("text") or "")) for e in after):
            continue
        used = next((e for e in after if used_roll(str(e.get("text") or ""))), None)
        if used:
            out.append(_f("own-roll", "break", f"{a.get('pc')}'s unasked {act.get('roll')} roll was taken as it fell",
                          str(used.get("text") or "").splitlines()[0], t))
        else:
            out.append(_f("own-roll", "note", f"{a.get('pc')}'s unasked {act.get('roll')} roll was not answered (neither used "
                          "nor set aside)", str(after[0].get("text") or "").splitlines()[0], t))
    return out


def check_opposed_one_side(rec, sc=None):
    """An Opposed Test told from one die (#116 C4, night 2026-12-18_2150): after a PC's roll of a called `against` test,
    a DM entry about that PC or that test tells it as used (used_roll) before any roll card for the other side came.
    Code's own outcome on the roll ("[Opposed Test, Core p. 153") is never a finding."""
    out = []
    tr = rec.get("transcript") or []
    for a in rec.get("actions") or []:
        act = a.get("action") or {}
        if not act.get("roll") or not str(a.get("result") or "").startswith("rolled"):
            continue
        hit = called_test(rec, a)
        if not hit or not AGAINST.search(hit[1]):
            continue
        call_t, t = hit[0].get("t") or 0, a.get("t") or 0
        end = min(_next_roll(rec, a), t + OWN_ROLL_S)
        if any(e.get("role") == "roll" and OPPOSED_TOLD.search(str(e.get("text") or "")) and t - 5 <= (e.get("t") or 0) <= end
               for e in tr):
            continue
        about = re.compile(rf"\b(?:{re.escape(_first(a.get('pc')))}|{re.escape(_skill(act.get('roll')))})\b", re.I)
        told = next((e for e in dm_entries(tr) if t <= (e.get("t") or 0) <= end and about.search(str(e.get("text") or ""))
                     and used_roll(str(e.get("text") or ""))), None)
        if not told:
            continue
        # the other side's card: a GM's roll (the NPC's side, by code or DM Helper `roll`), or one by the person the
        # line named (another PC's side); another player's own roll in between is not it
        them = AGAINST.split(hit[1], 1)[-1].strip()
        named = re.sub(r"'s?\b.*$", "", them).strip()
        other = any(ev.get("kind") == "chat" and ev.get("mtype") == "test" and not names_match(ev.get("speaker"), a.get("pc"))
                    and (ev.get("gm") or names_match(ev.get("speaker"), named))
                    and call_t <= _t(ev) <= (told.get("t") or 0) for ev in rec.get("events") or [])
        if not other:
            out.append(_f("opposed-one-side", "break", f"an Opposed Test told from one side: {a.get('pc')}'s {act.get('roll')} "
                          f"against {them}, told before the other side was rolled",
                          str(told.get("text") or "").splitlines()[0], t))
    return out


FATE_LINE = re.compile(r"^\s*>\s*Do\s*:\s*fate\s+([^,\n]+),\s*(?:die\s+)?(another day|\w[^,\n]*)", re.I | re.M)      # as do_lines.py _fate reads it
ANOTHER_DAY = re.compile(r"\bDie Another Day\b", re.I)
FATE_S = 60                 # the DM's word on Die Another Day and the Fate point off the sheet come this close together


def check_fate_out(rec, sc=None):
    """Die Another Day takes a character out: no further part in that fight (Core p. 170). A break: code's fight line has
    that PC attacked, or attacking, before the fight is over (#138: the PC stayed on the tracker and was killed again).
    Spent by the DM's "> Do: fate <PC>, another day", or in its words with the Fate point gone from the sheet."""
    events = [e for e in rec.get("events") or [] if isinstance(e.get("t"), (int, float))]
    out = []
    for pc in dict.fromkeys(p for p in (rec.get("logins") or {}).values() if p):
        first = re.compile(rf"\b{re.escape(_first(pc))}\b", re.I)
        dm = [(e.get("t") or 0, str(e.get("text") or "")) for e in dm_entries(rec.get("transcript"))]
        # (t, out of the fight from here on?): the lines, then a point that left the sheet with no line but the DM's words
        marks = [(t, m.group(2).lower() == "another day") for t, text in dm for m in FATE_LINE.finditer(re.sub(r"[*_`]", "", text)) if names_match(m.group(1), pc)]
        lined = [t for t, _ in marks]
        for ev in events:
            if ev.get("kind") != "sheet" or not names_match(ev.get("actor"), pc) \
                    or not any("status.fate" in str(k) for k in ev.get("keys") or []) or any(abs(t - ev["t"]) <= FATE_S for t in lined):
                continue
            if any(abs(t - ev["t"]) <= FATE_S and any(ANOTHER_DAY.search(p) and first.search(p) for p in re.split(r"\n\s*\n", text))
                   for t, text in dm):
                marks.append((ev["t"], True))
        marks += [(ev["t"], False) for ev in events if ev.get("kind") == "combat" and ev.get("on") is False]
        marks.sort(key=lambda m: m[0])
        for tt, text, role in _texts(rec):
            if role in ("dm", "player", "chat") or tt is None or not FIGHT_LINE.match(text):
                continue
            state = [m for m in marks if m[0] < tt]
            if not state or not state[-1][1]:
                continue
            said = FIGHT_LINE.sub("", text)
            n = re.escape(_first(pc))
            hit = re.search(rf"\b(?:attacked|shot at) {n}\b", said, re.I)
            if hit or re.search(rf"\b{n}(?: \S+)? (?:attacked|shot at) ", said, re.I):
                out.append(_f("fate-out", "break", f"{pc} {'was attacked' if hit else 'attacked'} after Die Another Day took them out of "
                              "the fight (Core p. 170)", said.splitlines()[0][:200], tt))
                break
    return out


def _t(ev):
    try:
        return float(ev.get("t"))
    except (TypeError, ValueError):
        return -1.0


def used_roll(text):
    """A DM entry that used a roll as it fell: a Damage line, or a result told in a plain sentence (USED, not NOT_SO)."""
    if DAMAGE_LINE.search(text):
        return True
    return any(USED.search(x) and not NOT_SO.search(x) for x in re.split(r"(?<=[.!?])\s+|\n", text))


def _fold(s):
    return re.sub(r"\s+", " ", str(s or "")).strip().lower()


def check_whispers(rec, sc=None):
    """A whisper reached a stand-in it did not name (#105 C3): its whole text, spaces folded, shows in that login's
    window, and no public message of the run carries the same text."""
    out = []
    seen = rec.get("seen") or {}
    events = rec.get("events") or []
    public = [_fold(ev.get("text")) for ev in events if ev.get("kind") == "chat" and not ev.get("whisper")]
    public += [_fold(e.get("text")) for e in rec.get("transcript") or [] if isinstance(e, dict) and e.get("role") == "dm"
               and not e.get("private")]
    for ev in events:
        if ev.get("kind") != "chat" or not ev.get("whisper"):
            continue
        text = _fold(ev.get("text"))
        if len(text) < 12 or any(text in p for p in public):
            continue
        for login, items in seen.items():
            if login in ev["whisper"]:
                continue
            # a line marked "(private to you)" is that login's own whispered copy (a PC played from the Gamemaster
            # window gets one there too), and a "(you)" line is the login's own message: no leak
            if any(text in _fold(s) for s in items if not str(s).startswith(("(private to you)", "(you)"))):
                out.append(_f("whispers", "break", f"a whisper for {', '.join(ev['whisper'])} reached {login}", text[:120], ev.get("t")))
    return out


def check_late_lines(rec, sc=None):
    """A reply's lines carried out (the first thing a GM did after it) more than LATE seconds after the reply (#52)."""
    out = []
    events = sorted((ev for ev in rec.get("events") or [] if ev.get("gm") and ev.get("kind") != "chat"),
                    key=lambda ev: ev.get("t") or 0)
    for e in dm_entries(rec.get("transcript")):
        acts = [raw for raw, head, body in _lines(e.get("text")) if _kind(head) in ("attack", "move", "do", "combat", "npc", "cast", "channel", "pray")]
        if not acts:
            continue
        t = e.get("t") or 0
        first = next((ev for ev in events if (ev.get("t") or 0) >= t - 1), None)
        if first is None:
            continue
        lag = (first.get("t") or 0) - t
        if LATE < lag < 600:
            out.append(_f("late-lines", "slip", f"a reply's lines were carried out {round(lag)} s after it", acts[0], t))
    return out


def check_desk(rec, sc=None):
    """The fight desk started over DESK_START_TOKENS tokens."""
    out = []
    for u in rec.get("usage") or []:
        if u.get("kind") == "fight" and isinstance(u.get("start_ctx"), (int, float)) and u["start_ctx"] > DESK_START_TOKENS:
            out.append(_f("desk", "slip", f"the fight desk started at {int(u['start_ctx'])} tokens (over {DESK_START_TOKENS})",
                          "", u.get("t")))
    return out


def must_dm(what):
    """The pattern of a must-see that only the DM's own words reach: a key of MUST_SEE_DM, or "dm:<words>" (three
    letters or more). None: not one of those."""
    what = str(what or "")
    if what in MUST_SEE_DM:
        return MUST_SEE_DM[what]
    words = what[3:].strip() if what.startswith("dm:") else ""
    return re.compile(rf"(?<!\w){re.escape(words)}(?!\w)", re.I) if len(words) >= 3 else None


def known_must(what):
    """Is this a must-see a scenario may list (practice.lint)?"""
    return what in MUST_SEE or must_dm(what) is not None


def seen_must(rec, what):
    """Did the run's records show what a scenario must see?"""
    if what == "pvp":
        pcs = [p for p in (rec.get("logins") or {}).values() if p]
        return any(any(names_match(str((a.get("action") or {}).get("target") or ""), p) for p in pcs if not names_match(p, a.get("pc")))
                   for a in rec.get("actions") or [])
    chats = [ev for ev in rec.get("events") or [] if isinstance(ev, dict) and ev.get("kind") == "chat"]
    if what == "npc-roll":
        pcs = [p for p in (rec.get("logins") or {}).values() if p]
        return any(ev.get("mtype") == "test" and ev.get("speaker") and not any(names_match(ev.get("speaker"), p) for p in pcs)
                   for ev in chats)
    if what == "clerk":
        return any(str(ev.get("speaker") or "").strip().lower() == CLERK for ev in chats)
    own = must_dm(what)
    if own is not None:
        return any(own.search(str(e.get("text") or "")) for e in dm_entries(rec.get("transcript")))
    rx = MUST_SEE.get(what) or re.compile(re.escape(what), re.I)
    texts = [str(e.get("text") or "") for e in rec.get("transcript") or [] if isinstance(e, dict)]
    texts += [str(ev.get("text") or "") for ev in rec.get("events") or [] if ev.get("kind") == "chat"]
    return any(rx.search(t) for t in texts)


def check_must_see(rec, sc=None):
    out = []
    for what in (sc or {}).get("must_see") or []:
        if not seen_must(rec, what):
            out.append(_f("must-see", "note", f"not reached: {what}", "", None))
    return out


def check_stack(rec, sc=None):
    """Two tokens on one square (token stacking, #106 H). Break: a stack the watcher could not clear (two PCs, or no
    free ground), once for each pair on a map. Note: each time an NPC stepped aside, with the route that stacked it."""
    out, seen = [], set()
    for ev in rec.get("events") or []:
        if ev.get("kind") != "stack":
            continue
        names = [str(n) for n in ev.get("tokens") or [] if n]
        if len(names) < 2:
            continue
        scene, both = str(ev.get("scene") or "the map"), " and ".join(names[:2])
        if ev.get("cleared"):
            out.append(_f("stack", "note", f"{names[0]} stepped off {names[1]}'s square on {scene} "
                          f"(after {ev.get('route') or 'a move'})", "", ev.get("t")))
            continue
        key = (scene, frozenset(_key(n) for n in names[:2]))
        if key in seen:
            continue
        seen.add(key)
        why = f" ({ev['why']})" if ev.get("why") else ""
        out.append(_f("stack", "break", f"two tokens on one square: {both}, {scene}{why}", "", ev.get("t")))
    return out


CHECKS = {
    "lines": check_lines, "damage-once": check_damage_once, "rounds": check_rounds, "prone-cause": check_prone_cause,
    "pc-hands-off": check_pc_hands_off, "test-named": check_test_named, "own-roll": check_own_roll,
    "whispers": check_whispers, "late-lines": check_late_lines, "desk": check_desk, "must-see": check_must_see,
    "stack": check_stack, "opposed-one-side": check_opposed_one_side, "sheet-attack": check_sheet_attack,
    "fate-out": check_fate_out,
}
ALWAYS = ("pc-hands-off", "whispers", "own-roll", "must-see", "stack", "opposed-one-side", "sheet-attack", "fate-out")   # every run, whatever its scenario lists


CATCH_UP = 5                # a tracker turn shorter than this many seconds is the tracker catching up, not a turn played
PLANTED_S = 30              # a planted fault's finding comes within this many seconds of the plant


def mark_planted(findings, planted):
    """The PC test's own planted faults (#105 C1, the "/practice" op "planted"): the finding each one made is weighed
    "planted", never "break"; a plant nothing found is a note (the PC test fails on it, the night's grade does not)."""
    out = list(findings)
    for p in planted or []:
        if not isinstance(p, dict):
            continue
        hit = next((f for f in out if f.get("weight") == "break" and f.get("check") == p.get("check")
                    and (not p.get("token") or names_match(_who(f), p.get("token")))
                    and (p.get("t") is None or f.get("t") is None or abs(f["t"] - p["t"]) <= PLANTED_S)), None)
        if hit is not None:
            hit["weight"] = "planted"
        else:   # a note, never a break: the check may rightly excuse it (its player had moved that token just before)
            out.append(_f("planted", "note", f"the PC test's planted fault ({p.get('check')}, {p.get('token') or 'no token'}) was not found",
                          "", p.get("t")))
    return out


def _who(f):
    """The name a finding is about: the words before "'s" or " lost"/" took" in what it says."""
    m = re.match(r"^(.+?)(?:'s\b| lost\b| took\b| went\b| was\b)", str(f.get("what") or ""))
    return m.group(1) if m else ""


def run_checks(rec, sc):
    """Every check the scenario lists, and ALWAYS: (findings, the checks run). A fault the PC test planted is
    weighed "planted" (mark_planted)."""
    names = list(dict.fromkeys([*((sc or {}).get("checks") or []), *ALWAYS]))
    out = []
    for n in names:
        fn = CHECKS.get(n)
        if fn is None:
            continue
        try:
            out += fn(rec, sc)
        except Exception as e:                       # a check that breaks says so, and the others still run
            out.append(_f(n, "note", f"the check could not run: {e!r}"[:200]))
    if rec.get("planted"):
        out = mark_planted(out, rec["planted"])
    return out, names


def recheck(folder, only=("pc-hands-off", "own-roll", "opposed-one-side", "sheet-attack", "fate-out")):
    """A night's saved runs (run-*.json in its log folder) checked again by today's checks (#110 PC step, check 6):
    [(run label, finding)] for the checks named in only."""
    out = []
    for p in sorted(glob.glob(os.path.join(folder, "run-*.json"))):
        try:
            with open(p, encoding="utf-8") as f:
                saved = json.load(f)
        except (OSError, ValueError):
            continue
        label = (saved.get("run") or {}).get("label") or os.path.basename(p)
        fs, _ = run_checks(saved.get("records") or {}, {"checks": list(only)})
        out += [(label, f) for f in fs if f.get("check") in only]
    return out


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit("usage: python practice_checks.py <a night's log folder, e.g. logs/practice/2026-12-15_0051>")
    for label, f in recheck(sys.argv[1]):
        print(f"{label}\t{f['check']}\t{f['weight']}\t{f.get('what', '')}\t{f.get('line', '')[:160]}\tt={f.get('t')}")
