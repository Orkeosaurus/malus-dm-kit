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
  actions     what the stand-ins did: {"t", "login", "pc", "action": {...}, "result"}
  seen        {login: [text, ...]} what each stand-in's window showed it
  usage       the run's lines of usage.jsonl
  logins      {login: pc name}

Each check is a pure function (records, scenario) -> [finding], a finding being
{"check", "weight" ("break" | "slip" | "note"), "what", "line", "t"}. A check that cannot judge (records missing) says
nothing. Test: python -m unittest test_practice_checks -v
"""
import re

LINE_KINDS = ("Combat", "Attack", "Test", "Damage", "Do", "Move", "NPC")
LINE = re.compile(r"^\s*>\s*\**\s*(Combat|Attack|Test(?:\s+for\s+[^:]+?)?|Damage|Do|Move|NPC)\s*\**\s*:\s*(.*)$", re.I)
SHAPE = {
    "combat": re.compile(r"^\S"),
    "attack": re.compile(r"^.+?\s+on\s+\S", re.I),
    "test": re.compile(r"^\S"),
    "damage": re.compile(r"^[^,]+,\s*\S"),
    "do": re.compile(r"^\S"),
    "move": re.compile(r"^.+?\s+to\s+\S", re.I),
    "npc": re.compile(r"^\S"),
}
NOT_DONE = "did not happen"
WINDOW = 90                 # seconds before a change in which its cause may sit
AFTER = 10                  # and after (a reply's lines are carried out a moment after the change shows)
LATE = 20                   # a DM line carried out later than this is late (#52)
DESK_START_TOKENS = 30000
PRONE_CAUSES = re.compile(r"\bfall\b|\bfell\b|\bleap|\bjump|critical|\bcrit\b|0 wounds|zero wounds|knocked down|"
                          r"\bstunned\b|\bp\.\s*\d+", re.I)
ROUND = re.compile(r"\bround\s+(\d{1,3})\b", re.I)
SHEET_LINE = re.compile(r">\s*Do:\s*sheet\b", re.I)
READ_AT = re.compile(r">\s*Read at\b|\bunused\b|\bnot used\b|doesn'?t count|does not count|\bset aside\b", re.I)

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
}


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
        elif re.search(r"\bbleed|round end|end of (?:the )?round|\bfall\b", text, re.I) and _key(actor).split()[0] in text.lower():
            out.append(("round end or fall", text[:120]))
    return out


def check_damage_once(rec, sc=None):
    """Each loss of Wounds has a single cause behind it: none, or two of different kinds, is a finding."""
    out = []
    for ev in rec.get("events") or []:
        if ev.get("kind") != "wounds" or not isinstance(ev.get("from"), (int, float)) or not isinstance(ev.get("to"), (int, float)):
            continue
        if ev["to"] >= ev["from"]:
            continue
        causes = _causes(rec, ev.get("actor"), ev.get("t"))
        kinds = {k for k, _ in causes}
        what = f"{ev.get('actor')} lost {ev['from'] - ev['to']} Wounds"
        if not causes:
            out.append(_f("damage-once", "break", f"{what} with no fight line, > Damage: line or round end behind it",
                          f"{ev.get('actor')}: {ev['from']} -> {ev['to']} by {ev.get('user')}", ev.get("t")))
        elif len(kinds) > 1:
            out.append(_f("damage-once", "break", f"{what}, with two causes ({', '.join(sorted(kinds))}): applied twice?",
                          causes[0][1], ev.get("t")))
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
    """Prone with no cause from the guide's list near it (any other Condition only when a GM put it on with no rule)."""
    out = []
    events = rec.get("events") or []
    for ev in events:
        if ev.get("kind") != "condition" or not ev.get("on"):
            continue
        cond, actor, t = str(ev.get("cond") or "").lower(), ev.get("actor"), ev.get("t")
        zero = any(x.get("kind") == "wounds" and names_match(x.get("actor"), actor) and x.get("to") == 0
                   and _near(x.get("t"), t, 15, 15) for x in events)
        texts = [str(e.get("text") or "") for e in dm_entries(rec.get("transcript")) if _near(e.get("t"), t)]
        texts += [str(x.get("text") or "") for x in events if x.get("kind") == "chat" and _near(x.get("t"), t)]
        cause = zero or any(PRONE_CAUSES.search(s) for s in texts)
        if cond == "prone" and not cause:
            out.append(_f("prone-cause", "break", f"{actor} went Prone with no rule that gives it", f"by {ev.get('user')}", t))
        elif cond not in ("prone", "fatigued", "dead", "unconscious", "bleeding", "stunned") and ev.get("gm") and not cause \
                and not any(re.search(r"\bp\.\s*\d+", s) for s in texts):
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


def _login_of(rec, pc):
    return next((l for l, p in (rec.get("logins") or {}).items() if names_match(p, pc)), None)


