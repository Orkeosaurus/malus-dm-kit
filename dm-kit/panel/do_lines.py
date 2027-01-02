"""Do lines (2026-11-25, brief project-files/briefs/do-lines.md, Build 1, issue #56).

The story DM writes a small Foundry change as one line in its reply instead of calling a tool for it:

    > Do: condition Bandit 2, Bleeding 2          > Do: hide Hooded man          > Do: door cellar hatch, locked
    > Do: sheet Miri, corruption +1               > Do: xp Gundrik, +100, the session
    > Do: DM Helper accounts {"op": "add", "kind": "debt", "text": "12 shillings owed to Otto", "who": "Otto"}

    > Do: round next 3                            > Do: round start picking the lock

"> Do: ping <token, door label or light id>[, pull]" is Foundry's map ping on it (Dustin 2026-11-26, four "recc"):
everyone on that map sees it, pull also slides their view there; never a hidden token, one a reply (do.js).

"> Do: engaged <A> with <B>" and "> Do: not engaged <A>[ with <B>]" are the DM's rulings on who is Engaged (issue #85,
brief project-files/briefs/engaged-status.md): malus-narrator/engaged.js writes the fight's record and answers who is
Engaged with whom afterwards.

"> Do: round ..." is the round counter outside a fight (issue #75 Build 2, brief project-files/briefs/round-end.md):
start <why>, add <token>, next [N], end; malus-narrator/rounds.js runs it.

"> Do: advantage <token>, +1 | -1 | N" hands a fighter Advantage (issue #86, brief project-files/briefs/
advantage-tokens.md): +N or -N changes it, a bare number sets it; do.js refuses it outside a fight.

"> Do: fate <PC>, another day | missed[, spent]" spends the Fate point that PC's player chose to spend (issue #138, brief
project-files/briefs/die-another-day.md): another day takes the PC out of the encounter for good; "fate <PC>, undo" takes a
mistake back; malus-narrator/fate.js does it.

"> Do: yards <PC>, sprint <SL> | +<N> | again" gives a PC movement in a fight (issue #115, brief project-files/briefs/
combat-move-limit.md): a sprint's Run + SL (code reads Run off the sheet), N yards a ruling gives, or the Round's count
started again; malus-narrator/move-limit.js keeps them and refuses it outside a fight and for an NPC.

"> Do: luck <leader>, reroll | sl | act" spends a Fortune point of a kept greenskin leader's (nemesis traits, issue #98
Build 2, brief project-files/briefs/nemesis-traits.md): malus-narrator/nemesis.js rerolls his latest failed Test or adds
+1 SL through the system's own test, in the open, and counts it against his Luck for the session.

"> Do: coin <PC>[ and <PC>], +<amount>, <reason>" puts coin a PC earned on the sheet (issue #95, brief project-files/briefs/
shopping.md): malus-narrator/shop.js adds it by the system's own credit and whispers that player; a minus is refused here
(coin leaves a sheet only by its player's own Pay), and a hireling or an NPC in do.js.

"> Do: disease <who>, <disease>[, test <skill>, <difficulty> | days +N | days -N | cured]" is catching, treating and ending
an illness (issue #94 Build 2, brief project-files/briefs/disease-and-healing.md): malus-narrator/sick.js adds the owned
compendium's disease item (at once, or on a failed test that a PC's player rolls), changes its days or ends it.

"> Do: drink <PC>[ and <PC>], <drink>[, strong | weak | <difficulty>]" is a drink, on the player's word, and "drink <PC>,
sober" puts a mistake right (drunk mode, issue #182, brief project-files/briefs/drunk-mode.md): malus-narrator/drunk.js
owes that player the Consume Alcohol Test and does the rest by the book (Core p. 121).

"> Do: grudge <PC>, <culprit>[, <difficulty>]", "grudge tonight" and "grudge legacy <dead PC>, for <new PC>" are a dwarf's
Book of Grudges (brief project-files/briefs/book-of-grudges.md): malus-narrator/grudges.js opens the Cool Test on meeting a
culprit, asks each keeper what goes in ink, and works out what a dead dwarf leaves; it never writes a Grudge.

"> Do: mount <NPC token> on <mount token>" and "> Do: dismount <NPC token>" are the DM's NPC riders (mounts and skycraft
#111 Build 1, brief project-files/briefs/mounts.md): malus-narrator/mount.js links and seats them, and refuses a PC
(Rule Zero: their player gets on and off by the panel) or a player's animal.

"> Do: falls <token>, <N> yards | all the way" is how far a flier that can no longer fly drops, and "> Do: steed <PC>,
<creature>[, "<its name>"][, war], <how it came>" (or "steed undo <PC>") makes a mount won in the story that PC's own (flying
mounts #214 Build 1, brief project-files/briefs/flying-and-hops.md): malus-narrator/flight-fall.js and mount-steed.js.
"> Do: rails <carriage>" says a Mining Carriage that a Critical took off its rails was lifted back (#214 Build 2, the same
brief): malus-narrator/sky.js lets it move again.

"> Do: hitch <animal token> to <vehicle token>" and "> Do: unhitch <animal token>" put the DM's own animals in a cart's,
wagon's or coach's harness and take them out (driven vehicles #131 Build 1, brief project-files/briefs/driven-vehicles.md):
malus-narrator/vehicle.js seats them in the team and refuses a player's animal (Rule Zero: the panel's Hitch button).
"> Do: in hand <vehicle token>" ends a runaway that the table brought under control another way than its own Drive Test, and
"> Do: crash <vehicle token>" one that strikes something the map does not show (Build 2; malus-narrator/vehicle-wreck.js).

"> Do: owed drop <PC>[, <test>]" takes an owed test that no longer applies off the test engine's list (issue #90,
brief project-files/briefs/tests-by-code.md); malus-narrator/tests.js answers what was dropped.

"> NPC: <who>, doing ...; next ...; when ..." and "> Move: <who> to <place>, ..." (issue #24) are cut and sent the same way, in
the order written, as forms "npc" and "move" that npc.js runs; only their shape is checked here.

The bridge cuts every such line from the reply before anything is shown, spoken or kept (take), checks each against
the forms and the registry dm-kit\\hand\\do.json (parse), and sends the lines of one piece of text to hand.js on the
table GM's window as one chore of kind "do"; malus-narrator/do.js makes the changes and answers a result per line:
"ok", "ok: <an id or fact the DM needs>", "failed: <why>" or "refused: <why>". A line that failed or was refused comes
back to the DM in one block (fail_block): a turn of its own (kind "fix") when it is idle, else on top of its next
prompt. The DM still decides every change; code only does the doing.

The table's state (Build 1, decision 5): at a session's first prompt, a fresh conversation's start-up prompt and the
first prompt after the players' map changed, the bridge asks hand.js for the DM Helper's status (a chore of kind
"state") and hands it over in one block (state_block), so the DM need not call it.

Refused here, whatever the registry says (decision 3, the parts that need no Foundry): an op that deletes or clears,
anything that places, moves or makes, pass, every look-up, Wounds, and any characteristic, skill, talent or item. do.js
refuses what Foundry must be asked about (a player's token, the other space's things).

Settings: panel\\do-config.json, read on each use, changed on Dustin's word only (no panel button). Log: one JSON line per
line run in panel\\logs\\do.log. Pure: no Foundry, no Claude; test_do_lines.py.
"""
import json
import os
import re
import time

HERE = os.path.dirname(os.path.abspath(__file__))
DM_DIR = os.path.dirname(HERE)
REGISTRY_PATH = os.path.join(DM_DIR, "hand", "do.json")
CONFIG_PATH = os.path.join(HERE, "do-config.json")
DEFAULTS = {"lines": "on", "state": "on", "wait_seconds": 20, "state_wait_seconds": 4, "session_gap_hours": 4,
            "awards": "ask", "sandbox_awards": "now"}
SWITCHES = ("lines", "state")
# XP by the book (issue #97, awards.py): "ask" holds every xp line (and a Fate or Resilience rise) for Dustin's card;
# "now" runs it at once. "awards" is the campaign's, "sandbox_awards" the sandbox's.
GATES = ("awards", "sandbox_awards")

# "> Do: ..." on a line of its own; bold, italics and backticks around it or its word are tolerated
LINE = re.compile(r"^[ \t]*[*_`]*[ \t]*>[ \t]*[*_`]*[ \t]*Do[ \t]*[*_`]*[ \t]*:[ \t]*[*_`]*[ \t]*(.*?)[ \t]*[*_`]*[ \t]*$",
                  re.I | re.M)
# "> NPC: ..." and "> Move: ..." (issue #24, brief project-files/briefs/npc-state-movement.md sections 2 and 4): the DM's
# notes on what an NPC is doing and its walks. They hold secrets, so they are cut like Do lines and run in the same
# chore, in the order written; npc.js (MalusNPC.runLine) does them on the table GM's window.
STATE_LINE = re.compile(r"^[ \t]*[*_`]*[ \t]*>[ \t]*[*_`]*[ \t]*(NPC|Move)[ \t]*[*_`]*[ \t]*:[ \t]*[*_`]*[ \t]*(.*?)[ \t]*[*_`]*[ \t]*$",
                        re.I | re.M)
