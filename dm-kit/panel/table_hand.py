"""The table hand (2026-11-21, brief project-files/briefs/haiku-small-jobs.md in the repo, issue #34).

Small chores stop costing the story DM (Sonnet) a turn or a tool call. A short-lived helper on
Haiku (MODEL below) does them from a few hundred words of public table text:
  quiet    the quiet timer fired: does a push help (NUDGE, the DM gets today's nudge) or not (QUIET, no turn)?
  reply    after each DM reply: the music's mood (the score) and people the party now knows by name (meet)
  scribe   the scribe's notes when the DM Helper's local model is off (the scribe's own text, unchanged)
  tastes   once a night has ended: what each player seemed to enjoy (tastes.py, issue #77; bridge.tastes_read)

Every call is a fresh one-shot Claude Code with no tools, no MCP servers, no settings, no slash commands and
no session kept, in an empty folder beside the DM kit (FOLDER: never inside it, so the DM's guide never loads).
The job's instructions are dm-kit/hand/<job>.md, passed as the system prompt. Answers are lines from a fixed
menu; anything else is thrown away and counted. It only ever sees what the whole table read: no whisper, no
private panel line, no hidden token, no NPC card, no DM record. Off, slow, an error or the hourly cap: the job
falls back to what happens without it. Calls never run on the DM's worker thread.

Settings: panel\\hand-config.json, read on each use (Dustin's word only; no panel button).
Logs: one line per call in panel\\logs\\usage.jsonl (kinds hand:quiet, hand:reply, hand:scribe, hand:tastes, hand:test) and
one in panel\\logs\\hand.log (job, what it answered, what code did, seconds).

Pure logic (prompts, reading answers, skip rules, the chore queue) takes its inputs as parameters, so
test_table_hand.py runs with no Claude. The gatekeeper (gate.py, brief haiku-gatekeeper.md, build 5) shares the
hourly cap and the folder.
"""
import json
import os
import re
import shutil
import subprocess
import threading
import time

import magi as MG
import usage as U

MODEL = "claude-haiku-5-5"
HERE = os.path.dirname(os.path.abspath(__file__))
DM_DIR = os.path.dirname(HERE)
JOB_DIR = os.path.join(DM_DIR, "hand")                  # quiet.md, reply.md: the jobs' instructions
FOLDER = r"J:\warhammer fantasy roleplay\Malus Hand"    # where each call runs: empty, a sibling of the DM kit
CONFIG_PATH = os.path.join(HERE, "hand-config.json")
NOWIN = 0x08000000 if os.name == "nt" else 0
DEFAULTS = {
    "on": True,                    # the whole table hand
    "quiet_check": True,           # job: the quiet check
    "music": True,                 # job: after each reply, the music half
    "names": True,                 # job: after each reply, the names half
    "scribe_standin": True,        # job: the scribe's stand-in when the local model is off
    "tastes": True,                # job: the night's read of what each player enjoys (issue #77)
    "standin_after_seconds": 180,  # the local model not ready this long: the stand-in takes the notes
    "timeout_seconds": 20,         # a job's answer later than this is no answer
    "max_calls_per_hour": 150,     # the runaway guard: past it every job falls back until the hour turns
    # the gatekeeper (gate.py, brief haiku-gatekeeper.md): off | watch | on per mode; owners: user ids that count as
    # the table's own logins besides the GM logins and the players of the PC played from the GM window (hand.js)
    "gate": {"tutorial": "on", "campaign": "watch", "owners": []},
    # the Rule Zero check on the DM's words (rule_zero.py, brief rule-zero-check.md): off | watch | cut per mode, the
    # seconds a reply may be held for it, how many reads an hour
    "rule_zero": {"tutorial": "off", "campaign": "off", "seconds": 2.5, "per_hour": 240},
    # old facts (old_records.py, old_facts.py, brief old-facts-check.md): off | search (code hands the DM the record lines
    # with a question about the past) | on (and a Haiku holds the answer against them) per mode, the seconds an answer may
    # be held for it, how many reads an hour
    "old_facts": {"tutorial": "off", "campaign": "off", "seconds": 5.0, "per_hour": 120},
}
SWITCH = {"quiet": "quiet_check", "scribe": "scribe_standin", "tastes": "tastes"}   # "reply" needs music or names on
SCRIBE_TIMEOUT = 120               # a notes pass writes a few hundred words


