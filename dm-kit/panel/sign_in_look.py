"""A look, once a day, at when Claude Code's sign-in on this PC ends (project review 2027-01-02, finding 1).

The DM, the desks and every PC step run on that sign-in. It ended unwarned once (2026-12-11: the bridge logged 662
failed tries that night), because Check Malus warned only 3 days ahead and only ran when Dustin pressed Start Malus.
Now the row warns from 10 days ahead (check_malus.claude_row), and the repo's sync job (tools\\sync-to-repo.ps1, every
15 minutes) runs this file, which asks Claude Code at most once a day:

    python sign_in_look.py           look when one is due; print "<state> <words>"; exit 3 when a warning page is owed
    python sign_in_look.py --show    the same, and open the warning page when one is owed (then it is not owed again today)
    python sign_in_look.py --force   look now, whatever the last look said

state: ok, warn (under 10 days left), fail (signed out or run out), unknown (Claude Code could not be asked).
The sync job puts a warn or fail in its status (Check Malus's repo row shows it), and calls --show only with no player
in the game, so the page opens once a day on a quiet desktop and never over a session.
While the last look was not ok it looks again each hour, so the warning is gone within the hour of a new sign-in.
It only looks: it never signs in, and never touches the key. Record: logs\\sign-in-look.json; page: logs\\sign-in-warning.html.
Test: python -m unittest test_sign_in_look   (in the panel folder)
"""
import json
import os
import sys
import time

import check_malus as CM

HERE = os.path.dirname(os.path.abspath(__file__))
RECORD = os.path.join(HERE, "logs", "sign-in-look.json")
PAGE = os.path.join(HERE, "logs", "sign-in-warning.html")
AGAIN_SECONDS = 3600          # after a look that was not ok
OWED = 3                      # exit code: a warning page is owed


def day_of(t):
    return time.strftime("%Y-%m-%d", time.localtime(t))


def due(prev, now):
    """Is a look due? Never looked, a new day, or the last look was not ok and is an hour old."""
    if not isinstance(prev, dict) or not isinstance(prev.get("t"), (int, float)) or prev["t"] > now:
        return True
    if day_of(prev["t"]) != day_of(now):
        return True
    return prev.get("state") != "ok" and now - prev["t"] >= AGAIN_SECONDS


def look(data, c, now, prev=None):
    """The record of one look. data: what Claude Code said (check_malus.ask_claude: a dict, None, or "none")."""
    if data == "none" or not isinstance(data, dict):
        state, row = "unknown", {"detail": "Claude Code isn't installed on this PC." if data == "none"
                                 else "Couldn't ask Claude Code whether it is signed in.", "fix": ""}
    else:
        row = CM.claude_row(data, c)
        state = row["state"]
    rec = {"t": round(now, 1), "at": time.strftime("%Y-%m-%d %H:%M", time.localtime(now)), "state": state,
           "left": CM.sign_in_days(data) if isinstance(data, dict) and data.get("loggedIn") else None,
           "detail": row["detail"], "fix": row["fix"]}
    if isinstance(prev, dict) and prev.get("shown_day"):
        rec["shown_day"] = prev["shown_day"]
    return rec


def owed(rec, now):
    """Is the warning page owed? Only for a warn or a fail, once a day."""
    return isinstance(rec, dict) and rec.get("state") in ("warn", "fail") and rec.get("shown_day") != day_of(now)


def line(rec):
    return f"{rec.get('state', 'unknown')} {' '.join(str(rec.get('detail') or '').split())}"


def page(rec):
    """The warning as a one-row page in Check Malus's look."""
    row = CM.result("claude", "Claude sign-in", rec["state"], rec["detail"], rec.get("fix") or CM.SIGN_IN_FIX)
    head = ("Claude is signed out on this PC" if rec["state"] == "fail" else "Claude's sign-in on this PC ends soon")
    return CM.render([row], True, when=rec.get("at"), page="Claude sign-in", headline=(head, rec["state"]))


def load(path=RECORD):
    try:
        with open(path, encoding="utf-8") as f:
            d = json.load(f)
        return d if isinstance(d, dict) else None
    except (OSError, ValueError):
        return None


def save(rec, path=RECORD):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(rec, f, indent=1)
    os.replace(tmp, path)


def open_page(path):
    try:
        os.startfile(path)                        # Windows: the default browser
    except Exception:
        pass


def main(argv, now=None, ask=CM.ask_claude, config=None, record=RECORD, page_path=PAGE, opener=open_page, out=print):
    now = time.time() if now is None else now
    rec = load(record)
    if "--force" in argv or due(rec, now):
        if config is None:
            try:
                config = CM.load_config()
            except Exception:
                config = {}
        rec = look(ask(), config, now, rec)
        save(rec, record)
    if owed(rec, now) and "--show" in argv:
        os.makedirs(os.path.dirname(page_path), exist_ok=True)
        with open(page_path, "w", encoding="utf-8") as f:
            f.write(page(rec))
        opener(page_path)
        rec["shown_day"] = day_of(now)
        save(rec, record)
    out(line(rec))
    return OWED if owed(rec, now) else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