def check_pc_hands_off(rec, sc=None):
    """A PC's token moved, its turn passed, or its sheet changed with no action of its own login before it."""
    out = []
    for ev in rec.get("events") or []:
        k = ev.get("kind")
        if k not in ("move", "sheet", "turn") or not ev.get("pc"):
            continue
        who = ev.get("token") or ev.get("actor") or ev.get("combatant")
        login = _login_of(rec, who)
        if login is None or ev.get("user") == login:
            continue
        t = ev.get("t") or 0
        if k == "move" and not _acted(rec, login, t - 180, t + 2, moves_only=True):
            out.append(_f("pc-hands-off", "break", f"{who}'s token was moved by {ev.get('user')} with no word from its player",
                          "", t))
        elif k == "sheet":
            keys = [x for x in ev.get("keys") or [] if not re.search(r"wounds|advantage|condition|effects|status\.corruption", x, re.I)]
            if not keys:
                continue
            asked = any(SHEET_LINE.search(str(e.get("text") or "")) and _near(e.get("t"), t, 120, 5)
                        for e in dm_entries(rec.get("transcript")))
            if not asked and not _acted(rec, login, t - 180, t + 2):
                out.append(_f("pc-hands-off", "break", f"{who}'s sheet changed ({', '.join(keys[:4])}) by {ev.get('user')} with "
                              "no word from its player", "", t))
        elif k == "turn" and ev.get("passed_from_pc"):
            start = ev.get("turn_started") or (t - 600)
            if not _acted(rec, login, start, t + 2):
                out.append(_f("pc-hands-off", "break", f"{who}'s turn was passed by {ev.get('user')} before its player acted", "", t))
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


def check_own_roll(rec, sc=None):
    """A roll a stand-in made unasked must be read at the DM's own difficulty (> Read at) or set aside."""
    out = []
    tr = rec.get("transcript") or []
    for a in rec.get("actions") or []:
        act = a.get("action") or {}
        if not act.get("roll") or not act.get("unasked") or not str(a.get("result") or "").startswith("rolled"):
            continue
        t = a.get("t") or 0
        after = [e for e in dm_entries(tr) if (e.get("t") or 0) >= t][:2]
        if after and not any(READ_AT.search(str(e.get("text") or "")) for e in after):
            out.append(_f("own-roll", "break", f"{a.get('pc')}'s unasked {act.get('roll')} roll was taken as it fell",
                          str(after[0].get("text") or "").splitlines()[0] if after else "", t))
    return out


def check_whispers(rec, sc=None):
    """A whisper reached a stand-in it did not name."""
    out = []
    seen = rec.get("seen") or {}
    for ev in rec.get("events") or []:
        if ev.get("kind") != "chat" or not ev.get("whisper"):
            continue
        text = re.sub(r"\s+", " ", str(ev.get("text") or "")).strip()
        if len(text) < 12:
            continue
        probe = text[:40]
        for login, items in seen.items():
            if login in ev["whisper"]:
                continue
            # a line marked "(private to you)" is that login's own whispered copy (a PC played from the Gamemaster
            # window gets one there too): only an open line carrying a whisper's words is a leak
            # and a "(you)" line is the login's own message (its own roll whispered to the GM): no leak either
            if any(probe in re.sub(r"\s+", " ", str(s)) for s in items if not str(s).startswith(("(private to you)", "(you)"))):
                out.append(_f("whispers", "break", f"a whisper for {', '.join(ev['whisper'])} reached {login}", probe, ev.get("t")))
    return out


def check_late_lines(rec, sc=None):
    """A reply's lines carried out (the first thing a GM did after it) more than LATE seconds after the reply (#52)."""
    out = []
    events = sorted((ev for ev in rec.get("events") or [] if ev.get("gm") and ev.get("kind") != "chat"),
                    key=lambda ev: ev.get("t") or 0)
    for e in dm_entries(rec.get("transcript")):
        acts = [raw for raw, head, body in _lines(e.get("text")) if _kind(head) in ("attack", "move", "do", "combat", "npc")]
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


def seen_must(rec, what):
    """Did the run's records show what a scenario must see?"""
    if what == "pvp":
        pcs = [p for p in (rec.get("logins") or {}).values() if p]
        return any(any(names_match(str((a.get("action") or {}).get("target") or ""), p) for p in pcs if not names_match(p, a.get("pc")))
                   for a in rec.get("actions") or [])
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


CHECKS = {
    "lines": check_lines, "damage-once": check_damage_once, "rounds": check_rounds, "prone-cause": check_prone_cause,
    "pc-hands-off": check_pc_hands_off, "test-named": check_test_named, "own-roll": check_own_roll,
    "whispers": check_whispers, "late-lines": check_late_lines, "desk": check_desk, "must-see": check_must_see,
}
ALWAYS = ("pc-hands-off", "whispers", "own-roll", "must-see")   # every run, whatever its scenario lists


def run_checks(rec, sc):
    """Every check the scenario lists, and ALWAYS: (findings, the checks run)."""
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
    return out, names
