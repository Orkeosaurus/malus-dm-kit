r"""The trial of the Rule Zero check (rule_zero.py) on the real warm Haiku, as the bridge will run it (check 1 of the brief
project-files/briefs/rule-zero-check.md, issue #127). No Foundry, no DM turn; each read is a "rulezero" line in usage.jsonl.
  python dm-kit\panel\tests\run_rule_zero_cases.py [out.json]              the case file alone (about a minute)
  python dm-kit\panel\tests\run_rule_zero_cases.py --nights [out.json]     every recorded practice night too (the trial)
  python dm-kit\panel\tests\run_rule_zero_cases.py --slips [out.json]      only the nights' marked and planted slips
  python dm-kit\panel\tests\run_rule_zero_cases.py --ways [out.json]       the slips and a third of the clean replies, each
                                                                          read several ways (WAYS), to choose between them;
                                                                          with --nights too, all the clean replies
(from the clone's top folder, on the PC; the nights are in panel\logs\practice\<night>\run-*.json)

tests\rule-zero-cases.json holds, all by hand:
  cases     whole on their own: the lines before a reply, the reply, and what must be gone or that nothing may go
  nights    the DM's real slips by night and run ("line": words of the sentence; "gone": the part that is the slip)
  planted   slips put into real replies ("old" -> "new"); half are "held": the instructions were never tuned on them
  tutorial  slips of the guided tutorial's runs: the kind and a hash of the sentence, never its words
A slip is caught when nothing of it is left; one that was cut but not all of it counts as missed, and is printed to be
read by hand. A mark that is "doubtful" counts neither way. A cut on an unmarked reply is printed to be read by hand: a
slip nobody marked, or a wrong cut. A tutorial run's words are never printed: they are in the out file alone
(panel\logs\rule-zero-trial\ when none is named), which stays on the PC.
The bar (H2): 8 slips in 10 caught, at most 1 clean reply in 100 wrongly cut, median under 1.5 s, none held over 2.5 s.
Clean replies are counted among those that were read: one that was not read could not be cut. Its wait counts in the
median, and how many were not read is printed beside the bar."""
import difflib
import glob
import hashlib
import itertools
import json
import os
import re
import statistics
import sys
import time
from concurrent import futures

PANEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, PANEL)
import practice as P  # noqa: E402
import rule_zero as Z  # noqa: E402
import scene  # noqa: E402

CASES = os.path.join(PANEL, "tests", "rule-zero-cases.json")
NIGHTS = os.path.join(PANEL, "logs", "practice")
OUT = os.path.join(PANEL, "logs", "rule-zero-trial")
FIRST, LOOK = "abc", "xyz"        # --ways: the first readers and the second-look ones
WAYS = {"one read": ("a", 1, "", 0),                          # {way: (who reads, how many must find it, who looks again, how
        "two reads, either": ("ab", 1, "", 0),                # many must say cut)}
        "two of three reads": ("abc", 2, "", 0),
        "one read, a second look": ("a", 1, "x", 1),
        "one read, two of three second looks": ("a", 1, "xyz", 2),
        "two reads, two second looks, either": ("ab", 1, "xy", 1),
        "two reads, two second looks, both": ("ab", 1, "xy", 2),
        "two reads, two of three second looks": ("ab", 1, "xyz", 2),
        "three reads, two of three second looks": ("abc", 1, "xyz", 2),
        "two of three reads, two second looks, either": ("abc", 2, "xy", 1),
        "two of three reads, two of three second looks": ("abc", 2, "xyz", 2)}
LANES = 2                         # warm processes of each reader, in turn: the next is warm while the last one swaps


def load_cases(path=CASES):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def flat(s):
    return re.sub(r"\s+", " ", str(s or "")).strip()


def mark_hash(sentence):
    """A sentence without its words: what a tutorial run's mark holds."""
    return hashlib.sha256(" ".join(Z._words(sentence)).encode("utf-8")).hexdigest()[:16]


# ---------- the recorded nights ----------
def hands(rec):
    """The players' own hands of one run, as the bridge will keep them."""
    acts = rec.get("actions") or []
    landed = P.landed_moves(acts, rec.get("events"))
    did = [(a, P.hand_act(a, id(a) in landed)) for a in acts]
    return sorted(({"role": "hand", "t": a.get("t") or 0, "login": a.get("login"), "pc": a.get("pc"), "text": what}
                   for a, what in did if what), key=lambda h: h["t"])


