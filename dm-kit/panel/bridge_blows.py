"""Routine blows told by code (blows.py).

A part of bridge.py, which holds the map and the rules of the parts.
"""
import time
import blows as BL
import refresh as RF
import usage as U

import bridge as B


def blows_status():
    """GET /blows: the file's switches, each mode's switch now (with the test's own), its set of lines, its counts."""
    return {"config": BL.load_config(B.BLOWS_CONFIG)["blows"], "modes": {m: d.blow_view() for m, d in B.DMS.items()},
            "log": B.BLOWS_LOG}


def blows_hold(data):
    """POST /blows (the PC test): {mode, set: "code" | "dm", seconds} is that mode's switch for that long; seconds 0
    lets go. Never written to blows-config.json: that file is the table's own switch, by Dustin's word. mute: true
    (the scripted fight): what the fight engine sends for the holder makes no turn and is kept for GET /blows
    ("muted"), so the test reads the holder's lines without a model in the loop. lines: "<a [blow lines] block's
    body>" puts lines in the set as a reply's block would; clear: true empties the set and what waits."""
    m = data.get("mode")
    if m not in ("campaign", "tutorial"):
        return {"ok": False, "why": "mode is campaign or tutorial"}
    try:
        n = max(0.0, min(3600.0, float(data.get("seconds", 600))))
    except (TypeError, ValueError):
        return {"ok": False, "why": "seconds is a number"}
    d = B.DMS.get(m)
    if not n:
        B.BLOW_HOLD.pop(m, None)
        if d is not None:
            d.blow_muted = []
        B.log(f"blows ({m}): the test's switch is lifted")
        return {"ok": True, "mode": m, "held": None}
    if data.get("set") not in BL.MODES:
        return {"ok": False, "why": 'set is "code" or "dm"'}
    if d is not None and data.get("clear"):
        d._blow_forget()
        d.blow_muted = []
    if d is not None and isinstance(data.get("lines"), str):
        d.blow_book.add([data["lines"]], d.turn_seq)
    B.BLOW_HOLD[m] = (data["set"], time.time() + n, bool(data.get("mute")))
    B.log(f"blows ({m}): the test's switch \"{data['set']}\" for {n:g} s")
    return {"ok": True, "mode": m, "held": data["set"], "seconds": n}


