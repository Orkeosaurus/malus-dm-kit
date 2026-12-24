"""The MAGI vote on big calls (magi_vote.py, brief project-files/briefs/magi-vote.md, issue #113): the DM's call, code's own
for a foe's blow on a player character who lies unconscious, what is kept of it, and the line on top of the next reply.

A part of bridge.py, which holds the map and the rules of the parts.
"""
import datetime as dt
import os, re, subprocess, threading, time
import gate as G
import magi_vote as V
import notes as NT
import npc_cards as N
import rule_zero as Z
import rules_clerk as R
import table_hand as TH
import usage as U
import usage_report as UR
import world_cards as WC

import bridge as B

CLERK_SOURCE = re.compile(r"^\W*source\s*:\s*(.+?)\s*$", re.I | re.M)      # the last line of the rules clerk's answer


def vote_run(system, prompt, seconds, model, effort, broken=False):
    """One mind's call: (its words, the result event). broken: the PC test's, a program that is not there (True) or one that
    takes all the time there is ("late")."""
    if broken == "late":
        time.sleep(seconds)
        raise subprocess.TimeoutExpired("claude", seconds)
    return TH.run_claude(system, prompt, seconds, exe="no-such-claude" if broken else None, model=model, effort=effort)


def vote_read(path):
    """A file of the records as text, "" when there is none."""
    try:
        with open(path, encoding="utf-8-sig") as f:
            return f.read()
    except OSError:
        return ""


def vote_held(mode):
    """The PC test's own switch for this mode while it lasts: {set, limit, broken, until}, else None."""
    held = B.VOTE_HOLD.get(mode)
    return held if held and time.time() < held["until"] else None


def vote_hold(data):
    """POST /magi {mode, set: off | watch | on, seconds, limit?, broken?} (the PC test): this mode's switch for that long,
    whatever magi-config.json says, a vote's own time limit, and calls that fail (broken: true, or "late"); seconds 0 lets
    go. Never written to a file."""
    m = "tutorial" if data.get("mode") == "tutorial" else "campaign"
    if data.get("set") not in V.MODES:
        return {"ok": False, "why": "set is off, watch or on"}
    try:
        n = max(0.0, min(3600.0, float(data.get("seconds", 300))))
        limit = min(15.0, max(0.01, float(data["limit"]))) if data.get("limit") is not None else None
    except (TypeError, ValueError):
        return {"ok": False, "why": "seconds and limit are numbers"}
    B.VOTE_HOLD.pop(m, None)
    if n:
        B.VOTE_HOLD[m] = {"set": data["set"], "limit": limit, "broken": data.get("broken") in (True, "late") and data["broken"], "until": time.time() + n}
    B.log(f"magi vote ({m}): {data['set']} for {round(n)} s (PC test)" if n else f"magi vote ({m}): the test's switch is lifted")
    return {"ok": True, "mode": m, "set": data["set"] if n else None, "seconds": round(n), "limit": limit}


def vote_records(mode=None):
    """Tonight's votes in the log (a night as the usage report has it), those that were held. A PC test's are marked "test"."""
    since = dt.datetime.combine(UR.night_of(time.time()), dt.time(UR.NIGHT_STARTS)).timestamp()
    return [x for x in Z.records(B.VOTE_LOG, since) if x.get("result") and mode in (None, x.get("mode"))]


def vote_status():
    """GET /magi: the switches, the PC test's own, what runs now, tonight's counts by kind. Never a word of a vote."""
    now = time.time()
    held = {m: B.vote_held(m) for m in ("tutorial", "campaign")}
    tonight = {m: {k: 0 for k in V.KINDS} for m in held}
    for x in B.vote_records():
        tonight[x["mode"]][x["kind"]] += 1
    return {"ok": True, "magi": V.load_config(B.MAGI_CONFIG), "tonight": tonight,
            "held": {m: {**h, "until": round(h["until"] - now)} for m, h in held.items() if h},
            "running": [m for m, d in B.DMS.items() if d.vote_now]}


