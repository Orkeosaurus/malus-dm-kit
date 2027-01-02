"""What stands around the players' words in a prompt: night, scene, cards, papers, pages, Do lines.

A part of bridge.py, which holds the map and the rules of the parts.
"""
import os, re, time
import active as AC
import do_lines as DL
import fight_desk as FD
import nemeses as NM
import notes as NT
import npc_cards as N
import pages as PG
import quirks as QK
import refresh as RF
import roll_desk as RD
import scene as SC
import sessions as SS
import speech as SP
import tracker as TR
import watch as W
import world_cards as WC

import bridge as B


def speech_on(c, now=None):
    """Is the speech block on: the PC test's own switch while it holds, else "speech" in watch-config.json."""
    if B.SPEECH_HOLD["on"] is not None and (time.time() if now is None else now) < B.SPEECH_HOLD["until"]:
        return bool(B.SPEECH_HOLD["on"])
    return bool(c.get("speech", True))


def speech_status(mode="campaign"):
    """GET /speech: the switch, the entries on file, who the table's window last listed, and what this mode's DM
    conversation has been handed (speech.py, #206)."""
    mode = mode if mode in B.DMS else "campaign"
    book = SP.load_cached(os.path.join(B.DM_DIR, "speech"), B.log)
    rec = getattr(B.DMS.get(mode), "speech_rec", None)
    return {"ok": True, "on": B.speech_on(B.cfg()), "held": B.SPEECH_HOLD["on"] if time.time() < B.SPEECH_HOLD["until"] else None,
            "entries": len(book["entries"]), "rules": len(book["rules"]),
            "talkers": (B.TABLE.get("talkers") or []) if B.TABLE.get("talkers_mode") == mode else [],
            "handed": sorted(rec.handed) if rec else [], "chars": rec.chars if rec else 0}


def speech_hold(data):
    """POST /speech {set: "on" | "off" | "config", seconds}: the PC test's own switch, for a while at most."""
    want = str(data.get("set") or "").lower()
    if want not in ("on", "off", "config"):
        return {"ok": False, "error": "set: on, off or config"}
    B.SPEECH_HOLD["on"] = None if want == "config" else want == "on"
    B.SPEECH_HOLD["until"] = time.time() + max(0.0, min(float(data.get("seconds") or 900), 3600.0))
    B.log(f"speech: the PC test holds the switch {want}")
    return B.speech_status(data.get("mode", "campaign"))


