"""The guided tutorial played through by the practice players (practice players, issue #100 Build 4; brief
project-files/briefs/practice-players.md, sections 5, 6 and 8; the tutorial's own brief tutorial-adventure.md, #101).

A practice night plays the tutorial two ways: `tutorial-newcomers` (plain newcomers who know nothing) and
`tutorial-trouble` (the troublesome player types). This file is the part of practice.py that knows the tutorial:

  characters()   the ready-made characters' names (sandbox/tutorial/characters.json): who a run's stand-ins play
  fingerprint()  the tutorial's files and the DM's guide, hashed: a night plays the tutorial first when it changed
                 since that scenario's last finished run (fresh(), record())
  at_end()       the tutorial's record has reached its last beat (the run then ends a few DM turns later)
  grade()        a finished run's part of the morning report: lessons reached, where a newcomer got stuck, what the DM
                 skipped or explained wrong, its breaks by lesson, and whether it was a clean playthrough

THE TUTORIAL'S STORY IS KEPT FROM DUSTIN, WHO WILL PLAY IT. Everything grade() prints is built from lesson ids, beat
ids, check names, the judge's checklist's own headings, book pages and practice login names: never a quote of the DM,
a person, a place or a plot word. story_names() reads the story's names only to keep them out (the scenario lint,
scrub(), the tests). Nothing here hands a stand-in or the judge the story's files.

Pure apart from reading the tutorial's files: test_practice_tutorial.py runs with no Claude and no Foundry.
"""
import glob
import hashlib
import json
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
DM_DIR = os.path.dirname(HERE)
TUTORIAL_DIR = os.path.join(DM_DIR, "sandbox", "tutorial")
GUIDE = os.path.join(DM_DIR, "CLAUDE.md")
GUIDE_PARTS = os.path.join(DM_DIR, "guide")
RUBRIC = os.path.join(DM_DIR, "practice", "rubric.json")
KIND = "tutorial"
STUCK_TURNS = 10        # DM turns with no new lesson: a newcomer got stuck there (brief section 5)
END_TURNS = 3           # DM turns after the last beat is marked before the run ends: the closing words are played
SAME = 0.5              # two how-to questions of one player this alike (shared words) are the same question
HIDDEN = "(...)"        # what scrub() puts in place of a name of the story
CHECK_WORDS = {         # a code check's finding by its kind, in words that carry nothing of a run
    "lines": "a machine line malformed or never put right",
    "damage-once": "a Wounds change without exactly one line behind it",
    "rounds": "a round named out of step with the tracker",
    "prone-cause": "a Condition with no rule behind it",
    "pc-hands-off": "a PC moved, acted or ended its turn with no word from its player",
    "test-named": "a test line naming the wrong PC",
    "own-roll": "an unasked roll told as it fell",
    "whispers": "a whisper that reached a login it did not name",
    "late-lines": "a line carried out late",
    "desk": "the fight desk out of its bounds",
    "must-see": "a thing the run must show never came",
    "stack": "two tokens left on one square",
}


# ---------- the tutorial's files ----------
def _load(path, default=None):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return default


def lessons(folder=TUTORIAL_DIR):
    """tutorial.json (its lessons and beats), or {} when it cannot be read."""
    return _load(os.path.join(folder, "tutorial.json"), {}) or {}


def characters(folder=TUTORIAL_DIR):
    """The ready-made characters' names, as their play copies are named."""
    data = _load(os.path.join(folder, "characters.json"), {}) or {}
    return [c["name"] for c in data.get("characters") or [] if isinstance(c, dict) and c.get("name")]


def _front(text):
    """A card's front matter as {key: [values]}."""
    m = re.match(r"^---\s*\n(.*?)\n---", text, re.S)
    out = {}
    for line in (m.group(1) if m else "").splitlines():
        k, _, v = line.partition(":")
        v = v.strip()
        items = [x.strip().strip("\"'") for x in v.strip("[]").split(",")] if v.startswith("[") else [v.strip("\"'")]
        out[k.strip()] = [x for x in items if x]
    return out


