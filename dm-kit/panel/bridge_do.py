"""What a reply asks code to do: `> Do:` lines, XP awards (awards.py), notes and world cards (notes.py).

A part of bridge.py, which holds the map and the rules of the parts.
"""
import json, os, threading, time
import awards as AW
import blows as BL
import do_lines as DL
import notes as NT
import practice_votes as PV
import refresh as RF
import watch as W

import bridge as B


def _told_off(fails):
    """A failure that tells the DM Do lines are switched off."""
    return any(DL.OFF in str(i.get("result") or "") for i in fails or [])


def do_cfg(mode):
    """do-config.json for this mode, with the PC test's own switch (POST /do {set}) while it lasts."""
    c = DL.load_config(B.DO_CONFIG)
    h = B.DO_HOLD.get("tutorial" if mode == "tutorial" else "campaign")
    if h and time.time() < h[1]:
        c.update(h[0])
    return c


def do_count(mode, what, n=1):
    st = B.DO_STATS.setdefault(mode, {"lines": 0, "ok": 0, "fact": 0, "failed": 0, "refused": 0, "fix_turns": 0,
                                    "state_blocks": 0, "last": [], "last_failure": None})
    st[what] = st.get(what, 0) + n
    return st


def do_record(mode, items):
    """GET /do's counts and last results."""
    st = B.do_count(mode, "lines", len(items))
    for it in items:
        o = DL.outcome(it["result"])
        st[o] = st.get(o, 0) + 1
        rec = {"at": time.strftime("%H:%M:%S"), "line": it["text"], "result": it["result"]}
        st["last"] = (st["last"] + [rec])[-10:]
        if o in ("failed", "refused"):
            st["last_failure"] = rec


def do_hold(mode, setting, seconds):
    """POST /do {mode, set: {lines?, state?: on | off}, seconds} (the PC test): those switches for that long, whatever
    do-config.json says; seconds 0 lets go. Never written to a file."""
    m = "tutorial" if mode == "tutorial" else "campaign"
    def bad(k, v):
        if k in DL.GATES:
            return str(v).lower() not in ("ask", "now")
        return k not in DL.SWITCHES or str(v).lower() not in ("on", "off")
    if not isinstance(setting, dict) or not setting or any(bad(k, v) for k, v in setting.items()):
        return {"ok": False, "why": 'set is {"lines": "on" | "off", "state": "on" | "off", "awards" | "sandbox_awards": '
                                   '"ask" | "now"}'}
    try:
        n = max(0.0, min(3600.0, float(seconds)))
    except (TypeError, ValueError):
        return {"ok": False, "why": "seconds is a number"}
    if n:
        B.DO_HOLD[m] = ({k: str(v).lower() for k, v in setting.items()}, time.time() + n)
    else:
        B.DO_HOLD.pop(m, None)
    B.log(f"do lines ({m}): {json.dumps(setting)} for {round(n)} s (PC test)" if n else f"do lines ({m}): the test's switch is lifted")
    return {"ok": True, "mode": m, "set": B.do_cfg(m), "seconds": round(n)}


def do_status(mode=None):
    """GET /do: the switches per mode (with the test's own), the counts and the last results since the bridge started."""
    now = time.time()
    return {"switches": {m: B.do_cfg(m) for m in ("campaign", "tutorial")},
            "held": {m: {"set": h[0], "seconds": round(h[1] - now)} for m, h in B.DO_HOLD.items() if now < h[1]},
            "registry": sorted(f"{mac} {act}" for mac, acts in (DL.load_registry().get("macros") or {}).items() for act in acts),
            "stats": B.DO_STATS, "log": B.DO_LOG}


