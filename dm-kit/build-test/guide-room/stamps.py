"""Date stamps out of the DM's guide (guide room #108, Build 1, brief project-files/briefs/guide-room.md, decision 6).

    python3 dm-kit/build-test/guide-room/stamps.py --write    # strip the guide, write docs/guide-history.md
    python3 dm-kit/build-test/guide-room/stamps.py            # list what it would change, write nothing

A stamp is a date ("2026-11-20") inside a bracket, with the words that only say when ("added", "checked", "live",
"rewritten"). The rest of the bracket stays: a page, a reason, Dustin's name (the guide's top says rules marked as his
are standing decisions) and his own words ("(Dustin, 2026-11-20: allowed by default)" keeps "(Dustin: allowed by
default)"). A bracket left empty goes, with
the space before it. strip() is pure, so nothing_lost.py can strip the old guide the same way before comparing.
"""
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
KIT = os.path.dirname(os.path.dirname(HERE))
REPO = os.path.dirname(KIT)
GUIDE = os.path.join(KIT, "CLAUDE.md")
HISTORY = os.path.join(REPO, "docs", "guide-history.md")

DATE = r"\d{4}-\d\d-\d\d"
PAREN = re.compile(r"[ \t]*\(([^()]*" + DATE + r"[^()]*)\)")
WHO = r"(?:added|checked|live|rewritten)"   # "Dustin" stays: the guide says rules marked as his are standing decisions
STAMP = re.compile(r"(?:,\s*)?(?:" + WHO + r",?\s+)?" + DATE)
# a segment that is only a build's name (where the rule came from, not what it is)
HISTORY_ONLY = {"token placement and NPC movement", "the PC step"}


def _clean(seg):
    out = STAMP.sub("", seg)
    out = re.sub(r"^[\s,:;]+|[\s,;]+$", "", out)
    return "" if " ".join(out.split()) in HISTORY_ONLY else out


def _inside(body):
    segs = [_clean(s) if re.search(DATE, s) else s.strip() for s in re.split(r";\s*", body)]
    return "; ".join(s for s in segs if s)


def strip(text):
    """(the text without its stamps, [(heading, stamp, what is left, the line's first words)])."""
    recs = []

    def heading_at(pos):
        h = [m.group(0) for m in re.finditer(r"^#{1,4} .*$", text[:pos], re.M)]
        return h[-1].strip() if h else "(top)"

    def sub(m):
        left = _inside(m.group(1))
        line_start = text.rfind("\n", 0, m.start()) + 1
        first = " ".join(text[line_start:m.start()].split()[:8])
        recs.append((heading_at(m.start()), "(" + " ".join(m.group(1).split()) + ")", left, first))
        if not left:
            return ""
        lead = m.group(0)[: len(m.group(0)) - len(m.group(0).lstrip(" \t"))]
        return f"{lead}({left})"

    return PAREN.sub(sub, text), recs


def history(recs):
    out = ["# The DM guide's date stamps (guide room #108)", "",
           "Build 1 of guide room #108 (brief `project-files/briefs/guide-room.md`, decision 6) took the date stamps out",
           "of `dm-kit/CLAUDE.md`: they told the DM nothing. They are kept here, by heading, for the record. The DM never",
           "reads this file. \"Left\" is what stayed in the guide's bracket (nothing: the bracket went). A stamp on a line",
           "that later moved to a look-up part was cut there too.", "",
           "| Heading | Stamp | Left | The line starts |", "|---|---|---|---|"]
    for h, st, left, first in recs:
        cell = lambda s: s.replace("|", "\\|")
        out.append(f"| {cell(h)} | {cell(st)} | {cell(left) or '(nothing)'} | {cell(first)} |")
    return "\n".join(out) + "\n"


def main(argv):
    with open(GUIDE, encoding="utf-8") as f:
        text = f.read()
    new, recs = strip(text)
    for h, st, left, first in recs:
        print(f"{st}  ->  {('(' + left + ')') if left else '(gone)'}    [{first[:60]}]")
    print(f"{len(recs)} stamps, {len(text.encode()) - len(new.encode())} bytes")
    if "--write" in argv:
        with open(GUIDE, "w", encoding="utf-8", newline="\n") as f:
            f.write(new)
        os.makedirs(os.path.dirname(HISTORY), exist_ok=True)
        with open(HISTORY, "w", encoding="utf-8", newline="\n") as f:
            f.write(history(recs))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
