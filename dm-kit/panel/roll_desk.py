"""The roll desk (2026-11-25, brief project-files/briefs/haiku-rolls-nudges-alerts.md, Build 1; issue #54).

Outside a fight a roll's result stops costing the story DM (Sonnet) a whole turn. With a test line the DM leaves a
short hidden [roll brief]: what a pass gives, what a failure costs, what more SL adds, what stays secret. When the roll
comes in, code picks the brief's lines the dice gave and a warm Haiku tells them in the DM's voice, in one to three
short beats; the DM's next prompt says what was told. The bridge (bridge.py, "the roll desk") does the routing: which
rolls the desk may tell, the wait for a test several PCs roll, an unasked roll, the turn through the mode's worker.
This file holds the parts that need no bridge:

- the switches per mode and the settings (panel\\roll-config.json, read fresh each time; changed on Dustin's word only;
  a missing or broken file is "sonnet" everywhere, today's way),
- the [roll brief] block: cut from a reply before anyone sees it (as a fight brief is), read, and the lines a result
  picks. Code does the sums, never the model: a failure's prompt holds no Pass line, so the desk cannot leak it;
- the DM's test lines ("> Test for <PC>: <skill>, ...") and which one a roll answers; the PCs a test waits for;
- the desk's system text (a fixed head, dm-kit\\roll\\HEAD.md, and sections cut from the DM's guide by fight_desk.cut),
  a telling's prompt, its answer read and checked by code before anyone sees it, and what the DM is told after;
- the warm process (Desk): Haiku with no tools, no MCP servers, no settings and no session, run the way the gatekeeper
  runs its own (gate.Warm, gate.warm_cmd, table_hand.child_env, the table hand's empty folder).

Generic: nothing here knows a campaign, a place, a PC or a player.
Test: python -m unittest test_roll_desk -v   (in the panel folder)
"""
import json
import os
import re
import subprocess
import threading
import time

import fight_desk as FD
import gate as G
import table_hand as TH
import usage as U

HERE = os.path.dirname(os.path.abspath(__file__))
DM_DIR = os.path.dirname(HERE)
CONFIG = os.path.join(HERE, "roll-config.json")
HEAD = os.path.join(DM_DIR, "roll", "HEAD.md")
NUDGE_HEAD = os.path.join(DM_DIR, "roll", "nudge.md")      # Build 2: the quiet table's job
WATCH_HEAD = os.path.join(DM_DIR, "roll", "watch.md")      # Build 2: a tripped watch's job
GUIDE = os.path.join(DM_DIR, "CLAUDE.md")
LOG = os.path.join(HERE, "logs", "roll-desk.log")
MODEL = TH.MODEL
MODES = ("tutorial", "campaign")
# the guided tutorial (issue #101 Build 2): the one line a telling carries while a tutorial runs (tutorial_run.desk_line)
TUTORIAL_LINE = ("[Tutorial running. Lessons not yet explained: {lessons}. If this result is the first time one of them comes up "
                 "(a first test, a failed roll and Fortune, an opposed test), add one plain out-of-character sentence on a `> ` line "
                 "naming the rule; the tips box on each screen says the rest. One at most, never one not listed.]")
# what the panel sends with a roll besides its text (malus-narrator/offers.js rollFields; brief section 2)
FIELDS = ("src", "actor", "skill", "sl", "success", "critical", "fumble", "reroll", "roll", "target", "offer")
SWITCHES = ("rolls", "nudges", "watches")   # one switch per job and mode (decision 7); Build 2 adds the last two

# The first list (brief section 4), by the start of a line in dm-kit\CLAUDE.md
SECTIONS = ["## RULE ZERO", "## Your voice", "- **Strangers by what the eye can tell", "- Be truthful with the players",
            "**When to roll", "**Fortune, Resolve and Resilience", "## Private whispers", "## Narrator voice",
            "- **Quiet scenes get a push.**", "**Alerts.**",
            # the GM guide reread (#87, 2026-12-03): the lines of "The GM guide in brief" a telling can use
            "- **The easy way is unclean.**", "- **Give with one hand", "- **A win gets its moment.**", "- **Doomings.**",
            "part:guide/rules/assistance.md"]   # guide room #108: Assistance moved out of "When to roll" into its part
DEFAULTS = {"wait_seconds": 90, "tell_timeout_seconds": 12, "per_hour": 120}
LIMITS = {"wait_seconds": (0, 600), "tell_timeout_seconds": (1, 60), "per_hour": (0, 1000)}
SWAP_TELLINGS = 12          # a fresh process takes over after this many tellings ...
SWAP_TOKENS = 30_000        # ... or once its conversation is this big
IDLE_SECONDS = 600          # a desk with nothing to tell for this long is let go
WARM_SECONDS = 90           # a fresh process must answer its warm-up within this
MAX_WORDS = 150             # a telling longer than this goes to the DM
KEEP_EXCHANGES = 6          # the last exchanges a telling's prompt carries, word for word
UNASKED_POST_SECONDS = 600  # one Table help line per player for unasked rolls in this long; later ones are only noted
WARM_UP = "This is a start-up check, not a roll. Answer exactly: READY"


# ---------- the settings ----------
def load_config(path=CONFIG):
    """roll-config.json, read fresh each time. Missing or broken: every switch "sonnet" (every roll a DM turn, as
    before this build); a switch or a mode it doesn't name is "sonnet"; a number out of range is the default."""
    c = {sw: {m: "sonnet" for m in MODES} for sw in SWITCHES}
    c.update(DEFAULTS)
    c["sections"] = list(SECTIONS)
    try:
        with open(path, encoding="utf-8-sig") as f:
            raw = json.load(f)
    except Exception:
        return c
    if not isinstance(raw, dict):
        return c
    for sw in SWITCHES:
        v = raw.get(sw)
        if isinstance(v, dict):
            for m in MODES:
                s = v.get(m)
                if isinstance(s, str) and s.strip().lower() in ("haiku", "sonnet"):
                    c[sw][m] = s.strip().lower()
    for k, d in DEFAULTS.items():
        v = raw.get(k)
        if isinstance(v, (int, float)) and not isinstance(v, bool) and LIMITS[k][0] <= v <= LIMITS[k][1]:
            c[k] = v
    if isinstance(raw.get("sections"), list) and raw["sections"] and all(isinstance(s, str) and s.strip()
                                                                        for s in raw["sections"]):
        c["sections"] = list(raw["sections"])
    return c


def switch(c, mode, what="rolls"):
    return ((c or {}).get(what) or {}).get(mode, "sonnet")


ON_LINE = "[Roll desk: on. Leave a roll brief with each test (look-up: guide/rolls/roll-brief.md, brought with this line).]"
JOB_WORDS = {"rolls": ("rolls", "a roll brief with each test"),
             "nudges": ("quiet nudges", "an [if quiet] list when you set a scene"),
             "watches": ("watches", "mine: true on a watch that is yours to tell")}


def on_line(jobs):
    """The line that tells a conversation which of the desk's jobs are on ("" for none). Rolls alone: Build 1's line."""
    jobs = [j for j in SWITCHES if j in (jobs or ())]
    if not jobs:
        return ""
    if jobs == ["rolls"]:
        return ON_LINE
    what = and_list([JOB_WORDS[j][0] for j in jobs])
    leave = and_list([JOB_WORDS[j][1] for j in jobs])
    parts = and_list((["guide/rolls/roll-brief.md"] if "rolls" in jobs else [])
                     + (["guide/rolls/nudges.md"] if set(jobs) & {"nudges", "watches"} else []))
    return f"[Roll desk: on for {what}. Leave {leave} (look-up: {parts}, brought with this line).]"


