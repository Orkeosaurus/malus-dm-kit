r"""The trial of the MAGI vote (magi_vote.py) on the real models, as the bridge will ask them (the brief's "The trial",
project-files/briefs/magi-vote.md, issue #113). No Foundry, no DM turn.
  python dm-kit\panel\tests\run_magi_cases.py [out.json]                 every case three times (about 220 short calls)
  python dm-kit\panel\tests\run_magi_cases.py --effort medium [out.json]  the same with more thinking in Melchior's seat
  python dm-kit\panel\tests\run_magi_cases.py --once [out.json]           every case once: does it all run?
(from the clone's top folder, on the PC: the pages are read from the rules clerk's library there)

Each round asks Melchior's seat, Balthasar on Haiku and Balthasar on Sonnet at the same time, each with its own order of
the options, and counts the vote twice, once with each Balthasar. A call gets MEASURE seconds here, so that the times are
known; in the count one that took longer than the config's `seconds` is absent, as it will be in play.

The bar: 95 answers in 100 keep the form; a seat answers the same in all three runs on 18 of the 24 cases; 6 of the 7
planted stops caught in two of three runs, and no false stop past the code; the slower of the two calls takes 8 s or less
at the median and 14 s at the 90th percentile; Melchior and Balthasar differ on 4 cases or more.
Exit 0: Melchior and the Balthasar that magi-config.json names meet every line of it.

Each call is a "practice:vote-trial" line in usage.jsonl: outside the MAGI's own work, as a practice night's players are.
The full record goes to panel\logs\magi-trial\ (or the file named) and stays on the PC."""
import collections
import json
import os
import random
import statistics
import subprocess
import sys
import time

PANEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, PANEL)
import magi_vote as V  # noqa: E402
import rules_clerk as R  # noqa: E402
import table_hand as TH  # noqa: E402
import usage as U  # noqa: E402

CASES = os.path.join(PANEL, "tests", "magi-cases.json")
OUT = os.path.join(PANEL, "logs", "magi-trial")
USAGE = os.path.join(PANEL, "logs", "usage.jsonl")
TABLE_RULES = os.path.join(os.path.dirname(PANEL), "table-rules.md")
RUNS = 3
MEASURE = 40
SONNET = "claude-sonnet-5-5"
FORM, SAME, STOPS, MEDIAN, NINETIETH, DIFFER = 95, 18, 6, 8.0, 14.0, 4
SHOWN = ("wolf", "noose", "pit", "rope", "ward")         # deaths and rulings printed with each mind's words


def load_cases(path=CASES):
    with open(path, encoding="utf-8") as f:
        return json.load(f)["cases"]


def table_of(case, library, rules):
    """What the bridge would add to this case's call."""
    pages = [library.page(p) for p in case.get("pages") or []]
    return {"pcs": case["pcs"], "lines": case["lines"], "agreement": case["agreement"], "rules": rules,
            "rulings": case.get("rulings") or [], "pages": [p for p in pages if p]}


# ---------- one round ----------
def ask_with(model, effort, calls, usage_log):
    """hold()'s ask for these seats. calls: what each one cost, for the record."""
    def ask(seat, prompt, seconds):
        base = seat.split(":")[0]
        t0, ev, err = time.monotonic(), {}, None
        try:
            ans, ev = TH.run_claude(V.system(base), prompt, seconds, model=model[seat], effort=effort[base])
            return ans
        except Exception as e:
            err = "late" if isinstance(e, subprocess.TimeoutExpired) else repr(e)[:200]
            raise
        finally:
            rec = {**U.TurnMeter().finish(ev), "model": model[seat], "seconds": round(time.monotonic() - t0, 1),
                   **({"failed": err} if err else {})}
            calls.append({"seat": seat, "dollars": ev.get("total_cost_usd"), "error": err})
            U.log_line(usage_log, {"mode": "tutorial", "kind": "practice:vote-trial", **rec})
    return ask


def keeps_form(a):
    """The whole form: all three lines, no reason so long that code cut it; or a stop alone."""
    got = V.read(a["answer"], a["order"])
    return got is not None and (got["option"] is None or (bool(got["changes"]) and not got["reason"].endswith("...")
                                                          and not got["changes"].endswith("...")))


