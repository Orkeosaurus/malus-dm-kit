"""Malus DM bridge.

Connects the "Talk to the DM" panel in Foundry to Claude Code running in the
background (headless, on Dustin's Claude subscription; no API key).

  pythonw bridge.py          run the bridge (Start Malus does this)

The panel talks to http://127.0.0.1:30777:
  GET  /state        history, busy flag, status line
  POST /say          {"text": "...", "kind": "player" | "roll"}
  POST /new          start a fresh DM session
  POST /replay       {"index": n} replay DM reply n (no index: the latest one)
  POST /play-beat    {"index": n, "beat": b} voice one page of DM reply n (the dialogue box)
  POST /stop-voice   stop the narrator mid-sentence
  GET  /handouts     the DM's player handouts (handouts/*.json), images copied into the world
  POST /handout-status  {"status": {id: "who it was shared with / shown to"}} -> handouts/status.md
  GET  /whispers     the DM's private notes to single players that haven't fully arrived yet
  POST /whisper-status  {"status": {id: "where it got to"}, "done": [ids]} -> whispers.json

Private whispers: the DM puts  [whisper <PC>] ... [/whisper]  blocks in a reply. The bridge
cuts them out (they are never shown in the panel log or read aloud to the table), voices them
as clips of their own, and the GM's Foundry client delivers each one to that player only:
a chat whisper, a private story box on their screen and the voice on their client alone.
Players whisper back with "kind": "whisper" (the panel's Private button, the private box's
Reply, or a Foundry chat whisper to the GM that the GM's client forwards here).

Every call takes an optional mode ("?mode=tutorial" on GET, "mode" in the POST body).
The tutorial is a separate DM conversation (state-tutorial.json) that follows
tutorial\\TUTORIAL.md, so practising never mixes with the campaign conversation.

DM Helper eyes (2026-11-17, see watch.py):
  POST /observe      {"events": [...], "state": {"paused": bool}}  from watch.js on the table GM's
                     client. Kept per mode, never a turn by itself: just before the next prompt the
                     bridge puts a short digest of them at its top. Events a watch tagged (and a PC
                     at 0 Wounds) are alerts and may give the DM a turn of its own, with no history
                     entry, so nothing shows in the panel unless the DM decides to speak.
  POST /alerts       {"on": bool}  the panel's "Alerts: on/off" switch (watch-config.json)
  POST /digest       {"mode": "campaign", "clear": bool}  what the next prompt's digest would say
                     right now, without using it up (for tests; "clear" drops the held events)
  POST /say kind "chat"  table chat; held for the digest unless it's for the DM (the chat screen)
Settings: watch-config.json. Alert turns are logged in logs\\alerts.log.

DM Helper local model (2026-11-17, see local_model.py and scribe.py):
  A small model on this PC, started when someone talks to the DM (if there is enough free video
  memory) and stopped after idle_stop_minutes. The chat screen asks it whether a table-chat line
  is for the DM (logs\\screen.log); the scribe keeps GM-only notes in scribe\\ and gives a new
  conversation's first prompt a short story-so-far. Model off or slow: today's plain rules.
  GET  /state        also has "local": {"state", "reason"} and "scribe_on"
  POST /local        {"on": bool}  the panel's "Scribe: on/off" switch (local-config.json)
Settings: local-config.json.

Table extras (2026-11-18):
  NPC cards: the DM's cards in npcs\\*.md (npc_cards.py). In campaign mode a prompt that names a
  card's NPC (in the player's text, the digest or an alert) carries that card's short summary
  after the digest, at most 3, each again only when the card changed or 20 turns passed; a new
  conversation's first prompt also lists every card name. Prompt only, never the panel or chat.
  Switch: "npc_cards" in watch-config.json.
  GET  /people          {rev, people: [{name, text, actor, portrait}]}: the player-safe part of the
                        cards the party has met, for the "People you've met" journal (people.js)
  POST /rules           {text, user_id, user}  a question for the rules clerk (rules_clerk.py);
                        returns {ok, id}. The DM is not told and spends no turn.
  GET  /rules-out       answers waiting for delivery;  POST /rules-delivered {ids: [...]}
  POST /health-report   {health: {...}}  from health.js on the table GM's client (every 20 s)
  GET  /health          {table_seen_seconds, health, health_seconds, dm: {busy, last_reply_seconds}}
                        for the pre-session check (check_malus.py). No turn, no model.
"""
import glob, hashlib, json, os, queue, re, shutil, subprocess, sys, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

HERE = os.path.dirname(os.path.abspath(__file__))
DM_DIR = os.path.dirname(HERE)                       # the Malus DM folder (CLAUDE.md lives there)
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(DM_DIR, "voice"))
import voice  # noqa: E402
import watch as W  # noqa: E402
from beats import split_beats  # noqa: E402
import local_model as L  # noqa: E402
import scribe as S  # noqa: E402
import npc_cards as N  # noqa: E402
import rules_clerk as R  # noqa: E402

PORT = 30777
STATE_FILES = {"campaign": os.path.join(HERE, "state.json"),
               "tutorial": os.path.join(HERE, "state-tutorial.json")}
TUTORIAL_PROMPT = ("TUTORIAL MODE. This conversation is the rules tutorial, not the campaign. "
                   "Before anything else, read tutorial/TUTORIAL.md and follow it; it overrides "
                   "CLAUDE.md where they differ. TUTORIAL.md changes from time to time; if you "
                   "read an older version earlier in this conversation, read it again now. "
                   "Only ever change tutorial actors (the '(Tutorial)' copies of the PCs and the "
                   "tutorial NPCs), never the real PCs. RULE ZERO (Dustin's rule): NEVER speak, "
                   "act, think or decide for a player character (any character a player "
                   "controls): no dialogue, actions or reactions for them; describe only the "
                   "world and NPCs. "
                   "You apply all damage yourself with wfrp4e-update-actor (wounds.value), "
                   "for PCs and NPCs, and you improvise freely; never refuse or tell the "
                   "players to edit a sheet.")
CAMPAIGN_PROMPT = ("RULE ZERO (Dustin's rule): NEVER speak, act, think or decide for a player "
                   "character (any character a player controls): no dialogue, actions, expressions or "
                   "reactions for them. Describe only the world, the NPCs and the results of "
                   "what the players said, then ask what they do.")
