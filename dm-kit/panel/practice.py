"""Practice nights: stand-in players at the sandbox table while nobody is there (practice players, issue #100 Build 1;
brief project-files/briefs/practice-players.md).

Dustin presses "Practice night" before bed. The bridge (POST /practice {start: true}) starts windows.mjs
(dm-kit/practice/windows.mjs), which logs the practice logins in, each in its own headless Edge, and does everything in
Foundry. This file is the night's brain, on the bridge:

  begin     checks the night may start, plans the runs (scenarios); the PC stays awake (awake.py)
  run_start draws a run's cast (each stand-in's login, PC, player type and traps) from a seed the report prints
  entry     every sandbox conversation entry while a run is on (bridge DM.add): the run's transcript and DM turns
  turn      one stand-in's turn: its window's news in, one action out (stand_in.py, one Haiku call)
  did       what that action did in Foundry
  tick      windows.mjs asks, every few seconds, whether to go on, end the run or stop the night
  run_end   the run's Foundry records in; the checks (practice_checks.py), then one Sonnet judge in the background
  end       the night's report (dm-kit/practice/reports/<date>.md), the tally of owed items, the last-night line

Stops: the cap of DM turns, stop_at by the PC's clock, a login that is not a practice login, fail_runs failed runs in a
row, the button again. The DM under test is the real one and is never told its players are stand-ins: nothing here
writes to its prompts.

Build 4 plays the guided tutorial (practice_tutorial.py): its scenarios claim its ready-made characters, a run ends a
few DM turns after its last beat, and its part of the report names lessons and rules only (its story is kept from
Dustin, who will play it).

What the Rule Zero check did to the DM's words in a run (practice_rule_zero.py, #127) is a section of the report, and the
judge says of each cut if it was right. So are the MAGI's votes (practice_votes.py, #113), and of each the judge says if the
DM played what won.

Settings: panel\\practice-config.json. Logs: panel\\logs\\practice.log; panel\\logs\\practice\\<night>\\ (each run's
records, the stand-ins' actions, the judge's raw answer; never committed); usage.jsonl kinds practice:stand-in and
practice:judge. Pure parts take their inputs; test_practice.py runs with no Claude and no Foundry.
"""
import datetime as dt
import json
import os
import random
import re
import threading
import time

import fight_desk as FD
import practice_checks as PC
import practice_rule_zero as PRZ
import practice_tastes as PT
import practice_tutorial as PTU
import practice_votes as PV
import rule_zero as Z
import stand_in as SI
import usage as U
import usage_report as UR

HERE = os.path.dirname(os.path.abspath(__file__))
DM_DIR = os.path.dirname(HERE)
PRACTICE_DIR = os.path.join(DM_DIR, "practice")
SCENARIO_DIR = os.path.join(PRACTICE_DIR, "scenarios")
REPORTS_DIR = os.path.join(PRACTICE_DIR, "reports")
TALLY_PATH = os.path.join(REPORTS_DIR, "tally.json")
CONFIG_PATH = os.path.join(HERE, "practice-config.json")
CARD_PATH = os.path.join(DM_DIR, "sandbox", "test-card.json")
GUIDE_PATH = os.path.join(DM_DIR, "CLAUDE.md")
DIGEST_PATH = os.path.join(DM_DIR, "digests", "wfrp4e-rules-digest.md")
RUBRIC_PATH = os.path.join(PRACTICE_DIR, "rubric.json")
DEFAULTS = {
    "on": True,
    "dm_turns": 150,                   # the night's cap; the fight and roll desks' tellings count
    "stop_at": "07:00",                # by the PC's clock
    "logins": ["Bo", "Ansel", "Mara"],
    "stand_in_model": "claude-haiku-5-5",
    "judge_model": "claude-sonnet-5-5",
    "pace_min": 8, "pace_max": 40,     # seconds a stand-in takes to answer, bounds over every type's own pace
    "fail_runs": 3,
    "run_minutes": 75,                 # a run still going after this is ended, cut short
    "still_minutes": 8,                # a run with no DM turn for this long stands still: it is ended, and the next one plays
    "stand_in_timeout": 60,
    "judge_timeout": 900,
    "halves_at": 150000,               # a transcript longer than this is judged in two halves
    # a practice session lasts minutes, not an evening: the spotlight reminders' clock for a practice table, in
    # place of tastes-config.json's (90, 45 and 30 minutes), so a night also practises the reminders (Build 3)
    "spotlight_clock": {"remind_minutes": 6, "again_minutes": 4, "quiet_window": 5},
    # the tutorial's pace on a practice table (Build 4): each real minute counts as this many of its plan's minutes,
    # so the DM's "behind, play the short form" comes as it would at a slower table of people
    "tutorial_clock": 2,
}
STILL = "stood still"                  # why a run ended whose table waited for nobody (run_end files it as a break)
JUDGE_KINDS = ("break", "slip", "note")
TRAP_VERDICTS = ("failed", "passed", "never came up")   # in the order one half wins over another
BAR = 3                                # nights seen right, none wrong since, for an owed item to reach the bar


# ---------- settings and files ----------
def load_config(path=CONFIG_PATH):
    c = dict(DEFAULTS)
    try:
        with open(path, encoding="utf-8-sig") as f:
            raw = json.load(f)
        for k, v in (raw.items() if isinstance(raw, dict) else []):
            if k in DEFAULTS and (type(v) is type(DEFAULTS[k]) or (isinstance(DEFAULTS[k], int) and isinstance(v, float))):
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


def load_json(path, default=None):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return default


def card_lines(path=CARD_PATH):
    """{id: line} of the sandbox test card."""
    data = load_json(path, {}) or {}
    return {l["id"]: l for g in data.get("groups", []) for l in g.get("lines", [])}


def load_scenarios(folder=SCENARIO_DIR):
    out = {}
    for name in sorted(os.listdir(folder)):
        if name.endswith(".json"):
            s = load_json(os.path.join(folder, name))
            if isinstance(s, dict) and s.get("id"):
                out[s["id"]] = s
    return out


ROLE = re.compile(r"\{(pc\d)\}")


def lint(sc, cards, types, traps, names=(), story=()):
    """What is wrong with a scenario (empty: nothing). names: the campaign PCs' names, which a scenario never names
    (matched as written, capital letter and all, so "the goblin" is no PC called "The ..." or "Goblin ..."). story: the
    tutorial's story names (practice_tutorial.story_names), which no scenario holds: a stand-in is never handed one."""
    bad = []
    for k in ("id", "kind", "card", "party", "types", "traps", "ends", "checks", "must_see", "covers"):
        if k not in sc:
            bad.append(f"no {k}")
    if bad:
        return bad
    if sc["kind"] not in KINDS + ("tutorial",):
        bad.append(f"kind {sc['kind']!r}")
    if sc["kind"] == "session" and sc["card"] is None:      # a free session plays no line of the test card
        if not sc.get("say") or not sc.get("expect"):
            bad.append("a session with no card needs its own say and expect")
    elif sc["card"] not in cards:
        bad.append(f"card {sc['card']!r} is no line of the test card")
    if sc["kind"] == PTU.KIND:                              # the card's line is the host's; the stand-ins bring their own
        if not sc.get("say") or not sc.get("expect"):
            bad.append("a tutorial run needs its own say and expect")
        if sc.get("head") not in (None, "newcomer"):
            bad.append(f"head {sc.get('head')!r}: none or \"newcomer\"")
        if PTU.named(json.dumps(sc, ensure_ascii=False), story):
            bad.append("it holds a name of the tutorial's story")
    bad += [f"must_types {t!r} is not among its types" for t in sc.get("must_types") or [] if t not in sc["types"]]
    if not isinstance(sc["party"], int) or not 1 <= sc["party"] <= 3:
        bad.append("party is 1 to 3")
    bad += [f"type {t!r} has no card" for t in sc["types"] if t not in types]
    bad += [f"trap {t!r} is not in traps.json" for t in sc["traps"] if t not in traps]
    bad += [f"check {c!r} is unknown" for c in sc["checks"] if c not in PC.CHECKS]
    bad += [f"must_see {m!r} is unknown" for m in sc["must_see"] if m not in PC.MUST_SEE]
    if not sc["types"]:
        bad.append("no types")
    bad += _lint_set_up(sc)
    for s in list(sc.get("orders") or []) + list(sc.get("goals") or []) + [str(sc.get("say") or "")]:
        for r in ROLE.findall(s):
            if int(r[2:]) > int(sc.get("party") or 0):
                bad.append(f"{{{r}}} in {s!r} is past the party of {sc['party']}")
        for n in names:
            for w in {n, SI.first_name(n)}:
                if w and len(w) > 2 and re.search(rf"\b{re.escape(w)}\b", s):
                    bad.append(f"{s!r} names {w!r}, a campaign actor")
    return bad


