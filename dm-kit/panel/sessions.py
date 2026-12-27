"""Old sessions, filed whole by code (campaign memory, Build 2; brief project-files/briefs/campaign-memory.md,
decision 6; Dustin 2026-12-26).

The log keeps the newest three sessions. Every older one moves, word for word, into a file of its own,
sessions\\<NNN>-<date>.md: its "Session log" entry, its "Stars and wishes" lines and its "XP ledger" rows. The DM never
shortens a record to make room and never moves one; this does, before a session's first prompt is built.

What it reads in the log (the forms guide/session/records.md gives the DM):
    ## Session log        ### Session <N> (<real date>; <in-world dates>)   then the write-up, to the next ### or ##
    ## Stars and wishes   - Session <N>, <player> (<PC>): ...                (an indented line under it belongs to it)
    ## XP ledger          | Session <N> | ... | ... |
Anything else stays where it is: an entry with no such head, a line that names no single session, a line for an old
session that has neither an entry here nor a file there.

The file is written and read back before a line leaves the log, and a file that is there with other words is never
written over. Run again, it does nothing.

    file_older(log_path, folder, keep=3) -> {"moved": [N, ...], "joined": [N, ...], "left": [{"n", "why"}], "kept": [N, ...]}
    run(kit, sandbox=False, keep=3)      the same for a mode's own log and folder
"""
import os
import re

KEEP = 3
ENTRY = re.compile(r"^### Session (\d+)\b")
STAR = re.compile(r"^- Session (\d+)\b")
XP_ROW = re.compile(r"^\|\s*Session (\d+)\s*\|")
DATE = re.compile(r"\b(\d{4}-\d{2}-\d{2})\b")
XP_HEAD = ["| Session | Awarded | Reason |", "|---|---|---|"]


def paths(kit, sandbox=False):
    """(the log, the folder of session files) of a mode."""
    base = os.path.join(kit, "sandbox") if sandbox else kit
    return os.path.join(base, "sandbox-log.md" if sandbox else "campaign-log.md"), os.path.join(base, "sessions")


def _read(path):
    with open(path, encoding="utf-8", newline="") as f:
        return f.read()


def _write(path, text):
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8", newline="") as f:
        f.write(text)
    os.replace(tmp, path)


def _section(bare, name):
    """(first line after the heading, the line of the next ## heading or the end) of the log's section `name`."""
    for i, line in enumerate(bare):
        if line.startswith("## ") and line[3:].strip().lower().startswith(name):
            j = next((k for k in range(i + 1, len(bare)) if bare[k].startswith("## ") or bare[k].startswith("# ")), len(bare))
            return i + 1, j
    return None


def _parse(bare):
    """What code can place: entries {n: (first, last+1)} without their blank lines, stars {n: [line numbers]},
    xp {n: [line numbers]}."""
    entries, stars, xp = {}, {}, {}
    sec = _section(bare, "session log")
    if sec:
        i = sec[0]
        while i < sec[1]:
            m = ENTRY.match(bare[i])
            if not m:
                i += 1
                continue
            j = i + 1
            while j < sec[1] and not bare[j].startswith("### "):
                j += 1
            end = j
            while end > i + 1 and not bare[end - 1].strip():
                end -= 1
            entries.setdefault(int(m.group(1)), (i, end))          # the same number twice: the first is the entry
            i = j
    sec = _section(bare, "stars and wishes")
    if sec:
        i = sec[0]
        while i < sec[1]:
            m = STAR.match(bare[i])
            if not m:
                i += 1
                continue
            j = i + 1
            while j < sec[1] and bare[j].strip() and bare[j][:1] in " \t":
                j += 1
            stars.setdefault(int(m.group(1)), []).extend(range(i, j))
            i = j
    sec = _section(bare, "xp ledger")
    if sec:
        for i in range(*sec):
            m = XP_ROW.match(bare[i])
            if m:
                xp.setdefault(int(m.group(1)), []).append(i)
    return entries, stars, xp


def _name(n, head):
    d = DATE.search(head)
    return f"{n:03d}-{d.group(1)}.md" if d else f"{n:03d}.md"


def _file_text(head, body, stars, xp):
    out = ["# " + head[4:], "", "## Write-up", *body]
    if stars:
        out += ["", "## Stars and wishes", *stars]
    if xp:
        out += ["", "## XP", *XP_HEAD, *xp]
    return "\n".join(out) + "\n"


