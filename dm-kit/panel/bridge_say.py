"""A line typed at the DM: in, held for the table (gather.py), sent on; who is at the table; the table hand's state and Check Malus's health block.

A part of bridge.py, which holds the map and the rules of the parts.
"""
import json, shutil, subprocess, time, urllib.request
import awake as AK
import blows as BL
import gate as G
import gather as GA
import login_watch as LW
import pages as PG
import scene as SC
import table_hand as TH
import watch as W

import bridge as B


def last_reply_seconds():
    """Seconds since the campaign DM last answered anyone (None: not in this conversation)."""
    d = B.DMS.get("campaign")
    if d is None:
        return None
    with d.lock:
        t = next((e.get("t") for e in reversed(d.state["history"]) if e.get("role") == "dm"), None)
    return None if t is None else round(time.time() - t, 1)


def health():
    """GET /health for the pre-session check."""
    seen = B.TABLE["seen"]
    d = B.DMS.get("campaign")
    return {"table_seen_seconds": round(time.time() - seen, 1) if seen else None,
            "health": B.HEALTH["health"],
            "health_seconds": round(time.time() - B.HEALTH["t"], 1) if B.HEALTH["t"] else None,
            "dm": {"busy": bool(d and d.busy), "last_reply_seconds": B.last_reply_seconds()}}


def last_player_line():
    """When a player last wrote or rolled, in either conversation (epoch), or None."""
    return max((float(e.get("t") or 0) for d in list(B.DMS.values()) for e in list(d.state["history"])
                if e.get("role") in ("player", "roll")), default=None)


def awake_for():
    """What the PC must stay awake for now (awake.py): "players", "practice", both or nothing. A practice night that died
    with its windows holds it an hour past its own end at most."""
    now, night = time.time(), B.PRACTICE
    fresh = [st for st in B._hand_states() if now - float(st.get("t") or 0) < B.HAND_STATE_SECONDS]
    practice = night is not None and night.state != "idle" and now < night.night["until"] + 3600
    return (["players"] if B.AWAKE_TABLE.look(AK.players_in(fresh), B.last_player_line(), now) else []) + (["practice"] if practice else [])


def hand_status():
    """GET /hand: the table hand's settings, its calls this hour, the chores waiting, what hand.js last said."""
    if B.HAND is None:
        return {"running": False}
    now = time.time()
    return {"running": True, "config": B.HAND.cfg(), "hour": B.HAND.hour, "calls_this_hour": B.HAND.calls,
            "capped": B.HAND.capped, "off_menu": B.HAND.off_menu, "chores_waiting": len(B.CHORES.items),
            "standin": {"on": B.STANDIN["on"], "local_down_seconds": round(now - B.STANDIN["down_since"], 1)
                        if B.STANDIN["down_since"] else None,
                        "local_ready": bool(B.ENGINE is not None and B.ENGINE.ready()),
                        "hold_local_seconds": max(0, round(B.STANDIN["hold_local_until"] - now))},
            "table": {m: {"seen_ago": round(now - s["t"], 1), "scene": s.get("scene"), "tokens": len(s.get("tokens") or []),
                          "score": s.get("score")} for m, s in B.HAND_STATE.items()}}


HAND_TEST_SYSTEM = "You check that a helper program can reach you. Answer with exactly one word: READY."


