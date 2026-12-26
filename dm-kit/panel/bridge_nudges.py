"""The roll desk's other two jobs: a quiet table, and a watch that goes off.

A part of bridge.py, which holds the map and the rules of the parts.
"""
import threading, time
import roll_desk as RD
import scene as SC
import table_hand as TH
import usage as U
import watch as W

import bridge as B


class NudgesPart:
    """Methods of bridge.DM. The roll desk's other two jobs: a quiet table, and a watch that goes off."""

    def nudge_desk_on(self):
        """Build 2: the desk writes this mode's quiet nudge (its "nudges" switch on "haiku")."""
        return B.ROLL_DESK is not None and B.roll_ok() and self.roll_cfg()["nudges"] == "haiku"

    def watch_desk_on(self):
        """Build 2: the desk tells this mode's tripped watches (its "watches" switch on "haiku")."""
        return B.ROLL_DESK is not None and B.roll_ok() and self.roll_cfg()["watches"] == "haiku"

    # ---------- the roll desk, Build 2: quiet nudges and tripped watches (brief sections 8 to 10) ----------
    def _quiet_reply(self, raw):
        """The DM's reply is in: its [if quiet] list replaces the one kept (a new block, a new list); a fight it starts
        drops it."""
        try:
            _, pushes = RD.take_quiet(raw)
            if RD.COMBAT_START.search(raw or ""):
                self._quiet_drop("a fight started")
            elif pushes:
                with self.lock:
                    self.quiet_list = {"pushes": pushes, "used": [], "t": time.time()}
                B.log(f"roll desk ({self.mode}): an [if quiet] list of {len(pushes)} push(es) kept")
        except Exception as e:
            B.log(f"roll desk ({self.mode}): the [if quiet] list not read: {e!r}")

    def _quiet_drop(self, why):
        with self.lock:
            had, self.quiet_list = self.quiet_list, None
        if had:
            B.log(f"roll desk ({self.mode}): the [if quiet] list dropped ({why})")

    def _desk_text(self, out, job):
        """A nudge's or a watch's words reach the table as a telling does: the same _deliver, history and voice. -> the
        words as they were shown, "" when the Rule Zero check left nothing of them."""
        self.opening_hold()
        self.scene_asked = None
        out = self._desk_deliver(out, job)
        if out:
            self.turn_outcome = "spoke"
            self._after_reply()
        return out

    def _nudge_tell(self, p):
        """The quiet table's nudge on the worker (decision 5): one desk call in place of the table hand's check and the
        DM's turn. QUIET: no turn. ASK or PUSH, checked by code: told to the table. DM: today's nudge prompt to the DM.
        Anything else, no answer, the desk off: today's path (the table hand's check, then the DM)."""
        c = B.cfg()
        if self.sched.last_activity > p["t"] or not self.inbox.empty():
            B._append(B.ALERT_LOG, f"{self.mode}: quiet-table nudge (desk): no turn: the table woke meanwhile")
            return
        if not self.nudge_desk_on() or self.desk is not None or self.desk_pending is not None or self._fight_on():
            return self._nudge_today(p, "the desk is off now, or a fight is on")
        rc = self.roll_cfg()
        with self.lock:
            hist = list(self.state["history"])
            ql = self.quiet_list
            pushes, used = (list(ql["pushes"]), list(ql["used"])) if ql else ([], [])
        held = self._held_chat()
        present = self._pc_names()
        counts = RD.spotlight(hist, present)
        pub = TH.public_entries(hist)
        asked = TH.last_question(pub[-1]["text"]) if pub and pub[-1]["role"] == "dm" else None
        free = [i + 1 for i in range(len(pushes)) if i + 1 not in used]
        if not counts and not free:
            return self._nudge_today(p, "nobody to ask and no push left", direct=True)
        waiting = RD.unanswered(hist, getattr(self, "nudge_last", None))
        mins = max(p.get("minutes") or c["quiet_minutes"], W.minutes(self.sched.silence(time.time())))
        prompt = RD.nudge_prompt(mins, RD.exchanges_text(hist, RD.NUDGE_EXCHANGES),
                                 held, counts, asked, pushes, used, waiting)
        self._begin_turn("nudgedesk", None)
        how, out, ms, rec, ans, v, to = "bad", "no answer", 0, {}, None, None, None
        try:
            if not B.ROLL_DESK.slot():
                out = "the desk's hourly cap"
            else:
                ans, ms, err, rec = B.ROLL_DESK.ask(prompt, rc["timeout"])
                v = None if err else RD.parse_nudge(ans)
                if err:
                    out = err
                elif v is None:
                    out = "off the menu"
                elif v["do"] in ("quiet", "dm"):
                    how, out = v["do"], v["do"].upper()
                else:
                    why, text, to = RD.check_nudge(v, present, pushes, used, self._roll_pcs(), waiting)
                    if why:
                        out = why
                    elif self.sched.last_activity > p["t"] or not self.inbox.empty():
                        how, out = "woke", "the table woke meanwhile"
                    else:
                        how, out = "tell", text
            if how == "tell":
                out = self._desk_text(out, "nudge")
                how, out = ("tell", out) if out else ("bad", RD.NOTHING_LEFT)
            if how == "tell":
                if v["do"] == "push":
                    with self.lock:
                        if self.quiet_list is not None and self.quiet_list.get("pushes") == pushes:
                            self.quiet_list["used"].append(v["n"])
                    what = f"used your quiet push {v['n']} ({pushes[v['n'] - 1]})"
                else:
                    what = f"asked {to} a question"
                self.nudge_last = {"pc": to, "t": time.time()}  # not asked again until they answer
                entry = dict(RD.told_entry([f"The table had gone quiet for {mins:g} "
                                            f"minutes: the desk {what}."], out), job="nudge")
                with self.lock:
                    self.roll_told.append(entry)
        except Exception as e:
            how, out = "bad", f"error: {e!r}"[:200]
            B.log(f"roll desk ({self.mode}) nudge error: {e!r}")
        U.log_line(B.USAGE_LOG, {"mode": self.mode, "kind": "roll:nudge", **(rec or {}), "did": how,
                               **({} if how in ("tell", "quiet") else {"failed": out})})
        RD.log_line(B.ROLL_LOG, {"mode": self.mode, "job": "nudge", "answer": str(ans or "")[:1500], "did": how,
                               "why": out if how != "tell" else None, "to": to, "ms": ms,
                               "tokens": (rec or {}).get("ctx"), "prompt": prompt[:8000]})
        self._roll_count(f"nudge_{how}")
        if how == "quiet":
            self.sched.last_turn = p["prev"]            # no turn was sent: alerts aren't held back by one
        self._end_turn("nudgedesk", c)
        if how == "quiet":
            self.sched.look_again(time.time())          # and it is looked at again (#142)
        B._append(B.ALERT_LOG, f"{self.mode}: quiet-table nudge (desk): {how} ({str(out)[:120]})")
        if how == "dm":
            self.inbox.put(("quiet", ""))               # the DM gets today's nudge prompt and decides
        elif how == "bad":
            self._nudge_today(p, out)

    def nudge_now(self):
        """The PC test's quiet timer (POST /rolldesk {mode, nudge: true}): the lull's nudge goes now, the way tick sends
        it: "desk" (the roll desk), "hand" (the table hand's check) or "dm" (a silent fight's, and no desk or hand)."""
        now, c = time.time(), B.cfg()
        prev = self.sched.last_turn
        told = self._silence_nudge(now)
        self.sched.fired("quiet", now)
        if told:
            self.inbox.put(("quiet", told))
            return "dm"
        p = {"t": now, "prev": prev, "minutes": c["quiet_minutes"]}
        if self.nudge_desk_on():
            self.inbox.put(("nudgedesk", p))
            return "desk"
        self._nudge_today(p, "the PC test's nudge, the desk off")
        return "hand" if self.quiet_checking else "dm"

    def _nudge_today(self, p, why, direct=False):
        """Today's path for a lull the desk did not take: the table hand's quiet check, else (or direct) the DM."""
        B.log(f"roll desk ({self.mode}): the nudge goes today's way ({why})")
        if self.sched.last_activity > p["t"] or not self.inbox.empty() or self._held():
            return
        if not direct and B.HAND is not None and B.HAND.wants("quiet") and not self.quiet_checking:
            self.quiet_checking = True
            threading.Thread(target=self.quiet_check, args=(p["t"], B.cfg(), p["prev"]), daemon=True).start()
        else:
            self.inbox.put(("quiet", ""))

    def _watch_take(self, now):
        """An alert turn is due (tick): when the desk may tell every alert pending (decision 6), they are taken off the
        list and the desk tells them on the worker; True then. A PC at 0 Wounds, a "mine" watch, a thin note, an alert
        with no watch behind it: False, and the whole bundle is the DM's alert turn as today."""
        if not self.watch_desk_on():
            return False
        pend = self.sched.peek()
        why = RD.watch_route([it for _, it in pend])
        if why:
            B.log(f"roll desk ({self.mode}): the alert goes to the DM ({why})")
            RD.log_line(B.ROLL_LOG, {"mode": self.mode, "job": "watch", "alerts": [l for l, _ in pend],
                                   "did": "to the DM", "why": why})
            self._roll_count("watch_dm")
            return False
        self.sched.fired("alert", now)
        lines = self.sched.take()
        self.inbox.put(("watchdesk", {"t": now, "lines": lines, "items": [it for _, it in pend]}))
        return True

    def _watch_tell(self, p):
        """The desk tells a tripped watch from its note, on the worker: the moment, or nothing ("> (quiet)"). A hand-back,
        a telling code refuses, no answer, the cap: the alerts go back to the DM as today's alert turn, with one line
        saying nothing was told."""
        c = B.cfg()
        items = p["items"]
        how, out, ms, rec, ans, prompt = "bad", "no answer", 0, {}, None, ""
        if not self.watch_desk_on() or self.desk is not None or self.desk_pending is not None:
            out = "the desk is off now, or a fight started"
        else:
            rc = self.roll_cfg()
            with self.lock:
                hist = list(self.state["history"])
            with self.ev_lock:
                evs = list(self.events)
            party = self._roll_pcs()
            try:
                seen = RD.desk_events(evs, party)
                digest = W.render_digest(seen, c["digest_max_lines"]) if seen else ""
            except Exception:
                digest = ""
            who = list(dict.fromkeys(str(it["pc"]) for it in items if it.get("pc")))
            views = SC.table_views(B.TABLE.get("views"), self.mode, B.TABLE.get("mode"), who) if who else []
            prompt = RD.watch_prompt(items, RD.exchanges_text(hist), digest, views)
            self._begin_turn("watchdesk", None)
            try:
                if not B.ROLL_DESK.slot():
                    out = "the desk's hourly cap"
                else:
                    ans, ms, err, rec = B.ROLL_DESK.ask(prompt, rc["timeout"])
                    how, out = ("bad", err) if err else RD.read_watch(ans, party)
                if how == "tell":
                    out = self._desk_text(out, "watch")
                    how, out = ("tell", out) if out else ("bad", RD.NOTHING_LEFT)
                if how in ("tell", "quiet"):
                    entry = dict(RD.told_entry(p["lines"], out if how == "tell" else ""), job="watch")
                    with self.lock:
                        self.roll_told.append(entry)
            except Exception as e:
                how, out = "bad", f"error: {e!r}"[:200]
                B.log(f"roll desk ({self.mode}) watch error: {e!r}")
            self._end_turn("watchdesk", c)
        U.log_line(B.USAGE_LOG, {"mode": self.mode, "kind": "roll:watch", **(rec or {}), "did": how,
                               **({} if how in ("tell", "quiet") else {"failed": out})})
        RD.log_line(B.ROLL_LOG, {"mode": self.mode, "job": "watch", "alerts": p["lines"], "answer": str(ans or "")[:1500],
                               "did": "told" if how == "tell" else how if how == "quiet" else f"to the DM ({how}: {out})",
                               "ms": ms, "tokens": (rec or {}).get("ctx"), "prompt": prompt[:8000]})
        self._roll_count(f"watch_{how}")
        B._append(B.ALERT_LOG, f"{self.mode}: alert (desk): {' | '.join(p['lines'])} -> {how}")
        if how not in ("tell", "quiet"):
            B.log(f"roll desk ({self.mode}): the watch goes to the DM ({how}: {out})")
            self.sched.add(p["lines"], time.time(), items=items)
            if self.desk is None and self.desk_pending is None:
                self.prefix.append(RD.NOTHING_TOLD_ALERT)
                self._one(("alert", ""))            # today's alert turn, now (the fight desk's: held for the DM)