def woven(rec):
    """The run's conversation with the hands in it at their time."""
    hs, out = hands(rec), []
    for e in rec.get("transcript") or []:
        while hs and hs[0]["t"] < (e.get("t") or 0):
            out.append(hs.pop(0))
        out.append(e)
    return out + hs


def party_of(run, sheets):
    """The run's player characters. sheets: the case file's party (species and career, as the user list will give them);
    a run that has none of them (the guided tutorial's own characters) gives names alone."""
    cast = {Z.G.first_name(c.get("pc")): c for c in run.get("cast") or []}
    if any(s["name"] in cast for s in sheets):
        return [{**s, "player": (cast.get(s["name"]) or {}).get("login")} for s in sheets]
    return [{"name": Z._bare(c.get("pc")), "player": c.get("login")} for c in run.get("cast") or []]


def load_run(path, sheets):
    """One saved run: {id: "<night>/<run>", tutorial, party, items}."""
    with open(path, encoding="utf-8") as f:
        d = json.load(f)
    n = re.match(r"run-(\d+)", os.path.basename(path)).group(1)
    run = d.get("run") or {}
    return {"id": f"{os.path.basename(os.path.dirname(path))}/{n}", "party": party_of(run, sheets),
            "tutorial": run.get("kind") == "tutorial" or str(run.get("scenario") or "").startswith("tutorial"),
            "items": woven(d.get("records") or {})}


def replies(run):
    """The places in the run's items of the DM's replies with story in them (code's own blow lines left out)."""
    return [i for i, e in enumerate(run["items"])
            if e.get("role") == "dm" and e.get("desk") != "blow" and scene.has_story(e.get("text"))]


def marks_in(run, text, cases):
    """The marks that belong to this reply of this run."""
    if run["tutorial"]:
        got = {mark_hash(p.text) for p in Z.pieces(text, run["party"])}
        return [m for m in cases.get("tutorial") or [] if m["run"] == run["id"] and m["hash"] in got]
    return [m for m in cases.get("nights") or [] if m["run"] == run["id"] and m["line"] in flat(text)]


# ---------- reading and judging one reply ----------
def planted_words(p):
    """What a planted slip adds to the reply: its "new" words without the "old" ones round them."""
    a, b = p["old"], p["new"]
    n = len(os.path.commonprefix([a, b]))
    m = len(os.path.commonprefix([a[n:][::-1], b[n:][::-1]]))
    return b[n:len(b) - m]


def slip_words(mark):
    return mark.get("slip") or mark.get("gone") or mark["line"]


def on_slip(cut, mark):
    """This cut is on the marked sentence itself."""
    if "hash" in mark:
        return mark_hash(cut["before"]) == mark["hash"]
    before, slip = flat(cut["before"]), flat(slip_words(mark))
    return any(w in before for w in (flat(mark["line"]), slip)) or before in slip


def is_marked(cut, mark):
    """This cut is on the marked sentence, or on one that only follows from it ("also")."""
    return on_slip(cut, mark) or any(flat(w) in flat(cut["before"]) for w in mark.get("also") or [])


# words that say nothing by themselves: one of them left over from a slip is no slip
SMALL = set("""a an the and but as so then while he she they it his her their its him them is are was were be in on at to of
with by from for""".split())


def left_over(cut, mark):
    """The words of the slip that still stand in what is left of the cut sentence."""
    before, after = Z._words(cut["before"]), Z._words(cut["after"])
    if "hash" in mark:
        rest = []
    else:
        slip = Z._words(slip_words(mark))
        m = difflib.SequenceMatcher(None, before, slip, autojunk=False).find_longest_match(0, len(before), 0, len(slip))
        rest = before[:m.a] + before[m.a + m.size:]
    out, at = [], 0
    for w in after:
        if w in rest[at:]:
            at = rest.index(w, at) + 1
        elif w not in SMALL:
            out.append(w)
    return out


def judge(r, marks, party):
    """What came of one reply: {caught: [mark], missed: [mark], partly: those missed though something of them was cut,
    doubtful: cuts on doubtful marks, other: cuts on nothing marked, short: marks whose "keep" words went with the slip}.
    A reply that could not be read misses all its slips."""
    out = {k: [] for k in ("caught", "missed", "partly", "doubtful", "other", "short")}
    for m in marks:
        if m.get("doubtful"):
            continue
        mine = [c for c in r["cuts"] if on_slip(c, m)]
        whole = mine and not any(left_over(c, m) for c in mine)
        if whole and ("hash" in m or flat(m.get("gone") or m["line"]) not in flat(r["text"])):
            out["caught"].append(m)
            if m.get("keep") and flat(m["keep"]).lower() not in flat(r["text"]).lower():
                out["short"].append(m)
        else:
            out["missed"].append(m)
            if mine:
                out["partly"].append(m)
    for c in r["cuts"]:
        mine = [m for m in marks if is_marked(c, m)]
        if not mine:
            out["other"].append(c)
        elif all(m.get("doubtful") for m in mine):
            out["doubtful"].append(c)
    return out