class PromptPart:
    """Methods of bridge.DM. What stands around the players' words in a prompt: night, scene, cards, papers, pages, Do lines."""

    # ---------- "Who is here" (roster.py, issue #24) ----------
    def _roster_block(self):
        """The NPCs on the players' map, as the DM's memory of the room: whole on a conversation's first prompt."""
        try:
            return self.roster.block(first=not self.state.get("session_id"))
        except Exception as e:
            B.log(f"roster ({self.mode}): {e!r}")
            return ""

    def _night(self, now=None):
        """The date tonight began (world_cards.night_date): the first of this night's history after a gap of 6 hours;
        or yesterday's, when yesterday's file of summaries had one within those 6 hours (a new session's empty history
        keeps the night it is in)."""
        with self.lock:
            times = [e.get("t") for e in self.state.get("history") or []]
        night = WC.night_date(times, now)
        at = time.time() if now is None else now
        day = time.strftime("%Y-%m-%d", time.localtime(at - 86400))
        filed = WC.read_scenes(WC.scene_file(B.scene_folder(self.mode), day))
        if day < night and filed and at - filed[-1]["t"] < WC.GAP_HOURS * 3600:
            night = day
        return night

    def forget_world(self):
        """A sandbox reset: no card handed, no travel place, no scene owed (#114)."""
        rec = self._world()
        rec.reset()
        rec.travel = rec.travel_scene = None
        self.scene_watch = WC.SceneWatch()

    def _world(self):
        """This mode's world card recall (#114): the cards this conversation has been brought."""
        rec = self.world_rec
        if rec is None or rec.folder != B.world_folder(self.mode):
            rec = self.world_rec = WC.Recall(B.world_folder(self.mode),
                                             rel=B.WORLD_REL.get(self.mode, B.WORLD_REL["campaign"]),
                                             log=lambda m: B.log(f"{m} ({self.mode})"))
        return rec

    def _tonight(self, night=None):
        """Tonight's scene summaries as the start-up prompt carries them ("" for none), and (night, the last one's time)
        for the scribe's block, or None."""
        night = night or self._night()
        folder = B.scene_folder(self.mode)
        try:
            es = WC.read_scenes(WC.scene_file(folder, night))
            text = WC.tonight_block(folder, B.SCENE_REL.get(self.mode, B.SCENE_REL["campaign"]), night)
        except Exception as e:
            B.log(f"scene summaries ({self.mode}) not read: {e!r}")
            return "", None
        return text, ((night, es[-1]["t"]) if es else None)

    def _quirks_pass(self):
        """A rolled character for recurring NPCs (quirks.py, #96): this conversation's cards that say `rolled: owed`
        are rolled by the DM Helper in the table's window before the prompt, and each one rolled is a line in the DM
        Helper's block. No window: they stay owed for the next prompt."""
        if getattr(self, "quirks", None) is None:
            self.quirks = QK.Pass(lambda m: B.log(f"{m} ({self.mode})"))

        def chore(lines, wait):
            # Its own chore, not run_lines: a prompt waits `wait` seconds for it at most, taken or not. The helper
            # writes the card itself (POST /rolled), so a roll that lands later is told with the next prompt.
            if B.do_cfg(self.mode)["lines"] == "off":
                return None
            reg = DL.load_registry()
            parsed = [DL.parse(ln, reg, mode=self.mode) for ln in lines]
            if any("error" in p for p in parsed):
                B.log(f"quirks ({self.mode}): the owed line does not parse: {[p.get('error') for p in parsed]}")
                return None
            with self.lock:
                seq = self.turn_seq
            body = [dict(p, n=n, text=DL.line_text(ln)) for n, (p, ln) in enumerate(zip(parsed, lines), 1)]
            ch = B.CHORES.add(self.mode, "do", {"lines": body, "by": "dm", "seq": seq}, why=f"{len(body)} rolled character(s) owed")
            ans, _miss = B.CHORES.wait_answer(ch["id"], wait, alive=B.hand_alive, total=wait)
            return DL.results_of(ans, len(lines)) if ans is not None else None

        try:
            facts = self.quirks.run(self._note_paths(), self._do_blocked(), chore, time.time())
        except Exception as e:
            B.log(f"quirks ({self.mode}): the owed pass failed: {e!r}")
            return
        if facts:
            B.log(f"quirks ({self.mode}): told the DM of {len(facts)} rolled card(s)")
            with self.lock:
                self.do_facts.extend(facts)

    def _meet_card(self, answer):
        """The card lines a meet's answer names as not yet there, set by code: the line for the DM, or None."""
        said = NT.set_card_lines(answer, self._note_paths())
        if said:
            B.log(f"meet ({self.mode}): {said}")
        return said

    def _session_first(self, now=None):
        """A session's first prompt: a new conversation, or no turn for session_gap_hours (do-config.json)."""
        now = time.time() if now is None else now
        with self.lock:
            if not self.state.get("session_id"):
                return True
            last = self.state.get("last_turn_end")
        return bool(last and now - float(last) > float(B.do_cfg(self.mode)["session_gap_hours"]) * 3600)

    def _state_due(self, now=None):
        """Why this prompt gets the table's state (decision 5): a session's first prompt (a new conversation, or no turn
        for session_gap_hours), or the first after the players' map changed. None otherwise, or with state off."""
        if B.do_cfg(self.mode)["state"] == "off":
            return None
        if self._session_first(now):
            return "a session's first prompt"
        return self.do_state_due

    def _fight_events(self, pre):
        """Guide room #108 B2: a fight on the table that is the DM's (not the desk's) brings its running lines, once a
        conversation, so a squeeze, a fresh conversation, a bridge restart or a fight begun by hand in Foundry still
        has them (event fight_back); and the waiting blocks' own code-made heads (the fight desk's report, hand-back
        or failure) bring theirs. Never a word of the exchanges a squeeze block quotes: players' lines are among them."""
        found = {e for e in PG.PREFIX_EVENTS if pre and PG.TRIGGERS[e].search(pre)}
        if self.desk is None and self._fight_on():
            found.add("fight_back")
        if found:
            with self.lock:
                self.page_events |= found

    def _pages_block(self, texts, c, said_text="", extra=None, desk=None):
        """The guide's look-ups this prompt brings (pages.py, #89, #108): a session's first prompt brings the
        session-start part, and a code-made line in the digest, the alerts or the blocks code puts on top its own part,
        once a conversation; the bridge's own events (an unasked roll); a player's words (said_text: this prompt's
        text, of which only players' own lines are read, pages.said_by). texts: code-made only, never a player's line.
        desk: the fight desk's prompt (#130): its own few parts, once a fight. The bridge's events stay for the DM, who
        may get this same message after a hand-back. "guide_parts" in watch-config.json switches it off."""
        pages = self.pages if desk is None else getattr(desk, "pages", None)
        if pages is None:
            return ""
        with self.lock:
            events = set(self.page_events)
            if desk is None:
                self.page_events = set()
        if not c.get("guide_parts", True):
            return ""
        try:
            block, files = pages.block([t for t in texts if t], first=desk is None and not self.state.get("session_id"),
                                       session_start=desk is None and self._session_first(), events=events,
                                       said=PG.said_by(said_text), pcs=self._pc_names(extra))
        except Exception as e:
            B.log(f"look-up block error: {e!r}")
            return ""
        if files:
            if desk is None:
                self.turn_parts = self.turn_parts + files      # the DM's turn's usage line counts them
            names = [f if isinstance(f, str) else f"{f['file']} (by {f['by']})" for f in files]
            B.log(f"look-ups ({self.mode}{', fight desk' if desk else ''}): brought {', '.join(names)} ({len(block)} chars)")
        return block

    def tool_part(self, macro, action, op=""):
        """The look-up for the answer of a macro call this DM made this turn (GET /part): {"text", "files"}."""
        try:
            text, files = self.pages.for_tool(macro, action, op)
        except Exception as e:
            B.log(f"look-up for {macro}/{action} error: {e!r}")
            return {"text": "", "files": []}
        if files and not self.pages.last_was_test:
            with self.lock:
                self.turn_parts = self.turn_parts + files
        if files:
            B.log(f"look-ups ({self.mode}): {macro}/{action} answer brought {', '.join(files)} ({len(text)} chars)")
        return {"text": text, "files": files}

    def _state_block(self, kind):
        """The table's state block for this DM prompt, or "" (not one of the three moments, or no answer in time)."""
        if kind not in ("player", "raw", "roll", "alert", "quiet"):
            return ""
        why = self._state_due()
        if not why:
            return ""
        self.do_state_due = None
        return self._fetch_state(why)

    def _fetch_state(self, why):
        """Ask hand.js for the DM Helper's status and wait up to state_wait_seconds: the block, or ""."""
        dc = B.do_cfg(self.mode)
        if dc["state"] == "off":
            return ""
        blocked = self._do_blocked()
        if blocked:
            B.log(f"table state ({self.mode}, {why}): not asked ({blocked})")
            DL.log_line(B.DO_LOG, {"mode": self.mode, "state": why, "ok": False, "miss": blocked})
            return ""
        args = {"space": "sandbox"} if self.mode == "tutorial" else {}
        ch = B.CHORES.add(self.mode, "state", args, why=f"the table's state ({why})")
        wait = float(dc["state_wait_seconds"])
        ans, miss = B.CHORES.wait_answer(ch["id"], wait, alive=B.hand_alive, total=wait)
        text = DL.state_text(ans) if ans is not None else None
        if text is None:
            B.log(f"table state ({self.mode}, {why}): none in {wait:g} s ({miss or ' '.join(str(ans).split())[:80]})")
            DL.log_line(B.DO_LOG, {"mode": self.mode, "state": why, "ok": False, "miss": miss or "unreadable"})
            return ""
        B.do_count(self.mode, "state_blocks")
        DL.log_line(B.DO_LOG, {"mode": self.mode, "state": why, "ok": True, "chars": len(text)})
        B.log(f"table state ({self.mode}, {why}): {len(text)} chars on this prompt")
        return DL.state_block(text)

    def _compose(self, kind, text, c, extra=None, desk=None):
        """The prompt for this turn, with the DM Helper's alerts and table digest on top.
        Returns None for an alert turn that has nothing left to say (a prompt already carried it).
        desk: a prompt for the fight desk (a player line, a whisper or a roll): the digest, its own look-ups and NPC cards, never
        the alerts (held for the DM), the scribe's notes or the DM's own blocks waiting for its next prompt."""
        self.scene_asked = None                    # set again by _table_lines when this prompt asks for the scene
        if kind == "alert" and not self.sched.pending:
            return None
        if kind == "fix":
            return self._fix_prompt()
        if desk is None:
            self._quirks_pass()                    # cards owed a rolled character (#96): rolled before this prompt
            if self._session_first():
                self._file_sessions(c)             # the log keeps its newest three sessions (sessions.py)
        alerts, digest = self._context(c, alerts=desk is None)
        looks = self._looks_lines()
        if looks:                       # the token-looks safety net rides in the DM Helper's block
            body = "\n".join(f"- {l}" for l in looks)
            digest = f"{digest}\n{body}" if digest else f"{W.HEADER}\n{body}"
        facts, fails = self._do_take()  # Do lines: an "ok: ..." fact rides in that block, failures on top (do_lines.py)
        facts += self._rz_tell(desk)    # and what the Rule Zero check cut from this writer's last reply
        if desk is None:
            facts += self._dark_lines(kind)    # something may whisper to a PC now (dark_voice.py, #187)
        if facts:
            body = "\n".join(facts)
            digest = f"{digest}\n{body}" if digest else f"{W.HEADER}\n{body}"
        state = self._state_block(kind) if desk is None else ""
        if state and self._session_first():
            self.reading_status = state             # the table's state as a session's first prompt carried it (GET /reading)
        if desk is None:
            aw = self._awards_block()                  # XP by the book (#97): approved, waiting or missing
            if aw:
                state = f"{state}\n\n{aw}" if state else aw
        # the blocks code puts on top of this prompt below, made now so their look-ups ride on it (#108): a change that
        # did not happen, the scribe's notes (a new conversation, the scribe on), the roll desk's on line
        fail_text = DL.fail_block([DL.fail_line(i) for i in fails]) if fails else ""
        first = desk is None and not self.state.get("session_id")
        # the active list (active.py): on a session's first prompt, where a conversation's lists of card names stood
        listed = desk is None and self._session_first() and c.get("active_list", True)
        # world cards and the scene summary's reminder (#114): the DM's own, never the fight desk's; on a conversation's
        # first prompt tonight's scene summaries (or the last night's file), in place of the scribe's notes for tonight
        told = [text if kind in ("player", "raw", "roll") else "", digest] + list(alerts)
        world = (self._world_block(told, c, said_text=text if kind in ("player", "raw", "roll") else "", names=not listed)
                 if desk is None else B.WC_NONE)
        active = self._active_block(world["place"], c, names=first) if listed else ""
        # matching by meaning (#114 Build 3): a player's own line or whisper only, never code's lines or a roll
        maybe = (self._meaning_line(text, [text, digest] + list(alerts), world, c)
                 if desk is None and kind in ("player", "raw") else "")
        # old facts (#177): a player asks about an earlier session, and code brings the record lines that speak of it
        old = self._of_block(text) if desk is None and kind in ("player", "raw") else ""
        remind = self.scene_watch.due(self.roll_pending and kind != "roll") if desk is None else ""
        if remind:
            B.log(f"scene summary ({self.mode}): the reminder rides on this prompt")
        tonight, since = self._tonight() if first else ("", None)
        if first and not tonight:
            tonight = WC.last_night(B.scene_folder(self.mode),
                                    B.SCENE_REL.get(self.mode, B.SCENE_REL["campaign"]), self._night())
        # the scribe's story-so-far only while the DM's own write-up of the last session is missing (campaign memory,
        # ticket #8 answer 8); a start in the middle of a night (its summaries are on this prompt) keeps the notes
        notes = self._scribe_notes(since) if first and self.scribed() and (since or not self._written_up()) else ""
        on = self._roll_tell_dm() if desk is None else ""
        pre = "" if desk else self._take_prefix()   # after a squeeze or a refresh that did not happen (refresh.py), the
        # fight desk's report (taken here so its head brings its look-up, #108 B2)
        if desk is None:
            self._fight_events(pre)
        # a loaded adventure's blocks, made now so their look-ups ride on this prompt too (guide room Build 4)
        adv = ""
        if desk is None or kind in ("alert", "quiet"):
            adv = self._adventure_block(([] if kind in ("alert", "quiet") else [text]) + [digest] + list(alerts), c)
        sea, at_sea = self._sea_block(state) if desk is None else ("", "")
        # a code-made "roll" prompt is read too (the Combat started note, a line sent at once: Fear and Terror, #91)
        looks_up = self._pages_block([digest] + list(alerts) + ([text] if kind == "roll" else [])
                                     + [fail_text, notes, on, world["block"], maybe, old, remind, at_sea, active, adv],
                                     c, said_text=text if kind in ("player", "raw", "roll") else "",
                                     extra=extra, desk=desk)
        self.turn_alerts = alerts
        # how the people on this prompt talk (speech.py, #206): the DM's and the fight desk's, each its own memory
        speech = self._speech_block(([text] if kind in ("player", "raw", "roll") else []) + [digest] + list(alerts), c,
                                    desk, extra, order=FD.order_names(text) if kind == "roll" else ())
        remind = "\n\n".join(x for x in (sea, remind) if x)
        if kind == "alert":
            prompt = W.compose_alert_prompt(alerts, digest) + "\n" + W.QUIET_TAIL
        elif kind == "quiet":
            parts = [text or W.QUIET_NUDGE.format(minutes=self._silent_minutes(c))]     # text: code knows whom the table waits for (#142)
            block = W.compose_alert_prompt(alerts, digest, riding=True)
            if block:
                parts.append(block)
            prompt = "\n".join(parts + ([] if text else [W.QUIET_TAIL]))
        else:
            base = text if kind in ("player", "raw") else f"[Roll made in Foundry] {text}"
            block = W.compose_alert_prompt(alerts, digest, riding=True)
            npc = self._npc_block([text, digest] + list(alerts), c, desk.cards if desk else None, brought=world["npcs"],
                                  names=not listed)
            if desk is None:
                npc = "\n\n".join(x for x in (npc, adv, world["block"], maybe, old, active) if x)
            views = "\n\n".join((extra or {}).get("views") or [])   # what the sender's PC can see (scene.py)
            if views:
                B.log(f"in view ({self.mode} {kind}): " + views.replace("\n", " | ")[:900])
            who = self._roster_block() if desk is None else ""
            prompt = "\n\n".join(x for x in (block, looks_up, state, who, npc, speech, views, self._table_lines(), remind,
                                           TR.line(B.HAND_STATE.get(self.mode), stopping=self.stop_at > self.turn_began), base)
                                 if x)
        if kind in ("alert", "quiet"):
            who = self._roster_block()
            if who:
                prompt = who + "\n\n" + prompt
            npc = self._npc_block([digest] + list(alerts), c, brought=world["npcs"], names=not listed)
            npc = "\n\n".join(x for x in (npc, speech, adv, world["block"], active) if x)
            if npc:
                prompt = npc + "\n\n" + prompt
            if remind:
                prompt = remind + "\n\n" + prompt
            lines = "\n".join(x for x in (self._table_lines(), TR.line(B.HAND_STATE.get(self.mode), stopping=self.stop_at > self.turn_began)) if x)
            if lines:
                prompt = lines + "\n\n" + prompt
            if state:
                prompt = state + "\n\n" + prompt
            if looks_up:
                prompt = looks_up + "\n\n" + prompt
        if tonight:                                   # a new conversation: tonight's scene summaries (#114), or the
            prompt = tonight + "\n\n" + prompt        # last night's file
            B.log(f"scene summaries given to the new {self.mode} conversation ({len(tonight)} chars)")
        if notes:                                     # a new conversation: the scribe's story-so-far goes first
            prompt = notes + "\n\n" + prompt          # (prompt only, not the panel history)
            B.log(f"scribe notes given to the new {self.mode} conversation ({len(notes)} chars)")
        if desk is None:                              # spotlight moments (spotlight.py): tonight's block, once a night
            sb = "\n\n".join(x for x in (self._spot_block(first=not self.state.get("session_id")),   # and a conversation
                                         self._spot_lines(kind)) if x)
            if sb:
                prompt = sb + "\n\n" + prompt
        if desk is None and not self.state.get("session_id"):
            tb = B.tastes_block(self.mode)              # what each player enjoys (tastes.py): a night's first prompt
            if tb:
                prompt = tb + "\n\n" + prompt
        if fail_text:                                # a change the DM (or the desk) asked for did not happen
            prompt = fail_text + "\n\n" + prompt
        if desk is None:
            off = B.do_cfg(self.mode)["lines"] == "off"
            if off and not self.state.get("session_id"):
                prompt = DL.OFF_LINE + "\n\n" + prompt  # a conversation's first prompt says Do lines are off
                self.do_told_off = True
            elif B._told_off(fails):
                self.do_told_off = True
            elif self.do_told_off and not off:     # it was told they were off (a line refused, or its first prompt)
                prompt = DL.ON_LINE + "\n\n" + prompt
                self.do_told_off = False
        if on:
            prompt = on + "\n\n" + prompt              # this conversation learns the roll desk is on (roll_desk.py)
        if pre:
            prompt = pre + "\n\n" + prompt
        if desk is None and self.mode == "tutorial" and kind != "fix":
            tl = B.tutorial_prompt_line(count_turn=True)   # the guided tutorial's line (issue #101), one DM turn counted
            if tl:
                prompt = tl + "\n\n" + prompt
        elif desk is not None and self.mode == "tutorial":
            tl = B.tutorial_desk_line(FD.TUTORIAL_LINE)   # the fight desk's lesson line (issue #101 Build 2), no turn counted
            if tl:
                prompt = tl + "\n\n" + prompt
        if desk is None:
            zero = self.session_zero()                 # owed: the story waits for it (session_zero.py, #140)
            if zero:
                prompt = zero + "\n\n" + prompt
        # the DM has no wall clock: it needs one for break reminders (both modes: a test shows the real thing)
        prompt = time.strftime(B.CLOCK_LINE) + "\n" + prompt
        if alerts or digest or kind == "quiet":
            B.log(f"{kind} turn ({self.mode}): {len(alerts)} alert(s), digest of "
                f"{sum(1 for l in digest.splitlines() if l.startswith('- '))} line(s)")
            if c["debug_log_prompts"]:
                B._append(B.PROMPT_LOG, f"[{self.mode} {kind}]\n{prompt}\n")
        return prompt

    # ---------- campaign memory (brief campaign-memory.md, Build 2): old sessions, the active list ----------
    def _log_path(self):
        return B.SANDBOX_LOG if self.mode == "tutorial" else B.CAMPAIGN_LOG

    def _file_sessions(self, c):
        """Before a session's first prompt: every session older than the log's newest three moves, word for word, into
        its own file in sessions\\ (sessions.py). Never holds a prompt up. "session_files" in watch-config.json
        switches it off."""
        if not c.get("session_files", True):
            return
        log = self._log_path()
        try:
            r = SS.file_older(log, os.path.join(os.path.dirname(log), "sessions"))
        except Exception as e:
            B.log(f"session files ({self.mode}): {e!r}")
            return
        if r["moved"] or r["joined"]:
            B.log(f"session files ({self.mode}): {len(r['moved'])} older session(s) moved whole out of the log"
                  + (f" ({', '.join(str(n) for n in r['moved'][:12])})" if r["moved"] else "")
                  + (f", late lines joined to {', '.join(str(n) for n in r['joined'][:12])}" if r["joined"] else ""))
        for x in r["left"][:6]:
            B.log(f"session files ({self.mode}): session {x['n']} stays in the log: {x['why']}")

    def _written_up(self):
        """The DM's own write-up of the last night played is in the log: the newest session entry's date is not older
        than the scribe's newest night of notes. False when either cannot be told (the scribe's notes then come)."""
        try:
            newest = SS.newest_date(self._log_path())
            nights = B.SCRIBE.note_dates(self.mode)
        except Exception:
            return False
        return bool(newest and nights and newest >= nights[-1])

    def active_list(self, here, c=None):
        """{"block", "listed", "rest"}: the cards in play now (active.py), from this mode's cards and log."""
        c = c or {}
        npcs = (N.load_cached(B.SANDBOX_NPC_DIR if self.mode == "tutorial" else B.NPC_DIR, B.log)
                if c.get("npc_cards", True) else {})
        world = WC.load_cached(B.world_folder(self.mode)) if c.get("world_cards", True) else {}
        try:
            with open(self._log_path(), encoding="utf-8-sig") as f:
                log = f.read()
        except OSError:
            log = ""
        return AC.build(npcs, world, here=here, log=log, rel_npcs=B.NPC_REL[self.mode], rel_world=B.WORLD_REL[self.mode],
                        in_play=B.adventures_in_play(self.mode))

    def _active_block(self, here, c, names=True):
        """The active list for a session's first prompt and a fresh conversation's start-up prompt (ticket #8, answers
        3 and 9), in place of the two lists of card names. If it cannot be built, those lists come as before (names: on a
        conversation's first prompt, where they stood). "active_list" in watch-config.json switches it off."""
        try:
            got = self.active_list(here, c)
        except Exception as e:
            B.log(f"active list ({self.mode}): {e!r}: the lists of names instead")
            return self._names_block(c) if names else ""
        if got["block"]:
            B.log(f"active list ({self.mode}): {len(got['listed'])} card(s) listed, {got['rest']} more on file "
                  f"({len(got['block'])} chars)")
        return got["block"]

    def _names_block(self, c):
        """The lists of card names as a first prompt carried them before the active list ("" for none)."""
        out = []
        try:
            if c.get("npc_cards", True):
                in_play = B.adventures_in_play(self.mode)
                npcs = {k: v for k, v in N.load(B.SANDBOX_NPC_DIR if self.mode == "tutorial" else B.NPC_DIR, B.log).items()
                        if not N.out_of_play(v, in_play)}
                if npcs:
                    out.append(N.NAMES_HEADER + "\n" + N.names_line(npcs))
            if c.get("world_cards", True):
                rel = B.WORLD_REL[self.mode]
                world = WC.load(B.world_folder(self.mode), B.log)
                if world:
                    out.append(WC.NAMES_HEADER.format(rel=rel) + "\n" + WC.names_line(world, rel))
        except Exception as e:
            B.log(f"card names ({self.mode}): {e!r}")
        return "\n".join(out)

    def _scribe_notes(self, tonight=None):
        """The scribe's story-so-far for a new conversation's first prompt ("" for none). tonight: (night, the time of
        its last scene summary) when the prompt carries tonight's summaries (#114): the scribe's notes for tonight are
        then only those after it."""
        try:
            notes = B.SCRIBE.block(self.mode, B.lcfg()["story_block_words"], tonight=tonight)
        except Exception as e:
            B.log(f"scribe block error: {e!r}")
            return ""
        if notes and self.mode == "tutorial":    # the sandbox's own record is sandbox-log.md, never the campaign log
            notes = notes.replace("campaign-log.md", "sandbox/sandbox-log.md")
        return notes or ""

    def _sea_block(self, state=""):
        """The voyage under way in one line (sail.js line, posted with the table's state; sailing #132): on a
        conversation's first prompt and whenever more of it than the hour changed -> (the block, "" when the table's
        state on this prompt has the line already; the line itself, for its look-ups). Both "" with no news of a voyage."""
        line = (B.TABLE.get("sea") or {}).get(self.mode) or ""
        mark = re.sub(r", \d\d:\d\d:", ":", line)
        if not line or (mark == self.sea_told and self.state.get("session_id")):
            self.sea_told = mark
            return "", ""
        self.sea_told = mark
        return "" if "\nAt sea" in "\n" + state else f"{B.SEA_HEADER}\n{line}", line

    def _table_lines(self):
        """The scene mark's line while it stands, and a catch-up for anyone who joined (scene.py)."""
        lines = [SC.SET_SCENE.format(why=self.scene_due)] if self.scene_due else []
        self.scene_asked = self.scene_due          # this turn's reply answers it
        joined, pcs = self.arrivals.take()
        if pcs:                                     # what each joiner can see, from the table's state (walls only)
            joined += SC.table_views(B.TABLE.get("views"), self.mode, B.TABLE.get("mode"), pcs)
        if lines or joined:
            B.log(f"table lines ({self.mode}): " + " | ".join(l[:90] for l in lines + joined))
        return "\n".join(lines + joined)

    def _looks_lines(self):
        """Where a token's look and its NPC card disagree (looks.py); [] when all agree or nothing is known."""
        chk = B.LOOKS.get(self.mode)
        if chk is None:
            return []
        try:
            lines = chk.lines(N.load_cached(B.SANDBOX_NPC_DIR if self.mode == "tutorial" else B.NPC_DIR, B.log))
        except Exception as e:
            B.log(f"looks lines error: {e!r}")
            return []
        if lines:
            B.log(f"token looks: {len(lines)} line(s) for the DM ({self.mode})")
        return lines
    def _take_prefix(self):
        """The blocks waiting for the top of the next prompt, used up."""
        parts, self.prefix = list(self.prefix), []
        with self.lock:
            told, self.roll_told = self.roll_told, []
        if told:                                     # what the roll desk told since the DM's last prompt
            parts.insert(0, RD.told_block(told))
        blows = self._blow_block()                   # and the routine blows code told (#88)
        if blows:
            parts.insert(0, blows)
        if self.squeezed:
            self.squeezed = False
            keep = int(RF.load_config(B.REFRESH_CONFIG)["keep_exchanges"])
            with self.lock:
                groups = RF.exchanges(self.state["history"], keep, drop_unanswered=True)
            parts.append(RF.squeeze_block(self.mode, os.path.isfile(B.note_path(self.mode)), groups))
            B.log(f"{self.mode}: the squeeze block rides on this prompt ({len(groups)} exchanges)")
        return "\n\n".join(parts)

    def _adventure_block(self, texts, c, peek=False, scene=None):
        """Scene notes from a loaded adventure for this prompt, and on a conversation's first prompt the started
        adventures (adventures.py, issue #55). Campaign only: packs are never loaded into the sandbox. Prompt only,
        never the history, the chat or a player's panel. "adventure_notes" in watch-config.json switches it off."""
        if self.mode != "campaign" or not c.get("adventure_notes", True):
            return ""
        if scene is None:
            scene = B.TABLE.get("scene") if B.TABLE.get("mode") in (None, self.mode) else None
        with B.ADVENTURE_LOCK:
            state = dict(B.ADVENTURE_STATE.get(self.mode) or {})
        try:
            block = self.adventures.block(scene, [t for t in texts if t], state,
                                          first=not peek and not self.state.get("session_id"), peek=peek)
        except Exception as e:
            B.log(f"adventure block error: {e!r}")
            return ""
        if block and not peek:
            B.log(f"adventures: {sum(1 for l in block.splitlines() if l.startswith('scene: '))} scene note(s) "
                f"handed to the DM ({len(block)} chars)")
        return block

    def _world_block(self, texts, c, said_text="", extra=(), scene=None, names=True):
        """The world cards this prompt brings (world_cards.py, #114): {"block", "npcs" (a place's people and tied NPCs,
        for the NPC block), "handed", "place"}. texts: everything the prompt carries that may name a card; said_text:
        the prompt's text, of which only players' own lines count for words (pages.said_by); extra: a fresh
        conversation's note and kept exchanges. Each mode has its own cards: world\\ and sandbox\\world\\. Prompt
        only, never the history, the chat or a player's panel. "world_cards" in watch-config.json switches it off."""
        first = not self.state.get("session_id")
        if not c.get("world_cards", True):
            if first:
                self._world().meant.clear()        # NPCs pointed to by meaning: once a conversation, cards on or off
            return B.WC_NONE
        if scene is None:
            scene = B.TABLE.get("scene") if B.TABLE.get("mode") in (None, self.mode) else None
        try:
            npcs = N.load_cached(B.SANDBOX_NPC_DIR if self.mode == "tutorial" else B.NPC_DIR, B.log)
            got = self._world().block([t for t in texts if t], said=PG.said_by(said_text) if said_text else (),
                                      scene=scene, first=first, extra=[x for x in extra if x], npcs=npcs, names=names)
        except Exception as e:
            B.log(f"world card block error: {e!r}")
            return B.WC_NONE
        if got["handed"] or got["npcs"]:
            self.turn_world = self.turn_world + got["handed"]
            B.log(f"world cards ({self.mode}): {', '.join(got['handed']) or 'none'} brought"
                + (f", people {', '.join(got['npcs'])}" if got["npcs"] else "") + (f" (at {got['place']})" if got["place"] else "")
                + (" and the list of names" if first and names else ""))
        return got

    def _meaning_line(self, said_text, texts, world, c):
        """The "[Maybe meant ...]" line this prompt carries ("" for none; meaning.py, #114 Build 3): a card whose
        name, aliases and about (an NPC's name, looks, role and place) mean what a player said in other words. Only
        players' own lines and whispers (pages.said_by), never the summary; not a card this prompt already brought
        (world["wanted"], a place's people, an NPC named in it), each once a conversation (the world recall's
        `meant`). Not loaded, switched off, slow or failing: "" and names work as before."""
        if B.MEANING is None or not said_text:
            return ""
        try:
            out, picks, why, ms = B.meaning_pick(self.mode, said_text, texts, world, self._world(), c)
        except Exception as e:
            B.log(f"meaning ({self.mode}): {e!r}")
            return ""
        if why and why not in ("off", "held", "not ready"):
            B.log(f"meaning ({self.mode}): no line this prompt: {why} ({ms} ms)")
        if picks:
            self.turn_meaning += len(picks)
            B.log(f"meaning ({self.mode}): {', '.join(e['slug'] for e in picks)} pointed to ({ms} ms)")
        return out

    def _npc_block(self, texts, c, rec=None, brought=(), names=True):
        """The NPC card block for this prompt ("" when there is nothing to hand over). Each mode has its
        own cards: npcs\\ for the campaign, sandbox\\npcs\\ for the sandbox; never the other's.
        rec: the fight desk's own recall (it has its own conversation, so its own handed cards). brought: NPC slugs a
        world card brings (a place's people, its ties: #114), after the NPCs the prompt names."""
        desk = rec is not None
        rec = rec or (B.NPCS if self.mode == "campaign" else B.NPCS_SANDBOX)
        if rec is None or not c.get("npc_cards", True):
            return ""
        try:
            first = not desk and not self.state.get("session_id")
            block = rec.block([t for t in texts if t], first=first, in_play=B.adventures_in_play(self.mode),
                              brought=() if desk else brought, names=names)
        except Exception as e:
            B.log(f"NPC card block error: {e!r}")
            return ""
        if block:
            n = sum(1 for l in block.splitlines() if l.startswith("Card:") or "| Card: " in l)
            B.log(f"NPC cards: {n} card(s) handed to the DM{' and the list of names' if first and names else ''}")
        nem = self._nemesis_block(texts, first, desk)
        return "\n".join(x for x in (block, nem) if x)

    def _speech(self, desk=None):
        """This conversation's memory of the speech entries it was handed (speech.py, #206): the DM's, or the fight
        desk's own, one for each fight."""
        holder = self if desk is None else desk
        rec = getattr(holder, "speech_rec", None)
        if rec is None:
            rec = holder.speech_rec = SP.Recall(os.path.join(B.DM_DIR, "speech"), lambda m: B.log(f"{m} ({self.mode})"))
        return rec

    def _speech_heard(self, text):
        """A reply went out (the DM's, or the fight desk's in its fight): the names it voiced are read next prompt.
        Never holds a reply up."""
        try:
            self._speech(self.turn_desk).heard(text)
        except Exception as e:
            B.log(f"speech ({self.mode}): the voiced names were not read: {e!r}")

    def _speech_block(self, texts, c, desk=None, extra=None, order=()):
        """How the people on this prompt talk (speech.py, #206): the entries for the NPC cards the prompt names and a
        fight's foes (order: the names of its Initiative order), the names the writer voiced in its last reply, and
        whoever a player's character can see on the map (view.js's list in the table's state). Never a player's
        character. Three entries at most, each once a conversation. Prompt only, never the history, the chat or a
        player's panel. "speech" in watch-config.json switches it off."""
        try:
            rec = self._speech(desk)
            on = B.speech_on(c)
            first = desk is None and not self.state.get("session_id")
            rows, seen = [], []
            if on:
                if c.get("npc_cards", True):
                    cards = N.load_cached(B.SANDBOX_NPC_DIR if self.mode == "tutorial" else B.NPC_DIR, B.log)
                    in_play = B.adventures_in_play(self.mode)
                    rows += [SP.from_card(x) for x in N.match("\n".join(t for t in texts if t), cards)
                             if not N.out_of_play(x, in_play)][:SP.MAX_SPEAKERS]
                rows += [SP.speaker(n, n) for n in order]
                if B.TABLE.get("talkers_mode") == self.mode and B.TABLE.get("mode") in (None, self.mode):
                    seen = [SP.from_token(r) for r in B.TABLE.get("talkers") or []]
            got = rec.block(rows, first=first, on=on, seen=seen, never=self._pc_names(extra))
        except Exception as e:
            B.log(f"speech block error: {e!r}")
            return ""
        if got["block"]:
            B.log(f"speech ({self.mode}{', fight desk' if desk else ''}): {', '.join(got['handed']) or 'no new entry'} "
                  f"handed ({len(got['block'])} chars)")
        return got["block"]

    def _luck_pass(self):
        """The reply to a "Held for a nemesis's Fortune" prompt has ended (nemesis traits #98 Build 2): one chore after
        the reply's own Do lines tells the fight engine, which lets the hit land unless a luck line took it."""
        try:
            time.sleep(1.5)                          # the reply's own Do chores are queued first (run_lines threads)
            B.CHORES.add(self.mode, "do", {"lines": [dict(NM.PASS_LINE)], "by": "code", "seq": None}, why="a held hit: the reply ended")
            B.log(f"nemeses ({self.mode}): the reply to a held hit ended: the engine is told")
        except Exception as e:
            B.log(f"nemesis hold error: {e!r}")

    def _nemesis_block(self, texts, first=False, desk=False):
        """A named Orc or Goblin leader's line (nemeses.py, #98), after the cards: "" unless the prompt names one.
        The fight desk has its own conversation and no memory here: it is handed the line each time."""
        try:
            with B.NEMESIS_LOCK:
                leaders = list(B.NEMESIS_STATE.get(self.mode) or [])
            if not leaders:
                return ""
            if desk:
                rec = NM.Recall()
            else:
                rec = getattr(self, "nemesis_recall", None)
                if rec is None:
                    rec = self.nemesis_recall = NM.Recall()
            out = rec.block([t for t in texts if t], leaders, first=first, sandbox=self.mode == "tutorial")
        except Exception as e:
            B.log(f"nemesis block error: {e!r}")
            return ""
        if out:
            B.log(f"nemeses ({self.mode}): {len(out.splitlines()) - 1} line(s) handed to {'the fight desk' if desk else 'the DM'}")
        return out