class VotePart:
    """Methods of bridge.DM. The vote: self.lock is never held while the minds are asked."""

    def vote_cfg(self):
        """(off | watch | on, the config) for this mode: magi-config.json, or the PC test's own switch while it lasts."""
        c, held = V.load_config(B.MAGI_CONFIG), B.vote_held(self.mode)
        if held is None:
            return c[self.mode], {**c, "broken": False, "test": False}
        return held["set"], {**c, "seconds": held["limit"] or c["seconds"], "broken": held["broken"], "test": True}

    def _vote_forget(self):
        self.vote_lines = []

    # ---------- the call ----------
    def magi_op(self, data):
        """POST /magi: the DM's call (the DM Helper's `magi` action) or code's own ({by: "code", foe, pc, standing, facts,
        stopped?}, fight-finish.js; stopped: the blow could not land anyway, so there is no vote and does is "stopped"). It
        answers when the vote is over, `seconds` of the config at most: {ok, text: for the DM alone, does?: what the fight
        code does with the foe, None: as without a vote}; ok False: it was no call, or another vote runs."""
        t0, code = time.monotonic(), data.get("by") == "code"
        foe, pc, standing = V.one_line(data.get("foe")), V.one_line(data.get("pc")), data.get("standing") or []
        vote, why = V.foe_vote(foe, pc, standing, data.get("facts")) if code else V.call(data)
        if vote is None:
            return {"ok": False, "why": why}
        gate, c = self.vote_cfg()

        def answer(r, how="on"):
            if not code:
                return {"ok": True, "text": V.for_dm(vote, r, how)}
            does = V.foe_does(r) if how == "on" else None
            return {"ok": True, "does": does, "text": V.foe_words(does, foe, pc, standing) if does else ""}
        if gate == "off":
            return answer(None, "off")
        if code and data.get("stopped"):
            return {"ok": True, "does": "stopped" if gate == "on" else None, "text": ""}
        if not self._vote_begin(vote, gate == "on", c["seconds"] if code else 0):
            return {"ok": False, "why": "another vote is still running: call it again when it is over"}
        beside = False
        try:
            if not c["test"] and sum(not x.get("test") for x in B.vote_records(self.mode)) >= c["per_night"]:
                B.log(f"magi vote ({self.mode}, {gate}): {vote['kind']}: not held, {c['per_night']} tonight already")
                return answer(None, gate)
            if gate == "watch":
                threading.Thread(target=self._vote_watch, args=(vote, data, c), daemon=True).start()
                beside = True
                return answer(None, "watch")
            kept = self._vote_kept(vote) if vote["kind"] == "ruling" and not vote["again"] else None
            if kept:
                B.log(f"magi vote ({self.mode}): a ruling asked again: the kept one is given")
                return {"ok": True, "text": V.kept_for_dm(kept)}
            return answer(self._vote_hold(vote, data, c, gate, t0))
        finally:
            if not beside:
                self.vote_now = None

    def _vote_begin(self, vote, shown, wait):
        """One vote at a time in a conversation. False when another still runs after `wait` seconds."""
        until = time.monotonic() + wait
        while True:
            with self.lock:
                if self.vote_now is None:
                    self.vote_now = {"shown": shown and vote["kind"] != "plot", "on": shown}
                    return True
            if time.monotonic() >= until:
                return False
            time.sleep(0.05)

    def _vote_watch(self, vote, data, c):
        """`watch`: the vote runs beside the DM's own pick and is only logged."""
        try:
            self._vote_hold(vote, data, c, "watch", time.monotonic())
        except Exception as e:
            B.log(f"magi vote ({self.mode}) error: {e!r}")
        finally:
            self.vote_now = None

    def _vote_hold(self, vote, data, c, gate, t0):
        """Holds the vote, logs it and, when the switch is on, keeps it and has the table told. -> what came of it
        (magi_vote.settle), or None: something broke, and the DM's own pick stands."""
        on, talk = gate == "on", id(self.state)
        story = self.mode == "tutorial" and B.tutorial_load() is not None          # its words are kept from Dustin
        search = self._vote_search(vote) if on else None
        r = None
        try:
            if on:
                self.vote_board = {"t": round(time.time(), 1), **V.board(vote, None, self.mode, story)}
            library = V.Library(os.path.join(R.RULES_DIR, "books"))
            table = self._vote_table(vote, data, library)
            answers = V.hold(vote, table, self._vote_asker(c, gate), max(0.01, c["seconds"] - (time.monotonic() - t0)))
            r = V.settle(vote, answers, table, library)
            ms = round(1000 * (time.monotonic() - t0))
            G.log_line(B.VOTE_LOG, V.whole(vote, answers, r, mode=self.mode, gate=gate, by="code" if vote.get("standing") else "dm",
                                           ms=ms, **({"tutorial": True} if story else {}), **({"test": True} if c["test"] else {})))
            B.log(f"magi vote ({self.mode}, {gate}): {vote['kind']}: {r['how']} {r['score']}".rstrip() + f", {ms} ms")
            if on:
                self.vote_board = {"t": round(time.time(), 1), **V.board(vote, r, self.mode, story)}
                line = V.table_line(vote, r, self._vote_strangers())
                if line and id(self.state) == talk:                                  # (not into a new session)
                    with self.lock:
                        self.vote_lines.append(line)
        except Exception as e:
            B.log(f"magi vote ({self.mode}) error: {e!r}")
            if on and r is None:
                self.vote_board = None
        finally:
            if search:
                search(r)
            elif on and r:
                self._vote_note(vote, r)
        return r

    def _vote_asker(self, c, gate):
        """hold()'s ask: one call, and its line in usage.jsonl."""
        def ask(seat, prompt, seconds):
            t0, ev, err = time.monotonic(), {}, None
            try:
                words, ev = B.vote_run(V.system(seat), prompt, seconds, c["seats"][seat], c["effort"][seat], c["broken"])
                return words
            except Exception as e:
                err = "late" if type(e).__name__ == "TimeoutExpired" else type(e).__name__
                raise
            finally:
                rec = {**U.TurnMeter().finish(ev), "model": c["seats"][seat], "seconds": round(time.monotonic() - t0, 1)}
                U.log_line(B.USAGE_LOG, {"mode": self.mode, "kind": f"magi:{seat}", **rec, **({"failed": err} if err else {}),
                                         **({"watch": True} if gate == "watch" else {})})
        return ask

    # ---------- what the minds are given ----------
    def _vote_table(self, vote, data, library):
        """The table's side of the prompts (magi_vote.prompt). data["pcs"]: Wounds and Conditions as the game has them."""
        seats = {G.first_name(u["pc"]).lower(): u for u in reversed(self._rz_seats())}
        sheets = {G.first_name(p["name"]).lower(): p for p in data.get("pcs") or [] if isinstance(p, dict) and p.get("name")}
        party = {G.first_name(p["name"]).lower(): p for p in self._rz_party()} or sheets
        pcs = [{**p, "here": seats[k].get("active") if k in seats else None,
                **{x: sheets[k][x] for x in ("wounds", "conditions") if sheets.get(k, {}).get(x)}} for k, p in party.items()]
        with self.lock:
            history = list(self.state["history"])
        kept = self._vote_rulings()
        return {"pcs": pcs, "lines": [TH.line_of(e) for e in TH.public_entries(history)[-V.LINES:]],
                "agreement": V.agreement(B.vote_read(B.CAMPAIGN_LOG)),         # the same people sit at the sandbox's table
                "rules": V.optional_rules(B.vote_read(B.TABLE_RULES)),
                "rulings": V.bearing(f"{vote['question']} {vote['rule']}", kept),
                "pages": [p for p in (library.page(ref) for ref in vote["pages"]) if p]}

    def _vote_strangers(self):
        """The names the party does not know yet: people it has not met, places and things it has not learned of."""
        npcs = N.load_cached(B.SANDBOX_NPC_DIR if self.mode == "tutorial" else B.NPC_DIR, B.log)
        world = WC.load_cached(B.world_folder(self.mode), B.log)
        unknown = [c for c in npcs.values() if not c.get("met")] + [c for c in world.values() if not c.get("known")]
        return [n for c in unknown for n in [c["name"], *c["aliases"]] if n]

    # ---------- a ruling, kept ----------
    def _vote_rulings(self):
        """Every ruling this conversation has kept: [{question, result, where}], tonight's votes first, then its log, then
        the ruling cards."""
        out = [{"question": x["question"], "result": x["options"][x["result"]["option"]], "where": "by a vote tonight"}
               for x in reversed(B.vote_records(self.mode))
               if x["kind"] == "ruling" and x.get("gate") == "on" and x["result"].get("option") is not None]
        sandbox = self.mode == "tutorial"
        out += reversed(V.log_rulings(B.vote_read(B.SANDBOX_LOG if sandbox else B.CAMPAIGN_LOG),
                                      NT.SANDBOX_HEAD if sandbox else NT.RULING_HEAD, "Ruling: " if sandbox else ""))
        cards = WC.load_cached(B.world_folder(self.mode), B.log).values()
        return out + [{"question": f"{c['name']}. {c['about']}", "result": c["about"] or c["name"],
                       "where": f"its card {B.WORLD_REL[self.mode]}{c['slug']}.md"} for c in cards if c["kind"] == "ruling"]

    def _vote_kept(self, vote):
        """The kept ruling this question asks again, or None: by its words, else by its meaning where that is on."""
        kept = self._vote_rulings()
        same = V.same_question(vote["question"], kept)
        if same or not kept or B.MEANING is None or B.MEANING.gate():
            return same
        items = [{"slug": str(i), "name": k["question"], "path": k["where"], "text": k["question"]} for i, k in enumerate(kept)]
        picks, _, _ = B.MEANING.match([vote["question"]], items)
        return kept[int(picks[0]["slug"])] if picks else None

    def _vote_note(self, vote, r, clerk=""):
        """A ruling's note goes into the records as the DM's own would (notes.py). clerk: what the rules clerk found."""
        body = V.note(vote, r)
        if body:
            self.run_notes([{"kind": "note", "target": "ruling", "body": "\n".join(x for x in (body, clerk) if x),
                             "text": "[note ruling]", "open": False}], by="code", kind="magi")

    def _vote_search(self, vote):
        """The rules clerk looks in the books while the minds vote (a ruling with a `rule`). None: nothing to look up; else a
        function that is given the vote's result: the note is filed when the clerk is done too."""
        if vote["kind"] != "ruling" or not vote["rule"] or B.CLERK is None:
            return None
        over, came = threading.Event(), []

        def look():
            says, t0 = None, time.monotonic()
            try:
                with B.CLERK.work.on("clerk"):
                    says = B.CLERK.run(R.make_prompt(vote["rule"]))
                B.CLERK.log(f"rules clerk: a ruling's vote asked: {vote['rule']} | answer ({time.monotonic() - t0:.0f} s): "
                            f"{V.clip(says, 600)}")
            except Exception as e:
                B.CLERK.log(f"rules clerk: a ruling's vote got no answer: {e!r}")
            over.wait()
            if came[0]:
                self._vote_clerk(vote, came[0], says or "")
        threading.Thread(target=look, daemon=True).start()

        def done(r):
            came.append(r)
            over.set()
        return done

    def _vote_clerk(self, vote, r, says):
        """The clerk is done and the vote is over: the ruling's note, and a page it found on the DM's next prompt."""
        try:
            source = B.CLERK_SOURCE.findall(says)
            if R.NOT_IN_BOOKS.match(says):
                self._vote_note(vote, r, "The rules clerk: not in the rulebooks.")
            elif not source or R.FOR_DM.match(says) or r["how"] == "book":       # nothing found, or the vote had a page
                self._vote_note(vote, r)
            else:
                self._vote_note(vote, r, f"The rules clerk points at {source[-1]}: check it.")
                with self.lock:
                    self.do_facts.append(
                        f"- The rules clerk: {source[-1]} answers tonight's ruling on \"{vote['question']}\": "
                        f"\"{V.clip(B.CLERK_SOURCE.sub('', says), 500)}\". Read it. If it does, the book holds from now on, what happened "
                        "stands, and you correct it openly.")
        except Exception as e:
            B.log(f"magi vote ({self.mode}): the ruling was not kept: {e!r}")

    # ---------- the line the table sees ----------
    def _vote_top(self, desk):
        """The lines of the votes that are over, for the top of this reply: the DM's or the fight desk's, not one of the roll
        desk's or a blow line. They stay until the reply is out (_vote_told)."""
        with self.lock:
            return list(self.vote_lines) if desk is None else []

    def _vote_told(self, lines):
        with self.lock:
            self.vote_lines = [x for x in self.vote_lines if x not in lines]