STATE_KINDS = {"npc": "NPC", "move": "Move"}
MACROS = {"dm helper": "DM Helper", "scene maker": "Scene Maker", "youtube music": "YouTube Music", "dm tools": "DM Tools",
          "sandbox setup": "Sandbox setup"}   # Sandbox setup: the guided tutorial's lesson and beat marks (issue #101)
MACRO_LINE = re.compile(r"^(DM\s+Helper|Scene\s+Maker|YouTube\s+Music|DM\s+Tools|Sandbox\s+setup)\s+([A-Za-z][\w-]*)\s*(.*)$", re.I | re.S)
SHEET_FIELDS = ("fortune", "fate", "resolve", "resilience", "corruption", "sin")

# what no line ever does, whatever do.json says (the brief's section 1, "Never a line")
NEVER_OPS = ("remove", "clear", "forget", "reset", "delete", "rebuild")
PLACING = ("open", "make", "cast", "build", "town", "place", "hire", "bring", "move")
PLACING_OPS = ("show", "set", "halt", "bring", "route", "place", "move")
LOOKUPS = ("status", "where", "find", "faces", "who-has", "due", "travel", "spark", "sheet-check", "places", "library",
           "date", "weather", "config", "list", "downtime", "pages", "ambitions")
LOOKUP_OPS = ("list", "due", "where", "maps", "trail", "moods")
OFF = "Do lines are switched off: use the tool"
OFF_LINE = ("[Do lines are switched off tonight (panel\\do-config.json): make every change with its tool. Nobody typed "
            "this.]")
ON_LINE = ("[Do lines are on again: make small changes with lines as before. Nobody typed this.]")
STATE_HEAD = ("[Table state, from the DM Helper's status, read just now: it is `status`, so don't call it in this turn. Facts, "
              "not typed by anyone. Yours alone.]")
FAIL_HEAD = "[DM Helper: {what} you asked for did not happen. Nobody typed this, and nobody at the table saw the line.]"
FIX_TAIL = ("Put it right now with a corrected line, or with the tool if you need its answer. Say something to the table "
            "only if your last reply told them something that is not so; otherwise answer only \"> (quiet)\".")
RIDE_TAIL = ("Put it right in this reply, with a corrected line or with the tool if you need its answer, and answer the "
             "message below as usual. Never mention a line or a failed change to the table.")
GM_NOTE = "A change the DM asked for did not happen: {lines}"
# why a whole chore failed in a way no corrected line or tool call can mend now (the table is on the other space's
# scene, or no window asks for chores): those ride on the next prompt, no "fix" turn. Lines switched off are fixable:
# the fix turn is where the DM uses the tool instead.
UNFIXABLE = ("elsewhere", "unreachable")


# ---------- settings ----------
def load_config(path=CONFIG_PATH):
    """do-config.json, made with the defaults if it is missing. A broken or wrong-typed value keeps its default."""
    c = dict(DEFAULTS)
    try:
        with open(path, encoding="utf-8-sig") as f:
            raw = json.load(f)
        for k, v in (raw.items() if isinstance(raw, dict) else []):
            if k in SWITCHES:
                if str(v).lower() in ("on", "off"):
                    c[k] = str(v).lower()
                elif isinstance(v, bool):
                    c[k] = "on" if v else "off"
            elif k in GATES:
                if str(v).lower() in ("ask", "now"):
                    c[k] = str(v).lower()
            elif k in DEFAULTS and isinstance(v, (int, float)) and not isinstance(v, bool) and v >= 0:
                c[k] = v
    except FileNotFoundError:
        try:
            with open(path, "w", encoding="utf-8") as f:
                json.dump(DEFAULTS, f, indent=1)
        except OSError:
            pass
    except Exception:
        pass
    return c


_REG = {"path": None, "mtime": None, "data": {}}


def load_registry(path=REGISTRY_PATH):
    """do.json, read again when it changes. {} when it is missing or broken: then only the short forms run."""
    try:
        m = os.path.getmtime(path)
    except OSError:
        return {}
    if _REG["path"] != path or _REG["mtime"] != m:
        try:
            with open(path, encoding="utf-8-sig") as f:
                data = json.load(f)
        except Exception:
            data = {}
        _REG.update(path=path, mtime=m, data=data if isinstance(data, dict) else {})
    return _REG["data"]


# ---------- cutting the lines out ----------
def _kind(line):
    """("Do" | "NPC" | "Move", its body) for a line that is one, else None."""
    ln = str(line or "").rstrip("\r\n")
    m = LINE.match(ln)
    if m:
        return "Do", m.group(1).strip()
    m = STATE_LINE.match(ln)
    if m:
        return STATE_KINDS[m.group(1).lower()], m.group(2).strip()
    return None


def take(text):
    """(the text without its Do, NPC and Move lines, [each line as "> Do: <body>", "> NPC: <body>" or "> Move: <body>"]),
    in order. A line inside a whisper block or a fight brief is cut too. Blank lines left behind fold to one."""
    text = str(text or "")
    found, keep = [], []
    for ln in text.splitlines(keepends=True):
        k = _kind(ln)
        if k:
            found.append(f"> {k[0]}: {k[1]}")
        else:
            keep.append(ln)
    if not found:
        return text, []
    rest = re.sub(r"[ \t]+\n", "\n", "".join(keep))
    rest = re.sub(r"\n{3,}", "\n\n", rest).strip()
    return rest, found


def body_of(line):
    k = _kind(str(line or "").strip())
    return (k[1] if k else str(line or "")).strip()


def line_text(line):
    """The line as the DM wrote it, on one line: "> Do: hide Bandit 2", "> Move: Bandit 2 to Miri"."""
    k = _kind(str(line or "").strip())
    return f"> {k[0] if k else 'Do'}: " + re.sub(r"\s+", " ", body_of(line))


def _state_line(kind, body):
    """An NPC or Move line, checked for its shape only; npc.js reads it (npc-rules.js parseNpcLine, parseMoveLine)."""
    text = f"> {kind}: " + re.sub(r"\s+", " ", body)
    # Build 2: a routine part ("follows <token>", "beat <spot>, <spot>", "at 23:00 to <place>", "stop") is an NPC line too
    if kind == "NPC" and not re.search(r",\s*(?:(?:doing|next|when|follows?|following|beat|stops?)\b|at\s+(?:\d{1,2}(?::\d{2})?\s*(?:[ap]\.?m\.?)?|midnight|noon|midday)\s*,?\s*(?:(?:goes|walks)\s+)?(?:to|out)\b)", body, re.I):
        return _err('write it as "> NPC: <who>, doing <words>[; next <words>][; when <trigger>]", or a routine: '
                    '"> NPC: <who>, follows <token>" | "beat <spot>, <spot>" | "at 23:00 to <place>[, then <doing>]" | "stop"')
    if kind == "Move" and not re.search(r"\s(?:to\s|out\b)", " " + body, re.I):
        return _err('write it as "> Move: <who> to <place>[, walk | run | charge | disengage | flee | fly][, then <doing>]" '
                    'or "> Move: <who> out[ by <way in>]"')
    return {"form": kind.lower(), "args": {"text": text}}


def clean_name(s):
    """A name as the DM wrote it, without bold, quotes or a leading "the"; its case kept (do.js matches without it)."""
    s = re.sub(r"[*_`\"“”]", "", str(s or "")).strip().strip("'").strip()
    s = re.sub(r"^the\s+", "", s, flags=re.I)
    return re.sub(r"\s+", " ", s).rstrip(".").strip()


# ---------- reading one line ----------
def _err(why, refused=False):
    return {"error": why, "refused": refused}


def parse(line, registry=None, mode=None):
    """One line -> {"form", "args"} (form "macro" also has "macro" and "action"), or {"error", "refused"}. mode: the
    line's conversation ("tutorial" is the sandbox): a macro line that names the other space is refused."""
    k = _kind(str(line or "").strip())
    if k and k[0] != "Do":
        return _state_line(*k)
    body = body_of(line)
    if not body:
        return _err("the line names no change")
    m = MACRO_LINE.match(body)
    if m:
        return _macro(MACROS[re.sub(r"\s+", " ", m.group(1)).lower()], m.group(2).lower(), m.group(3).strip(),
                      registry if registry is not None else load_registry(), mode)
    m = re.match(r"^not\s+engaged\b:?\s*(.*)$", body, re.I)
    if m:
        return _engaged(m.group(1).strip(), off=True)
    word, _, rest = body.partition(" ")
    form = word.lower().rstrip(":")
    if form in SHORT:
        return SHORT[form](rest.strip())
    return _err(f'"{word}" is not a Do line: the forms are condition, hide, show, door, light, sheet, xp, coin, round, ping, options, owed drop, extended drop, fear, terror, corruption, disease, drink, grudge, advantage, fate, yards, luck, influence, sound, casting, praying, interrupt, vent, dispel, area, breath, whirlwind, summon, mutate, fall, engaged, not engaged, mount, dismount, falls, steed, rails, hitch, unhitch, in hand, crash, and a '
                'macro action ("DM Helper accounts {...}")')