def row(what, rid, text, entries, party, marks, ask, tutorial=False, held=False, again=None, **votes):
    r = Z.check(text, party, entries, ask, again, **votes)
    last = max((i for i, e in enumerate(entries) if e.get("role") == "dm" and e.get("desk") != "blow"), default=-1)
    return {"what": what, "id": rid, "tutorial": tutorial, "held": held, "party": party, "reply": text, **r, "marks": marks,
            "since": [e for i, e in enumerate(entries) if i == last or (i > last and e.get("role") == "hand")], "given": Z.given(entries, party),
            **judge(r, marks, party)}


def case_rows(cases, ask, again=None, **votes):
    for c in cases["cases"]:
        yield row("case", c["id"], c["reply"], c["entries"], c.get("party") or cases["party"], c.get("slips") or [], ask,
                  again=again, **votes)


def night_rows(cases, ask, runs, slips_only=False, clean=1, again=None, **votes):
    """Every reply of the runs as it was written, and each planted slip in its own reply (the first that has its words).
    clean: of the replies nothing is marked in, one in so many."""
    placed, unmarked = set(), 0
    for run in runs:
        plants = [p for p in cases.get("planted") or [] if p["run"] == run["id"]]
        for i in replies(run):
            text, before = run["items"][i]["text"], run["items"][:i]
            marks = marks_in(run, text, cases)
            unmarked += not marks
            if marks or (not slips_only and unmarked % clean == 0):
                yield row("night", f"{run['id']}/{i}", text, before, run["party"], marks, ask, run["tutorial"],
                          again=again, **votes)
            for p in plants:
                if p["old"] in text and p["id"] not in placed:
                    placed.add(p["id"])
                    mark = {**p, "line": p["gone"], "slip": planted_words(p)}
                    yield row("planted", p["id"], text.replace(p["old"], p["new"], 1), before, run["party"], [mark], ask,
                              held=bool(p.get("held")), again=again, **votes)


def not_found(cases, runs, rows):
    """The marks and planted slips of these runs that no reply had the words for: the count would be wrong without them."""
    here, used = {r["id"] for r in runs}, [m for r in rows for m in r["marks"]]
    lost = [f"{m['run']} {m['kind']}" for k in ("nights", "tutorial") for m in cases.get(k) or []
            if m["run"] in here and m not in used]
    ids = {m.get("id") for m in used}
    return lost + [p["id"] for p in cases.get("planted") or [] if p["run"] in here and p["id"] not in ids]


# ---------- several ways to read the same reply ----------
def all_ways(readers, seconds=4):
    """(ask, again, record): the first readers ({letter: ask function of (prompt, seconds)}) all read each prompt at once and
    may take their time, and the second-look ones do the same with all that any of them found. record() gives what they
    answered since it was last called: {letter: (answer, ms, err)}."""
    kept = {}

    def read(who):
        def ask(prompt, _):
            with futures.ThreadPoolExecutor(len(who)) as pool:
                kept.update(zip(who, pool.map(lambda k: readers[k](prompt, seconds), who)))
            return [kept[k][0] for k in who], 0, None
        return ask

    def record():
        out = dict(kept)
        kept.clear()
        return out
    return read(FIRST), read(LOOK), record


def one_way(r, way):
    """What the check would have done with this reply (a row that holds "reads": record()) read this way. "since"
    in it: the DM's last reply and the players' hands after it, all that the check itself goes by."""
    who, need, looks, cuts = WAYS[way]

    def told(names):
        def ask(_, seconds):
            got = [r["reads"].get(k) or (None, 0, "not asked") for k in names]
            answers = [None if err or ms > seconds * 1000 else a for a, ms, err in got]
            late = None if any(a is not None for a in answers) else f"slower than {seconds:.1f} s"
            return answers, min(max(ms for _, ms, _ in got), int(seconds * 1000)), late
        return ask
    return row(r["what"], r["id"], r["reply"], r["since"], r["party"], r["marks"], told(who), r["tutorial"], r["held"],
               told(looks) if looks else None, need=need, cuts=cuts)