# ---------- the system text ----------
def system_text(guide_path=GUIDE, head_path=HEAD, sections=SECTIONS, jobs=(NUDGE_HEAD, WATCH_HEAD)):
    """(the desk's instructions, the sections the guide no longer has): the head, each other job's own head (Build 2:
    the quiet table, a tripped watch), then the cut. Raises when a file cannot be read."""
    with open(guide_path, encoding="utf-8") as f:
        guide = f.read()
    heads = []
    for path in (head_path,) + tuple(jobs or ()):
        with open(path, encoding="utf-8") as f:
            heads.append(f.read().strip())
    cut, missing = FD.cut(guide, sections, os.path.dirname(os.path.abspath(guide_path)))
    return "\n\n".join(heads) + "\n\n" + cut, missing


# ---------- the [roll brief] block ----------
BRIEF = re.compile(r"\[\s*roll\s+brief\s*\](.*?)(?:\[\s*/\s*roll\s+brief\s*\]|\Z)", re.I | re.S)
OPEN_TAG = re.compile(r"\[\s*roll\s+brief\s*\]", re.I)
CLOSE_TAG = re.compile(r"\[\s*/\s*roll\s+brief\s*\]", re.I)
KEY = re.compile(r"^[ \t]*(?:[-*][ \t]+)?\**[ \t]*(test(?:[ \t]+for[ \t]+[^:]+?)?|pass|critical|finds|fail|fumble|private|"
                 r"never|then)[ \t]*([+-][ \t]*\d+)?[ \t]*\**[ \t]*:[ \t]*\**[ \t]*(.*)$", re.I)
MINE = re.compile(r"^\W*mine\W*$", re.I)
# a key that lost its colon: "Pass +2 the door ..." or a key alone on its line (a line that only starts with "Then" is
# the line before it going on)
KEY_WORD = re.compile(r"^[ \t]*(?:[-*][ \t]+)?\**[ \t]*(?:(?:pass|fail)[ \t]*[+-][ \t]*\d+\b|"
                      r"(?:test|pass|critical|finds|fail|fumble|private|never|then)\**[ \t]*$)", re.I)


def _tidy(text):
    return re.sub(r"\n{3,}", "\n\n", text).strip()


def take_briefs(text):
    """(the reply without its [roll brief] blocks, [each brief's body]). An unclosed block runs to the end: never shown."""
    found = [m.group(1).strip() for m in BRIEF.finditer(text or "")]
    if not found:
        return text, []
    return _tidy(BRIEF.sub("", text)), [b for b in found if b]


def open_brief(text):
    """A [roll brief] block opened and not yet closed (an early beat waits for the rest)."""
    t = text or ""
    return len(OPEN_TAG.findall(t)) > len(CLOSE_TAG.findall(t))


def is_mine(value):
    return isinstance(value, str) and bool(MINE.match(value))


def parse_brief(body):
    """One brief's lines: {test: {who, skill} | None, pass, plus: [(N, text)], critical, finds: [..] | None, fail,
    minus: [(-N, text)], fumble, private, never, then, bad: why it can't be read | None}. A line with no key goes on
    the line before it."""
    b = {"test": None, "pass": None, "plus": [], "critical": None, "finds": None, "fail": None, "minus": [],
         "fumble": None, "private": False, "never": None, "then": None, "bad": None}
    last = None
    seen = 0
    for raw in str(body or "").replace("−", "-").replace("–", "-").splitlines():
        line = raw.strip()
        if not line:
            continue
        m = KEY.match(line)
        if not m:
            if KEY_WORD.match(line):
                b["bad"] = b["bad"] or f'"{line[:40]}" (a key needs its colon)'
                last = None
                continue
            if last is None:
                b["bad"] = b["bad"] or f'a line before any key ("{line[:40]}")'
                continue
            _append(b, last, line)
            continue
        key, num, val = m.group(1).lower(), m.group(2), m.group(3).strip().strip("*").strip()
        seen += 1
        if key.startswith("test"):
            who = re.sub(r"^test[ \t]+for[ \t]+", "", m.group(1), flags=re.I) if key != "test" else ""
            if not who and ":" in val:
                who, val = val.split(":", 1)
            b["test"] = {"who": who.strip(), "skill": val.strip()}
            last = None
            continue
        n = int(num.replace(" ", "")) if num else None
        if n is not None and not ((key == "pass" and n > 0) or (key == "fail" and n < 0)):
            b["bad"] = b["bad"] or f'"{line[:40]}" (only "Pass +N" and "Fail -N" take a number)'
            last = None
            continue
        if key == "pass" and n is not None:
            b["plus"].append([n, val])
            last = ("plus", len(b["plus"]) - 1)
        elif key == "fail" and n is not None:
            b["minus"].append([n, val])
            last = ("minus", len(b["minus"]) - 1)
        elif key == "private":
            b["private"] = val.lower().strip(" .!") in ("yes", "y", "true", "on")
            last = None
        elif key == "finds":
            b["finds"] = val
            last = ("finds", None)
        else:
            b[key] = val if b[key] is None else f"{b[key]} {val}"
            last = (key, None)
    if not seen and not b["bad"]:
        b["bad"] = "no lines"
    if isinstance(b["finds"], str):
        b["finds"] = [f.strip() for f in re.split(r"\s*;\s*", b["finds"]) if f.strip()] or None
    b["plus"] = [(n, t) for n, t in sorted(b["plus"], key=lambda x: x[0])]
    b["minus"] = [(n, t) for n, t in sorted(b["minus"], key=lambda x: -x[0])]
    return b


def _append(b, last, line):
    key, i = last
    if i is None:
        b[key] = f"{b[key]} {line}".strip() if b[key] else line
    else:
        b[key][i][1] = f"{b[key][i][1]} {line}".strip()


def picks(brief, result):
    """What a result gets from its brief: ("tell", [(label, text)]) with Private, Never and Then after the outcome's
    own lines, or ("dm", why). result: {sl, success, critical, fumble}. A pass: Pass, every Pass +N reached, Critical,
    the first 1 + SL Finds. A failure: Fail, every Fail -N reached, Fumble. A critical or a fumble the brief has no line
    for, a side with no line, a line that says "mine", a brief that can't be read: the DM's."""
    if brief is None:
        return "dm", "no roll brief"
    if brief.get("bad"):
        return "dm", f"the brief can't be read: {brief['bad']}"
    sl = _int(result.get("sl"))
    if result.get("success"):
        if not brief.get("pass"):
            return "dm", "the brief has no Pass line"
        out = [("Pass", brief["pass"])]
        out += [(f"Pass +{n}", t) for n, t in brief.get("plus") or [] if sl >= n]
        if result.get("critical"):
            if not brief.get("critical"):
                return "dm", "a critical, and the brief has no Critical line"
            out.append(("Critical", brief["critical"]))
        if brief.get("finds"):
            out.append(("Finds", "; ".join(brief["finds"][:1 + max(0, sl)])))
    else:
        if not brief.get("fail"):
            return "dm", "the brief has no Fail line"
        out = [("Fail", brief["fail"])]
        out += [(f"Fail {n}", t) for n, t in brief.get("minus") or [] if sl <= n]
        if result.get("fumble"):
            if not brief.get("fumble"):
                return "dm", "a fumble, and the brief has no Fumble line"
            out.append(("Fumble", brief["fumble"]))
    if brief.get("then"):
        out.append(("Then", brief["then"]))
    mine = next((label for label, t in out if is_mine(t)), None)
    if mine:
        return "dm", f'"{mine}: mine"'
    if brief.get("private"):
        out.append(("Private", "yes"))
    if brief.get("never"):
        out.append(("Never", brief["never"]))
    return "tell", out


