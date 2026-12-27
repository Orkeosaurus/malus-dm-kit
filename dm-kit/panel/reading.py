"""The start-of-session reading, counted (campaign memory, brief project-files/briefs/campaign-memory.md; map #3,
ticket #8, Dustin's answers 4 to 6 of 2026-11-19).

The reading is what the DM reads in full before a session: where things stand and what tonight needs, never history.
It may be 60 KB of records at most, counted in characters, each part with its own share. This module only counts. It
never shortens, moves or holds up anything: a part over its share is named, and that is all.

    measure(log, plan, chapters="", active="", status="") -> {"parts": [...], "total", "limit", "over", "state"}
    measure_files(kit, sandbox=False)                     -> the same, from the record files of that mode
    python reading.py <kit folder> [--sandbox]            prints the count

The parts and their shares are ticket #8's table. A section of the log that belongs to no part (a pointer to the
cards, provisional rulings, notes still to file) counts against the spare.
"""
import os
import re
import sys

LIMIT = 60000
SHARES = (("situation and party", 8000), ("open threads", 4000), ("three sessions", 6000), ("story so far", 3000),
          ("prep", 8000), ("plan", 14000), ("active list", 3000), ("status answers", 10000), ("spare", 4000))

# A log section's heading, lower case, starts with one of these -> its part. Anything else is the spare's.
LOG_PARTS = (
    ("current situation", "situation and party"), ("player character", "situation and party"),
    ("companions and hirelings", "situation and party"), ("house rules", "situation and party"),
    ("table agreement", "situation and party"),
    ("open plot threads", "open threads"),
    ("session log", "three sessions"), ("stars and wishes", "three sessions"), ("xp ledger", "three sessions"),
    ("next up", "prep"),
)
SECRET = re.compile(r"'s secret\b")              # "<PC>'s secret (revealed in play)": the party's part


def _text(s):
    return (s or "").replace("\r\n", "\n")


def log_sections(log):
    """The log cut at its "## " headings: [(heading or "", text with its heading line)]. What stands before the first
    heading has no heading. A "### " heading stays inside its section."""
    out, head, lines = [], "", []
    for line in _text(log).split("\n"):
        if line.startswith("## "):
            out.append((head, "\n".join(lines)))
            head, lines = line[3:].strip(), [line]
        else:
            lines.append(line)
    out.append((head, "\n".join(lines)))
    return [(h, t) for h, t in out if h or t.strip()]


def part_of(heading):
    """Which part of the reading a log section belongs to."""
    h = (heading or "").strip().lower()
    for start, part in LOG_PARTS:
        if h.startswith(start):
            return part
    return "situation and party" if SECRET.search(h) else "spare"


def measure(log, plan="", chapters="", active="", status=""):
    """The reading by part. `chars` are characters, line ends counted once."""
    got = {name: 0 for name, _ in SHARES}
    sections = []
    for heading, text in log_sections(log):
        part = part_of(heading)
        n = len(text) + 1                                    # its line end
        got[part] += n
        sections.append({"heading": heading, "part": part, "chars": n})
    got["plan"] += len(_text(plan))
    got["story so far"] += len(_text(chapters))
    got["active list"] += len(_text(active))
    got["status answers"] += len(_text(status))
    parts = [{"name": name, "chars": got[name], "share": share, "over": got[name] > share} for name, share in SHARES]
    total = sum(p["chars"] for p in parts)
    over = [p["name"] for p in parts if p["over"]]
    return {"parts": parts, "sections": sections, "total": total, "limit": LIMIT, "over": over,
            "state": "warn" if over or total > LIMIT else "ok"}


def files_of(kit, sandbox=False):
    """The record files of a mode: {"log", "plan", "chapters"} -> path. The sandbox has a plan only while a test
    has put one there."""
    if sandbox:
        base = os.path.join(kit, "sandbox")
        return {"log": os.path.join(base, "sandbox-log.md"), "plan": os.path.join(base, "plan.md"),
                "chapters": os.path.join(base, "chapters.md")}
    return {"log": os.path.join(kit, "campaign-log.md"), "plan": os.path.join(kit, "campaign-arc.md"),
            "chapters": os.path.join(kit, "chapters.md")}


def _read(path):
    try:
        with open(path, encoding="utf-8") as f:
            return f.read()
    except OSError:
        return ""


def measure_files(kit, sandbox=False, active="", status=""):
    """measure() over a mode's files; a file that is not there counts nothing."""
    p = files_of(kit, sandbox)
    return measure(_read(p["log"]), _read(p["plan"]), _read(p["chapters"]), active, status)


def lines(result):
    """The count as plain lines, for a log or a terminal."""
    out = [f"Start-of-session reading: {result['total']:,} of {result['limit']:,} characters"
           + (" (over the limit)" if result["total"] > result["limit"] else "")]
    for p in result["parts"]:
        out.append(f"- {p['name']}: {p['chars']:,} of {p['share']:,}" + (" OVER its share" if p["over"] else ""))
    return out


def detail(result):
    """One line for a check page: "ok" or which parts are over."""
    if result["state"] == "ok":
        return f"{result['total']:,} of {result['limit']:,} characters, every part within its share"
    over = ", ".join(result["over"]) or "the whole"
    return f"{result['total']:,} of {result['limit']:,} characters; over its share: {over}"


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if not args:
        sys.exit("usage: python reading.py <kit folder> [--sandbox]")
    print("\n".join(lines(measure_files(args[0], sandbox="--sandbox" in sys.argv))))