# ---------- settings ----------
def load_config(path=CONFIG_PATH):
    """hand-config.json, made with the defaults if it is missing. A broken or wrong-typed value keeps its default."""
    c = dict(DEFAULTS)
    try:
        with open(path, encoding="utf-8-sig") as f:
            raw = json.load(f)
        for k, v in (raw.items() if isinstance(raw, dict) else []):
            if k in DEFAULTS and type(v) is type(DEFAULTS[k]):
                c[k] = v
            elif k in DEFAULTS and isinstance(DEFAULTS[k], int) and isinstance(v, float) and not isinstance(v, bool):
                c[k] = int(v)
    except FileNotFoundError:
        try:
            with open(path, "w", encoding="utf-8") as f:
                json.dump(DEFAULTS, f, indent=1)
        except OSError:
            pass
    except Exception:
        pass
    return c


def job_on(c, job):
    """Is this job switched on? (reply: when music or names is on.)"""
    if not c.get("on"):
        return False
    if job == "reply":
        return bool(c.get("music") or c.get("names"))
    return bool(c.get(SWITCH.get(job, "on"), True))


def job_text(job, folder=JOB_DIR):
    with open(os.path.join(folder, f"{job}.md"), encoding="utf-8") as f:
        return f.read().strip()


# ---------- the call ----------
_FLAGS = {}


def cli_flags(exe, run=subprocess.run):
    """The flags this Claude Code knows (from `claude --help`, read once per exe): newer flags are used only
    when the installed version has them."""
    if exe not in _FLAGS:
        try:
            p = run([exe, "--help"], capture_output=True, text=True, encoding="utf-8", errors="replace",
                    timeout=30, creationflags=NOWIN)
            _FLAGS[exe] = set(re.findall(r"--[a-z][a-z-]+", (p.stdout or "") + (p.stderr or "")))
        except Exception:
            _FLAGS[exe] = set()
    return _FLAGS[exe]


def claude_cmd(exe, system, flags=(), model=MODEL, effort="low"):
    """A table-hand call: Haiku, no tools at all, no MCP servers, no settings, no slash commands, no session.
    model, effort: practice (practice.py, #100) calls its stand-ins and its judge the same way. Its answer comes as a
    stream, the result last: only that says how much of the plan is used (#137)."""
    cmd = [exe, "-p", "--model", model, "--output-format", "stream-json", "--verbose",
           "--strict-mcp-config",               # no MCP servers
           "--tools", "",                       # no tools at all
           "--permission-mode", "dontAsk",
           "--disable-slash-commands",
           "--no-session-persistence",
           "--system-prompt", system]
    if "--restricted" in flags:
        cmd.append("--restricted")             # no settings files, no code-running tools
    if "--safe-mode" in flags:
        cmd.append("--safe-mode")              # no CLAUDE.md, skills, plugins, hooks
    if "--effort" in flags and effort:
        cmd += ["--effort", effort]            # a one-line menu answer needs little thinking
    return cmd


def claude_exe():
    for c in (shutil.which("claude"), os.path.expanduser(r"~\.local\bin\claude.exe")):
        if c and os.path.exists(c):
            return c
    return "claude"


ENV = {"MALUS_PANEL": "1", "ENABLE_CLAUDEAI_MCP_SERVERS": "false"}   # as the DM's (bridge.DM_ENV)