def hand_test(mode="campaign", hold_local=None):
    """POST /hand-test (Check Malus): one tiny call, even with the jobs switched off. {ok, answer, seconds} or {ok, why}.
    {hold_local: N} instead (the PC test, dm-kit/build-test/table-hand): the scribe treats the local model as not
    ready for N seconds (0 lets it go), so the stand-in can be seen; no call is made."""
    if hold_local is not None:
        n = max(0.0, min(float(hold_local), 3600.0))
        B.STANDIN["hold_local_until"] = time.time() + n if n else 0
        B.log(f"table hand: the scribe holds the local model off for {round(n)} s (PC test)" if n else
            "table hand: the scribe's hold on the local model is lifted (PC test)")
        return {"ok": True, "hold_local": round(n)}
    if B.HAND is None:
        return {"ok": False, "why": "the bridge has no table hand"}
    c = B.HAND.cfg()
    ans, secs = B.HAND.ask("test", "Are you there?", mode=mode, system=B.HAND_TEST_SYSTEM, force=True)
    B.HAND.write_log(mode, "test", ans, "Check Malus", secs)
    if ans is None:
        why = "the hourly cap is reached" if B.HAND.capped else "no answer (see panel\\logs\\bridge.log)"
        return {"ok": False, "why": why, "on": c["on"]}
    return {"ok": True, "answer": ans[:40], "seconds": round(secs or 0, 1), "on": c["on"]}


def hand_capped(mode, n):
    """The hourly cap: the GM panel says so once (GM logins only, never spoken)."""
    d = B.DMS.get(mode) or B.DMS.get("campaign")
    if d is not None:
        d.add("note", f"The table hand has made its {n} calls this hour: until the hour turns, small chores go back to "
                      "the DM (quiet nudges, music moods, names on tokens).", secret=True, health=True)


def hand_alive():
    """hand.js on the table GM's window was heard from lately (its state, or its asking for chores): someone is there
    to post "Table help" and run requests."""
    return time.time() - B.table_heard() < B.HAND_STATE_SECONDS


# ---------- the hidden login kept in (login_watch.py, #168) ----------
def table_heard():
    """When a window was last heard as the table: its map (POST /hand-state) or its asking for chores. 0 for never."""
    return max(B.HAND_SEEN["t"], B.CHORES.polled or 0)


def foundry_up():
    """Foundry answers and its world is open."""
    try:
        with urllib.request.urlopen(B.FOUNDRY + "/api/status", timeout=4) as r:
            return json.loads(r.read().decode("utf-8", "replace")).get("active") is True
    except (OSError, ValueError):
        return False


def login_start():
    """claude-login.mjs: it closes what is left of the hidden window, opens a new one and logs it in (its own log:
    logs\\claude-login.log)."""
    subprocess.Popen([shutil.which("node") or "node", B.CLAUDE_LOGIN], cwd=B.HERE, stdin=subprocess.DEVNULL,
                     stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, creationflags=TH.NOWIN)


def login_back():
    """The table is told, once, by the window that is the table again."""
    B.CHORES.add(B.TABLE.get("mode") or "campaign", "post", {"text": LW.BACK}, why="the hidden login was started again")


def owners_listed():
    """The login ids listed as the table's own: hand-config.json gate.owners, and for a while a PC test's (SEAT_TEST)."""
    own = G.config(B.HAND.cfg() if B.HAND else {})["owners"]
    return own + [i for i in B.SEAT_TEST["owners"] if i not in own] if time.time() < B.SEAT_TEST["until"] else own


def for_the_owner():
    """What GET /state says for the owner's seat (party.js, panel.js): the ids listed as the table's own logins, and the red
    line when no window is the table and none could be brought back."""
    return {"owners": B.owners_listed(), "table_login": B.LOGIN_WATCH.trouble}


def _hand_states():
    """What hand.js last told the bridge, per mode, newest first."""
    return sorted(B.HAND_STATE.values(), key=lambda x: -float(x.get("t") or 0))


def hand_user(user_id):
    """{id, name, pc, owner} of a login, as hand.js last told it (/hand-state users), or {}."""
    if not user_id:
        return {}
    for st in B._hand_states():
        for u in st.get("users") or []:
            if u.get("id") == str(user_id):
                return u
    return {}


def is_owner(user_id, u=None):
    """One of the table's own logins, by id, never by name: "config" (an id in hand-config.json gate.owners), "login"
    (a GM login or a player of the PC played from the GM window: hand.js says which, and checks again), or ""."""
    if not user_id:
        return ""
    if str(user_id) in B.owners_listed():
        return "config"
    return "login" if (u if u is not None else B.hand_user(user_id)).get("owner") else ""


