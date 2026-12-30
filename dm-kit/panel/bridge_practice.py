"""Practice nights (practice.py): the stand-ins started, stopped and shown.

A part of bridge.py, which holds the map and the rules of the parts.
"""
import json, os, shutil, subprocess, time
import practice as PR
import practice_tastes as PT
import spotlight as SP
import table_hand as TH
import tastes as TS

import bridge as B


PRACTICE_LOG = os.path.join(B.LOGDIR, "practice.log")
PRACTICE_WINDOWS = os.path.join(B.DM_DIR, "practice", "windows.mjs")


def practice_log(msg):
    B._append(B.PRACTICE_LOG, msg)
    B.log(msg)


def practice_call(system, prompt, timeout, model):
    """A stand-in's or the judge's one call: no tools, in the table hand's empty folder beside the DM kit."""
    return TH.run_claude(system, prompt, timeout, model=model, effort="low" if "haiku" in model else None)


def practice_commit():
    """The commit the kit runs: the DM kit has no .git above it on the PC (a link), so the clone is asked."""
    for where in (B.DM_DIR, os.path.join(os.path.expanduser("~"), "repos", "malus-dm-kit")):
        try:
            p = subprocess.run(["git", "rev-parse", "--short", "HEAD"], cwd=where, capture_output=True, text=True, timeout=10,
                               creationflags=TH.NOWIN)
            if p.returncode == 0 and p.stdout.strip():
                return p.stdout.strip()
        except Exception:
            pass
    return ""


def practice_running():
    return B.PRACTICE_PROC is not None and B.PRACTICE_PROC.poll() is None


def practice_refuse():
    """Why a night may not start now, from the bridge's side, or None."""
    d = B.DMS.get("tutorial")
    if d is not None and d.desk is not None:
        return "the fight desk is running in the sandbox"
    if d is not None:
        v = d.ready.view(time.time())
        if v and v.get("open"):
            return "a ready check is open in the sandbox"
    try:
        missing = PR.rubric()[1]
    except Exception as e:
        return f"the judge's checklist cannot be cut from the guide ({e!r})"[:200]
    if missing:
        return "the guide no longer has the judge's entries: " + "; ".join(missing)
    return None


PRACTICE_REFUSED = [None]


class PracticeTutorial:
    """A practice night's hands on the guided tutorial's record (practice.Night's `tutorial`, issue #100 Build 4): its
    status, the running run's or the last ended one's. The runner starts, claims and ends it through the Sandbox setup
    macro in Foundry (windows.mjs); nothing here changes it."""

    def status(self):
        return B.tutorial_op({"op": "status"})


class PracticeTastes:
    """A practice night's hands on the stand-ins' notes and their spotlight sheet (practice.Night's `tastes`, issue
    #100 Build 3). Everything it writes is in players/practice/; a real note is only ever read, and only its
    player's own word lets a stand-in play with it (practice_tastes.allowed)."""

    def kinds(self):
        return B.TASTES.cfg()["kinds"]

    def real(self, players, gm):
        """The real note behind a copy, when a stand-in may play with it: the first of its players' that is allowed
        (the PC played from the GM window is the game's owner's own: allowed from the start), else None."""
        with B.TASTES_LOCK:
            for name in players or []:
                name = str(name)
                if name and name != TS.CLAUDE and B.TASTES.exists(name):
                    note = B.TASTES.load(name)
                    if PT.allowed(note, always=bool(gm)):
                        return note
        return None

    def start(self, draw, notes):
        """The night's practice notes: a real note's copy for a stand-in that plays with one, an empty note for the
        others (their quiz or the night's read fills it), and a fresh sheet."""
        with B.TASTES_LOCK:
            for login, d in draw.items():
                B.practice_notes().save(PT.copy_note(notes[login], login) if d.get("real") and login in notes else TS.empty_note(login))
        self.fresh_sheet()
        B.tastes_log(f"practice: {len(draw)} practice note(s) set for the night, {sum(1 for d in draw.values() if d.get('real'))} from a real note")

    def _sheet(self):
        return SP.Sheet(os.path.join(B.practice_notes().folder, "spotlight-tutorial.json"), B.practice_notes(),
                        gap_seconds=float(B.do_cfg("tutorial")["session_gap_hours"]) * 3600)

    def fresh_sheet(self):
        with B.SPOT_LOCK:
            self._sheet().save(SP._empty())

    def sheet(self):
        with B.SPOT_LOCK:
            return dict(((self._sheet().load().get("night") or {}).get("players")) or {})

    def read(self, items, date):
        return B.tastes_read("tutorial", date, force=True, items=items, notes=B.practice_notes(), skip=())

    def notes(self, logins):
        with B.TASTES_LOCK:
            return {l: B.practice_notes().load(l) for l in logins if B.practice_notes().exists(l)}


