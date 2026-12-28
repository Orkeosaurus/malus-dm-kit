"""The gatekeeper (gate.py): a typed line sorted before it reaches the DM, the table's chores.

A part of bridge.py, which holds the map and the rules of the parts.
"""
import json, re, time
import gate as G
import table_hand as TH
import watch as W

import bridge as B


def gate_system():
    """The warm gate's instructions, read fresh for each process: gate.md, the how-to sheet, the request list, and the
    music library's story cues as kinds of music."""
    try:
        with open(B.MUSIC_LIBRARY, encoding="utf-8-sig") as f:
            cues, _ = TH.cue_menu(json.load(f))
    except Exception:
        cues = {}
    return G.system_text(cues=list(cues))


def gate_status():
    """GET /gate: the gate's switches, whether its warm process is ready, and the lines waiting (for tests)."""
    c = B.HAND.cfg() if B.HAND else {}
    held = {m: v[0] for m, v in B.GATE_HOLD.items() if time.time() < v[1]}
    return {"gate": G.config(c), "held": held, "ready": bool(B.GATE and B.GATE.ready()), "started": B.GATE.started if B.GATE else 0,
            "failed": B.GATE.failed if B.GATE else 0, "hand_alive": B.hand_alive(),
            "verdicts": B.GATE.cur.verdicts if B.GATE and B.GATE.cur else 0, "ctx": B.GATE.cur.ctx if B.GATE and B.GATE.cur else 0,
            "waiting": {m: (d.sorter.pending if d.sorter else 0) for m, d in B.DMS.items()},
            "off_menu": B.GATE.off_menu if B.GATE else 0, "this_hour": len(B.GATE.calls) if B.GATE else 0,
            "capped": bool(B.GATE and B.GATE.capped),
            "users": next((st.get("users") for st in B._hand_states() if st.get("users")), [])}


def gate_hold(mode, setting, seconds):
    """POST /gate {mode, set, seconds} (the PC test): this mode's gate is off | watch | on for that long, whatever
    hand-config.json says; seconds 0 lets go. Never written to a file."""
    m = "tutorial" if mode == "tutorial" else "campaign"
    if setting not in G.MODES:
        return {"ok": False, "why": "set is off, watch or on"}
    try:
        n = max(0.0, min(3600.0, float(seconds)))
    except (TypeError, ValueError):
        return {"ok": False, "why": "seconds is a number"}
    if n:
        B.GATE_HOLD[m] = (setting, time.time() + n)
    else:
        B.GATE_HOLD.pop(m, None)
    B.log(f"gate ({m}): {setting} for {round(n)} s (PC test)" if n else f"gate ({m}): the test's switch is lifted")
    return {"ok": True, "mode": m, "set": setting if n else None, "seconds": round(n)}


def gate_kill():
    """POST /gate {kill: true} (the PC test): end the warm process; the next lines go to the DM while a fresh one starts."""
    if B.GATE is None or B.GATE.cur is None:
        return {"ok": False, "why": "no warm process"}
    w = B.GATE.cur
    w.close()
    B.log("gate: the warm process was ended (POST /gate kill)")
    return {"ok": True}


