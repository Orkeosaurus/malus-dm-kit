"""What the gatekeeper did (2026-11-21, brief project-files/briefs/haiku-gatekeeper.md, issue #35; gate.py).

    python panel\\gate_report.py                the latest night in the log
    python panel\\gate_report.py 2026-11-21     the night that began on that date (06:00 to 06:00 next day)
    python panel\\gate_report.py --all          everything in the log
    add --file <path> to read another gate.log

Reads panel\\logs\\gate.log (one JSON line per typed line the gate sorted, and in watch mode one more saying what the
DM then did with it). Per mode and switch (watch or on): lines by verdict, the lines code passed straight through
(no call), the lines the gate kept (or in watch would have kept) from the DM, the median and worst wait for a
verdict, the failures (slow, error, not ready, the hourly cap), and in watch the kept lines beside what the DM then
answered: what Dustin reads before the campaign's switch goes to "on". No model, nothing changed.
"""
import datetime as dt
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
LOG = os.path.join(HERE, "logs", "gate.log")
NIGHT_STARTS = 6
KEPT = ("HELP", "CLERK", "DO", "TALK")
STRAIGHT = ("names the DM", "speech or an action", "answers the DM's question", "the session's start")
MODE_NAMES = {"campaign": "campaign", "tutorial": "sandbox"}


def load(path=LOG):
    out = []
    try:
        with open(path, encoding="utf-8", errors="replace") as f:
            for line in f:
                try:
                    rec = json.loads(line)
                except ValueError:
                    continue
                if isinstance(rec, dict) and isinstance(rec.get("t"), (int, float)):
                    out.append(rec)
    except FileNotFoundError:
        pass
    return out


def night_of(t):
    return (dt.datetime.fromtimestamp(t) - dt.timedelta(hours=NIGHT_STARTS)).date()


def night_lines(lines, date=None):
    if not lines:
        return [], None
    want = date or max(night_of(r["t"]) for r in lines)
    return [r for r in lines if night_of(r["t"]) == want], want


def _median(xs):
    xs = sorted(xs)
    if not xs:
        return None
    n = len(xs)
    return xs[n // 2] if n % 2 else (xs[n // 2 - 1] + xs[n // 2]) / 2


def summarize(lines):
    """{(mode, switch): {...}} for the verdict lines, with the DM's answers joined by gid."""
    after = {}
    for r in lines:
        if "verdict" not in r and r.get("gid"):
            after.setdefault(r["gid"], []).append(r)
    out = {}
    for r in lines:
        if "verdict" not in r:
            continue
        key = (r.get("mode") or "?", r.get("gate") or "?")
        s = out.setdefault(key, {"lines": 0, "verdicts": {}, "straight": 0, "kept": [], "waits": [], "failures": {},
                                 "passed_on": 0, "to_dm": 0})
        s["lines"] += 1
        v = r["verdict"]
        s["verdicts"][v] = s["verdicts"].get(v, 0) + 1
        why = str(r.get("why") or "")
        if why in STRAIGHT:
            s["straight"] += 1
        elif r.get("ms"):
            s["waits"].append(int(r["ms"]))
        if any(w in why for w in ("failed", "not ready", "hourly cap")):
            s["failures"][why.split(":")[0]] = s["failures"].get(why.split(":")[0], 0) + 1
        later = after.get(r.get("gid"), [])
        if any(str(x.get("did") or "").startswith("to the DM") for x in later):
            s["passed_on"] += 1
        if v in KEPT:
            dm = next((x.get("dm_did") for x in later if x.get("dm_did")), None)
            s["kept"].append((r.get("who") or "?", r.get("door") or "?", r.get("line") or "", v, dm))
        else:
            s["to_dm"] += 1
    return out


def render(summary, title):
    lines = [title]
    if not summary:
        return "\n".join(lines + ["  (no lines in the gate log)"])
    for (mode, switch), s in sorted(summary.items()):
        lines.append(f"\n{MODE_NAMES.get(mode, mode)}, gate {switch}: {s['lines']} typed lines")
        lines.append("  verdicts: " + ", ".join(f"{k} {v}" for k, v in sorted(s["verdicts"].items(), key=lambda x: -x[1])))
        asked = len(s["waits"])
        lines.append(f"  straight through by code (no call): {s['straight']}; asked the gate: {asked}")
        kept = len(s["kept"])
        word = "would have kept" if switch == "watch" else "kept"
        lines.append(f"  {word} from the DM: {kept} of {s['lines']} ({round(100 * kept / s['lines']) if s['lines'] else 0}%)"
                     + (f"; {s['passed_on']} passed back to the DM by a helper" if s["passed_on"] else ""))
        if s["waits"]:
            lines.append(f"  wait for a verdict: median {_median(s['waits']) / 1000:.1f} s, worst {max(s['waits']) / 1000:.1f} s")
        if s["failures"]:
            lines.append("  fell back to the DM: " + ", ".join(f"{k} {v}" for k, v in s["failures"].items()))
        if s["kept"]:
            lines.append(f"  the lines it {word}:")
            for who, door, line, v, dm in s["kept"][:40]:
                lines.append(f"    {v:<5} {who} ({door}): {line}" + (f"\n          the DM: {dm}" if dm else ""))
            if len(s["kept"]) > 40:
                lines.append(f"    (+{len(s['kept']) - 40} more)")
    return "\n".join(lines)


def main(argv):
    path, date, everything = LOG, None, False
    args = list(argv)
    if "--file" in args:
        i = args.index("--file")
        path = args[i + 1]
        del args[i:i + 2]
    if "--all" in args:
        everything = True
        args.remove("--all")
    if args:
        date = dt.date.fromisoformat(args[0])
    recs = load(path)
    if everything:
        title = f"Gatekeeper report: everything in {path}"
    else:
        recs, night = night_lines(recs, date)
        title = f"Gatekeeper report: the night of {night}" if night else f"Gatekeeper report: {path} is empty"
    print(render(summarize(recs), title))


if __name__ == "__main__":
    main(sys.argv[1:])