def child_env(base=None):
    """The environment for a Haiku call: ENV, and none of a Claude Code session's own variables (CLAUDECODE,
    CLAUDE_CODE_*), as restart-bridge.mjs starts the bridge. Inherited from a session (the PC step's), the gate's
    Haiku took about 3 s a verdict on 2026-11-22 against about 1 s."""
    base = os.environ if base is None else base
    return dict({k: v for k, v in base.items() if k != "CLAUDECODE" and not k.upper().startswith("CLAUDE_CODE_")}, **ENV)


def run_claude(system, prompt, timeout, exe=None, folder=FOLDER, run=subprocess.run, model=MODEL, effort="low", heard=None):
    """One call. Returns (answer text, the result event); raises on failure or after timeout seconds. heard(info) gets what
    Claude Code says of the plan's limits (dm_stopped.py), of a call that failed too."""
    exe = exe or claude_exe()
    os.makedirs(folder, exist_ok=True)
    p = run(claude_cmd(exe, system, cli_flags(exe, run), model=model, effort=effort), input=prompt, cwd=folder, capture_output=True,
            text=True, encoding="utf-8", errors="replace", timeout=timeout, creationflags=NOWIN,
            env=child_env())
    lines = (p.stdout or "").strip().splitlines()
    for line in lines if heard else ():
        if '"rate_limit_event"' in line:
            try:
                heard(json.loads(line).get("rate_limit_info"))
            except Exception:                    # never lose an answer to it
                pass
    try:
        ev = json.loads(lines[-1])
    except Exception:
        raise RuntimeError(f"no answer (exit {p.returncode}): {(p.stderr or '')[-300:]}")
    if not isinstance(ev, dict) or ev.get("is_error"):
        raise RuntimeError(f"error answer: {str((ev or {}).get('result'))[:300]}")
    return str(ev.get("result") or "").strip(), ev


def _short(text, n=160):
    t = re.sub(r"\s+", " ", str(text or "")).strip()
    return t if len(t) <= n else t[:n] + "..."