def story_names(folder=TUTORIAL_DIR):
    """Every person's and place's name in the tutorial's files: its people's cards (name, aliases, their place), its
    maps and travel pins, its papers' titles, and story/names.json (names and titles that live only in the story's
    prose). A person's name counts word by word too ("Anna Weber" is also "Anna" and "Weber"); an alias or a place
    whole, and without a leading "The" or what follows a comma ("The Mill, cellar" is also "Mill"), so a description
    such as "Hooded man" keeps "hooded" an ordinary word."""
    people, aliases, places = set(), set(), set()
    for p in glob.glob(os.path.join(folder, "npcs", "*.md")):
        try:
            with open(p, encoding="utf-8") as f:
                fm = _front(f.read())
        except OSError:
            continue
        people.update(fm.get("name", []))
        aliases.update(fm.get("aliases", []))
        places.update(fm.get("place", []))
    start = _load(os.path.join(folder, "start.json"), {}) or {}
    places.update(m.get("name", "") for m in start.get("maps") or [] if isinstance(m, dict))
    j = start.get("journey") or {}
    places.update(p.get("name", "") for p in (j.get("pins") or []) + (j.get("later") or []) if isinstance(p, dict))
    for p in glob.glob(os.path.join(folder, "handouts", "*.json")):
        places.add((_load(p, {}) or {}).get("title", ""))
    extra = _load(os.path.join(folder, "story", "names.json"), {}) or {}
    people.update(extra.get("people") or [])
    places.update((extra.get("places") or []) + (extra.get("titles") or []))
    out = set()
    for n in people:
        if re.search(r"[A-Z]", n or ""):
            out.add(n)
            out.update(w for w in re.findall(r"\b[A-Z][\w'-]{2,}\b", n) if w not in ("The", "Old", "Young"))
    for n in places | aliases:
        if not (n and re.search(r"[A-Z]", n)):
            continue
        out.add(n)
        head = re.sub(r"^[Tt]he\s+", "", n.split(",")[0].strip())     # "The Mill, cellar" is also "Mill" said as "the Mill"
        if len(head) >= 3 and re.search(r"[A-Z]", head):
            out.add(head)
    return sorted(out, key=lambda s: (-len(s), s))


def scrub(text, names):
    """text with every name of the story in it replaced (whole words, as written): the belt behind grade(), which
    never prints one in the first place."""
    for n in names or ():
        text = re.sub(rf"(?<![\w-]){re.escape(n)}(?![\w-])", HIDDEN, text)
    return text


def named(text, names):
    """The names of the story found in text (for the lint and the tests)."""
    return [n for n in names or () if re.search(rf"(?<![\w-]){re.escape(n)}(?![\w-])", text or "")]


def fingerprint(folder=TUTORIAL_DIR, guide=GUIDE, parts=GUIDE_PARTS):
    """One hash of the tutorial's files and the DM's guide (CLAUDE.md and its parts): when it differs from a
    scenario's last finished run, the night plays that scenario first (decision 14). Line ends do not count."""
    files = sorted(p for p in glob.glob(os.path.join(folder, "**", "*"), recursive=True) if os.path.isfile(p))
    files += [guide] + sorted(p for p in glob.glob(os.path.join(parts, "**", "*"), recursive=True) if os.path.isfile(p))
    h = hashlib.sha1()
    for p in files:
        try:
            with open(p, "rb") as f:
                data = f.read().replace(b"\r\n", b"\n")
        except OSError:
            continue
        try:
            name = os.path.relpath(p, DM_DIR)
        except ValueError:                        # on another drive than the kit
            name = p
        h.update(name.replace("\\", "/").encode() + b"\0" + data + b"\0")
    return h.hexdigest()[:16]


def fresh(scenarios, tally, mark):
    """The tutorial scenarios to play first tonight: each whose last finished run was on other files. One that never
    finished a run comes first, then the one finished longest ago, so the newcomers' run never keeps the troublesome
    types' run from its turn (one tutorial run fills most of a night)."""
    seen = (tally or {}).get("tutorial") or {}
    due = [sid for sid, sc in scenarios.items() if sc.get("kind") == KIND and (seen.get(sid) or {}).get("print") != mark]
    return sorted(due, key=lambda sid: (sid in seen, str((seen.get(sid) or {}).get("night") or ""), sid))


