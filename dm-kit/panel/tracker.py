"""Foundry's combat tracker, as the bridge knows it (issues #141 and #142, brief project-files/briefs/rehearsal-fixes.md,
parts 3 and 4): the Gamemaster window sends it with /hand-state (hand.js, turn-check.js's report) within a second of a
change, and at least every five seconds:
    {"round": 2, "turn": "Brakka", "pc": true, "hidden": false, "acted": false, "next": "Goblin 1", "nextPC": false}
  - line()     the one line on every prompt in a fight: whose turn it is. In the campaign rehearsal the DM's words ran six
               minutes ahead of the tracker; it now reads the tracker before it writes. hidden: the players' tracker shows
               "Someone unseen" there; only the DM is told the name. acted: whose turn it is has made their Action this
               Round (a foe, or a PC by an attack or a spell). oops: what an Oops! costs them this Round (oops-engine.js, #199).
  - now_on()   the fight a silent table waits in: bridge_eyes.py then knows whom to ask.
Older than SECONDS it says nothing: a stale turn would be worse than none. Pure. Test: test_tracker.py."""
import time

SECONDS = 20           # a report older than this is not the tracker's word


def clean(data):
    """The report as it is kept: its facts, or None for anything else."""
    if not isinstance(data, dict) or not str(data.get("turn") or "").strip():
        return None
    name = lambda k: str(data.get(k) or "").strip()[:60] or None
    try:
        n = max(1, int(data.get("round") or 1))
    except (TypeError, ValueError):
        n = 1
    return {"round": n, "turn": name("turn"), "pc": data.get("pc") is True, "hidden": data.get("hidden") is True,
            "acted": data.get("acted") is True, "next": name("next"), "nextPC": data.get("nextPC") is True,
            **({"oops": data["oops"].strip()[:300]} if isinstance(data.get("oops"), str) and data["oops"].strip() else {})}


def now_on(state, now=None):
    """The fight in a mode's /hand-state, or None: no fight, or the report is old."""
    st = state or {}
    now = time.time() if now is None else now
    return st.get("fight") if now - float(st.get("t") or 0) <= SECONDS else None


STOPPING = (" A player asked to stop. If the table stops here, leave the fight on the tracker: it keeps the round and the turns for "
            "next time (no \"> Combat: end\").")


def line(state, now=None, stopping=False):
    """stopping: a player asked to stop since the DM's last prompt. (In the PC test the DM then ended the fight itself.)"""
    f = now_on(state, now)
    if not f:
        return ""
    whose = "a player character: only their player ends it" if f["pc"] else "yours to play"
    if f.get("acted") and f["pc"]:
        whose = "a player character, their Action this Round made, so offer no other but a Deathblow, a second strike or a Furious Assault code has told you of: only their player ends it"
    if f.get("acted") and not f["pc"]:
        whose = "yours, its Action this Round made: once any Deathblow or extra strike is done, end its turn with \"> Combat: next\""
    if f.get("hidden"):
        whose += "; hidden: the table sees \"Someone unseen\", so never name it"
    oops = f" {f['oops']}." if f.get("oops") else ""
    then = f"; then {f['next']}{' (a player character)' if f['nextPC'] else ''}" if f.get("next") else ""
    only = "Name" if f.get("hidden") else "The table sees this: name"
    return f"[Tracker now: round {f['round']}, {f['turn']}'s turn ({whose}){then}.{oops} {only} no other turn or round.{STOPPING if stopping else ''}]"