class Hand:
    """One per bridge. ask() is a fresh call or None; it never raises."""

    def __init__(self, config_path=CONFIG_PATH, usage_log=None, hand_log=None, run=None, now=time.time,
                 log=None, on_cap=None, heard=None):
        self.config_path = config_path
        self.usage_log = usage_log
        self.hand_log = hand_log
        self.run = run or (lambda system, prompt, timeout: run_claude(system, prompt, timeout, heard=heard))
        self.now = now
        self.log = log or (lambda m: None)
        self.on_cap = on_cap or (lambda mode, n: None)
        self.lock = threading.Lock()
        self.hour, self.calls, self.capped = None, 0, False
        self.off_menu = 0              # answers thrown away (not on the menu), counted
        self.work = MG.Work("balthasar", MG.BALTHASAR, logged=True)   # the call under way, for the MAGI board

    def cfg(self):
        return load_config(self.config_path)

    def wants(self, job, c=None):
        return job_on(c or self.cfg(), job)

    def _slot(self, mode, c):
        """Count one call against the hour. False past max_calls_per_hour (the GM panel is told once)."""
        hour = time.strftime("%Y-%m-%d %H", time.localtime(self.now()))
        with self.lock:
            if hour != self.hour:
                self.hour, self.calls, self.capped = hour, 0, False
            if self.calls >= int(c["max_calls_per_hour"]):
                first = not self.capped
                self.capped = True
            else:
                self.calls += 1
                return True
        if first:
            self.log(f"table hand: {c['max_calls_per_hour']} calls this hour, every job falls back until the hour turns")
            try:
                self.on_cap(mode, int(c["max_calls_per_hour"]))
            except Exception:
                pass
        return False

    def write_log(self, mode, job, answer, did, secs):
        """panel\\logs\\hand.log: job, what it answered, what code did, seconds."""
        if not self.hand_log:
            return
        try:
            os.makedirs(os.path.dirname(self.hand_log), exist_ok=True)
            with open(self.hand_log, "a", encoding="utf-8") as f:
                f.write(time.strftime("%Y-%m-%d %H:%M:%S ") +
                        f"{mode} {job}: {_short(answer) if answer is not None else '(no answer)'} -> {did}"
                        + (f" ({secs:.1f} s)" if secs is not None else "") + "\n")
        except Exception:
            pass

    def ask(self, job, prompt, mode="campaign", system=None, timeout=None, force=False):
        """One fresh call: (answer or None, seconds). None when the job is off, capped, failed or slow.
        force: a test call (Check Malus) that runs even with the job switched off."""
        c = self.cfg()
        if not force and not job_on(c, job):
            return None, None
        if not self._slot(mode, c):
            return None, None
        t0 = self.now()
        ans, ev, err = None, {}, None
        try:
            system = system if system is not None else job_text(job)
            with self.work.on(f"hand:{job}"):
                ans, ev = self.run(system, prompt, float(timeout or c["timeout_seconds"]))
        except subprocess.TimeoutExpired:
            err = f"slower than {int(float(timeout or c['timeout_seconds']))} s"
        except Exception as e:
            err = _short(repr(e), 300)
        secs = self.now() - t0
        if err:
            self.log(f"table hand {job} ({mode}) failed: {err}")
        rec = U.TurnMeter().finish(ev if isinstance(ev, dict) else {})
        rec.update(model=MODEL, seconds=round(secs, 1))
        if err:
            rec["failed"] = err
        else:
            rec["answer"] = _short(ans, 80)
        if self.usage_log:
            U.log_line(self.usage_log, {"mode": mode, "kind": f"hand:{job}", **rec})
        return (None if err else ans), secs

    def scribe_call(self, messages, max_tokens=500, temperature=0.2, timeout=180, mode="campaign"):
        """The scribe's model call, made by the table hand: the scribe's own system text and transcript piece,
        unchanged. Returns the text or None (the scribe then waits, as it does with its model off)."""
        system = "\n\n".join(str(m.get("content") or "") for m in messages if m.get("role") == "system")
        user = "\n\n".join(str(m.get("content") or "") for m in messages if m.get("role") != "system")
        ans, secs = self.ask("scribe", user, mode=mode, system=system, timeout=min(float(timeout), SCRIBE_TIMEOUT))
        self.write_log(mode, "scribe", None if ans is None else f"{len(ans)} chars",
                       "notes written by the scribe" if ans else "the scribe waits", secs)
        return ans


# ---------- what the table hand may read: public text only ----------
TAG = re.compile(r"\{([^{}/]{1,60})(?:/[a-z]*)?\}\s*[:,-]?\s*")
PUBLIC_ROLES = ("player", "roll", "dm")


def render_public(text):
    """A DM reply as the table read it: voice tags {Otto/m} "..." shown as Otto: "..." (as the panel does)."""
    return TAG.sub(lambda m: f"{m.group(1).strip()}: ", str(text or "")).strip()


def said_text(text):
    """What was said or written in a reply, without the speaker labels: a name only in a voice tag isn't told."""
    return TAG.sub("", str(text or ""))


FIGHT_LINE = "[Fight, from the DM Helper."   # fights by code (malus-narrator/fight.js): shown to GM logins only


def dm_only(e):
    """An entry players never see: a private whisper, a GM-only note, a fights-by-code line (private.js)."""
    return bool(e.get("private") or e.get("secret")) or (
        e.get("role") == "roll" and str(e.get("text") or "").startswith(FIGHT_LINE))


def public_entries(history):
    """The history entries the whole table could read: players' lines, rolls and DM replies. Never a private
    whisper (private), a GM-only note (secret), a fight line, an error or a note."""
    out = []
    for e in history or []:
        if not isinstance(e, dict) or e.get("role") not in PUBLIC_ROLES:
            continue
        if dm_only(e):
            continue
        if not str(e.get("text") or "").strip():
            continue
        out.append(e)
    return out