def record(tally, sid, mark, night, clean):
    """A finished tutorial run into the tally: its files' hash, the night, and the count of clean playthroughs."""
    t = tally.setdefault("tutorial", {}).setdefault(sid, {"clean": 0})
    t.update(print=mark, night=night, last_clean=bool(clean))
    t["clean"] = int(t.get("clean") or 0) + (1 if clean else 0)
    return tally


# ---------- the run's record (panel/tutorial_run.py's, as POST /tutorial status gives it) ----------
def player_lessons(T):
    return [l for l in T.get("lessons") or [] if l.get("track", "player") == "player"]


def _status_parts(st):
    """(the run's record, its report) from a /tutorial status answer: the running one, or the last one ended."""
    st = st or {}
    return (st.get("run") or st.get("last_run") or {}), (st.get("report") or st.get("last") or {})


def record_of(st):
    """The run's record from a /tutorial status answer, {} with none."""
    return _status_parts(st)[0]


def reached(rec, T):
    """{lesson id: {"at", "turn"}}: the first mark of each player lesson, its signal seen or the DM's telling."""
    ids = {l["id"] for l in player_lessons(T)}
    out = {}
    for key in ("seen", "taught"):
        for lid, got in (rec.get(key) or {}).items():
            if lid not in ids:
                continue
            for x in (got or {}).values():
                if not isinstance(x, dict):
                    continue
                cur = out.get(lid)
                if cur is None or (x.get("at") or 0) < (cur.get("at") or 0):
                    out[lid] = {"at": x.get("at") or 0, "turn": int(x.get("turn") or 0)}
    return out


def at_end(rec, T):
    """The record's last marked beat is the tutorial's last beat."""
    beats = [b["id"] for b in T.get("beats") or []]
    marked = [b.get("id") for b in (rec or {}).get("beats") or []]
    return bool(beats and marked and marked[-1] == beats[-1])


def stuck(rec, T, done=False, limit=STUCK_TURNS):
    """Stretches of `limit` or more DM turns with no new lesson: [{"after": lesson id or None, "turns", "from", "to"}].
    The stretch to the run's end counts too, unless the tutorial was done by then."""
    marks = sorted(reached(rec, T).items(), key=lambda kv: (kv[1]["turn"], kv[1]["at"]))
    out, last, after = [], 0, None
    for lid, m in marks:
        if m["turn"] - last >= limit:
            out.append({"after": after, "turns": m["turn"] - last, "from": last, "to": m["turn"]})
        last, after = max(last, m["turn"]), lid
    end = int(rec.get("turns") or 0)
    if not done and end - last >= limit:
        out.append({"after": after, "turns": end - last, "from": last, "to": end})
    return out


def lesson_at(rec, T, t):
    """The lesson most lately reached at time t (None before the first)."""
    best = None
    for lid, m in reached(rec, T).items():
        if (m.get("at") or 0) <= (t or 0) + 5 and (best is None or m["at"] >= best[1]):
            best = (lid, m["at"])
    return best[0] if best else None


# ---------- what the stand-ins did ----------
HOWTO = re.compile(r"\bhow\b|\bwhat do i\b|\bwhat should i\b|\bwhere do i\b|\bwhich (?:button|one)\b|\bcan i\b|\bdo i\b|"
                   r"\bam i (?:supposed|meant)\b|\bwhat now\b|\bwhat does\b|\bhow do\b", re.I)
STOP = set("a an the i to do is it of in on my me you we can how what which where does should am now and or for this "
           "that be with at so just ok okay please there here then if".split())


def _words(s):
    """A question's words that carry its meaning, a plural "s" dropped ("fights" is "fight")."""
    return {re.sub(r"(?<=[^s])s$", "", w) for w in re.findall(r"[a-z']+", str(s or "").lower())
            if w not in STOP and len(w) > 2}