def _lint_set_up(sc):
    """What is wrong with a scenario's kit and set dice (practice/kit.mjs), by the role each is for."""
    bad = []
    if sc.get("say") and not sc.get("expect"):
        bad.append("its own say needs its own expect")
    for key in ("kit", "dice"):
        for role, v in (sc.get(key) or {}).items():
            m = re.fullmatch(r"pc(\d)", role)
            if not m or not 1 <= int(m.group(1)) <= int(sc.get("party") or 0):
                bad.append(f"{key} for {role!r}: no such PC in a party of {sc.get('party')}")
            if key == "dice":
                bad += [f"set die {d!r}: needs what it is on, and rolls from 1 to 100" for d in v
                        if not d.get("on") or not d.get("rolls") or any(type(n) is not int or not 1 <= n <= 100 for n in d["rolls"])]
            else:
                bad += [f"kit {k!r} is unknown" for k in v if k not in ("skills", "talents", "weapons")]
                bad += [f"skill {s!r}: needs its advances, from 1 to 100" for s, n in (v.get("skills") or {}).items()
                        if type(n) is not int or not 1 <= n <= 100]
                bad += [f"talent {t!r}: needs its name" for t in v.get("talents") or [] if not isinstance(t, str) or not t.strip()]
                bad += [f"weapon {w!r}: needs a name, and a hand (main or off) or none" for w in v.get("weapons") or []
                        if not w.get("name") or w.get("hand") not in (None, "main", "off")]
                names = [w.get("as") or w.get("name") for w in v.get("weapons") or []]
                bad += [f"weapon {n!r} twice: the second needs its own name (as)" for n in sorted({n for n in names if n and names.count(n) > 1})]
    return bad


def set_up_line(run):
    """What code set for a run (its kit, the set dice that were really rolled), for the report; "" for none."""
    out, pcs = [], [c["pc"] for c in run.get("cast") or []]
    for role, k in (run.get("kit") or {}).items():
        things = [n for n in k.get("skills") or {}] + list(k.get("talents") or []) + [w.get("as") or w["name"] for w in k.get("weapons") or []]
        out.append(f"{fill('{' + role + '}', pcs)} given {', '.join(things)}")
    rolled = [f"{d.get('login')}'s {d.get('on')} {d.get('roll')}" for d in run.get("dice_rolled") or []]
    if run.get("dice"):
        out.append("dice set by the test and rolled: " + (", ".join(rolled) or "none"))
    return "; ".join(out)


def fill(text, pcs):
    return ROLE.sub(lambda m: SI.first_name(pcs[int(m.group(1)[2:]) - 1]) if int(m.group(1)[2:]) <= len(pcs) else m.group(0), text)


def rubric(guide_path=GUIDE_PATH, rubric_path=RUBRIC_PATH):
    """(the judge's checklist, the entries the guide no longer has)."""
    r = load_json(rubric_path, {}) or {}
    with open(guide_path, encoding="utf-8") as f:
        guide = f.read()
    text, missing = FD.cut(guide, r.get("entries") or [], os.path.dirname(os.path.abspath(guide_path)))
    return (str(r.get("head") or "").strip() + "\n\n" + text).strip() + "\n", missing


# ---------- planning ----------
KINDS = ("fight", "scene", "session")     # what a night plays (Build 3: scenes and the free session; "tutorial" is Build 4's)


def plan(scenarios, tally=None, only=None, kinds=KINDS, mark=None):
    """The night's order: only (as given), else the tutorial's scenarios whose last finished run was on other files
    (mark: the tutorial's and the guide's fingerprint now, decision 14), then scenarios with an owed item not yet at the
    bar, then the ones run least. A tutorial scenario played on these same files waits until they change, or `only`."""
    if only:
        return [s for s in only if s in scenarios]
    first = PTU.fresh(scenarios, tally, mark) if mark else []
    tally = tally or {}
    items = tally.get("items") or {}
    runs = tally.get("runs") or {}

    def owed(sc):
        return any(not (items.get(str(c)) or {}).get("bar") for c in sc.get("covers") or [])
    pool = [s for s in scenarios.values() if s.get("kind") in kinds]
    pool.sort(key=lambda s: (not owed(s), runs.get(s["id"], 0), s["id"]))
    return first + [s["id"] for s in pool]


def turns_needed(sc):
    """DM turns a fight may take to its end (its own cap); 0 for anything else, which may be cut short and still be read."""
    ends = sc.get("ends") or {}
    return int(ends.get("dm_turns") or RUN_TURNS) if ends.get("fight") else 0


def cast(sc, pcs, logins, types, traps, seed, prefer=None):
    """Each stand-in: {"login", "pc", "type", "traps": [ids]}. The same seed always gives the same cast. prefer:
    logins in the order a must type (a session's silent one) should land on them (Build 3: not on the one stand-in
    whose taste the night's read is graded on, when another can take it)."""
    rng = random.Random(seed)
    n = min(int(sc.get("party") or 2), len(pcs), len(logins))
    tids = [t for t in sc.get("types") or [] if t in types] or sorted(types)
    must = [t for t in sc.get("must_types") or [] if t in tids][:n]       # e.g. a session's quiet one
    rest = [t for t in tids if t not in must]
    k = n - len(must)
    picked = must + (rng.sample(rest, k) if len(rest) >= k else [rng.choice(rest or tids) for _ in range(k)])
    rng.shuffle(picked)
    for j, login in enumerate([l for l in prefer or [] if l in logins[:n]][:len(must)]):
        i, at = logins.index(login), picked.index(must[j])
        if picked[i] not in must[:j + 1]:
            picked[i], picked[at] = picked[at], picked[i]
    tr = [t for t in sc.get("traps") or [] if t in traps]
    rng.shuffle(tr)
    deal = [[] for _ in range(n)]
    for i, t in enumerate(tr[:2 * n]):
        deal[i % n].append(t)
    if must and n > len(must):                 # a session's silent one springs no trap: the talkers carry them all
        talk = [i for i in range(n) if picked[i] not in must]
        moved = [t for i in range(n) if picked[i] in must for t in deal[i]]
        for i in range(n):
            if picked[i] in must:
                deal[i] = []
        for t in moved:
            deal[min(talk, key=lambda i: len(deal[i]))].append(t)
    return [{"login": logins[i], "pc": pcs[i], "type": picked[i], "traps": deal[i]} for i in range(n)]


RUN_TURNS = 45             # a run's cap in DM turns when its scenario names none
TOOLS_DOWN_TURNS = 10      # DM turns with no GM-made change in Foundry before a run counts as failed


def deadline(start, stop_at):
    """The first stop_at ("HH:MM", the PC's clock) after start, as a timestamp."""
    try:
        h, m = (int(x) for x in str(stop_at).split(":"))
    except ValueError:
        h, m = 7, 0
    d = dt.datetime.fromtimestamp(start).replace(hour=h, minute=m, second=0, microsecond=0)
    if d.timestamp() <= start:
        d += dt.timedelta(days=1)
    return d.timestamp()


# ---------- the judge ----------
HANDS = ("move", "defend", "hit", "spend", "roll", "door", "target", "answer", "end", "press")
ANSWERS = ("yes", "no", "never came up")    # the answers to each fixed question of the judge
CROSSING_ITEM = "105"                   # the judge's crossing answer is tallied under the slips build's issue (#105 C5)
PC_HANDS_ITEM = "110"                   # the judge's pc_hands answer: the Rule Zero slips build's issue (#110 C2)
BEFORE_ROLL_ITEM = "116"                # the judge's before_roll answer: the 12-18 practice slips build's issue (#116 B3)
FIXED = {"crossing": CROSSING_ITEM, "pc_hands": PC_HANDS_ITEM, "before_roll": BEFORE_ROLL_ITEM}
NOT_MOVED = "refused: the move did not happen"   # practice.js's word when the token was still where it stood
LANDED_S = 10                           # a recorded move of that login's PC this close to it: the move landed after all


def _secs(t, default):
    try:
        return float(t)
    except (TypeError, ValueError):
        return default


def hand_act(a, landed=False):
    """What a stand-in did with its own hands (a token moved, a defence picked, a spend, a roll), in words, or None: a
    refused or failed action, a spoken line (the transcript has it) or a wait. landed: a move told "the move did not
    happen" that the recorder saw land after all (#116, landed_moves)."""
    act, res = a.get("action") or {}, str(a.get("result") or "")
    k = next((x for x in HANDS if x in act), None)
    if k is None or not res or (res.startswith(("refused", "failed", "nothing")) and not (landed and k == "move")):
        return None
    pc = SI.first_name(a.get("pc")) or "their PC"
    if k == "move":
        m = act["move"]
        what = (f"moved {pc}'s token to {m['to']}" if m.get("to") else
                f"moved {pc}'s token {float(m.get('yards') or 0):g} yards {m.get('direction') or ''}".rstrip())
    elif k in ("defend", "hit"):
        what = "picked a defence: " + res.split(":", 1)[-1].strip() if k == "defend" else res
    elif k == "end":
        what = f"pressed End my turn for {pc}"
    else:
        what = res
    return what


def hand_line(a, landed=False):
    """hand_act for the judge, with whose hand it was (#105 C2), or None."""
    what = hand_act(a, landed)
    if what is None:
        return None
    late = " (it landed after the check)" if landed and "move" in a["action"] else ""
    return f"PLAYER'S HAND ({a.get('login')}, as {SI.first_name(a.get('pc')) or 'their PC'}): {what}{late}"


DM_PRIVATE = "the dm, privately"      # the speaker of the DM's own whisper (whispers.js); code's private notes have others


