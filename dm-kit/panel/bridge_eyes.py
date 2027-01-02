"""What happens in Foundry (watch.py): events, alerts, the quiet timer, the chat screen, the scribe's rounds.

A part of bridge.py, which holds the map and the rules of the parts.
"""
import threading, time
import local_model as L
import refresh as RF
import scene as SC
import table_hand as TH
import tracker as TR
import watch as W

import bridge as B


def scribe_model(messages, **k):
    """The scribe's model: the local model when it is ready; else the table hand while scribe_loop runs a stand-in
    pass (table_hand.standin_due); else nothing, as before."""
    if B.ENGINE is not None and B.ENGINE.ready() and time.time() >= B.STANDIN["hold_local_until"]:
        return B.ENGINE.call(messages, **k)
    if B.HAND is not None and B.STANDIN["on"]:
        return B.HAND.scribe_call(messages, mode=B.STANDIN["mode"], **k)
    return None


def observe(data):
    """POST /observe from watch.js: note the table's state, hand each event to its mode's DM."""
    now = time.time()
    B.TABLE["seen"] = now
    st = data.get("state") or {}
    if "paused" in st:
        B.TABLE["paused"] = bool(st["paused"])
    if st.get("scene"):
        B.TABLE["scene"] = str(st["scene"])[:120]      # the active scene, for findings
    m = RF.post_mode(st)
    if m:
        B.TABLE["mode"] = m                            # whose nudges and alerts may fire (DM.tick)
    if "combat" in st:
        B.TABLE["combat"] = bool(st["combat"])
    if st.get("date") and m:
        B.TABLE.setdefault("dates", {})[m] = str(st["date"])[:60]   # the game date, for notes (notes.py)
    if isinstance(st.get("sea"), dict):                # a voyage under way, a line for each mode's DM (sail.js, #132)
        B.TABLE["sea"] = {k: str(v or "")[:1500] for k, v in st["sea"].items()}
    if isinstance(st.get("talkers"), list):            # whoever a PC can see on the active scene (view.js; speech.py, #206)
        B.TABLE["talkers"] = [{k: str(r.get(k) or "")[:80] for k in ("name", "actor", "species", "career")}
                              for r in st["talkers"][:20] if isinstance(r, dict)]
        B.TABLE["talkers_mode"] = m or B.TABLE.get("mode")
    if "views" in st:
        B.TABLE["views"] = st["views"]                 # each PC's "In view" block on the active scene (scene.py)
    try:
        for mode, seam in B.TABLEWATCH.update(st, now):  # a scene change, a fight ending, game time passing
            for name, d in B.DMS.items():
                if mode in ("all", name):
                    d.seams[seam] = now
                if mode == name or (mode == "all" and name == B.TABLE.get("mode")):
                    d.scene_watch.seam(seam, now)   # the scene before is owed its summary (#114)
                if seam == "scene change" and name == B.TABLE.get("mode") and SC.new_place(B.TABLE.get("scene")):
                    place = B.TABLE["scene"]
                    if d.story_at >= float(st.get("sceneAt") or now):
                        d.told_place = place    # the DM's own `open`, told in the reply that made it, which went
                    elif place != d.told_place:  # out before watch.js posted the switch
                        d.mark_scene(SC.NEW_MAP.format(scene=place), place)   # the players are somewhere new
    except Exception as e:
        B.log(f"table watch error: {e!r}")
    accepted = []
    for ev in data.get("events") or []:
        if not isinstance(ev, dict):
            continue
        if ev.get("kind") == "pause":
            B.TABLE["paused"] = bool(ev.get("paused"))
        m = ev.get("mode")
        targets = list(B.DMS) if m == "all" else [m if m in B.DMS else "campaign"]
        for t in targets:
            accepted += B.DMS[t].observe([ev], now)
    return [a for a in dict.fromkeys(accepted) if a]