def _int(v):
    try:
        return int(float(str(v).replace("+", "").strip()))
    except (TypeError, ValueError):
        return 0


# ---------- the DM's test lines and the roll that answers one ----------
TEST_LINE = re.compile(r"^[ \t]*>[ \t]*\**[ \t]*Test(?:[ \t]+for[ \t]+([^:*\n]+?))?[ \t]*\**[ \t]*:[ \t]*\**[ \t]*(.+)$",
                       re.I | re.M)
EVERYONE = re.compile(r"^(?:every(?:one|body)|all|all of you|each|each of you|you all|the party|the group|the table|both|"
                      r"both of you|all \w+ of you|the \w+ of you|party|group)$", re.I)
GROUP_WORDS = re.compile(r"\b(?:every(?:one|body)|all of you|each of you|you all|you both|both of you|the party|"
                         r"the group|all (?:two|three|four|five|six) of you|the (?:two|three|four|five|six) of you|"
                         r"each of them|all of them)\b", re.I)
RESULT = re.compile(r"^\s*(\S+) rolled (.+?): (\d+) against (\d+), ([+-]?\d+) SL\b")
# An Opposed or an Extended Test on a test line (tests-engine.js lineEnds, #90 Build 2): code rolls the other side or keeps
# the running total, and the roll goes to the DM with it, never to the desk.
# The same grammar as lineEnds: "against N" (1 to 200), "against <who>'s <test>" (or "<who>s' <test>"), "extended N" (1 to 30).
AGAINST_N = re.compile(r"^against\s+(\d{1,3})\s*%?$", re.I)
AGAINST_WHO = re.compile(r"^against\s+.+?(?:'s|s')\s+\S", re.I)
EXTENDED_N = re.compile(r"^extended\s+(\d{1,2})(?:\s*SL)?$", re.I)


def dm_end(part):
    """Is this part of a test line one of the DM's endings (an Opposed or an Extended Test)?"""
    p = str(part or "").strip()
    m = AGAINST_N.match(p)
    if m:
        return 1 <= int(m.group(1)) <= 200
    if AGAINST_WHO.match(p):
        return True
    m = EXTENDED_N.match(p)
    return bool(m) and 1 <= int(m.group(1)) <= 30


def first_name(s):
    """"Miri Starling" -> "miri"; "Miri (Tutorial)" -> "miri" (offers.js firstName)."""
    return (re.split(r"[\s(]+", str(s or "").strip().lower()) or [""])[0]


def norm(s):
    """A test's name as offers.js compares it: lower case, dashes plain, no trailing " test"."""
    s = str(s or "").lower().replace("−", "-").replace("–", "-").strip()
    return re.sub(r"\s+test$", "", s).strip()


def names_in(who):
    """What the "for ..." part of a test line names: (everyone, [first names]) (offers.js namesIn)."""
    s = str(who or "").replace("*", "").strip()
    if not s:
        return False, []
    parts = [p.strip() for p in re.split(r"\s*(?:,|&|/|\band\b|\bor\b|\+)\s*", s, flags=re.I) if p.strip()]
    if any(EVERYONE.match(p) for p in parts):
        return True, []
    return False, list(dict.fromkeys(n for n in (first_name(p) for p in parts) if n))


def _paragraph(lines, i):
    """The prose a test line on line i belongs to: the paragraph it ends, else the one before it (offers.js)."""
    def prose(j):
        out = []
        while j >= 0 and lines[j].strip():
            if not lines[j].strip().startswith(">"):
                out.insert(0, lines[j])
            j -= 1
        return "\n".join(out), j
    text, stop = prose(i - 1)
    if not text.strip():
        j = stop
        while j >= 0 and not lines[j].strip():
            j -= 1
        if j >= 0:
            text, _ = prose(j)
    return text


def guess_who(para, pcs):
    """The one PC first name in a paragraph with no word for the whole group, else "" (offers.js guessWho)."""
    text = re.sub(r"[*_]", "", str(para or ""))
    if GROUP_WORDS.search(text):
        return ""
    names = list(dict.fromkeys(n for n in (first_name(p) for p in pcs or []) if len(n) > 1))
    found = [n for n in names if re.search(rf"(?<![^\W\d_]){re.escape(n)}(?![^\W\d_])", text, re.I)]
    return found[0] if len(found) == 1 else ""


def test_lines(raw, pcs=(), every=False):
    """The DM's test lines in a reply, in order: [{line, who, skill, names, everyone}]. "Attack on <token>" lines are
    the fight engine's, never the desk's, and are left out, and so are Opposed and Extended Tests (the DM's; every: those
    too). An unnamed line goes to the one PC its paragraph names."""
    text = str(raw or "")
    lines = text.splitlines()
    out = []
    for i, line in enumerate(lines):
        m = TEST_LINE.match(line)
        if not m:
            continue
        parts = re.split(r"\s*[,;]\s*(?![^()]*\))", m.group(2).replace("*", "").replace("\u2019", "'").strip())
        skill = parts[0].strip()
        if re.search(r"\battack\b|\s+on\s+\S", skill, re.I):
            continue                     # "Attack on Bandit 2", "Sword on Bandit 2": fights by code
        if not every and any(dm_end(p) for p in parts[1:]):
            continue                     # "Cool, against the Orc's Intimidate", "Pick Lock, extended 5": the DM's
        everyone, names = names_in(m.group(1))
        if not everyone and not names:
            g = guess_who(_paragraph(lines, i), pcs)
            names, everyone = ([g], False) if g else ([], True)
        out.append({"line": line.strip(), "who": (m.group(1) or "").strip(), "skill": skill, "names": names,
                    "everyone": everyone})
    return out


def pair_briefs(tests, briefs):
    """Which brief belongs to which test line: by its Test: line (who and skill), else in order when there are as many
    briefs as tests, else one brief with one test. Returns [brief or None] beside tests."""
    parsed = [parse_brief(b) for b in briefs]
    out = [None] * len(tests)
    loose = []
    for b in parsed:
        t = b.get("test")
        if not t:
            loose.append(b)
            continue
        everyone, names = names_in(t["who"])
        for i, tl in enumerate(tests):
            if out[i] is None and skill_matches(tl["skill"], t["skill"]) and (
                    not names or everyone or set(names) & set(tl["names"]) or tl["everyone"]):
                out[i] = b
                break
    free = [i for i, b in enumerate(out) if b is None]
    if loose and (len(loose) == len(free) or len(free) == 1 and len(loose) == 1):
        for i, b in zip(free, loose):
            out[i] = b
    return out


def skill_matches(test_skill, rolled):
    """A roll of `rolled` (the skill or test title the panel sent) is the test `test_skill`: the same name, or one is
    the other with its speciality ("Melee" and "Melee (Basic)"). "Charm" is not "Charm Animal"."""
    a, b = norm(test_skill), norm(rolled)
    if not a or not b:
        return False
    if a == b:
        return True
    short, long_ = sorted((a, b), key=len)
    return any(long_.startswith(short + sep) for sep in (" (", " -", ":"))