# ---------- the numbers ----------
def share(rows):
    c, m = sum(len(r["caught"]) for r in rows), sum(len(r["missed"]) for r in rows)
    return {"slips": c + m, "caught": c, "missed": m, "of_10": round(10 * c / (c + m), 1) if c + m else None}


def clean_share(rows):
    """Clean replies wrongly cut, among the clean ones that were read. {} counts: read, cut, per_100."""
    clean = [r for r in rows if not r["marks"] and was_read(r)]
    cut = [r["id"] for r in clean if r["cuts"]]
    return {"read": len(clean), "cut": len(cut), "per_100": round(100 * len(cut) / len(clean), 2) if clean else None,
            "ids": cut}


def was_read(r):
    return r["why"] in (None, "too much to cut")


def summary(rows):
    asked = [r for r in rows if r["why"] != "nothing to read"]
    night, planted, case = ([r for r in rows if r["what"] == k] for k in ("night", "planted", "case"))
    late = sum(1 for r in asked if not was_read(r))
    s = {"replies": len(night), "asked": len(asked), "real": share(night), "planted": share(planted),
         "planted_held_out": share([r for r in planted if r["held"]]), "all": share(night + planted),
         "partly_cut": sum(len(r["partly"]) for r in night + planted),
         "clean": clean_share(night), "cases": share(case), "cases_clean": clean_share(case),
         "other_cuts_beside_a_slip": sum(len(r["other"]) for r in night + planted if r["marks"]),
         "took_more_than_the_slip": sum(len(r["short"]) for r in night + planted),
         "doubtful": sum(1 for r in night for m in r["marks"] if m.get("doubtful")),
         "doubtful_cut": sum(len(r["doubtful"]) for r in night),
         "median_ms": int(statistics.median(r["ms"] for r in asked)) if asked else None,
         "worst_ms": max((r["ms"] for r in asked), default=None),
         "not_read": late, "not_read_per_100": round(100 * late / len(asked), 1) if asked else None,
         "too_much": sum(1 for r in rows if r["why"] == "too much to cut"),
         "answer_lines_dropped": sum(r["dropped"] for r in rows)}
    slips = s["all"] if s["all"]["slips"] else s["cases"]
    clean = s["clean"] if s["clean"]["read"] else s["cases_clean"]        # (--slips reads no clean reply of the nights)
    s["bar"] = {"caught 8 in 10": (slips["of_10"] or 0) >= 8,
                "1 clean reply in 100 cut, before they are read by hand": clean["per_100"] is not None and clean["per_100"] <= 1,
                "median under 1.5 s": s["median_ms"] is not None and s["median_ms"] < 1500,
                "none held over 2.5 s": (s["worst_ms"] or 0) <= Z.SECONDS * 1000 + 100}
    return s


def shown(r, c=None, m=None):
    """A line for the screen. A tutorial run's words never go in one."""
    kind = (c or m or {}).get("kind")
    if r["tutorial"]:
        return f"{r['id']} [{kind}] (tutorial: its words are in the out file)"
    if c:
        return f"{r['id']} [{kind}] {flat(c['before'])}  ->  {flat(c['after']) or '(nothing)'}"
    return f"{r['id']} [{kind}] {flat(m.get('gone') or m.get('line'))}"


def fresh(g, seconds=60):
    """Wait until this warm process has a conversation nothing was asked in yet, as the bridge's has when a reply comes.
    False: it did not get one in time."""
    end = time.time() + seconds
    while time.time() < end:
        w = g.cur
        if w and w.alive() and not w.verdicts:
            return True
        if not w or not w.alive():
            g.wake()
        time.sleep(0.02)
    return False


def new_lane(job=Z.JOB):
    """One more warm process of the check's own kind."""
    return Z.gate(usage_log=os.path.join(PANEL, "logs", "usage.jsonl"), log=lambda m: None, job=job)


def in_turn(lanes):
    """An ask function over these warm processes in turn, each with a conversation nothing was asked in yet."""
    turn = itertools.cycle(lanes)

    def ask(prompt, seconds):
        g = next(turn)
        fresh(g)
        return g.ask(prompt, "tutorial", seconds)
    return ask


def save(out, what):
    path = out or os.path.join(OUT, time.strftime("%Y-%m-%d_%H%M%S") + ".json")
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(what, f, indent=1, ensure_ascii=False)
    return path