def alert_loop():
    """Twice a second, let each mode's DM queue an alert or quiet-table turn when one is due."""
    while True:
        time.sleep(0.5)
        try:
            c = B.cfg()
            rc = RF.load_config(B.REFRESH_CONFIG)
            now = time.time()
            for d in list(B.DMS.values()):
                d.tick(now, c, rc)
            if B.ROLL_DESK is not None:
                B.ROLL_DESK.idle(now)                # a warm roll desk with nothing to tell for ten minutes is let go
            if B.RULE_ZERO is not None:
                B.RULE_ZERO.idle(now)                # and so is the Rule Zero check
            if B.OLD_FACTS is not None:
                B.OLD_FACTS.idle(now)                # and the check on old facts
        except Exception as e:
            B.log(f"alert loop error: {e!r}")
            time.sleep(5)


def scribe_step(now, c, hc=None):
    """One step of the scribe's worker: notes passes and rollups while the local model is ready, and its idle stop
    (rollup first). With the local model not ready for standin_after_seconds (and both switches on), the table hand
    keeps the notes at the same pace, and the same idle rule (no game for idle_stop_minutes) runs the final pass
    and the rollup through it, once per lull. It hands back the moment the local model is ready."""
    modes = [m for m in c["scribe_modes"] if m in B.DMS] if c["scribe"] else []
    ready = B.ENGINE.ready() and now >= B.STANDIN["hold_local_until"]
    if ready:
        B.STANDIN["down_since"] = None
    elif B.STANDIN["down_since"] is None:
        B.STANDIN["down_since"] = now
    if B.ENGINE.idle_due():
        if ready:
            for m in modes:
                B.SCRIBE.work(m, c["scribe_chunk_chars"], c["scribe_idle_minutes"], final=True)
        B.ENGINE.stop(f"no game for {c['idle_stop_minutes']} minutes")
        return "stop"
    if ready:
        for m in modes:
            B.SCRIBE.work(m, c["scribe_chunk_chars"], c["scribe_idle_minutes"])
        return "local"
    if not (modes and B.HAND is not None and TH.standin_due(hc or B.HAND.cfg(), c, B.STANDIN["down_since"], now)):
        return None
    if now < B.STANDIN.get("retry_after", 0):
        return None                                   # the last stand-in pass got no answer: a minute's rest
    idle = now - (B.ENGINE.last_use or 0) > c["idle_stop_minutes"] * 60
    did = None
    for m in modes:
        if idle:
            if m in B.STANDIN["final_done"]:
                continue
            items, _, p = B.SCRIBE.pending(m)
            if not any(items[p:]) and not B.SCRIBE.rollups_due(m, include_latest=True):
                B.STANDIN["final_done"].add(m)
                continue
            what = {"final": True}
        elif B.DMS[m].live():
            B.STANDIN["final_done"].discard(m)
            if not B.SCRIBE.due(m, c["scribe_chunk_chars"], c["scribe_idle_minutes"]) and not B.SCRIBE.rollups_due(m):
                continue
            what = {}
        else:
            continue
        B.STANDIN["on"], B.STANDIN["mode"] = True, m
        try:
            if B.SCRIBE.work(m, c["scribe_chunk_chars"], c["scribe_idle_minutes"], **what):
                if what:
                    B.STANDIN["final_done"].add(m)          # the night's last notes and its rollup: once per lull
            else:
                B.STANDIN["retry_after"] = now + 60
            did = "standin"
        finally:
            B.STANDIN["on"] = False
    return did


def scribe_loop():
    """The scribe's one worker (scribe_step every 5 s). Never more than one model call at a time; the chat screen
    has priority."""
    while True:
        time.sleep(5)
        try:
            B.scribe_step(time.time(), B.lcfg())
        except Exception as e:
            B.log(f"scribe loop error: {e!r}")
            time.sleep(30)