# An Opposed Test whose other side code rolled hidden (malus-narrator/tests-engine.js OPPOSED_BY_CODE, HIDDEN_SIDE, #90
# Build 2): its numbers and the outcome are the DM's alone, cut as private.js cuts them from every login's panel.
OPPOSED_BY_CODE = "\n[Opposed Test, Core p. 153: code rolled "
HIDDEN_SIDE = "(hidden: the Claude login's alone"


def roll_public(text):
    """A roll entry as the table reads it: a hidden other side of an Opposed Test cut off."""
    t = str(text or "")
    i = t.find(OPPOSED_BY_CODE)
    return t[:i].rstrip() if i >= 0 and t.find(HIDDEN_SIDE, i) > i else t


def line_of(e, cut=300):
    who = {"player": "Player", "roll": "Roll", "dm": "DM"}[e["role"]]
    text = render_public(e["text"]) if e["role"] == "dm" else roll_public(e["text"]) if e["role"] == "roll" else str(e["text"])
    text = re.sub(r"\s+", " ", text).strip()
    return f"{who}: {text if len(text) <= cut else text[:cut] + '...'}"


def last_question(text):
    """The question the DM's last reply ended on (its last two paragraphs), or None."""
    paras = [p.strip() for p in re.split(r"\n\s*\n", render_public(text)) if p.strip() and not p.strip().startswith(">")]
    for p in reversed(paras[-2:]):
        qs = re.findall(r"[^.!?\n]*\?", p)
        if qs:
            return re.sub(r"\s+", " ", qs[-1]).strip()
    return None


# ---------- job: the quiet check ----------
def unanswered_question(history):
    """The question the DM's last reply ended on, while nobody has typed or rolled since; else None."""
    pub = public_entries(history)
    return last_question(pub[-1]["text"]) if pub and pub[-1]["role"] == "dm" else None


def quiet_prompt(history, minutes, held_chat=(), n=8, cut=300, again=False):
    """again: this silence was looked at before, and left alone."""
    pub = public_entries(history)
    lines = [line_of(e, cut) for e in pub[-n:]]
    asked = unanswered_question(history)
    parts = [f"The table has been quiet for {minutes} minutes." +
             (" You looked at this silence before and left it alone." if again else ""), "", "The last public lines, oldest first:"]
    parts += lines or ["(none yet)"]
    if held_chat:
        parts += ["", "Table chat the players typed to each other meanwhile:"]
        parts += [f"- {_short(a, 40)}: {_short(t, 200)}" for a, t in list(held_chat)[-6:]]
    parts += ["", f"The game master's last reply ended by asking: {asked}" if asked
              else "The game master's last reply did not end on a question."]
    parts += ["", "QUIET or NUDGE?"]
    return "\n".join(parts)


def parse_quiet(ans):
    """QUIET, NUDGE, or None (no answer, or anything off the menu)."""
    if ans is None:
        return None
    t = re.sub(r"[\s.!*`\"']+", " ", str(ans)).strip().upper()
    return t if t in ("QUIET", "NUDGE") else None


# ---------- job: after each reply ----------
REPLY_CHARS, BEFORE_CHARS = 1500, 600


def reply_skip(reply, kind, whisper, fight, c):
    """Why the after-reply call is skipped (a reason in words), or None to make it."""
    if kind in ("handover", "startup"):
        return f"a {kind} turn"
    if whisper:
        return "a whisper exchange"
    if fight:
        return "a fight is on"
    if not (c.get("on") and (c.get("music") or c.get("names"))):
        return "music and names are switched off"
    body = [l for l in str(reply or "").splitlines() if l.strip() and not l.strip().startswith(">")]
    if not body:
        return "only > lines"
    return None


def cue_menu(library):
    """(cues {name: when it fits}, foe words {word: cue}) from music-library.json: the story and foe cues only,
    and the foe words of the foe cues (a fight cue's foes get their music when the fight starts)."""
    score = (library or {}).get("score") or {}
    cues = {k: str(v.get("says") or "") for k, v in (score.get("cues") or {}).items()
            if isinstance(v, dict) and v.get("kind") in ("story", "foe")}
    words = {}
    for cue, ws in (score.get("foes") or {}).items():
        if cue in cues and (score["cues"][cue].get("kind") == "foe") and isinstance(ws, list):
            for w in ws:
                words.setdefault(str(w).lower(), cue)
    return cues, words