LOGDIR = os.path.join(HERE, "logs")
LOG = os.path.join(LOGDIR, "bridge.log")
DM_MODEL = "claude-sonnet-5-5"   # the DM's model (Dustin chose Sonnet on 2026-11-14 to save usage)
TUTORIAL_MODEL = "claude-sonnet-5-5"   # the tutor (Dustin moved it from Haiku to Sonnet on 2026-11-18 for quality)
RESUME_HOURS = 8         # reopen within this long and the DM carries on the same session
# Set for every DM process (campaign and tutorial). MALUS_PANEL: voice.py's Stop hook stays quiet,
# the bridge speaks. ENABLE_CLAUDEAI_MCP_SERVERS=false (2026-11-18): the DM reads typed text from
# players, so the claude.ai account connectors (Gmail, Google Drive, Microsoft 365, Claude Docs)
# are never loaded for it; foundry-mcp (from ~/.claude.json) is the only MCP server it needs.
DM_ENV = {"MALUS_PANEL": "1", "ENABLE_CLAUDEAI_MCP_SERVERS": "false"}
CLOCK_LINE = "[Clock %H:%M, real time at the table]"   # top of every campaign prompt (CLAUDE.md, "Table care")
os.makedirs(LOGDIR, exist_ok=True)

# DM Helper eyes: settings, logs, and what the table's client last said about the game.
WATCH_CONFIG = os.path.join(HERE, "watch-config.json")
ALERT_LOG = os.path.join(LOGDIR, "alerts.log")
PROMPT_LOG = os.path.join(LOGDIR, "prompts.log")
LOCAL_CONFIG = os.path.join(HERE, "local-config.json")
SCREEN_LOG = os.path.join(LOGDIR, "screen.log")
SCRIBE_DIR = os.path.join(HERE, "scribe")
ENGINE = None    # the local model process (local_model.Engine), made in main()
SCRIBE = None    # the scribe (scribe.Scribe), made in main()
NPC_DIR = os.path.join(DM_DIR, "npcs")
NPCS = None      # the campaign conversation's card recall (npc_cards.Recall), made in main()
CLERK = None     # the rules clerk (rules_clerk.Clerk), made in main()
RULES_LOG = os.path.join(LOGDIR, "rules.log")
RULES_STORE = os.path.join(HERE, "rules.json")
TABLE_RULES = os.path.join(DM_DIR, "table-rules.md")
HEALTH = {"t": 0.0, "health": None}   # the last health block from health.js
TABLE = {"seen": 0.0, "paused": False}   # seen: last /observe from watch.js (it posts every few seconds)
TABLE_ALIVE_SECONDS = 150    # a hidden GM window's heartbeat timer may only run once a minute
CONFIG_LOCK = threading.Lock()


def cfg():
    with CONFIG_LOCK:
        return W.load_config(WATCH_CONFIG)


def set_cfg(**changes):
    with CONFIG_LOCK:
        c = W.load_config(WATCH_CONFIG)
        c.update(changes)
        W.save_config(WATCH_CONFIG, c)
        return c


def lcfg():
    return L.load_config(LOCAL_CONFIG)


def wake_local():
    """Someone talked to the DM: the local model starts (in the background) if it is off."""
    if ENGINE is not None:
        threading.Thread(target=ENGINE.ensure, daemon=True).start()


def _append(path, msg):
    try:
        with open(path, "a", encoding="utf-8") as f:
            f.write(time.strftime("%Y-%m-%d %H:%M:%S ") + msg + "\n")
    except Exception:
        pass

# Player handouts: the DM writes handouts\<id>.json (see handouts\README.md); the panel on the
# GM's Foundry turns each into a journal entry that only the named players can see.
HANDOUT_DIR = os.path.join(DM_DIR, "handouts")
FOUNDRY_DATA = os.path.expandvars(r"%LOCALAPPDATA%\FoundryVTT\Data")
WORLD_HANDOUTS = os.path.join(FOUNDRY_DATA, "worlds", "malus", "handouts")
WORLD_HANDOUTS_URL = "worlds/malus/handouts/"

# Private whispers to one player (see the docstring). An unclosed block runs to the end of the
# reply, so a forgotten [/whisper] never leaks a secret to the table.
WHISPER_FILE = os.path.join(HERE, "whispers.json")
WHISPER_BLOCK = re.compile(r"\[whisper\s*(?:to\s+)?([^\]]*)\]\s*(.*?)\s*(?:\[/whisper\]|$)", re.S | re.I)
WHISPER_LOCK = threading.Lock()
WHISPER_PROMPT = ("[Private whisper from {who}. Only you and {pc}'s player can see it; the other players "
                  "must not learn it. Answer {pc} inside a [whisper {pc}] ... [/whisper] block. Everything "
                  "outside a whisper block is read aloud to the whole table, so leave nothing outside it "
                  "unless the others would notice something too.]\n{text}")

TOOL_STATUS = {
    "Read": "reading the campaign log", "Grep": "looking up the rules", "Glob": "looking through the books",
    "Edit": "writing in the campaign log", "Write": "writing in the campaign log",
}


def log(msg):
    try:
        with open(LOG, "a", encoding="utf-8") as f:
            f.write(time.strftime("%Y-%m-%d %H:%M:%S ") + msg + "\n")
    except Exception:
        pass


def claude_exe():
    for c in (shutil.which("claude"), os.path.expanduser(r"~\.local\bin\claude.exe")):
        if c and os.path.exists(c):
            return c
    return "claude"