def names_skill(text, skill):
    """The DM's words name the rolled skill (the unasked roll's first guard): "Perception", or "Melee" of "Melee
    (Basic)", as a word."""
    s = norm(skill)
    if not s:
        return False
    words = {s, s.split(" (")[0].strip()}
    return any(w and re.search(rf"(?<![^\W\d_]){re.escape(w)}(?![^\W\d_])", str(text or ""), re.I) for w in words)


def result_of(text, f=None):
    """{pc, what, roll, target, sl} read from a roll's line ("Miri rolled Perception: 23 against 30, +1 SL, ..."),
    the panel's fields filling what the line lacks."""
    f = f or {}
    m = RESULT.match(str(text or ""))
    r = {"pc": first_name(f.get("actor") or (m.group(1) if m else "")), "what": (m.group(2) if m else f.get("skill")) or "",
         "roll": m.group(3) if m else f.get("roll"), "target": m.group(4) if m else f.get("target"),
         "sl": _int(m.group(5)) if m else _int(f.get("sl"))}
    return r


SEEN_KINDS = ("move", "door", "vital", "condition", "item", "chat", "travel")


def desk_events(events, pcs=()):
    """The table's changes the players could see, for the desk's prompt: no hidden token, no door only the GM
    touched, no offstage clock or wage, no NPC's Wounds, conditions or kit, no post no person typed (the DM's own
    digest keeps them all)."""
    names = {first_name(p) for p in pcs or ()} - {""}
    out = []
    for e in events or []:
        if not isinstance(e, dict) or e.get("kind") not in SEEN_KINDS or e.get("hidden"):
            continue
        k = e["kind"]
        if k == "door" and e.get("gm") or k == "chat" and e.get("machine"):
            continue
        if k in ("vital", "condition", "item") and not (e.get("pc") or first_name(e.get("actor")) in names):
            continue
        out.append(e)
    return out


def fact_line(text, f=None):
    """The unasked roll for the DM's digest: "<PC> rolled <skill> unasked: 34 against 45, +1 SL." """
    r = result_of(text, f)
    name = (str((f or {}).get("actor") or "").split() or [r["pc"].title()])[0]
    if r["roll"] is None or r["target"] is None:
        return f"{name} rolled {r['what'] or 'a test'} unasked." if r["what"] else f"{str(text).strip()} (unasked)"
    return f"{name} rolled {r['what']} unasked: {r['roll']} against {r['target']}, {r['sl']:+d} SL."


def unasked_help(pc):
    """The Table help line to the player alone."""
    return (f"The DM didn't ask for that roll. Tell the DM what {pc} does, and it will call for a test if one is "
            "needed.")


# ---------- a telling: its prompt, its answer, what the DM is told ----------
# a hand-back with its "> " or without (PC step 2, 2026-11-25: Haiku left the "> " off, and code told the table it)
HANDBACK = re.compile(r"^[ \t]*(?:>[ \t]*)?\**[ \t]*Desk[ \t]*:[ \t]*\**[ \t]*to[ \t]+the[ \t]+DM\b[ \t:,-]*(.*)$", re.I | re.M)
SELF = re.compile(r"\bDesk[ \t]*:|\bthe[ \t]+DM\b|\broll[ \t]+desk\b", re.I)      # the desk speaking of itself
# The desk's working-out in a telling (2026-12-23: "The pass line applies at +3 SL, and the +2 line sits beneath it ...",
# told to the table): one of the brief's lines by its name ("the Pass +2 line"), or SL anywhere but on a "> " line.
BRIEF_LINE = re.compile(r"\b(?i:the|an?|no|its|this|that)[ \t]+[`\"*]*(?:(?i:pass|fail)(?:[ \t]*[+-]\d+)?|Critical|Fumble|Finds|"
                        r"Then|Never|Private)[`\"*]*[ \t]+line\b|[+-]\d+[`\"*]*[ \t]+line\b", re.M)
SL_TOLD = re.compile(r"^(?![ \t]*>).*?(\bSLs?\b|\b[Ss]uccess[ \t]+[Ll]evels?\b)", re.M)
MACHINE = re.compile(r"^[ \t]*>[ \t]*\**[ \t]*(Test\b|Roll[ \t]+for\b|Combat\b|Attack\b|Damage\b|Heal\b|Cast\b|Channel\b|Pray\b|Table\b|Do\b|Fight[ \t]*:)",
                     re.I | re.M)
ANY_BRIEF = re.compile(r"\[\s*/?\s*(?:roll|fight)\s+brief\s*\]|\[\s*/?\s*if\s+quiet\s*\]", re.I)
WHISPER = re.compile(r"\[whisper\s*(?:to\s+)?([^\]]*)\]\s*(.*?)\s*(?:\[/whisper\]|(?=\[whisper\b)|$)", re.S | re.I)   # bridge.WHISPER_BLOCK
TAG = re.compile(r"\{\s*([^}/]+?)\s*(?:/[mf])?\s*\}")


def desk_view(block):
    """The roller's "In view" block as the desk may see it: without the "Hidden from" line (the DM's alone) and
    without a stranger's real name."""
    out = []
    for line in str(block or "").splitlines():
        if re.match(r"^\s*-\s*Hidden from\b", line, re.I):
            continue
        out.append(re.sub(r"\(real name [^;)]*;\s*", "(", line))
    return "\n".join(out).strip()


def exchanges_text(history, n=KEEP_EXCHANGES, cut=1500):
    """The last n exchanges the whole table could read, word for word (table_hand.public_entries), one line each."""
    groups, cur = [], []
    for e in TH.public_entries(history):
        if e["role"] != "dm" and cur and cur[-1]["role"] == "dm":
            groups.append(cur)
            cur = []
        cur.append(e)
    if cur:
        groups.append(cur)
    return "\n".join(TH.line_of(e, cut) for g in groups[-n:] for e in g)


def and_list(xs):
    """["Gundrik", "Miri", "Lambert"] -> "Gundrik, Miri and Lambert"."""
    xs = list(xs)
    return xs[0] if len(xs) == 1 else ", ".join(xs[:-1]) + " and " + xs[-1] if xs else ""