class BlowsPart:
    """Methods of bridge.DM. Routine blows told by code (blows.py)."""

    # ---------- routine blows told by code (blows.py, brief blows-by-code.md Build 1, issue #88) ----------
    def blow_switch(self):
        """code | dm for this mode: blows-config.json, the PC test's own switch (POST /blows) over it while it lasts."""
        return BL.switch(BL.load_config(B.BLOWS_CONFIG), self.mode, B.BLOW_HOLD.get(self.mode))

    def _blow_muted(self):
        h = B.BLOW_HOLD.get(self.mode)
        return bool(h and len(h) > 2 and h[2] and time.time() < h[1])

    def _blow_forget(self):
        """A new night or a new session: no blow lines, nothing told."""
        with self.lock:
            self.blow_told, self.blow_ask = [], False
        self.blow_book.clear()

    def _take_blow_lines(self, text):
        """Cut the reply's [blow lines] blocks (never shown or spoken) and put their lines in the fight's set. The DM's
        and the fight desk's alike; a handover or start-up turn's are cut and dropped."""
        try:
            text, bodies = BL.take_blocks(text)
            if not bodies or self.turn_kind in RF.KINDS:
                return text
            n, bad = self.blow_book.add(bodies, self.turn_seq)
            if n:
                self.blow_ask = False
                self.turn_blow_lines = True       # the Rule Zero check reads them once the reply is out (_rz_settle)
            B.log(f"blows ({self.mode}): {n} blow line(s) joined the set, {bad} refused")
            BL.log_line(B.BLOWS_LOG, {"mode": self.mode, "did": "lines", "joined": n, "refused": bad,
                                    "left": self.blow_book.left()})
        except Exception as e:
            B.log(f"blows ({self.mode}): the [blow lines] block was not read: {e!r}")
        return text

    def _blow_block(self):
        """What the holder's next prompt carries, used up: the "Told" block, the set's notice, the ask for lines."""
        with self.lock:
            told, self.blow_told = self.blow_told, []
            ask, self.blow_ask = self.blow_ask, False
        parts = [BL.told_block(told)] if told else []
        note = self.blow_book.notice()
        if note:
            parts.append(note)
        if ask and not self.blow_book.lines and self.blow_switch() == "code":
            parts.append(BL.ask_lines(ask if isinstance(ask, list) else [], B.DM_DIR))
        return "\n\n".join(parts)

    def _blow_take(self, text, blow):
        """An attack's result from fight.js (say()): True when code tells it (a routine one, the switch on "code"), on
        the worker like any telling, so it never lands inside a reply. Else False, with the reason in blows.log."""
        try:
            why = None if blow.get("routine") else str(blow.get("why") or "not routine")
            if why is None and self.blow_switch() != "code":
                why = "the switch is on dm"
            if why is None and self.state.get("table_state", "play") != "play":
                why = f"the table is in a {self.state.get('table_state')}"
            if why is not None:
                self.blow_counts["dm"] = self.blow_counts.get("dm", 0) + 1
                BL.log_line(B.BLOWS_LOG, {"mode": self.mode, "did": "to the holder", "why": why, "result": text[:300]})
                U.log_line(B.USAGE_LOG, {"mode": self.mode, "kind": "blow", "told": False, "why": why})
                return False
            self.inbox.put(("blow", {"blow": blow, "text": text, "t": time.time()}))
            return True
        except Exception as e:
            B.log(f"blows ({self.mode}): {e!r}")
            return False

    def _blow_tell(self, p):
        """One routine blow told to the table on the worker: a line of the fight's set (used once) and the facts, or the
        facts alone. No model call. A failure gives the result to the holder as ever."""
        c = B.cfg()
        blow, result = p["blow"], p["text"]
        self._begin_turn("blow", None)
        said, line = None, None
        try:
            k = BL.kind_of(blow)
            line = self.blow_book.pick(k[0], k[1]) if k else None
            if k and line is None and not self.blow_book.lines and BL._norm(k[0]) not in self.blow_book.asked:
                # a fight code started (no "Combat started" note of the holder's own) or lines never written: the
                # holder's next prompt asks for some, once a foe
                self.blow_book.asked.add(BL._norm(k[0]))
                self.blow_ask = [k[0]] if not isinstance(self.blow_ask, list) else self.blow_ask + [k[0]]
            said = BL.telling(blow, line)
            self.opening_hold()
            self.scene_asked = None                      # a telling never answers "set the scene first" (scene.py)
            self._deliver(said, mark={"desk": "blow"})
            with self.lock:
                self.blow_told.append({"said": said, "result": result})
            self.turn_outcome = "spoke"
        except Exception as e:
            said = None
            B.log(f"blows ({self.mode}) error: {e!r}")
        since = round(time.time() - p["t"], 2)
        if said is not None:
            self.blow_counts["told"] = self.blow_counts.get("told", 0) + 1
            self.blow_counts["lines"] = self.blow_counts.get("lines", 0) + (1 if line else 0)
            self.blow_last = (self.blow_last + [{"at": time.strftime("%H:%M:%S"), "said": said}])[-5:]
            U.log_line(B.USAGE_LOG, {"mode": self.mode, "kind": "blow", "told": True, "line": bool(line), "hit": bool(blow.get("hit")),
                                   "since_roll": since})
        BL.log_line(B.BLOWS_LOG, {"mode": self.mode, "did": "told" if said is not None else "to the holder",
                                **({"said": said, "line": bool(line)} if said is not None else {"why": "the telling failed"}),
                                "result": BL.result_text(result)[:300], "since_roll": since})
        self._end_turn("blow", c)
        if said is None:
            self._roll_to_dm(self._item("roll", result))

    def blow_view(self):
        """GET /blows's part for this mode."""
        held = B.BLOW_HOLD.get(self.mode)
        now = time.time()
        with self.lock:
            told = list(self.blow_told)
            waiting = len(told)
        return {"switch": self.blow_switch(),
                "held": {"set": held[0], "seconds": round(held[1] - now), "mute": bool(len(held) > 2 and held[2])}
                if held and now < held[1] else None,
                "lines": self.blow_book.left(), "told_waiting": waiting, "counts": dict(self.blow_counts),
                "waiting": BL.told_block(told) if told else "", "notice_waiting": {"refused": len(self.blow_book.refused),
                                                                                  "short": list(self.blow_book.short)},
                "last": list(self.blow_last), "muted": list(self.blow_muted) if self._blow_muted() else []}
