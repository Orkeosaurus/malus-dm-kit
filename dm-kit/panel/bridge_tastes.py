"""What each player enjoys (tastes.py) and spotlight moments (spotlight.py).

A part of bridge.py, which holds the map and the rules of the parts.
"""
import json, os, time
import practice as PR
import scribe as S
import spotlight as SP
import tastes as TS

import bridge as B


# ---------- what each player enjoys (tastes.py, issue #77) ----------
def tastes_log(msg):
    B._append(B.TASTES_LOG, msg)


def tastes_players(mode):
    """The logins at the table that play a PC (hand.js), as {name: PC}; never the hidden Claude login, nor a Gamemaster
    login whose character is played from a login of its own at the table (one player, not two)."""
    st = B.HAND_STATE.get(mode) or {}
    us = [u for u in st.get("users") or [] if isinstance(u, dict) and u.get("pc") and u.get("name")
          and u["name"] != TS.CLAUDE and u.get("active", True)]
    played = {u["pc"] for u in us if not u.get("gm")}
    at = {u["name"]: u["pc"] for u in us if not (u.get("gm") and u["pc"] in played)}
    if mode == "tutorial" and B.practice_on():       # a practice table is the stand-ins alone: the Gamemaster window
        logins = set(PR.load_config()["logins"])   # that carries their lines plays nobody there (PC step 12-18)
        at = {n: pc for n, pc in at.items() if n in logins}
    return at


def practice_on():
    return B.PRACTICE is not None and getattr(B.PRACTICE, "state", "idle") != "idle"


def notes_for(mode):
    """The notes a mode's DM is handed: the players' own, or, in the sandbox while a practice night is on, the
    stand-ins' (players/practice/), so no real note is at a practice table and no stand-in's at a real one."""
    return B.practice_notes() if mode == "tutorial" and B.practice_on() else B.TASTES


def tastes_block(mode):
    """The DM's block: every player with a note, and each player at the table with none ("" when off or nobody)."""
    try:
        if not B.TASTES.cfg()["on"]:
            return ""
        at = B.tastes_players(mode)
        return B.notes_for(mode).block(players=list(at), pcs=at)
    except Exception as e:
        B.log(f"tastes block error: {e!r}")
        return ""


# ---------- spotlight moments (spotlight.py, issue #100 Build 2) ----------
def spot_on():
    if not B.SPOT_LIVE:
        return False
    c = B.TASTES.cfg()
    return bool(c["on"] and c["spotlight"])


def spot_players(mode):
    """Who is at the table, {login name: PC}: the logins that play a PC (the PC test's made-up table in its place)."""
    t = B.SPOT_TEST_TABLE.get(mode)
    return dict(t) if t else B.tastes_players(mode)


def spot_sheet(mode):
    """The mode's sheet. A practice night's is kept apart, in players/practice/, as the practice notes are (#100
    section 9): a stand-in is never on the real players' sheet."""
    notes = B.notes_for(mode)
    over = PR.load_config().get("spotlight_clock") if mode == "tutorial" and B.practice_on() else None
    return SP.Sheet(os.path.join(notes.folder, f"spotlight-{mode}.json"), notes,
                    gap_seconds=float(B.do_cfg(mode)["session_gap_hours"]) * 3600, over=over if isinstance(over, dict) else None)


def _spot_counts():
    with B.SPOT_LOCK:
        return {m: B.spot_sheet(m).counts() for m in ("campaign", "tutorial")}


def spot_story(mode):
    try:
        if B.spot_on():
            with B.SPOT_LOCK:
                B.spot_sheet(mode).story(B.spot_players(mode), time.time())
    except Exception as e:
        B.log(f"spotlight story error ({mode}): {e!r}")


def spot_line(mode, name):
    try:
        if name and B.spot_on():
            with B.SPOT_LOCK:
                B.spot_sheet(mode).line(name, B.spot_players(mode), time.time())
    except Exception as e:
        B.log(f"spotlight line error ({mode}): {e!r}")


def _tastes_state():
    try:
        with open(B.TASTES_STATE, encoding="utf-8") as f:
            st = json.load(f)
        return st if isinstance(st, dict) else {}
    except Exception:
        return {}