def tell_prompt(test_line, rolls, exchanges="", digest="", views=(), reroll=False, silent=(), before=(), tutorial=""):
    """One telling's prompt. rolls: [{"name": the roller as the line says, "text": the result line, "lines": [(label,
    text)] code picked}]; silent: the PCs the test named who did not roll; before: those whose result was told before
    (a reroll, a late roller). Nothing else of the brief, the DM's records or cards goes in."""
    private = any(lab == "Private" for r in rolls for lab, _ in r["lines"])
    names = [r["name"] for r in rolls]
    parts = ["[Roll desk. Nobody typed this. Tell the table these results now, in the DM's voice, from the DM's own "
             "lines below and nothing else.]"]
    if tutorial:                                # the guided tutorial's line (issue #101 Build 2), from the bridge
        parts.append(tutorial)
    if test_line:
        parts.append(f"The test the DM called: {test_line}")
    for r in rolls:
        body = "\n".join(f"- {lab}: {txt}" for lab, txt in r["lines"])
        parts.append(f"Result: {r['text']}\nThe DM's lines for {r['name']} (tell these, nothing more):\n{body}")
    if reroll:
        parts.append("This result is a reroll (Fortune or a Dark Deal): it replaces the one told before. Tell it as "
                     "the result that now stands.")
    if exchanges:
        parts.append("The last exchanges at the table, word for word:\n" + exchanges)
    if digest:
        parts.append(digest)
    for v in views or ():
        v = desk_view(v)
        if v:
            parts.append(v)
    who = and_list(names)
    tail = []
    if private:
        tail.append("Private: tell each result wholly inside its roller's own [whisper <PC>] ... [/whisper] block, and "
                    "nothing outside it: the rest of the table hears none of it.")
    else:
        tail.append("Not private: tell it in the open for the whole table, with no whisper block.")
    if len(rolls) > 1:
        tail.append("Several results, each complete as given: give each roller their own beat, in the order given, "
                    "with their name in its first sentence (\"Gundrik sees ...\"), never as a label (\"Gundrik:\"). A "
                    "failure beside a pass is told as what that PC doesn't notice or get, or how things look to them "
                    "(\"To Miri the road looks empty\"), never as the world being other than the pass shows.")
    silent, before = [str(n) for n in silent or () if n], [str(n) for n in before or () if n]
    own = (f" as {who}'s own, with {who}'s name in its first sentence (\"{names[0]} sees ...\"), never as a label"
           if len(names) == 1 else "")
    if silent:
        tail.append(f"{and_list(silent)} did not roll: tell {who}'s result alone{own}, and nothing of "
                    f"{and_list(silent)}'s. Nothing is missing.")
    if before:
        tail.append(f"{and_list(before)}'s result was told before: tell {who}'s alone now{own if not silent else ''}.")
    tail.append("Only what the world shows: never what a PC does, even in passing (\"when you lift it\", \"as you "
                "lean closer\"), thinks or feels.")
    end = names[0] if len(names) == 1 else f"one of them ({' or '.join(names)})"
    parts.append(" ".join(tail) + "\n" + "Answer with the telling only, from its first word (never which lines apply, or "
                 "why): one to three short beats, about 80 words, ending on the Then line if the DM wrote one, else on "
                 f"one question to {end} by name. If you can't tell it from these lines alone, answer only this line: "
                 "> Desk: to the DM <why>")
    return "\n\n".join(parts)


def take_handback(text):
    m = HANDBACK.search(text or "")
    if not m:
        return text, None
    return _tidy(HANDBACK.sub("", text)), " ".join(m.group(1).replace("*", " ").split()) or "no reason given"


def whispers_in(text):
    """[(first names, body)] of the whisper blocks in a telling."""
    out = []
    for m in WHISPER.finditer(text or ""):
        names = [first_name(n) for n in re.split(r",|&|\band\b", m.group(1)) if n.strip()]
        out.append((names, m.group(2).strip()))
    return out


def words(text):
    return len(re.findall(r"\S+", WHISPER.sub(lambda m: m.group(2), str(text or ""))))


def named_in_story(text, name):
    """The name in a sentence that is not a question: "Gundrik sees a cart", not only "What do you do, Gundrik?"."""
    return any(re.search(rf"\b{re.escape(name)}\b", s, re.I) and not s.strip().endswith("?")
               for s in re.findall(r"[^.!?\n]+[.!?]*", str(text or "")))


def check_telling(text, rollers, private=False, pcs=(), several=False):
    """Why code won't deliver a telling (a reason in words), or None: a machine line or a brief block in it, the desk
    speaking of itself or of how it chose its lines, over MAX_WORDS words, a PC's voice tag or a PC's name as a label
    ("Miri: ..."), a whisper to someone who didn't roll; with Private: yes, every result in its roller's own whisper
    (read_answer drops what is outside them); without it, no whisper at all and, in a test for several PCs (several),
    each roller named in the story, not only asked."""
    t = str(text or "")
    if ANY_BRIEF.search(t):
        return "a brief block in the telling"
    m = MACHINE.search(t)
    if m:
        return f'a machine line ("> {m.group(1).strip()}")'
    m = SELF.search(t)
    if m:
        return f'the desk speaking of itself ("{m.group(0).strip()}")'
    m = BRIEF_LINE.search(t) or SL_TOLD.search(t)
    if m:
        return f'the desk\'s working-out ("{m.group(m.lastindex or 0)}")'
    n = words(t)
    if n > MAX_WORDS:
        return f"{n} words, over {MAX_WORDS}"
    who = {first_name(r) for r in rollers} - {""}
    pc_names = who | ({first_name(p) for p in pcs or ()} - {""})
    for tag in TAG.findall(t):
        if first_name(tag) in pc_names:
            return f"a voice tag for a PC ({{{tag}}})"
    for m in re.finditer(r"^[ \t]*\**[ \t]*([^\W\d_][\w'-]*)[ \t]*\**[ \t]*:", t, re.M):
        if first_name(m.group(1)) in pc_names:           # PC step 3: "Miri: To Miri the road ...", read aloud as a label
            return f'a PC\'s name as a label ("{m.group(1)}:")'
    ws = whispers_in(t)
    for names, _ in ws:
        if not names or any(nm not in who for nm in names):
            return "a whisper to someone who did not roll"
    if private:
        if not ws:
            return "a private result told in the open"
        if any(len(names) != 1 for names, _ in ws) or who - {names[0] for names, _ in ws}:
            return "a private result not in its roller's own whisper"
        if any(not body for _, body in ws):
            return "an empty whisper"
        return None
    if ws:
        return "a whisper in a test that is not private"
    if several or len(who) > 1:
        unnamed = [r for r in rollers if first_name(r) and not named_in_story(t, first_name(r))]
        if unnamed:
            return f"{', '.join(first_name(r).title() for r in unnamed)} not named in a telling for several PCs"
    return None


def private_part(text):
    """A private telling as delivered: its whisper blocks alone. A bare line outside them (a "> " result line, a
    "<PC> goes still") would tell the rest of the table something, or speak for the PC."""
    return "\n\n".join(m.group(0).strip() for m in WHISPER.finditer(text or ""))


def read_answer(ans, rollers, private=False, pcs=(), several=False):
    """("tell", the telling) | ("back", the desk's reason) | ("bad", why code refused it). several: the test named
    more PCs than these rollers (one did not roll, or was told before)."""
    text = str(ans or "").strip()
    if not text:
        return "bad", "an empty answer"
    _, reason = take_handback(text)
    if reason:
        return "back", reason
    why = check_telling(text, rollers, private, pcs, several)
    if why:
        return "bad", why
    return "tell", _tidy(private_part(text) if private else text)


def told_entry(results, telling):
    """One record for the DM's "Told" block: the result lines and the telling, its whisper parts marked."""
    public = " ".join(WHISPER.sub("", telling).split())
    return {"results": list(results), "public": public,
            "whispers": [(names, " ".join(body.split())) for names, body in whispers_in(telling)]}


TOLD_HEAD = ("[Told to the table by the roll desk since your last reply, in your voice, from your roll brief. Nobody "
             "typed this. Carry on from it; never tell it again.]")
NOTHING_TOLD = "[The roll desk told nothing of the roll result(s) below: answer them as usual.]"
NOTHING_LEFT = "the Rule Zero check left nothing of it"
NOTHING_TOLD_ALERT = "[The roll desk told nothing of the alert(s) below: answer them as usual.]"


TOLD_HEAD_ALL = ("[Told to the table by the roll desk since your last reply, in your voice, from your own notes (a roll "
                 "brief, your [if quiet] list, a watch's note). Nobody typed this. Carry on from it; never tell it again.]")


def told_block(entries):
    """The block on top of the DM's next prompt, "" with nothing told. Rolls alone keep Build 1's head; a nudge or a
    watch the desk told (Build 2) names the notes it came from."""
    if not entries:
        return ""
    lines = [TOLD_HEAD if all(e.get("job", "roll") == "roll" for e in entries) else TOLD_HEAD_ALL]
    for e in entries:
        for r in e["results"]:
            lines.append(f"- {r}")
        if e["public"]:
            lines.append(f'  Told: "{e["public"]}"')
        for names, body in e["whispers"]:
            lines.append(f'  Whispered to {" and ".join(n.title() for n in names)}: "{body}"')
        if not e["public"] and not e["whispers"]:
            lines.append("  Told: nothing (the desk judged it not worth a word).")
    return "\n".join(lines)