class EyesPart:
    """Methods of bridge.DM. What happens in Foundry (watch.py): events, alerts, the quiet timer, the chat screen, the scribe's rounds."""

    def observe(self, events, now=None):
        """Events from watch.js: keep the ones that aren't the DM's own doing, note alerts and activity.
        Returns the ids of the watches whose trip was kept (watch.js then marks them spent)."""
        now = time.time() if now is None else now
        c = B.cfg()
        with self.ev_lock:
            spans = [tuple(s) for s in self.spans]
        kept = [e for e in events if isinstance(e, dict) and W.keep_event(e, spans, now)]
        if not kept:
            return []
        with self.ev_lock:
            self.events.extend(kept)
            del self.events[:-500]                          # a long quiet stretch never grows without end
        self._rz_hands(kept, now)                           # what players did with their own hands, for the Rule Zero check
        items = W.alert_items(kept, zero_wounds=c["zero_wounds_alert"])
        lines = [a["line"] for a in items]
        if lines:
            self.sched.add(lines, now, busy=self.busy or not self.inbox.empty() or self._held(), items=items)
            B.log(f"alert ({self.mode}): " + " | ".join(lines))
        for e in kept:
            if e.get("kind") == "presence":           # a player joining while a session runs (scene.py)
                here = B.TABLE.get("mode") in (None, self.mode)
                self.arrivals.presence(e.get("who"), e.get("pc"), bool(e.get("on")), float(e.get("t") or now),
                                       running=here and self.live() and self.scene_due not in SC.OPENINGS)
        if any(not e.get("gm") and e.get("kind") not in ("pause", "upkeep", "hold") for e in kept):
            self.sched.activity(now)              # a player did something: the quiet-table timer starts over
        return [a.get("id") for e in kept for a in (e.get("alerts") or []) if isinstance(a, dict)]

    def tick(self, now, c, rc=None):
        """Called twice a second: queue a refresh, an alert or a quiet-table turn when one is due. None while the fight
        desk has a fight: the DM's refresh, alerts and nudges wait until it is back."""
        self._gather_check(now)
        self._roll_tick(now)
        self._ready_events(self.ready.tick(now))
        self._tastes_events(self.tastes_q.tick(now, B.TASTES.cfg()["quiz_wait_seconds"]) if self.tastes_q.is_open() else [])
        self._opening_tick(now)
        self._gate_overdue(now)
        if self._held():
            return       # lines or rolls are held (gather.py, the roll desk's wait): no refresh, alert or quiet-table turn
        p = self.desk_pending
        if p is not None and self.desk is None and now - p["t"] > B.PENDING_SECONDS and self.inbox.empty() and not self.busy:
            self.desk_pending = None
            B.log(f"fight desk ({self.mode}): no message came for the fight in {B.PENDING_SECONDS} s; the brief is dropped")
        if self.desk is not None or self.desk_pending is not None:
            self._desk_silence(now, c)
            return
        idle = not self.busy and self.inbox.empty()
        if idle and self.refresh_due(now, rc or RF.load_config(B.REFRESH_CONFIG)):
            return
        kind = self._due(now, c, idle)
        if kind == "quiet" and self.quiet_checking:
            return                                  # a check for this lull is still out
        told = self._silence_nudge(now) if kind == "quiet" else ""
        if told:
            self.sched.fired(kind, now)             # code knows whom the table waits for: nobody is asked
            self.inbox.put((kind, told))
            return
        if kind == "quiet" and self.nudge_desk_on():
            prev = self.sched.last_turn             # the roll desk writes the nudge itself (Build 2, decision 5)
            self.sched.fired(kind, now)
            self.inbox.put(("nudgedesk", {"t": now, "prev": prev}))
            return
        if kind == "alert" and self._watch_take(now):
            return                                  # the roll desk tells the watch (Build 2, decision 6)
        if kind == "quiet" and B.HAND is not None and B.HAND.wants("quiet"):
            # the table hand decides first whether a push would help (only then does the DM get a turn)
            prev = self.sched.last_turn
            self.sched.fired(kind, now)             # quiet_check arms the timer again when it leaves the table alone
            self.quiet_checking = True
            threading.Thread(target=self.quiet_check, args=(now, c, prev), daemon=True).start()
            return
        if kind:
            self.sched.fired(kind, now)
            self.inbox.put((kind, ""))

    def _held_chat(self):
        """[(who, text)] of the table chat the DM has not seen yet."""
        with self.ev_lock:
            return [(W.who_name(e.get("author")), e.get("text") or "") for e in self.events
                    if e.get("kind") == "chat" and not e.get("machine")]

    def _due(self, now, c, idle, alerts=True):
        """The unprompted turn that is due now (Scheduler.decide), or None. A table nobody is at gets no nudge: its
        silence counts from when somebody is back."""
        if B.TABLE.get("mode") and B.TABLE["mode"] != self.mode:
            return None  # the table is on the other mode's scene: this conversation's nudges and alerts wait
        kind = self.sched.decide(now, c, idle=idle, live=self.live(), paused=B.TABLE["paused"],
                                 table_alive=now - B.TABLE["seen"] < B.TABLE_ALIVE_SECONDS,
                                 table_state=self.state.get("table_state", "play"), alerts=alerts)
        if kind == "quiet" and self._table_empty(now):
            self.sched.looked_at = now
            return None
        return kind

    def _table_empty(self, now):
        """The Gamemaster window says who is logged in, and nobody who plays is (a GM login with a character plays too)."""
        st = B.HAND_STATE.get(self.mode) or {}
        users = [u for u in st.get("users") or [] if isinstance(u, dict)]
        return bool(users) and now - float(st.get("t") or 0) <= B.HAND_STATE_SECONDS and not any(
            u.get("active") and (u.get("pc") or not u.get("gm")) for u in users)

    def _silent_minutes(self, c, now=None):
        """How long the table has been silent, in words for a prompt: never less than the timer that found it."""
        return max(int(c["quiet_minutes"]), W.minutes(self.sched.silence(time.time() if now is None else now)))

    def _table_stopped(self, now):
        """A player asked to stop this session, and the DM has played no fight line since (#145)."""
        return now - self.stop_stands < float(B.do_cfg(self.mode)["session_gap_hours"]) * 3600

    def _fight_nudge(self, now):
        """The nudge for a silent fight, which waits on somebody's turn (Foundry's tracker), or "". A stopped table's fight
        waits for next time: in the PC test this nudge told the DM to play a foe's turn five minutes after the stop."""
        fight = None if self._table_stopped(now) else TR.now_on(B.HAND_STATE.get(self.mode), now)
        return (W.FIGHT_NUDGE_PC if fight["pc"] else W.FIGHT_NUDGE_NPC).format(
            who=fight["turn"], minutes=W.minutes(self.sched.silence(now))) if fight else ""

    def _silence_nudge(self, now):
        """The nudge a silence gets with nobody asked whether it is one (#142), or "": a fight's, and a question of the
        DM's that ten minutes have not answered, unless the players have been talking to each other. A table that has stopped gets
        one that plays nothing on."""
        if self._table_stopped(now):
            return W.STOPPED_NUDGE.format(since=W.minutes(now - self.stop_stands))
        fight, mins = self._fight_nudge(now), W.minutes(self.sched.silence(now))
        if fight:
            return fight
        if mins < W.UNANSWERED_MINUTES or self._held_chat():
            return ""
        with self.lock:
            asked = TH.unanswered_question(self.state["history"])
        return W.WAITING_NUDGE.format(minutes=mins, asked=asked) if asked else ""

    def _desk_silence(self, now, c):
        """The fight desk has the fight, and the DM's own nudges and alerts wait: a silent fight's nudge goes to the desk."""
        if self.desk is None or self._due(now, c, not self.busy and self.inbox.empty(), alerts=False) != "quiet":
            return
        told = self._fight_nudge(now)
        if told:
            self.sched.fired("quiet", now)
            self.inbox.put(("raw", told))

    def quiet_check(self, t0, c, prev_turn):
        """The table hand's quiet check (off the worker thread). QUIET: no DM turn, and another look quiet_minutes
        later. NUDGE, no answer or anything off the menu: the DM gets today's quiet-table prompt unchanged and still
        decides."""
        try:
            with self.lock:
                hist = list(self.state["history"])
            prompt = TH.quiet_prompt(hist, self._silent_minutes(c), self._held_chat(), again=self.sched.looks > 1)
            ans, secs = B.HAND.ask("quiet", prompt, mode=self.mode)
            verdict = TH.parse_quiet(ans)
            if ans is not None and verdict is None:
                B.HAND.off_menu += 1
            woke = self.sched.last_activity > t0 or self.busy or not self.inbox.empty() or self._held()
            if verdict == "QUIET":
                self.sched.last_turn = prev_turn      # no turn was sent: alerts aren't held back by one
                self.sched.look_again(time.time())
                did = "no turn"
            elif woke:
                did = "no turn: the table woke meanwhile"
            else:
                self.inbox.put(("quiet", ""))
                did = "the DM gets the nudge"
            B._append(B.ALERT_LOG, f"{self.mode}: quiet-table check: {verdict or ('off the menu' if ans is not None else 'no answer')}, {did}")
            B.HAND.write_log(self.mode, "quiet", ans, did, secs)
        except Exception as e:
            B.log(f"quiet check error ({self.mode}): {e!r}")
            if not (self.busy or not self.inbox.empty() or self._held()):
                self.inbox.put(("quiet", ""))        # never lose today's nudge to the helper
        finally:
            self.quiet_checking = False

    def _context(self, c, alerts=True):
        """Everything the DM Helper has for the next prompt: (alert lines, digest), and clear them. alerts=False (the
        fight desk's prompts): the alerts stay held for the DM's next prompt."""
        alerts = self.sched.take() if alerts else []
        with self.ev_lock:
            evs, self.events = self.events, []
        try:
            facts = W.fact_lines(evs)          # Wounds, conditions and items: the scribe's [table] lines
            if facts:
                self.feed("facts", lines=facts)
        except Exception as e:
            B.log(f"scribe feed error: {e!r}")
        return alerts, W.render_digest(evs, c["digest_max_lines"])

    # ---------- the local model: scribe feed and chat screen ----------
    def scribed(self):
        c = B.lcfg()
        return B.SCRIBE is not None and c["scribe"] and self.mode in c["scribe_modes"]

    def feed(self, kind, **fields):
        """One item for the scribe's feed (modes in scribe_modes only), whether or not the model runs."""
        if self.scribed():
            try:
                B.SCRIBE.append(self.mode, kind, **fields)
            except Exception as e:
                B.log(f"scribe feed error: {e!r}")

    def screen(self, line, author):
        """The chat screen: (send to the DM now?, how it was decided, label, ms)."""
        lc = B.lcfg()
        if W.NAMES_DM.search(line):
            return True, "named", "DM", 0
        if lc["enabled"] and lc["screen_chat"] and B.ENGINE is not None and B.ENGINE.ready():
            now = time.time()
            recent = [(a, t) for (ts, a, t) in self.recent_chat if now - ts < 300][-6:]
            with self.lock:
                tail = next((e["text"] for e in reversed(self.state["history"]) if e["role"] == "dm"), "")
            t0 = time.time()
            ans = B.ENGINE.call(L.screen_messages(line, author, recent, tail[-300:]), max_tokens=4, temperature=0,
                              timeout=float(lc["screen_timeout_seconds"]), priority=True)
            ms = int((time.time() - t0) * 1000)
            label = L.parse_label(ans)
            if label:
                return label != "TABLE", "model", label, ms
            return W.chat_for_dm(line), "rule", "none" if ans is None else "garbage", ms
        return W.chat_for_dm(line), "rule", "-", 0