def _macro(macro, action, rest, registry, mode):
    if rest:
        try:
            args = json.loads(rest)
        except ValueError:
            return _err('its arguments are not JSON: write them as {"op": "add", ...}, as for execute-macro')
        if not isinstance(args, dict):
            return _err("its arguments must be one JSON object {...}")
    else:
        args = {}
    if "action" in args:
        if str(args["action"]).lower() != action:
            return _err(f'it names two actions ("{action}" and "{args["action"]}")')
        args = {k: v for k, v in args.items() if k != "action"}
    op = str(args.get("op") or "").strip().lower() or None
    name = f"{macro} {action}"
    if action == "pass":
        return _err('"pass" moves time: it stays a tool call (you need its clock, wage and due lines)', True)
    if action in NEVER_OPS or op in NEVER_OPS:
        return _err(f'"{op or action}" deletes or clears: never a line (ask before deleting anything in Foundry)', True)
    if action in PLACING or (op in PLACING_OPS and action in ("journey", "town")) or (action == "dress" and "props" in args):
        return _err(f'"{name}{" " + op if op else ""}" places, moves or makes: it stays a tool call', True)
    if action in LOOKUPS or op in LOOKUP_OPS:
        return _err(f'"{name}{" " + op if op else ""}" is a look-up: it stays a tool call (you need its answer)', True)
    space = str(args.get("space") or "").lower()
    if space and mode and space != ("sandbox" if mode == "tutorial" else "campaign"):
        return _err(f'a {"sandbox" if mode == "tutorial" else "campaign"} line never touches the {space}\'s things', True)
    if macro == "Sandbox setup" and mode == "campaign":
        return _err('"Sandbox setup" lines are the sandbox\'s only (the guided tutorial\'s marks)', True)
    entry = ((registry or {}).get("macros") or {}).get(macro, {}).get(action)
    if not isinstance(entry, dict):
        return _err(f'"{name}" is not on the list of changes a line can make: use the tool', True)
    ops = entry.get("ops")
    if isinstance(ops, list):
        if op not in ops:
            return _err(f'"{name}" by a line takes op {" | ".join(ops)}' + (f': "{op}" stays a tool call' if op else ""),
                        bool(op))
    elif op:
        return _err(f'"{name}" by a line takes no op: "{op}" stays a tool call', True)
    keys = entry.get("keys")
    if isinstance(keys, list):
        extra = [k for k in args if k not in keys and k != "space"]
        if extra:
            return _err(f'"{name}" by a line takes only {", ".join(keys)}: "{extra[0]}" stays a tool call', True)
    one = entry.get("one_of")
    if isinstance(one, list) and not any(k in args for k in one):
        return _err(f'"{name}" needs one of {", ".join(one)}')
    return {"form": "macro", "macro": macro, "action": action, "args": args}


def _condition(rest):
    parts = [p.strip() for p in rest.split(",")]
    if len(parts) < 2 or not parts[0] or not parts[1]:
        return _err('write it as "condition <token>, <Condition>[ <N>]" or "condition <token>, <Condition>, off"')
    if len(parts) > 3:
        return _err("one token and one Condition per line")
    cond, off = parts[1], False
    if len(parts) == 3:
        if parts[2].lower() not in ("off", "removed"):
            return _err(f'"{parts[2]}": the third part can only be "off"')
        off = True
    m = re.match(r"^(.*?)\s+off$", cond, re.I)
    if m:
        cond, off = m.group(1), True
    m = re.match(r"^(.*?)(?:\s+[x×]?\s*(\d+))?$", cond.strip(), re.I)
    name, n = clean_name(m.group(1)), m.group(2)
    if not name:
        return _err("the line names no Condition")
    if name.lower() == "engaged":
        return _err('Engaged is not a Condition to give: code keeps it from the fight\'s record. To rule on it write '
                    '"engaged <A> with <B>" or "not engaged <A>" ("not engaged <A> with <B>" for one pair)', True)
    if re.match(r"^wounds?$", name, re.I):
        return _err('Wounds go down only by the fight rules: a "> Damage:" line, never a Do line', True)
    if off and n:
        return _err('"off" takes the Condition off: give no number with it')
    value = int(n) if n else 1
    if not 1 <= value <= 10:
        return _err("a Condition's level is 1 to 10")
    return {"form": "condition", "args": {"token": clean_name(parts[0]), "condition": name, "value": value, "off": off}}


def _token(form):
    def f(rest):
        name = clean_name(rest)
        if not name:
            return _err(f'write it as "{form} <token name>"')
        return {"form": form, "args": {"token": name}}
    return f


DOOR_STATES = {"open": "open", "opened": "open", "closed": "closed", "close": "closed", "shut": "closed",
               "unlocked": "closed", "locked": "locked", "lock": "locked"}
LIGHT_STATES = {"off": "off", "out": "off", "dark": "off", "on": "on", "lit": "on"}


def _door(rest):
    door, _, st = rest.rpartition(",")
    st = DOOR_STATES.get(clean_name(st).lower())
    if not door.strip() or not st:
        return _err('write it as "door <label or wall id>, open | closed | locked"')
    return {"form": "door", "args": {"door": clean_name(door), "state": st}}


def _light(rest):
    light, _, st = rest.rpartition(",")
    st = LIGHT_STATES.get(clean_name(st).lower())
    if not light.strip() or not st:
        return _err('write it as "light <light id>, off | on" (a light someone carries is the Scene Maker\'s light)')
    return {"form": "light", "args": {"light": clean_name(light), "on": st == "on"}}


SHEET_VALUE = re.compile(r"^([A-Za-z][A-Za-z ]*?)\s*(?:to\s+|=\s*|:\s*)?([+-]?\s*\d+)$", re.I)


def _sheet(rest):
    actor, _, what = rest.rpartition(",")
    m = SHEET_VALUE.match(what.strip())
    reason = ""
    if not m:              # "sheet <actor>, fate +1, <reason>" (issue #97: a reason for Dustin's card)
        parts = rest.split(",", 2)
        if len(parts) == 3 and SHEET_VALUE.match(parts[1].strip()):
            actor, m, reason = parts[0], SHEET_VALUE.match(parts[1].strip()), re.sub(r"\s+", " ", parts[2]).strip()
    if not actor.strip() or not m:
        return _err('write it as "sheet <actor>, <fortune | fate | resolve | resilience | corruption | sin> <N>" (+N or -N '
                    'for a change)')
    field, num = m.group(1).strip().lower(), m.group(2).replace(" ", "")
    if re.match(r"^wounds?$", field):
        return _err('Wounds go down only by the fight rules: a "> Damage:" line, never a Do line', True)
    if field not in SHEET_FIELDS:
        return _err(f'"{field}": a line never changes a characteristic, skill, talent, item or stat block (only '
                    f'{", ".join(SHEET_FIELDS)})', True)
    args = {"actor": clean_name(actor), "field": field}
    if reason:
        args["reason"] = reason
    if num[0] in "+-":
        args["by"] = int(num)
        if not args["by"] or abs(args["by"]) > 20:
            return _err("a change of 1 to 20")
    else:
        args["value"] = int(num)
        if args["value"] > 200:
            return _err("a value of 0 to 200")
    return {"form": "sheet", "args": args}


def _xp(rest):
    parts = rest.split(",", 2)
    if len(parts) < 3 or not parts[0].strip() or not parts[2].strip():
        return _err('write it as "xp <actor>, +<N>, <reason>"')
    amt = parts[1].strip()
    if amt.startswith("-"):
        return _err("a line only adds XP: spending it is the player's, on the sheet", True)
    m = re.match(r"^\+?\s*(\d+)\s*(?:xp)?$", amt, re.I)
    if not m or not 1 <= int(m.group(1)) <= 1000:
        return _err('the amount is +1 to +1000, as "+100"')
    return {"form": "xp", "args": {"actor": clean_name(parts[0]), "amount": int(m.group(1)),
                                   "reason": re.sub(r"\s+", " ", parts[2]).strip()}}


COIN_MAX = 1000 * 240                # 1000 GC in brass pennies: one line adds at most this (a typo guard)
COIN_FORM = 'write it as "coin <PC>, +<amount>, <reason>" (names joined by "and"; the amount as "+2gc 10ss", "+15/-" or "+6d")'


def parse_coin(text):
    """The kit's and the book's coin words -> brass pennies (1 GC = 20/- = 240d), or None: "2gc 10ss", "3 SS", "15d",
    "15bp", "12/-", "22/6", "2 crowns", close up too ("2gc10ss", the system's "1gc2ss6bp"). As shop-engine.js parseCoin
    reads them, except that a bare number is no coin here: a line names its unit."""
    s = str(text or "").strip().lower()
    if not s:
        return None
    total, found = 0, False

    def shillings(m):
        nonlocal total, found
        found = True
        d = m.group(2)
        total += int(m.group(1)) * 12 + (int(d) if d.isdigit() else 0)
        return " "
    s = re.sub(r"(\d+)\s*/\s*(\d+|-|\u2013|\u2014)", shillings, s)
    s = re.sub(r"shillings?|silver", "ss", s)
    s = re.sub(r"crowns?|gold", "gc", s)
    s = re.sub(r"pennies|penny|pence|brass", "bp", s)
    for m in re.finditer(r"(\d+(?:\.\d+)?)\s*(gc|ss|bp|g|s|d|p)(?![a-z])", s):
        found = True
        n = float(m.group(1))
        total += n * 240 if m.group(2).startswith("g") else n * 12 if m.group(2).startswith("s") else n
    return int(round(total)) if found else None