def _cut_end(text, n):
    text = str(text or "").strip()
    return text if len(text) <= n else "..." + text[-n:]


def reply_prompt(players, reply, before, cues, words, playing, tokens, music=True, names=True):
    """players: the lines the reply answered; reply: its public text; before: the exchange before (context);
    playing: what the score plays now (words); tokens: the NPC tokens' names on the players' scene."""
    parts = ["What the players said just before:"]
    parts += [f"- {_short(p, 300)}" for p in players] or ["- (nothing: the game master spoke unprompted)"]
    parts += ["", "What the game master just said to the whole table:", _cut_end(render_public(reply), REPLY_CHARS)]
    if before:
        parts += ["", "Before that, for context:", _cut_end(render_public(before), BEFORE_CHARS)]
    if music:
        parts += ["", "Music cues (name: when it fits):"] + [f"- {k}: {v}" for k, v in cues.items()]
        parts += ["", "Foe words: " + ", ".join(sorted(words)), "", f"Music playing now: {playing or 'none'}"]
    else:
        parts += ["", "Music: not asked this time; answer music: none."]
    if names and tokens:
        parts += ["", "People on the map (token names as the players see them):"] + [f"- {t}" for t in tokens]
    else:
        parts += ["", "People on the map: none to name; answer met: none."]
    parts += ["", "Your lines:"]
    return "\n".join(parts)


MUSIC_LINE = re.compile(r"^music\s*:\s*(none|end|cue\s+(.+)|foe\s+(.+))$", re.I)
MET_LINE = re.compile(r"^met\s*:\s*(none|(.+?)\s*\|\s*(.+))$", re.I)


def name_in(name, text):
    n = re.escape(str(name).strip())
    return bool(n) and re.search(rf"(?<![\w]){n}(?![\w])", str(text or ""), re.I) is not None


def parse_reply(ans, cues, words, tokens, reply, music=True, names=True):
    """What the after-reply answer asks for: {"music": None | ("cue", name) | ("foe", word) | ("end",),
    "met": [(token, name)], "off": lines thrown away}. A met line counts only when its token name matches
    exactly one listed token and the name was said in the reply (not only in a voice tag)."""
    out = {"music": None, "met": [], "off": 0}
    if ans is None:
        return out
    said = said_text(reply)
    seen_music = False
    for raw in str(ans).splitlines():
        line = raw.strip().strip("`*").strip()
        if not line:
            continue
        m = MUSIC_LINE.match(line)
        if m:
            if seen_music:
                out["off"] += 1
                continue
            seen_music = True
            what = m.group(1).lower()
            if not music or what == "none":
                continue
            if what == "end":
                out["music"] = ("end",)
            elif m.group(2) is not None:
                cue = m.group(2).strip().strip("\"'").lower()
                if cue in cues:
                    out["music"] = ("cue", cue)
                else:
                    out["off"] += 1
            else:
                word = m.group(3).strip().strip("\"'").lower()
                if word in words:
                    out["music"] = ("foe", word)
                else:
                    out["off"] += 1
            continue
        m = MET_LINE.match(line)
        if m:
            if m.group(1).lower() == "none" or not names:
                continue
            tok, name = m.group(2).strip().strip("\"'"), m.group(3).strip().strip("\"'")
            hits = [t for t in tokens if t.lower() == tok.lower()]
            if len(out["met"]) >= 3 or len(hits) != 1 or not name or name.lower() == tok.lower() or not name_in(name, said):
                out["off"] += 1
                continue
            if hits[0] not in [t for t, _ in out["met"]]:
                out["met"].append((hits[0], name))
            continue
        out["off"] += 1
    return out