def _join(text, stars, xp):
    """A session file's text with late lines added under their headings; a line already there is not added twice."""
    lines = text.rstrip("\n").split("\n")
    have = set(lines)
    stars, xp = [s for s in stars if s not in have], [x for x in xp if x not in have]

    def end_of(heading):
        if heading not in lines:
            return None
        i = lines.index(heading)
        j = next((k for k in range(i + 1, len(lines)) if lines[k].startswith("## ")), len(lines))
        while j > i + 1 and not lines[j - 1].strip():
            j -= 1
        return j
    if xp:
        at = end_of("## XP")
        if at is None:
            lines += ["", "## XP", *XP_HEAD, *xp]
        else:
            lines[at:at] = xp
    if stars:
        at = end_of("## Stars and wishes")
        if at is None:
            before = lines.index("## XP") if "## XP" in lines else len(lines)
            lines[before:before] = ["## Stars and wishes", *stars, ""] if before < len(lines) else ["", "## Stars and wishes", *stars]
        else:
            lines[at:at] = stars
    return "\n".join(lines) + "\n"


def _existing(folder, n):
    """The file of session n in the folder, whatever its date, or None."""
    try:
        names = sorted(os.listdir(folder))
    except OSError:
        return None
    for name in names:
        if re.match(rf"^{n:03d}(-.*)?\.md$", name):
            return os.path.join(folder, name)
    return None


def file_older(log_path, folder, keep=KEEP):
    result = {"moved": [], "joined": [], "left": [], "kept": []}
    try:
        text = _read(log_path)
    except OSError:
        return result
    lines = text.split("\n")
    bare = [line.rstrip("\r") for line in lines]
    entries, stars, xp = _parse(bare)
    if not entries:
        return result
    order = sorted(entries, reverse=True)
    result["kept"] = order[:keep]
    oldest_kept = min(result["kept"])
    cut = set()

    def take(nums):
        return [bare[i] for i in nums]

    for n in order[keep:]:                                          # an older entry: its file, then its lines
        first, last = entries[n]
        want = _file_text(bare[first], bare[first + 1:last], take(stars.get(n, [])), take(xp.get(n, [])))
        path = os.path.join(folder, _name(n, bare[first]))
        try:
            other = _existing(folder, n)
            if other and (other != path or _read(other) != want):
                result["left"].append({"n": n, "why": f"{os.path.basename(other)} is there with other words"})
                continue
            if not other:
                os.makedirs(folder, exist_ok=True)
                _write(path, want)
            if _read(path) != want:
                result["left"].append({"n": n, "why": "its file did not read back as written"})
                continue
        except OSError as e:
            result["left"].append({"n": n, "why": f"its file could not be written ({e.__class__.__name__})"})
            continue
        blank = first
        while blank > 0 and not bare[blank - 1].strip():            # the blank lines that set it off from the one above
            blank -= 1
        if blank == first:                                          # none above: the ones below
            below = last
            while below < len(bare) and not bare[below].strip():
                below += 1
            cut.update(range(first, below))
        else:
            cut.update(range(blank, last))
        cut.update(stars.get(n, []), xp.get(n, []))
        result["moved"].append(n)

    late = sorted({n for n in (*stars, *xp) if n not in entries and n < oldest_kept}, reverse=True)
    for n in late:                                                  # a line for a session filed before: it joins the file
        path = _existing(folder, n)
        if not path:
            continue                                                # nowhere to place it: it stays in the log
        add_stars, add_xp = take(stars.get(n, [])), take(xp.get(n, []))
        try:
            want = _join(_read(path), add_stars, add_xp)
            if want != _read(path):
                _write(path, want)
            back = set(_read(path).split("\n"))
            if not all(line in back for line in (*add_stars, *add_xp)):
                continue
        except OSError:
            continue
        cut.update(stars.get(n, []), xp.get(n, []))
        result["joined"].append(n)

    if cut:
        _write(log_path, "\n".join(line for i, line in enumerate(lines) if i not in cut))
    return result


def newest_date(log_path):
    """The real date ("YYYY-MM-DD") in the head of the log's newest session entry, None when it has none."""
    try:
        bare = _read(log_path).replace("\r\n", "\n").split("\n")
    except OSError:
        return None
    entries = _parse(bare)[0]
    if not entries:
        return None
    d = DATE.search(bare[entries[max(entries)][0]])
    return d.group(1) if d else None


def run(kit, sandbox=False, keep=KEEP):
    """file_older() on a mode's own log. Never raises: a start of session is never held up by it."""
    log, folder = paths(kit, sandbox)
    try:
        return file_older(log, folder, keep)
    except Exception as e:                                          # pragma: no cover (a guard for the bridge)
        return {"moved": [], "joined": [], "left": [{"n": 0, "why": f"{e.__class__.__name__}: {e}"}], "kept": []}


if __name__ == "__main__":
    import sys
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if not args:
        sys.exit("usage: python sessions.py <kit folder> [--sandbox]")
    print(run(args[0], sandbox="--sandbox" in sys.argv))