class DM:
    def __init__(self, mode="campaign"):
        self.mode = mode
        self.state_file = STATE_FILES[mode]
        self.lock = threading.RLock()
        self.inbox = queue.Queue()
        self.proc = None
        self.busy = False
        self.status = "ready"
        self.turn_text = []
        self.turn_done = threading.Event()
        self.story_box = True     # the panel says with each message whether its dialogue box is on
        # DM Helper eyes (watch.py): table events since the DM last spoke, its turns, alert timing
        self.ev_lock = threading.Lock()
        self.events = []
        self.spans = []           # [start, end or None] of recent DM turns: GM-login changes in them are the DM's own
        self.sched = W.AlertScheduler()
        self.turn_kind = None     # "alert" / "quiet" turns are unprompted: no history entry, not shown as busy
        self.turn_alerts = []
        self.turn_outcome = None
        self.recent_chat = []     # (t, author, text) of recent table chat, held or sent, for the chat screen
        self.state = self._load()
        self.delivered = 0        # turn_text parts already shown this turn (the early beat)
        self.early_sent = False
        threading.Thread(target=self._worker, daemon=True).start()

    # ---------- saved state ----------
    def _load(self):
        st = {"session_id": None, "last_used": 0, "history": []}
        try:
            with open(self.state_file, encoding="utf-8") as f:
                st.update(json.load(f))
        except Exception:
            pass
        if time.time() - st.get("last_used", 0) > RESUME_HOURS * 3600:
            self._archive(st)
            st = {"session_id": None, "last_used": 0, "history": []}
        return st

    def _archive(self, st):
        if st.get("history"):
            prefix = "session-" if self.mode == "campaign" else f"{self.mode}-"
            name = time.strftime(prefix + "%Y-%m-%d_%H%M%S.json", time.localtime(st.get("last_used") or time.time()))
            with open(os.path.join(LOGDIR, name), "w", encoding="utf-8") as f:
                json.dump(st, f, indent=1)

    def _save(self):
        tmp = self.state_file + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(self.state, f, indent=1)
        os.replace(tmp, self.state_file)

    def add(self, role, text, **extra):
        with self.lock:
            entry = {"role": role, "text": text, "t": time.time(), **extra}
            self.state["history"].append(entry)
            self.state["last_used"] = time.time()
            self._save()
            return entry

    def snapshot(self, since=0):
        with self.lock:
            h = self.state["history"]
            # an unprompted (alert or quiet) turn isn't shown as the DM thinking: watches are invisible
            silent = self.turn_kind in ("alert", "quiet") and self.inbox.empty()
            busy = (self.busy and not silent) or not self.inbox.empty()
            return {"busy": busy, "status": self.status if busy else "ready",
                    "count": len(h), "history": h[since:], "session": self.state.get("session_id"),
                    "alerts_on": cfg()["alerts_on"], "scribe_on": lcfg()["enabled"],
                    "local": ENGINE.status() if ENGINE else {"state": "off", "reason": ""},
                    "table": {"seen_ago": round(time.time() - TABLE["seen"], 1), "paused": TABLE["paused"],
                              "state": self.state.get("table_state", "play")}}

    # ---------- DM Helper eyes ----------
    def live(self):
        """A session is under way: the DM has a conversation, has spoken in it, and someone has
        said something in the last two hours (a game left overnight isn't under way)."""
        with self.lock:
            return (bool(self.state.get("session_id")) and time.time() - self.state.get("last_used", 0) < 2 * 3600
                    and any(e["role"] == "dm" for e in self.state["history"]))

    def observe(self, events, now=None):
        """Events from watch.js: keep the ones that aren't the DM's own doing, note alerts and activity.
        Returns the ids of the watches whose trip was kept (watch.js then marks them spent)."""
        now = time.time() if now is None else now
        c = cfg()
        with self.ev_lock:
            spans = [tuple(s) for s in self.spans]
        kept = [e for e in events if isinstance(e, dict) and W.keep_event(e, spans, now)]
        if not kept:
            return []
        with self.ev_lock:
            self.events.extend(kept)
            del self.events[:-500]                          # a long quiet stretch never grows without end
        lines = W.alert_lines(kept, zero_wounds=c["zero_wounds_alert"])
        if lines:
            self.sched.add(lines, now, busy=self.busy or not self.inbox.empty())
            log(f"alert ({self.mode}): " + " | ".join(lines))
        if any(not e.get("gm") and e.get("kind") not in ("pause", "upkeep") for e in kept):
            self.sched.activity(now)              # a player did something: the quiet-table timer starts over
        return [a.get("id") for e in kept for a in (e.get("alerts") or []) if isinstance(a, dict)]

    def tick(self, now, c):
        """Called twice a second: queue an alert or quiet-table turn when one is due."""
        idle = not self.busy and self.inbox.empty()
        alive = now - TABLE["seen"] < TABLE_ALIVE_SECONDS
        kind = self.sched.decide(now, c, idle=idle, live=self.live(), paused=TABLE["paused"], table_alive=alive,
                                 table_state=self.state.get("table_state", "play"))
        if kind:
            self.sched.fired(kind, now)
            self.inbox.put((kind, ""))

    def _context(self, c):
        """Everything the DM Helper has for the next prompt: (alert lines, digest), and clear them."""
        alerts = self.sched.take()
        with self.ev_lock:
            evs, self.events = self.events, []
        try:
            facts = W.fact_lines(evs)          # Wounds, conditions and items: the scribe's [table] lines
            if facts:
                self.feed("facts", lines=facts)
        except Exception as e:
            log(f"scribe feed error: {e!r}")
        return alerts, W.render_digest(evs, c["digest_max_lines"])

    # ---------- the local model: scribe feed and chat screen ----------
    def scribed(self):
        c = lcfg()
        return SCRIBE is not None and c["scribe"] and self.mode in c["scribe_modes"]

    def feed(self, kind, **fields):
        """One item for the scribe's feed (modes in scribe_modes only), whether or not the model runs."""
        if self.scribed():
            try:
                SCRIBE.append(self.mode, kind, **fields)
            except Exception as e:
                log(f"scribe feed error: {e!r}")

    def screen(self, line, author):
        """The chat screen: (send to the DM now?, how it was decided, label, ms)."""
        lc = lcfg()
        if W.NAMES_DM.search(line):
            return True, "named", "DM", 0
        if lc["enabled"] and lc["screen_chat"] and ENGINE is not None and ENGINE.ready():
            now = time.time()
            recent = [(a, t) for (ts, a, t) in self.recent_chat if now - ts < 300][-6:]
            with self.lock:
                tail = next((e["text"] for e in reversed(self.state["history"]) if e["role"] == "dm"), "")
            t0 = time.time()
            ans = ENGINE.call(L.screen_messages(line, author, recent, tail[-300:]), max_tokens=4, temperature=0,
                              timeout=float(lc["screen_timeout_seconds"]), priority=True)
            ms = int((time.time() - t0) * 1000)
            label = L.parse_label(ans)
            if label:
                return label != "TABLE", "model", label, ms
            return W.chat_for_dm(line), "rule", "none" if ans is None else "garbage", ms
        return W.chat_for_dm(line), "rule", "-", 0

    # ---------- Claude Code process ----------
    def _start(self):
        cmd = [claude_exe(), "-p", "--input-format", "stream-json", "--output-format", "stream-json",
               "--verbose", "--permission-mode", "acceptEdits",
               "--allowedTools", "mcp__foundry-mcp,Read,Grep,Glob,Edit,Write",
               "--model", TUTORIAL_MODEL if self.mode == "tutorial" else DM_MODEL]
        cmd += ["--append-system-prompt", TUTORIAL_PROMPT if self.mode == "tutorial" else CAMPAIGN_PROMPT]
        if self.state.get("session_id"):
            cmd += ["--resume", self.state["session_id"]]
        env = dict(os.environ, **DM_ENV)          # see DM_ENV: quiet Stop hook, no claude.ai connectors
        log(f"starting ({self.mode}): " + " ".join(f"{k}={v}" for k, v in DM_ENV.items()) + " " + " ".join(cmd))
        self.proc = subprocess.Popen(cmd, cwd=DM_DIR, env=env, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                     stderr=open(os.path.join(LOGDIR, "claude-stderr.log"), "a", encoding="utf-8"),
                                     text=True, encoding="utf-8", bufsize=1, creationflags=0x08000000)
        threading.Thread(target=self._reader, args=(self.proc,), daemon=True).start()

    def _reader(self, proc):
        for line in proc.stdout:
            try:
                ev = json.loads(line)
            except Exception:
                continue
            t = ev.get("type")
            if ev.get("session_id"):
                with self.lock:
                    if self.state.get("session_id") != ev["session_id"]:
                        self.state["session_id"] = ev["session_id"]
                        self._save()
            if t == "assistant":
                for c in (ev.get("message") or {}).get("content", []):
                    if c.get("type") == "text" and c.get("text", "").strip():
                        self.turn_text.append(c["text"])
                    elif c.get("type") == "tool_use":
                        n = c.get("name", "")
                        self._early_beat()
                        self.status = ("checking Foundry" if n.startswith("mcp__foundry") else
                                       TOOL_STATUS.get(n, "thinking"))
            elif t == "result":
                text = "\n\n".join(self.turn_text[self.delivered:]).strip()
                if not text and not self.early_sent:
                    text = (ev.get("result") or "").strip()
                if text and not ev.get("is_error"):
                    text = self._take_whispers(text)   # private notes never reach the table
                    text = self._take_table(text)
                    if W.is_quiet_reply(text):         # "> (quiet)": the DM chose to say nothing
                        text = ""
                        self.turn_outcome = "quiet"
                    else:
                        self.turn_outcome = "spoke" if (text or self.early_sent) else "nothing"
                if ev.get("is_error"):
                    self.turn_outcome = "error"
                    self.add("error", "The DM couldn't answer: " + (ev.get("result") or "unknown error")
                             + "\nIf it says you're signed out, run  claude auth login  once.")
                    with self.lock:   # a session that never got a reply can't be resumed
                        if not any(e["role"] == "dm" for e in self.state["history"]):
                            self.state["session_id"] = None
                            self._save()
                    threading.Thread(target=self.kill, daemon=True).start()
                elif text:
                    self._deliver(text, follows=self.early_sent)
                self.turn_done.set()
        log(f"claude exited with {proc.wait()}")
        if self.proc is proc:
            self.proc = None
        self.turn_done.set()

    def _deliver(self, text, follows=False):
        """One DM message to the table: the panel log, the scribe, the voice. A message that follows
        an early beat of the same turn isn't voiced here: the panel's dialogue box asks for it when
        the player reaches it."""
        clip = time.strftime("dm-%Y%m%d-%H%M%S") + ("-2" if follows else "")
        beats = split_beats(text)
        self.add("dm", text, clip=clip, beats=beats, **({"follows": True} if follows else {}))
        self.feed("dm", text=text)
        self._render_beats(clip, beats)
        if follows:
            return
        if self.story_box:      # dialogue box: voice page 1, the panel asks for the rest
            self.play_beat(len(self.state["history"]) - 1, 0)
        else:                   # plain log: voice the whole reply once it's rendered
            self.play_whole(len(self.state["history"]) - 1)

    def _early_beat(self):
        """A tool call is starting: show the text the turn already has (the story beat and the
        question) now, so the table reads it while the tools run. Players' turns only, with the
        dialogue box on (its queue keeps the order), never inside an open whisper block."""
        try:
            if self.early_sent or self.turn_kind in ("alert", "quiet") or not self.story_box or not cfg().get("early_beat", True):
                return
            parts = self.turn_text[self.delivered:]
            raw = "\n\n".join(parts).strip()
            if not raw or W.open_whisper(raw) or W.is_quiet_reply(raw):
                return
            self.delivered = len(self.turn_text)
            text = self._take_table(self._take_whispers(raw))
            if text:
                self.early_sent = True
                log(f"early beat ({self.mode}): {len(text)} chars before the tools")
                self._deliver(text)
        except Exception as e:
            log(f"early beat error: {e!r}")

    def _take_table(self, text):
        """"> Table: huddle | break | play" lines set the table state and are never shown or spoken."""
        text, st = W.take_table_lines(text)
        if st:
            self.set_table(st, "the DM")
        return text

    def set_table(self, st, by):
        with self.lock:
            if self.state.get("table_state", "play") == st:
                return
            self.state["table_state"] = st
            self._save()
        log(f"table state ({self.mode}): {st} (by {by})")

    def back_to_play(self, text):
        """A player spoke to the DM: a huddle or break is over. Returns the prompt text to queue."""
        st = self.state.get("table_state", "play")
        if st == "play":
            return text
        self.set_table("play", "a player")
        return W.TABLE_BACK.get(st, "") + "\n" + text

    def _take_whispers(self, text):
        """Cut [whisper Name] ... [/whisper] blocks out of a DM reply, queue each one for its
        player(s), and return what is left for the whole table."""
        found = list(WHISPER_BLOCK.finditer(text))
        if not found:
            return text
        for m in found:
            names = [n.strip() for n in re.split(r",|&|\band\b", m.group(1)) if n.strip()]
            body = m.group(2).strip()
            if not body:
                continue
            if not names:
                self.add("error", "The DM wrote a whisper without saying who it's for, so it was held back. "
                                  "Its text is in panel\\whispers.json.")
                names = ["?"]
            w = add_whisper(names, body, self.mode)
            if names != ["?"]:
                self.feed("whisper_out", to=names, text=body)
                self._render_beats(w["clip"], w["beats"])
                self.add("note", f"The DM sent {' and '.join(names)} a private note.")
        return re.sub(r"\n{3,}", "\n\n", WHISPER_BLOCK.sub("", text)).strip()

    def _speak(self, text, clip=None):
        try:
            if voice.config().get("enabled", True):
                spoken = voice.clean(text)
                if spoken:
                    voice.launch(spoken, clip)
        except Exception as e:
            log(f"voice error: {e!r}")

    def _render_beats(self, clip, beats):
        """Voice every beat in the background, first beat first, into Data\\malus-narrator."""
        try:
            if not voice.config().get("enabled", True):
                return
            job = [{"clip": f"{clip}-b{i}", "say": b.get("say", "")} for i, b in enumerate(beats)]
            path = os.path.join(voice.TMP, f"{clip}-{self.mode}-beats.json")
            with open(path, "w", encoding="utf-8") as f:
                json.dump(job, f)
            subprocess.Popen([sys.executable, voice.__file__, "--render-beats", path],
                             creationflags=0x08000000, close_fds=True)
        except Exception as e:
            log(f"beat render error: {e!r}")

    def play_beat(self, index, beat):
        """Play one beat's clip, waiting for it to finish rendering if needed.
        A newer request (the player clicked on) cancels an older one that is still waiting."""
        with self.lock:
            h = self.state["history"]
            if not (0 <= index < len(h)) or h[index]["role"] != "dm" or not h[index].get("beats"):
                return False
            e = h[index]
            if not (0 <= beat < len(e["beats"])):
                return False
            PLAY_TOKEN[0] += 1
            token = PLAY_TOKEN[0]
            name = f"{e['clip']}-b{beat}"
            silent = not voice.clean(e["beats"][beat].get("say", ""))

        def run():
            if silent:
                voice.stop_speaking()
                return
            path = os.path.join(voice.foundry_dir(voice.config()), name + ".mp3")
            for _ in range(240):                     # up to a minute for the clip to be ready
                if PLAY_TOKEN[0] != token:
                    return
                if os.path.exists(path):
                    voice.replay(name)
                    return
                time.sleep(0.25)
            log(f"beat clip never appeared: {name}")
        threading.Thread(target=run, daemon=True).start()
        return True

    def play_whole(self, index):
        """Wait for every beat clip of reply `index`, then play the reply as one clip."""
        with self.lock:
            PLAY_TOKEN[0] += 1
            token = PLAY_TOKEN[0]
            e = self.state["history"][index]
            spoken = [i for i, b in enumerate(e.get("beats", [])) if voice.clean(b.get("say", ""))]
        d = voice.foundry_dir(voice.config())

        def run():
            for _ in range(480):                     # up to two minutes
                if PLAY_TOKEN[0] != token:
                    return
                if all(os.path.exists(os.path.join(d, f"{e['clip']}-b{i}.mp3")) for i in spoken):
                    self.replay(index)
                    return
                time.sleep(0.25)
        threading.Thread(target=run, daemon=True).start()

    def _compose(self, kind, text, c):
        """The prompt for this turn, with the DM Helper's alerts and table digest on top.
        Returns None for an alert turn that has nothing left to say (a prompt already carried it)."""
        if kind == "alert" and not self.sched.pending:
            return None
        alerts, digest = self._context(c)
        self.turn_alerts = alerts
        if kind == "alert":
            prompt = W.compose_alert_prompt(alerts, digest) + "\n" + W.QUIET_TAIL
        elif kind == "quiet":
            parts = [W.QUIET_NUDGE.format(minutes=c["quiet_minutes"])]
            block = W.compose_alert_prompt(alerts, digest, riding=True)
            if block:
                parts.append(block)
            prompt = "\n".join(parts + [W.QUIET_TAIL])
        else:
            base = text if kind in ("player", "raw") else f"[Roll made in Foundry] {text}"
            block = W.compose_alert_prompt(alerts, digest, riding=True)
            npc = self._npc_block([text, digest] + list(alerts), c)
            prompt = "\n\n".join(x for x in (block, npc, base) if x)
        if kind in ("alert", "quiet"):
            npc = self._npc_block([digest] + list(alerts), c)
            if npc:
                prompt = npc + "\n\n" + prompt
        if not self.state.get("session_id") and self.scribed():
            # a new conversation: the scribe's story-so-far goes first (prompt only, not the panel history)
            try:
                notes = SCRIBE.block(self.mode, lcfg()["story_block_words"])
            except Exception as e:
                notes = ""
                log(f"scribe block error: {e!r}")
            if notes:
                prompt = notes + "\n\n" + prompt
                log(f"scribe notes given to the new {self.mode} conversation ({len(notes)} chars)")
        if self.mode == "campaign":   # the DM has no wall clock: it needs one for break reminders
            prompt = time.strftime(CLOCK_LINE) + "\n" + prompt
        if alerts or digest or kind == "quiet":
            log(f"{kind} turn ({self.mode}): {len(alerts)} alert(s), digest of "
                f"{sum(1 for l in digest.splitlines() if l.startswith('- '))} line(s)")
            if c["debug_log_prompts"]:
                _append(PROMPT_LOG, f"[{self.mode} {kind}]\n{prompt}\n")
        return prompt

    def _npc_block(self, texts, c):
        """The NPC card block for this prompt (campaign only; "" when there is nothing to hand over)."""
        if self.mode != "campaign" or NPCS is None or not c.get("npc_cards", True):
            return ""
        try:
            first = not self.state.get("session_id")
            block = NPCS.block([t for t in texts if t], first=first)
        except Exception as e:
            log(f"NPC card block error: {e!r}")
            return ""
        if block:
            n = sum(1 for l in block.splitlines() if l.startswith("Card:") or "| Card: " in l)
            log(f"NPC cards: {n} card(s) handed to the DM{' and the list of names' if first else ''}")
        return block

    def _worker(self):
        while True:
            kind, text = self.inbox.get()
            c = cfg()
            try:
                prompt = self._compose(kind, text, c)
            except Exception as e:                  # never lose a player's message to the helper
                log(f"compose error: {e!r}")
                self.turn_alerts = []
                prompt = None if kind in ("alert", "quiet") else (
                    text if kind in ("player", "raw") else f"[Roll made in Foundry] {text}")
            if prompt is None:
                continue
            with self.lock:
                self.turn_kind = kind
            self.busy, self.status, self.turn_text = True, "thinking", []
            self.delivered, self.early_sent = 0, False
            self.turn_outcome = None
            self.turn_done.clear()
            with self.ev_lock:
                self.spans.append([time.time(), None])
                del self.spans[:-20]
            try:
                if self.proc is None or self.proc.poll() is not None:
                    self._start()
                msg = {"type": "user", "message": {"role": "user", "content": prompt}}
                self.proc.stdin.write(json.dumps(msg) + "\n")
                self.proc.stdin.flush()
                if not self.turn_done.wait(15 * 60):
                    self.add("error", "The DM took too long to answer, so I restarted it. Say that again?")
                    self.kill()
                elif self.proc is None and not self.turn_text:
                    self.add("error", "The DM stopped unexpectedly. Try again; details are in panel\\logs.")
            except Exception as e:
                log(f"send error: {e!r}")
                self.add("error", f"Couldn't reach Claude Code ({e}).")
                self.kill()
            end = time.time()
            with self.ev_lock:
                self.spans[-1][1] = end
            if kind in ("alert", "quiet") or self.turn_alerts:
                what = " | ".join(self.turn_alerts) if self.turn_alerts else "(no alerts)"
                how = {"alert": "alert turn", "quiet": "quiet-table nudge"}.get(kind, f"rode on a {kind} prompt")
                _append(ALERT_LOG, f"{self.mode}: {how}: {what} -> {self.turn_outcome or 'no answer'}")
            self.sched.turn_ended(end, c)
            with self.lock:
                self.turn_kind = None
            self.busy, self.status = False, "ready"

    def say(self, text, kind="player", who=None, pc=None, in_log=False, chat=None, author=None):
        text = (text or "").strip()
        if not text:
            return
        self.sched.activity(time.time())         # someone typed or rolled: the quiet-table timer starts over
        wake_local()
        if kind == "chat":
            # Foundry's table chat (D6): a line for the DM goes to the DM now; anything else is held
            # and rides in the next digest, costing no turn. The chat screen decides (local model,
            # else the plain rule: a question or a line that names the DM).
            line = (chat or text).strip()
            if self.state.get("table_state", "play") != "play":
                # a huddle or break: table talk isn't for the DM; only a line that names the DM goes
                send, how, label, ms = bool(W.NAMES_DM.search(line)), self.state["table_state"], "-", 0
            elif cfg()["hold_table_chat"]:
                send, how, label, ms = self.screen(line, author)
            else:
                send, how, label, ms = True, "off", "-", 0
            _append(SCREEN_LOG, f"{self.mode} {how} {label} {ms}ms {'send' if send else 'hold'}: {line[:80]}")
            self.recent_chat = (self.recent_chat + [(time.time(), author or "someone", line)])[-12:]
            if not send:
                ev = {"kind": "chat", "author": author or "someone", "text": line,
                      "t": time.time(), "by": author or "someone", "mode": self.mode}
                if how == "model" and W.chat_for_dm(line):
                    ev["screened"] = True            # the plain rule would have sent it: the DM's safety net
                with self.ev_lock:
                    self.events.append(ev)
                log(f"table chat held for the digest ({self.mode}, {how})")
                return
            self.feed("ooc", who=author or "someone", text=line)
            self.add("player", text)
            self.inbox.put(("player", self.back_to_play(text)))
            return
        if kind == "whisper":
            # a private message to the DM. Only one sent from the panel itself goes in the panel log;
            # another player's whisper must stay off the screen the panel is on.
            pc = (pc or "").strip() or (who or "").strip() or "a player"
            who = (who or "").strip() or pc
            if in_log:
                self.add("player", text, private=True)
            log(f"whisper to the DM from {who}")
            self.feed("whisper_in", who=who, pc=pc, text=text)
            self.inbox.put(("raw", self.back_to_play(WHISPER_PROMPT.format(who=who, pc=pc, text=text))))
            return
        self.add("player" if kind == "player" else "roll", text)
        self.feed("player" if kind == "player" else "roll", text=text)
        self.inbox.put((kind, self.back_to_play(text) if kind == "player" else text))

    def replay(self, index=None):
        """Replay a DM reply: the saved clip if it's still there, otherwise voice it again."""
        with self.lock:
            h = self.state["history"]
            if index is None:
                index = max((i for i, e in enumerate(h) if e["role"] == "dm"), default=None)
            if index is None or not (0 <= index < len(h)) or h[index]["role"] != "dm":
                return False
            e = h[index]
            if not e.get("clip"):
                e["clip"] = f"dm-replay-{index}-{int(e['t'])}"
                self._save()
        d = voice.foundry_dir(voice.config())
        if e.get("beats") and not os.path.exists(os.path.join(d, e["clip"] + ".mp3")):
            # stitch the beat clips into one clip for a whole-reply replay
            spoken = [i for i, b in enumerate(e["beats"]) if voice.clean(b.get("say", ""))]
            parts = [os.path.join(d, f"{e['clip']}-b{i}.mp3") for i in spoken]
            if parts and all(os.path.exists(p) for p in parts):
                with open(os.path.join(d, e["clip"] + ".mp3"), "wb") as out:
                    for p in parts:
                        with open(p, "rb") as f:
                            out.write(f.read())
        PLAY_TOKEN[0] += 1
        if not voice.replay(e["clip"]):
            self._speak(e["text"], e["clip"])
        return True

    def kill(self):
        p, self.proc = self.proc, None
        if p and p.poll() is None:
            subprocess.run(["taskkill", "/T", "/F", "/PID", str(p.pid)], capture_output=True)

    def new_session(self):
        self.kill()
        voice.stop_speaking()
        with self.lock:
            self._archive(self.state)
            self.state = {"session_id": None, "last_used": time.time(), "history": []}
            self._save()
        with self.ev_lock:                        # the new DM starts from status, not old news
            self.events = []
        self.sched = W.AlertScheduler()
        if SCRIBE is not None:
            SCRIBE.force.add(self.mode)            # note everything pending from the night that ended


