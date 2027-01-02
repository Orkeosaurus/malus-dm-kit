"""The Rule Zero check (rule_zero.py, brief project-files/briefs/rule-zero-check.md, issue #127): what the DM and its
desks write is read before the table sees it, and a line that acts for a player character is cut.

A part of bridge.py, which holds the map and the rules of the parts.
"""
import datetime as dt
import glob, itertools, os, threading, time
import blows as BL
import gate as G
import npc_cards as N
import rule_zero as Z
import scene as SC
import table_hand as TH
import usage_report as UR
import watch as W

import bridge as B


class TurnGone(Exception):
    """The turn whose words were being read is over (a new session, or the fight desk out of time): they are not shown."""


def rule_zero_crew():
    """The check's own warm processes (main()). They start with the first turn of a mode that has the check on."""
    def make(job):
        return Z.gate(usage_log=B.USAGE_LOG, log=B.log, job=job,
                      per_hour=lambda: Z.config(B.HAND.cfg() if B.HAND else {})["per_hour"])
    return Z.Crew(make, log=B.log)


def rule_zero_held(mode):
    """The PC test's own switch for this mode while it lasts: {set, limit, until}, else None."""
    held = B.RULE_ZERO_HOLD.get(mode)
    return held if held and time.time() < held["until"] else None


def rule_zero_status():
    """GET /rule-zero: the switches, the PC test's own, whether the processes are warm, tonight's counts (a night as the
    usage report has it). Never a word of what was read."""
    now, crew = time.time(), B.RULE_ZERO
    since = dt.datetime.combine(UR.night_of(now), dt.time(UR.NIGHT_STARTS)).timestamp()
    held = {m: B.rule_zero_held(m) for m in ("tutorial", "campaign")}
    return {"rule_zero": Z.config(B.HAND.cfg() if B.HAND else {}),
            "held": {m: {**h, "until": round(h["until"] - now)} for m, h in held.items() if h},
            "ready": bool(crew and crew.ready()), "warm": sum(g.ready() for g in crew.gates()) if crew else 0,
            "tonight": Z.tally(Z.records(B.RULE_ZERO_LOG, since))}


def rule_zero_hold(data):
    """POST /rule-zero {mode, set: off | watch | cut, seconds, limit?} (the PC test): this mode's switch for that long,
    whatever hand-config.json says, and its own time limit for a read; seconds 0 lets go. Never written to a file."""
    m = "tutorial" if data.get("mode") == "tutorial" else "campaign"
    if data.get("set") not in Z.MODES:
        return {"ok": False, "why": "set is off, watch or cut"}
    try:
        n = max(0.0, min(3600.0, float(data.get("seconds", 300))))
        limit = min(10.0, max(0.01, float(data["limit"]))) if data.get("limit") is not None else None
    except (TypeError, ValueError):
        return {"ok": False, "why": "seconds and limit are numbers"}
    B.RULE_ZERO_HOLD.pop(m, None)
    if n:
        B.RULE_ZERO_HOLD[m] = {"set": data["set"], "limit": limit, "until": time.time() + n}
        if data["set"] != "off" and B.RULE_ZERO is not None:
            B.RULE_ZERO.wake()
    B.log(f"rule zero check ({m}): {data['set']} for {round(n)} s (PC test)" if n
          else f"rule zero check ({m}): the test's switch is lifted")
    return {"ok": True, "mode": m, "set": data["set"] if n else None, "seconds": round(n), "limit": limit}


def rule_zero_kill():
    """POST /rule-zero {kill: true} (the PC test): its processes end; replies go out as written until fresh ones are warm."""
    if B.RULE_ZERO is None or not B.RULE_ZERO.ready():
        return {"ok": False, "why": "no warm process"}
    B.RULE_ZERO.close()
    B.log("rule zero check: the warm processes were ended (POST /rule-zero kill)")
    return {"ok": True}


def read_record(path):
    """A file of the records as text, "" when there is none. An odd byte in one leaves no reply unread."""
    try:
        with open(path, encoding="utf-8-sig", errors="replace") as f:
            return f.read()
    except OSError:
        return ""


def read_filed(folder, log=None):
    """What every record file of a folder says, a rule_zero.Filed for each sentence (the loader npc_cards.cached wants)."""
    names = (os.path.basename(path) for path in sorted(glob.glob(os.path.join(glob.escape(folder), "*.md"))))
    return tuple(itertools.chain.from_iterable(Z.filed_lines(B.read_record(os.path.join(folder, name))) for name in names
                                               if name.lower() != "readme.md" and not name.startswith("_")))