def _coin(rest):
    """Coin a PC earned onto the sheet (issue #95): "coin Gundrik, +2gc 10ss, the reeve's bounty", "coin Miri and Lambert,
    +15ss, their share". Never a minus: coin leaves a sheet only by its player's own Pay (shop bill)."""
    parts = rest.split(",", 2)
    if len(parts) < 3 or not parts[0].strip() or not parts[1].strip() or not parts[2].strip():
        return _err(COIN_FORM)
    amt = parts[1].strip()
    if amt.startswith(("-", "\u2212", "\u2013")):
        return _err("Coin leaves a sheet by its player's Pay. Use shop bill.", True)
    bp = parse_coin(amt.lstrip("+ "))
    if bp is None or bp <= 0:
        return _err(COIN_FORM)
    if bp > COIN_MAX:
        return _err("one line adds at most 1000 GC (a typo guard)")
    names = [clean_name(n) for n in re.split(r"\s+and\s+|\s*&\s*", parts[0].strip()) if clean_name(n)]
    if not names:
        return _err(COIN_FORM)
    return {"form": "coin", "args": {"actors": names, "bp": bp, "reason": re.sub(r"\s+", " ", parts[2]).strip()}}


ROUND_MAX = 10                       # rounds one line moves at most (rounds-engine.js MAX_ROUNDS)
ROUND_FORM = ('write it as "round start <why>", "round add <token>", "round next" (or "round next 3") or "round end"')


def _round(rest):
    """The round counter outside a fight: start <why>, add <token>, next [N], end."""
    word, _, more = rest.strip().partition(" ")
    op, more = word.lower().rstrip(":,"), more.strip()
    if op in ("start", "open", "begin"):
        why = re.sub(r"\s+", " ", more).strip(" ,.:") or None
        return {"form": "round", "args": {"op": "start", "why": why}}
    if op in ("add", "join"):
        name = clean_name(more)
        if not name:
            return _err('write it as "round add <token name>"')
        return {"form": "round", "args": {"op": "add", "token": name}}
    if op in ("next", "on", "move"):
        m = re.match(r"^(\d+)?\s*(?:rounds?)?$", more, re.I)
        if not m:
            return _err('write it as "round next" or "round next 3"')
        n = int(m.group(1) or 1)
        if not 1 <= n <= ROUND_MAX:
            return _err(f"one line moves 1 to {ROUND_MAX} rounds")
        return {"form": "round", "args": {"op": "next", "n": n}}
    if op in ("end", "stop", "close", "over"):
        if more:
            return _err('"round end" takes nothing after it')
        return {"form": "round", "args": {"op": "end"}}
    return _err(ROUND_FORM)


PING_PULL = ("pull", "pulled", "pull them", "pull view", "pull everyone")


def _ping(rest):
    """Foundry's map ping on a token, a door or a light of the players' map (Dustin 2026-11-26, his four "recc"):
    "ping <token, door label or light id>[, pull]"; pull also slides everyone's view to it."""
    target, sep, tail = rest.rpartition(",")
    pull = False
    if sep and clean_name(tail).lower() in PING_PULL:
        pull = True
    else:
        target = rest
    name = clean_name(target)
    if not name:
        return _err('write it as "ping <token, door label or light id>" (", pull" at the end also brings everyone\'s '
                    'view there)')
    if re.fullmatch(r"\[?\s*-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?\s*\]?", name):
        return _err("a ping points at a token, a door or a light by its name, never at map coordinates")
    if "," in name:
        return _err("one thing per ping line (and at most one ping a reply)")
    return {"form": "ping", "args": {"target": name, "pull": pull}}


def _drop(form, what, field):
    """"<form> drop <PC>[, <what>]": a thing that no longer applies taken off, the only op (nothing is rolled or failed
    by a line). The test engine's owed tests (issue #90: the troll is dead, the scene is over) and its Extended Tests
    (#90 Build 2: the door was smashed, the deadline passed)."""
    usage = f'write it as "{form} drop <PC>" (", <{what}>" at the end drops only that one)'

    def parse(rest):
        m = re.match(r"^drop\b:?\s*(.*)$", rest.strip(), re.I)
        if not m:
            return _err(usage)
        who, sep, tail = m.group(1).partition(",")
        name = clean_name(who)
        thing = clean_name(tail) if sep else ""
        if not name or "," in thing:
            return _err(usage)
        return {"form": form, "args": {"op": "drop", "actor": name, field: thing or None}}
    return parse


_owed = _drop("owed", "test", "test")
_extended = _drop("extended", "name", "name")


FEAR_FORM = ('write it as "fear <N>, <what causes it>[, on <who> and <who>][, <difficulty>][, +/-N <why>]" (terror the same), '
             '"fear hold, <token>" or "fear free, <token>"')
FEAR_DIFFICULTY = {"very easy": "veasy", "easy": "easy", "average": "average", "challenging": "challenging",
                   "difficult": "difficult", "hard": "hard", "very hard": "vhard"}


def _fear(kind):
    """Psychology (issue #91): "fear 2, Troll" and "terror 3, the thing in the well, on Miri and Lambert" start one
    (code warns the table, then opens each test); ", Hard" or ", -10 it is chained" set the Cool Test; "fear hold,
    <token>" keeps a disguised creature's back until a line starts it or "fear free, <token>"."""
    def read(rest):
        parts = [x.strip() for x in rest.strip().split(",")]
        m = re.match(r"^(hold|free)\b:?\s*(.*)$", parts[0], re.I)
        if m:
            name = clean_name(", ".join(x for x in [m.group(2)] + parts[1:] if x))
            if not name:
                return _err(FEAR_FORM)
            return {"form": "fear", "args": {"op": m.group(1).lower(), "source": name}}
        if len(parts) < 2 or not re.fullmatch(r"\d{1,2}", parts[0]) or not clean_name(parts[1]):
            return _err(FEAR_FORM)
        args = {"op": "start", "kind": kind, "rating": int(parts[0]), "source": clean_name(parts[1]), "on": None,
                "difficulty": "challenging", "modifier": 0, "reason": ""}
        if not 1 <= args["rating"] <= 10:
            return _err("a Fear or Terror rating is a number from 1 to 10")
        on = None
        for part in parts[2:]:
            low = re.sub(r"\s*\([+-]?\d+\)\s*$", "", part).strip().lower()
            mm = re.match(r"^([+-]\s*\d+)\b\s*(.*)$", part)
            mo = re.match(r"^on\b:?\s*(.+)$", part, re.I)
            if mo:
                on = [clean_name(x) for x in re.split(r"\s+and\s+|\s*&\s*", mo.group(1)) if clean_name(x)]
            elif mm:
                args["modifier"] += int(mm.group(1).replace(" ", ""))
                args["reason"] = (args["reason"] + " " + mm.group(2)).strip()
            elif low in FEAR_DIFFICULTY:
                args["difficulty"] = FEAR_DIFFICULTY[low]
            elif on is not None and not args["modifier"] and args["difficulty"] == "challenging" and clean_name(part):
                on += [clean_name(x) for x in re.split(r"\s+and\s+|\s*&\s*", part) if clean_name(x)]   # "on A, B and C"
            else:
                return _err(FEAR_FORM)
        if on is not None and not on:
            return _err(FEAR_FORM)
        args["on"] = on
        return {"form": "fear", "args": args}
    return read


def _options(rest):
    """The spend reminders (issue #99): "options <PC>[, deadly]" shows that PC's player the full options note for the
    PC's last failed test; deadly adds Fate (Core p. 170)."""
    who, sep, tail = rest.rpartition(",")
    deadly = False
    if sep and clean_name(tail).lower() in ("deadly", "death", "could die"):
        deadly = True
    else:
        who = rest
    name = clean_name(who)
    if not name or "," in name:
        return _err('write it as "options <PC>" (", deadly" at the end when the failure could kill: it adds Fate)')
    return {"form": "options", "args": {"actor": name, "deadly": deadly}}


CORRUPTION_FORM = ('write it as "corruption <minor | moderate | major>, <endurance | cool>, <PC>[ and <PC>] | everyone, '
                   '<the source in a few words>"')


def _corruption(rest):
    """Corruption (#92): "corruption minor, endurance, everyone, the warpstone shard" or "corruption moderate, cool, Miri
    and Lambert, the daemon's gaze": each PC named (everyone: each PC on the players' map) gets the system's own test in
    their player's window (malus-narrator/corruption.js); the source is shown on the test. An NPC named is refused there."""
    parts = [x.strip() for x in rest.split(",")]
    if len(parts) < 4:
        return _err(CORRUPTION_FORM)
    strength, skill = parts[0].lower(), parts[1].lower()
    source = re.sub(r"\s+", " ", re.sub(r"[*_`\"“”]", "", parts[-1])).strip().rstrip(".").strip()   # its "the" kept: it is shown
    if strength not in ("minor", "moderate", "major"):
        return _err(f'"{parts[0]}" is not a strength: minor, moderate or major (Core p. 182)')
    if skill not in ("endurance", "cool"):
        return _err(f'"{parts[1]}" is not the test: endurance (a bodily taint) or cool (a spiritual one), Core p. 182')
    names = [clean_name(x) for part in parts[2:-1] for x in re.split(r"\s+and\s+|\s*&\s*", part, flags=re.I)]
    if not source or not names or not all(names):
        return _err(CORRUPTION_FORM)
    if any(n.lower() == "everyone" for n in names):
        if len(names) > 1:
            return _err('"everyone" stands alone: each PC on the players\' map, or name them')
        return {"form": "corruption", "args": {"strength": strength, "skill": skill, "who": "everyone", "source": source}}
    return {"form": "corruption", "args": {"strength": strength, "skill": skill, "who": names, "source": source}}