# ---------- Build 2: the [if quiet] list (brief section 8) ----------
QUIET_BLOCK = re.compile(r"\[\s*if\s+quiet\s*\](.*?)(?:\[\s*/\s*if\s+quiet\s*\]|\Z)", re.I | re.S)
QUIET_OPEN = re.compile(r"\[\s*if\s+quiet\s*\]", re.I)
QUIET_CLOSE = re.compile(r"\[\s*/\s*if\s+quiet\s*\]", re.I)
MAX_PUSHES = 5              # the guide asks for two or three; more are dropped
PUSH_CHARS = 400


def take_quiet(text):
    """(the reply without its [if quiet] blocks, the pushes of the last block or None when there was none). Each push is
    a "- " line; a line with no dash goes on the push before it. An unclosed block runs to the end: never shown."""
    found = [m.group(1) for m in QUIET_BLOCK.finditer(text or "")]
    if not found:
        return text, None
    pushes = []
    for raw in found[-1].splitlines():
        line = raw.strip()
        if not line:
            continue
        m = re.match(r"^(?:[-*•]|\d+[.)])\s*(.*)$", line)
        if m:
            pushes.append(m.group(1).strip())
        elif pushes:
            pushes[-1] = f"{pushes[-1]} {line}"
        else:
            pushes.append(line)
    pushes = [p[:PUSH_CHARS].strip() for p in pushes if p.strip()][:MAX_PUSHES]
    return _tidy(QUIET_BLOCK.sub("", text)), pushes


def open_quiet(text):
    t = text or ""
    return len(QUIET_OPEN.findall(t)) > len(QUIET_CLOSE.findall(t))


COMBAT_START = re.compile(r"^[ \t]*>[ \t]*\**[ \t]*Combat[ \t]*:[ \t]*\**[ \t]*start\b", re.I | re.M)


# ---------- Build 2: the nudge (brief section 9) ----------
NUDGE_WORDS = 30            # an ASK question
PUSH_WORDS = 100            # a PUSH told in one or two beats
SPOTLIGHT_LINES = 12        # the player lines counted for who has had least to do
NUDGE_EXCHANGES = 8
ASK_PREFIX = re.compile(r"^\s*\[As ([^,\]]+?)(?:,\s*played by [^\]]+?)?\]", re.I)     # panel.js send() (gate.PREFIX)


def spotlight(history, pcs, n=SPOTLIGHT_LINES):
    """[(first name, how many of the last n player lines and rolls were that PC's)] for each PC at the table, in the
    table's order. A line a GM typed with no PC counts for nobody."""
    names = list(dict.fromkeys(first_name(p) for p in pcs or () if first_name(p)))
    count = dict.fromkeys(names, 0)
    lines = [e for e in TH.public_entries(history) if e["role"] in ("player", "roll")][-n:]
    for e in lines:
        t = str(e.get("text") or "")
        m = ASK_PREFIX.match(t) if e["role"] == "player" else None
        pc = first_name(m.group(1)) if m else result_of(t)["pc"] if e["role"] == "roll" else ""
        if pc in count:
            count[pc] += 1
    return [(nm, count[nm]) for nm in names]


def least(counts):
    """The first names with the fewest lines (several when they tie)."""
    if not counts:
        return []
    low = min(c for _, c in counts)
    return [nm for nm, c in counts if c == low]


def unanswered(history, last):
    """The first name the desk asked at its last nudge ({"pc", "t"}) when that PC has typed or rolled nothing since,
    else None: that PC is not asked again (PC step 2026-11-26: the same question three times running)."""
    if not last or not last.get("pc"):
        return None
    pc, t = first_name(last["pc"]), float(last.get("t") or 0)
    for e in TH.public_entries(history):
        if e["role"] not in ("player", "roll") or float(e.get("t") or 0) <= t:
            continue
        txt = str(e.get("text") or "")
        m = ASK_PREFIX.match(txt) if e["role"] == "player" else None
        if (first_name(m.group(1)) if m else result_of(txt)["pc"] if e["role"] == "roll" else "") == pc:
            return None
    return pc


def nudge_prompt(minutes, exchanges="", held=(), counts=(), asked=None, pushes=(), used=(), waiting=None):
    """The quiet table's prompt: the last exchanges, held chat, who is at the table and how many of the last lines each
    PC had, the DM's hanging question, the unused pushes (numbered as the DM wrote them). The menu ends it."""
    parts = [f"[Roll desk: a quiet table. Nobody typed this. Nobody at the table has typed or moved for {minutes:g} "
             "minutes. Answer with one line from the menu at the end, and nothing else.]"]
    if exchanges:
        parts.append("The last exchanges at the table, word for word:\n" + exchanges)
    if held:
        parts.append("Table chat the players typed to each other meanwhile:\n" +
                     "\n".join(f"- {str(a)[:40]}: {' '.join(str(t).split())[:200]}" for a, t in list(held)[-6:]))
    if counts:
        low = least(counts)
        parts.append(f"At the table now, with how many of the last {SPOTLIGHT_LINES} player lines each PC had: " +
                     ", ".join(f"{nm.title()} {c}" for nm, c in counts) +
                     f". Least to do: {and_list([n.title() for n in low])}.")
    else:
        parts.append("Nobody is known to be at the table: do not ASK.")
    parts.append(f"The DM's last reply ended by asking: {asked} (that question stays with the PC it was put to: "
                 "never tell another PC it is theirs)" if asked else "The DM's last reply did not end on a question.")
    if waiting:
        parts.append(f"You asked {waiting.title()} at the last quiet spell and {waiting.title()} has not answered: do "
                     f"not ASK {waiting.title()} again. Ask someone else, or PUSH.")
    free = [(i + 1, p) for i, p in enumerate(pushes or ()) if i + 1 not in set(used or ())]
    if free:
        parts.append("The DM's pushes, left ready for a quiet moment (facts; each used once):\n" +
                     "\n".join(f"{i}. {p}" for i, p in free))
    else:
        parts.append("The DM left no push ready: do not PUSH.")
    parts.append("The menu (one line, nothing else):\n"
                 "QUIET   (only when the table chat shows them talking it over: a question left hanging for minutes is a "
                 "reason to ASK someone else, not to stay quiet)\n"
                 f"ASK <PC>: <one question to that PC, with their name in it, {NUDGE_WORDS} words or fewer, ending with ?; "
                 "pointing only at what the exchanges already name, adding nothing (no new thing, look or fact), never saying "
                 "where any PC is or what any PC is doing, not even what a player already said>\n"
                 "PUSH <n>: <push n told in one or two short beats, ending on a question to a named PC; what it says "
                 "to keep back is never mentioned, not even as unknown>\n"
                 "DM      (none of these fits: the DM decides)")
    return "\n\n".join(parts)


NUDGE_LINE = re.compile(r"^\W*(QUIET|DM)\W*$|^[ \t*`]*(ASK|PUSH)[ \t]+#?([^:\n]+?)[ \t]*\**[ \t]*:[ \t]*(.+)$",
                        re.I | re.S)


