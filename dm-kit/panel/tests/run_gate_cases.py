"""Run tests\\gate-cases.json against the real gate: one warm Haiku, as the bridge runs it (gatekeeper PC check 1 and 2,
brief project-files/briefs/haiku-gatekeeper.md, issue #35). About 60 verdicts, each a "gate" line in usage.jsonl.
  python dm-kit\\panel\\tests\\run_gate_cases.py [out.json]        (from the clone's top folder, on the PC)
Each case's line is sorted as the bridge would: code's straight-through rules first, then the verdict and code's checks.
Pass: no DM line gets HELP, CLERK, DO or TALK; at most one line in five that a helper should answer goes to the DM; the
median verdict under 2 s; none over 4 s (a slower one falls back to the DM and counts as a miss of that kind).
Prints the summary and one row per case; exits 1 on a fail. Nothing in Foundry or the DM's conversation changes."""
import json
import os
import statistics
import sys
import time

PANEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, PANEL)
import gate as G  # noqa: E402
import table_hand as TH  # noqa: E402

out = sys.argv[1] if len(sys.argv) > 1 else None
cases = json.load(open(os.path.join(PANEL, "tests", "gate-cases.json"), encoding="utf-8"))["cases"]
try:
    with open(os.path.join(os.path.dirname(PANEL), "foundry", "music-library.json"), encoding="utf-8-sig") as f:
        cues, _ = TH.cue_menu(json.load(f))
except Exception:
    cues = {}
reqs = G.load_requests()
gate = G.Gate(system=lambda: G.system_text(cues=list(cues)), usage_log=os.path.join(PANEL, "logs", "usage.jsonl"),
              log=print, start=lambda fn: fn(), per_hour=lambda: 1000)    # the run's ~60 verdicts never meet the cap
t0 = time.time()
gate.wake()
if not gate.ready():
    print(json.dumps({"pass": False, "why": "the gate's process did not start or answer its warm-up"}))
    sys.exit(1)
print(f"warm in {time.time() - t0:.1f} s")
rows = []


def others(k):
    """The case file's other player: Kim plays Ysolde, Dana plays Brakka."""
    return [n for n in ("Dana", "Brakka", "Kim", "Ysolde") if n not in (k.get("who"), k.get("pc"))]


for k in cases:
    last = k.get("last_dm", "")
    asked = G.asked_by_name(last, [G.first_name(k.get("pc")), k.get("pc"), k.get("who")])
    why = G.straight(k["line"], asked)
    asker = {"id": "x", "name": k.get("who"), "pc": k.get("pc"), "owner": "login" if k.get("owner") else ""}
    # the bridge's own sorting (gate.sort_line), with the prompt it would build
    gate.api_ms = None
    d, ans, ms = G.sort_line(gate, why, lambda: G.prompt(k.get("who"), k.get("pc"), k["door"], k["line"], last, [], ""),
                             k["door"], asker, reqs, "tutorial", line=k["line"],
                             asked=G.asked_table(last, [k.get("pc"), k.get("who")], others(k)), others=others(k))
    err = d["why"].split(": ", 1)[1] if d["why"].startswith("the gate failed: ") else (
        d["why"] if G.failed(d) else None)
    if err and not gate.ready():
        gate.wake()
    want = k["verdict"]
    if want == "DO" and not k.get("owner") and d["verdict"] == "HELP":
        want = "HELP"                    # music from a login that isn't the table's own: code says why
    rows.append({**k, "answer": ans, "got": d["verdict"], "why": d["why"], "ms": ms, "api_ms": gate.api_ms, "error": err,
                 "want": want, "straight": bool(why)})
gate.close()

asked_ms = [r["ms"] for r in rows if not r["straight"] and not (r["error"] and "slower" not in r["error"])]
story_leaks = [r for r in rows if r["verdict"] == "DM" and r["got"] != "DM"]
helpers = [r for r in rows if r["verdict"] != "DM"]
to_dm = [r for r in helpers if r["got"] == "DM"]
slow = [r for r in rows if r["error"] and "slower" in r["error"]]
med = statistics.median(asked_ms) if asked_ms else None
summary = {"cases": len(rows), "asked": sum(1 for r in rows if not r["straight"]), "straight": sum(1 for r in rows if r["straight"]),
           "story_leaks": [f"{r['line']} -> {r['got']}" for r in story_leaks],
           "help_to_dm": f"{len(to_dm)}/{len(helpers)}", "help_to_dm_lines": [r["line"] for r in to_dm],
           "agree": sum(1 for r in rows if r["got"] == r["want"]), "median_ms": int(med) if med is not None else None,
           # the API's part of the median (the rest is Claude Code's own time)
           "median_api_ms": int(statistics.median(api)) if (api := [r["api_ms"] for r in rows if r["api_ms"]]) else None,
           "max_ms": max(asked_ms) if asked_ms else None, "slow_fell_back": len(slow),
           "errors": [r["error"] for r in rows if r["error"] and "slower" not in r["error"]]}
summary["pass"] = (not story_leaks and len(to_dm) <= len(helpers) / 5 and med is not None and med < 2000
                   and max(asked_ms) <= G.VERDICT_SECONDS * 1000 + 250 and not summary["errors"])
print(json.dumps(summary, indent=1))
for r in rows:
    mark = "LEAK" if r in story_leaks else "miss" if r in to_dm else "ok" if r["got"] == r["want"] else "diff"
    print(f"{mark:4} {r['door']:3} want {r['want']:5} got {r['got']:5} {r['ms']:5}ms  {r['line']}"
          + (f"   [{r['answer']}]" if r["answer"] and r["got"] != r["want"] else ""))
if out:
    json.dump({"summary": summary, "rows": rows}, open(out, "w", encoding="utf-8"), indent=1)
sys.exit(0 if summary["pass"] else 1)