class DoPart:
    """Methods of bridge.DM. What a reply asks code to do: `> Do:` lines, XP awards (awards.py), notes and world cards (notes.py)."""

    # ---------- Do lines (do_lines.py, brief project-files/briefs/do-lines.md, issue #56) ----------
    def _take_do(self, text):
        """Cut the "> Do:" lines out of a piece of the reply (first, before whispers and the rest) and send them to run
        as one chore. A handover or start-up turn's lines never run: nothing in those turns touches the table."""
        try:
            rest, lines = DL.take(text)
        except Exception as e:
            B.log(f"do lines ({self.mode}): not read: {e!r}")
            return text
        try:                                           # #88: a reply's fight lines are played in
            if self.turn_kind not in RF.KINDS:         # the order written by the fight engine, the Moves among its
                orders = BL.orders(text)               # attacks too (whatever the blows switch says)
                if orders:
                    self.turn_orders = (self.turn_orders or []) + orders
                    lines = BL.keep_do(lines, orders)
                    if not lines:
                        return rest
        except Exception as e:
            B.log(f"blows ({self.mode}): the reply's order was not read: {e!r}")
        if not lines:
            return text
        if self.turn_kind in RF.KINDS:
            B.log(f"do lines ({self.mode}): {len(lines)} line(s) in a {self.turn_kind} turn, cut and not run")
            return rest
        if not lines:
            return rest
        if any(DL.STATE_LINE.match(x) for x in lines):
            with self.lock:
                self.turn_do_seq = self.turn_seq       # this reply's > Combat: and > Attack: lines wait for these (#24)
        try:
            self.run_lines(lines, by="desk" if self.turn_desk is not None else "dm", kind=self.turn_kind)
        except Exception as e:
            B.log(f"do lines ({self.mode}): not run: {e!r}")
        return rest

    def run_lines(self, lines, by="dm", kind=None, wait=False):
        """Run the Do lines of one piece of text, in order, as one "do" chore. kind: the turn that wrote them ("test":
        POST /do, whose results go back to the caller only). wait: run here and return the results [{n, text,
        result}], else on a thread of its own (it may wait for hand.js) and return None."""
        dc = B.do_cfg(self.mode)
        reg = DL.load_registry()
        items = []
        for n, line in enumerate(lines, 1):
            it = {"n": n, "text": DL.line_text(line), "why": None}
            if dc["lines"] == "off":
                it.update(result="failed: " + DL.OFF, why="off")
            else:
                p = DL.parse(line, reg, mode=self.mode)
                if "error" in p:
                    it["result"] = ("refused: " if p.get("refused") else "failed: ") + p["error"]
                elif AW.hold_kind(p) and AW.gate(dc, self.mode) == "ask":
                    it["result"] = self._hold_award(p, by)        # XP by the book (#97): on Dustin's card, not run
                else:
                    it["line"] = p
            items.append(it)
        with self.lock:
            seq = self.turn_seq
        job = {"items": items, "by": by, "kind": kind, "seq": seq, "wait": DL.job_wait(dc["wait_seconds"], items)}
        if wait:
            return self._do_job(job)
        threading.Thread(target=self._do_job, args=(job,), daemon=True).start()
        return None

    # ---------- XP by the book (awards.py, issue #97) ----------
    def _hold_award(self, p, by):
        """A held xp line (or Fate or Resilience rise) joins the open proposal on Dustin's card: its result."""
        pc, kind, amount, reason = AW.row_of(p)
        how, row = B.awards_book(self.mode).add(pc, kind, amount, reason, by=by)
        B._append(B.AWARDS_LOG, f"{self.mode}: {how} {AW.show(row)} by {by}")
        B.log(f"awards ({self.mode}): {how} {AW.show(row)} (held for Dustin's card)")
        return AW.HELD

    def _xp_unwritten(self, kind):
        """The turn that ends told the table its XP is with Dustin, and no xp line of this night was ever written: that goes the
        way of a failed line (a fix turn). Never of a fix turn itself. -> [item]"""
        dc = B.do_cfg(self.mode)
        if kind == "fix" or kind in RF.KINDS or dc["lines"] == "off" or AW.gate(dc, self.mode) != "ask":
            return []
        said = AW.says_waiting("\n".join(self.turn_text or []))
        if not said or not B.awards_book(self.mode).none_since(float(dc["session_gap_hours"])):
            return []
        B._append(B.AWARDS_LOG, f"{self.mode}: the DM said the XP is with Dustin and wrote no line: it is asked to")
        return [{"n": 1, "text": "> Do: xp", "result": AW.UNWRITTEN, "why": None, "said": said}]

    def _awards_block(self, now=None):
        """What this prompt carries about XP (an "ask" mode only): what Dustin approved while no session was live,
        and at a session's start or a new conversation's, the proposal still waiting or a session with none."""
        if AW.gate(B.do_cfg(self.mode), self.mode) != "ask":
            return ""
        now = time.time() if now is None else now
        book = B.awards_book(self.mode)
        parts = []
        if self.mode == "tutorial":                 # the sandbox's own rule says XP goes on at once: not tonight
            parts.append(AW.SANDBOX_ASK)
        told = book.take_told()
        if told:
            parts.append(told)
        with self.lock:
            last = self.state.get("last_turn_end")
            new_conv = not self.state.get("session_id")
        gap = bool(last and now - float(last) > float(B.do_cfg(self.mode)["session_gap_hours"]) * 3600)
        if gap or new_conv:
            if gap:
                book.mark_session(time.strftime("%Y-%m-%d %H:%M", time.localtime(now)))
            if book.is_open():
                parts.append(AW.waiting_line(book.view()))
            elif gap:
                miss = book.missing_for(last)
                if miss:
                    parts.append(AW.missing_line(miss))
        if parts:
            B.log(f"awards ({self.mode}): the prompt carries " + " | ".join(x[:80] for x in parts))
        return "\n".join(parts)

    def awards_op(self, data):
        """POST /awards: {op: "view"} the card's rows; {op: "approve", rev, rows: [{id, amount?, struck?}], user_id, user}
        from the game's owner on the PC itself (owners.py); {op: "later"} only logs. The kept rows run as Do lines, one chore."""
        op = str(data.get("op") or "view")
        book = B.awards_book(self.mode)
        if op == "view":
            return {"ok": True, "gate": AW.gate(B.do_cfg(self.mode), self.mode), **book.view()}
        if op == "later":
            B._append(B.AWARDS_LOG, f"{self.mode}: Later, by {data.get('user')}")
            return {"ok": True}
        if op == "aside":                           # the PC test's clean-up: the sandbox's proposal moved aside, kept
            if self.mode != "tutorial":
                return {"ok": False, "error": "only the sandbox's proposal is moved aside"}
            with B.AWARDS_LOCK:
                src = B.awards_path(self.mode)
                dst = src.replace(".json", time.strftime(".aside-%Y%m%d-%H%M%S.json"))
                try:
                    os.replace(src, dst)
                except OSError:
                    dst = None
                B.AWARDS.pop("tutorial", None)
            return {"ok": True, "moved_to": dst}
        if op != "approve":
            return {"ok": False, "error": f"no such awards op: {op!r}"}
        no = AW.approver_refused(data, *B.who_asks(data))
        if no:
            B._append(B.AWARDS_LOG, f"{self.mode}: approval refused ({no})")
            return {"ok": False, "error": no}
        try:
            rev = int(data.get("rev"))
        except (TypeError, ValueError):
            return {"ok": False, "error": "rev is the card's revision"}
        with B.AWARDS_LOCK:
            plan = book.plan(rev, data.get("rows") if isinstance(data.get("rows"), list) else [])
            if "error" in plan:
                return {"ok": False, **plan, **book.view()}
            results = []
            if plan["run"]:
                lines = [AW.line_for(r, n) for r, n in plan["run"]]
                items = []
                reg = DL.load_registry()
                for i, ln in enumerate(lines, 1):
                    p = DL.parse(ln, reg, mode=self.mode)
                    it = {"n": i, "text": DL.line_text(ln), "why": None}
                    if "error" in p:
                        it["result"] = "failed: " + p["error"]
                    else:
                        p["args"]["award"] = True          # do.js: an approved award, not the tripwire's business
                        it["line"] = p
                    items.append(it)
                with self.lock:
                    seq = self.turn_seq
                job = {"items": items, "by": "awards", "kind": "test", "seq": seq,
                       "wait": DL.job_wait(B.do_cfg(self.mode)["wait_seconds"], items)}
                results = [r["result"] for r in self._do_job(job)]
            line, failed = book.settle(plan, results, who=str(data.get("user") or "Dustin"))
        B._append(B.AWARDS_LOG, f"{self.mode}: approved by {data.get('user')}: "
                            f"{json.dumps(book.d['history'][-1])}")
        if line and not data.get("test"):          # the PC test reads the line from the answer: no DM turn
            self._award_told(line)
        return {"ok": True, "failed": [{"id": r["id"], "why": w} for r, w in failed], "line": line, **book.view()}

    def _award_told(self, line):
        """The DM hears what Dustin approved: a turn of its own with a session live, else on its next prompt."""
        with self.lock:
            last = self.state.get("last_turn_end")
            live = bool(self.state.get("session_id") and last
                        and time.time() - float(last) < float(B.do_cfg(self.mode)["session_gap_hours"]) * 3600)
        if live:
            self.gather.then(("raw", line), "XP approved", time.time())
            B.log(f"awards ({self.mode}): the DM hears the approval now")
        else:
            B.awards_book(self.mode).keep_told(line)
            B.log(f"awards ({self.mode}): the approval waits for the DM's next prompt")

    def _do_blocked(self):
        """Why no change can reach the table for this mode now ("elsewhere", "unreachable"), or None."""
        if B.TABLE.get("mode") and B.TABLE["mode"] != self.mode:
            return "elsewhere"
        st = B.HAND_STATE.get(self.mode) or {}
        if time.time() - float(st.get("t") or 0) < B.HAND_STATE_SECONDS:
            return None                              # hand.js reported this mode's map lately: it runs the chores
        return "elsewhere" if B.hand_alive() else "unreachable"

    def _do_job(self, job):
        """The chore for a job's lines and its results, the log, then where the failures go (_do_route)."""
        items, t0 = job["items"], time.time()
        todo = [it for it in items if "line" in it]
        if todo:
            why = self._do_blocked()
            if why is None:
                lines = [dict(it["line"], n=it["n"], text=it["text"]) for it in todo]
                ch = B.CHORES.add(self.mode, "do", {"lines": lines, "by": job["by"], "seq": job["seq"]},
                                why=f"{len(lines)} Do line(s)")
                ans, miss = B.CHORES.wait_answer(ch["id"], job["wait"], alive=B.hand_alive)
                res = DL.results_of(ans, len(todo)) if ans is not None else None
                if res is not None:
                    for it, r in zip(todo, res):
                        it["result"] = r
                elif ans is not None:
                    for it in todo:
                        it["result"] = "failed: the table's window answered something else (" + " ".join(ans.split())[:160] + ")"
                else:
                    why = "unreachable" if miss == "not taken" else "no answer"
            if why is not None:
                for it in todo:
                    it.update(result="failed: " + B.DO_WHY[why].format(s=int(job["wait"])),
                              why=why if why in DL.UNFIXABLE else None)
        for it in todo:                              # meet: code sets the card lines its answer names (notes.py)
            ln = it.get("line") or {}
            if ln.get("action") == "meet" and ln.get("macro") == "Scene Maker" and DL.outcome(it["result"]) == "fact":
                said = self._meet_card(it["result"])
                if said:
                    it["result"] = "ok: " + said
        ms = int((time.time() - t0) * 1000)
        for it in items:
            DL.log_line(B.DO_LOG, {"mode": self.mode, "by": job["by"], "turn": job["kind"], "line": it["text"],
                                 "form": (it.get("line") or {}).get("form"), "result": it["result"], "ms": ms})
        B.do_record(self.mode, items)
        if job["kind"] != "test":
            self._do_route(job)
        return [{k: it[k] for k in ("n", "text", "result")} for it in items]

    # ---------- notes for the records (notes.py, do-lines Build 2) ----------
    def _note_paths(self):
        if self.mode == "tutorial":
            return NT.Paths(B.SANDBOX_NPC_DIR, B.SANDBOX_LOG, B.SANDBOX_HANDOUT_DIR, sandbox=True,
                            world=B.world_folder("tutorial"), scenes=B.scene_folder("tutorial"))
        return NT.Paths(B.NPC_DIR, B.CAMPAIGN_LOG, B.HANDOUT_DIR, world=B.world_folder("campaign"), scenes=B.scene_folder("campaign"))

    def _take_notes(self, text):
        """Cut the [note], [card] and [handout] blocks out of a piece of the reply (first of all, so a Do line written
        in one never runs) and file them at once. A failure goes the way of a failed Do line (_do_route)."""
        try:
            rest, blocks = NT.take(text)
        except Exception as e:
            B.log(f"notes ({self.mode}): not read: {e!r}")
            return text
        if blocks and self.turn_kind in RF.KINDS:
            B.log(f"notes ({self.mode}): {len(blocks)} block(s) in a {self.turn_kind} turn, cut and not filed")
        elif blocks:
            try:
                self.run_notes(blocks, by="desk" if self.turn_desk is not None else "dm", kind=self.turn_kind)
            except Exception as e:
                B.log(f"notes ({self.mode}): not filed: {e!r}")
        return rest

    def run_notes(self, blocks, by="dm", kind=None):
        """File blocks (notes.take's) in order: [{n, text, result}]. kind "test" (POST /do): the results go back to
        the caller only."""
        paths, on = self._note_paths(), NT.switched_on(B.DO_CONFIG)
        game_date = (B.TABLE.get("dates") or {}).get(self.mode)
        items = []
        night = self._night()
        for n, b in enumerate(blocks, 1):
            r = NT.file_block(b, paths, game_date=game_date, on=on, night=night)
            if r == "ok" and b["kind"] == "note" and b["target"].strip().lower() == "scene" and kind != "test":
                self.scene_watch.summary()           # the scene's summary is in (#114)
                with self.lock:
                    self.turn_scenes += 1
            if (r == "ok" and b["kind"] == "note" and b["target"].strip().lower() == "ruling" and by != "code" and kind != "test"
                    and self.mode == "tutorial" and B.practice_on()):      # a practice run's record of a ruling with no vote (#113)
                B.PRACTICE.entry({"role": "mark", "text": f"{PV.NOTED} {b['body']}", "t": time.time()})
            items.append({"n": n, "text": b["text"], "result": r, "why": None if on else "notes off"})
            DL.log_line(B.DO_LOG, {"mode": self.mode, "by": by, "turn": kind, "line": b["text"], "form": b["kind"],
                                 "result": r, "ms": 0})
        B.log(f"notes ({self.mode}): " + " | ".join(f"{i['text']} -> {i['result']}" for i in items)[:600])
        B.do_record(self.mode, items)
        if kind != "test":
            with self.lock:
                seq = self.turn_seq
            self._do_route({"items": items, "by": by, "kind": kind, "seq": seq})
        return [{k: it[k] for k in ("n", "text", "result")} for it in items]

    def _do_idle(self):
        """Nothing waits for the DM and no fight desk has the fight: a failed line may have a turn of its own."""
        return self.inbox.empty() and not self._held() and self.desk is None and self.desk_pending is None

    def _do_route(self, job):
        """A job's results: an "ok: ..." fact for the next prompt; failures to a fix turn of their own when the DM is
        idle, else on top of the next prompt (the fight desk's, while it has the fight). Lines written in a fix turn
        that fail again get no second one (no loops): they ride, and the GM logins get one line."""
        items = job["items"]
        facts = [DL.fact_line(i) for i in items if DL.outcome(i["result"]) == "fact"]
        failed = [i for i in items if DL.outcome(i["result"]) in ("failed", "refused")]
        how = None
        with self.lock:
            self.do_facts.extend(facts)
            if failed:
                if (job["by"] == "desk" or self.desk is not None or self.desk_pending is not None or job["kind"] == "fix"
                        or not DL.fixable(failed)):
                    self.do_fails.extend(failed)
                    how = "ride"
                elif self.busy and self.turn_seq == job["seq"]:
                    self.do_pending.extend(failed)    # the turn that wrote them is still running: _end_turn decides
                    how = "after the turn"
                elif self.busy or not self._do_idle():
                    self.do_fails.extend(failed)
                    how = "ride"
                else:
                    self.do_fails.extend(failed)
                    how = "fix"
        if not failed:
            return
        B.log(f"do lines ({self.mode}): {len(failed)} of {len(items)} failed ("
            + {"ride": "they ride on the next prompt", "after the turn": "held for the end of the turn",
               "fix": "a fix turn"}[how] + "): " + " | ".join(f"{i['text']} -> {i['result']}" for i in failed)[:600])
        if job["kind"] == "fix":
            self.add("note", DL.GM_NOTE.format(lines="; ".join(f"{i['text'][6:]} ({DL.why_of(i['result'])})"
                                                                for i in failed))[:600], secret=True, health=False)   # quotes the line
        if how == "fix":
            self.inbox.put(("fix", ""))

    def _do_take(self):
        """The facts and the failures waiting for the next prompt, used up."""
        with self.lock:
            facts, self.do_facts = self.do_facts, []
            fails, self.do_fails = self.do_fails, []
        return facts, fails

    def _fix_prompt(self):
        """A fix turn's whole prompt: the failed lines (and any fact waiting), nothing else. None when a prompt has
        already carried them."""
        facts, fails = self._do_take()
        if not fails:
            with self.lock:
                self.do_facts = facts + self.do_facts
            return None
        self.turn_alerts = []
        parts = [W.HEADER + "\n" + "\n".join(facts)] if facts else []
        owed = [i for i in fails if i.get("said")]          # XP announced and never written: its own words, with no way out
        failed = [i for i in fails if not i.get("said")]
        if failed:
            parts.append(DL.fail_block([DL.fail_line(i) for i in failed], fix=True))
        if owed:
            parts += ([AW.SANDBOX_ASK] if self.mode == "tutorial" else []) + [AW.OWED.format(said=owed[0]["said"])]
        if B._told_off(fails):
            self.do_told_off = True
        B.log(f"fix turn ({self.mode}): {len(fails)} failed line(s)")     # (the blocks waiting in prefix wait for a
        return time.strftime(B.CLOCK_LINE) + "\n" + "\n\n".join(parts)   # prompt with a message to answer)