class ReplyRunner:
    """At most one after-reply call at a time per mode. Replies that arrive while one runs wait; the waiting
    call is replaced by one that covers the newest two."""

    def __init__(self, job, log=None, start=None):
        self.job = job                  # job(items): one call for these reply items (oldest first)
        self.log = log or (lambda m: None)
        self.start = start or (lambda fn: threading.Thread(target=fn, daemon=True).start())
        self.lock = threading.Lock()
        self.waiting, self.running = [], False

    def submit(self, item):
        with self.lock:
            self.waiting = (self.waiting + [item])[-2:]
            if self.running:
                return
            self.running = True
        self.start(self._run)

    def _run(self):
        while True:
            with self.lock:
                items, self.waiting = self.waiting, []
                if not items:
                    self.running = False
                    return
            try:
                self.job(items)
            except Exception as e:
                self.log(f"table hand reply job error: {e!r}")


# ---------- chores: what code does in Foundry (hand.js on the table GM's client runs them) ----------
CHORE_SECONDS = 60      # a chore not picked up in this long is dropped (late music is worse than none)


CHORE_WAIT_MAX = 25     # GET /chores?wait=N holds the request this long at most while no chore waits
CHORE_LIFE = {"do": 300, "state": 30}   # a change lives 5 minutes (do-lines brief, section 2); the status only while
                                        # a prompt can still use it
KEPT_ANSWER = ("do", "state")           # their whole answer is kept for the one waiting on it (wait_answer)
ANSWER_MAX = 20000                      # characters of a kept answer (others are cut to 500)