def practice_fresh(why):
    """Each run, and the table after a night, starts on a fresh sandbox conversation: the last one's fight desk and
    its brief go with it (a desk left running turned the next night down)."""
    d = B.DMS.get("tutorial")
    if d is None:
        return
    try:
        d.new_session()
        B.practice_log(f"practice: a fresh sandbox conversation ({why})")
    except Exception as e:
        B.practice_log(f"practice: no fresh sandbox conversation ({why}): {e!r}"[:300])


def practice_start(data):
    """The button or the macro: start windows.mjs, which then begins the night."""
    if B.practice_running() or (B.PRACTICE is not None and B.PRACTICE.state != "idle"):
        return {"ok": False, "why": "a practice night is already on"}
    c = PR.load_config()
    if not c.get("on"):
        return {"ok": False, "why": "practice is switched off (panel\\practice-config.json \"on\")"}
    why = B.practice_refuse()
    if why:
        return {"ok": False, "why": why}
    node = shutil.which("node") or "node"
    args = [node, B.PRACTICE_WINDOWS]
    only = data.get("only")
    if isinstance(only, list) and only:
        args += ["--only", ",".join(str(x) for x in only)]
    if data.get("cap"):
        args += ["--cap", str(int(data["cap"]))]
    if data.get("seed") is not None:
        args += ["--seed", str(int(data["seed"]))]
    if isinstance(data.get("owners"), dict) and not data.get("via"):     # the PC test's made-up owners, never a relayed word
        args += ["--owners", json.dumps(data["owners"])]
    try:
        os.makedirs(os.path.join(B.LOGDIR, "practice"), exist_ok=True)
        out = open(os.path.join(B.LOGDIR, "practice", "windows.log"), "a", encoding="utf-8")
        B.PRACTICE_PROC = subprocess.Popen(args, cwd=os.path.dirname(B.PRACTICE_WINDOWS), stdout=out, stderr=subprocess.STDOUT,
                                         creationflags=TH.NOWIN)
    except Exception as e:
        return {"ok": False, "why": f"windows.mjs did not start: {e!r}"[:200]}
    B.PRACTICE_REFUSED[0] = None
    B.practice_log(f"practice: windows.mjs started (pid {B.PRACTICE_PROC.pid}){' only ' + ','.join(only) if only else ''}")
    return {"ok": True, "started": True}


def seat_test(data):
    """POST /seat-test, the PC test of the owner's seat (#168; dm-kit/build-test/owners-seat), in memory and the sandbox alone:
    {owners: [login ids], seconds}  these count as the table's own logins for a while (an hour at most; [] ends it)
    {line: "health" | "story" | "dm", text}  one such line in the sandbox's history, as code or the DM would leave it, with
    no turn and no voice"""
    if isinstance(data.get("owners"), list):
        B.SEAT_TEST["owners"] = [str(i)[:40] for i in data["owners"] if str(i).strip()][:8]
        B.SEAT_TEST["until"] = time.time() + max(0.0, min(3600.0, float(data.get("seconds") or 900)))
        return {"ok": True, **B.SEAT_TEST}
    line, text = data.get("line"), str(data.get("text") or "PC test")[:600]
    if line == "health":
        B.hand_capped("tutorial", 150)
    elif line == "story":
        B.DMS["tutorial"].add("note", text, secret=True, health=False)
    elif line == "dm":
        B.DMS["tutorial"].add("dm", text)
    else:
        return {"ok": False, "error": "owners, or line: health, story or dm"}
    return {"ok": True}