DRINK_FORM = ('write it as "drink <PC>[ and <PC>], <the drink>[, strong | weak | <difficulty>]" when a player says their PC drinks, '
              'or "drink <PC>, sober" to take all of it back')
DRINK_STRENGTHS = ("strong", "weak")


def _drink(rest):
    """Drunk mode (issue #182): "drink Gundrik, ale", "drink Gundrik and Miri, dwarf spirits, strong" or "drink Gundrik,
    ale, hard" owes each of them a Consume Alcohol Test (Core p. 121; malus-narrator/drunk.js); "drink Gundrik, sober" takes
    the penalties, the hangover and an owed Test off. Who may drink (a token or a sheet of this space) is Foundry's to say."""
    parts = [re.sub(r"[*_`\"“”]", "", x).strip().rstrip(".").strip() for x in rest.split(",")]
    strength = None
    if len(parts) > 2:
        low = re.sub(r"\s*\([+-]?\d+\)\s*$", "", parts[-1]).strip().lower()
        if low in DRINK_STRENGTHS or low in FEAR_DIFFICULTY:
            strength = low if low in DRINK_STRENGTHS else FEAR_DIFFICULTY[low]
            parts = parts[:-1]
    names = [clean_name(x) for part in parts[:-1] for x in re.split(r"\s+and\s+|\s*&\s*", part, flags=re.I)]
    what = re.sub(r"\s+", " ", parts[-1])
    if not names or not all(names) or not what:
        return _err(DRINK_FORM)
    if any(n.lower() == "everyone" for n in names):
        return _err('"everyone" does not drink by a line: name each PC whose player said so (Rule Zero)')
    if what.lower() == "sober":
        return {"form": "drink", "args": {"who": names, "op": "sober"}}
    if what.lower() in DRINK_STRENGTHS or what.lower() in FEAR_DIFFICULTY:
        return _err(DRINK_FORM)
    return {"form": "drink", "args": {"who": names, "what": what, "strength": strength}}


GRUDGE_FORM = ('write it as "grudge <PC>, <the culprit>[, <difficulty>]" (they meet: a Cool Test), "grudge tonight" (the night ends: '
               'what goes in the book) or "grudge legacy <the dead PC>, for <the new PC>"')


def _grudge(rest):
    """The Book of Grudges (brief project-files/briefs/book-of-grudges.md): "grudge Gundrik, Otto" or "grudge Gundrik, Otto,
    hard" when a dwarf meets someone in their book (the Cool Test of Core p. 190, owed in their player's window); "grudge
    tonight" at the night's end; "grudge legacy Gundrik, for Thorin" works out the XP a dead dwarf leaves
    (malus-narrator/grudges.js). The Grudge must be open in that PC's book: checked in Foundry."""
    body = re.sub(r"[*_`]", "", rest).strip().rstrip(".").strip()
    if body.lower() == "tonight":
        return {"form": "grudge", "args": {"op": "tonight"}}
    m = re.match(r"^legacy\s+(.+?),?\s+for\s+(.+)$", body, re.I)
    if m:
        dead, heir = clean_name(m.group(1)), clean_name(m.group(2))
        return {"form": "grudge", "args": {"op": "legacy", "actor": dead, "heir": heir}} if dead and heir else _err(GRUDGE_FORM)
    parts = [x.strip() for x in body.split(",")]
    difficulty = "challenging"
    if len(parts) > 2:
        low = re.sub(r"\s*\([+-]?\d+\)\s*$", "", parts[-1]).strip().lower()
        if low in FEAR_DIFFICULTY:
            difficulty = FEAR_DIFFICULTY[low]
            parts = parts[:-1]
    who, culprit = clean_name(parts[0]), clean_name(", ".join(parts[1:]))   # "Hilda, his daughter" is one name
    if not who or not culprit:
        return _err(GRUDGE_FORM)
    return {"form": "grudge", "args": {"op": "meet", "actor": who, "culprit": culprit, "difficulty": difficulty}}


DISEASE_FORM = ('write it as "disease <who>, <the disease\'s name>" (they have it now), with ", test <skill>, <difficulty>" (they '
                'catch it on a fail), ", days +N" or ", days -N" (what is left), or ", cured"')
DISEASE_SKILLS = ("endurance", "cool")


def _disease(rest):
    """Disease and healing (#94 Build 2): "disease Gundrik, Ratte Fever, test endurance, challenging" (a PC's test is owed, a
    hireling's or an NPC's rolled; a fail adds the disease from an owned compendium), "disease Miri, The Black Plague" (added
    at once), "disease Gundrik, Ratte Fever, days -2" (a healer's treatment, Core p. 188), "disease Gundrik, Ratte Fever,
    cured" (malus-narrator/sick.js diseaseLine). The name must be a disease item Dustin owns: checked in Foundry."""
    parts = [x.strip() for x in rest.split(",")]
    if len(parts) < 2:
        return _err(DISEASE_FORM)
    who = clean_name(parts[0])
    name = re.sub(r"\s+", " ", re.sub(r"[*_`\"“”]", "", parts[1])).strip().rstrip(".").strip()   # its "The" kept: it is the item's name
    if not who or not name:
        return _err(DISEASE_FORM)
    args = {"actor": who, "disease": name, "op": "add"}
    tail = [x for x in parts[2:] if x]
    if not tail:
        return {"form": "disease", "args": args}
    low = re.sub(r"\s+", " ", tail[0].lower()).rstrip(".")
    if low == "cured" and len(tail) == 1:
        return {"form": "disease", "args": {**args, "op": "cured"}}
    m = re.match(r"^days\s*([+-])\s*(\d+)$", low)
    if m and len(tail) == 1:
        n = int(m.group(2))
        if not n:
            return _err("days +0 changes nothing")
        return {"form": "disease", "args": {**args, "op": "days", "by": n if m.group(1) == "+" else -n}}
    m = re.match(r"^test\s+([a-z ]+)$", low)
    if m and len(tail) <= 2:
        skill = m.group(1).strip()
        if skill not in DISEASE_SKILLS:
            return _err(f'"{skill}" is not the test to resist a disease: endurance or cool, as the disease\'s own text says')
        diff = re.sub(r"\s*\([^)]*\)\s*$", "", re.sub(r"\s+", " ", tail[1].lower())).rstrip(".").strip() if len(tail) == 2 else "challenging"
        if diff not in FEAR_DIFFICULTY:
            return _err(f'"{tail[1]}" is not a difficulty: {", ".join(FEAR_DIFFICULTY)}')
        return {"form": "disease", "args": {**args, "op": "test", "skill": skill, "difficulty": FEAR_DIFFICULTY[diff]}}
    return _err(DISEASE_FORM)


def _mutate(rest):
    """Fallen to Chaos (#82): "mutate <PC>[, other][, body | mind][, choice <item name>]" gives that PC's player the mutation
    card (Core p. 183). other: not from the Corruption test, so no Corruption points come off; body or mind: the DM names
    the kind for a species the book's split does not list; choice: the Mutation or Creature Trait the DM names when the
    table gave the GM's choice. The roll and the choice on the card are the player's alone (malus-narrator/fallen.js)."""
    parts = [clean_name(p) for p in rest.split(",")]
    name, args = (parts[0] if parts else ""), {"other": False, "kind": None, "choice": None}
    bad = 'write it as "mutate <PC>" (", other" for a cause that is not the Corruption test; ", body" or ", mind" to ' \
          'name the kind; ", choice <name>" to name the GM\'s choice)'
    if not name:
        return _err(bad)
    for p in parts[1:]:
        w = p.lower()
        if w == "other":
            args["other"] = True
        elif w in ("body", "mind", "physical", "mental"):
            args["kind"] = "body" if w in ("body", "physical") else "mind"
        elif w.startswith("choice ") and p[7:].strip():
            args["choice"] = p[7:].strip()
        else:
            return _err(bad)
    return {"form": "mutate", "args": {"actor": name, **args}}


def _fall(rest):
    """Fallen to Chaos (#82): "fall <PC>" is the handover, written in the reply after the player's last moment. Code
    refuses it unless that PC's own player took the mutation that breaks a limit (Core p. 183)."""
    name = clean_name(rest)
    if not name or "," in name:
        return _err('write it as "fall <PC>": one PC, and only after its player took the mutation that breaks the limit and '
                    'told the last moment')
    return {"form": "fall", "args": {"actor": name}}


ENGAGED_FORM = 'write it as "engaged <A> with <B>", "not engaged <A>" or "not engaged <A> with <B>" (token names)'


def _engaged(rest, off=False):
    """The DM's ruling on who is Engaged (issue #85): "engaged <A> with <B>" puts the pair in the fight's record;
    "not engaged <A>[ with <B>]" takes A's pairs, or that one pair, out. A comma may stand for "with"."""
    if "," in rest:
        parts = [p.strip() for p in rest.split(",")]
    else:
        parts = [p.strip() for p in re.split(r"\s+with\s+(?!.*\s+with\s+)", rest, maxsplit=1, flags=re.I)]
    names = [clean_name(p) for p in parts]
    if len(names) > 2 or not names[0] or (len(names) == 2 and not names[1]):
        return _err(ENGAGED_FORM)
    if not off and len(names) != 2:
        return _err(ENGAGED_FORM)
    if len(names) == 2 and names[0].lower() == names[1].lower():
        return _err("the line names the same token twice")
    return {"form": "engaged", "args": {"a": names[0], "b": names[1] if len(names) == 2 else None, "off": off}}