def parse_nudge(ans):
    """{"do": "quiet" | "dm"} | {"do": "ask", "pc", "text"} | {"do": "push", "n", "text"} | None (no answer, off the
    menu)."""
    t = str(ans or "").strip().strip("`").strip()
    if not t:
        return None
    m = NUDGE_LINE.match(t)
    if not m:
        return None
    if m.group(1):
        return {"do": m.group(1).lower()}
    do, arg, text = m.group(2).lower(), m.group(3).strip().strip("*").strip(), m.group(4).strip()
    if do == "ask":
        return {"do": "ask", "pc": arg, "text": " ".join(text.split())}
    try:
        n = int(arg)
    except ValueError:
        return None
    return {"do": "push", "n": n, "text": _tidy(text)}


def _checks(text, pcs):
    """What any of the desk's words to the table must never hold (the telling's own checks, with nobody rolling)."""
    return check_telling(text, (), False, pcs)


KEEP_BACK = re.compile(r"(?:^|(?<=[.;!?]))\s*(?:Not|Never|Nothing (?:of|about))\b\s*(.*?)\s*\.?\s*$", re.I | re.S)
_LITTLE = {"the", "a", "an", "of", "to", "in", "on", "at", "and", "or", "is", "was", "who", "what", "why", "how",
           "where", "when", "that", "this", "it", "his", "her", "their", "them", "him", "he", "she", "they", "by",
           "for", "with", "from", "not", "yet", "be"}


def kept_back(push):
    """What a push says to keep back, from its last sentence that starts "Not", "Never" or "Nothing of/about"
    ("A cart rattles in. Not who sent the cart." -> "who sent the cart"), or ""."""
    m = KEEP_BACK.search(str(push or ""))
    return m.group(1).strip() if m else ""


def gives_away(text, kept):
    """True when the telling repeats three words in a row of what the push keeps back, one of them a real word
    ("nobody says who sent the cart" against "who sent the cart")."""
    k = re.findall(r"[^\W\d_]+(?:'[^\W\d_]+)?", str(kept or "").lower())
    t = " " + " ".join(re.findall(r"[^\W\d_]+(?:'[^\W\d_]+)?", str(text or "").lower())) + " "
    for i in range(len(k) - 2):
        three = k[i:i + 3]
        if any(w not in _LITTLE and len(w) > 2 for w in three) and f" {' '.join(three)} " in t:
            return True
    return False


def check_nudge(v, present, pushes=(), used=(), pcs=(), waiting=None):
    """(why code won't deliver it, or None, the text for the table, who it turns to). present: the PCs at the table;
    waiting: the PC the desk asked last time who has not answered."""
    here = {first_name(p): p for p in present or () if first_name(p)}
    if v["do"] == "ask":
        pc = first_name(v["pc"])
        if pc not in here:
            return f"{v['pc']} is not at the table", None, None
        if waiting and pc == first_name(waiting):
            return f"{pc.title()} was asked last time and has not answered", None, None
        q = v["text"]
        if not q.endswith("?"):
            return "the question does not end with a question mark", None, None
        if len(q.split()) > NUDGE_WORDS:
            return f"{len(q.split())} words, over {NUDGE_WORDS}", None, None
        if not re.search(rf"(?<![^\W\d_]){re.escape(pc)}(?![^\W\d_])", q, re.I):
            return f"the question does not name {pc.title()}", None, None
        other = [nm for nm in here if nm != pc and re.search(rf"(?<![^\W\d_]){re.escape(nm)}(?![^\W\d_])", q, re.I)]
        if other:          # PC step 2026-11-26: "What does Miri do while Gundrik listens to the rain?"
            return f"the question names another PC ({other[0].title()})", None, None
        why = _checks(q, list(pcs) + list(here.values()))
        return (why, None, None) if why else (None, q, pc.title())
    n = v["n"]
    if not 1 <= n <= len(pushes or ()):
        return f"no push {n}", None, None
    if n in set(used or ()):
        return f"push {n} was used before", None, None
    text = v["text"]
    if words(text) > PUSH_WORDS:
        return f"{words(text)} words, over {PUSH_WORDS}", None, None
    why = _checks(text, list(pcs) + list(here.values()))
    if why:
        return why, None, None
    if gives_away(text, kept_back(pushes[n - 1])):
        return "the telling names what the push keeps back", None, None
    last = [p.strip() for p in re.split(r"\n\s*\n", text) if p.strip()][-1]
    q = (re.findall(r"[^.!?\n]*\?", last) or [""])[-1]
    to = [nm for nm in here if re.search(rf"(?<![^\W\d_]){re.escape(nm)}(?![^\W\d_])", q, re.I)]
    if not last.rstrip().endswith("?") or not to:
        return "the push does not end on a question to a PC at the table", None, None
    return None, text, to[0].title()


# ---------- Build 2: a tripped watch (brief section 10) ----------
HINT = re.compile(r"\b(?:tripped|tripwire|trigger(?:ed|s)?|alert(?:ed|s)?|DM[ \t]+Helper)\b", re.I)
THIN_WORDS = 4              # a note shorter than this is too thin to tell from


def watch_route(items):
    """Why a bundle of alerts goes to the DM as today (a reason in words), or None for the desk: a PC at 0 Wounds, a watch
    marked mine, an alert with no watch behind it, a note too thin to tell from."""
    if not items:
        return "no alerts"
    for it in items:
        if not isinstance(it, dict):
            return "an alert with no watch"
        if it.get("kind") == "zero":
            return "a PC at 0 Wounds"
        if it.get("mine"):
            return f'watch "{it.get("name")}" is the DM\'s own (mine)'
        if len(str(it.get("note") or "").split()) < THIN_WORDS:
            return f'watch "{it.get("name")}" has too thin a note'
    return None


def spoken(name):
    """A PC's name as the table says it: "Gundrik (Tutorial)" -> "Gundrik" (the narrator reads it aloud)."""
    return re.sub(r"\s*\(Tutorial\)\s*$", "", str(name or "")).strip() or str(name or "")


def watch_prompt(items, exchanges="", digest="", views=()):
    """A tripped watch's prompt: what happened and the DM's note for each, the last exchanges, the digest, the "In view"
    block of the PC who tripped it."""
    parts = ["[Roll desk: a moment at the table. Nobody typed this. Something the DM prepared has just happened. Tell "
             "the moment now in the DM's voice, from the DM's own note below and nothing else.]"]
    for it in items:
        who = f" ({spoken(it['pc'])})" if it.get("pc") else ""
        parts.append(f"What happened{who}: {str(it.get('what') or 'it happened').rstrip('.')}.\n"
                     f"The DM's note (what the table perceives, what stays hidden): {it.get('note')}")
    if exchanges:
        parts.append("The last exchanges at the table, word for word:\n" + exchanges)
    if digest:
        parts.append(digest)
    for v in views or ():
        v = desk_view(v)
        if v:
            parts.append(v)
    pcs = [spoken(it["pc"]) for it in items if it.get("pc")]
    end = f"one question to {pcs[0]} by name" if pcs else "one question to a PC by name"
    parts.append("Tell only what the note says the table perceives; what it calls hidden stays hidden. The exchanges "
                 "and the view only say where the scene stands: bring nobody and nothing from them into the telling "
                 "(no NPC, no sound, nothing anyone is doing), only the note's own words. Never say or "
                 "hint that anything was prepared, set or set off. Only what the world shows: never what a PC does, "
                 "thinks or feels. Answer with the moment only: one to three short beats, about 80 words, ending on "
                 f"{end}. It has just happened: what the last exchanges were about (table talk, a question out of "
                 "character) changes nothing. If nothing is worth saying, answer only: > (quiet). Only if the note "
                 "itself says a fight starts or something must change in Foundry (a door, a token, a light, a "
                 "Condition), or it is too thin to tell from, answer only this line: > Desk: to the DM <why>")
    return "\n\n".join(parts)


