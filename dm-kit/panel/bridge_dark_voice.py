"""Corruption whispers (dark_voice.py, brief project-files/briefs/corruption-whispers.md, issue #187): when the DM is told that
something may whisper to a character, its answer taken to that player alone, the bargain's answer told back.

A part of bridge.py, which holds the map and the rules of the parts.
"""
import time
import dark_voice as DV
import refresh as RF
import rule_zero as Z

import bridge as B


def dark_rows(mode):
    """The PCs with Corruption whose players are in, as the table's window last reported them (dark-voice.js); [] when it has gone
    quiet."""
    st = B.HAND_STATE.get(mode) or {}
    return st.get("dark") or [] if time.time() - float(st.get("t") or 0) < B.HAND_STATE_SECONDS else []


def dark_sheet(mode):
    """This session's count; the caller holds B.DARK_LOCK."""
    return DV.Sheet(B.DARK_FILE, mode, gap_seconds=float(B.do_cfg(mode)["session_gap_hours"]) * 3600)


class DarkVoicePart:
    """Methods of bridge.DM. Corruption whispers: something outside a corrupted character speaks to its player."""

    # ---------- when ----------
    def _dark_calm(self):
        """A quiet moment for the table: no fight, no test waiting, no break, no lesson, and session zero is behind it."""
        return (self.state.get("table_state", "play") == "play" and self.desk is None and self.desk_pending is None
                and not self.roll_pending and not self._fight_on()
                and not (self.mode == "tutorial" and B.tutorial_load() is not None) and not self.session_zero())

    def _dark_talking(self, rows, now):
        """The keys of the characters with a private talk open: a whisper either way in the last minutes."""
        with self.lock:
            recent = [w for w in self.state.get("whispers") or [] if now - float(w.get("t") or 0) < DV.TALK]
        heard = [n for w in recent for n in [w.get("pc"), *(w.get("to") or [])] if n]
        return {DV.key((DV.row_of(rows, n) or {"pc": n})["pc"]) for n in heard}

    def _dark_lines(self, kind):
        """For the DM's own prompt (never a desk's): what it must hear of its last voices, and at a quiet moment, on a player's
        own line, that something may whisper to a PC now. Never holds a prompt up."""
        with self.lock:
            lines, self.dark_told, self.dark_asked = self.dark_told, [], None
        try:
            now, rows = time.time(), B.dark_rows(self.mode)
            if kind != "player" or not rows or not B.cfg()["dark_voice"] or not self._dark_calm():
                return lines
            if self.arrivals.due:                 # this prompt asks a private catch-up for someone who joined: the next one will do
                return lines
            talking = self._dark_talking(rows, now)
            with B.DARK_LOCK:
                row = B.dark_sheet(self.mode).due(rows, now, talking)
            if row is None:
                return lines
            self.dark_asked = DV.key(row["pc"])
            B.log(f"Corruption whispers ({self.mode}): the DM may write one now")
            return lines + [DV.nudge(row, row["bargain"])]
        except Exception as e:
            B.log(f"Corruption whispers ({self.mode}) error: {e!r}")
            return lines

    def _dark_tell(self, line):
        """A line for the DM's own next prompt: the fight desk, which writes none of these, never uses it up."""
        with self.lock:
            self.dark_told.append(line)

    # ---------- the DM's answer ----------
    def _dark_refused(self, names, pc, row, now):
        """Why this voice is not sent, or None. Quiet is looked at again: the DM may answer a line of half an hour ago."""
        if len(names) != 1:
            return DV.NOT_ONE
        if row and row["off"]:
            return DV.SWITCHED_OFF
        with B.DARK_LOCK:
            if not B.dark_sheet(self.mode).asked(pc, now):
                return DV.NOT_ASKED
        reply = "\n\n".join(self.turn_text)           # a test or a fight this very reply calls for is waiting too
        if (not self._dark_calm() or RF.asks_for_roll(reply) or RF.starts_fight(reply)
                or (row and (row["owed"] or row["open"])) or DV.key(pc) in self._dark_talking([row] if row else [], now)):
            return DV.NOT_QUIET
        return None

    def _take_voice(self, names, body):
        """A [whisper <PC>] block with a "Voice:" or "Bargain:" line: sent to that player alone, in its own look and without a
        sound, when code asked for one; what it says of the character's own mind is cut first."""
        now, name = time.time(), " and ".join(names)
        row = DV.row_of(B.dark_rows(self.mode), names[0])
        pc, party = row["pc"] if row else names[0], self._rz_party()
        words, act = DV.take(body)
        why = self._dark_refused(names, pc, row, now) or (None if words else DV.NO_WORDS)
        if why:
            B.log(f"Corruption whispers ({self.mode}): one was not sent")
            return self._dark_tell(DV.not_sent(name, why))
        words, cuts = Z.outside(words, party, DV.first(pc))
        act, bad = self._dark_act(act, name, pc, party) if words else ("", [])
        if cuts or bad:
            self.turn_cuts.append({"cuts": cuts + bad, "whisper": name, "empty": not words})
        words = self._rule_zero(words, "whisper", whisper=name) if words else ""
        if not words:
            return                                # the DM hears so (_rz_settle)
        B.add_whisper(names, words, self.mode, outside=True, bargain=act or None)
        with B.DARK_LOCK:
            B.dark_sheet(self.mode).sent(pc, now, bargain=bool(act))
        self.turn_whispers += 1
        told = f"Voice: {words}" + (f"\nBargain: {act}" if act else "")
        self.note_whisper(dir="out", to=names, text=told)
        self.feed("whisper_out", to=names, text=told)
        B.log(f"Corruption whispers ({self.mode}): a voice to {name}{', with a bargain' if act else ''}")
        self.add("note", f"The DM sent {name} a private note.", secret=True, health=False)   # GM logins only

    def _dark_act(self, act, name, pc, party):
        """(the act its bargain may offer, or "", what was cut of it). The patterns alone read it, never the Rule Zero check: an
        act is what the character would do, which is what that check cuts, and here it is the player's to take or refuse."""
        if not act:
            return "", []
        with B.DARK_LOCK:
            offered = B.dark_sheet(self.mode).offered(pc)
        if offered:
            self._dark_tell(DV.no_bargain(name))
            return "", []
        return Z.outside(act, party, DV.first(pc))

    def _dark_unmarked(self, names):
        """An ordinary whisper to the PC whose voice this very prompt asked for: it goes out as the DM's own, and the DM hears how
        a voice is written, in case it was meant as one."""
        if self.dark_asked and any(DV.key((DV.row_of(B.dark_rows(self.mode), n) or {"pc": n})["pc"]) == self.dark_asked for n in names):
            self.dark_asked = None
            self._dark_tell(DV.unmarked(" and ".join(names)))

    # ---------- POST /dark-voice ----------
    def dark_op(self, data):
        """{mode, op}: answer (dark-voice.js: a player took or refused the bargain: the DM is told); state (the session's count and
        the rows). For the PC test, in the sandbox only: ask (code's own ask for {pc} stands now), shift ({minutes}: the session's
        clock, and that of its private talks, moved on) and reset (the count, and what the DM has still to hear of its voices)."""
        op, now = str(data.get("op") or "state"), time.time()
        if op == "answer" and data.get("state") in ("taken", "refused"):
            self._dark_tell(DV.answered(data.get("pc"), data.get("act"), data["state"], data.get("value"), data.get("max")))
            B.log(f"Corruption whispers ({self.mode}): a bargain {data['state']}; the DM's next prompt says so")
            return {"ok": True}
        if op not in ("state", "ask", "shift", "reset") or (op != "state" and self.mode != "tutorial"):
            return {"ok": False, "error": "op is state, answer (taken or refused), or in the sandbox ask, shift or reset"}
        calm = self._dark_calm()
        if op == "shift":
            with self.lock:
                for w in self.state.get("whispers") or []:
                    w["t"] = float(w.get("t") or 0) - float(data.get("minutes") or 0) * 60
        elif op == "reset":
            with self.lock:
                self.dark_told = []
        with B.DARK_LOCK:
            sheet = B.dark_sheet(self.mode)
            if op == "ask":
                sheet.ask(str(data.get("pc") or ""), now)
            elif op == "shift":
                sheet.shift(float(data.get("minutes") or 0) * 60)
            elif op == "reset":
                sheet.forget()
            return {"ok": True, "session": sheet.load(), "rows": B.dark_rows(self.mode), "told": len(self.dark_told), "calm": calm}