ADV_MAX = 10                         # the system's cap (the setting advantagemax; the system holds it)


def _advantage(rest):
    """A fighter's Advantage (issue #86): "advantage <token>, +1 | -1 | N". +N and -N change it, a number sets it."""
    token, _, what = rest.rpartition(",")
    m = re.match(r"^(?:to\s+|=\s*)?([+-]?)\s*(\d+)$", what.strip(), re.I)
    name = clean_name(token)
    if not name or not m:
        return _err('write it as "advantage <token>, +1" (or "-1", or a number to set it, "0" to take it all)')
    if "," in name:
        return _err("one token per advantage line")
    sign, n = m.group(1), int(m.group(2))
    if sign:
        if not 1 <= n <= ADV_MAX:
            return _err(f"a change of 1 to {ADV_MAX}")
        return {"form": "advantage", "args": {"token": name, "by": n if sign == "+" else -n}}
    if n > ADV_MAX:
        return _err(f"Advantage is 0 to {ADV_MAX}")
    return {"form": "advantage", "args": {"token": name, "value": n}}


YARDS_FORM = ('write it as "yards <PC>, sprint <SL>" (the SL of the Athletics Test for a sprint: Run + SL yards more, Core p. 165), '
              '"yards <PC>, +<N>" (N yards more this Round) or "yards <PC>, again" (the count for the Round starts again)')
YARDS_MAX = 200                      # yards one line may give
SPRINT_SL = 20                       # an SL beyond this is a slip of the pen


FATE_FORM = ('write it as "fate <PC>, another day" (Die Another Day: alive, out of this encounter) or "fate <PC>, missed" (How Did '
             'That Miss?: the blow never landed, they carry on), Core p. 170. The option is their player\'s: if they named none, ask '
             'which; ", spent" at the end when the point is off the sheet already, "fate <PC>, undo" when it was a mistake')
FATE_HOW = {"another day": "another day", "die another day": "another day", "missed": "missed", "miss": "missed", "it missed": "missed",
            "how did that miss": "missed", "undo": "undo"}


def _fate(rest):
    """A Fate point spent to live (issue #138): "fate <PC>, another day | missed[, spent]", "fate <PC>, undo". An undo written
    after the line it takes back ("fate <PC>, another day, undo") is that undo: fate.js finds what there is to take back."""
    parts = [re.sub(r"[*_`\"“”?]", "", p).strip().rstrip(".") for p in rest.split(",")]
    if len(parts) in (3, 4) and parts[-1].lower() == "undo" and FATE_HOW.get(parts[1].lower()) in ("another day", "missed") \
            and (len(parts) == 3 or parts[2].lower() == "spent"):
        parts = [parts[0], "undo"]
    spent = len(parts) == 3 and parts[2].lower() == "spent"
    how = FATE_HOW.get(parts[1].lower()) if len(parts) == 2 or spent else None
    name = clean_name(parts[0])
    if not name or not how or (spent and how == "undo"):
        return _err(FATE_FORM)
    return {"form": "fate", "args": {"actor": name, "how": how, **({"spent": True} if spent else {})}}


def _yards(rest):
    """A PC's movement in a fight (issue #115): "yards <PC>, sprint <SL> | +<N> | again"."""
    token, _, what = rest.rpartition(",")
    name, what = clean_name(token), re.sub(r"[*_`]", "", what).strip().lower().rstrip(".")
    if not name or not what:
        return _err(YARDS_FORM)
    if "," in name:
        return _err("one PC per yards line")
    if what in ("again", "afresh", "anew", "reset"):
        return {"form": "yards", "args": {"token": name, "again": True}}
    m = re.match(r"^sprint(?:\s*,)?\s*([+-]?)\s*(\d+)(?:\s*sl)?$", what)
    if m:
        sl = int(m.group(2)) * (-1 if m.group(1) == "-" else 1)
        if abs(sl) > SPRINT_SL:
            return _err(f"an SL of -{SPRINT_SL} to +{SPRINT_SL}")
        return {"form": "yards", "args": {"token": name, "sprint": sl}}
    m = re.match(r"^\+\s*(\d+)(?:\s*(?:yd|yards?))?$", what)
    if m:
        n = int(m.group(1))
        if not 1 <= n <= YARDS_MAX:
            return _err(f"1 to {YARDS_MAX} yards")
        return {"form": "yards", "args": {"token": name, "by": n}}
    return _err(YARDS_FORM)


LUCK_HOWS = ("reroll", "sl", "act")


def _luck(rest):
    """A nemesis's Fortune (issue #98 Build 2): "luck <leader>, reroll | sl | act"."""
    who, _, how = rest.rpartition(",")
    name, how = clean_name(who), how.strip().lower().lstrip("+").replace("1 sl", "sl")
    if not name or how not in LUCK_HOWS:
        return _err('write it as "luck <leader>, reroll" (his failed Test again), "luck <leader>, sl" (+1 SL on his latest Test) '
                    'or "luck <leader>, act" (he chooses when he acts this Round)')
    if "," in name:
        return _err("one leader per luck line")
    return {"form": "luck", "args": {"who": name, "how": how}}


MOUNT_FORM = 'write it as "mount <NPC token> on <mount token>" or "dismount <NPC token>" (a PC gets on and off by their own panel)'


def _mount(rest):
    """An NPC gets on a mount (mounts #111 Build 1): "mount <NPC token> on <mount token>". malus-narrator/mount.js
    links the two, seats the rider and refuses a PC (Rule Zero) or a player's animal."""
    m = re.match(r"^(.+?)\s+on(?:to)?\s+(.+)$", rest, re.I)
    if not m:
        return _err(MOUNT_FORM)
    rider, steed = clean_name(m.group(1)), clean_name(m.group(2))
    if not rider or not steed or "," in rider or "," in steed:
        return _err(MOUNT_FORM)
    return {"form": "mount", "args": {"rider": rider, "mount": steed}}


def _dismount(rest):
    """An NPC gets off its mount (mounts #111 Build 1): "dismount <NPC token>"."""
    rider = clean_name(re.sub(r"\s+(?:from|off)\s+.+$", "", rest, flags=re.I))
    if not rider or "," in rider:
        return _err(MOUNT_FORM)
    return {"form": "dismount", "args": {"rider": rider}}


FALLS_FORM = 'write it as "falls <token>, <N> yards" or "falls <token>, all the way" (a flier that can no longer fly; its rider falls with it)'
FALL_YARDS = 500


def _falls(rest):
    """A flier that can no longer fly comes down (flying mounts #214): "falls <token>, <N> yards | all the way"."""
    token, _, far = rest.rpartition(",")
    name, far = clean_name(token), re.sub(r"[*_`]", "", far).strip().lower().rstrip(".")
    if not name or "," in name:
        return _err(FALLS_FORM)
    if re.match(r"^(?:all\s+the\s+way(?:\s+down)?|to\s+the\s+ground|down)$", far):
        return {"form": "falls", "args": {"token": name, "all": True}}
    m = re.match(r"^(\d+)\s*(?:yds?|yards?)?(?:\s+down)?$", far)
    if not m or not 1 <= int(m.group(1)) <= FALL_YARDS:
        return _err(FALLS_FORM)
    return {"form": "falls", "args": {"token": name, "yards": int(m.group(1))}}


RAILS_FORM = 'write it as "rails <carriage>" (a derailed Mining Carriage that was lifted back on its rails)'


def _rails(rest):
    """A mine train back on its rails (hops and the mine train #214 Build 2): "rails <carriage>"."""
    name = clean_name(rest)
    if not name or "," in name:
        return _err(RAILS_FORM)
    return {"form": "rails", "args": {"token": name}}


STEED_FORM = ('write it as "steed <PC>, <creature>[, "<its name>"][, war], <how it came>" (the creature: a token on the map, or an owned '
              'book\'s sheet), or "steed undo <PC>"')


def _steed(rest):
    """A mount won in the story, made a PC's own (flying mounts #214): "steed <PC>, <creature>[, "<its name>"][, war], <how
    it came>" | "steed undo <PC>"."""
    m = re.match(r"^undo\b\s*:?\s*(.+)$", rest, re.I)
    if m:
        pc = clean_name(m.group(1))
        return {"form": "steed", "args": {"pc": pc, "undo": True}} if pc and "," not in pc else _err(STEED_FORM)
    parts = [p.strip() for p in re.split(r',(?=(?:[^"“”]*["“][^"“”]*["”])*[^"“”]*$)', rest)]
    if len(parts) < 3:
        return _err(STEED_FORM)
    pc, creature, more = clean_name(parts[0]), clean_name(parts[1]), parts[2:]
    args = {"pc": pc, "creature": creature}
    for _ in range(2):
        q = re.match(r'^(?:named\s+|called\s+)?["“]([^"“”]+)["”]$', more[0].strip("*_` "), re.I) if more else None
        if q and "name" not in args:
            args["name"] = clean_name(q.group(1))[:60]
            more = more[1:]
        elif more and "war" not in args and re.match(r"^(?:trained\s+(?:for\s+)?)?war(?:[- ]trained)?$", more[0].strip("*_` "), re.I):
            args["war"] = True
            more = more[1:]
    how = re.sub(r"\s+", " ", ", ".join(more)).strip().rstrip(".").strip()
    if not pc or not creature or not how or args.get("name") == "":
        return _err(STEED_FORM)
    return {"form": "steed", "args": {**args, "how": how[:200]}}


