"""The game with no Gamemaster window open (#168): the hidden login kept in (login_watch.py), the table's lines read on from
where the last window stopped, and the owner's seat: whose it is, and what it is shown.

A part of bridge.py, which holds the map and the rules of the parts.
"""
import json, shutil, subprocess, time, urllib.request
import gate as G
import login_watch as LW
import table_hand as TH

import bridge as B

TABLE_READERS = ("combat", "fight", "ooc")      # what in the table's window reads the DM's replies on (combat.js, fight-run.js, panel.js)


# ---------- the hidden login kept in (login_watch.py) ----------
def table_heard():
    """When a window was last heard as the table: its map (POST /hand-state) or its asking for chores. 0 for never."""
    return max(B.HAND_SEEN["t"], B.CHORES.polled or 0)


def foundry_up():
    """Foundry answers and its world is open."""
    try:
        with urllib.request.urlopen(B.FOUNDRY + "/api/status", timeout=4) as r:
            return json.loads(r.read().decode("utf-8", "replace")).get("active") is True
    except (OSError, ValueError):
        return False


def login_start():
    """claude-login.mjs: it closes what is left of the hidden window, opens a new one and logs it in (its own log:
    logs\\claude-login.log)."""
    subprocess.Popen([shutil.which("node") or "node", B.CLAUDE_LOGIN], cwd=B.HERE, stdin=subprocess.DEVNULL,
                     stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, creationflags=TH.NOWIN)


def login_back():
    """The table is told, once, by the window that is the table again."""
    B.CHORES.add(B.TABLE.get("mode") or "campaign", "post", {"text": LW.BACK}, why="the hidden login was started again")


def table_replies(dm, reader, since=None):
    """GET /state?table=<reader>: the DM's replies for one of TABLE_READERS. since: how far that window has come itself. None:
    it has only just become the table and was told nothing, as the window before it went without a word. Then it reads on
    from where the table last read ("left"), so a line written with nobody there is done once all the same; what is
    older than TABLE_LEFT_SECONDS belongs to a game that has moved on, and is not."""
    key = (dm.mode, reader)
    with dm.lock:
        lines = dm.state["history"]
        left = B.TABLE_READ.get(key, len(lines))
        if left > len(lines):                                   # a new session
            left = len(lines)
        while left < len(lines) and time.time() - float(lines[left].get("t") or 0) > B.TABLE_LEFT_SECONDS:
            left += 1
        st = dm.snapshot(left if since is None else since)
        B.TABLE_READ[key] = st["count"]
    return {**st, "left": left}


# ---------- the owner's seat (party.js ownSeat) ----------
def owners_listed():
    """The login ids listed as the table's own: hand-config.json gate.owners, and for a while a PC test's (SEAT_TEST)."""
    own = G.config(B.HAND.cfg() if B.HAND else {})["owners"]
    return own + [i for i in B.SEAT_TEST["owners"] if i not in own] if time.time() < B.SEAT_TEST["until"] else own


def for_the_owner():
    """What GET /state says for the owner's seat (party.js, panel.js): the ids listed as the table's own logins, and the red
    line when no window is the table and none could be brought back."""
    return {"owners": B.owners_listed(), "table_login": B.LOGIN_WATCH.trouble}


def seat_test(data):
    """POST /seat-test, the PC test of the owner's seat (#168; dm-kit/build-test/owners-seat), in memory only:
    {owners: [login ids], seconds}  these count as the table's own logins for a while (an hour at most; [] ends it): in
    the campaign too, where they could approve XP and set the Tone, so a test lists them for a few minutes at a time
    {line: "health" | "story" | "dm", text}  one such line in the sandbox's history, as code or the DM would leave it, with
    no turn and no voice"""
    if isinstance(data.get("owners"), list):
        B.SEAT_TEST["owners"] = [str(i)[:40] for i in data["owners"] if str(i).strip()][:8]
        B.SEAT_TEST["until"] = time.time() + max(0.0, min(3600.0, float(data.get("seconds") or 900)))
        return {"ok": True, **B.SEAT_TEST}
    line, text = data.get("line"), str(data.get("text") or "PC test")[:600]
    if line == "health":
        B.hand_capped("tutorial", 150)
    elif line == "story":
        B.DMS["tutorial"].add("note", text, secret=True, health=False)
    elif line == "dm":
        B.DMS["tutorial"].add("dm", text)
    else:
        return {"ok": False, "error": "owners, or line: health, story or dm"}
    return {"ok": True}
