"""The roll desk (roll_desk.py): a test's result told by the warm Haiku, or held for the DM.

A part of bridge.py, which holds the map and the rules of the parts.
"""
import json, re, time
import refresh as RF
import roll_desk as RD
import scene as SC
import usage as U
import watch as W

import bridge as B


def roll_system():
    """The roll desk's instructions, cut fresh from the guide for each warm process (roll_desk.system_text), so it
    follows the guide as it is. ROLL_CHECK keeps the result for GET /rolldesk and Check Malus. A section the guide no
    longer has is logged loudly and keeps every roll with the DM (it raises: no process starts)."""
    try:
        text, missing = RD.system_text(sections=RD.load_config(B.ROLL_CONFIG)["sections"])
    except Exception as e:
        B.ROLL_CHECK.update(t=time.time(), missing=[], tokens=None,
                          error=f"the roll desk's instructions were not cut: {e!r}"[:300])
        B.log(f"ROLL DESK OFF: {B.ROLL_CHECK['error']}")
        raise
    B.ROLL_CHECK.update(t=time.time(), missing=missing, tokens=len(text) // 4, error=None)
    if missing:
        B.log("ROLL DESK OFF: dm-kit\\CLAUDE.md no longer has these sections of panel\\roll-config.json: "
            + "; ".join(missing) + ". Every roll stays with the DM until the list matches the guide.")
        raise RuntimeError("the guide no longer has: " + "; ".join(missing))
    return text


def roll_build():
    """The start-up check (and again each minute while it fails): cut the desk's instructions once."""
    try:
        B.roll_system()
    except Exception:
        pass
    return dict(B.ROLL_CHECK)


def roll_ok(now=None):
    """The desk's instructions were cut whole at the last check (made again when it is a minute old and failed)."""
    now = time.time() if now is None else now
    bad = B.ROLL_CHECK["missing"] or B.ROLL_CHECK["error"]
    if B.ROLL_CHECK["t"] is None or (bad and now - B.ROLL_CHECK["t"] >= 60):
        B.roll_build()
        bad = B.ROLL_CHECK["missing"] or B.ROLL_CHECK["error"]
    return not bad


def roll_status():
    """GET /rolldesk: the settings, each mode's switch (with the test's own), its open tests and counts, the warm
    process, the last cut of its instructions."""
    c = RD.load_config(B.ROLL_CONFIG)
    return {"config": {k: c[k] for k in ("rolls", "nudges", "watches", "wait_seconds", "tell_timeout_seconds", "per_hour")},
            "ok": B.roll_ok(), "check": dict(B.ROLL_CHECK), "desk": B.ROLL_DESK.view() if B.ROLL_DESK else None,
            "modes": {m: d.roll_view() for m, d in B.DMS.items()}, "log": B.ROLL_LOG}


def roll_hold(data):
    """POST /rolldesk (the PC test): {mode, set?: "sonnet", wait?, timeout?, seconds} holds that mode's rolls with the
    DM, or changes its wait and its telling's timeout, for that long; seconds 0 lets go. {kill: true} ends the warm
    process now, even mid-telling (check 9). Never written to roll-config.json: putting rolls on the desk is that
    file's, by Dustin's word."""
    if data.get("kill"):
        if B.ROLL_DESK is None:
            return {"ok": False, "why": "no roll desk"}
        killed = B.ROLL_DESK.kill()
        B.log("roll desk: the warm process was ended (POST /rolldesk kill)" if killed else
            "roll desk: POST /rolldesk kill, but no warm process runs")
        return {"ok": True, "killed": killed}
    m = data.get("mode")
    if m not in RD.MODES:
        return {"ok": False, "why": "mode is campaign or tutorial"}
    if data.get("nudge"):                          # Build 2's PC test: the quiet timer fires now, nothing else changes
        d = B.DMS.get(m)
        if d is None:
            return {"ok": False, "why": f"no {m} DM"}
        return {"ok": True, "mode": m, "nudge": d.nudge_now()}
    try:
        n = max(0.0, min(3600.0, float(data.get("seconds", 600))))
    except (TypeError, ValueError):
        return {"ok": False, "why": "seconds is a number"}
    if not n:
        B.ROLL_HOLD.pop(m, None)
        B.log(f"roll desk ({m}): the test's switch is lifted")
        return {"ok": True, "mode": m, "held": None}
    h = {"until": time.time() + n}
    if data.get("set") is not None:
        if data["set"] != "sonnet":
            return {"ok": False, "why": 'set is "sonnet" (the desk\'s own switch is roll-config.json)'}
        h["set"] = "sonnet"
    for k, (lo, hi) in (("wait", (0, 600)), ("timeout", (0.1, 60))):
        if k in data:
            v = data[k]
            if isinstance(v, bool) or not isinstance(v, (int, float)) or not lo <= v <= hi:
                return {"ok": False, "why": f"{k} is {lo:g} to {hi:g} seconds"}
            h[k] = v
    if len(h) == 1:
        return {"ok": False, "why": "give set, wait or timeout"}
    B.ROLL_HOLD[m] = h
    B.log(f"roll desk ({m}): the test's switch {json.dumps({k: v for k, v in h.items() if k != 'until'})} for {n:g} s")
    return {"ok": True, "mode": m, "held": {k: v for k, v in h.items() if k != "until"}, "seconds": n}


class RollsPart:
    """Methods of bridge.DM. The roll desk (roll_desk.py): a test's result told by the warm Haiku, or held for the DM."""

    # ---------- the roll desk (roll_desk.py, brief haiku-rolls-nudges-alerts.md Build 1, issue #54) ----------
    def roll_cfg(self):
        """This mode's roll desk settings: roll-config.json, the PC test's own switch over it while it lasts."""
        c = RD.load_config(B.ROLL_CONFIG)
        out = {"switch": RD.switch(c, self.mode), "nudges": RD.switch(c, self.mode, "nudges"),
               "watches": RD.switch(c, self.mode, "watches"), "wait": float(c["wait_seconds"]),
               "timeout": float(c["tell_timeout_seconds"]), "per_hour": c["per_hour"], "held": None}
        h = B.ROLL_HOLD.get(self.mode)
        if h and time.time() < h["until"]:
            if h.get("set") == "sonnet":            # every job of the mode with the DM (Build 2: nudges, watches too)
                out["switch"] = out["nudges"] = out["watches"] = "sonnet"
            for k in ("wait", "timeout"):
                if k in h:
                    out[k] = float(h[k])
            out["held"] = dict({k: v for k, v in h.items() if k != "until"}, seconds=round(h["until"] - time.time()))
        return out

    def roll_desk_on(self):
        """The desk tells this mode's rolls: its switch on "haiku", its process made, its instructions cut whole."""
        return B.ROLL_DESK is not None and B.roll_ok() and self.roll_cfg()["switch"] == "haiku"

    def desk_jobs(self):
        """The desk's jobs on in this mode, in the switches' order: ["rolls", "nudges", "watches"] or fewer."""
        if B.ROLL_DESK is None or not B.roll_ok():
            return []
        rc = self.roll_cfg()
        return [j for j in RD.SWITCHES if rc["switch" if j == "rolls" else j] == "haiku"]

    def _roll_count(self, what):
        self.roll_counts[what] = self.roll_counts.get(what, 0) + 1

    def _roll_tell_dm(self):
        """The line for the prompt being written ("" for none): this conversation's first while any of the desk's jobs
        is on, once each, and again when the jobs that are on have changed."""
        jobs = self.desk_jobs()
        if not jobs:
            return ""
        sid = self.state.get("session_id")
        if sid and self.state.get("roll_said_for") == sid and (self.state.get("roll_said_jobs") or ["rolls"]) == jobs:
            return ""
        self.roll_said_pending = list(jobs)
        return RD.on_line(jobs)

    def _roll_said(self):
        """A turn ended (under self.lock): the conversation its prompt told the desk is on is known by its id now."""
        st = getattr(self, "state", None)
        if self.roll_said_pending and isinstance(st, dict) and st.get("session_id"):
            st["roll_said_for"] = st["session_id"]
            st["roll_said_jobs"] = (list(self.roll_said_pending) if isinstance(self.roll_said_pending, list)
                                    else ["rolls"])
            self.roll_said_pending = False
            try:
                self._save()
            except Exception as e:
                B.log(f"roll desk ({self.mode}): state not saved: {e!r}")

    def _roll_forget(self):
        """A new night or a new session: no open test, nothing told. A test still waiting goes on first."""
        try:
            self._roll_flush("a new session")
        except Exception as e:
            B.log(f"roll desk ({self.mode}): the waiting results could not go on: {e!r}")
        with self.lock:
            self.roll_tests, self.roll_old, self.roll_told, self.roll_last_dm = [], [], [], None
            self.asked, self.asked_news, self.held_back, self.dying, self.lines_out = [], [], False, {}, []

    def _take_roll_briefs(self, text):
        """Cut [roll brief] blocks out of a piece of a reply: never shown or spoken. The raw reply keeps them for
        _read_reply (_roll_reply); one the fight desk wrote is only dropped."""
        try:
            rest, found = RD.take_briefs(text)
            rest, _ = RD.take_quiet(rest)               # and [if quiet] lists (Build 2), kept from the raw reply
        except Exception as e:
            B.log(f"roll desk ({self.mode}): roll briefs not read: {e!r}")
            return text
        if found and self.turn_desk is not None:
            B.log(f"fight desk ({self.mode}) wrote a roll brief: dropped, never shown")
        return rest

    def _roll_reply(self, raw):
        """The DM's reply is in (_read_reply): its test lines and roll briefs are the open tests now. A reply with story
        or a test line replaces them (a test still waiting goes on first); one with neither (an out-of-character answer)
        keeps them. A reply with a brief wakes the desk: the player takes seconds to roll."""
        self._quiet_reply(raw)
        try:
            shown, briefs = RD.take_briefs(raw)
            tests = RD.test_lines(raw, self._pc_names())
            if not tests and not SC.has_story(B.WHISPER_BLOCK.sub("", shown)):
                return                              # out of character, or only a private whisper: the tests stay
            self._roll_flush("the DM spoke again")
            pairs = RD.pair_briefs(tests, briefs)
            with self.lock:
                self.roll_last_dm = raw
                self.roll_old = self.roll_tests
                new = []
                for tl, b in zip(tests, pairs):
                    self.roll_n += 1
                    new.append(dict(tl, id=self.roll_n, brief=b, results={}, order=[], by=None, first=None, t=time.time()))
                self.roll_tests = new
            loose = len(briefs) - sum(1 for b in pairs if b)
            if tests or briefs:
                B.log(f"roll desk ({self.mode}): {len(tests)} test line(s), {sum(1 for b in pairs if b)} with a roll brief"
                    + (f"; {loose} brief(s) matched no test line: dropped" if loose else ""))
            if any(pairs) and self.roll_desk_on():
                B.ROLL_DESK.wake()
        except Exception as e:
            B.log(f"roll desk ({self.mode}): the reply's tests not read: {e!r}")

    def _roll_off(self, f):
        """Why this roll goes today's way (a DM turn), or None for the desk's (brief section 3, step 1 and the rest)."""
        if not isinstance(f, dict) or not f.get("src"):
            return "no fields (a window not reloaded since the push)"
        if f.get("src") != "test":
            return f"a {f.get('src')} roll"
        if not self.roll_desk_on():
            return "the desk is off"
        if self.desk is not None or self.desk_pending is not None or self._fight_on():
            return "a fight"
        if self.state.get("table_state", "play") != "play":
            return f"a {self.state.get('table_state')}"
        if self.ready.is_open():
            return "a ready check"
        if not isinstance(f.get("success"), bool):
            return "no result in its fields"
        return None

    def _roll_take(self, item, f, user_id=None):
        """A roll from the panel (say()): True when the roll desk's way takes it (its test's wait, a telling, the DM with
        its whole test, an unasked roll's note), False for today's (_roll_to_dm). A roll that comes while a turn runs
        waits for its end, when that turn's reply has said which tests are open."""
        try:
            why = self._roll_off(f)
            if why:
                if isinstance(f, dict) and f.get("src"):
                    RD.log_line(B.ROLL_LOG, {"mode": self.mode, "roll": str(item[1])[:200], "did": "to the DM", "why": why})
                return False
            f = dict(f, user_id=str(user_id) if user_id else None, t=time.time())
            with self.lock:
                if self.busy:
                    self.roll_parked.append((item, f))
                    return True
            self._roll_route(item, f)
            return True
        except Exception as e:
            B.log(f"roll desk ({self.mode}): a roll could not be routed ({e!r}): to the DM")
            return False

    def _roll_unpark(self, parked):
        """The rolls that came while the turn ran, now that its reply said which tests are open."""
        for item, f in parked:
            try:
                self._roll_route(item, f)
            except Exception as e:
                B.log(f"roll desk ({self.mode}): a parked roll could not be routed ({e!r}): to the DM")
                self._roll_to_dm(item)

    @staticmethod
    def _roll_match(tests, f, r):
        """The open test a roll answers: the panel's test line, else the roller's share of a test of that skill."""
        pc = r["pc"]
        mine = [t for t in tests if t["everyone"] or pc in t["names"]]
        line = " ".join(str((f.get("offer") or {}).get("line") or "").split())
        if line:
            for t in mine:
                if " ".join(t["line"].split()) == line:
                    return t
        skill = f.get("skill") or r["what"]
        return next((t for t in mine if RD.skill_matches(t["skill"], skill)), None)

    def _roll_left(self, t, f=None):
        """The PCs (first names) a test still waits for: those its line named; for "everyone", the PCs of the logins
        on this mode's map and those the panel says have still to roll."""
        if t["names"] and not t["everyone"]:
            want = set(t["names"])
        else:
            want = self._roll_party(time.time())
            want |= {RD.first_name(n) for n in ((f or {}).get("offer") or {}).get("left") or [] if n}
        return sorted(want - set(t["results"]))

    def _roll_party(self, now):
        """The PCs an "everyone" test waits for: those of every login logged in on this mode's map (a PC played from a
        GM window too, which gather's table leaves out); when hand.js is stale, every PC it last named."""
        st = B.HAND_STATE.get(self.mode) or {}
        users = [u for u in st.get("users") or [] if isinstance(u, dict) and u.get("pc")]
        fresh = bool(st) and now - float(st.get("t") or 0) < B.HAND_STATE_SECONDS and any("active" in u for u in users)
        return {RD.first_name(u["pc"]) for u in users if u.get("active") or not fresh} - {""}

    @staticmethod
    def _roll_name(f):
        """The roller as the table reads them: "Miri" of "Miri Starling (Tutorial)"."""
        a = re.sub(r"\s*\(Tutorial\)\s*$", "", str(f.get("actor") or ""), flags=re.I).strip()
        return (a.split() or ["Someone"])[0]

    def _roll_route(self, item, f):
        """Where one roll goes (brief section 3): its test's wait, a telling, the DM with its test, or an unasked note."""
        r = RD.result_of(item[1], f)
        pc, now = r["pc"], time.time()
        with self.lock:
            t = self._roll_match(self.roll_tests, f, r)
            if t is None:
                old = self._roll_match(self.roll_old, f, r)
                if old is not None:
                    act = ("dm", "a late roll of an earlier test")
                elif (f.get("offer") or {}).get("asked"):
                    act = ("dm", "the panel matched a test the bridge has no line for")
                else:
                    act = ("unasked",)
            else:
                again = pc in t["results"]
                t["results"][pc] = (item, f)
                if not again:
                    t["order"].append(pc)
                if t["by"] is not None:
                    act = ("one", t, again)            # a reroll, or a late roller of a test already dealt with
                else:
                    if t["first"] is None:
                        t["first"] = now
                    left = self._roll_left(t, f)
                    act = ("wait", t, left) if left else ("release", t)
        if act[0] == "dm":
            RD.log_line(B.ROLL_LOG, {"mode": self.mode, "roll": str(item[1])[:200], "did": "to the DM", "why": act[1]})
            self._roll_dm([item], act[1])
        elif act[0] == "unasked":
            self._roll_unasked(item, f, r)
        elif act[0] == "wait":
            self._roll_count("waits")
            B.log(f"roll desk ({self.mode}): {r['pc']} rolled for \"{act[1]['line'][:80]}\"; waiting for {', '.join(act[2])}")
        elif act[0] == "release":
            self._roll_release(act[1], "everyone it named rolled")
        else:
            self._roll_release(act[1], "a reroll" if act[2] else "a late roller", only=[pc], reroll=act[2])

    @staticmethod
    def _roll_result(f):
        return {"sl": f.get("sl"), "success": bool(f.get("success")), "critical": bool(f.get("critical")),
                "fumble": bool(f.get("fumble"))}

    def _roll_release(self, t, why, only=None, reroll=False):
        """One test's results go on together (decision 3): all told by the desk in one reply, or all to the DM in one
        prompt, never half and half. only: just these rollers (a reroll, a late roller)."""
        with self.lock:
            if only is None and t["by"] is not None:
                return                              # already dealt with (the wait's tick and a typed line raced)
            pcs = [pc for pc in t["order"] if pc in t["results"] and (only is None or pc in only)]
            rolls = [t["results"][pc] for pc in pcs]
            # whom the telling leaves out, so the desk never takes a PC who didn't roll for a line that is missing
            silent = [] if only is not None or not rolls else [n.title() for n in self._roll_left(t, rolls[-1][1])]
            before = [] if only is None else [pc.title() for pc in t["order"] if pc not in pcs]
            t["first"] = None
            got = [RD.picks(t["brief"], self._roll_result(f)) for _, f in rolls]
            dm = next((w for v, w in got if v == "dm"), None)
            if dm is None and t["by"] == "dm":
                dm = "the DM answered this test"
            if dm is None and not self.roll_desk_on():
                dm = "the desk is off"
            t["by"] = "dm" if dm else "desk"
        if not rolls:
            return
        items = [it for it, _ in rolls]
        if dm:
            self._roll_count("to_dm")
            RD.log_line(B.ROLL_LOG, {"mode": self.mode, "test": t["line"], "rolls": [str(it[1])[:200] for it in items],
                                   "did": "to the DM", "why": f"{why}; {dm}"})
            self._roll_dm(items, dm)
            return
        p = {"test": t["id"], "line": t["line"], "private": bool(t["brief"] and t["brief"].get("private")),
             "rolls": [{"item": it, "name": self._roll_name(f), "lines": got[i][1], "t": f["t"]}
                       for i, (it, f) in enumerate(rolls)],
             "reroll": reroll, "why": why, "silent": silent, "before": before}
        B.log(f"roll desk ({self.mode}): {len(items)} result(s) of \"{t['line'][:80]}\" to the desk ({why})")
        self.inbox.put(("rolldesk", p))

    def _roll_dm(self, items, why):
        """Rolls to the DM as today: one through the hold's roll (held lines ride with it), several of one test joined
        in one prompt ([Roll made in Foundry] lines, gather.merged)."""
        if len(items) == 1:
            self._roll_to_dm(items[0])
        else:
            self.gather.roll(("batch", list(items), None, {"held_ms": None, "why": "one test, several PCs"}), time.time())
        B.log(f"roll desk ({self.mode}): {len(items)} roll(s) to the DM ({why})")

    def _roll_last_reply(self):
        """The DM's own last reply in the history (not the desk's), for the unasked roll's guard."""
        with self.lock:
            return next((str(e.get("text") or "") for e in reversed(self.state["history"])
                         if e.get("role") == "dm" and not e.get("desk")), "")

    def _roll_unasked(self, item, f, r):
        """A roll no test line asked for (decision 4): no DM turn. One Table help line to that player alone, at most
        every UNASKED_POST_SECONDS, and a fact for the DM's digest. The DM still gets it when its last reply asked for a
        roll or names the skill, or when no table window is there to post the line."""
        last = self.roll_last_dm if self.roll_last_dm is not None else self._roll_last_reply()
        skill = f.get("skill") or r["what"]
        guard = ("the DM's last reply asked for a roll" if RF.asks_for_roll(last) else
                 "the DM's last reply names the skill" if RD.names_skill(RD.take_briefs(last)[0], skill) else
                 "no table window to post Table help" if not B.hand_alive() else None)
        if guard:
            RD.log_line(B.ROLL_LOG, {"mode": self.mode, "roll": str(item[1])[:200], "did": "to the DM", "why": f"unasked; {guard}"})
            self._roll_dm([item], f"unasked, but {guard}")
            return
        fact = RD.fact_line(item[1], f)
        self._gate_note(fact)                           # the DM's digest: a fact, never a turn
        now, key = time.time(), str(f.get("user_id") or r["pc"])
        posted = False
        if f.get("user_id") and now - self.roll_posted.get(key, 0) >= RD.UNASKED_POST_SECONDS:
            self.roll_posted[key] = now
            u = B.hand_user(f["user_id"])
            B.CHORES.add(self.mode, "post", {"text": RD.unasked_help(self._roll_name(f)), "to": u.get("name") or "",
                                           "whisper": [f["user_id"]]}, why="a roll the DM didn't ask for")
            posted = True
        self._roll_count("unasked")
        B.log(f"roll desk ({self.mode}): an unasked roll ({fact}); " + ("Table help told the player" if posted else
                                                                    "only noted for the digest"))
        RD.log_line(B.ROLL_LOG, {"mode": self.mode, "roll": str(item[1])[:200], "did": "unasked: no DM turn",
                               "posted": posted, "fact": fact})

    def _roll_flush(self, why):
        """Every test still waiting for its rollers goes on now (a typed line, the DM's next reply)."""
        with self.lock:
            due = [t for t in self.roll_tests if t["first"] is not None and t["by"] is None]
        for t in due:
            self._roll_release(t, why)
        self._ask_flush(why)

    def _roll_waiting(self):
        return any(t["first"] is not None and t["by"] is None for t in self.roll_tests)

    def _held(self):
        """Lines or rolls are held: a hold for typing (gather.py), or a test waiting for its rollers."""
        return self.gather.open() or self._roll_waiting() or self._ask_waiting()

    def _roll_tick(self, now):
        """Twice a second (tick): a test that has waited wait_seconds goes on with the results it has."""
        self._ask_tick(now)
        if not self._roll_waiting():
            return
        try:
            wait = self.roll_cfg()["wait"]
            with self.lock:
                due = [t for t in self.roll_tests if t["first"] is not None and t["by"] is None and now - t["first"] >= wait]
            for t in due:
                self._roll_release(t, f"waited {wait:g} s")
        except Exception as e:
            B.log(f"roll desk ({self.mode}): wait check error: {e!r}")

    def _roll_wait_view(self):
        """GET /state's "waiting" while a test waits for its rollers: {for: [PCs], since, line, rolls: true}."""
        with self.lock:
            t = next((t for t in self.roll_tests if t["first"] is not None and t["by"] is None), None)
            if t is None:
                return None
            f = t["results"][t["order"][-1]][1] if t["order"] else {}
            names = [n.title() for n in self._roll_left(t, f)]
            since = t["first"]
        who = names[0] if len(names) == 1 else " and ".join(names) if len(names) == 2 else "the others"
        return {"for": names, "since": since, "line": f"waiting for {who} to roll", "rolls": True}

    def roll_view(self):
        """GET /rolldesk's part for this mode: the switch, the open tests, what waits for the DM's next prompt."""
        with self.lock:
            tests = [{"line": t["line"], "skill": t["skill"], "names": t["names"], "everyone": t["everyone"],
                      "brief": bool(t["brief"]), "rolled": list(t["order"]), "by": t["by"],
                      "waiting": round(time.time() - t["first"], 1) if t["first"] is not None else None}
                     for t in self.roll_tests]
            told, parked = len(self.roll_told), len(self.roll_parked)
            telling = bool(self.busy and self.turn_kind in ("rolldesk",) + B.DESK_KINDS)
            ql = self.quiet_list
            quiet = {"pushes": len(ql["pushes"]), "used": list(ql["used"])} if ql else None
        return {"cfg": self.roll_cfg(), "on": self.roll_desk_on(), "tests": tests, "told_waiting": told,
                "parked": parked, "telling": telling, "counts": dict(self.roll_counts), "quiet_list": quiet,
                "said_for": self.state.get("roll_said_for") if isinstance(getattr(self, "state", None), dict) else None}

    def _roll_tell(self, p):
        """One telling on the worker (brief section 4): a turn of its own like any other, so it never lands inside a DM
        reply. A hand-back, a telling code refuses, a timeout, an error, a dead process or the hourly cap: every result
        of the test goes to the DM now, with one line saying nothing was told."""
        c = B.cfg()
        rolls = p["rolls"]
        if self.desk is not None or self.desk_pending is not None or not self.roll_desk_on():
            return self._roll_failed(p, "the desk is off now, or a fight started")
        rc = self.roll_cfg()
        names = [r["name"] for r in rolls]
        with self.lock:
            hist = list(self.state["history"])
        with self.ev_lock:
            evs = list(self.events)                     # read, not taken: the DM's next prompt still gets them
        party = self._roll_pcs()
        try:
            seen = RD.desk_events(evs, party)           # no hidden token, GM-only door, offstage clock or NPC's Wounds
            digest = W.render_digest(seen, c["digest_max_lines"]) if seen else ""
        except Exception:
            digest = ""
        views = SC.table_views(B.TABLE.get("views"), self.mode, B.TABLE.get("mode"), names)
        prompt = RD.tell_prompt(p["line"], [{"name": r["name"], "text": str(r["item"][1]), "lines": r["lines"]}
                                            for r in rolls], RD.exchanges_text(hist), digest, views, reroll=p.get("reroll"),
                                silent=p.get("silent") or (), before=p.get("before") or (),
                                tutorial=B.tutorial_desk_line(RD.TUTORIAL_LINE) if self.mode == "tutorial" else "")
        self.turn_who = names                      # for the MAGI board: set first, so it never shows the last one's
        self._begin_turn("rolldesk", None)
        how, out, ms, rec, ans = "bad", "no answer", 0, {}, None
        try:
            if not B.ROLL_DESK.slot():
                out = "the desk's hourly cap"
            else:
                ans, ms, err, rec = B.ROLL_DESK.ask(prompt, rc["timeout"])
                several = bool(p.get("silent") or p.get("before"))     # the test named PCs not told here
                how, out = ("bad", err) if err else RD.read_answer(ans, names, p["private"], party, several)
            if how == "tell":
                self.opening_hold()
                self.scene_asked = None                 # a telling never answers "set the scene first" (scene.py)
                out = self._desk_deliver(out, "roll")
                how, out = ("tell", out) if out else ("bad", RD.NOTHING_LEFT)
            if how == "tell":
                with self.lock:
                    self.roll_told.append(RD.told_entry([str(r["item"][1]) for r in rolls], out))
                self.turn_outcome = "spoke"
                self._after_reply()
        except Exception as e:
            how, out = "bad", f"error: {e!r}"[:200]
            B.log(f"roll desk ({self.mode}) error: {e!r}")
        since = round(time.time() - min(r["t"] for r in rolls), 2)
        U.log_line(B.USAGE_LOG, {"mode": self.mode, "kind": "roll:tell" if how == "tell" else "roll:back", **(rec or {}),
                               "did": how, "rolls": len(rolls), "since_roll": since,
                               **({} if how == "tell" else {"failed": out})})
        RD.log_line(B.ROLL_LOG, {"mode": self.mode, "test": p["line"], "rolls": [str(r["item"][1])[:200] for r in rolls],
                               "sent": [[lab for lab, _ in r["lines"]] for r in rolls], "answer": str(ans or "")[:1500],
                               "did": "told" if how == "tell" else f"to the DM ({how}: {out})", "ms": ms,
                               "since_roll": since, "tokens": (rec or {}).get("ctx"), "reroll": bool(p.get("reroll")),
                               "prompt": prompt[:8000]})
        self._roll_count("told" if how == "tell" else "back")
        if how != "tell":
            self._roll_mark(p, "dm")                # a roll parked during the telling then goes to the DM too
        self._end_turn("rolldesk", c)
        if how != "tell":
            self._roll_failed(p, f"{'handed back' if how == 'back' else 'not told'}: {out}")

    def _roll_pcs(self):
        """Every PC name the bridge knows: the logins' (hand.js) and the "In view" blocks' (watch.js: a PC whose player
        has no login too), so code refuses a voice tag for any of them and the desk hears of no NPC's Wounds."""
        views = B.TABLE.get("views")
        return self._pc_names() + ([str(k) for k in views] if isinstance(views, dict) else [])

    def _roll_mark(self, p, by):
        with self.lock:
            t = next((t for t in self.roll_tests + self.roll_old if t["id"] == p["test"]), None)
            if t is not None:
                t["by"] = by

    def _roll_failed(self, p, why):
        """The desk told nothing: the DM gets every result of the test in one turn, now, with one line saying so (not
        when a fight desk takes the rolls: its prompts never carry the DM's prefix)."""
        self._roll_mark(p, "dm")
        items = [r["item"] for r in p["rolls"]]
        B.log(f"roll desk ({self.mode}): {why}; {len(items)} roll(s) to the DM")
        if self.desk is None and self.desk_pending is None:
            self.prefix.append(RD.NOTHING_TOLD)
        if len(items) == 1:
            self._one(items[0])
        else:
            self._together_turn(items, None)