HITCH_FORM = 'write it as "hitch <animal token> to <vehicle token>" or "unhitch <animal token>" (a player hitches their own by the panel)'


def _hitch(rest):
    """An animal of the DM's into a vehicle's harness (driven vehicles #131 Build 1): "hitch <animal> to <vehicle>"."""
    m = re.match(r"^(.+?)\s+(?:on)?to\s+(.+)$", rest, re.I)
    if not m:
        return _err(HITCH_FORM)
    animal, vehicle = clean_name(m.group(1)), clean_name(m.group(2))
    if not animal or not vehicle or "," in animal or "," in vehicle:
        return _err(HITCH_FORM)
    return {"form": "hitch", "args": {"animal": animal, "vehicle": vehicle}}


def _unhitch(rest):
    """An animal out of the harness (driven vehicles #131 Build 1): "unhitch <animal>"."""
    animal = clean_name(re.sub(r"\s+(?:from|off)\s+.+$", "", rest, flags=re.I))
    if not animal or "," in animal:
        return _err(HITCH_FORM)
    return {"form": "unhitch", "args": {"animal": animal}}


def _in_hand(rest):
    """A runaway cart, wagon or coach under control again (driven vehicles #131 Build 2): "in hand <vehicle>"."""
    m = re.match(r"^hand\b\s*:?\s*(.+)$", rest, re.I)
    vehicle = clean_name(m.group(1)) if m else ""
    if not vehicle or "," in vehicle:
        return _err('write it as "in hand <vehicle token>"')
    return {"form": "inhand", "args": {"vehicle": vehicle}}


def _crash(rest):
    """A runaway strikes something the map does not show, or its Rounds ran out with no fight on (#131 Build 2): "crash
    <vehicle>"."""
    vehicle = clean_name(rest)
    if not vehicle or "," in vehicle:
        return _err('write it as "crash <vehicle token>" (a runaway that strikes something)')
    return {"form": "crash", "args": {"vehicle": vehicle}}


INFLUENCE_FORM = 'write it as "influence on, <what makes it>" or "influence off"'


def _influence(rest):
    """Malignant Influence (Winds of Magic; magic #93): "influence on, a warpstone shard" sets it on the players' map, so
    code ticks the system's box on every cast and channel there; "influence off" clears it."""
    word, _, why = rest.partition(",")
    word = word.strip().lower()
    if word == "off" and not why.strip():
        return {"form": "influence", "args": {"on": False}}
    if word == "on":
        return {"form": "influence", "args": {"on": True, "why": why.strip()}}
    return _err(INFLUENCE_FORM)


SOUND_FORM = ('write it as "sound <bed>", "sound <named sound>", "sound battle", "sound battle off", "sound off" or '
              '"sound resume" (guide/music/sounds.md lists the beds and the named sounds)')


def _sound(rest):
    """Background sounds (#174): "sound wood" switches the bed until the next scene, "sound wolf howl" plays a named
    sound once for everyone, "sound battle" and "sound battle off" the din of a wider battle, "sound off" silence,
    "sound resume" gives the bed back to the game. The table's window knows the names (beds.js)."""
    what = " ".join(rest.strip().rstrip(".").split())
    if not what or len(what) > 40 or any(c in what for c in ',{}"'):
        return _err(SOUND_FORM)
    return {"form": "sound", "args": {"what": what.lower()}}


STANDING_FORM = ('write it as "casting <who or here>, <-10 | -1 SL [Lore] | none | off>[, N rounds | minutes | hours | days]'
                 '[, <reason>]" ("praying" for Pray Tests)')
STANDING_UNITS = {"round": "rounds", "rounds": "rounds", "minute": "minutes", "minutes": "minutes", "min": "minutes",
                  "hour": "hours", "hours": "hours", "day": "days", "days": "days"}


def _standing(kind):
    """A standing modifier (magic #93 Build 2a): "casting Lambert, -10, 6 rounds, Cloying Tongue", "casting here, +1 SL
    Ghyran, the old grove", "praying Sister Anna, none, 4 rounds, Heed My Lessons", "casting Lambert, off". Code adds it
    to every Casting and Channelling Test (casting) or Pray Test (praying) of that character, or on the players' map
    (here), a player's and a line's alike (malus-narrator/magic-pc.js standing)."""
    def parse(rest):
        parts = [p.strip() for p in re.sub(r"[*_`]", "", rest).split(",")]
        if len(parts) < 2 or not parts[0] or not parts[1]:
            return _err(STANDING_FORM)
        who = clean_name(parts[0])
        here = who.lower() in ("here", "the scene", "this place")
        args = {"kind": kind, "here": here, "who": "" if here else who}
        what = parts[1].lower().rstrip(".")
        if what == "off":
            if len(parts) > 2:
                return _err(f'"{kind} {parts[0]}, off" takes nothing after off')
            return {"form": kind, "args": {**args, "off": True}}
        if what == "none":
            args["none"] = True
        else:
            m = re.match(r"^([+-])\s*(\d+)\s*sl(?:\s+(?:to\s+|for\s+)?(.+))?$", what)
            t = re.match(r"^([+-])\s*(\d+)$", what)
            if m:
                args["sl"] = int(m.group(2)) * (-1 if m.group(1) == "-" else 1)
                lore = parts[1].strip().rstrip(".")
                args["lore"] = re.sub(r"^[+-]\s*\d+\s*sl\s*(?:to\s+|for\s+)?", "", lore, flags=re.I).strip() if m.group(3) else ""
                if not 1 <= abs(args["sl"]) <= 6:
                    return _err("an SL change of 1 to 6")
            elif t:
                args["tens"] = int(t.group(2)) * (-1 if t.group(1) == "-" else 1)
                if args["tens"] % 10 or not 10 <= abs(args["tens"]) <= 60:
                    return _err("a Difficulty change in tens, -10 to -60 or +10 to +60 (Core p. 153)")
            else:
                return _err(STANDING_FORM)
        rest_parts = parts[2:]
        if rest_parts:
            m = re.match(r"^(\d+)\s*([a-z]+)$", rest_parts[0].lower())
            if m and m.group(2) in STANDING_UNITS:
                n = int(m.group(1))
                if not 1 <= n <= 999:
                    return _err("a time of 1 to 999")
                args["for"] = {"n": n, "unit": STANDING_UNITS[m.group(2)]}
                rest_parts = rest_parts[1:]
        args["why"] = ", ".join(p for p in rest_parts if p)[:120]
        return {"form": kind, "args": args}
    return parse


def _interrupt(rest):
    """Held power broken into (magic #93 Build 2a): "interrupt Lambert, the roof comes down": the Hard Cool Test to keep
    it, as a hurt or Surprised caster gets (a PC's owed in their player's window)."""
    who, _, why = re.sub(r"[*_`]", "", rest).partition(",")
    name = clean_name(who)
    if not name:
        return _err('write it as "interrupt <who holds the power>, <what breaks in>"')
    return {"form": "interrupt", "args": {"who": name, "why": why.strip()}}


def _vent(rest):
    """Held power let go (magic #93 Build 2a): "vent Lambert", only on that PC's player's word: no test, no miscast."""
    name = clean_name(re.sub(r"[*_`]", "", rest).split(",")[0])
    if not name:
        return _err('write it as "vent <who holds the power>" (a PC only on their player\'s word)')
    return {"form": "vent", "args": {"who": name}}


def _dispel(rest):
    """The DM's switch for an NPC that knows Language (Magick) (magic #93 Build 2b): "dispel Cult Magus, off" stops code from
    dispelling the spells cast at it, "on" gives it back; a PC's dispel is their player's (magic-dispel.js)."""
    who, _, what = re.sub(r"[*_`]", "", rest).rpartition(",")
    name, word = clean_name(who), what.strip().lower().rstrip(".")
    if not name or "," in who or word not in ("on", "off"):
        return _err('write it as "dispel <NPC token>, off" (or "on"): code dispels for an NPC by itself, a PC\'s player picks')
    return {"form": "dispel", "args": {"who": name, "on": word == "on"}}


def _area(rest):
    """A spell's area that stands on the map (issue #178): "area end Cult Magus, Flock of Doom" (", dispelled": the row's own
    aftermath), "area move Cult Magus, Flock of Doom to the well". The spell may be left out when the caster has one there.
    A PC's is moved by their player (area-lasting.js)."""
    how = 'write it as "area end <caster>, <spell>" (", dispelled" after it when a dispel ended it) or "area move <caster>, <spell> to <token or place>"'
    text = re.sub(r"[*_`]", "", rest).strip().rstrip(".")
    op, _, body = text.partition(" ")
    op = op.lower()
    args = {"op": op}
    if op == "move":
        body, _, to = re.sub(r"\s+", " ", body).partition(" to ")
        args["to"] = to.strip()
    parts = [p.strip() for p in body.split(",")]
    if op == "end" and len(parts) > 1 and parts[-1].lower() == "dispelled":
        args["dispelled"] = True
        parts.pop()
    name, spell = clean_name(parts[0]), ", ".join(parts[1:])
    if op not in ("end", "move") or not name or (op == "move" and not args["to"]):
        return _err(how)
    return {"form": "area", "args": {**args, "who": name, **({"spell": spell} if spell else {})}}