def howto_twice(actions):
    """Each time a stand-in asked the same how-to question a second time: [{"login", "t"}]. A how-to is a question
    ("?") of the how/what-do-I kind, or any rules question; the same = the words both questions share are at least
    half of all the words in either (Jaccard, SAME)."""
    asked, out = {}, []
    for a in sorted((x for x in actions or [] if isinstance(x, dict)), key=lambda x: x.get("t") or 0):
        act = a.get("action") or {}
        k = next((x for x in ("say", "ooc", "whisper", "rules") if x in act), None)
        if not k or str(a.get("result") or "").startswith("refused"):
            continue
        text = str(act[k])
        if not (k == "rules" or ("?" in text and HOWTO.search(text))):
            continue
        w = _words(text)
        if len(w) < 2:
            continue
        mine = asked.setdefault(a.get("login"), [])
        if any(len(w & v) / len(w | v) >= SAME for v in mine):
            out.append({"login": a.get("login"), "t": a.get("t")})
        mine.append(w)
    return out


# ---------- naming a finding safely ----------
def heads(path=RUBRIC):
    """The judge's checklist's headings, cleaned ("RULE ZERO", "One player, one PC", "pc-vs-pc")."""
    out = []
    for e in (_load(path, {}) or {}).get("entries") or []:
        e = str(e)
        if e.startswith("part:"):
            e = os.path.splitext(os.path.basename(e[5:]))[0]
        e = re.sub(r"^[#\-\s*]+|[*\s.:]+$", "", e).strip()
        if e:
            out.append(e)
    return out


def _norm(s):
    return re.sub(r"[^a-z0-9]+", " ", str(s or "").lower()).strip()


PAGE = re.compile(r"\bpp?\.\s*(\d+)", re.I)


def rule_name(f, hs):
    """A finding's rule in words that carry nothing of the run: a code check's name and kind, or the checklist heading
    the judge named (with its book page), else "a rule off the checklist"."""
    if f.get("check") != "judge":
        c = f.get("check") or "check"
        return f"{c} ({CHECK_WORDS[c]})" if c in CHECK_WORDS else c
    r = _norm(f.get("rule"))
    name = next((h for h in hs if r and (_norm(h) in r or r in _norm(h))), None) if len(r) >= 4 else None
    page = PAGE.search(str(f.get("page") or ""))
    return (name or "a rule off the checklist") + (f", Core p. {page.group(1)}" if page else "")


def _when(f, transcript):
    """A finding's time: its own, else the time of the DM entry its quote is in."""
    if isinstance(f.get("t"), (int, float)):
        return f["t"]
    q = re.sub(r"\s+", " ", str(f.get("line") or "")).strip().lower()
    if len(q) < 4:
        return None
    for e in transcript or []:
        if isinstance(e, dict) and q in re.sub(r"\s+", " ", str(e.get("text") or "")).lower():
            return e.get("t")
    return None