class Chores:
    """The bridge's chores for hand.js. hand.js asks with a wait (GET /chores?wait=25&who=<page>): the request is held
    until a chore comes, so a window the browser keeps in the background, whose timers it slows to once a minute,
    still gets a chore at once (a network answer is never slowed). A page reloaded or closed leaves its ask held here:
    a newer ask from another page ends it (holder), and an ask whose connection closed takes nothing (alive), so no
    chore goes to a page that can't run it. polled: when hand.js last asked."""

    def __init__(self, now=time.time, log=None):
        self.now, self.log = now, log or (lambda m: None)
        self.lock = threading.Lock()
        self.came = threading.Condition(self.lock)      # a chore was added
        self.items, self.n = [], 0
        self.polled = None
        self.holder = None                              # the page that asked last (who)
        self.answers = {}                               # id -> the kept answer of a "do" or "state" chore

    def add(self, mode, kind, args, why=""):
        with self.lock:
            self.n += 1
            c = {"id": f"c{int(self.now() * 1000)}-{self.n % 1000:03d}", "mode": mode, "kind": kind,
                 "args": dict(args), "why": why, "t": self.now(), "taken": None}
            self.items.append(c)
            del self.items[:-50]
            self.came.notify_all()
        return c

    def _drop_old(self):
        now, keep = self.now(), []
        for c in self.items:
            life = CHORE_LIFE.get(c["kind"], CHORE_SECONDS)
            if now - c["t"] > life:
                self.log(f"chore {c['id']} ({c['mode']} {c['kind']} {json.dumps(c['args'])[:300]}) dropped: not done in {life} s")
            else:
                keep.append(c)
        self.items = keep

    def take(self, mode=None, wait=0, who=None, alive=None):
        """GET /chores: the chores waiting (this mode's, or all), marked taken so a second poll doesn't run them twice.
        With none waiting, waits up to `wait` seconds (CHORE_WAIT_MAX at most) for one to come. who: the asking page;
        alive(): False once its connection has closed. Either way an ask that is no longer the page's takes nothing."""
        end = time.monotonic() + max(0.0, min(float(wait or 0), CHORE_WAIT_MAX))
        with self.lock:
            if who is not None and who != self.holder:
                self.holder = who
                self.came.notify_all()                  # an older page's ask stops waiting
            while True:
                self.polled = self.now()
                if (who is not None and who != self.holder) or (alive is not None and not alive()):
                    return []
                self._drop_old()
                out = []
                for c in self.items:
                    if c["taken"] is None and (mode is None or c["mode"] == mode):
                        c["taken"] = self.now()
                        out.append({k: c[k] for k in ("id", "mode", "kind", "args")})
                left = end - time.monotonic()
                if out or left <= 0:
                    return out
                self.came.wait(min(left, 1.0))          # a closed connection is noticed within a second

    def state(self, cid):
        """"waiting" (not taken yet), "taken" (hand.js is running it) or None (done, dropped, or never known)."""
        with self.lock:
            c = next((c for c in self.items if c["id"] == cid), None)
        return None if c is None else ("waiting" if c["taken"] is None else "taken")

    def cancel(self, cid):
        """Take back a chore hand.js has not taken yet (the gatekeeper gives its line to the DM). True if it was."""
        with self.lock:
            for i, c in enumerate(self.items):
                if c["id"] == cid and c["taken"] is None:
                    del self.items[i]
                    return True
        return False

    def done(self, results):
        """POST /chores-done: [{id, answer}] -> [(chore, answer)] for the ones it knew. A "do" or "state" chore's whole
        answer is kept for wait_answer; the others are cut to 500 characters (meet's is not cut)."""
        got = []
        with self.lock:
            by = {str(r.get("id")): r for r in results or [] if isinstance(r, dict)}
            keep = []
            for c in self.items:
                if c["id"] in by:
                    full = c["kind"] in KEPT_ANSWER
                    # meet's whole answer too: its card line, which code reads to set the card (notes.py), comes second
                    answer = str(by[c["id"]].get("answer") or "")[:ANSWER_MAX if full or c["kind"] == "meet" else 500]
                    got.append((c, answer))
                    if full:
                        self.answers[c["id"]] = answer
                        while len(self.answers) > 50:          # one nobody waited for never piles up
                            self.answers.pop(next(iter(self.answers)))
                else:
                    keep.append(c)
            self.items = keep
            if got:
                self.came.notify_all()                         # wait_answer
        return got

    def wait_answer(self, cid, wait_seconds, alive=None, total=None):
        """Wait for a "do" or "state" chore's answer: (answer, None), or (None, why) with why "no answer" (hand.js took
        it and did not answer within wait_seconds of taking it) or "not taken" (hand.js never took it in the chore's
        life, or alive() went False meanwhile: no window asks for chores). total: seconds from the chore's adding at
        most, taken or not (the table's state: a prompt waits for it only so long). A chore given up on is taken back,
        so a late answer is dropped."""
        with self.lock:
            while True:
                if cid in self.answers:
                    return self.answers.pop(cid), None
                c = next((c for c in self.items if c["id"] == cid), None)
                if c is None:
                    return None, "not taken"                    # dropped untaken (_drop_old), or never known
                now = self.now()
                if total is not None and now - c["t"] >= float(total):
                    self.items.remove(c)
                    return None, ("no answer" if c["taken"] is not None else "not taken")
                if c["taken"] is None:
                    life = CHORE_LIFE.get(c["kind"], CHORE_SECONDS)
                    if now - c["t"] > life or (alive is not None and not alive()):
                        self.items.remove(c)
                        return None, "not taken"
                    left = 1.0
                else:
                    left = c["taken"] + float(wait_seconds) - now
                    if left <= 0:
                        self.items.remove(c)
                        return None, "no answer"
                if total is not None:
                    left = min(left, c["t"] + float(total) - now)
                self.came.wait(min(max(left, 0.02), 1.0))


# ---------- the scribe's stand-in ----------
def standin_due(hc, lc, down_since, now):
    """May the table hand keep the scribe's notes now? Its switch on, the local model switched on in the panel
    (the Scribe button: off means no notes at all), and the local model not ready for standin_after_seconds."""
    return (bool(hc.get("on")) and bool(hc.get("scribe_standin")) and bool(lc.get("enabled")) and bool(lc.get("scribe"))
            and down_since is not None and now - down_since >= float(hc.get("standin_after_seconds", 180)))
