"""A reply the news overtook is not shown; a test's results wait a moment for one another (overtaken.py, #201).

A part of bridge.py, which holds the map and the rules of the parts.
"""
import time
import fight_desk as FD
import gather as GA
import overtaken as OV
import refresh as RF
import roll_desk as RD
import scene as SC
import watch as W

import bridge as B


class OvertakenPart:
    """Methods of bridge.DM. A reply the news overtook is not shown; a test's results wait a moment for one another."""

    # ---------- the last reply's fight lines ----------
    def _still_playing(self, now=None):
        """The block that names the fight lines the table has not carried out yet, or "". The table's window says up to which
        reply it has played them (fight-run.js, on POST /hand-state); with no such window nothing is being carried out."""
        now = time.time() if now is None else now
        st = B.HAND_STATE.get(self.mode) or {}
        played = st.get("played")
        with self.lock:
            self.lines_out = [x for x in self.lines_out if now - x["t"] < OV.PLAYING_S and x["t"] > (played or 0)]
            lines = [line for x in self.lines_out for line in x["lines"]]
        if not lines or played is None or now - float(st.get("t") or 0) >= B.HAND_STATE_SECONDS:
            return ""
        B.log(f"overtaken ({self.mode}): this turn begins while {len(lines)} fight line(s) of the last reply still play")
        return OV.playing_note(lines)

    # ---------- the tests the DM asked for ----------
    def _ask_reply(self, raw):
        """This piece of a reply is out: its test lines are the asked ones now. One with none leaves them as they are (their
        rerolls still come). A line of the same turn that was read already keeps who has rolled it."""
        try:
            tests = RD.test_lines(raw, self._pc_names(), every=True)
            if not tests:
                return
            with self.lock:
                was = {t["line"]: t for t in self.asked if t["turn"] == self.turn_seq}
                same = [was.get(t["line"]) or dict(t, turn=self.turn_seq, rolled=[], held=[], since=None) for t in tests]
                late, self.asked = [t for t in self.asked if t["held"] and t not in same], same
            for t in late:
                self._ask_release(t, "the DM spoke again")
        except Exception as e:
            B.log(f"asked tests ({self.mode}) not read: {e!r}")

    def _ask_hold(self, item, f):
        """A roll on its way to the DM's turn: True when it waits a moment for the others its test names."""
        try:
            if not isinstance(f, dict) or not f.get("src"):
                return False
            r = RD.result_of(item[1], f)
            with self.lock:
                t = self._roll_match(self.asked, f, r)
                if t is None:
                    return False
                self.asked_news = (self.asked_news + [str(item[1])])[-OV.KEEP:]
                if r["pc"] not in t["rolled"]:
                    t["rolled"].append(r["pc"])
                elif not t["held"]:
                    return False                             # a reroll of a test the DM has had: it goes on at once
                want = set(t["names"])
                if t["everyone"]:                            # (as the roll desk's _roll_left: those at the table, and the panel's own word)
                    want = self._roll_party(time.time()) | {RD.first_name(n) for n in (f.get("offer") or {}).get("left") or [] if n}
                left = sorted(want - set(t["rolled"]))
                wait = float(self.gather_cfg()["roll_wait_seconds"])
                if not t["held"] and (not left or self.busy or wait <= 0 or self.desk is not None or self.desk_pending is not None):
                    return False
                t["held"].append(item)
                t["since"] = t["since"] or time.time()
            if not left:
                self._ask_release(t, "everyone it named rolled")
            else:
                B.log(f"asked test ({self.mode}): a result waits up to {wait:g} s for {', '.join(left)}")
            return True
        except Exception as e:                               # never lose a roll to the wait
            B.log(f"asked test ({self.mode}): a roll was not held: {e!r}")
            return False

    def _ask_release(self, t, why):
        with self.lock:
            items, t["held"], t["since"] = t["held"], [], None
        if items:
            self._roll_dm(items, f"asked test: {why}")

    def _ask_flush(self, why):
        """What waits goes on now (a typed line, a whisper, a new session)."""
        for t in [t for t in self.asked if t["held"]]:
            self._ask_release(t, why)

    def _ask_waiting(self):
        return any(t["held"] for t in self.asked)

    def _ask_tick(self, now):
        """Twice a second (tick): a result that has waited its moment goes on alone."""
        try:
            wait = float(self.gather_cfg()["roll_wait_seconds"])
            for t in [t for t in self.asked if t["held"] and now - (t["since"] or 0) >= wait]:
                self._ask_release(t, f"waited {wait:g} s")
        except Exception as e:
            B.log(f"asked test ({self.mode}): wait check error: {e!r}")

    # ---------- the reply that was overtaken ----------
    def _news(self):
        """(a fight has begun, [results of asked tests], {PCs whose attack is in, or whose turn is over}) of what waits for the
        DM's next turn."""
        with self.inbox.mutex:
            waiting = [it for x in self.inbox.queue for it in GA.expand(x)]
        said = [str(it[1]) for it in waiting if it[0] == "roll"]
        return any(SC.FIGHT_STARTED.match(t) for t in said), [t for t in said if t in self.asked_news], OV.strikers(said, self._pc_names())

    def _may_overtake(self, text):
        """A whisper's answer, the fight desk's words and "> (quiet)" always go on as they are."""
        return bool(str(text or "").strip() and self.turn_desk is None and not self.turn_whisper
                    and self.turn_kind in ("player", "raw", "roll") and not W.is_quiet_reply(text))

    def _overtaken(self, text):
        """Why these words of the running turn must not be shown any more, or None. The reply after one that was held back
        is shown, less what is wrong in it (_trimmed)."""
        if self.held_back or not self._may_overtake(text):
            return None
        start, results, blows = self._news()
        if start and self._briefed(text):
            start = False                                    # the fight desk's fight: its brief must arrive
        return OV.wrong_now(text, start, results, self.turn_asked, blows, RF.starts_fight(text))

    def _trimmed(self, text):
        """These words without the sentences that the news makes wrong: what the guard above let through after a reply it held
        back, and a turn asked for whose shot waits on Fortune (the digest's news: no turn of the DM's comes of it)."""
        if not self._may_overtake(text):
            return text
        _, results, blows = self._news()
        with self.ev_lock:
            holds = [e.get("line") for e in self.events if isinstance(e, dict) and e.get("kind") == "hold" and e.get("line")]
        pcs = self._pc_names()
        left, cut = OV.trim(text, results, blows | OV.strikers(holds, pcs), pcs)
        if cut:
            B.log(f"overtaken ({self.mode}): not shown of the reply: " + " ".join(cut)[:300])
            if left:
                self.prefix.append(OV.trim_note(cut))
        return left

    def _briefed(self, text):
        return bool(self.turn_brief or FD.take_brief(str(text or ""))[1])

    def _fight_wait(self, text):
        """The piece of this reply the table has read starts a fight: the rest waits for the tracker's word, at most
        START_WAIT seconds from then. On the reader's thread; raises TurnGone when the turn ends meanwhile."""
        if not self.start_shown_at or self.held_back or self._briefed(text) or not B.hand_alive():
            return
        turn = self._rz_turn_now()
        while time.time() < self.start_shown_at + OV.START_WAIT:
            with self.inbox.mutex:
                there = any(it[0] == "roll" and OV.RUNNING.match(str(it[1])) for x in self.inbox.queue for it in GA.expand(x))
            if there:
                return
            time.sleep(0.1)
            if self._rz_turn_now() != turn:
                raise B.TurnGone("the turn ended while its reply waited for the fight to begin: not shown")

    def _hold_back(self, text, why):
        """Nothing of these words is shown or run: the DM's next turn, which the news has, says so on top. -> what of the
        reply the table did read, as the DM wrote it."""
        self.turn_text = self.turn_text[:self.delivered]
        self.prefix.append(OV.note(why, shown=self.early_sent))
        self.turn_outcome = "overtaken"
        B.log(f"overtaken ({self.mode}): {why}, so {len(text)} chars of the reply are not shown: " + " ".join(text.split())[:200])
        return "\n\n".join(self.turn_text).strip()

    def _over_turn(self, prompt):
        """A DM turn begins: does it answer a result of the asked tests?"""
        self.turn_asked = any(t in str(prompt or "") for t in self.asked_news)

    def _over_end(self, kind):
        """A turn ends: only one reply in a row is held back."""
        if kind in ("player", "raw", "roll"):
            self.held_back = self.turn_outcome == "overtaken"

    def _early_out(self, raw):
        """An early beat was shown (raw: as the DM wrote it): its test lines count from now, and so does its fight."""
        self._ask_reply(raw)
        if RF.starts_fight(raw):
            self.start_shown_at = time.time()