def who_asks(data):
    """(login, owner) of the login a request names by its id: what hand_user and is_owner say, never the caller's word
    (owners.py)."""
    uid = str((data or {}).get("user_id") or "").strip()
    login = B.hand_user(uid)
    return login, B.is_owner(uid, login)


def gather_hold(mode, setting, seconds):
    """POST /gather {mode, set: {wait_seconds?, fight?}, seconds}: the PC test's own switch for a while, never written
    to gather-config.json, gone when the bridge restarts. fight: true holds nothing, as in a fight. seconds 0 ends it."""
    if mode not in ("tutorial", "campaign"):
        return {"ok": False, "error": "mode is tutorial or campaign"}
    try:
        seconds = float(seconds)
    except (TypeError, ValueError):
        return {"ok": False, "error": "seconds is a number"}
    if seconds <= 0:
        B.GATHER_HOLD.pop(mode, None)
        B.log(f"gather ({mode}): the test's switch ended")
        return {"ok": True, "mode": mode, "set": None}
    if not isinstance(setting, dict) or not setting or set(setting) - {"wait_seconds", "fight"}:
        return {"ok": False, "error": "set is {wait_seconds?, fight?}"}
    out = {}
    if "wait_seconds" in setting:
        v = setting["wait_seconds"]
        if isinstance(v, bool) or not isinstance(v, (int, float)) or not 0 <= v <= 60:
            return {"ok": False, "error": "wait_seconds is 0 to 60"}
        out["wait_seconds"] = v
    if "fight" in setting:
        if not isinstance(setting["fight"], bool):
            return {"ok": False, "error": "fight is true or false"}
        out["fight"] = setting["fight"]
    seconds = min(seconds, 3600.0)
    B.GATHER_HOLD[mode] = {"set": out, "until": time.time() + seconds}
    B.log(f"gather ({mode}): the test's switch {json.dumps(out)} for {seconds:g} s")
    return {"ok": True, "mode": mode, "set": out, "seconds": seconds}