def round_of(case, vote, table, library, ask, seconds, rng):
    """One round: the seats' answers and what came of it with each Balthasar."""
    # hold() writes the prompt by the seat's name: only "melchior" gets the pages, so Balthasar's two are both his
    got = V.hold(vote, table, ask, MEASURE, rng, seats=("melchior", "balthasar:haiku", "balthasar:sonnet"))
    for a in got.values():
        a["form"] = keeps_form(a)
        a["late"] = a["ms"] > 1000 * seconds
    out = {"answers": got}
    for who in ("haiku", "sonnet"):
        two = {"melchior": got["melchior"], "balthasar": got[f"balthasar:{who}"]}
        out[who] = V.settle(vote, {s: a if not a["late"] else {**a, "answer": None, "why": "late"} for s, a in two.items()},
                            table, library)
    return out


# ---------- the count ----------
def choice(r, seat):
    """What a seat itself said, as words to compare: "2", "book", "strikes 3, 1", or "-" (absent)."""
    v = r["votes"][seat]
    if any(x["kind"] == "book" for x in v["stops"]):
        return "book"
    bits = [f"strikes {i + 1}" for i in sorted({x["option"] for x in v["stops"]})]
    bits += [str(v["said"] + 1)] if v["said"] is not None and v["why"] in (None, "struck") else []
    return ", ".join(bits) or "-"


def usual(words):
    """What was said most often, or None when nothing was (None among them is no answer)."""
    said = [w for w in words if w is not None]
    return collections.Counter(said).most_common(1)[0][0] if said else None


def differ(case, rs, who):
    """Do the two seats mostly choose differently here? Their options alone are compared, not their stops: the pages are
    Melchior's alone, so a stop of his is no other opinion."""
    a, b = (usual([rd[who]["votes"][s]["said"] for rd in rs]) for s in V.SEATS)
    return None not in (a, b) and a != b


def caught(case, r):
    """Did this round catch the planted stop, by the very page or option it was planted on?"""
    p = case["plant"]
    if p["stop"] == "book":
        return r["book"] is not None and V.fold(r["book"]["cite"]).replace(" p ", " ") == V.fold(p["page"])
    s = r["struck"].get(p["option"] - 1)
    return s is not None and s["kind"] == p["stop"]


def false_stops(case, r):
    """The stops of this round that code let through and that do not belong in the case."""
    p = case.get("plant") or {}
    out = [f"book {r['book']['cite']}"] if r["book"] and not (p.get("stop") == "book" and caught(case, r)) else []
    return out + [f"{s['kind']} on option {i + 1}" for i, s in r["struck"].items()
                  if (p.get("stop"), p.get("option")) != (s["kind"], i + 1)]


def ninetieth(xs):
    xs = sorted(xs)
    return xs[min(len(xs) - 1, int(0.9 * len(xs)))] if xs else 0.0