def last_reply_seconds():
    """Seconds since the campaign DM last answered anyone (None: not in this conversation)."""
    d = DMS.get("campaign")
    if d is None:
        return None
    with d.lock:
        t = next((e.get("t") for e in reversed(d.state["history"]) if e.get("role") == "dm"), None)
    return None if t is None else round(time.time() - t, 1)


def health():
    """GET /health for the pre-session check."""
    seen = TABLE["seen"]
    d = DMS.get("campaign")
    return {"table_seen_seconds": round(time.time() - seen, 1) if seen else None,
            "health": HEALTH["health"],
            "health_seconds": round(time.time() - HEALTH["t"], 1) if HEALTH["t"] else None,
            "dm": {"busy": bool(d and d.busy), "last_reply_seconds": last_reply_seconds()}}


def poster_module():
    import importlib.util
    spec = importlib.util.spec_from_file_location("draw_wanted_poster", os.path.join(DM_DIR, "foundry", "draw-wanted-poster.py"))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def list_handouts():
    """Read handouts/*.json, copy their images into the world folder, return them for the panel."""
    out = []
    for path in sorted(glob.glob(os.path.join(HANDOUT_DIR, "*.json"))):
        hid = os.path.splitext(os.path.basename(path))[0]
        if hid.startswith("_"):
            continue                      # _example.json etc. are templates, not handouts
        try:
            with open(path, encoding="utf-8-sig") as f:
                raw = f.read()
            h = json.loads(raw)
            rev = hashlib.sha1(raw.encode("utf-8"))
            h["id"] = hid
            if h.get("poster"):           # a woodcut bill drawn by foundry/draw-wanted-poster.py
                art = os.path.join(HANDOUT_DIR, "art", hid + ".webp")
                if not os.path.exists(art) or os.path.getmtime(art) < os.path.getmtime(path):
                    poster_module().main(dict(h["poster"]), out=art)
                h["image"] = "art/" + hid + ".webp"
            img = h.get("image")
            if img and img.replace("\\", "/").split("/")[0] in ("worlds", "modules", "systems"):
                # already inside Foundry's Data folder (a map, a token): use it where it is
                img = img.replace("\\", "/")
                if not os.path.exists(os.path.join(FOUNDRY_DATA, img)):
                    raise FileNotFoundError(f"image not found in Foundry's Data folder: {img}")
                rev.update(img.encode())
                h["src"] = img
            elif img:
                src = os.path.normpath(os.path.join(HANDOUT_DIR, img))
                if not os.path.exists(src):
                    raise FileNotFoundError(f"image not found: {img}")
                os.makedirs(WORLD_HANDOUTS, exist_ok=True)
                name = os.path.basename(src)
                dst = os.path.join(WORLD_HANDOUTS, name)
                if not os.path.exists(dst) or os.path.getmtime(dst) < os.path.getmtime(src):
                    shutil.copy2(src, dst)
                rev.update(str(os.path.getmtime(src)).encode())
                h["src"] = WORLD_HANDOUTS_URL + name + f"?v={int(os.path.getmtime(src))}"
            h["rev"] = rev.hexdigest()[:12]
            out.append(h)
        except Exception as e:
            out.append({"id": hid, "error": str(e)})
    return out


