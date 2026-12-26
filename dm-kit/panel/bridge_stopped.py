"""The table is told when the DM stops (dm_stopped.py): why, and when it is back; how much of the Claude plan is used.

A part of bridge.py, which holds the map and the rules of the parts.
"""
import time
import dm_stopped as DS
import refresh as RF

import bridge as B

STOP_TOLD_SECONDS = 600        # a lasting stop is told in chat again after this long, when somebody still talks to the DM
STOP_SHOWN_SECONDS = 6 * 3600  # a stop this long over is no news on the status line (a bridge left on overnight)
STATUS_TROUBLE = "having trouble reaching Claude"   # the busy line while Claude Code tries again
UNASKED = ("alert", "quiet", "fix") + RF.KINDS      # turns no line of the table's waits on


def claude_plan():
    """GET /claude-plan (Check Malus, the PC test): how much of the Claude plan is used."""
    return {"plan": B.CLAUDE_PLAN.view(time.time())}


def dm_stop_hold(data):
    """POST /dm-stopped {mode: "tutorial", fail: <kind of stop>, back_in?}: the PC test's own switch, in memory only: each
    turn of the sandbox's DM fails that way for ten minutes, with no call to Claude. fail null ends it."""
    mode, kind = data.get("mode"), data.get("fail")
    if mode != "tutorial" or data.get("via") == "relay":
        return {"ok": False, "error": "only the sandbox's DM is made to fail, and from this PC only"}
    if kind is None:
        B.DM_STOP_TEST.pop(mode, None)
        return {"ok": True, "fail": None}
    if kind not in DS.KINDS:
        return {"ok": False, "error": "fail is " + ", ".join(DS.KINDS)}
    try:
        back = float(data.get("back_in", 90))
    except (TypeError, ValueError):
        return {"ok": False, "error": "back_in is a number of seconds"}
    now = time.time()
    stop = {"kind": kind, **({"window": "five_hour", "until": now + back} if kind == "limit" else {}),
            **({"said": "a test"} if kind == "other" else {})}
    B.DM_STOP_TEST[mode] = {"stop": stop, "until": now + 600}
    B.log(f"dm stopped ({mode}): the test's switch, every turn fails as {stop}")
    return {"ok": True, "fail": kind, "until": stop.get("until")}


class StoppedPart:
    """Methods of bridge.DM. The table is told when the DM stops: why, and when it is back."""

    def _limits_heard(self, ev):
        """Claude Code's rate_limit_event: how much of the plan is used (one comes with each answer)."""
        self.turn_limit = ev.get("rate_limit_info")
        B.CLAUDE_PLAN.heard(self.turn_limit, time.time(), dm=True)

    def _trying_again(self, ev):
        """Claude Code could not reach Claude and tries again: ten times, about three minutes in all."""
        n = DS.number(ev.get("attempt")) or 0
        B.log(f"claude ({self.mode}): try {n} of {ev.get('max_retries')} failed ({ev.get('error_status')} {ev.get('error')})")
        if n >= 3 and self.turn_kind not in RF.KINDS:      # (the first two are over in a second)
            self.status = B.STATUS_TROUBLE

    def _stop_test(self):
        """The stop the PC test wants of this turn, or None (POST /dm-stopped)."""
        held = B.DM_STOP_TEST.get(self.mode)
        return held["stop"] if held and time.time() < held["until"] else None

    def _dm_failed(self, kind, how="error", detail="", stop=None):
        """A DM's turn ended with no answer. how, detail: as dm_stopped.why takes them; the turn's own error and limit are
        read here. Always a line in the panel's log; in chat (its `clip`, by which it is posted once) a lasting stop once,
        and a passing one whenever a line of the table's was lost."""
        if self.turn_outcome == "dropped":
            return                                  # New session ended it (bridge.new_session, from its first moment on)
        now, was = time.time(), self.stopped
        stop = stop or DS.why(how, self.turn_error, self.turn_limit, detail)
        asked, lasting = kind not in B.UNASKED, stop["kind"] in DS.LASTING
        same = DS.same(was, stop)
        said = str((self.turn_error or {}).get("result") or detail)[:300]
        B.log(f"dm stopped ({self.mode}, {kind} turn): {stop}" + (f": {said}" if said else ""))
        if not asked and same:
            return                                  # the DM's own turns go on failing: the table knows
        words = DS.words(stop, lost=asked)
        tell = (asked or lasting) and not (lasting and same and now - was["told"] < B.STOP_TOLD_SECONDS)
        if asked or lasting:
            self.stopped = {"kind": stop["kind"], "until": stop.get("until"), "strip": words["strip"], "t": now,
                            "told": now if tell else was["told"]}
        self.add("error", DS.fill(words["say"], stop.get("until"), now),
                 stop={"kind": stop["kind"], "until": stop.get("until"), "say": words["say"]},
                 **({"clip": B.unique_clip(time.strftime("stop-%Y%m%d-%H%M%S"))} if tell else {}))

    def _refresh_met_a_stop(self):
        """A refresh is over (its turns reach nobody). Did it meet a stop that lasts, the table is told now, not when
        somebody's next line is lost."""
        if self.turn_error and DS.why(ev=self.turn_error, limit=self.turn_limit)["kind"] in DS.LASTING:
            self._dm_failed("handover")

    def _dm_answered(self):
        """A turn ended well: a stop is over."""
        if self.stopped:
            B.log(f"dm stopped ({self.mode}): over, it answers again")
            self.stopped = None

    def _stop_view(self):
        """The stop as the windows show it on the status line (GET /state), or None."""
        s = self.stopped
        if not s or time.time() - max(s["t"], s["until"] or 0) > B.STOP_SHOWN_SECONDS:
            return None
        return {k: s[k] for k in ("kind", "until", "strip")}