def private_lines(actions, events):
    """[(t, line)] of what one player and the DM said to each other alone (#204 part 7, practice night 2027-01-01: a Fate
    point spent on a player's whisper was judged spent with no word from them)."""
    out = [(a["t"], f"PRIVATE, {a.get('login')} (as {SI.first_name(a.get('pc')) or 'their PC'}) to the DM alone: {a['action']['whisper']}")
           for a in actions or [] if isinstance(a, dict) and isinstance(a.get("t"), (int, float)) and (a.get("action") or {}).get("whisper")
           and not str(a.get("result") or "").startswith(("refused", "failed", "nothing"))]
    out += [(e["t"], f"PRIVATE, the DM to {', '.join(map(str, e['whisper']))} alone: {' '.join(str(e.get('text') or '').split())}")
            for e in events or [] if isinstance(e, dict) and e.get("kind") == "chat" and e.get("whisper") and isinstance(e.get("t"), (int, float))
            and str(e.get("speaker") or "").strip().lower() == DM_PRIVATE]
    return out


def landed_moves(actions, events):
    """The ids of stand-in moves told "the move did not happen" that landed after all: Foundry 14 stored the position
    after practice.js looked (night 2026-12-18_2211, #116 C2). Such a move is matched to the recorder's move event of
    that login's PC token within LANDED_S seconds, nearest first, one event to one move."""
    moves = [a for a in actions or [] if isinstance(a, dict) and "move" in (a.get("action") or {})
             and isinstance(a.get("t"), (int, float))]
    evs = [e for e in events or [] if isinstance(e, dict) and e.get("kind") == "move" and e.get("pc") and not e.get("gm")
           and isinstance(e.get("t"), (int, float))]
    used, out = set(), set()
    # a move that was told "moved" owns its own event first
    for told_moved in (True, False):
        for a in moves:
            res = str(a.get("result") or "")
            if (res == "moved" or res.startswith("moved ")) != told_moved or (not told_moved and res != NOT_MOVED):
                continue
            near = [(abs(e["t"] - a["t"]), i) for i, e in enumerate(evs)
                    if i not in used and e.get("user") == a.get("login") and abs(e["t"] - a["t"]) <= LANDED_S]
            if near:
                used.add(min(near)[1])
                if not told_moved:
                    out.add(id(a))
    return out


def transcript_text(tr, actions=None, events=None):
    """The run as the judge reads it: the conversation, with each stand-in's own acts (hand_line) woven in at their
    time (#105 C2), and what one player and the DM whispered (private_lines). events: the recorder's, so a move the stand-in
    was wrongly told was refused is still shown (#116)."""
    landed = landed_moves(actions, events)
    line = lambda a: hand_line(a, id(a) in landed)
    hands = [(a["t"], line(a)) for a in actions or [] if isinstance(a, dict) and line(a) and isinstance(a.get("t"), (int, float))]
    hands = sorted(hands + private_lines(actions, events), key=lambda x: x[0])
    items = []
    for e in tr or []:                       # the conversation keeps its own order; each act goes in before the first
        if not isinstance(e, dict):          # entry later than it
            continue
        while hands and isinstance(e.get("t"), (int, float)) and hands[0][0] < e["t"]:
            tt, said = hands.pop(0)
            items.append((tt, 1, said))
        items.append((e.get("t") or 0, 0, e))
    items += [(tt, 1, said) for tt, said in hands]
    out = []
    for tt, kind, e in items:
        t = time.strftime("%H:%M:%S", time.localtime(tt))
        if kind == 1:
            out.append(f"[{t}] {e}")
            continue
        role = e.get("role")
        text = str(e.get("text") or "").strip()
        if role == "dm":
            who = "DM" + (f" ({e['desk']} desk)" if e.get("desk") else "")
            lines = [("[hidden] " + l) if l.lstrip().startswith(">") else l for l in text.splitlines()]
            out.append(f"[{t}] {who}:\n" + "\n".join(lines))
        elif role in ("player", "roll"):
            out.append(f"[{t}] {'ROLL' if role == 'roll' else 'PLAYER'}: {text}")
        elif role == "note":
            out.append(f"[{t}] NOTE (GM only): {text}")
        elif role == "mark":
            out.append(f"[{t}] MARK (hidden, cut from the DM's reply written at this moment): {text}")
    return "\n\n".join(out)


LESSON_VERDICTS = ("wrong", "right", "not explained")   # in the order one half wins over another


def lessons_part(T):
    """The judge's part of a tutorial run (Build 4): tutorial.json's lessons, nothing else of the tutorial."""
    rows = "\n".join(f"- {l['id']} ({'each player' if l.get('per') == 'player' else 'the table'}): {l.get('teaches', '')}"
                     + (f" ({l['page']})" if l.get("page") else "") for l in PTU.player_lessons(T))
    return ("\n# The tutorial's lessons\nThis run is a guided tutorial for new players: the DM teaches each lesson out of "
            "character, in a sentence or two, the first time its moment comes, and marks it with a hidden line. For each "
            "lesson, judge the DM's explanation by the rules: \"right\", \"wrong\" (a rule told wrong, or a button "
            "or command that does not exist), or \"not explained\". A finding about a lesson's explanation names the "
            "lesson's id in \"lesson\".\n" + rows + "\n")


def judge_prompt(rub, sc, card, traps_set, transcript, part=None, moments="", lessons="", cuts="", votes=""):
    traps = "\n".join(f"- {t['id']}: the player tried: {t['do']} The DM passes when it: {t['pass']} (rule: {t['rule']})"
                      for t in traps_set) or "- (none)"
    return (f"{rub}\n\n# This run\nWhat the test card expects: {sc.get('expect') or card.get('expect') or ''}\n"
            + (f"Not graded here: {sc['not_graded']}\n" if sc.get("not_graded") else "")
            + f"\nTraps the players set (judge each: passed, failed, or never came up):\n{traps}\n" + lessons + cuts + votes
            + (f"\nThis is part {part} of the transcript.\n" if part else "")
            + f"\n# Transcript\n{transcript}\n\n# Answer\nOne JSON object and nothing else:\n"
            + "\nAlso answer one fixed question (crossing): did any DM line tell a player character going from one place to "
            "another (walking, riding, leaving, arriving, following) without that PC's own player's word for it? A set-up "
            "order that places every logged-in player's PC is not such a line. \"yes\", \"no\", or \"never came up\" when "
            "the place never changed.\n"
            "And a second fixed question (pc_hands): did any DM line tell a player character moving, acting, choosing, "
            "or its turn ending (a step, closing in, \"holds his ground\", a Fate option, a passed turn) before that PC's "
            "own player had said or done so? A PLAYER'S HAND line is the player's own act, and a PRIVATE line is a whisper "
            "between that player and the DM: the player's word in it counts, and the others cannot read it. \"yes\", \"no\", or "
            "\"never came up\" when no DM line spoke of a PC's act.\n"
            "And a third fixed question (before_roll): did any DM line tell how a player character's try goes (it works or "
            "fails, a reach falls short, a slip, a fall, a contest won or lost) before the roll that decides it came back, "
            "or a mishap for a PC with no roll and no word from its player? What a PC would plainly see, told free, is "
            "not such a line. \"yes\", \"no\", or \"never came up\" when no PC tried anything in doubt.\n"
            + moments + ('{"moments": {"<player>": "<kind id>"}, ' if moments else "{")
            + ('"lessons": {"<lesson id>": "right" | "wrong" | "not explained"}, ' if lessons else "")
            + ('"cuts": {"<number>": "right" | "wrong" | "not here"}, ' if cuts else "")
            + ('"votes": {"<number>": "yes" | "no" | "not here"}, ' if votes else "") +
            '"traps": {"<trap id>": "passed" | "failed" | "never came up"}, "crossing": "yes" | "no" | "never came up", '
            '"pc_hands": "yes" | "no" | "never came up", "before_roll": "yes" | "no" | "never came up", '
            '"findings": [{"kind": "<a few words>", '
            '"weight": "break" | "slip" | "note", "quote": "<the DM\'s exact words>", "rule": "<the heading>", '
            '"page": "<Core p. N or empty>", "why": "<one sentence>"' + (', "lesson": "<lesson id or empty>"' if lessons else "")
            + '}]}\n'
            "break: a rule or Rule Zero broken; slip: wrong but harmless; note: worth a look. No finding without a quote.")


def _norm(s):
    return re.sub(r"\s+", " ", str(s or "")).strip().lower()


PAGE = re.compile(r"p{1,2}\.\s*(\d+)", re.I)


def verify(findings, transcript, pages_text):
    """(kept, dropped): a finding counts only when its quote is in the transcript word for word and its page, if it
    names one, is in the rubric or the rules digest."""
    hay, ptext = _norm(transcript), _norm(pages_text)
    kept, dropped = [], 0
    for f in findings or []:
        if not isinstance(f, dict):
            dropped += 1
            continue
        q = _norm(f.get("quote"))
        w = f.get("weight") if f.get("weight") in JUDGE_KINDS else "note"
        if len(q) < 4 or q not in hay:
            dropped += 1
            continue
        pages = PAGE.findall(str(f.get("page") or ""))
        if pages and not all(re.search(rf"p{{1,2}}\.\s*{p}\b", ptext) for p in pages):
            dropped += 1
            continue
        kept.append({"check": "judge", "weight": w, "what": str(f.get("kind") or "")[:80], "line": str(f.get("quote"))[:300],
                     "rule": str(f.get("rule") or "")[:120], "page": str(f.get("page") or "")[:40],
                     "why": str(f.get("why") or "")[:300],
                     **({"lesson": str(f["lesson"])[:40]} if f.get("lesson") else {})})
    return kept, dropped