QUIET_ANSWER = re.compile(r"^\s*(?:>\s*)?\(\s*quiet\s*\)\s*\.?\s*$", re.I)    # watch.is_quiet_reply


def read_watch(ans, pcs=()):
    """("tell", the moment) | ("quiet", "") | ("back", the desk's reason) | ("bad", why code refused it)."""
    text = str(ans or "").strip()
    if not text:
        return "bad", "an empty answer"
    if QUIET_ANSWER.match(text):
        return "quiet", ""
    _, reason = take_handback(text)
    if reason:
        return "back", reason
    why = _checks(text, pcs)
    if why:
        return "bad", why
    m = HINT.search(text)
    if m:
        return "bad", f'a hint that something was set ("{m.group(0)}")'
    return "tell", _tidy(text)


# ---------- the warm process ----------
def spawn_claude(system, folder=TH.FOLDER, exe=None, run=subprocess.run):
    """Start the real process (on the PC): the gatekeeper's command, its own instructions file."""
    exe = exe or TH.claude_exe()
    os.makedirs(folder, exist_ok=True)
    flags = TH.cli_flags(exe, run)
    path = os.path.join(folder, "roll-system.md")
    if "--system-prompt-file" in flags:
        with open(path, "w", encoding="utf-8") as f:
            f.write(system)
    cmd = G.warm_cmd(exe, system, flags, system_file=path)
    return subprocess.Popen(cmd, cwd=folder, env=TH.child_env(), stdin=subprocess.PIPE,
                            stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True, encoding="utf-8",
                            errors="replace", bufsize=1, creationflags=TH.NOWIN)


class Desk:
    """The warm process, and a fresh one starting behind it. ask() never raises: (answer or None, ms, why it failed,
    the usage record). Shared by both modes: one telling at a time. system() gives the instructions (read at each
    start, so a guide changed since the bridge started is the one used)."""

    def __init__(self, system, spawn=None, log=None, start=None, per_hour=None, now=time.time,
                 warm_seconds=WARM_SECONDS):
        self.system = system
        self.spawn = spawn or spawn_claude
        self.log = log or (lambda m: None)
        self.start = start or (lambda fn: threading.Thread(target=fn, daemon=True).start())
        self.per_hour = per_hour or (lambda: DEFAULTS["per_hour"])
        self.now = now
        self.warm_seconds = warm_seconds
        self.lock = threading.Lock()
        self.turn = threading.Lock()
        self.cur = None
        self.starting = False
        self.started = self.failed = self.told = 0
        self.calls = []
        self.capped = False
        self.used = 0.0                 # when it last told (or was woken): let go after IDLE_SECONDS

    def ready(self):
        w = self.cur
        return w is not None and w.alive()

    def slot(self):
        """Count one telling against the desk's own hour. False past per_hour."""
        now, cap = self.now(), int(self.per_hour())
        with self.lock:
            self.calls = [t for t in self.calls if now - t < 3600]
            if len(self.calls) >= cap:
                first, self.capped = not self.capped, True
            else:
                self.calls.append(now)
                self.capped = False
                return True
        if first:
            self.log(f"roll desk: {cap} tellings in the last hour: rolls go to the DM until the count falls")
        return False

    def wake(self):
        """A reply asked for a roll with a brief: start a process in the background if none runs or starts."""
        self.used = self.now()
        with self.lock:
            if self.ready() or self.starting:
                return
            self.starting = True
        self.start(self._fresh)

    def _fresh(self):
        w = None
        try:
            w = G.Warm(self.spawn(self.system()))
            self.started += 1
            w.ask(WARM_UP, self.warm_seconds)
            w.verdicts = 0
        except Exception as e:
            self.log(f"roll desk: a fresh process did not start: {e!r}")
            if w:
                w.close()
            with self.lock:
                self.starting = False
            return
        with self.lock:
            old, self.cur, self.starting = self.cur, w, False
        if old:
            old.close()
        self.log(f"roll desk: a warm process is ready ({self.started} started)")

    def idle(self, now=None):
        """Twice a second (the bridge's alert loop): a desk unused for IDLE_SECONDS is let go."""
        now = self.now() if now is None else now
        if self.cur is not None and not self.turn.locked() and now - self.used > IDLE_SECONDS:
            self.log(f"roll desk: nothing to tell for {IDLE_SECONDS // 60} minutes: let go")
            self.close()

    def ask(self, text, timeout):
        """One telling within timeout seconds (waiting for a process still starting counts against it)."""
        t0 = time.time()
        self.used = self.now()
        if not self.turn.acquire(timeout=timeout):
            return None, int((time.time() - t0) * 1000), f"slower than {timeout:g} s (another telling)", {}
        w, err, ans, ev, rec = None, None, None, {}, {}
        try:
            if not self.ready():
                self.wake()
                while not self.ready() and self.starting and time.time() - t0 < timeout:
                    time.sleep(0.1)
            with self.lock:
                w = self.cur if self.ready() else None
            if w is None:
                err = "not ready"
            else:
                left = timeout - (time.time() - t0)
                if left <= 0:
                    err = f"slower than {timeout:g} s (the desk was still starting)"
                else:
                    try:
                        ans, ev, rec = w.ask(text, left)
                    except Exception as e:
                        err = str(e) if isinstance(e, TimeoutError) else repr(e)[:200]
        finally:
            self.turn.release()
        ms = int((time.time() - t0) * 1000)
        if err and w is not None:
            self.failed += 1
            self.log(f"roll desk failed: {err}: a fresh process starts")
            with self.lock:
                if self.cur is w:
                    self.cur = None
            w.close()
            self.wake()
        elif err:
            self.failed += 1
        elif w.verdicts >= SWAP_TELLINGS or w.ctx >= SWAP_TOKENS:
            with self.lock:
                due = not self.starting
                if due:
                    self.starting = True
            if due:
                self.log(f"roll desk: {w.verdicts} tellings, {w.ctx} tokens: a fresh process takes over when warm")
                self.start(self._fresh)
        if not err:
            self.told += 1
        r = dict(rec or U.TurnMeter().finish(ev if isinstance(ev, dict) else {}))
        r.update(model=MODEL, seconds=round(ms / 1000, 2))
        return (None if err else ans), ms, err, r

    def kill(self):
        """The PC test's check 9: end the warm process now, even mid-telling."""
        w = self.cur
        if w is not None:
            try:
                w.proc.kill()
            except Exception:
                pass
        return w is not None

    def close(self):
        with self.lock:
            w, self.cur = self.cur, None
        if w:
            w.close()

    def view(self):
        w = self.cur
        return {"ready": self.ready(), "starting": self.starting, "started": self.started, "failed": self.failed,
                "told": self.told, "this_hour": len(self.calls), "capped": self.capped,
                "tellings": w.verdicts if w else 0, "ctx": w.ctx if w else 0,
                "pid": getattr(w.proc, "pid", None) if w else None}


# ---------- the log ----------
def log_line(path, rec):
    """One JSON line in panel\\logs\\roll-desk.log. Never raises."""
    try:
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "a", encoding="utf-8") as f:
            f.write(json.dumps({"at": time.strftime("%Y-%m-%d %H:%M:%S"), "t": round(time.time(), 2), **rec},
                               ensure_ascii=False) + "\n")
    except Exception:
        pass