def _tastes_save_state(st):
    with open(B.TASTES_STATE + ".tmp", "w", encoding="utf-8") as f:
        json.dump(st, f, indent=1)
    os.replace(B.TASTES_STATE + ".tmp", B.TASTES_STATE)


def tastes_due(mode, now=None):
    """Session dates of this mode's feed that have ended and are not read yet (three tries, one a bridge run)."""
    if B.SCRIBE is None:
        return []
    now = time.time() if now is None else now
    items = B.SCRIBE.read_feed(mode)
    dates = S.session_dates(items)
    st = B._tastes_state()
    out = []
    for d in TS.closed_dates(dates, items, now, S.GAP_HOURS):
        rec = st.get(f"{mode}:{d}") or {}
        if rec.get("done") or int(rec.get("tries", 0)) >= B.TASTES_TRIES or (mode, d) in B.TASTES_TRIED:
            continue
        out.append(d)
    return out


def tastes_read(mode, date, force=False, ask=None, items=None, notes=None, skip=None):
    """One night's read: one Haiku call (the table hand's job "tastes"), its answer checked line by line, then merged
    into each player's note. A failed, slow, capped or switched-off read changes no note. Returns what it did (no note
    text). force: the PC test's POST /tastes {op: "read"}, any date, done or not. ask: the call (tests). items: a
    prepared night (the PC test), read as that date; the read's state is not recorded for it. notes, skip: a
    practice run read into the stand-ins' own notes (practice_tastes.py), where their lines are the ones to read."""
    notes = notes or B.TASTES
    skip = PR.load_config()["logins"] if skip is None else skip
    c = B.TASTES.cfg()
    key = f"{mode}:{date}"
    if not c["on"]:
        return {"ok": False, "error": "tastes are switched off"}
    if B.SCRIBE is None and items is None:
        return {"ok": False, "error": "no scribe feed"}
    prepared = items is not None
    if prepared:
        key = f"test:{date}"
    with B.TASTES_LOCK:
        B.TASTES_TRIED.add((mode, date))
        if prepared:
            items = [it for it in items if isinstance(it, dict)]
            dates = [date] * len(items)
        else:
            items = B.SCRIBE.read_feed(mode)
            dates = S.session_dates(items)
        night = TS.night_items(items, dates, date, skip=skip)   # never a practice login's line into a real note
        players = TS.readable(night, int(c["min_lines"]))
        st = B._tastes_state()
        rec = st.get(key) or {}
        if not players:
            st[key] = {"done": True, "tries": int(rec.get("tries", 0)), "players": 0, "t": round(time.time())}
            prepared or B._tastes_save_state(st)
            B.tastes_log(f"{mode} {date}: nobody had {c['min_lines']} lines: nothing read")
            return {"ok": True, "date": date, "players": [], "kept": 0, "dropped": 0}
        known = {p: notes.load(p) for p in players}
        prompt = TS.read_prompt(night, known, c["kinds"], players, date)
    if ask is None:
        if B.HAND is None:
            return {"ok": False, "error": "the table hand is not running"}
        ans, secs = B.HAND.ask("tastes", prompt, mode=mode, timeout=B.TASTES_READ_SECONDS)
    else:
        ans, secs = ask(prompt)
    with B.TASTES_LOCK:
        st = B._tastes_state()
        rec = st.get(key) or {}
        if ans is None:
            st[key] = {"done": False, "tries": int(rec.get("tries", 0)) + 1, "t": round(time.time())}
            prepared or B._tastes_save_state(st)
            B.tastes_log(f"{mode} {date}: the read failed or was off (try {st[key]['tries']} of {B.TASTES_TRIES}); no note changed")
            if B.HAND is not None:
                B.HAND.write_log(mode, "tastes", None, "no note changed", secs)
            return {"ok": False, "date": date, "error": "no answer"}
        got, dropped = TS.parse_read(ans, players, c["kinds"], TS.lines_by_player(night))
        if B.HAND is not None:
            B.HAND.off_menu += dropped
        kept = 0
        for p in players:
            note = notes.load(p)
            ks, kq = TS.merge(note, got.get(p) or {}, date, int(c["fade_nights"]))
            kept += ks + kq
            notes.save(note)
        st[key] = {"done": True, "tries": int(rec.get("tries", 0)) + 1, "players": len(players), "kept": kept,
                   "dropped": dropped, "t": round(time.time())}
        prepared or B._tastes_save_state(st)
    B.tastes_log(f"{mode} {date}: read {len(players)} player(s): kept {kept} line(s), dropped {dropped}"
               f"{' (forced)' if force else ''}" + (f" ({secs:.1f} s)" if secs is not None else ""))
    if B.HAND is not None:
        B.HAND.write_log(mode, "tastes", f"{len(str(ans))} chars", f"kept {kept}, dropped {dropped}", secs)
    return {"ok": True, "date": date, "players": players, "kept": kept, "dropped": dropped, "chars": len(prompt)}