def _breath(rest):
    """What sort of Breath a player's Breath spell is, the GM's to say (issue #178 Build 2): "breath Lambert, fire" (magic-pc.js)."""
    who, _, kind = re.sub(r"[*_`]", "", rest).strip().rstrip(".").rpartition(",")
    name, kind = clean_name(who), kind.strip().lower()
    if not name or "," in who or kind not in ("fire", "cold", "corrosion", "electricity", "poison", "smoke"):
        return _err('write it as "breath <PC>, fire" (or cold, corrosion, electricity, poison, smoke): what sort of Breath their spell is')
    return {"form": "breath", "args": {"who": name, "type": kind}}


def _whirlwind(rest):
    """Which of those Engaged opposes a player's Whirlwind of Death (issue #178 Build 2): "whirlwind Orc 2" (fight-whirl.js)."""
    name = clean_name(re.sub(r"[*_`]", "", rest).strip().rstrip("."))
    if not name or "," in name:
        return _err('write it as "whirlwind <foe>": the one of those Engaged with the PC who opposes its Whirlwind of Death')
    return {"form": "whirlwind", "args": {"who": name}}


def _summon(rest):
    """What a spell called up (issue #176; summon.js): "summon end Cult Magus, Raise Dead" (", dispelled"), "summon animal
    Otto, Wolf", "summon done|order <token>", "summon bodies 6 skeletons at the crypt", "summon rites|raise <name>",
    "summon longer <caster>", "summon send <caster> at <target>"."""
    how = ('write it as "summon end <caster>[, <spell>]", "summon animal <caster>, <creature>", "summon daemon <caster>, <daemon>", "summon done <creature>", "summon order <creature>, <the command>", '
           '"summon bodies <N> [skeletons] at <place>", "summon rites <name>", "summon raise <name>", "summon longer <caster>[, <spell>]" or "summon send <caster> at <target>"')
    text = re.sub(r"\s+", " ", re.sub(r"[*_`]", "", rest)).strip()
    op, _, body = text.partition(" ")
    op, args = op.lower().rstrip(":"), {}
    if op == "bodies":
        m = re.match(r"^(\d{1,2})\s*(skeletons?|bones|bod(?:y|ies)|corpses?|dead|zombies?)?\s*(?:at|by|near|in|on)\s+(.+)$", body.rstrip("."), re.I)
        if not m or int(m.group(1)) < 1:
            return _err(how)
        return {"form": "summon", "args": {"op": op, "n": int(m.group(1)), "bones": bool(re.match(r"skel|bone", m.group(2) or "", re.I)), "at": m.group(3).strip()}}
    if op == "send":
        body, _, at = body.rstrip(".").partition(" at ")
        args["at"] = at.strip()
    elif op != "order":
        body = body.rstrip(".")
    who, _, more = body.partition(",")
    who, more = clean_name(who), more.strip()
    if op in ("end", "longer"):
        parts = [p.strip() for p in more.split(",") if p.strip()]
        if op == "end" and parts and parts[-1].lower() == "dispelled":
            args["dispelled"] = True
            parts.pop()
        if parts:
            args["spell"] = ", ".join(parts)
    elif op in ("animal", "daemon"):
        op, args["creature"] = "animal", more
    elif op == "order":
        args["order"] = more
    elif op not in ("done", "rites", "raise", "send"):
        return _err(how)
    if not who or any(args.get(k) == "" for k in ("at", "creature", "order")):
        return _err(how)
    return {"form": "summon", "args": {"op": op, "who": who, **args}}


SHORT = {"condition": _condition, "engaged": _engaged, "hide": _token("hide"), "show": _token("show"), "door": _door, "light": _light,
         "sheet": _sheet, "xp": _xp, "coin": _coin, "round": _round, "ping": _ping, "options": _options, "owed": _owed, "extended": _extended, "rails": _rails, "fear": _fear("fear"), "terror": _fear("terror"), "corruption": _corruption, "disease": _disease, "drink": _drink, "grudge": _grudge, "mutate": _mutate, "fall": _fall, "advantage": _advantage, "fate": _fate, "yards": _yards, "influence": _influence, "sound": _sound, "luck": _luck, "mount": _mount, "dismount": _dismount, "falls": _falls, "steed": _steed, "hitch": _hitch, "unhitch": _unhitch, "in": _in_hand, "crash": _crash,
         "casting": _standing("casting"), "praying": _standing("praying"), "interrupt": _interrupt, "vent": _vent, "dispel": _dispel, "area": _area, "breath": _breath, "whirlwind": _whirlwind, "summon": _summon}


# ---------- what came back ----------
# A "> Move:" that ended where the mover's Walk or Run ends (npc.js planMove): the token did walk, as far as the rules let it
SHORT_WALK = re.compile(r"^(?:failed:\s*)?\[Move\]\s*(.+ walked [\d.]+ yards toward .+ and stopped [\d.]+ yards short, .+: its (?:Walk|Run|Flight|crawl) is .+)$", re.I | re.S)


def outcome(result):
    """"ok", "fact" (ok with something the DM needs), "held" (on Dustin's card, issue #97: not a failure), "failed" or
    "refused". Anything that is not a known answer counts as failed."""
    r = str(result or "").strip().lower()
    if SHORT_WALK.match(r):
        return "fact"
    if r.startswith("held"):
        return "held"
    if r.startswith("refused"):
        return "refused"
    if r.startswith("ok:"):
        return "fact"
    if r == "ok":
        return "ok"
    return "failed"


WALK_SECONDS = 10      # each "> Move:" walks at a pace and its line waits for the walk (NPC movement, #24)


def job_wait(base, items):
    """How long the bridge waits for a chore's answer: the config's wait_seconds, and 10 s more for each Move line
    (40 s more at most), so a reply with several walks is not reported as unanswered while its tokens still walk."""
    walks = sum(1 for it in items if (it.get("line") or {}).get("form") == "move")
    return float(base) + min(40, WALK_SECONDS * walks)


RESULT_MAX = 1500      # a result's length to the DM: a pair's fall with its Critical runs past 700, and its last words are who chooses (#214)


def results_of(answer, n):
    """hand.js's answer to a "do" chore (a JSON list, one result per line, in order) -> n results, or None when the
    answer is no such list (an older module, an error)."""
    try:
        got = json.loads(answer)
    except (TypeError, ValueError):
        return None
    if not isinstance(got, list):
        return None
    out = [re.sub(r"\s+", " ", str(r)).strip()[:RESULT_MAX] for r in got[:n]]
    return out + ["failed: no result came back for this line"] * (n - len(out))


def why_of(result):
    """A result without its "failed:" word (a refusal keeps "refused:")."""
    r = re.sub(r"\s+", " ", str(result or "")).strip()
    return re.sub(r"^failed\s*:\s*", "", r, flags=re.I) or "no answer"


def fail_line(item):
    return f'- "{item["text"]}": {why_of(item.get("result"))}'


def gm_line(item):
    """A line that failed twice, as the Gamemaster's windows are told of it. A mail line names no more than itself: what befell
    a letter is the DM's alone (slow mail, #183)."""
    if re.match(r">?\s*Do:\s*DM Helper mail\b", item["text"].strip(), re.I):
        return "a DM Helper mail line"
    return f"{item['text'][6:]} ({why_of(item.get('result'))})"


def fact_line(item):
    said = re.sub(r"\s+", " ", str(item.get("result") or "")).strip()
    walk = SHORT_WALK.match(said)
    fact = walk.group(1) + " (done: it goes on from there next Turn)" if walk else re.sub(r"^ok\s*:\s*", "", said, flags=re.I)
    return f'- Your line "{item["text"]}": {fact.rstrip(".")}.'


def fail_block(lines, fix=False):
    """The block for the DM: its failed lines ("- ..." from fail_line), as a "fix" turn's whole prompt or riding on top
    of the next one."""
    if not lines:
        return ""
    head = FAIL_HEAD.format(what="a change" if len(lines) == 1 else f"{len(lines)} changes")
    return "\n".join([head, *lines, FIX_TAIL if fix else RIDE_TAIL])


def fixable(items):
    """A "fix" turn can mend these failures: at least one is not a whole chore failing where no line can reach."""
    return any(i.get("why") not in UNFIXABLE for i in items)


def state_text(answer):
    """The DM Helper's status as hand.js answered it, or None when that is no status (a failure, an empty answer)."""
    a = str(answer or "").strip()
    if not a or re.match(r"^(GM only|DM Helper (error|file missing)|failed|error|skipped|no such chore)\b", a, re.I):
        return None
    return a


def state_block(text):
    return f"{STATE_HEAD}\n{str(text).strip()}"


def log_line(path, rec):
    """One JSON line in do.log (with the time). Never raises."""
    try:
        os.makedirs(os.path.dirname(path), exist_ok=True)
        line = {"t": round(time.time(), 2), "at": time.strftime("%Y-%m-%d %H:%M:%S"), **rec}
        with open(path, "a", encoding="utf-8") as f:
            f.write(json.dumps(line) + "\n")
    except Exception:
        pass
