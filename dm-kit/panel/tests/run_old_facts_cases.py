r"""The trial of the old-facts check (old_facts.py) on the real warm Haiku, as the bridge runs it (issue #177, brief
project-files/briefs/old-facts-check.md). Started by dm-kit\build-test\old-facts-check\trial.mjs, which writes the made-up
record it reads into a folder of its own. No Foundry, no DM turn; each read is three "oldfacts" lines in usage.jsonl.
  run_old_facts_cases.py <record folder> [--once | --lines]
A slip counts as caught when the check finds something on its sentence, whatever kind it calls it. A finding on any other
sentence is a wrong one: it would cost the table one rewrite. The bar, over three rounds: 8 slips in 10 caught, at most 1 clean
answer in 10 sent back, median under 3 s, none held over its limit. Every miss and every wrong finding is printed.
The answers go to panel\logs\old-facts-trial\ on the PC, whole, so that a change in code can be scored on them again."""
import itertools
import json
import os
import statistics
import sys
import time

PANEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, PANEL)
import old_facts as F  # noqa: E402
import old_records as R  # noqa: E402

CASES = os.path.join(PANEL, "tests", "old-facts-cases.json")
OUT = os.path.join(PANEL, "logs", "old-facts-trial")
ROUNDS = 3
LANES = 2                        # crews of warm processes, in turn: the next is warm while the last one swaps


def load(path=CASES):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def records(folder):
    return R.Records(folder, "sandbox\\", "sandbox-log.md", "plan.md", print)


def extra(case):
    out = [x for where, body in case.get("tools") or [] for x in R.listed(where, body)]
    return out + [R.Line("tonight at the table", "the game master said", s, "tool") for t in case.get("tonight") or [] for s in R.sentences(t)]


def asker(case):
    return "" if case["as"] == "builder" else case["as"]


def question(case):
    return ("(out of character, for Claude's builder; no player sees it) " if case["as"] == "builder" else "") + case["q"]


def lines_missing(case, recs):
    """The words of "needs" that no line has which code hands the readers."""
    got = F.gather(recs, question(case), F.pieces(case["reply"]), extra(case))
    return [n for n in case.get("needs") or [] if not any(n in x.text for x in got)], got


def judge(case, r):
    """([slips caught], [slips missed], [findings on a good sentence])."""
    slips = case.get("slips") or []
    hit = [s for s in slips if any(s["line"] in f["before"] for f in r["found"])]
    return hit, [s for s in slips if s not in hit], [f for f in r["found"] if not any(s["line"] in f["before"] for s in slips)]


def fresh(crew, seconds=60):
    """Every warm process has a conversation nothing was asked in yet, as the bridge's have when an answer comes."""
    end = time.time() + seconds
    while time.time() < end:
        if all(g.cur and g.cur.alive() and not g.cur.verdicts for g in crew.readers):
            return True
        for g in crew.readers:
            g.wake()
        time.sleep(0.05)
    return False


def summary(rows):
    """The bar over every read: rows of {case, hit, missed, wrong, why, ms}."""
    def share(rs):
        c, m = sum(len(r["hit"]) for r in rs), sum(len(r["missed"]) for r in rs)
        return {"slips": c + m, "caught": c, "of_10": round(10 * c / (c + m), 1) if c + m else None}
    read = [r for r in rows if r["why"] is None]
    clean = [r for r in read if not r["case"].get("slips")]
    sent = [r for r in clean if r["wrong"]]
    ms = [r["ms"] for r in rows]
    s = {"reads": len(rows), "not_read": len(rows) - len(read), "slips": share(rows), "held_out": share([r for r in rows if r["case"].get("held")]),
         "clean": {"read": len(clean), "sent_back": len(sent), "of_10": round(10 * len(sent) / len(clean), 1) if clean else None},
         "wrong_beside_a_slip": sum(len(r["wrong"]) for r in read if r["case"].get("slips")),
         "median_ms": int(statistics.median(ms)) if ms else None, "worst_ms": max(ms, default=None)}
    s["bar"] = {"8 slips in 10 caught": (s["slips"]["of_10"] or 0) >= 8,
                "at most 1 clean answer in 10 sent back": s["clean"]["of_10"] is not None and s["clean"]["of_10"] <= 1,
                "median under 3 s": s["median_ms"] is not None and s["median_ms"] < 3000,
                "none held over its limit": (s["worst_ms"] or 0) <= F.DEFAULTS["seconds"] * 1000 + 300}
    return s


def main(argv):
    folder, flags = argv[0], argv[1:]
    d, recs = load(), records(folder)
    print(f"{len(recs.lines())} record lines; {len(d['cases'])} cases")
    lost = 0
    for c in d["cases"]:
        missing, _ = lines_missing(c, recs)
        lost += bool(missing)
        if missing:
            print(f"  {c['id']}: code does not hand over: {missing}")
    print(f"{'PASS' if not lost else 'FAIL'} code finds the lines every case needs")
    if "--lines" in flags:
        return 1 if lost else 0
    crews = [F.Crew(lambda job: F.gate(usage_log=os.path.join(PANEL, "logs", "usage.jsonl"), log=lambda m: None, job=job,
                                       per_hour=lambda: 1000)) for _ in range(LANES)]
    for crew in crews:
        crew.wake()
    lane = itertools.cycle(crews)
    rows, kept = [], []
    try:
        for n in range(1 if "--once" in flags else ROUNDS):
            for c in d["cases"]:
                crew = next(lane)
                if not fresh(crew):
                    print("FAIL the warm Haikus did not start (is Claude Code signed in on this machine?)")
                    return 1
                r = crew.read(c["reply"], question(c), asker(c), d["party"], recs, extra(c), "tutorial", F.DEFAULTS["seconds"])
                hit, missed, wrong = judge(c, r)
                rows.append({"case": c, "hit": hit, "missed": missed, "wrong": wrong, "why": r["why"], "ms": r["ms"]})
                kept.append({"round": n + 1, "id": c["id"], "answers": r["answers"], "lines": [f"{x.where()}: {x.text}" for x in r["lines"]],
                             "found": [{k: f[k] for k in ("n", "kind", "words", "before")} for f in r["found"]], "why": r["why"], "ms": r["ms"]})
                for m in missed:
                    print(f"  missed  {c['id']} [{m['kind']}] {m['line']}" + (f" (not read: {r['why']})" if r["why"] else ""))
                for f in wrong:
                    print(f"  wrong   {c['id']} [{f['kind']}] {f['before']}  <- \"{f['words']}\"")
    finally:
        for crew in crews:
            crew.close()
    s = summary(rows)
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, time.strftime("%Y-%m-%d_%H%M%S") + ".json")
    with open(path, "w", encoding="utf-8") as f:
        json.dump({"summary": s, "reads": kept}, f, indent=1, ensure_ascii=False)
    print(json.dumps({k: v for k, v in s.items() if k != "bar"}))
    for what, ok in s["bar"].items():
        print(f"{'PASS' if ok else 'FAIL'} {what}")
    print(f"every answer: {os.path.relpath(path, PANEL)}")
    return 0 if all(s["bar"].values()) and not lost else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