def write_handout_status(status):
    """handouts/status.md tells the DM which handouts reached whom."""
    body = "".join(f"- **{k}**: {v}\n" for k, v in sorted(status.items()))
    path = os.path.join(HANDOUT_DIR, "status.md")
    try:
        with open(path, encoding="utf-8") as f:
            if f.read().endswith("\n\n" + body):
                return                    # nothing new
    except OSError:
        pass
    with open(path, "w", encoding="utf-8") as f:
        f.write("# Handout status (written by the panel; don't edit)\n\n"
                + time.strftime("Updated %Y-%m-%d %H:%M") + "\n\n" + body)


def _load_whispers():
    try:
        with open(WHISPER_FILE, encoding="utf-8-sig") as f:
            return json.load(f).get("whispers", [])
    except Exception:
        return []


def _save_whispers(ws):
    tmp = WHISPER_FILE + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump({"note": "Private DM whispers, written by the bridge. 'status' says where each got to; "
                           "'done' ones have reached everyone they were for.", "whispers": ws}, f, indent=1)
    os.replace(tmp, WHISPER_FILE)


def add_whisper(names, text, mode="campaign"):
    """Queue a private note for the named PCs/players; the GM's Foundry client delivers it."""
    with WHISPER_LOCK:
        ws = _load_whispers()
        wid = time.strftime("w%Y%m%d-%H%M%S") + f"-{len(ws) % 100:02d}"
        w = {"id": wid, "to": names, "text": text, "beats": split_beats(text), "clip": "wh-" + wid,
             "t": time.time(), "mode": mode, "status": "queued", "done": names == ["?"]}
        ws.append(w)
        _save_whispers(ws)
    log(f"whisper {wid} queued for {', '.join(names)}")
    return w