def practice_op(data):
    """POST /practice: {start, only?, cap?, seed?, owners? (the PC test)} | {stop} | {op: begin | run-start | turn | did | tick | run-end | end | status}."""
    if data.get("start"):
        return B.practice_start(data)
    if data.get("stop"):
        if B.PRACTICE is not None and B.PRACTICE.request_stop(str(data.get("why") or "stopped by the button")):
            return {"ok": True, "stopping": True}
        return {"ok": False, "why": "no practice night is on"}
    op = data.get("op") or "status"
    if op == "status":
        return {"ok": True, **(B.PRACTICE.status() if B.PRACTICE else {"state": "idle"}), "last": PR.last_night(B.LOGDIR),
                "windows": B.practice_running(), "refused": B.PRACTICE_REFUSED[0]}
    if op == "refused":
        # windows.mjs would not start a night: why, for the button's next look (never a password: it reads none out)
        B.PRACTICE_REFUSED[0] = {"why": str(data.get("why") or "")[:300], "t": time.time()}
        B.practice_log(f"practice: refused: {B.PRACTICE_REFUSED[0]['why']}")
        return {"ok": True}
    if op == "begin":
        if B.PRACTICE is not None and B.PRACTICE.state != "idle":
            return {"ok": False, "why": "a practice night is already on"}
        cfg = PR.load_config()
        if data.get("cap"):
            cfg["dm_turns"] = int(data["cap"])
        B.PRACTICE = PR.Night(cfg=cfg, call=B.practice_call, log=B.practice_log, logdir=B.LOGDIR, usage_log=B.USAGE_LOG,
                            commit=B.practice_commit(), tastes=B.PracticeTastes() if B.TASTES.cfg()["on"] else None,
                            tutorial=B.PracticeTutorial(), rule_zero_log=B.RULE_ZERO_LOG,
                            vote_log=B.VOTE_LOG if B.DMS["tutorial"].vote_cfg()[0] != "off" else None)
        out = B.PRACTICE.begin(only=data.get("only") or None, pcs=[str(x) for x in data.get("pcs") or []],
                             campaign=[str(x) for x in data.get("campaign") or []],
                             present=[str(x) for x in data.get("present") or []], refuse=B.practice_refuse(),
                             owners=data.get("owners") if isinstance(data.get("owners"), dict) else None,
                             seed=data.get("seed"))
        if out.get("ok"):
            B.practice_save_logins(data.get("login_ids") or [])
        return out
    if B.PRACTICE is None:
        return {"ok": False, "why": "no practice night is on"}
    if op == "run-start":
        out = B.PRACTICE.run_start(data.get("seed"))
        if out.get("run"):
            B.practice_fresh("a practice run starts")
        return out
    if op == "turn":
        return B.PRACTICE.turn(str(data.get("login") or ""), data.get("seen") or [], str(data.get("sheet") or ""),
                             [str(b) for b in data.get("buttons") or []], str(data.get("note") or ""))
    if op == "did":
        return {"ok": B.PRACTICE.did(str(data.get("login") or ""), data.get("action") or {}, data.get("result") or "")}
    if op == "planted":       # the PC test planted a fault on purpose (#105 C1): listed as planted, never as broke
        return B.PRACTICE.planted(data.get("check"), data.get("token"), data.get("t"))
    if op == "tick":
        return B.PRACTICE.tick(data.get("foundry") or {})
    if op == "run-end":
        return B.PRACTICE.run_end(data.get("records") or {}, str(data.get("why") or ""), bool(data.get("cut")), data.get("failed"))
    if op == "end":
        out = B.PRACTICE.end(data.get("final") or {})
        B.practice_fresh("the practice night is over")
        return out
    return {"ok": False, "why": f"unknown op {op!r}"}


PRACTICE_IDS = os.path.join(B.LOGDIR, "practice-logins.json")


def practice_save_logins(ids):
    """The practice logins' user ids (never a password), so their lines stay out of every real note (#77, #100)."""
    try:
        with open(B.PRACTICE_IDS, "w", encoding="utf-8") as f:
            json.dump([str(i) for i in ids if i], f)
    except OSError:
        pass


def practice_ids():
    try:
        with open(B.PRACTICE_IDS, encoding="utf-8") as f:
            return set(json.load(f))
    except Exception:
        return set()


def practice_page():
    """GET /practice-page: the newest report, as plain text in a page."""
    folder = PR.REPORTS_DIR
    try:
        names = sorted(n for n in os.listdir(folder) if n.endswith(".md"))
    except OSError:
        names = []
    if not names:
        return "<!doctype html><title>Practice night</title><p>No practice night has run yet.</p>"
    with open(os.path.join(folder, names[-1]), encoding="utf-8") as f:
        text = f.read()
    esc = text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
    return f"<!doctype html><title>Practice night</title><pre style='white-space:pre-wrap;font:14px/1.4 sans-serif'>{esc}</pre>"
