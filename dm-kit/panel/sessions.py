"""Old sessions, filed whole by code (campaign memory, Build 2; brief project-files/briefs/campaign-memory.md,
decision 6; Dustin 2026-12-26).

The log keeps the newest three sessions. Every older one moves, word for word, into a file of its own,
sessions\\<NNN>-<date>.md: its "Session log" entry, its "Stars and wishes" lines and its "XP ledger" rows. The DM never
shortens a record to make room and never moves one; this does, before a session's first prompt is built.

What it reads in the log (the forms guide/session/records.md gives the DM):
    ## Session log        ### Session <N> (<real date>; <in-world dates>)   then the write-up, to the next ### or ##
    ## Stars and wishes   - Session <N>, <player> (<PC>): ...                (an indented line under it belongs to it)
    ## XP ledger          | Session <N> | ... | ... |
Everything under a head, a "### " sub-heading of the DM's own too, is that session's, up to the next "### Session <N>"
head. Two entries with one number go into one file, the second under the first with its own head line.
Anything else stays where it is: text above the first head, a line that names no single session ("Sessions 1 to 2",
"Session 2-3"), a line for an old session that has neither an entry here nor a file there.

The file is written and read back before a line leaves the log, and a file that is there with other words is never
written over. Run again, it does nothing. A late star or XP line for a session already filed is added to its file,
always: a line that reads the same as one already there is still a line the DM wrote.

    file_older(log_path, folder, keep=3) -> {"moved": [N, ...], "joined": [N, ...], "left": [{"n", "why"}], "kept": [N, ...]}
    run(kit, sandbox=False, keep=3)      the same for a mode's own log and folder
"""
import os
import re
import tempfile

KEEP = 3
ENTRY = re.compile(r"^### Session (\d+)(?=[\s(:,]|$)")        # "### Session 3.5" and "### Session 2-3" are no session's head
STAR = re.compile(r"^- Session (\d+)(?=[\s,:]|$)")
FILE_HEAD = re.compile(r"^# Session (\d+)(?=[\s(:,]|$)")         # a session file's first line
FILE_NAME = re.compile(r"^(\d{3,})(-.*)?\.md$")                  # a session file's name: <NNN>[-<date>].md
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
    """The file written whole beside itself and moved into place, line ends as given (notes.write_whole's way)."""
    folder = os.path.dirname(path) or "."
    fd, tmp = tempfile.mkstemp(prefix=".tmp-", suffix=os.path.splitext(path)[1], dir=folder)
    try:
        with os.fdopen(fd, "w", encoding="utf-8", newline="") as f:
            f.write(text)
        os.replace(tmp, path)
    except BaseException:
        try:
            os.remove(tmp)
        except OSError:
            pass
        raise


def _section(bare, name):
    """(first line after the heading, the line of the next ## heading or the end) of the log's section `name`."""
    for i, line in enumerate(bare):
        if line.startswith("## ") and line[3:].strip().lower().startswith(name):
            j = next((k for k in range(i + 1, len(bare)) if bare[k].startswith("## ") or bare[k].startswith("# ")), len(bare))
            return i + 1, j
    return None


def _parse(bare):
    """What code can place: entries {n: [(first, last+1), ...]} without their trailing blank lines (two entries of one
    number: both, in the log's order), stars {n: [line numbers]}, xp {n: [line numbers]}."""
    entries, stars, xp = {}, {}, {}
    sec = _section(bare, "session log")
    if sec:
        heads = [(i, int(ENTRY.match(bare[i]).group(1))) for i in range(*sec) if ENTRY.match(bare[i])]
        for k, (i, n) in enumerate(heads):
            end = heads[k + 1][0] if k + 1 < len(heads) else sec[1]
            while end > i + 1 and not bare[end - 1].strip():
                end -= 1
            entries.setdefault(n, []).append((i, end))
    sec = _section(bare, "stars and wishes")
    if sec:
        i = sec[0]
        while i < sec[1]:
            m = STAR.match(bare[i])
            if not m:
                i += 1
                continue
            j = i + 1                                        # the lines a long star wraps onto, indented or not
            while j < sec[1] and bare[j].strip() and not re.match(r"\s*(?:[-*] |#|\|)", bare[j]):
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
    """A session file's text with late lines added under their headings, every one of them."""
    lines = _lf(text).rstrip("\n").split("\n")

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


def _lf(text):
    return text.replace("\r\n", "\n")


def _existing(folder, n):
    """The file of session n in the folder, whatever its date, or None."""
    try:
        names = sorted(os.listdir(folder))
    except OSError:
        return None
    for name in names:
        m = FILE_NAME.match(name)
        if m and int(m.group(1)) == n:
            return os.path.join(folder, name)
    return None


def filed(folder):
    """How many session files a folder holds."""
    try:
        return sum(1 for name in os.listdir(folder) if FILE_NAME.match(name))
    except OSError:
        return 0


def heads(log_text):
    """{N: its head line without the "### "} for the entries of a log's Session log."""
    bare = _lf(log_text or "").split("\n")
    return {n: bare[ranges[0][0]][4:] for n, ranges in _parse(bare)[0].items()}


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
    keep = max(0, int(keep))
    order = sorted(entries, reverse=True)
    result["kept"] = order[:keep]
    oldest_kept = min(result["kept"], default=order[0] + 1)
    cut = set()

    def take(nums):
        return [bare[i] for i in nums]

    for n in order[keep:]:                                          # an older entry: its file, then its lines
        ranges = entries[n]
        first = ranges[0][0]
        body = list(bare[first + 1:ranges[0][1]])
        for a, b in ranges[1:]:                                     # a second entry of that number, its head line kept
            body += ["", *bare[a:b]]
        want = _file_text(bare[first], body, take(stars.get(n, [])), take(xp.get(n, [])))
        path = os.path.join(folder, _name(n, bare[first]))
        try:
            other = _existing(folder, n)
            if other and (other != path or _lf(_read(other)) != want):
                result["left"].append({"n": n, "why": f"{os.path.basename(other)} is there with other words"})
                continue
            if not other:
                os.makedirs(folder, exist_ok=True)
                _write(path, want)
            if _lf(_read(path)) != want:
                result["left"].append({"n": n, "why": "its file did not read back as written"})
                continue
        except OSError as e:
            result["left"].append({"n": n, "why": f"its file could not be written ({e.__class__.__name__})"})
            continue
        for a, b in ranges:
            blank = a
            while blank > 0 and not bare[blank - 1].strip() and blank - 1 not in cut:   # the blank lines that set it off
                blank -= 1
            if blank == a:                                          # none above: the ones below
                below = b
                while below < len(bare) and not bare[below].strip():
                    below += 1
                cut.update(range(a, below))
            else:
                cut.update(range(blank, b))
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
            _write(path, want)
            if _lf(_read(path)) != want:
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
        found = heads(_read(log_path))
    except (OSError, UnicodeError):
        return None
    d = DATE.search(found[max(found)]) if found else None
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
