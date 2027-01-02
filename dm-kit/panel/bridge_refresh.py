"""A fresh conversation (refresh.py): its seams, the handover note, the start-up turn.

A part of bridge.py, which holds the map and the rules of the parts.
"""
import json, os, shutil, time
import do_lines as DL
import notes as NT
import refresh as RF
import roll_desk as RD
import scene as SC
import tone as TN
import usage as U

import bridge as B


class RefreshPart:
    """Methods of bridge.DM. A fresh conversation (refresh.py): its seams, the handover note, the start-up turn."""

    # ---------- fresh conversations (refresh.py) ----------
    def facts(self, now=None):
        """What refresh.decide needs to know about this conversation now."""
        now = time.time() if now is None else now
        with self.lock:
            st = self.state
            ws = st.get("whispers") or []
            return {"idle": not self.busy and self.inbox.empty(),
                    # the table's own word on a fight once watch.js reports it; before that (a window not yet
                    # reloaded), the DM's own "> Combat: start" until its "> Combat: end"
                    "fight": B.TABLEWATCH.fight(self.mode) if B.TABLEWATCH.combat_known else
                             bool(self.fight_said and now - self.fight_said < RF.FIGHT_SAID_SECONDS),
                    "table_state": st.get("table_state", "play"),
                    "roll_pending": self.roll_pending,
                    "last_whisper_t": ws[-1].get("t") if ws else None,
                    "seams": dict(self.seams),
                    "last_activity": self.sched.last_activity, "last_reply_end": self.sched.last_reply_end,
                    "ctx": st.get("ctx"), "base": st.get("ctx_base"),
                    "asked": self.refresh_asked,
                    "failures": st.get("refresh_failures", 0), "last_fail_t": st.get("refresh_fail_t"),
                    "has_conversation": bool(st.get("session_id")),
                    "stale": self._stale(st, now),
                    "held": self._held(),     # lines are held (gather.py): refresh.blocks "lines held"
                    "elsewhere": bool(B.TABLE.get("mode")) and B.TABLE["mode"] != self.mode}

    def refresh_due(self, now, rc):
        """Queue a refresh when one is due now. True when it queued one."""
        try:
            why = RF.decide(self.facts(now), rc, now)
        except Exception as e:
            B.log(f"refresh check error ({self.mode}): {e!r}")
            return False
        if not why:
            return False
        self.refresh_asked = False
        self.inbox.put(("handover", why))
        return True

    def ask_refresh(self, keep=None):
        """POST /refresh: refresh at the next moment no block forbids, whatever the size. keep: carry that many
        exchanges instead of the setting's keep_exchanges, this once (the PC test's quiz uses it)."""
        with self.lock:
            has, stale = bool(self.state.get("session_id")), self._stale(self.state)
        if not has:
            return {"ok": False, "error": "this mode has no conversation to refresh yet"}
        if stale:
            return {"ok": False, "error": "this conversation is from an earlier night: the next message starts a fresh one"}
        if keep is not None and not (isinstance(keep, int) and not isinstance(keep, bool) and 0 <= keep <= 50):
            return {"ok": False, "error": "keep is a whole number of exchanges, 0 to 50"}
        self.refresh_asked, self.refresh_keep = True, keep
        B.log(f"refresh asked for ({self.mode})" + (f", carrying {keep} exchanges" if keep is not None else ""))
        return {"ok": True, "asked": True, **({"keep": keep} if keep is not None else {})}

    def refresh_status(self, now=None):
        """GET /refresh: sizes, the seam it would take, what blocks it, the last refresh."""
        now = time.time() if now is None else now
        rc = RF.load_config(B.REFRESH_CONFIG)
        f = self.facts(now)
        return {"mode": self.mode, "ctx": f["ctx"], "base": f["base"], "growth": RF.growth(f["ctx"], f["base"]),
                "grow_tokens": rc["grow_tokens"], "hard_grow_tokens": rc["hard_grow_tokens"], "on": rc["on"],
                "asked": f["asked"], "elsewhere": f["elsewhere"], "fight": f["fight"], "blocks": RF.blocks(f, now),
                "seam": RF.open_seam(f["seams"], f["table_state"], f["last_activity"], f["last_reply_end"], rc, now),
                "seams": f["seams"], "roll_pending": f["roll_pending"], "busy": self.busy,
                "turn_kind": self.turn_kind, "failures": f["failures"],
                "session": self.state.get("session_id"), "last": self.last_refresh,
                "table": {"mode": B.TABLE.get("mode"), "combat": B.TABLE.get("combat"),
                          "combat_known": B.TABLEWATCH.combat_known, "scene": B.TABLE.get("scene"),
                          "seen_ago": round(now - B.TABLE["seen"], 1) if B.TABLE["seen"] else None}}

    def mark_scene(self, why, place=None):
        """The table has not been told what the characters see here: each prompt asks for it until a reply with
        story in it, to a prompt that asked, goes out (_deliver). A newer reason replaces an older one. place: the
        new map it is for (a map the DM opens in the middle of a reply is told by the rest of that reply)."""
        self.scene_due, self.scene_since, self.scene_place = why, time.time(), place
        self._quiet_drop("the scene changed")
        if place:
            self.do_state_due = "a new map"             # the next prompt gets the table's state (do_lines.py)
        if why in SC.OPENINGS:
            self.arrivals.opening()
        B.log(f"scene due ({self.mode}): {why}")

    def _scribe_block(self, tonight=None):
        """The scribe's story-so-far for a fresh conversation's first prompt ("" when the scribe is off). tonight: as
        _scribe_notes."""
        if not self.scribed():
            return ""
        try:
            notes = B.SCRIBE.block(self.mode, B.lcfg()["story_block_words"], tonight=tonight)
        except Exception as e:
            B.log(f"scribe block error: {e!r}")
            return ""
        if notes and self.mode == "tutorial":
            notes = notes.replace("campaign-log.md", "sandbox/sandbox-log.md")
        return notes or ""

    def _refresh(self, reason):
        """The outgoing DM brings the records up to date and writes the handover note; then the old process
        ends and a fresh conversation starts from the note. A failed handover changes nothing, and a fresh
        start that fails goes back to the old conversation."""
        rc = RF.load_config(B.REFRESH_CONFIG)
        if reason == "asked" and self.refresh_keep is not None:
            rc = dict(rc, keep_exchanges=self.refresh_keep)
        self.refresh_keep = None
        st = self.state
        with self.lock:
            old = st.get("session_id")
            before, base = st.get("ctx"), st.get("ctx_base")
        if not old:
            B.log(f"refresh ({self.mode}): no conversation to refresh")
            return
        note = B.note_path(self.mode)
        try:
            os.makedirs(os.path.dirname(note), exist_ok=True)
        except OSError:
            pass
        B.log(f"refresh ({self.mode}): {reason}; the conversation is {RF.k(before)}, "
            f"{RF.k(RF.growth(before, base))} grown since its start: handover")
        timeout = float(rc["handover_timeout_seconds"])
        t0 = time.time()
        prompt = RF.handover_prompt(self.mode, time.strftime(B.CLOCK_LINE), NT.waiting(self._note_paths()))
        self._tone_seen("handover", "handover", TN.HEAD in prompt)   # never the Tone line (#114 Build 2)
        res = self._quiet_turn("handover", prompt, timeout)
        if res == "timeout":                       # let the turn end before anything else goes to this process
            if not self.turn_done.wait(max(60.0, 15 * 60 - timeout)):
                self.kill()
        self._end_quiet_turn()
        if res == "lost":                           # the old conversation is gone anyway: start from tonight's note
            self.lost = False
            self.kill()
            with self.lock:
                if self.state is not st:
                    return
                st["session_id"], st["ctx"], st["ctx_base"] = None, None, None
                self._save()
            self._fresh_start(rc, st, "lost", reason, RF.read_note(note, B.RESUME_HOURS * 3600), old=None, before=before)
            return
        if res == "done":
            ok, why = RF.note_ok(note, t0)
        else:
            ok, why = False, {"timeout": f"the handover took longer than {int(timeout)} s",
                              "error": "the handover turn ended in an error",
                              "died": "the DM process stopped during the handover"}.get(res, res)
        if not ok:
            self._refresh_failed(rc, st, why, {"why": "refresh", "reason": reason, "old_session": old, "before": before})
            return
        with open(note, encoding="utf-8", errors="replace") as f:
            text = f.read().strip()
        copy = os.path.join(B.LOGDIR, time.strftime(f"handover-{self.mode}-%Y-%m-%d_%H%M%S.md"))
        try:
            shutil.copy2(note, copy)
        except OSError:
            copy = None
        with self.lock:
            before = st.get("ctx") or before        # its size after the handover: what a fresh start saves
        self.kill()      # the old process; Claude Code keeps its conversation saved (the record has its id)
        with self.lock:
            if self.state is not st:                # New session meanwhile
                return
            st["session_id"], st["ctx"], st["ctx_base"] = None, None, None
            self._save()
        self._fresh_start(rc, st, "refresh", reason, text, old=old, before=before, base=base, note_copy=copy)

    def _fresh_start(self, rc, st, why, reason, note_text, old=None, before=None, base=None, note_copy=None):
        """A fresh conversation from the note, the last exchanges and tonight's whispers (the start-up turn).
        why: "refresh" or "lost". On a failure it goes back to `old` (None: nothing to go back to). True if it started."""
        keep = int(rc["keep_exchanges"])
        with self.lock:
            groups = RF.exchanges(st["history"], keep, drop_unanswered=(why == "lost"))
            whispers = list(st.get("whispers") or [])
        texts = [note_text or ""] + [str(e.get("text") or "") for g in groups for e in g]
        # the world cards start over too (#114): the place's card, and the cards the note and the kept exchanges name
        listed = B.cfg().get("active_list", True)   # the active list where the lists of names stood (active.py)
        world = self._world_block([], B.cfg(), extra=texts, names=not listed)
        npc = self._npc_block(texts, B.cfg(), brought=world["npcs"], names=not listed)   # a first prompt: the card memory
        self._speech().reset()                     # how they talk starts over as well (#206)
        self.pages.reset()                         # starts over; the look-ups too: a fresh conversation has
        adv = self._adventure_block(texts, B.cfg())  # been brought none; the started adventures, with the map's notes
        active = self._active_block(world["place"], B.cfg()) if listed else ""
        npc = "\n\n".join(x for x in (npc, adv, world["block"], active) if x)
        tonight, since = self._tonight()           # tonight's scene summaries, word for word (#114)
        off = DL.OFF_LINE if B.do_cfg(self.mode)["lines"] == "off" else ""
        self.do_told_off = bool(off)                # a fresh conversation knows only what its start-up prompt says
        jobs = self.desk_jobs()
        rolls = RD.on_line(jobs)
        self.roll_said_pending = list(jobs) if rolls else False   # (recorded for the new conversation at the turn's end)
        state = self._fetch_state("a fresh conversation")   # the table's state, so the DM need not call status
        prompt = RF.startup_prompt(self.mode, note_text, groups, whispers, why, time.strftime(B.CLOCK_LINE),
                                   extras=(npc, self._scribe_block(since), B.tastes_block(self.mode), self._spot_block(first=True), off, rolls),
                                   state=state, tonight=tonight)
        prompt = self._with_tone(prompt, "startup", "startup")   # Dustin's Tone line, last (#114 Build 2)
        t0 = time.time()
        res = self._quiet_turn("startup", prompt, float(rc["handover_timeout_seconds"]))
        if res == "timeout":
            self.kill()                             # back to the old one below; this process is dropped
        reply = self.turn_reply
        self._end_quiet_turn()
        with self.lock:
            new, after = st.get("session_id"), st.get("ctx")
        rec = {"t": round(t0, 1), "why": why, "reason": reason, "old_session": old, "new_session": new,
               "before": before, "after": after, "exchanges": len(groups), "whispers": len(whispers),
               "note": RF.note_rel(self.mode), "note_copy": note_copy, "note_chars": len(note_text or ""),
               "scene_chars": len(tonight), "world_cards": len(world["handed"]),
               "startup": res, "reply": (reply or "")[:200], "seconds": round(time.time() - t0, 1)}
        if res != "done":
            self.kill()
            with self.lock:
                if self.state is st:
                    st["session_id"] = old          # the next turn resumes the old conversation
                    st["ctx"], st["ctx_base"] = before, base
                    self._save()
            rec["new_session"] = None
            if why == "refresh":
                self._refresh_failed(rc, st, f"the fresh conversation did not start ({res})", rec)
            else:
                rec["ok"] = False
                self._record(rec)
            return False
        with self.lock:
            st["refresh_failures"] = 0
            st["refreshes"] = st.get("refreshes", 0) + 1
            self._save()
        rec["ok"] = True
        self._record(rec)
        hm = time.strftime("%H:%M")
        if why == "refresh":
            line = f"Fresh conversation at {hm}, {RF.k(before)} down to {RF.k(after)}"
        else:
            line = f"Fresh conversation at {hm}: the last one could not be picked up again, so the DM started from its notes"
        self.add("note", line, secret=True, health=True, refresh=True)      # GM logins and the owner's seat, never spoken
        B.log(f"{self.mode}: {line} ({why}, {reason}; {len(groups)} exchanges, {len(whispers)} whispers, "
            f"note {len(note_text or '')} chars)")
        return True

    def _refresh_failed(self, rc, st, why, rec):
        """Nothing is refreshed; the conversation carries on. Retry at a later seam, stop after max_failures."""
        n = 0
        with self.lock:
            if self.state is st:
                st["refresh_failures"] = st.get("refresh_failures", 0) + 1
                st["refresh_fail_t"] = time.time()
                self._save()
                n = st["refresh_failures"]
                self.prefix.append(RF.NOT_REFRESHED)     # the DM was told a refresh was coming
        B.log(f"refresh ({self.mode}) failed: {why}. The conversation carries on ({n} of {rc['max_failures']} tries).")
        rec = dict(rec, ok=False, failed=why, failures=n)
        rec.setdefault("t", round(time.time(), 1))
        self._record(rec)
        if n and n >= rc["max_failures"]:
            self.add("note", f"Fresh conversations are off for tonight: the handover failed {n} times in a row "
                             f"({why}). The DM carries on in one conversation.", secret=True, health=True, refresh=True)

    def _record(self, rec):
        """logs\\refresh-<mode>-<stamp>.json, a line in usage.jsonl, and GET /refresh's "last"."""
        rec = {"mode": self.mode, "at": time.strftime("%Y-%m-%d %H:%M:%S"), **rec}
        self.last_refresh = rec
        try:
            path = os.path.join(B.LOGDIR, time.strftime(f"refresh-{self.mode}-%Y-%m-%d_%H%M%S.json"))
            with open(path, "w", encoding="utf-8") as f:
                json.dump(rec, f, indent=1)
        except Exception as e:
            B.log(f"refresh record not written: {e!r}")
        U.log_line(B.USAGE_LOG, {"mode": self.mode, "kind": "refresh",
                               **{k: rec.get(k) for k in ("ok", "why", "reason", "before", "after", "failed",
                                                          "old_session", "new_session", "seconds")}})

    def _recover(self, kind, prompt, whisper_pc, c):
        """The conversation could not be resumed (a crash, a lost session): a fresh one starts from tonight's
        note and the last exchanges, with the same start-up prompt as a refresh; then this prompt goes again."""
        self.lost = False
        st = self.state
        with self.lock:
            st["session_id"], st["ctx"], st["ctx_base"] = None, None, None
            self._save()
            under_way = any(e.get("role") == "dm" for e in st["history"])
        self.kill()
        B.log(f"{self.mode}: the conversation could not be resumed: "
            + ("a fresh one starts from tonight's notes" if under_way else "a fresh one starts with this prompt"))
        if under_way:
            rc = RF.load_config(B.REFRESH_CONFIG)
            if not self._fresh_start(rc, st, "lost", "could not be resumed",
                                     RF.read_note(B.note_path(self.mode), B.RESUME_HOURS * 3600)):
                if self.state is st:             # (else a new session came meanwhile)
                    self._dm_failed(kind, "start", "the conversation could not be picked up again and a fresh one did not start")
                return
        self.turn_lines, self.turn_held_ms = self.recover_lines
        self._turn(kind, prompt, whisper_pc, c)