def tastes_loop():
    """Once a minute: read each ended session date not read yet, one at a time (both modes, the scribe's feed)."""
    while True:
        time.sleep(60)
        try:
            if not B.TASTES.cfg()["on"] or B.HAND is None or not B.HAND.wants("tastes"):
                continue
            for m in B.lcfg()["scribe_modes"]:
                for d in B.tastes_due(m):
                    B.tastes_read(m, d)
        except Exception as e:
            B.log(f"tastes loop error: {e!r}")
            time.sleep(60)


def tastes_status():
    """Check Malus: how many players have a quiz, and the last read's date and result."""
    st = B._tastes_state()
    last = max(((k, v) for k, v in st.items() if isinstance(v, dict)), key=lambda kv: kv[1].get("t", 0), default=None)
    return {"on": B.TASTES.cfg()["on"], **B.TASTES.summary(),
            "last_read": ({"date": last[0], **last[1]} if last else None),
            "spotlight": B._spot_counts() if B.spot_on() else None}


class TastesPart:
    """Methods of bridge.DM. What each player enjoys (tastes.py) and spotlight moments (spotlight.py)."""

    # ---------- spotlight moments (spotlight.py, issue #100 Build 2) ----------
    def _take_spot(self, text):
        """"> Table: spotlight <player>[, <kind>]" marks a player's moment as given and "> Table: spotlight tally"
        asks for the night's tally; both are cut and never shown or spoken. The fight desk's are dropped."""
        text, marks, tally = SP.take_spot_lines(text)
        if not marks and not tally:
            return text
        if self.turn_desk is not None or not B.spot_on():
            B.tastes_log(f"{self.mode}: a spotlight line ignored ({'the fight desk wrote it' if self.turn_desk is not None else 'switched off'})")
            return text
        try:
            now, at = time.time(), B.spot_players(self.mode)
            with B.SPOT_LOCK:
                sheet = B.spot_sheet(self.mode)
                got = [(who, sheet.mark(who, kind, at, now)) for who, kind in marks]
            bad = [who for who, name in got if not name]
            if self.mode == "tutorial" and B.practice_on() and hasattr(B.PRACTICE, "entry"):    # a practice run's record of the mark, never its kind (#100 B3)
                for who, name in got:
                    if name:
                        B.PRACTICE.entry({"role": "mark", "text": f"> Table: spotlight {name}", "t": now})
            with self.lock:
                if bad:
                    self.spot_pending = getattr(self, "spot_pending", []) + [sheet.unknown(bad, at)]
                if tally:
                    self.spot_tally = True
            n = sheet.counts() or {}
            B.tastes_log(f"{self.mode}: {len(got) - len(bad)} spotlight mark(s) taken, {len(bad)} named nobody at the table"
                       f" ({n.get('given', 0)} of {n.get('planned', 0)} given tonight)")
        except Exception as e:
            B.log(f"spotlight mark error ({self.mode}): {e!r}")
        return text

    def _spot_block(self, first):
        """The [Spotlight tonight ...] block: on a night's first prompt and on a fresh conversation's (first)."""
        if not B.spot_on():
            return ""
        try:
            with B.SPOT_LOCK:
                sheet = B.spot_sheet(self.mode)
                block = sheet.block(B.spot_players(self.mode), time.time(), first=first)
            if sheet.closed:
                B.tastes_log(f"{self.mode}: the spotlight night of {sheet.closed['date']} is closed: "
                           f"{sheet.closed['planned']} planned, {sheet.closed['given']} given")
        except Exception as e:
            B.log(f"spotlight block error ({self.mode}): {e!r}")
            return ""
        if block:
            self._spot_sent("block", block)
            B.tastes_log(f"{self.mode}: the spotlight block went to the DM ({len(block.splitlines()) - 1} player(s))")
        return block

    def _spot_lines(self, kind):
        """The private spotlight lines this prompt carries: an answer to a mark that named nobody and the tally the
        DM asked for (any prompt with a message to answer), and on a player's prompt outside a fight the reminders,
        the quiet player and a late joiner (spotlight.Sheet.due). Never a turn of its own."""
        if not B.spot_on() or kind not in ("player", "raw", "roll"):
            return ""
        out = []
        try:
            with self.lock:
                out, self.spot_pending = list(getattr(self, "spot_pending", [])), []
                tally, self.spot_tally = getattr(self, "spot_tally", False), False
            now, at = time.time(), B.spot_players(self.mode)
            fight = kind == "player" and (getattr(self, "desk", None) is not None
                                          or getattr(self, "desk_pending", None) is not None or self._fight_on())
            with B.SPOT_LOCK:
                sheet = B.spot_sheet(self.mode)
                if tally:
                    out.append(sheet.tally(at, now))
                if kind == "player":
                    due = sheet.due(at, now, fight=fight)
                    if due:
                        B.tastes_log(f"{self.mode}: {len(due)} spotlight reminder line(s) went to the DM")
                    out += due
        except Exception as e:
            B.log(f"spotlight lines error ({self.mode}): {e!r}")
        out = [x for x in out if x]
        for x in out:
            self._spot_sent("line", x)
        return "\n".join(out)

    def _spot_sent(self, what, text):
        """What the last prompts carried, for the PC test (POST /tastes {op: "spotlight", what: "sent"}, PC only)."""
        self.spot_sent = (getattr(self, "spot_sent", []) + [{"t": round(time.time(), 1), "what": what, "text": text}])[-12:]

    def spot_op(self, data):
        """POST /tastes {op: "spotlight", what}: the PC test's switches, on the PC itself and in the sandbox only.
        table: a made-up table {login: PC} (empty clears it); line: n lines counted for a login; shift: the night's
        clock moved on by minutes; sent: what the last prompts carried; counts: planned and given, never a kind."""
        what = str(data.get("what") or "counts")
        if what == "counts":
            with B.SPOT_LOCK:
                return {"ok": True, "on": B.spot_on(), "counts": B.spot_sheet(self.mode).counts()}
        if self.mode != "tutorial":
            return {"ok": False, "error": "the spotlight's test switches are the sandbox's only"}
        now = time.time()
        if what == "table":
            t = data.get("table")
            B.SPOT_TEST_TABLE.pop(self.mode, None)
            if isinstance(t, dict) and t:
                B.SPOT_TEST_TABLE[self.mode] = {str(k)[:60]: str(v or "")[:60] for k, v in list(t.items())[:8]}
            return {"ok": True, "table": B.spot_players(self.mode)}
        if what == "sent":
            return {"ok": True, "sent": list(getattr(self, "spot_sent", []))}
        with B.SPOT_LOCK:
            sheet = B.spot_sheet(self.mode)
            if what == "line":
                for i in range(max(0, min(int(data.get("n") or 1), 60))):
                    sheet.line(str(data.get("user") or ""), B.spot_players(self.mode), now - i)
                return {"ok": True}
            if what == "shift":
                return {"ok": sheet.shift(float(data.get("minutes") or 0))}
        return {"ok": False, "error": f"no such spotlight switch: {what!r}"}

    # ---------- what each player enjoys (tastes.py, issue #77) ----------
    def tastes_op(self, data):
        """POST /tastes. A player's own note only ever goes back to that player (user_id, set by the relay from the
        socket's sender); the DM's block and a forced read only on the PC itself."""
        op, now = str(data.get("op") or ""), time.time()
        c = B.TASTES.cfg()
        relayed = data.get("via") == "relay"
        uid = str(data.get("user_id") or "")
        u = B.hand_user(uid) if uid else {}
        name = str(data.get("user") or u.get("name") or "").strip()
        if op in ("all", "read") and relayed:
            return {"ok": False, "error": "only on the PC itself"}
        if op == "spotlight" and relayed:
            return {"ok": False, "error": "only on the PC itself"}
        if op == "spotlight":
            return self.spot_op(data)
        if op == "all":
            return {"ok": True, "block": B.tastes_block(self.mode)}
        if op == "read":                 # the PC test: a date of the live feed, or a prepared night's items
            items = data.get("items") if isinstance(data.get("items"), list) else None
            return B.tastes_read(self.mode, str(data.get("date") or ""), force=True, items=items)
        if not c["on"]:
            return {"ok": False, "off": True, "error": "tastes are switched off (tastes-config.json)"}
        if op == "start":
            kind = "check" if data.get("kind") == "check" else "quiz"
            ok, no = self.tastes_q.start(kind, data.get("by") or "the GM", now, test=bool(data.get("test")))
            if ok:
                self.set_table("ready", data.get("by") or "the GM")
            B.tastes_log(f"{self.mode}: {kind} {'opened by ' + str(data.get('by') or 'the GM') if ok else 'refused: ' + no}"
                       f"{' (a test: the DM is not told)' if data.get('test') else ''}")
            return {"ok": ok, "error": no, "tastes": self.tastes_q.view()}
        if op == "expect":
            self._tastes_events(self.tastes_q.expect(data.get("id"), data.get("people"),
                                                     lambda n: bool(B.notes_for(self.mode).load(n).get("quiz")), now))
            return {"ok": True, "tastes": self.tastes_q.view()}
        if op == "cancel":
            self.tastes_q.cancel()
            if self.state.get("table_state") == "ready" and not self.ready.is_open():
                self.set_table("play", "the GM")
            return {"ok": True}
        if not uid or not name or name == TS.CLAUDE:
            return {"ok": False, "error": "no player login"}
        notes, stand_in = B.TASTES, uid in B.practice_ids() or name in PR.load_config()["logins"]
        if stand_in:           # a practice player keeps no real note (#100): its own is in players/practice/, for a night
            if not B.practice_on():
                return {"ok": False, "error": "a practice login keeps no note here"}
            notes = B.practice_notes()
        if op == "get":
            note = notes.load(name)
            return {"ok": True, "kinds": c["kinds"], "note": {**TS.note_for_player(note, c["kinds"]), "stand_in": stand_in},
                    "open": self.tastes_q.view()}
        if op in ("save", "answer"):
            how = str(data.get("how") or ("saved" if op == "save" else "notnow"))
            if op == "save":
                with B.TASTES_LOCK:
                    ok = data.get("practice_ok") if isinstance(data.get("practice_ok"), bool) and not stand_in else None
                    note = notes.save_quiz(name, data.get("marks") if isinstance(data.get("marks"), dict) else {},
                                           data.get("words"), now, pc=u.get("pc") or data.get("pc") or "", uid=uid,
                                           correction=data.get("correction"), practice_ok=ok)
                    if how in ("still", "changed"):
                        notes.checked(name, "still right" if how == "still" else "changed", now)
                B.tastes_log(f"{self.mode}: {name} saved their tastes ({how})")
            elif how == "still":
                with B.TASTES_LOCK:
                    notes.checked(name, "still right", now)
                B.tastes_log(f"{self.mode}: {name}: still right")
            else:
                B.tastes_log(f"{self.mode}: {name}: not now")
            events, filed = self.tastes_q.answer(data.get("id"), uid, name, how, now)
            self._tastes_events(events)
            note = notes.load(name)
            return {"ok": True, "note": TS.note_for_player(note, c["kinds"]), "kinds": c["kinds"]}
        return {"ok": False, "error": f"no such tastes op: {op!r}"}

    def _tastes_events(self, events):
        """The quiz or check closed (everyone answered, or the wait ran out): the DM hears one line and the notes."""
        test = bool((self.tastes_q.cur or {}).get("test"))
        for kind, line in events or []:
            if self.state.get("table_state") == "ready" and not self.ready.is_open():
                self.set_table("play", "the quiz")
            B.tastes_log(f"{self.mode}: {(self.tastes_q.cur or {}).get('kind')} closed ({kind})"
                       f"{' (a test: the DM is not told)' if test else ''}")
            if test:
                continue
            block = B.tastes_block(self.mode)
            self.gather.then(("raw", line + ("\n" + block if block else "")), "the quiz's word", time.time())