class GatePart:
    """Methods of bridge.DM. The gatekeeper (gate.py): a typed line sorted before it reaches the DM, the table's chores."""

    # ---------- the gatekeeper (gate.py, brief haiku-gatekeeper.md) ----------
    def gate_mode(self):
        """off | watch | on for this mode (hand-config.json "gate"); off without a gate."""
        if B.GATE is None or B.HAND is None:
            return "off"
        held = B.GATE_HOLD.get(self.mode)
        if held and time.time() < held[1]:
            return held[0]
        return G.mode_of(B.HAND.cfg(), self.mode)

    def _gate_item(self, kind, text, chat, author, user_id, view, gm):
        """Everything the gate needs about one typed line, taken now (the history as it stood before this line)."""
        now = time.time()
        if kind == "player":
            line, pc, user = G.bare(text)
        else:
            line = (chat or text).strip()
            m = re.match(r"^(.*?) as (.+)$", str(author or ""))
            user, pc = (m.group(1).strip(), m.group(2).strip()) if m else ((author or "").strip() or None, None)
        u = B.hand_user(user_id)
        asker = {"id": str(user_id or ""), "name": user or u.get("name") or "a player", "pc": pc or u.get("pc") or None,
                 "owner": B.is_owner(user_id, u)}
        key = asker["id"] or asker["name"]
        with self.lock:
            self.gate_n += 1
            n = self.gate_n
            hist = list(self.state["history"])
            # what the DM asked since this player last wrote is still open, though its newest words went to somebody else
            since = [e["text"] for e in TH.public_entries(hist)
                     if e["role"] == "dm" and self.gate_spoke.get(key, 0) < float(e.get("t") or 0)][-G.STILL_OPEN:]
        mine = [G.first_name(asker["pc"]), asker["pc"], asker["name"]]
        others = [n for o in self._gate_users() if str(o.get("id") or "") != asker["id"]
                  for n in (G.first_name(o.get("pc")), G.first_name(o.get("name"))) if n and n not in mine]
        asked = any(G.asked_by_name(t, mine) for t in since)
        straight = G.straight(line, asked)
        if straight != G.TO_THE_DM:              # a word to the DM about something else leaves the question open: their
            with self.lock:                      # answer came three seconds after one, and was held (#139)
                self.gate_spoke[key] = now
        return {"gid": f"g{int(now * 1000)}-{n % 1000:03d}", "t": now, "kind": kind, "text": text, "line": line,
                "door": G.door_of(kind, line), "asker": asker, "author": author, "gate": gm, "hist": hist,
                "asked": any(G.asked_table(t, mine, others) for t in since), "others": others,
                "extra": self._extra(view if kind == "player" else None), "straight": straight}

    def _gate_users(self):
        """The logins as the table GM's window told them: this mode's, else the other's."""
        return next((st["users"] for st in (B.HAND_STATE.get(self.mode) or {}, *B._hand_states()) if st.get("users")), [])

    def _gate_put(self, it):
        """A line code passes straight through goes now: the story never waits for the gate (a question asked just
        before it may reach the DM after it). The rest are asked in the order they came."""
        if it["straight"]:
            self._gate_line(it)
            return
        with self.lock:
            if self.sorter is None:
                self.sorter = G.Sorter(self._gate_line, log=B.log, on_error=self._gate_lost)
            sorter = self.sorter
        sorter.put(it)

    def _gate_lost(self, it, e):
        """The sorter's job raised on this line: with the gate on it goes to the DM, so it is never lost."""
        if it.get("gate") == "on":
            self._gate_pass(it, f"the gate's error: {e!r}"[:160])
            if not it.get("straight"):
                self._gate_unpend(it)

    def _gate_prompt(self, it):
        hist = it["hist"]
        hs = B.HAND_STATE.get(self.mode) or {}
        fresh = time.time() - float(hs.get("t") or 0) < B.HAND_STATE_SECONDS
        fight = bool(B.TABLE.get("combat")) and B.TABLE.get("mode") in (None, self.mode)
        last = G.last_public_reply(hist)
        state = G.state_line(fight, hs.get("turn") if fresh and fight else None, self.roll_pending,
                             G.roll_names(last) if self.roll_pending else ())
        return G.prompt(it["asker"]["name"], it["asker"]["pc"], it["door"], it["line"], last, G.table_lines(hist), state)

    def _gate_line(self, it):
        """One line: the verdict (code's, else the warm Haiku's, checked by code), then, when the gate is on, its route.
        A table-chat line the gate could not sort goes by today's question-mark rule (watch.chat_for_dm)."""
        d, ans, ms = G.sort_line(B.GATE, it["straight"], lambda: self._gate_prompt(it), it["door"], it["asker"],
                                 G.load_requests(), self.mode, can_post=B.hand_alive(), line=it["line"],
                                 asked=it["asked"], others=it["others"])
        if it["gate"] != "on":
            did = "watch: nothing changed"
        elif it["kind"] == "chat" and G.failed(d) and not W.chat_for_dm(it["line"]):
            self._hold_chat(it["author"] or it["asker"]["name"], it["line"])
            did = "held for the digest (the question-mark rule)"
        else:
            did = self._gate_route(it, d)
        if it["gate"] == "on" and not it["straight"]:      # sorted and routed (to the hold, a helper or the digest): the
            self._gate_unpend(it)                          # asker no longer counts as typing (gather.py)
        self._gate_log({"gid": it["gid"], "mode": self.mode, "gate": it["gate"], "who": it["asker"]["name"],
                        "door": it["door"], "line": it["line"][:80], "verdict": d["verdict"], "why": d["why"],
                        "did": did, "ms": ms, **({"answer": ans[:80]} if ans else {})})
        return d

    def _gate_unpend(self, it):
        """The line is out of the gatekeeper: its sender stops counting as typing, and a hold waiting for it may go."""
        self.gather.unpend(self._gather_key(it["asker"]["id"], it["asker"]["name"]), it["gid"])
        self._gather_check()

    def _gate_route(self, it, d):
        """Send the line where its verdict says (gate on). Returns what was done, in words."""
        v, a = d["verdict"], it["asker"]
        if v == "TALK":
            self._hold_chat(it["author"] or a["name"], it["line"])
            return "held for the digest"
        if v == "HELP":
            self._gate_chore(it, d, "post", {"text": d["answer"], "to": a["name"], "line": it["line"][:200]}, "table help")
            return "asked hand.js to post Table help"
        if v == "DO":
            self._gate_chore(it, d, "request", {"request": d["request"], "arg": d.get("arg") or "", "may": d.get("may") or "",
                                                "user_id": a["id"], "who": a["name"], "pc": a["pc"] or "",
                                                "owner": a["owner"]}, "table request")
            return f"asked hand.js: {d['request']}"
        if v == "CLERK":
            if B.CLERK is None:
                return self._gate_to_dm(it, "no rules clerk")
            r = B.CLERK.ask(it["line"], a["id"] or "table", a["name"], public=True,
                          on_pass=lambda why: self._gate_pass(it, f"the clerk {why}"),
                          on_answer=lambda ans: self._gate_note(G.digest_line(d, a["name"], it["line"])))
            if not r.get("ok"):
                return self._gate_to_dm(it, f"the clerk: {r.get('error') or 'refused'}")
            return "asked the rules clerk"
        return self._gate_to_dm(it)

    def _gate_chore(self, it, d, kind, args, why):
        """A chore for hand.js that answers this line. The DM's digest line comes when hand.js says it is done; a
        failure, or no hand.js to take it in time, gives the line to the DM (_gate_overdue)."""
        c = B.CHORES.add(self.mode, kind, dict(args, gid=it["gid"]), why=why)
        with self.lock:
            self.gate_open[it["gid"]] = dict({k: v for k, v in it.items() if k != "hist"}, chore=c["id"], verdict=d,
                                             put=time.time())
            for old in list(self.gate_open)[:-50]:
                del self.gate_open[old]

    def _gate_overdue(self, now):
        """Twice a second (tick): a gate chore hand.js has not taken in GATE_TAKE_SECONDS is taken back, and one taken
        but not done in GATE_DONE_SECONDS is given up: either way the line goes to the DM."""
        if not self.gate_open:
            return
        late = []
        with self.lock:
            for gid, it in list(self.gate_open.items()):
                st, age = B.CHORES.state(it["chore"]), now - it["put"]
                if (st == "waiting" and age > B.GATE_TAKE_SECONDS and B.CHORES.cancel(it["chore"])) \
                        or (st != "waiting" and age > B.GATE_DONE_SECONDS):
                    late.append(self.gate_open.pop(gid))
        for it in late:
            self._gate_pass(it, "hand.js did not answer in time")

    def _gate_to_dm(self, it, why=""):
        """The line goes to the DM as it would have without the gate. An out-of-character one is marked so, as
        today's [OOC chat] lines are: a panel line wholly in (brackets) too."""
        a = it["asker"]
        who = {"t": it["t"], "user_id": a["id"], "name": a["name"], "pc": a["pc"]}   # its own clock and sender
        if it["kind"] == "player" and it["door"] == "ooc":
            self.feed("player", text=it["text"], who=a["name"])
            self._to_dm(self._item("player", self.back_to_play(f"[OOC chat] {a['name']}{(' as ' + a['pc']) if a['pc'] else ''}: "
                                                               f"{it['line']}"), None, it["extra"]), **who)
        elif it["kind"] == "player":
            self.feed("player", text=it["text"], who=a["name"])
            self._to_dm(self._item("player", self.back_to_play(it["text"]), None, it["extra"]), **who)
        else:
            self._chat_to_dm(it["text"], it["line"], it["author"], **who)
        return "to the DM" + (f" ({why})" if why else "")

    def _chat_to_dm(self, text, line, author, t=None, user_id=None, name=None, pc=None):
        """A table-chat line ([OOC chat] ...) goes to the DM: at once, or held with the others' (gather.py)."""
        self.feed("ooc", who=name or re.sub(r" as .+$", "", str(author or "")).strip() or "someone", text=line)
        self.add("player", text)
        if name is None and pc is None:
            m = re.match(r"^(.*?) as (.+)$", str(author or ""))
            name, pc = (m.group(1).strip(), m.group(2).strip()) if m else ((author or "").strip() or None, None)
        self._to_dm(("player", self.back_to_play(text)), t=t, user_id=user_id, name=name, pc=pc)

    def _hold_chat(self, author, line, screened=False):
        """A table-chat line held for the DM's next digest ("Table chat: <author>: <line>"), costing no turn."""
        ev = {"kind": "chat", "author": author or "someone", "text": line, "t": time.time(), "by": author or "someone",
              "mode": self.mode}
        if screened:
            ev["screened"] = True            # the plain rule would have sent it: the DM's safety net
        with self.ev_lock:
            self.events.append(ev)
        self._rz_keep([{"role": "player", "t": ev["t"], "text": f"[OOC chat] {ev['author']}: {line}"}])
        # held chatter ("lol", "that was great") is read once the night is over (tastes.py); never by the DM
        self.feed("talk", who=re.sub(r" as .+$", "", str(author or "")).strip() or "someone", text=line)

    def _gate_pass(self, it, why):
        """A helper couldn't answer after all (the clerk's FOR THE DM, a failure, a request that failed): to the DM."""
        did = self._gate_to_dm(it, why)
        self._gate_log({"gid": it["gid"], "mode": self.mode, "did": did})

    def _gate_note(self, line):
        """A digest line for the DM: what a helper did with a line it kept from the DM, so it never answers twice."""
        if line:
            with self.ev_lock:
                self.events.append({"kind": "help", "line": line, "t": time.time(), "mode": self.mode})

    def gate_done(self, chore, answer):
        """POST /chores-done for a gate chore (a Table help post, a request): the DM's digest line, or the line goes to
        the DM when it failed. A chore whose line was already given to the DM (late) adds nothing."""
        a = chore.get("args") or {}
        with self.lock:
            it = self.gate_open.pop(a.get("gid"), None)
        if it is None:
            return
        if re.match(r"^\s*(failed|error|skipped)\s*:", answer or "", re.I):
            self._gate_pass(it, f"the {'post' if chore.get('kind') == 'post' else 'request'} failed: "
                                f"{' '.join(answer.split())[:120]}")
            return
        if chore.get("kind") == "post":
            self._gate_note(G.digest_line(it["verdict"], it["asker"]["name"], it["line"]))
            return
        req = f"{a.get('request')}{(' ' + a['arg']) if a.get('arg') else ''}"
        self._gate_note(f"Table help did \"{req}\" for {a.get('who') or 'a player'}: {' '.join(str(answer).split())[:120]}")

    def _gate_watching(self, gid):
        """watch: this line went to the DM today's way; the reply that answers it is logged against it."""
        with self.lock:
            self.gate_watch.append((gid, time.time()))
            del self.gate_watch[:-100]

    def _gate_watched(self):
        """watch: what the DM did with the lines this turn answered (typed before it began), in gate.log."""
        if not self.gate_watch:
            return
        with self.lock:
            done = [g for g in self.gate_watch if g[1] <= self.turn_began]
            self.gate_watch = [g for g in self.gate_watch if g[1] > self.turn_began]
        reply = re.sub(r"\s+", " ", TH.render_public("\n\n".join(t for _, t in self.turn_public))).strip()
        for gid, _ in done:
            self._gate_log({"gid": gid, "mode": self.mode, "dm_did": f"answered: {reply[:80]}" if reply else "said nothing"})

    def _gate_log(self, rec):
        G.log_line(B.GATE_LOG, rec)
