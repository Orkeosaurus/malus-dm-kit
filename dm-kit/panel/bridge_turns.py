"""The DM's turns, one at a time: a prompt out, its end waited for, quiet and together turns.

A part of bridge.py, which holds the map and the rules of the parts.
"""
import json, threading, time
import do_lines as DL
import fight_desk as FD
import gather as GA
import nemeses as NM
import tone as TN
import usage as U

import bridge as B


class TurnsPart:
    """Methods of bridge.DM. The DM's turns, one at a time: a prompt out, its end waited for, quiet and together turns."""

    def _worker(self):
        while True:
            self._work(self.inbox.get())

    def _work(self, item):
        """One item from the inbox: its turn, with every line waiting behind it that may ride along (gather.py)."""
        try:
            group = self._take_group(item)
        except Exception as e:                      # never lose a line to the merge
            B.log(f"gather: the busy merge failed ({self.mode}): {e!r}")
            group = GA.expand(item)
        held = GA.held_of(item)
        self._line_arrived(item, held)              # for the wait at the table (usage.py): the next turn takes it
        if len(group) > 1 and self.desk is None and self.desk_pending is None:
            self._together_turn(group, held)
            self._of_write_again()
            self._rz_write_again()
            return
        for i, it in enumerate(group):              # one at a time (the fight desk's fight: as today)
            self._one(it, held if i == 0 else None)
            self._of_write_again()                  # (an answer the records do not bear)
            self._rz_write_again()                  # (a reply the Rule Zero check left nothing of)

    def _take_group(self, item):
        """The worker took `item`: with it, every line already waiting in the inbox that may ride along (gather.py),
        taken out of the inbox; a whisper and what must keep its place stay there. While the fight desk has a fight,
        or with merge_busy off (tests only), nothing more is taken."""
        gc = self.gather_cfg()
        if self.desk is not None or self.desk_pending is not None or not gc["merge_busy"] or GA.rides(item) != "ride":
            return GA.expand(item)
        with self.inbox.mutex:
            waiting = list(self.inbox.queue)
            group, left = GA.riders(item, waiting, gc["max_lines"])
            if len(left) != len(waiting):
                self.inbox.queue.clear()
                self.inbox.queue.extend(left)
        return group

    def _together_turn(self, group, held):
        """Several typed lines and rolls, in one turn (gather.py): the digest, alerts, cards, the scene mark once."""
        c = B.cfg()
        kind, text, extra = GA.merged(group)
        self.gather.together(len(group))
        B.log(f"together ({self.mode}): {len(group)} lines in one turn"
            + (f", the first held {held} ms" if held else ""))
        try:
            prompt = self._compose("player", text, c, extra)
        except Exception as e:                      # never lose a player's message to the helper
            B.log(f"compose error: {e!r}")
            self.turn_alerts = []
            prompt = text
        self._dm_turn(kind, prompt, None, c, lines=len(group), held_ms=held or 0)

    def _one(self, item, held=None):
        """One inbox item's turn, as before this build (a line alone: today's prompt, unchanged)."""
        kind, text = item[0], item[1]
        whisper_pc = item[2] if len(item) > 2 else None     # a player's private whisper: their PC
        extra = item[3] if len(item) > 3 else {}            # what rides with it (_extra: the "In view" block)
        c = B.cfg()
        if kind == "rolldesk":                  # a telling by the roll desk (or, failing, the DM's turn for it)
            self._roll_tell(text)
            return
        if kind == "nudgedesk":                 # Build 2: the quiet table's nudge by the desk (or today's way)
            self._nudge_tell(text)
            return
        if kind == "watchdesk":                 # Build 2: a tripped watch told by the desk (or the DM's alert turn)
            self._watch_tell(text)
            return
        if kind == "rzplant":                   # the PC test's planted reply (the Rule Zero check)
            self._rz_plant(text)
            return
        if kind == "blow":                      # a routine hit or miss told by code (blows.py, #88): no model turn
            self._blow_tell(text)
            return
        if self.desk is not None or self.desk_pending is not None:
            if kind in ("alert", "quiet", "handover", "fix"):
                B.log(f"{kind} turn held ({self.mode}): the fight desk has the fight")
                return                          # alerts stay held for the DM's next prompt; a nudge waits
            if kind in FD.KINDS:
                self.turn_lines = GA.lines_in(item)     # for the desk's turn's wait (waits.jsonl); a DM turn sets its own
                if self._desk_item(kind, text, whisper_pc, extra, c):
                    return
        if kind == "handover":                  # a refresh (refresh.py): never costs the conversation
            self.turn_error = None
            try:
                self._refresh(text)
            except Exception as e:
                B.log(f"refresh error ({self.mode}): {e!r}")
                self._end_quiet_turn()
            self._refresh_met_a_stop()
            return
        try:
            prompt = self._compose(kind, text, c, extra)
        except Exception as e:                  # never lose a player's message to the helper
            B.log(f"compose error: {e!r}")
            self.turn_alerts = []
            prompt = None if kind in ("alert", "quiet", "fix") else (
                text if kind in ("player", "raw") else f"[Roll made in Foundry] {text}")
        if prompt is None:
            return
        n = GA.lines_in(item)
        self._dm_turn(kind, prompt, whisper_pc, c, lines=n, held_ms=(held or 0) if n else None)

    def _line_arrived(self, item, held):
        """When the first line of the item the worker took reached the bridge: its arrival in the inbox, less its time in
        the hold (gather.py). None when the inbox kept no stamp."""
        try:
            at = getattr(self.inbox, "arrived", lambda it: None)(item)
            self.line_at = at - (held or 0) / 1000 if at else None
        except Exception:
            self.line_at = None

    def _shown_now(self):
        """Words of this turn reach the table now: the first time is kept (the wait at the table)."""
        if not self.turn_shown_at:
            self.turn_shown_at = time.time()

    def _wait_logged(self, kind, end):
        """The turn's line in logs\\waits.jsonl (usage.wait_record). Never holds a turn up."""
        try:
            rec = U.wait_record(kind, self.mode, self.turn_began, end, self.turn_shown_at, self.turn_line_at,
                                getattr(self, "turn_lines", 0), getattr(self, "turn_outcome", None))
            if rec:
                U.log_line(B.WAIT_LOG, rec)
        except Exception as e:
            B.log(f"wait log error: {e!r}")

    def _dm_turn(self, kind, prompt, whisper_pc, c, lines=0, held_ms=None):
        """The DM's turn, and a fresh conversation when its own could not be resumed (the same prompt goes again).
        lines, held_ms: how many typed lines and rolls it answers and how long the first waited (usage.jsonl)."""
        self.turn_lines, self.turn_held_ms = lines, held_ms
        prompt = self._with_tone(prompt, "story", kind)     # Dustin's Tone line, last (#114 Build 2)
        self._turn(kind, prompt, whisper_pc, c)
        if self.lost:
            try:
                self.recover_lines = (lines, held_ms)    # the prompt goes again: its lines with it
                self.line_at = self.turn_line_at         # (and their wait goes on)
                self._recover(kind, prompt, whisper_pc, c)
            except Exception as e:
                self._end_quiet_turn()
                self._dm_failed(kind, "start", f"recovery error: {e!r}")

    def _with_tone(self, prompt, where, kind):
        """The prompt with the mode's Tone line at its end (tone.py, #114 Build 2), for the story DM's prompts only:
        where is "story" or "startup". A look-alike typed into the prompt is made plainly not Dustin's. The handover
        and the fight desk call _tone_seen alone (they never carry it)."""
        text = ""
        try:
            e = B.TONE.get(self.mode)
            text = e["text"] if e else ""
        except Exception as e:                       # a broken tone.json never holds a turn up
            B.log(f"tone ({self.mode}): not read: {e!r}")
        prompt = TN.with_line(prompt, text)
        self._tone_seen(where, kind, bool(text))
        return prompt

    def _tone_seen(self, where, kind, carried):
        """Whether this sort of prompt carried the Tone line (GET /tone; the PC test). Never the prompt's text."""
        B.TONE_SEEN.setdefault(self.mode, {})[where] = {"t": round(time.time(), 1), "kind": kind, "tone": bool(carried)}

    def _begin_turn(self, kind, whisper_pc):
        """A turn the table may see begins (the DM's or the fight desk's)."""
        with self.lock:
            self.turn_kind, self.turn_whisper = kind, whisper_pc
            self.turn_seq += 1
        self.busy, self.status, self.turn_text = True, "thinking", []
        self.turn_began = time.time()
        self.turn_line_at, self.line_at, self.turn_shown_at = self.line_at, None, 0.0
        if self.stop_unheard:                    # a whispered stop: this turn knows of it only when it answers a whisper
            self.stop_unheard = whisper_pc is None
            if self.stop_unheard:
                self.stop_at = self.turn_began + 0.001
        self.delivered, self.tooled, self.early_sent, self.start_shown_at = 0, 0, False, 0.0
        self.turn_outcome = self.turn_limit = self.turn_error = None
        self.turn_public = []
        self.turn_brief = None
        self.turn_orders = None                  # (fight lines an earlier reply never delivered are not this one's: #141)
        self._rz_turn()
        self.meter = U.TurnMeter()
        self.turn_done.clear()
        with self.ev_lock:
            self.spans.append([time.time(), None])
            del self.spans[:-20]

    def _end_turn(self, kind, c):
        end = time.time()
        self._wait_logged(kind, end)
        if getattr(self, "turn_luck", False) and not getattr(self, "lost", False):
            self.turn_luck = False
            threading.Thread(target=self._luck_pass, daemon=True).start()
        with self.ev_lock:
            self.spans[-1][1] = end
        if kind in ("alert", "quiet") or self.turn_alerts:
            what = " | ".join(self.turn_alerts) if self.turn_alerts else "(no alerts)"
            how = {"alert": "alert turn", "quiet": "quiet-table nudge"}.get(kind, f"rode on a {kind} prompt")
            B._append(B.ALERT_LOG, f"{self.mode}: {how}: {what} -> {self.turn_outcome or 'no answer'}")
        if kind == "fix":
            DL.log_line(B.DO_LOG, {"mode": self.mode, "fix_turn": self.turn_outcome or "no answer"})
            B.do_count(self.mode, "fix_turns")
        try:
            unwritten = self._xp_unwritten(kind)
        except Exception as e:
            B.log(f"awards ({self.mode}): the reply's word on XP was not read: {e!r}")
            unwritten = []
        self._over_end(kind)
        self.sched.turn_ended(end, c)
        if kind == "quiet" and self.turn_outcome == "quiet" and not self._table_stopped(end):
            self.sched.look_again(end)               # the DM left the table alone too: it is looked at again (#142)
        with self.lock:
            self.turn_kind = self.turn_whisper = None
            self.turn_desk = None
            self.turn_lines, self.turn_held_ms = 0, None
            if isinstance(getattr(self, "state", None), dict):
                self.state["last_turn_end"] = end       # a session's first prompt: no turn for session_gap_hours
            pend, self.do_pending = self.do_pending + unwritten, []
            fix = bool(pend) and self._do_idle()
            if pend:
                self.do_fails.extend(pend)
            self._roll_said()
            self.busy, self.status = False, "ready"     # (under the lock: a line's result decides by it, _do_route)
            parked, self.roll_parked = self.roll_parked, []
        if pend:
            B.log(f"do lines ({self.mode}): {len(pend)} failed line(s) of the turn that just ended "
                + ("get a fix turn" if fix else "ride on the next prompt"))
        if fix:
            self.inbox.put(("fix", ""))
        self._roll_unpark(parked)

    def _turn(self, kind, prompt, whisper_pc, c):
        """One turn the table may see: send the prompt, wait for the reply."""
        self._begin_turn(kind, whisper_pc)
        self._rz_prompt(prompt)
        self._of_prompt(prompt)
        self._over_turn(prompt)
        self.seams, self.lost = {}, False          # a new turn: earlier seams have passed
        self.turn_luck = NM.HOLD_MARK in str(prompt or "")   # a hit held for a nemesis's Fortune (#98 B2): see _luck_pass
        if self._stop_test():                      # the PC test's switch: this turn fails with no call to Claude (#137)
            self._dm_failed(kind, stop=self._stop_test())
            return self._end_turn(kind, c)
        try:
            if self.proc is None or self.proc.poll() is not None:
                self._start()
            self.turn_new_conv = not self.state.get("session_id")
            self._prompt_to(self.proc, prompt)
            if not self.turn_done.wait(15 * 60):
                self._dm_failed(kind, "timeout")
                self.kill()
            elif self.lost:
                pass                                # _recover starts a fresh conversation and sends it again
            elif self.proc is None and self.turn_outcome is None:
                self._dm_failed(kind, "died")
        except Exception as e:
            B.log(f"send error: {e!r}")
            self._dm_failed(kind, "start", repr(e))
            self.kill()
        self._end_turn(kind, c)

    def _prompt_to(self, proc, prompt):
        """The turn that runs goes to this Claude Code process. (turn_done: the last process may have ended only now, and that
        was no end of this turn. proc: an error at once may have ended self.proc before the prompt is written out.)"""
        self.turn_proc = proc
        self.turn_done.clear()
        proc.stdin.write(json.dumps({"type": "user", "message": {"role": "user", "content": prompt}}) + "\n")
        proc.stdin.flush()

    # ---------- fresh conversations: the handover and the fresh start (brief sections 3 to 5) ----------
    def _quiet_turn(self, kind, prompt, timeout, desk=None):
        """One unprompted turn, "handover" or "startup": nothing is shown, spoken or kept in the panel history.
        Returns "done", "error", "lost", "timeout" or "died". The caller ends it with _end_quiet_turn().
        desk: the fight desk's report (kind "handover"), on its own process; the DM's conversation is left alone."""
        with self.lock:
            self.turn_kind, self.turn_whisper = kind, None
            self.turn_desk = desk
        self.turn_lines, self.turn_held_ms = 0, None
        self.busy, self.status, self.turn_text = True, "checking its notes", []
        self.delivered, self.tooled, self.early_sent, self.turn_outcome, self.turn_reply = 0, 0, False, None, ""
        if desk is None:
            self.seams, self.lost = {}, False
        self.turn_limit = self.turn_error = None
        self.meter = U.TurnMeter()
        self.turn_done.clear()
        with self.ev_lock:
            self.spans.append([time.time(), None])   # the DM's own Foundry changes in it are not table news
            del self.spans[:-20]
        try:
            if desk is not None:
                proc = desk.proc
                if proc is None or proc.poll() is not None:
                    return "died"
            else:
                if self.proc is None or self.proc.poll() is not None:
                    self._start()
                proc = self.proc
                self.turn_new_conv = not self.state.get("session_id")
            self._prompt_to(proc, prompt)
        except Exception as e:
            B.log(f"{kind} turn ({self.mode}): couldn't reach Claude Code: {e!r}")
            return "died"
        if not self.turn_done.wait(timeout):
            return "timeout"
        if self.lost:
            return "lost"
        return {"ok": "done", "error": "error"}.get(self.turn_outcome, "died")

    def _end_quiet_turn(self):
        end = time.time()
        with self.ev_lock:
            if self.spans and self.spans[-1][1] is None:
                self.spans[-1][1] = end
        self.sched.turn_ended(end, B.cfg())
        with self.lock:
            self.turn_kind = self.turn_whisper = None
            self.turn_desk = None
            self._roll_said()
            self.busy, self.status = False, "ready"
            parked, self.roll_parked = self.roll_parked, []
        self._roll_unpark(parked)