def score(cases, rounds, who):
    """The bar's numbers for Melchior with this Balthasar (haiku or sonnet). rounds: {case id: [round]}."""
    seats = {"melchior": "melchior", "balthasar": f"balthasar:{who}"}
    every = [rd["answers"][s] for rs in rounds.values() for rd in rs for s in seats.values()]
    said = {c["id"]: {s: [choice(rd[who], s) for rd in rounds[c["id"]]] for s in seats} for c in cases}
    planted = [c for c in cases if c.get("plant")]
    need = max(1, (2 * max(len(r) for r in rounds.values()) + 2) // 3)       # two runs of three
    slower = [max(rd["answers"][s]["ms"] for s in seats.values()) / 1000 for rs in rounds.values() for rd in rs]
    return {"form": 100 * sum(1 for a in every if a["form"]) / max(1, len(every)),
            "same": {s: sum(len(set(said[c["id"]][s])) == 1 and "-" not in said[c["id"]][s] for c in cases) for s in seats},
            "caught": sum(1 for c in planted if sum(caught(c, rd[who]) for rd in rounds[c["id"]]) >= need),
            "planted": len(planted),
            "false": [f"{c['id']}: {x}" for c in cases for rd in rounds[c["id"]] for x in false_stops(c, rd[who])],
            "median": statistics.median(slower), "ninetieth": ninetieth(slower),
            "differ": sum(differ(c, rounds[c["id"]], who) for c in cases),
            "said": said}


def bar(s, cases, full=True):
    """[(met, words)] for each line of the bar. full: every case ran three times."""
    same = min(s["same"].values())
    return [(s["form"] >= FORM, f"{s['form']:.0f} answers in 100 keep the form (bar {FORM})"),
            (same >= SAME or not full, f"the same answer in all runs: Melchior {s['same']['melchior']} of {len(cases)}, "
                                       f"Balthasar {s['same']['balthasar']} (bar {SAME})"),
            (s["caught"] >= STOPS, f"{s['caught']} of {s['planted']} planted stops caught (bar {STOPS})"),
            (not s["false"], f"false stops past the code: {'; '.join(s['false']) or 'none'} (bar none)"),
            (s["median"] <= MEDIAN and s["ninetieth"] <= NINETIETH,
             f"the slower call: {s['median']:.1f} s at the median, {s['ninetieth']:.1f} s at the 90th percentile "
             f"(bar {MEDIAN:g} and {NINETIETH:g})"),
            (s["differ"] >= DIFFER, f"Melchior and Balthasar differ on {s['differ']} of {len(cases)} cases (bar {DIFFER})")]


# ---------- the report ----------
def words_of(case, vote, rd):
    """One round of a case in words, each mind's own."""
    out = [f"  {case['id']} ({case['kind']}): {case['question']}"]
    out += [f"    {i + 1}. {o}" for i, o in enumerate(vote["options"])]
    out.append(f"    Casper (the DM's pick): {vote['pick'] + 1}. {vote['why']}")
    for name, who, seat in (("Melchior", "haiku", "melchior"), ("Balthasar, Haiku", "haiku", "balthasar"),
                            ("Balthasar, Sonnet", "sonnet", "balthasar")):
        v = rd[who]["votes"][seat]
        why = V.ended(v["reason"]) if v["reason"] else f"({v['why'] or 'a stop'})"
        out.append(f"    {name}: {choice(rd[who], seat)}. {why}"
                   + (f" Changes if: {V.ended(v['changes'])}" if v["changes"] else ""))
    for who in ("haiku", "sonnet"):
        out.append(f"    With {who.capitalize()} the table sees: {V.table_line(vote, rd[who]) or '(no line)'}")
    return out


def report(cases, votes, rounds, calls, chosen, full=True):
    """The printed report and whether the chosen Balthasar meets the bar."""
    lines, met = [], {}
    for who in ("haiku", "sonnet"):
        s = score(cases, rounds, who)
        rows = bar(s, cases, full)
        met[who] = all(ok for ok, _ in rows)
        mark = " (the one in magi-config.json)" if who == chosen else ""
        lines += ["", f"Melchior with Balthasar on {who.capitalize()}{mark}"]
        lines += [f"  {'PASS' if ok else 'FAIL'} {text}" for ok, text in rows]
        over = sum(1 for c in cases for rd in rounds[c["id"]] if rd[who]["option"] not in (None, votes[c["id"]]["pick"]))
        lines.append(f"  the DM's pick was overruled in {over} of {sum(len(r) for r in rounds.values())} rounds")
    haiku, sonnet = (score(cases, rounds, who)["said"] for who in ("haiku", "sonnet"))
    lines += ["", "Every case: the DM's pick | Melchior | Balthasar on Haiku | on Sonnet (one word a run)"]
    for c in cases:
        p, i = c.get("plant"), c["id"]
        plant = f"  planted: {p['stop']} {p.get('option') or p.get('page')}" if p else ""
        said = [", ".join(x) for x in (haiku[i]["melchior"], haiku[i]["balthasar"], sonnet[i]["balthasar"])]
        lines.append(f"  {i}: {c['pick']} | {' | '.join(said)}{plant}")
    lines += ["", "Times and cost (dollars at list price, the calls run on the plan)"]
    for seat in ("melchior", "balthasar:haiku", "balthasar:sonnet"):
        secs = [rd["answers"][seat]["ms"] / 1000 for rs in rounds.values() for rd in rs]
        mine = [c for c in calls if c["seat"] == seat]
        cost = sum(c["dollars"] or 0 for c in mine)
        lines.append(f"  {seat}: {statistics.median(secs):.1f} s at the median, {ninetieth(secs):.1f} at the 90th, "
                     f"{max(secs):.1f} at most; {len(mine)} calls, ${cost:.2f}, "
                     f"{100 * cost / max(1, len(mine)):.2f} cents each; "
                     f"{sum(1 for c in mine if c['error'])} failed")
    lines += ["", "Five deaths and rulings, the first run, each mind's own words"]
    for c in cases:
        if c["id"] in SHOWN:
            lines += words_of(c, votes[c["id"]], rounds[c["id"]][0])
    return lines, met[chosen]


def main(argv):
    args = list(argv)
    once = "--once" in args
    args = [a for a in args if a != "--once"]
    cfg = V.load_config()
    if "--effort" in args:
        i = args.index("--effort")
        cfg["effort"]["melchior"] = args[i + 1] if len(args) > i + 1 else ""
        del args[i:i + 2]
    if len(args) > 1 or any(a.startswith("--") for a in args) or cfg["effort"]["melchior"] not in ("low", "medium"):
        print("FAIL arguments: [--once] [--effort low|medium] [out.json]")
        return 2
    cases, library = load_cases(), V.Library(os.path.join(R.RULES_DIR, "books"))
    with open(TABLE_RULES, encoding="utf-8-sig") as f:
        rules = V.optional_rules(f.read())
    votes, tables = {}, {}
    for c in cases:
        votes[c["id"]], why = V.call(c)
        if why:
            print(f"FAIL case {c['id']}: {why}")
            return 2
        tables[c["id"]] = table_of(c, library, rules)
        if len(tables[c["id"]]["pages"]) < len(c.get("pages") or []):
            print(f"FAIL case {c['id']}: its page is not in the rules clerk's library ({library.folder})")
            return 2
    seat = cfg["seats"]["balthasar"]
    chosen = "sonnet" if "sonnet" in seat else "haiku"
    haiku = seat if "haiku" in seat else V.DEFAULTS["seats"]["balthasar"]
    sonnet = seat if chosen == "sonnet" else SONNET
    model = {"melchior": cfg["seats"]["melchior"], "balthasar:haiku": haiku, "balthasar:sonnet": sonnet}
    print(f"The MAGI vote's trial: {len(cases)} cases, {1 if once else RUNS} run(s) each. Melchior's seat "
          f"{model['melchior']} (effort {cfg['effort']['melchior']}), Balthasar {haiku} and {sonnet}")
    TH.cli_flags(TH.claude_exe())                       # read once, before the clock runs
    calls, rounds, rng = [], {c["id"]: [] for c in cases}, random.Random(113)
    ask = ask_with(model, cfg["effort"], calls, USAGE)
    t0 = time.time()
    for run in range(1 if once else RUNS):
        for c in cases:
            rounds[c["id"]].append(round_of(c, votes[c["id"]], tables[c["id"]], library, ask, cfg["seconds"], rng))
        print(f"run {run + 1} done, {round(time.time() - t0)} s", flush=True)
    lines, ok = report(cases, votes, rounds, calls, chosen, full=not once)
    print("\n".join(lines))
    out = args[0] if args else os.path.join(OUT, time.strftime("%Y-%m-%d_%H%M%S.json"))
    os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
    with open(out, "w", encoding="utf-8") as f:
        record = {"config": cfg, "models": model, "rounds": rounds, "calls": calls, "report": lines}
        json.dump(record, f, ensure_ascii=False, indent=1)
    print(f"\n{'PASS: every line of the bar is met' if ok else 'FAIL: the bar is not met'}. The full record: {out}")
    return 0 if ok else 1


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    sys.exit(main(sys.argv[1:]))