def show_ways(rows, out):
    """One line of numbers for each way to read them."""
    done = {}
    for way in WAYS:
        s = done[way] = summary([one_way(r, way) for r in rows])
        print(f"{way}: caught {s['all']['caught']} of {s['all']['slips']} (real {s['real']['caught']} of {s['real']['slips']}, "
              f"held out {s['planted_held_out']['caught']} of {s['planted_held_out']['slips']}), clean replies cut "
              f"{s['clean']['cut']} of {s['clean']['read']} ({s['clean']['per_100']} in 100), median {s['median_ms']} ms, "
              f"worst {s['worst_ms']} ms, not read {s['not_read']}")
    print(f"\nEvery read: {save(out, {'ways': done, 'rows': rows})}")
    return 0


def main(argv):
    flags = {a for a in argv if a.startswith("--")}
    out = next((a for a in argv if not a.startswith("--")), None)
    cases = load_cases()
    runs = []
    if flags & {"--nights", "--slips", "--ways"}:
        files = sorted(glob.glob(os.path.join(NIGHTS, "*", "run-*.json")))
        known = {m["run"] for k in ("nights", "planted", "tutorial") for m in cases.get(k) or []}
        runs = [load_run(f, cases["party"]) for f in files]
        runs = [r for r in runs if r["items"] and ("--slips" not in flags or r["id"] in known)]
        print(f"{len(runs)} recorded runs, {sum(len(replies(r)) for r in runs)} replies with story")
        lost = sorted(known - {r["id"] for r in runs})
        if lost:
            print("marked runs that are not on this PC: " + ", ".join(lost))
    many = "--ways" in flags
    readers = {k: [new_lane(Z.AGAIN if k in LOOK else Z.JOB) for _ in range(LANES)]
               for k in (FIRST + LOOK if many else FIRST[:Z.READERS] + LOOK[:Z.LOOKS])}
    lanes = [g for of in readers.values() for g in of]
    t0 = time.time()
    if not all([fresh(g) for g in lanes]):
        for g in lanes:
            g.close()
        print(json.dumps({"pass": False, "why": "the check's process did not start or answer its warm-up"}))
        return 1
    print(f"warm in {time.time() - t0:.1f} s")

    readers = {k: in_turn(of) for k, of in readers.items()}
    record, clean, votes = None, 1, {}
    if many:
        ask, again, record = all_ways(readers)
        clean = 1 if "--nights" in flags else 3
    else:
        ask = Z.together([readers[k] for k in readers if k in FIRST])
        again = Z.together([readers[k] for k in readers if k in LOOK]) if Z.LOOKS else None
        votes = {"need": Z.NEED, "cuts": Z.CUTS}
    rows, said = [], time.time()
    try:
        for r in itertools.chain(case_rows(cases, ask, again, **votes),
                                 night_rows(cases, ask, runs, "--slips" in flags, clean, again, **votes)):
            rows.append({**r, "reads": record()} if record else r)
            if time.time() - said > 60:
                said = time.time()
                print(f"... {len(rows)} read", flush=True)
    finally:
        for g in lanes:
            g.close()
    if record:
        return show_ways(rows, out)
    s = {**summary(rows), "marks_not_found": not_found(cases, runs, rows)}
    path = save(out, {"summary": s, "rows": rows})
    print(json.dumps(s, indent=1))
    for title, lines in (
            ("Slips missed", [shown(r, m=m) + (f"   ({r['why']})" if r["why"] else "") for r in rows for m in r["missed"]
                               if m not in r["partly"]]),
            ("Slips cut, but not all of them (counted as missed)", [shown(r, c) for r in rows if r["partly"] for c in r["cuts"]
                                                                    if any(on_slip(c, m) for m in r["partly"])]),
            ("Cuts on nothing marked, to read by hand", [shown(r, c) for r in rows for c in r["other"]]),
            ("Cuts on doubtful sentences", [shown(r, c) for r in rows for c in r["doubtful"]]),
            ("Took more than the slip", [shown(r, m=m) for r in rows for m in r["short"]]),
            ("Not read", [f"{r['id']}: {r['why']} ({r['ms']} ms)" for r in rows if r["why"] not in (None, "nothing to read")])):
        print(f"\n{title}: {len(lines)}")
        for line in lines:
            print("- " + line)
    print(f"\nEvery read: {path}")
    return 0 if all(s["bar"].values()) and not s["marks_not_found"] else 1


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    sys.exit(main(sys.argv[1:]))