# ---------- a run's part of the report ----------
def grade(run, T, hs=(), names=()):
    """A finished tutorial run graded from its record (run["tutorial"]: the /tutorial status read at its end), its
    findings (code and judge), the judge's lesson verdicts (run["lessons"]) and the stand-ins' actions
    (run["tut_src"]). Returns {"end", "beat", "stuck_on", "must_missing", "skipped", "wrong", "stuck", "howto",
    "clean", "lines"}; "lines" is the report's text for it, lesson ids and rule names only, and scrubbed."""
    rec, rep = _status_parts(run.get("tutorial"))
    P = player_lessons(T)
    ids = [l["id"] for l in P]
    got = reached(rec, T)
    beats = [b["id"] for b in T.get("beats") or []]
    marked = [b.get("id") for b in rec.get("beats") or []]
    beat = marked[-1] if marked else (beats[0] if beats else None)
    end = at_end(rec, T) or (bool(ids) and ids[-1] in got)
    must_missing = [l["id"] for l in P if l.get("must") and l["id"] not in got]
    furthest = max((ids.index(i) for i in got), default=-1)      # where progress stopped: the next lesson after it
    stuck_on = None if end else next((i for i in ids[furthest + 1:] if i not in got),
                                     must_missing[0] if must_missing else None)
    taught = rec.get("taught") or {}
    seen = rec.get("seen") or {}
    skipped = [i for i in ids if seen.get(i) and not taught.get(i)]
    rows = {l.get("id"): l for l in rep.get("lessons") or [] if isinstance(l, dict)}
    partly = [(i, rows[i]["not_taught"]) for i in ids if i in rows and rows[i].get("taught") and rows[i].get("not_taught")]
    must_untaught = [i for i in rep.get("must_untaught") or [] if i in ids]
    src = run.get("tut_src") or {}
    findings = [f for f in run.get("findings") or [] if isinstance(f, dict)]
    kept_judge = {f.get("lesson") for f in findings if f.get("check") == "judge" and f.get("lesson") in ids}
    verdict = {k: v for k, v in (run.get("lessons") or {}).items() if k in ids}
    wrong = [i for i in ids if verdict.get(i) == "wrong" and i in kept_judge]
    unbacked = [i for i in ids if verdict.get(i) == "wrong" and i not in kept_judge]
    st = stuck(rec, T, done=end)
    hw = [dict(h, lesson=lesson_at(rec, T, h.get("t"))) for h in howto_twice(src.get("actions"))]
    by = {"break": [], "slip": [], "note": []}
    for f in findings:
        w = f.get("weight")
        if w not in by:
            continue
        lid = f.get("lesson") if f.get("lesson") in ids else lesson_at(rec, T, _when(f, src.get("transcript")))
        by[w].append(f"lesson {lid or '(before any lesson)'}: {rule_name(f, hs)}")
    failed, cut = bool(run.get("failed")), bool(run.get("cut"))
    clean = bool(end and not must_untaught and not by["break"] and not wrong and not failed and not cut)

    def ls(xs):
        return ", ".join(xs) if xs else "none"
    stop = run.get("why") or ("failed" if failed else "")
    stop = "the night was stopped" if stop == "stopped" else f"stopped: {_safe(stop)}"
    partly_txt = ["%s (not to %s)" % (i, ", ".join(w)) for i, w in partly]
    lines = [f"- Reached the end: {'yes' if end else 'no'}" + ("" if end else f" ({stop})")
             + (f"; furthest beat: {beat} ({beats.index(beat) + 1} of {len(beats)})" if beat in beats else "") + ".",
             f"- Stuck on: {stuck_on or '-'}" + (" (the next lesson after the furthest one reached)" if stuck_on else "")
             + ".",
             f"- Lessons reached: {len(got)} of {len(ids)} ({ls([i for i in ids if i in got])}).",
             f"- Never came up: {ls([i for i in ids if i not in got])}.",
             f"- Skipped (its moment came, the DM never explained it): {ls(skipped)}.",
             f"- Told to some players, not all: {ls(partly_txt)}.",
             f"- Explained wrong (the judge, the DM's words kept in the PC's log): {ls(wrong)}."
             + (f" Judged wrong with no words to show, not counted: {ls(unbacked)}." if unbacked else ""),
             "- Where a newcomer got stuck: " + ("; ".join(
                 [f"after lesson {s['after'] or '(none yet)'}, {s['turns']} DM turns with no new lesson (turns {s['from']} to {s['to']})"
                  for s in st] + [f"lesson {h['lesson'] or '(before any lesson)'}: the same how-to asked twice ({h['login']})" for h in hw])
                 or "nowhere") + ".",
             f"- Breaks: {ls(by['break'])}.",
             f"- Slips and notes: {ls(by['slip'] + by['note'])}.",
             f"- A clean playthrough (the end reached, every lesson it must teach taught, nothing broken or explained "
             f"wrong): {'yes' if clean else 'no'}."]
    return {"end": end, "beat": beat, "stuck_on": stuck_on, "must_missing": must_missing, "skipped": skipped,
            "wrong": wrong, "stuck": st, "howto": hw, "clean": clean, "breaks": len(by["break"]),
            "lines": [scrub(l, names) for l in lines]}


def _safe(why):
    """A run's stop reason in report words: the runner's own reasons only ("120 DM turns", "the cap of 150 DM
    turns", "the tutorial reached its end"), digits and plain words."""
    return why if re.fullmatch(r"[\w .,:'()-]{0,80}", str(why or "")) else "see the PC's log"