def list_whispers():
    """Whispers still on their way, with whichever voice clips exist. A whisper is 'ready' once
    its clips are rendered (or after a minute and a half, so a voice failure never holds it up)."""
    with WHISPER_LOCK:
        ws = [w for w in _load_whispers() if not w.get("done")]
    d = voice.foundry_dir(voice.config())
    voiced = voice.config().get("enabled", True)
    out = []
    for w in ws:
        clips, missing = {}, 0
        for i, b in enumerate(w.get("beats") or []):
            if not voiced or not voice.clean(b.get("say", "")):
                continue
            name = f"{w['clip']}-b{i}.mp3"
            if os.path.exists(os.path.join(d, name)):
                clips[str(i)] = "malus-narrator/" + name
            else:
                missing += 1
        ready = missing == 0 or time.time() - w["t"] > 90
        out.append({k: w[k] for k in ("id", "to", "text", "beats", "mode")} | {"clips": clips, "ready": ready})
    return out


def write_whisper_status(status, done):
    with WHISPER_LOCK:
        ws = _load_whispers()
        changed = False
        for w in ws:
            new_status = status.get(w["id"], w.get("status"))
            new_done = w.get("done", False) or w["id"] in done
            if new_status != w.get("status") or new_done != w.get("done"):
                w["status"], w["done"], changed = new_status, new_done, True
        if changed:
            _save_whispers(ws)


