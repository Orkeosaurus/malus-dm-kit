"""The MAGI board's feed (magi.py): what each mind is doing, read off the bridge twice a second, for logs\\magi.json.

A part of bridge.py, which holds the map and the rules of the parts.
"""
import time
import magi as MG
import table_hand as TH

import bridge as B

FAILED_SECONDS = 600         # a DM's turn that failed longer ago than this is no emergency any more


def _magi_turns():
    """The turns under way: (Casper's words or None, Balthasar's: his desks' turns), the campaign's before the
    sandbox's. A blow told by code is nobody's."""
    casper = balthasar = None
    for mode, d in list(B.DMS.items()):
        kind = d.turn_kind
        if not d.busy or kind is None or kind == "blow":
            continue
        if kind == "rolldesk":
            balthasar = balthasar or MG.roll_words(d.turn_who)
        elif kind in B.DESK_KINDS:
            balthasar = balthasar or MG.BALTHASAR[kind]
        elif d.turn_desk is not None:
            balthasar = balthasar or MG.BALTHASAR["fight:report" if kind == "handover" else "fight"]
        else:                              # the tool he is using now ("checking Foundry"), else what the turn is for
            tool = d.status if d.status not in ("ready", "thinking", "checking its notes") else None
            casper = casper or f"{tool or MG.CASPER.get(kind, 'thinking')} \u00b7 {MG.MODES[mode]}"
    return casper, balthasar


def _magi_vote():
    """The vote the board shows: the last one of either conversation, or the one that runs."""
    return max((d.vote_board for d in list(B.DMS.values()) if d.vote_board), key=lambda v: v["t"], default=None)


def _magi_voting():
    """Does a vote run whose result will stand? (Not on `watch`: nobody is told of that one.)"""
    return any((d.vote_now or {}).get("on") for d in list(B.DMS.values()))


def _magi_melchior():
    if B._magi_voting():
        return "working", MG.MELCHIOR["vote"]
    st = B.ENGINE.status() if B.ENGINE is not None else {"state": "off", "reason": ""}
    state, why = st["state"], st["reason"].split(" (")[0]      # what stands in brackets can be an error's own text
    work = B.ENGINE.work.now() if B.ENGINE is not None else None
    if work:
        return "working", work
    if state == "ready":
        return "ready", f"Running {why}" if why.startswith("on the ") else "Running"
    if state == "starting":
        return "working", "Starting up"
    if why == "switched off":
        return "off", "Switched off"
    return "off", f"Not available: {why}" if why else "Starts when someone talks to the DM"


def _magi_balthasar(desk):
    """desk: his roll or fight desk's words, when one of them has the turn. The shortest job first: it is over soonest."""
    sorting = MG.BALTHASAR["gate"] if B.GATE is not None and B.GATE.turn.locked() else None
    checking = MG.BALTHASAR["rulezero"] if B.RULE_ZERO is not None and B.RULE_ZERO.reading.locked() else None
    checking = checking or (MG.BALTHASAR["oldfacts"] if B.OLD_FACTS is not None and B.OLD_FACTS.reading.locked() else None)
    voting = MG.BALTHASAR["vote"] if B._magi_voting() else None
    work = sorting or checking or voting or desk or (B.CLERK and B.CLERK.work.now()) or (B.HAND and B.HAND.work.now())
    if work:
        return "working", work
    if B.GATE is not None and B.GATE.ready():
        return "ready", "Gatekeeper warm"
    return "idle", "Gatekeeper warming up" if B.GATE is not None and B.GATE.starting else "Gatekeeper asleep"


def _magi_emergencies(now):
    """A DM's turn that failed and is still the last thing in its conversation: the table has no answer. (The board
    finds the others itself: the bridge down, Casper stuck, signed out, Check Malus, the sync.)"""
    out = []
    for mode, d in list(B.DMS.items()):
        last = (d.state.get("history") or [{}])[-1]
        if last.get("role") == "error" and not last.get("held") and now - float(last.get("t") or 0) < B.FAILED_SECONDS:
            why = (last.get("stop") or {}).get("kind", "other")       # ("other" quotes the error's own text)
            out.append(f"{MG.MODES[mode].capitalize()}: " + ("the DM's last turn failed, the DM panel says why." if why == "other"
                                                             else last["text"]))
    return out


def magi_look(now):
    """What magi.Feed.tick writes: the minds, the jobs usage.jsonl has no line for, the emergencies."""
    casper, desk = B._magi_turns()
    standin = B.HAND is not None and TH.standin_due(B.HAND.cfg(), B.lcfg(), B.STANDIN["down_since"], now)
    minds = {"melchior": B._magi_melchior(), "balthasar": B._magi_balthasar(desk),
             "casper": ("working", casper) if casper else ("ready", "Waiting for the table")}
    return {"minds": {k: {"state": s, "doing": w, "standin": "melchior" if k == "balthasar" and standin else None}
                      for k, (s, w) in minds.items()},
            "recent": [j for x in (B.CLERK, B.ENGINE) if x is not None for j in list(x.work.done)],
            "emergencies": B._magi_emergencies(now), "vote": B._magi_vote()}


def magi_loop():
    """Twice a second, on a thread of its own: no turn waits for the board, and an error here is only a log line, once a
    minute at most (the next look is half a second later all the same: the board drops a feed older than 15 s)."""
    feed, said = MG.Feed(B.MAGI_FILE, B.USAGE_LOG), 0.0
    while True:
        time.sleep(0.5)
        now = time.time()
        try:
            feed.tick(B.magi_look(now), now)
        except Exception as e:
            if now - said > 60:
                B.log(f"magi feed error: {e!r}")
                said = now