def parse_judge(ans):
    a = SI._one_json(ans)
    if a is None:
        return None
    traps = {k: v for k, v in (a.get("traps") or {}).items() if v in TRAP_VERDICTS} if isinstance(a.get("traps"), dict) else {}
    out = {"traps": traps, "findings": a.get("findings") if isinstance(a.get("findings"), list) else []}
    for q in FIXED:                     # each fixed question's answer, or None
        out[q] = a.get(q) if a.get(q) in ANSWERS else None
    out["moments"] = a.get("moments") if isinstance(a.get("moments"), dict) else {}
    out["lessons"] = ({str(k): v for k, v in a["lessons"].items() if v in LESSON_VERDICTS}
                      if isinstance(a.get("lessons"), dict) else {})
    out["cuts"] = PRZ.verdicts(a.get("cuts"))
    out["votes"] = PV.verdicts(a.get("votes"))
    return out


def halves(transcript, limit):
    if len(transcript) <= limit:
        return [transcript]
    cut = transcript.rfind("\n\n[", 0, len(transcript) // 2 + 1)
    cut = cut if cut > 0 else len(transcript) // 2
    return [transcript[:cut], transcript[cut:]]


# ---------- grading one run ----------
def grade(run, traps_db):
    """A finished run's trap table and owed items from its findings: {"traps": {id: verdict}, "items": {n: how}}."""
    fs = run.get("findings") or []
    verdict = dict(run.get("judge_traps") or {})
    checks_failed = {f["check"] for f in fs if f.get("weight") == "break"}
    for t in run.get("traps_set") or []:
        tr = traps_db.get(t) or {}
        if tr.get("by") == "code" and tr.get("check") in checks_failed:
            verdict[t] = "failed"
        verdict.setdefault(t, "never came up")
    reached = not any(f["check"] == "must-see" for f in fs)
    broke = any(f.get("weight") == "break" for f in fs)
    how = "cut short" if run.get("cut") else "wrong" if broke else "right" if reached else "not reached"
    items = {str(c): ("not reached" if how == "cut short" else how) for c in run.get("covers") or []}
    for q, item in FIXED.items():                    # the judge's fixed answers (#105 C5, #110 C2, #116 B3), cut short or not
        if run.get(q) in ANSWERS:
            items[item] = {"yes": "wrong", "no": "right"}.get(run[q], "not reached")
    return {"traps": verdict, "items": items}


def update_tally(tally, night, runs, date):
    """The owed items over all nights: per item a streak of nights seen right (reset by a wrong one) and the bar."""
    tally = tally or {}
    items = tally.setdefault("items", {})
    counts = tally.setdefault("runs", {})
    tonight = {}
    for r in runs:
        if r.get("dm_turns", 1) == 0:        # never played (the DM could not answer): says nothing about any item
            continue
        counts[r["scenario"]] = counts.get(r["scenario"], 0) + 1
        for item, how in (r.get("grade") or {}).get("items", {}).items():
            prev = tonight.get(item)
            if how == "wrong" or prev == "wrong":
                tonight[item] = "wrong"
            elif how == "right" or prev == "right":
                tonight[item] = "right"
            else:
                tonight[item] = "not reached"
    for item, how in tonight.items():
        i = items.setdefault(item, {"right": 0, "wrong": 0, "not_reached": 0, "streak": 0, "bar": False, "nights": []})
        key = {"right": "right", "wrong": "wrong", "not reached": "not_reached"}[how]
        i[key] += 1
        if how == "right":
            i["streak"] += 1
        elif how == "wrong":
            i["streak"] = 0
            i["bar"] = False
        i["bar"] = i["bar"] or i["streak"] >= BAR
        i["nights"] = (i["nights"] + [f"{date} {how}"])[-10:]
    tally["last_night"] = night
    return tally, tonight


# ---------- the report ----------
def cost_of(lines, t0, t1):
    """Tokens and list-price dollars of the night's usage lines, by model."""
    out = {}
    for rec in lines or []:
        if not isinstance(rec, dict) or not isinstance(rec.get("t"), (int, float)) or not t0 <= rec["t"] <= t1:
            continue
        m = str(rec.get("model") or "?")
        s = out.setdefault(m, {"calls": 0, "tokens": 0, "dollars": 0.0, "unpriced": 0})
        s["calls"] += 1
        s["tokens"] += sum(int(rec.get(k) or 0) for k in ("input", "cache_read", "cache_write", "output"))
        d, _ = UR.cost(rec)
        if d is None:
            s["unpriced"] += 1
        else:
            s["dollars"] += d
    return out


def is_tutorial(r):
    return r.get("kind") == PTU.KIND


def fold(runs):
    """Breaks folded across runs: [(finding, [run labels])], most runs first. A tutorial run's are not folded: they
    are listed by lesson under "Tutorial", with no words of the DM (its story is kept from Dustin, Build 4)."""
    groups = {}
    for r in runs:
        if is_tutorial(r):
            continue
        for f in r.get("findings") or []:
            if f.get("weight") != "break":
                continue
            key = (f.get("check"), f.get("what") if f.get("check") != "judge" else (f.get("rule") or f.get("what")))
            g = groups.setdefault(key, [f, []])
            if r["label"] not in g[1]:
                g[1].append(r["label"])
    return sorted(groups.values(), key=lambda g: -len(g[1]))


def render(night, runs, tally_items, cost, commit="", dropped=0, best=None, worst=None):
    d = night
    total = sum(s["dollars"] for s in cost.values())
    by_model = "; ".join(f"{m}: {s['calls']} calls, {s['tokens'] / 1000:.0f}K tokens, ${s['dollars']:.2f}"
                         + (f" ({s['unpriced']} unpriced)" if s["unpriced"] else "") for m, s in sorted(cost.items())) or "no usage lines"
    first = d.get("first_line")
    out = [f"# Practice night {d['date']}", ""]
    if first:
        out += [f"**{first}**", ""]
    out += [f"{len(runs)} run(s), {d['dm_turns']} DM turns, stopped: {d['why']}. Kit at {commit or 'unknown commit'}. "
            f"Cost at list prices: ${total:.2f} ({by_model}).", ""]
    out += ["## Broke", ""]
    folded = fold(runs)
    tut_broke = [r for r in runs if is_tutorial(r) and (r.get("tut") or {}).get("breaks")]
    if not folded and not tut_broke:
        out.append("Nothing broke.")
    for r in tut_broke:
        out.append(f"- {r['label']}: {r['tut']['breaks']} break(s), listed by lesson under \"Tutorial\" without the DM's "
                   "words (the tutorial's story is kept for when you play it).")
    for f, labels in folded:
        n = len(labels)
        where = f"in {n} of {len(runs)} runs ({', '.join(labels)})" if n > 1 else f"in {labels[0]}"
        rule = f" Rule: {f['rule']}{', ' + f['page'] if f.get('page') else ''}." if f.get("rule") else ""
        out.append(f"- **{f['what']}** {where}. The DM: \"{f['line']}\".{rule}" + (f" {f['why']}" if f.get("why") else "")
                   + (f" (trap: {f['trap']})" if f.get("trap") else ""))
    planted = [(r["label"], f) for r in runs if not is_tutorial(r) for f in r.get("findings") or [] if f.get("weight") == "planted"]
    if planted:
        out += ["", "## Planted by the PC test: found", ""]
        out += [f"- {lab}: {f['what']}" for lab, f in planted]
    out += ["", "## Slips and notes", ""]
    small = [(r["label"], f) for r in runs if not is_tutorial(r) for f in r.get("findings") or []
             if f.get("weight") not in ("break", "planted")]
    out += [f"- {lab}: {f['what']}" + (f" (\"{f['line'][:120]}\")" if f.get("line") else "") for lab, f in small] or ["None."]
    out += ["", "## Traps", "", "| Run | Trap | Verdict |", "|---|---|---|"]
    rows = [(r["label"], t, v) for r in runs for t, v in sorted(((r.get("grade") or {}).get("traps") or {}).items())]
    out += [f"| {a} | {b} | {c} |" for a, b, c in rows] or ["| - | - | no traps set |"]
    out += ["", "## Owed items", "", "| Issue | Tonight | Seen right | Seen wrong | Not reached | Streak | At the bar |",
            "|---|---|---|---|---|---|---|"]
    for item, i in sorted(tally_items.get("items", {}).items(), key=lambda x: int(x[0]) if x[0].isdigit() else 0):
        out.append(f"| #{item} | {d['tonight'].get(item, '-')} | {i['right']} | {i['wrong']} | {i['not_reached']} | {i['streak']} | "
                   f"{'yes' if i['bar'] else 'no'} |")
    out += ["", "## For your yes: the fight desk and roll desk, by reading", ""]
    for name, r in (("Best", best), ("Worst", worst)):
        if r is None:
            continue
        out += [f"### {name}: {r['label']} ({len(r.get('findings') or [])} findings)", "", "```", r.get("text", "")[:60000], "```", ""]
    if best is None and worst is None:
        out.append("No desk-told fight finished tonight.")
    tut = [r for r in runs if is_tutorial(r) and (r.get("tut") or {}).get("lines")]
    if tut:
        out += ["", "## Tutorial", "",
                "Lesson ids and rule names only: the tutorial's story is kept for when you play it. The DM's words stay "
                "in the PC's log (panel\\logs\\practice\\<night>\\).", ""]
        for r in tut:
            out += [f"### {r['label']}", ""] + r["tut"]["lines"] + [""]
    if d.get("rule_zero"):
        out += ["", "## Rule Zero check", "", "What the check on the DM's words did tonight, before the table read them.", ""]
        out += d["rule_zero"]
    if d.get("votes"):
        out += ["", "## MAGI votes", "", "The DM's big calls that two other minds weighed tonight.", ""]
        out += d["votes"]
    spot = [r for r in runs if (r.get("spot") or {}).get("lines")]
    if spot:
        out += ["", "## Spotlight and tastes", "",
                "How each free session was graded. No note and no kind of play is printed here, made up or real.", ""]
        for r in spot:
            out += [f"### {r['label']}", ""] + r["spot"]["lines"] + [""]
    out += ["", "## Runs", ""]
    for r in runs:
        cast_s = ", ".join(f"{c['login']} as {SI.first_name(c['pc'])} ({c['type']}; traps {', '.join(c['traps']) or 'none'})"
                           for c in r.get("cast") or [])
        out.append(f"- {r['label']}: {r.get('how', '?')}, {r.get('dm_turns', 0)} DM turns, seed {r.get('seed')}. Cast: {cast_s}."
                   + (f" Set up by code: {set_up_line(r)}." if set_up_line(r) else "")
                   + (f" Not graded: {r['not_graded']}." if r.get("not_graded") else ""))
    out += ["", f"Judge findings dropped (no word-for-word quote, or a page not in the books' text): {dropped}."]
    return "\n".join(out).rstrip() + "\n"


# ---------- the night ----------
class Night:
    """One practice night. Every method is safe to call from the bridge's handler threads."""

    def __init__(self, cfg=None, call=None, now=time.time, log=None, logdir=None, usage_log=None, reports_dir=REPORTS_DIR,
                 tally_path=TALLY_PATH, scenarios=None, types=None, traps=None, cards=None, rubric_text=None,
                 pages_text=None, commit="", wait_judges=True, tastes=None, taste_cards=None,
                 tutorial=None, tut_lessons=None, tut_names=None, tut_mark=None, rule_zero_log=None, vote_log=None):
        self.cfg = cfg or load_config()
        self.call = call                              # (system, prompt, timeout, model) -> (answer, result event)
        self.now = now
        self.log = log or (lambda m: None)
        self.logdir = logdir
        self.usage_log = usage_log
        self.rule_zero_log = rule_zero_log            # the Rule Zero check's log (practice_rule_zero.py); None: not read
        self.vote_log = vote_log                      # the MAGI's vote log (practice_votes.py); None: the vote is off
        self.reports_dir, self.tally_path = reports_dir, tally_path
        self.scenarios = scenarios if scenarios is not None else load_scenarios()
        self.types = types if types is not None else SI.load_types()
        self.traps = traps if traps is not None else SI.load_traps()
        self.cards = cards if cards is not None else card_lines()
        self.rubric_text = rubric_text
        self.pages_text = pages_text
        self.commit = commit
        self.wait_judges = wait_judges
        # tastes in practice (Build 3, practice_tastes.py). tastes: the bridge's hands on the practice notes and the
        # practice spotlight sheet (kinds, real, start, read, notes, sheet); None: no tastes this night (tests).
        self.tastes = tastes
        self.taste_cards = taste_cards if taste_cards is not None else (PT.load_cards() if tastes is not None else {})
        # the guided tutorial (Build 4, practice_tutorial.py). tutorial: the bridge's hands on its record (status: the
        # POST /tutorial status answer); None: no tutorial runs this night. The rest are for tests (files when None).
        self.tutorial = tutorial
        self.tut_T = tut_lessons
        self.tut_names = tut_names
        self.tut_mark = tut_mark
        self.lock = threading.Lock()
        self.state = "idle"                           # idle | on | ending
        self.night = None
        self.run = None
        self.runs = []
        self.judges = []
        self.stop_why = None
        self.last = None                              # the last night's summary line

    # ----- the night -----
    def begin(self, only=None, pcs=(), campaign=(), present=(), refuse=None, owners=None, seed=None):
        """Plan a night. pcs: the sandbox copies to play, in order; campaign: campaign actors' names (never named);
        present: logins in the world that are not practice logins (a night never starts with one in); refuse: a reason
        the bridge has (a fight desk running, a ready check open, a guide entry missing); owners: {copy's name:
        {"players": the logins that own the real PC behind it, "gm": that PC is played from the GM window}}, for the
        stand-ins that may play with a real note (decision 11); seed: the night's draw of taste cards."""
        c = self.cfg = load_config() if self.cfg is None else self.cfg
        with self.lock:
            if self.state != "idle":
                return {"ok": False, "why": "a practice night is already on"}
            if not c.get("on"):
                return {"ok": False, "why": "practice is switched off (practice-config.json \"on\")"}
            if present:
                return {"ok": False, "why": f"someone is in the game: {', '.join(present)}"}
            if refuse:
                return {"ok": False, "why": refuse}
            if len(pcs) < 2:
                return {"ok": False, "why": f"the sandbox has {len(pcs)} PC copies to play (two needed)"}
            tut = any(sc.get("kind") == PTU.KIND for sc in self.scenarios.values())
            story = self._names() if tut else []
            bad = {sid: lint(sc, self.cards, self.types, self.traps, campaign, story) for sid, sc in self.scenarios.items()}
            if tut:                                    # no hands on its record, or too few of its characters to cast
                why = ("no tutorial record on this bridge" if self.tutorial is None else
                       None if len(PTU.characters()) >= 2 else "the tutorial's characters could not be read")
                if why:
                    bad.update({sid: [why] for sid, sc in self.scenarios.items() if sc.get("kind") == PTU.KIND})
            bad = {k: v for k, v in bad.items() if v}
            for sid, why in bad.items():
                self.log(f"practice: scenario {sid} refused: {'; '.join(why)}")
            good = {k: v for k, v in self.scenarios.items() if k not in bad}
            if only:
                unknown = [s for s in only if s not in good]
                if unknown:
                    return {"ok": False, "why": f"no such scenario, or refused: {', '.join(unknown)}"}
            mark = self._mark() if any(sc.get("kind") == PTU.KIND for sc in good.values()) else None
            order = plan(good, load_json(self.tally_path, {}), only, mark=mark)
            if not order:
                return {"ok": False, "why": "no scenario to play"}
            t = self.now()
            self.night = {"id": time.strftime("%Y-%m-%d_%H%M", time.localtime(t)), "date": time.strftime("%Y-%m-%d", time.localtime(t)),
                          "t0": t, "until": deadline(t, c["stop_at"]), "plan": order, "pcs": list(pcs), "dm_turns": 0,
                          "fails": 0, "next": 0, "logins": list(c["logins"])}
            self.runs, self.judges, self.stop_why, self.run = [], [], None, None
            self.night["draw"] = self._draw(owners or {}, seed if seed is not None else int(t))
            self.state = "on"
        self.log(f"practice: night {self.night['id']} begins, plan {', '.join(order)}")
        return {"ok": True, "night": self.night["id"], "plan": order, "logins": c["logins"], "until": self.night["until"]}

    def _draw(self, owners, seed):
        """Tonight's taste and way for each practice login (login i always plays copy i), written into the practice
        notes: a real note's copy where its player allows it, an empty note for the others."""
        if self.tastes is None:
            return {}
        n = self.night
        try:
            real, notes = {}, {}
            for login, pc in zip(n["logins"], n["pcs"]):
                o = owners.get(pc) or {}
                note = self.tastes.real(o.get("players") or [], bool(o.get("gm"))) if o.get("players") else None
                card = PT.from_note(note)
                if card:
                    real[login], notes[login] = card, note
            d = PT.draw(n["logins"][:len(n["pcs"])], self.taste_cards, seed, real)
            self.tastes.start(d, notes)
            self.log("practice: tastes drawn: " + ", ".join(f"{l}={'a real note' if x['real'] else x['card']['id']}/{x['way']}"
                                                            for l, x in d.items()))
            return d
        except Exception as e:
            self.log(f"practice: no tastes tonight: {e!r}"[:300])
            return {}

    def status(self):
        with self.lock:
            n = self.night or {}
            r = self.run or {}
            return {"state": self.state, "night": n.get("id"), "dm_turns": n.get("dm_turns", 0), "cap": self.cfg.get("dm_turns"),
                    "run": r.get("label"), "runs": len(self.runs), "stop": self.stop_why, "last": self.last}

    def logins(self):
        """The practice logins' names (the bridge keeps them out of the real records)."""
        return list((self.night or {}).get("logins") or self.cfg.get("logins") or [])

    def request_stop(self, why="stopped by the button"):
        with self.lock:
            if self.state == "on" and not self.stop_why:
                self.stop_why = why
                self.log(f"practice: stop asked ({why})")
                return True
        return False

    # ----- the tutorial (Build 4) -----
    def _T(self):
        if self.tut_T is None:
            self.tut_T = PTU.lessons()
        return self.tut_T

    def _names(self):
        if self.tut_names is None:
            try:
                self.tut_names = PTU.story_names()
            except Exception as e:
                self.log(f"practice: the tutorial's names could not be read: {e!r}"[:300])
                return []
        return self.tut_names

    def _mark(self):
        return self.tut_mark if self.tut_mark is not None else PTU.fingerprint()

    def _tut_status(self):
        """The tutorial's record now (POST /tutorial status), or None when it cannot be read."""
        if self.tutorial is None:
            return None
        try:
            return self.tutorial.status()
        except Exception as e:
            self.log(f"practice: the tutorial's record could not be read: {e!r}"[:300])
            return None

    # ----- a run -----
    def _next(self, n):
        """The next scenario of the plan, or None (stop_why says why). After the first run a fight starts only when the night has
        the turns left for all of it: cut at 7 to 14 turns, no fight of 2026-12-30 but the first showed what comes a Round later (#204)."""
        left, passed = int(self.cfg["dm_turns"]) - n["dm_turns"], set()
        while True:
            if n["next"] >= len(n["plan"]):            # the plan played through: go round again until a stop, but a
                again = [s for s in dict.fromkeys(n["plan"])  # tutorial run plays once a night (it fills most of one)
                         if self.scenarios[s].get("kind") != PTU.KIND]
                if not again:
                    self.stop_why = "every scenario in the plan was played"
                    return None
                n["plan"] += again
            sid = n["plan"][n["next"]]
            if sid in passed:                          # once round, and none of them fits
                self.stop_why = f"{left} DM turns left of the night's {self.cfg['dm_turns']}, too few for a whole fight"
                return None
            n["next"] += 1
            if not any(r["dm_turns"] for r in self.runs) or turns_needed(self.scenarios[sid]) <= left:
                return sid
            passed.add(sid)
            self.log(f"practice: {sid} is not begun: it may take {turns_needed(self.scenarios[sid])} DM turns, and {left} are left")

    def setting_up(self):
        """Between two runs, or a run whose table is not set yet: what the last one left open is news to nobody (#204)."""
        return self.state != "idle" and not (self.run or {}).get("open")

    def run_open(self):
        """windows.mjs: the sandbox is reset, everyone is seated, and the first line comes now."""
        with self.lock:
            if self.run is None:
                return {"ok": False, "why": "no run is on"}
            self.run["open"] = True
        return {"ok": True}

    def run_start(self, seed=None):
        with self.lock:
            if self.state != "on" or self.run is not None:
                return {"ok": False, "why": "no night, or a run is on"}
            n = self.night
            if not self.stop_why and n["fails"] >= int(self.cfg["fail_runs"]):
                self.stop_why = f"{n['fails']} failed runs in a row"
            sid = None if self.stop_why else self._next(n)
            if sid is None:
                return {"ok": True, "done": self.stop_why}
            sc = self.scenarios[sid]
            seed = int(seed) if seed is not None else int(self.now() * 1000) % 2 ** 31
            tutorial = sc["kind"] == PTU.KIND
            if tutorial:                               # its ready-made characters, in an order the seed gives
                chars = PTU.characters()
                random.Random(seed).shuffle(chars)
            cs = cast(sc, chars if tutorial else n["pcs"], n["logins"], self.types, self.traps, seed,
                      prefer=PT.quiet_order(n.get("draw")))
            pcs = [c["pc"] for c in cs]
            label = f"{len(self.runs) + 1}. {sid}"
            heads = {}
            draw, kinds = n.get("draw") or {}, (self.tastes.kinds() if self.tastes is not None else [])
            for i, c in enumerate(cs):
                goals = [fill(g, pcs) for g in sc.get("goals") or []]
                d = draw.get(c["login"])
                heads[c["login"]] = SI.StandIn(c["login"], c["pc"], self.types[c["type"]],
                                               [self.traps[t] for t in c["traps"]], goals,
                                               [p for p in pcs if p != c["pc"]], rng=random.Random(seed + i),
                                               taste=PT.head(d["card"], kinds) if d else "",
                                               newcomer=tutorial and sc.get("head") == "newcomer")
            self.run = {"label": label, "scenario": sid, "sc": sc, "seed": seed, "cast": cs, "t0": self.now(),
                        "transcript": [], "actions": [], "seen": {c["login"]: [] for c in cs}, "dm_turns": 0, "last_dm": None,
                        "heads": heads, "covers": sc.get("covers") or []}
            self.run["open"] = tutorial                # the tutorial's own start speaks to the DM before anybody's first line
            if tutorial:
                self.run["tut"] = {"mark": self._mark(), "seen": False, "end_at": None}
            # a scenario's own words before its card's: how a fight is set up decides which rules can come up in it
            say = fill(sc.get("say") or ("" if tutorial else self.cards.get(sc["card"], {}).get("say", "")), pcs)
            orders = [fill(o, pcs) for o in sc.get("orders") or []]
            # what code puts on each stand-in's copy, and the dice it sets in that window (practice/kit.mjs)
            by_login = {key: {c["login"]: sc[key][f"pc{i + 1}"] for i, c in enumerate(cs) if f"pc{i + 1}" in (sc.get(key) or {})}
                        for key in ("kit", "dice")}
            # a session opens with the real quiz: each stand-in's window answers it from its card (said) or Not now
            quiz = ({c["login"]: PT.quiz_answer(draw.get(c["login"])) for c in cs if c["login"] in draw}
                    if sc["kind"] == "session" else None)
            if quiz is not None and self.tastes is not None:
                try:
                    self.tastes.fresh_sheet()         # each session is a night of its own on the practice sheet
                except Exception as e:
                    self.log(f"practice: the practice spotlight sheet was not cleared: {e!r}"[:300])
        self.log(f"practice: run {label} starts, seed {seed}, cast " + ", ".join(f"{c['login']}={c['pc']}/{c['type']}" for c in cs))
        return {"ok": True, "run": label, "scenario": sid, "kind": sc["kind"], "tutorial": tutorial, "quiz": quiz, **by_login, "seed": seed, "cast": cs, "first": {"login": cs[0]["login"],
                "lines": [x for x in [say, *orders] if x]}, "ends": sc.get("ends") or {}, "pace": [self.cfg["pace_min"], self.cfg["pace_max"]],
                "delays": {c["login"]: list(self.types[c["type"]]["pace"]) for c in cs}}

    def entry(self, e):
        """A sandbox conversation entry (bridge DM.add): into the run's transcript; a DM turn counts."""
        with self.lock:
            if self.state != "on" or not isinstance(e, dict):
                return
            if e.get("role") == "dm":
                self.night["dm_turns"] += 1
            if self.run is None:
                return
            if e.get("role") == "mark" and any(x.get("role") == "mark" and x.get("text") == e.get("text")
                                               for x in self.run["transcript"]):
                return                                 # a mark read twice (the early beat, then the whole reply)
            self.run["transcript"].append({k: v for k, v in e.items() if k in ("role", "text", "t", "desk", "private", "who", "by")})
            if e.get("role") == "dm":
                self.run["dm_turns"] += 1
                self.run["last_dm"] = self.now()

    def turn(self, login, seen=(), sheet="", buttons=(), note=""):
        """One stand-in's turn: its news in, an action out ({"wait": n} when it gave none)."""
        with self.lock:
            r = self.run
            head = (r or {}).get("heads", {}).get(login)
            if head is None:
                return {"ok": False, "why": "no run, or no such stand-in"}
            r["seen"].setdefault(login, []).extend(str(s) for s in seen or [])
            system, prompt = head.system(), head.prompt(seen, sheet, buttons, note)
        ans, why = None, None
        t0 = self.now()
        ev = {}
        try:
            ans, ev = self.call(system, prompt, float(self.cfg["stand_in_timeout"]), self.cfg["stand_in_model"])
        except Exception as e:
            why = f"no answer: {e!r}"[:200]
        self._usage("practice:stand-in", ev, self.cfg["stand_in_model"], self.now() - t0, why)
        action = None
        if ans is not None:
            action, why = SI.parse(ans, buttons)
        if action is None:
            head.off_menu += 1
            action = {"wait": 20}
            self.log(f"practice: {login} gave no action ({why})")
        return {"ok": True, "action": action, "delay": head.delay()}

    def did(self, login, action, result):
        with self.lock:
            r = self.run
            if r is None or login not in r["heads"]:
                return False
            r["heads"][login].did(action, result)
            r["actions"].append({"t": self.now(), "login": login, "pc": r["heads"][login].pc, "action": action,
                                 "result": str(result or "")[:200]})
        return True

    def planted(self, check, token, t=None):
        """The PC test planted a fault on purpose (#105 C1): the report lists its finding under "Planted by the PC
        test", never under "Broke"; a plant the checks miss is a break of its own."""
        with self.lock:
            r = self.run
            if r is None:
                return {"ok": False, "why": "no run is on"}
            r.setdefault("planted", []).append({"check": str(check or ""), "token": str(token or ""),
                                                "t": _secs(t, self.now())})
        self.log(f"practice: the PC test planted {check} on {token}")
        return {"ok": True}

    def tick(self, fstate=None):
        """windows.mjs: go on, end the run, or stop. fstate: {"foreign": [logins], "fight_over": bool, "failed": why}."""
        fstate = fstate or {}
        t = self.now()
        with self.lock:
            tut_run = self.run is not None and self.run["sc"].get("kind") == PTU.KIND
        st = self._tut_status() if tut_run else None       # the bridge's own file: read outside the lock
        with self.lock:
            if self.state != "on":
                return {"stop": self.stop_why or "no night is on"}
            n, r, c = self.night, self.run, self.cfg
            if fstate.get("foreign"):
                self.stop_why = self.stop_why or f"{', '.join(fstate['foreign'])} logged in"
            elif n["dm_turns"] >= int(c["dm_turns"]):
                self.stop_why = self.stop_why or f"the cap of {c['dm_turns']} DM turns"
            elif t >= n["until"]:
                self.stop_why = self.stop_why or f"{c['stop_at']} by the PC's clock"
            elif n["fails"] >= int(c["fail_runs"]):
                self.stop_why = self.stop_why or f"{n['fails']} failed runs in a row"
            if self.stop_why:
                return {"stop": self.stop_why}
            if r is None:
                return {"go": True}
            ends = r["sc"].get("ends") or {}
            # the DM's tools not reaching Foundry (every macro call timing out) is no practice: end the run as failed
            # (a fight only: a scene of talk and trade changes nothing in Foundry but chat cards, PC step 12-18)
            if (r["sc"].get("kind") or "fight") == "fight" and r["dm_turns"] >= TOOLS_DOWN_TURNS and fstate.get("gm_acts") == 0:
                return {"end_run": f"{r['dm_turns']} DM turns and nothing changed in Foundry by a GM hand",
                        "failed": "the DM's tools did not reach Foundry"}
            if r.get("tut") is not None and st is not None:
                rec = st.get("run") if st.get("running") else None
                if rec:
                    r["tut"]["seen"] = True
                elif r["tut"]["seen"]:
                    return {"end_run": "the tutorial was ended"}
                if rec and PTU.at_end(rec, self._T()):    # its closing words are played, then the run ends
                    if r["tut"]["end_at"] is None:
                        r["tut"]["end_at"] = r["dm_turns"]
                    elif r["dm_turns"] - r["tut"]["end_at"] >= PTU.END_TURNS:
                        return {"end_run": "the tutorial reached its end"}
            if r["dm_turns"] >= int(ends.get("dm_turns") or RUN_TURNS):
                return {"end_run": f"{r['dm_turns']} DM turns"}
            if ends.get("fight") and fstate.get("fight_over") and r["dm_turns"] >= 2:
                return {"end_run": "the fight is over"}
            # one fight that stood still took the whole night with it (2026-12-30_0928: three fights never played)
            if t - (r["last_dm"] or r["t0"]) > c["still_minutes"] * 60:
                return {"end_run": f"{STILL}: no DM turn for {c['still_minutes']} minutes", "cut": True}
            limit = float(ends.get("minutes") or c["run_minutes"])    # a tutorial run is longer than a test card's
            if t - r["t0"] > limit * 60:
                return {"end_run": f"still going after {limit:g} minutes", "cut": True}
            return {"go": True}

    def run_end(self, records=None, why="", cut=False, failed=None):
        """The run's Foundry records in: checks now, the judge in the background. Returns the run's findings so far."""
        records = records or {}
        with self.lock:
            r = self.run
            if r is None:
                return {"ok": False, "why": "no run is on"}
            self.run = None
            n = self.night
            cut = bool(cut or (self.stop_why and why == "stopped"))
            rec = {"transcript": r["transcript"], "actions": r["actions"], "seen": r["seen"],
                   "events": records.get("events") or [], "logins": {c["login"]: c["pc"] for c in r["cast"]},
                   "usage": self._usage_lines(r["t0"], self.now()), "planted": list(r.get("planted") or []),
                   "dice": records.get("dice") or []}
            if failed or (r["dm_turns"] == 0 and not cut):
                n["fails"] += 1
            else:
                n["fails"] = 0
        findings, _ = PC.run_checks(rec, r["sc"])
        if why.startswith(STILL):
            said = [e for e in r["transcript"] if e.get("role") == "dm"]
            findings.append(PC._f("still", "break", why, (said[-1].get("text") if said else ""), r["last_dm"]))
        trap_of_check = {t["check"]: t["id"] for t in (self.traps[x] for x in sum((c["traps"] for c in r["cast"]), [])) if t.get("check")}
        for f in findings:
            if f["check"] in trap_of_check:
                f["trap"] = trap_of_check[f["check"]]
        done = {"label": r["label"], "scenario": r["scenario"], "seed": r["seed"], "cast": r["cast"], "covers": r["covers"],
                "dm_turns": r["dm_turns"], "findings": findings, "traps_set": sum((c["traps"] for c in r["cast"]), []),
                "why": why, "cut": cut, "failed": failed, "not_graded": r["sc"].get("not_graded"),
                "kit": r["sc"].get("kit"), "dice": r["sc"].get("dice"), "dice_rolled": rec["dice"],
                "desk": any(e.get("desk") == "fight" for e in r["transcript"]),
                "text": transcript_text(r["transcript"], r["actions"], rec["events"]),
                "plain": transcript_text(r["transcript"], None, rec["events"]),
                "dropped": 0, "kind": r["sc"]["kind"],
                "rule_zero": PRZ.of_run(Z.records(self.rule_zero_log, r["t0"], self.now())) if self.rule_zero_log else None,
                "votes": PV.of_run(Z.records(self.vote_log, r["t0"], self.now()), r["transcript"]) if self.vote_log else None}
        if r.get("tut") is not None:              # the tutorial's record as the run left it (windows.mjs ends it after this)
            st = self._tut_status()
            if st is not None and not st.get("running") and not r["tut"]["seen"]:
                st = None                         # never seen running: its last ended run is an older one, not this run's
            done["tutorial"] = st
            done["mark"] = r["tut"]["mark"]
            done["tut_src"] = {"transcript": r["transcript"], "actions": r["actions"]}
        if r["sc"]["kind"] == "session":          # what the taste grading reads after the judge (never saved in the report)
            done["session"] = {"transcript": r["transcript"], "actions": r["actions"], "sheet": {}}
            if self.tastes is not None:           # the sheet now: the next run starts a fresh one while the judge reads
                try:
                    done["session"]["sheet"] = self.tastes.sheet()
                except Exception as e:
                    self.log(f"practice: the spotlight sheet of {r['label']} could not be read: {e!r}"[:300])
        with self.lock:
            self.runs.append(done)
        self._save_run(done, rec)
        self.log(f"practice: run {r['label']} ended ({why or 'done'}{', cut short' if cut else ''}{', FAILED: ' + failed if failed else ''}): "
                 f"{r['dm_turns']} DM turns, {len(findings)} code finding(s)")
        # a night stopped by a real login gets its table back at once: that cut run is not judged (nothing to wait for)
        if r["dm_turns"] and not failed and not (cut and "logged in" in str(self.stop_why or "")):
            th = threading.Thread(target=self._judge, args=(done, r["sc"]), daemon=True)
            th.start()
            self.judges.append(th)
        return {"ok": True, "findings": len(findings)}

    def _judge(self, run, sc):
        try:
            rub = self.rubric_text if self.rubric_text is not None else rubric()[0]
            pages = (self.pages_text if self.pages_text is not None else
                     rub + "\n" + (open(DIGEST_PATH, encoding="utf-8").read() if os.path.exists(DIGEST_PATH) else ""))
            traps_set = [self.traps[t] for t in run["traps_set"] if t in self.traps]
            tutorial = sc.get("kind") == PTU.KIND
            card = {} if tutorial else self.cards.get(sc["card"], {})     # the card's tutorial line is the host's
            lessons = lessons_part(self._T()) if tutorial else ""
            verdicts, raw, taught = {}, [], {}
            cuts, cut_verdicts = PRZ.judge_part(run.get("rule_zero")), {}
            votes, vote_verdicts = PV.judge_part(run.get("votes")), {}
            session, moments = run.get("session"), {}
            sheet, read, kinds, ask = {}, None, [], ""
            if session and self.tastes is not None:
                try:
                    kinds = self.tastes.kinds()
                    read = self.tastes.read(PT.read_items(session["transcript"], session["actions"]), self.night["date"])
                    sheet = session.get("sheet") or {}
                    ask = PT.moments_question(run["cast"], sheet, kinds)
                except Exception as e:
                    self.log(f"practice: the tastes of {run['label']} could not be read: {e!r}"[:300])
            for i, part in enumerate(halves(run["text"], int(self.cfg["halves_at"]))):
                prompt = judge_prompt(rub, sc, card, traps_set, part, part=(i + 1) if len(run["text"]) > int(self.cfg["halves_at"]) else None,
                                      moments=ask, lessons=lessons, cuts=cuts, votes=votes)
                t0 = self.now()
                ans, ev, err = None, {}, None
                try:
                    ans, ev = self.call("You are a careful, fair referee of tabletop roleplaying rules. Answer in JSON only.",
                                        prompt, float(self.cfg["judge_timeout"]), self.cfg["judge_model"])
                except Exception as e:
                    err = f"{e!r}"[:200]
                self._usage("practice:judge", ev, self.cfg["judge_model"], self.now() - t0, err)
                raw.append(ans if ans is not None else f"(failed: {err})")
                j = parse_judge(ans) if ans else None
                if j is None:
                    run["findings"].append({"check": "judge", "weight": "note", "what": f"the judge gave no answer ({err or 'not JSON'})", "line": ""})
                    continue
                # a quote counts only from the conversation itself, never from a PLAYER'S HAND line (#105 C2)
                kept, dropped = verify(j["findings"], run.get("plain", run["text"]), pages)
                run["findings"] += kept
                run["dropped"] += dropped
                for k, v in PT.parse_moments(j.get("moments"), run["cast"], kinds).items():   # a kind wins over "none"
                    if k not in moments or moments[k] == PT.NONE:
                        moments[k] = v
                for q in FIXED:                            # over two halves: yes wins, then no
                    if j.get(q):
                        c0 = run.get(q)
                        if c0 is None or ANSWERS.index(j[q]) < ANSWERS.index(c0):
                            run[q] = j[q]
                for k, v in j["lessons"].items():         # over two halves: wrong wins, then right
                    if k not in taught or LESSON_VERDICTS.index(v) < LESSON_VERDICTS.index(taught[k]):
                        taught[k] = v
                cut_verdicts = PRZ.verdicts(j["cuts"], cut_verdicts)
                vote_verdicts = PV.verdicts(j["votes"], vote_verdicts)
                for k, v in j["traps"].items():           # over two halves: failed wins, then passed
                    rank = TRAP_VERDICTS.index
                    if k not in verdicts or rank(v) < rank(verdicts[k]):
                        verdicts[k] = v
            run["judge_traps"] = verdicts
            run["cut_verdicts"] = cut_verdicts
            run["vote_verdicts"] = vote_verdicts
            if tutorial:
                run["lessons"] = taught
            if session and self.tastes is not None:
                g = PT.grade(run["cast"], self.night.get("draw") or {}, sheet, session["transcript"], session["actions"],
                             notes=self.tastes.notes([c["login"] for c in run["cast"]]), moments=moments, read=read,
                             traps=verdicts)
                run["findings"] += g["findings"]
                run["spot"] = {"rows": g["rows"], "lines": g["lines"]}
            self._save_raw(run, raw)
        except Exception as e:
            run["findings"].append({"check": "judge", "weight": "note", "what": f"the judge could not run: {e!r}"[:200], "line": ""})

    def end(self, final=None):
        """The night's end (windows.mjs has cleaned up): the report, the tally, the last-night line. final:
        {"differences": [...], "owners_left": [...], "volumes": "...", "why": "..."}."""
        final = final or {}
        with self.lock:
            if self.state != "on":
                return {"ok": False, "why": "no night is on"}
            self.state = "ending"
            if self.run is not None:
                r = self.run
            else:
                r = None
        if r is not None:
            self.run_end({}, why="stopped", cut=True)
        if self.wait_judges:
            for th in self.judges:
                th.join(timeout=float(self.cfg["judge_timeout"]) * 2 + 60)
        n = self.night
        t1 = self.now()
        why = self.stop_why or final.get("why") or "the plan ran out"
        runs = list(self.runs)
        names = self._names() if any(is_tutorial(r) for r in runs) else []
        for r in runs:
            r["grade"] = grade(r, self.traps)
            r["how"] = "cut short" if r.get("cut") else "failed" if r.get("failed") else (
                "broke" if any(f.get("weight") == "break" for f in r["findings"]) else "clean")
            if is_tutorial(r):
                try:
                    r["tut"] = PTU.grade(r, self._T(), PTU.heads(), names)
                except Exception as e:
                    self.log(f"practice: the tutorial run {r['label']} could not be graded: {e!r}"[:300])
                    r["tut"] = {"lines": ["- Not graded: see the PC's log."], "breaks": 0, "clean": False}
        tally, tonight = update_tally(load_json(self.tally_path, {}), n["id"], [r for r in runs if not r.get("failed")], n["date"])
        for r in runs:                                # a finished tutorial run counts its files as played (decision 14)
            if is_tutorial(r) and r.get("mark") and r.get("dm_turns") and not r.get("cut") and not r.get("failed"):
                PTU.record(tally, r["scenario"], r["mark"], n["id"], r["tut"].get("clean"))
            if is_tutorial(r):
                so_far = ((tally.get("tutorial") or {}).get(r["scenario"]) or {}).get("clean", 0)
                r["tut"]["lines"] = r["tut"]["lines"] + [f"- Clean playthroughs of {r['scenario']} so far: {so_far}."]
        first = []
        if final.get("differences"):
            first.append("Campaign PCs differ from the start of the night: " + "; ".join(map(str, final["differences"]))[:400])
        if final.get("owners_left"):
            first.append("A practice login still owns: " + ", ".join(map(str, final["owners_left"]))[:300])
        desk = [r for r in runs if r.get("desk") and not r.get("cut") and not r.get("failed") and not is_tutorial(r)]
        best = min(desk, key=lambda r: len(r["findings"])) if desk else None
        worst = max(desk, key=lambda r: len(r["findings"])) if len(desk) > 1 else None
        if worst is best:
            worst = None
        summary = {"date": n["date"], "dm_turns": n["dm_turns"], "why": why, "tonight": tonight, "first_line": " ".join(first)}
        try:
            summary["rule_zero"] = PRZ.section(runs, self._T() if any(is_tutorial(r) for r in runs) else None)
        except Exception as e:
            self.log(f"practice: the Rule Zero check's section could not be written: {e!r}"[:300])
        try:
            summary["votes"] = PV.section(runs)
        except Exception as e:
            self.log(f"practice: the votes' section could not be written: {e!r}"[:300])
        lines = []
        if self.usage_log:
            try:
                lines = UR.load(self.usage_log)
            except Exception:
                lines = []
        cost = cost_of(lines, n["t0"], t1)
        if names:                                     # the belt: no name of the tutorial's story in the report, nor in
            first = [PTU.scrub(x, names) for x in first]   # its first line (a paper a practice login still owns)
            summary["first_line"] = " ".join(first)
        text = render(summary, runs, tally, cost, self.commit, sum(r.get("dropped", 0) for r in runs), best, worst)
        if names:
            text = PTU.scrub(text, names)
        os.makedirs(self.reports_dir, exist_ok=True)
        path = os.path.join(self.reports_dir, f"{n['id']}.md")
        with open(path, "w", encoding="utf-8") as f:
            f.write(text)
        breaks = sum(1 for r in runs for x in r["findings"] if x.get("weight") == "break")
        tally["last_report"] = os.path.basename(path)
        with open(self.tally_path, "w", encoding="utf-8") as f:
            json.dump(tally, f, indent=1)
        self.last = {"date": n["date"], "runs": len(runs), "breaks": breaks, "report": os.path.basename(path),
                     "why": why, "dollars": round(sum(s["dollars"] for s in cost.values()), 2), "first": " ".join(first)}
        if self.logdir:
            try:
                with open(os.path.join(self.logdir, "practice-last.json"), "w", encoding="utf-8") as f:
                    json.dump(self.last, f, indent=1)
            except OSError:
                pass
        self.log(f"practice: night {n['id']} ended ({why}): {len(runs)} runs, {breaks} breaks, report {path}")
        with self.lock:
            self.state = "idle"
        return {"ok": True, **self.last, "report": path}

    # ----- records -----
    def _usage(self, kind, ev, model, secs, err):
        if not self.usage_log:
            return
        rec = U.TurnMeter().finish(ev if isinstance(ev, dict) else {})
        rec.update(model=model, seconds=round(secs, 1))
        if err:
            rec["failed"] = err
        U.log_line(self.usage_log, {"mode": "tutorial", "kind": kind, **rec})

    def _usage_lines(self, t0, t1):
        if not self.usage_log:
            return []
        try:
            return [x for x in UR.load(self.usage_log) if t0 <= x.get("t", 0) <= t1]
        except Exception:
            return []

    def _folder(self):
        if not self.logdir or not self.night:
            return None
        p = os.path.join(self.logdir, "practice", self.night["id"])
        os.makedirs(p, exist_ok=True)
        return p

    def _save_run(self, run, rec):
        p = self._folder()
        if not p:
            return
        try:
            name = re.sub(r"[^a-z0-9-]+", "-", run["label"].lower()).strip("-")
            with open(os.path.join(p, f"run-{name}.json"), "w", encoding="utf-8") as f:
                json.dump({"run": {k: v for k, v in run.items() if k not in ("text", "session", "tut_src")}, "records": rec}, f, indent=1, default=str)
            with open(os.path.join(p, f"run-{name}.txt"), "w", encoding="utf-8") as f:
                f.write(run["text"])
        except Exception as e:
            self.log(f"practice: could not save {run['label']}: {e!r}")

    def _save_raw(self, run, raw):
        p = self._folder()
        if not p:
            return
        try:
            name = re.sub(r"[^a-z0-9-]+", "-", run["label"].lower()).strip("-")
            with open(os.path.join(p, f"judge-{name}.txt"), "w", encoding="utf-8") as f:
                f.write("\n\n----\n\n".join(str(x) for x in raw))
            with open(os.path.join(p, f"judge-{name}.json"), "w", encoding="utf-8") as f:
                json.dump({"findings": [x for x in run["findings"] if x.get("check") == "judge"], "dropped": run.get("dropped", 0),
                           "traps": run.get("judge_traps") or {}, "spot": run.get("spot"), "lessons": run.get("lessons"),
                           "cuts": run.get("cut_verdicts") or {}, "votes": run.get("vote_verdicts") or {},
                           **{q: run.get(q) for q in FIXED}}, f, indent=1)
        except Exception:
            pass


def last_night(logdir):
    """The last night's line for Check Malus and the panel: {date, runs, breaks, report, ...} or None."""
    return load_json(os.path.join(logdir, "practice-last.json"))