def old_records(mode, log_path):
    """What the folders beside a mode's log say of the past (#175): the sessions the log no longer holds (sessions.py), the scene
    summaries and the cards. Each is read again only when a file in it changed. Not arc\\: an old plan tells no history."""
    folders = (os.path.join(os.path.dirname(log_path), "sessions"), B.scene_folder(mode),
               B.SANDBOX_NPC_DIR if mode == "tutorial" else B.NPC_DIR, B.world_folder(mode))
    return tuple(itertools.chain.from_iterable(N.cached(f, B.read_filed, B.log) for f in folders))


class RuleZeroPart:
    """Methods of bridge.DM. The Rule Zero check on what the table is about to see."""

    def rule_zero_cfg(self):
        """(off | watch | cut, the seconds a reply may be held) for this mode: hand-config.json "rule_zero", or the PC
        test's own switch while it lasts; off without its processes."""
        if B.RULE_ZERO is None or B.HAND is None:
            return "off", 0
        c, held = B.HAND.cfg(), B.rule_zero_held(self.mode)
        seconds = Z.config(c)["seconds"]
        return (held["set"], held["limit"] or seconds) if held else (Z.mode_of(c, self.mode), seconds)

    def _rz_wake(self):
        """A turn begins or a player types: the processes start when none run (they are let go after ten idle minutes)."""
        try:
            if self.rule_zero_cfg()[0] != "off":
                B.RULE_ZERO.wake()
        except Exception as e:
            B.log(f"rule zero check ({self.mode}): not woken: {e!r}")

    def _rz_turn(self):
        """A turn the table may see begins: nothing cut, nothing sent, nothing held yet."""
        self.turn_cuts, self.turn_whispers, self.turn_blow_lines, self.rz_spent = [], 0, False, 0.0
        self.turn_joined = []
        self._rz_wake()

    def _rz_prompt(self, prompt):
        """The prompt of the turn that just began: whom it asks a private catch-up for."""
        self.turn_joined = SC.joined_in(prompt)

    def _rz_forget(self):
        self.rz_kept, self.rz_told, self.rz_owed = [], [], None

    # ---------- what the check is given ----------
    def _rz_seats(self):
        """Who plays whom, the logins that are in first: [{name, pc, species, career, ...}] from hand.js's list; while a
        guided tutorial runs, the characters its players picked."""
        users = [u for u in (B.HAND_STATE.get(self.mode) or {}).get("users") or [] if isinstance(u, dict)]
        run = B.tutorial_load() if self.mode == "tutorial" else None
        if run is not None:
            by = {u.get("name"): u for u in users}
            users = [{**by.get(login, {}), "name": login, "pc": pc} for login, pc in (run.get("claims") or {}).items()]
        return sorted((u for u in users if u.get("pc")), key=lambda u: not u.get("active"))

    def _rz_party(self):
        """The player characters: each login's, and those an "In view" block names whose player has no login. One that fell
        to Chaos is the DM's now, and in neither."""
        party = {}
        for u in self._rz_seats():
            party.setdefault(G.first_name(u["pc"]).lower(), {"name": u["pc"], "player": u.get("name"),
                                                             "species": u.get("species"), "career": u.get("career")})
        views = B.TABLE.get("views") if B.TABLE.get("mode") in (None, self.mode) else None
        for name in views if isinstance(views, dict) else ():
            party.setdefault(G.first_name(name).lower(), {"name": str(name), "player": None})
        return list(party.values())

    def _rz_keep(self, new):
        """Kept for the check for ten minutes: what a player did or said, or code told of a PC, that no history entry holds."""
        with self.ev_lock:
            self.rz_kept = Z.keep_hands(self.rz_kept, new)

    def _rz_hands(self, events, now):
        """What these events (watch.py) tell of the PCs: their players' own hands (a token moved, a door, a point spent, a thing
        gained), and what code tells the DM (a craft boarded by a panel button, Wounds, a Condition)."""
        try:
            if self.rule_zero_cfg()[0] != "off" and any(e.get("kind") in (*Z.HAND_KINDS, *Z.CODE_KINDS) for e in events):
                seats, party = self._rz_seats(), self._rz_party()
                self._rz_keep([h for h in (Z.hand(e, seats, now) or Z.by_code(e, party, now) for e in events) if h])
        except Exception as e:
            B.log(f"rule zero check ({self.mode}): the players' moves were not kept: {e!r}")

    def _rz_entries(self):
        """The conversation before what this turn is about to show (its own early beat left out), and the game's own record."""
        with self.lock:
            hist, whispers = list(self.state["history"]), list(self.state.get("whispers") or [])
        log_path = self._log_path()
        text = B.read_record(log_path)
        chapters = B.read_record(os.path.join(os.path.dirname(log_path), "chapters.md"))
        filed = (*Z.filed_lines(text), *Z.filed_lines(chapters), *B.old_records(self.mode, log_path))
        return Z.entries(hist, self.rz_kept, whispers, {clip for clip, _ in self.turn_public}, Z.noted(text), filed)

    # ---------- the read ----------
    def _rule_zero(self, text, what, whisper=None):
        """These words as they may be shown: themselves, or without what acts for a player character ("" when nothing is
        left). On "watch" they are read beside the reply and only logged. what: reply, fight, roll, nudge, watch or
        whisper; whisper: whom it is for. Raises only TurnGone, and self.lock is never held while it reads."""
        try:
            gate, seconds = self.rule_zero_cfg()
            if gate == "off":
                return text
            party, entries = self._rz_party(), self._rz_entries()
            joined = {Z.whose(pc, party) for pc in self.turn_joined} - {""}
            if whisper and joined and all(Z.whose(n, party) in joined for n in whisper.split(" and ")):
                self._rz_log(Z.not_asked(text, Z.CATCH_UP), text, what, gate)
                return text
            if gate == "watch":
                threading.Thread(target=self._rz_watch, args=(text, what, party, entries, seconds), daemon=True).start()
                return text
            turn = self._rz_turn_now()
            r = B.RULE_ZERO.read(text, party, entries, self.mode, max(0.01, seconds - self.rz_spent))
            if self._rz_turn_now() != turn:
                raise B.TurnGone(f"the turn ended while its {what} was read: not shown")
            # a reply's whispers and the reply itself share the one time limit
            self.rz_spent = self.rz_spent + r["ms"] / 1000 if whisper else 0.0
            if r["empty"] and self.rz_again:          # it is the second try, and nothing is left of that either
                r.update(cuts=[], text=text, why="nothing left a second time: shown as written")
            self._rz_log(r, text, what, gate)
            if r["cuts"]:
                self.turn_cuts.append({"cuts": r["cuts"], "whisper": whisper, "empty": r["empty"]})
            return r["text"] if r["cuts"] else text
        except B.TurnGone:
            raise
        except Exception as e:
            B.log(f"rule zero check ({self.mode}) error: {e!r}")
            return text

    def _rz_turn_now(self):
        """What tells the turn under way from the next one, and this conversation from a new session's."""
        return self.turn_seq, self.turn_kind, id(self.state)

    def _rz_watch(self, text, what, party, entries, seconds):
        try:
            self._rz_log(B.RULE_ZERO.read(text, party, entries, self.mode, seconds, waits=True), text, what, "watch")
        except Exception as e:
            B.log(f"rule zero check ({self.mode}) error: {e!r}")

    def _rz_log(self, r, text, what, gate):
        """rule-zero.log gets the words, bridge.log only what was done: a page may show bridge.log."""
        G.log_line(B.RULE_ZERO_LOG, Z.record(r, text, mode=self.mode, gate=gate, what=what,
                                             tutorial=(self.mode == "tutorial" and B.tutorial_load() is not None) or None))
        if r["cuts"]:
            B.log(f"rule zero check ({self.mode}, {gate}): {what}: {len(r['cuts'])} sentence(s) "
                  f"({', '.join(dict.fromkeys(c['kind'] for c in r['cuts']))}), {r['ms']} ms")

    def _desk_deliver(self, out, desk):
        """The roll desk's words to the table: its whispers, then the rest. -> the words as they were shown (for the DM's
        "Told" block), "" when the check left nothing of them."""
        public = self._take_whispers(out)
        if public:
            public = self._deliver(public, mark={"desk": desk})
        cuts, self.turn_cuts = self.turn_cuts, []
        for c in (c for t in cuts for c in t["cuts"]):
            out = out.replace(c["before"], c["after"], 1)
        return out if public or self.turn_whispers or not cuts else ""

    # ---------- after the reply ----------
    def _rz_settle(self):
        """The DM's reply (or the fight desk's) is out. What was cut goes on its writer's next prompt as one line each; when
        nothing of the reply was shown, it is written again as soon as this turn ends (_rz_write_again)."""
        cuts, self.turn_cuts = self.turn_cuts, []
        if cuts and not self.turn_public and not self.turn_whispers and any(t["empty"] for t in cuts):
            # a whisper's answer, or a reply that was whispers alone, stays with whom it was for
            whisper = self.turn_whisper or (" and ".join(dict.fromkeys(t["whisper"] for t in cuts))
                                            if all(t["whisper"] for t in cuts) else None)
            self.rz_owed = self._item("raw", Z.again_block([c for t in cuts for c in t["cuts"]], whisper), whisper)
            self.turn_outcome = self.turn_outcome or "nothing"         # (an early beat alone: the fight desk did answer)
            B.log(f"rule zero check ({self.mode}): nothing was left of the reply: it is written again")
        elif cuts:
            with self.lock:
                self.rz_told.extend((self.turn_desk, Z.told_line(t["cuts"], t["whisper"])) for t in cuts)
        if self.turn_blow_lines:
            self.turn_blow_lines = False
            if self.rule_zero_cfg()[0] != "off":
                threading.Thread(target=self._rz_blow_lines, args=(self.turn_seq,), daemon=True).start()

    def _rz_write_again(self):
        """On the worker, right after a turn: a reply of which nothing was left is written again before any line that waits,
        one time. What is emptied in that second turn goes out as written."""
        item, self.rz_owed = self.rz_owed, None
        if item is None:
            return
        self.rz_again = True
        try:
            self._one(item)
        finally:
            self.rz_again, self.rz_owed = False, None

    def _rz_tell(self, desk=None):
        """The lines about what was cut that wait for this writer's prompt (the DM's, or this fight desk's), used up. A
        closed desk's are nobody's any more."""
        with self.lock:
            mine = [line for d, line in self.rz_told if d is desk]
            self.rz_told = [(d, line) for d, line in self.rz_told if d is not desk and (d is None or d is self.desk)]
        return mine

    def _rz_report_top(self, desk):
        """The same for the fight desk's last prompt, its report: on top of it."""
        mine = self._rz_tell(desk)
        return W.HEADER + "\n" + "\n".join(mine) + "\n\n" if mine else ""

    def _rz_blow_lines(self, turn):
        """The blow lines this turn wrote, read once in the background, each filled in as if it had happened: one that
        acts for a player character leaves the set, and the holder's next prompt says so (blows.Book.notice)."""
        try:
            party, gate = self._rz_party(), self.rule_zero_cfg()[0]
            lines = [x for x in self.blow_book.lines if x.get("turn") == turn and not x["used"]]
            if not party or not lines or gate == "off":
                return
            pc = G.first_name(party[0]["name"])
            told = [(x, *BL.sample(x, pc)) for x in lines]
            text = "\n\n".join(line for _, line, _ in told)
            dice = [{"role": "roll", "text": f"{TH.FIGHT_LINE}] {d}"} for d in dict.fromkeys(d for _, _, d in told)]
            r = B.RULE_ZERO.read(text, party, dice, self.mode, Z.BLOW_LINES_SECONDS, waits=True)
            self._rz_log(r, text, "blow lines", gate)
            if gate == "cut":
                for x, line, _ in told:
                    if any(c["before"] in line for c in r["cuts"]):
                        self.blow_book.drop(x, "it tells what the player's character does beyond the roll")
        except Exception as e:
            B.log(f"rule zero check ({self.mode}): the blow lines were not read: {e!r}")

    def rule_zero_plant(self, text):
        """POST /rule-zero {mode: tutorial, plant} (the PC test, the sandbox only, while its own switch is on): a reply as
        the DM would write it, taken to the table by the same road, with no DM turn."""
        if self.mode != "tutorial" or not B.rule_zero_held(self.mode):
            return {"ok": False, "why": "only in the sandbox, while the test's switch is held"}
        if self.desk is not None or self.desk_pending is not None or not str(text or "").strip():
            return {"ok": False, "why": "a fight is on, or no words"}
        self.inbox.put(("rzplant", str(text)))
        return {"ok": True}

    def _rz_plant(self, text):
        c = B.cfg()
        self._begin_turn("raw", None)
        self.turn_text = [text]
        try:
            public = self._take_whispers(self._take_do(text))    # (its fight lines are played in order, as any reply's)
            if public:
                self._deliver(public)
            self.turn_outcome = "spoke" if self.turn_public or self.turn_whispers else "nothing"
            self._rz_settle()
        except Exception as e:
            B.log(f"rule zero check ({self.mode}): the planted reply failed: {e!r}")
        self._end_turn("raw", c)