DMS = {}
PLAY_TOKEN = [0]           # shared by both modes: only the newest play request wins


def dm_for(mode):
    return DMS.get(mode) or DMS["campaign"]


def observe(data):
    """POST /observe from watch.js: note the table's state, hand each event to its mode's DM."""
    now = time.time()
    TABLE["seen"] = now
    st = data.get("state") or {}
    if "paused" in st:
        TABLE["paused"] = bool(st["paused"])
    accepted = []
    for ev in data.get("events") or []:
        if not isinstance(ev, dict):
            continue
        if ev.get("kind") == "pause":
            TABLE["paused"] = bool(ev.get("paused"))
        m = ev.get("mode")
        targets = list(DMS) if m == "all" else [m if m in DMS else "campaign"]
        for t in targets:
            accepted += DMS[t].observe([ev], now)
    return [a for a in dict.fromkeys(accepted) if a]


def alert_loop():
    """Twice a second, let each mode's DM queue an alert or quiet-table turn when one is due."""
    while True:
        time.sleep(0.5)
        try:
            c = cfg()
            now = time.time()
            for d in list(DMS.values()):
                d.tick(now, c)
        except Exception as e:
            log(f"alert loop error: {e!r}")
            time.sleep(5)


def scribe_loop():
    """The scribe's one worker: notes passes and rollups while the model is ready, and the idle
    stop (rollup first). Never more than one model call at a time; the chat screen has priority."""
    while True:
        time.sleep(5)
        try:
            c = lcfg()
            modes = [m for m in c["scribe_modes"] if m in DMS] if c["scribe"] else []
            if ENGINE.idle_due():
                if ENGINE.ready():
                    for m in modes:
                        SCRIBE.work(m, c["scribe_chunk_chars"], c["scribe_idle_minutes"], final=True)
                ENGINE.stop(f"no game for {c['idle_stop_minutes']} minutes")
            elif ENGINE.ready():
                for m in modes:
                    SCRIBE.work(m, c["scribe_chunk_chars"], c["scribe_idle_minutes"])
        except Exception as e:
            log(f"scribe loop error: {e!r}")
            time.sleep(30)


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def _send(self, code, obj=None):
        body = json.dumps(obj or {}).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Private-Network", "true")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self._send(204)

    def do_GET(self):
        if self.path.startswith("/state"):
            q = parse_qs(urlparse(self.path).query)
            try:
                since = int(q.get("since", ["0"])[0])
            except ValueError:
                since = 0
            return self._send(200, dm_for(q.get("mode", ["campaign"])[0]).snapshot(since))
        if self.path.startswith("/handouts"):
            return self._send(200, {"handouts": list_handouts()})
        if self.path.startswith("/whispers"):
            return self._send(200, {"whispers": list_whispers()})
        if self.path.startswith("/people"):
            return self._send(200, N.people(N.load(NPC_DIR, log)))
        if self.path.startswith("/rules-out"):
            return self._send(200, {"answers": CLERK.pending() if CLERK else []})
        if self.path.startswith("/health"):
            return self._send(200, health())
        self._send(404)

    def do_POST(self):
        n = int(self.headers.get("Content-Length") or 0)
        try:
            data = json.loads(self.rfile.read(n) or b"{}")
        except Exception:
            data = {}
        if self.path == "/observe":
            return self._send(200, {"ok": True, "accepted": observe(data)})
        if self.path == "/digest":
            # a look at the digest the next prompt would carry, without using it up (for tests);
            # "clear": true drops what is held (test events must not reach the DM)
            d = dm_for(data.get("mode", "campaign"))
            with d.ev_lock:
                evs = list(d.events)
                if data.get("clear"):
                    d.events = []
            return self._send(200, {"digest": W.render_digest(evs, cfg()["digest_max_lines"]), "events": len(evs)})
        if self.path == "/local":
            on = bool(data.get("on"))
            c = L.set_config(LOCAL_CONFIG, enabled=on)
            if not on:
                ENGINE.stop("switched off")
            else:
                wake_local()
            log(f"scribe (local model) switched {'on' if on else 'off'}")
            return self._send(200, {"ok": True, "scribe_on": c["enabled"], "local": ENGINE.status()})
        if self.path == "/rules":
            if CLERK is None:
                return self._send(503, {"ok": False, "error": "the rules clerk isn't running"})
            return self._send(200, CLERK.ask(data.get("text", ""), data.get("user_id"), data.get("user")))
        if self.path == "/rules-delivered":
            if CLERK is not None:
                CLERK.delivered([str(i) for i in data.get("ids") or []])
            return self._send(200, {"ok": True})
        if self.path == "/health-report":
            if isinstance(data.get("health"), dict):
                HEALTH["health"], HEALTH["t"] = data["health"], time.time()
            return self._send(200, {"ok": True})
        if self.path == "/alerts":
            c = set_cfg(alerts_on=bool(data.get("on")))
            log(f"alerts switched {'on' if c['alerts_on'] else 'off'}")
            return self._send(200, {"ok": True, "alerts_on": c["alerts_on"]})
        dmi = dm_for(data.get("mode", "campaign"))
        if self.path == "/say":
            if "story_box" in data:       # a forwarded player whisper doesn't know Dustin's setting
                dmi.story_box = bool(data["story_box"])
            dmi.say(data.get("text", ""), data.get("kind", "player"), who=data.get("from"),
                    pc=data.get("pc"), in_log=bool(data.get("in_log")),
                    chat=data.get("chat"), author=data.get("author"))
        elif self.path == "/whisper-status":
            write_whisper_status(data.get("status") or {}, set(data.get("done") or []))
        elif self.path == "/new":
            dmi.new_session()
        elif self.path == "/replay":
            i = data.get("index")
            dmi.replay(int(i) if i is not None else None)
        elif self.path == "/play-beat":
            dmi.play_beat(int(data.get("index", -1)), int(data.get("beat", 0)))
        elif self.path == "/handout-status":
            write_handout_status(data.get("status") or {})
        elif self.path == "/stop-voice":
            PLAY_TOKEN[0] += 1
            voice.stop_speaking()
        else:
            return self._send(404)
        self._send(200, {"ok": True})


def main():
    try:
        srv = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    except OSError:
        log("bridge already running")
        return
    global ENGINE, SCRIBE, NPCS, CLERK
    lcfg()                                        # writes local-config.json with the defaults if it's new
    ENGINE = L.Engine(LOCAL_CONFIG, log=log)      # adopts a model server an earlier bridge started
    SCRIBE = S.Scribe(SCRIBE_DIR, call=lambda m, **k: ENGINE.call(m, **k), log=log)
    NPCS = N.Recall(NPC_DIR, log=log)
    CLERK = R.Clerk(RULES_STORE, log=lambda m: _append(RULES_LOG, m), table_rules_src=TABLE_RULES)
    DMS["campaign"] = DM("campaign")
    DMS["tutorial"] = DM("tutorial")
    cfg()                                         # writes watch-config.json with the defaults if it's new
    threading.Thread(target=alert_loop, daemon=True).start()
    threading.Thread(target=scribe_loop, daemon=True).start()
    log(f"bridge listening on {PORT}, claude = {claude_exe()}")
    srv.serve_forever()


if __name__ == "__main__":
    main()