class SayPart:
    """Methods of bridge.DM. A line typed at the DM: in, held for the table (gather.py), sent on; who is at the table; the table hand's state and Check Malus's health block."""

    def say(self, text, kind="player", who=None, pc=None, in_log=False, chat=None, author=None, user_id=None,
            machine=False, speaker=None, view=None, roll=None, private=False, blow=None, stop=None):
        """-> "told" when code told a routine blow itself (#88), "dm" when a blow's result went to the holder, else None."""
        text = (text or "").strip()
        if not text:
            return
        if kind == "chat" and machine:
            # a post no person typed (a module's weather, a system result card): never screened, never a turn,
            # not table activity; it rides in the next digest as "Table: <speaker>: <text>"
            line = (chat or text).strip()
            ev = {"kind": "chat", "machine": True, "author": (speaker or author or "the game").strip(), "text": line,
                  "t": time.time(), "by": speaker or author or "the game", "mode": self.mode}
            if private:                          # a card code made in a player's window, whispered to the GM (#103):
                ev["private"] = True             # "Card, GM only: <speaker>: <text>" in the digest, never a whisper turn
            with self.ev_lock:
                self.events.append(ev)
            B._append(B.SCREEN_LOG, f"{self.mode} machine - 0ms hold: {line[:80]}")
            return
        self.fresh_if_stale()                    # a new night gets a new conversation (the 8-hour rule)
        if kind in ("player", "roll") and user_id:   # each player's share of the table (spotlight.py)
            B.spot_line(self.mode, B.hand_user(user_id).get("name"))
        self.sched.activity(time.time())         # someone typed or rolled: the quiet-table timer starts over
        B.wake_local()
        if kind in ("player", "chat", "whisper"):
            self.gather.sent(self._gather_key(user_id, author or who), time.time())   # they sent: no longer typing
            self._stop_asked(text if kind != "chat" else (chat or text), kind)
        gid = None
        if kind in ("player", "chat"):
            # the gatekeeper (gate.py): every typed line is sorted, whichever door it came through. Not in a huddle
            # or a break (today's rule stands there). "on": the gate routes it; "watch": labelled, nothing changed.
            gmode = self.gate_mode() if self.state.get("table_state", "play") == "play" else "off"
            if gmode != "off":
                it = self._gate_item(kind, text, chat, author, user_id, view, gmode)
                if gmode == "on":
                    if kind == "player":
                        self.add("player", text)           # the asker's line stays in the log as typed, at once
                    if not it["straight"]:                 # on its way through the gate: it counts as typing, so a
                        a = it["asker"]                    # hold waits for it (gather.py)
                        self.gather.pend(self._gather_key(a["id"], a["name"]), it["gid"], a["name"], a["pc"], time.time())
                    self._gate_put(it)
                    self._gather_check()
                    return
                gid = it["gid"]
                self._gate_put(it)
        if kind == "chat":
            # Foundry's table chat (D6): a line for the DM goes to the DM now; anything else is held
            # and rides in the next digest, costing no turn. The chat screen decides (local model,
            # else the plain rule: a question or a line that names the DM).
            line = (chat or text).strip()
            if self.state.get("table_state", "play") != "play":
                # a huddle or break: table talk isn't for the DM; only a line that names the DM goes
                send, how, label, ms = bool(W.NAMES_DM.search(line)), self.state["table_state"], "-", 0
            elif B.cfg()["hold_table_chat"]:
                send, how, label, ms = self.screen(line, author)
            else:
                send, how, label, ms = True, "off", "-", 0
            B._append(B.SCREEN_LOG, f"{self.mode} {how} {label} {ms}ms {'send' if send else 'hold'}: {line[:80]}")
            self.recent_chat = (self.recent_chat + [(time.time(), author or "someone", line)])[-12:]
            if not send:
                self._hold_chat(author, line, screened=how == "model" and W.chat_for_dm(line))
                B.log(f"table chat held for the digest ({self.mode}, {how})")
                if gid:
                    self._gate_log({"gid": gid, "mode": self.mode, "dm_did": "held for the digest (today's chat screen)"})
                return
            if gid:
                self._gate_watching(gid)
            self._chat_to_dm(text, line, author, user_id=user_id)
            return
        if kind == "whisper":
            # a private message to the DM. Only one sent from the panel itself goes in the panel log, with
            # its sender: every panel shows it to that sender alone (GM logins see it folded away), so no
            # other player reads it (malus-narrator/private.js). One forwarded from Foundry's chat stays out.
            pc = (pc or "").strip() or (who or "").strip() or "a player"
            who = (who or "").strip() or pc
            if in_log:
                self.add("player", text, private=True, who=who, **({"by": str(user_id)} if user_id else {}))
            B.log(f"whisper to the DM from {who}")
            self.note_whisper(dir="in", who=who, pc=pc, text=text)
            self.feed("whisper_in", who=who, pc=pc, text=text)
            self._roll_flush("a whisper came")       # the roll desk's wait ends: its results go before this line
            # never held, never merged: to the DM at once, alone; a hold carries on (gather.py)
            self.gather.put_now(self._item("raw", self.back_to_play(B.WHISPER_PROMPT.format(who=who, pc=pc, text=text)),
                                           pc, self._extra(view)))
            return
        extra = self._extra(view if kind == "player" else None)
        if kind == "roll":
            self.roll_pending = False              # the roll the DM asked for has come back (refresh.py)
            if SC.FIGHT_STARTED.match(text):       # where everyone stands as the fight opens, from the table's window
                self.blow_ask = not self.blow_book.lines   # no blow line for this fight yet: the prompt asks (#88)
                self.mark_scene(SC.FIGHT)
                extra = {"views": SC.table_views(B.TABLE.get("views"), self.mode, B.TABLE.get("mode"))}
        if gid:
            self._gate_watching(gid)
        self.add("player" if kind == "player" else "roll", text)
        if kind == "player":       # the login that typed it: the night's read of what each player enjoys (tastes.py)
            self.feed("player", text=text, who=B.hand_user(user_id).get("name") or author or who or "")
        else:
            self.feed("roll", text=text)
        if kind == "player":
            self._to_dm(self._item(kind, self.back_to_play(text), None, extra), user_id=user_id, text=text)
        elif kind == "roll":
            if isinstance(blow, dict):                     # an attack's result with its facts (fight.js, #88)
                if self._blow_take(text, blow):
                    return "told"
                if stop and blow.get("routine"):           # a run's routine blow the holder gets after all: the run
                    k = text.find(BL.SHEETS)               # stops there, and the prompt says which lines were not played
                    text = text + str(stop) if k < 0 else text[:k] + str(stop) + text[k:]
            if self._blow_muted():                         # the PC test's scripted fight: kept for it, no turn
                self.blow_muted = (self.blow_muted + [text])[-40:]
                return "dm"
            item = self._item(kind, text, None, extra)
            if PG.unasked_event(roll, text):               # no test of the DM's open, or set at another difficulty:
                with self.lock:                            # the prompt that carries it brings its look-up (#108)
                    self.page_events.add("unasked_roll")
            if not self._roll_take(item, roll, user_id):   # the roll desk's way (roll_desk.py), else today's
                self._roll_to_dm(item)
            if isinstance(blow, dict):
                return "dm"
        else:
            self._queue(kind, text, None, extra)

    def _stop_asked(self, line, kind):
        """A player asks to stop or pause: lines of the DM's earlier replies not played yet wait, and are dropped
        (fight-run.js reads stopAt in /state). In a rehearsal a foe killed a PC a minute after the DM had closed."""
        line = G.bare(line)[0] if kind == "player" else str(line or "").strip()
        if G.stops_play(line, "ooc" if kind == "whisper" else G.door_of(kind, line)):
            self.stop_at = time.time()
            self.stop_unheard = kind == "whisper"          # (panel and chat lines go into the next prompt, whatever it is; a whisper waits its turn)
            B.log(f"a player asks to stop ({self.mode}): fight lines not played yet are dropped")

    def _extra(self, view):
        """What rides with a queued line besides its text: the sender's "In view" block (scene.py)."""
        v = SC.clean_view(view)
        return {"views": [v]} if v else {}

    @staticmethod
    def _item(kind, text, pc=None, extra=None):
        """An inbox item: (kind, text[, whisper pc[, extra]]), as short as what rides with it."""
        return (kind, text) + ((pc,) if pc is not None or extra else ()) + ((extra,) if extra else ())

    def _queue(self, kind, text, pc=None, extra=None):
        """Queue a line for the worker."""
        self.inbox.put(self._item(kind, text, pc, extra))

    # ---------- gather the table (gather.py, brief gather-table.md) ----------
    def gather_cfg(self):
        """gather-config.json, with the PC test's own switch over it while it lasts."""
        c = GA.load_config(B.GATHER_CONFIG)
        held = B.GATHER_HOLD.get(self.mode)
        if held and time.time() < held["until"] and "wait_seconds" in held["set"]:
            c = dict(c, wait_seconds=held["set"]["wait_seconds"])
        return c

    @staticmethod
    def _gather_key(user_id, name=None):
        """Whose line or typing this is: the login's id (over the relay, the socket's sender), else its name."""
        return str(user_id) if user_id else f"name:{str(name or '?').strip()}"

    def _table_pcs(self, now):
        """The PCs of the player logins logged in on this mode's map, as hand.js last said; None when it can't say (it is
        stale, or an older hand.js that doesn't say who is logged in)."""
        st = B.HAND_STATE.get(self.mode) or {}
        if not st or now - float(st.get("t") or 0) >= B.HAND_STATE_SECONDS:
            return None
        users = [u for u in st.get("users") or [] if isinstance(u, dict)]
        if not any("active" in u for u in users):
            return None
        # a GM login is the table's own window, open all night: it counts once it types (gather.Typing.table)
        return {GA.pc_key(u["pc"]) for u in users if u.get("active") and u.get("pc") and not u.get("gm")} - {""}

    def _gather_facts(self, now=None):
        """What the hold needs to know now (gather.Gather's facts)."""
        now = time.time() if now is None else now
        gc = self.gather_cfg()
        held = B.GATHER_HOLD.get(self.mode)
        as_fight = bool(held and now < held["until"] and held["set"].get("fight"))
        return {"wait": float(gc["wait_seconds"]), "grace": float(gc["grace_seconds"]),
                "fresh": float(gc["typing_fresh_seconds"]), "max": int(gc["max_lines"]),
                "fight": as_fight or self.desk is not None or self.desk_pending is not None or self._fight_on(),
                "busy": self.busy or not self.inbox.empty(), "table": self._table_pcs(now)}

    def _gather_check(self, now=None):
        """Twice a second (tick), and on every /typing and /say: the hold lets go when it is due."""
        if not self.gather.open():
            return
        now = time.time() if now is None else now
        try:
            self.gather.check(self._gather_facts(now), now)
        except Exception as e:
            B.log(f"gather check error ({self.mode}): {e!r}")

    def _to_dm(self, item, t=None, user_id=None, name=None, pc=None, text=None):
        """A typed line for the DM (the gatekeeper has had it): it waits in the hold, or goes to the inbox now. A test
        still waiting for its rollers goes on first (the roll desk): table chat held for the digest never ends it."""
        self._roll_flush("a line was typed")
        now = time.time()
        if text is not None and not pc:
            _, pc0, user0 = G.bare(text)
            pc, name = pc or pc0, name or user0
        u = B.hand_user(user_id) if user_id else {}
        pc = pc or u.get("pc")
        name = name or u.get("name") or pc
        meta = {"t": float(t or now), "key": self._gather_key(user_id, name), "name": name, "pc": pc}
        try:
            f = self._gather_facts(now)
        except Exception as e:                    # never lose a line to the hold
            B.log(f"gather facts error ({self.mode}): {e!r}")
            self.inbox.put(item)
            return
        how = self.gather.line(item, meta, f, now)
        if how in ("held", "joined"):
            B.log(f"gather ({self.mode}): {name or 'a line'}'s line {how} the hold")

    def _roll_to_dm(self, item):
        """A roll result goes to the DM with any held lines, in one turn; "Combat started" never rides: the held lines
        go first, then it (it carries every PC's view and sets the scene mark)."""
        now = time.time()
        if SC.FIGHT_STARTED.match(str(item[1] or "")):
            self.gather.then(item, "a fight started", now)
        else:
            self.gather.roll(item, now)

    def typing_signal(self, data):
        """POST /typing {on, pc, user_id, user}: someone is typing a line for the table, or stopped."""
        now = time.time()
        uid = data.get("user_id")
        name = str(data.get("user") or "").strip()[:60] or B.hand_user(uid).get("name") or None
        pc = str(data.get("pc") or "").strip()[:60] or None
        self.gather.signal(self._gather_key(uid, name), name, pc, data.get("on") is True, self._gather_facts(now), now)
        self._rz_wake()                              # the Rule Zero check is warm by the time the DM has answered
        return {"ok": True}

    def gather_status(self):
        """GET /gather: the settings, the PC test's switch, who is typing, the hold now, the counts, the last hold."""
        now = time.time()
        gc = self.gather_cfg()
        held = B.GATHER_HOLD.get(self.mode)
        table = self._table_pcs(now)
        users = (B.HAND_STATE.get(self.mode) or {}).get("users") or []
        return {"mode": self.mode, "settings": gc,
                "switch": dict(held["set"], seconds=round(held["until"] - now)) if held and now < held["until"] else None,
                "table": sorted(table) if table is not None else None,
                "pcs": sorted({str(u.get("pc")) for u in users if isinstance(u, dict) and u.get("pc")}),
                **self.gather.view(now, gc["typing_fresh_seconds"])}
