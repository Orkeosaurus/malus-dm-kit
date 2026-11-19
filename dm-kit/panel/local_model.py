"""Malus DM: the DM Helper's local model (2026-11-17, brief briefs/dm-helper-local-model.md).

A small free model on this PC does two chores for the DM Helper: the chat screen (is a table-chat
line for the DM, or table talk?) and the scribe (running notes of the story, see scribe.py).
Claude stays the decision-maker: the local model never speaks to players, never touches Foundry
and never writes the campaign log, and everything it does has a plain-code fallback.

This file is the engine behind one small interface, with no bridge, Foundry or Claude imports:
  ask(messages, ...)    one OpenAI-style chat request; None on any error or timeout, never raises
  Engine                starts the model server when someone talks to the DM (if there is enough
                        free video memory), adopts one it started earlier, stops it when idle
  screen_messages(), parse_label()   the chat screen's prompt and answer
Any OpenAI-compatible server works (KoboldCpp, Ollama, llama-server): only `url` is used.
Settings: local-config.json next to this file, read on each use. Campaign-neutral: no scene,
actor, player or plot name lives here.
"""
import json, os, re, subprocess, threading, time, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
CONFIG_PATH = os.path.join(HERE, "local-config.json")
PID_FILE = os.path.join(HERE, "local-model.pid")
LOG_FILE = os.path.join(HERE, "logs", "local-model.log")
NOWIN = 0x08000000           # CREATE_NO_WINDOW: the model server runs hidden
RESERVED_PORTS = (5001,)     # Dustin's own Roleplay AI: never used, started or stopped from here

DEFAULTS = {
    "enabled": True,              # the panel's "Scribe" switch; false = every fallback, no process
    "url": "http://127.0.0.1:5002/v1/chat/completions",
    "model_name": "",             # sent as "model" (Ollama needs it; KoboldCpp ignores it)
    "manage_process": True,       # false = never start or stop anything, just use url
    "exe": r"J:\Claude Projects\ERP\koboldcpp\koboldcpp.exe",
    "model_file": "",
    "port": 5002,
    "launch_args": ["--usecublas", "--gpulayers", "99", "--contextsize", "8192", "--flashattention", "--quantkv", "1",
                    "--batchsize", "128", "--skiplauncher", "--quiet"],   # batch 128: about 0.4 GB less video memory
    "min_free_vram_mb": 3850,     # measured need of the chosen 4B-class model plus 300 MB of headroom
    "idle_stop_minutes": 30,
    "screen_chat": True,
    "screen_timeout_seconds": 3,
    "scribe": True,
    "scribe_modes": ["campaign", "tutorial"],   # tutorial = the test sandbox (2026-11-19)
    "scribe_chunk_chars": 3000,
    "scribe_idle_minutes": 10,
    "story_block_words": 300,
}


def _ok(default, v):
    if isinstance(default, bool):
        return isinstance(v, bool)
    if isinstance(default, (int, float)):
        return isinstance(v, (int, float)) and not isinstance(v, bool) and v >= 0
    if isinstance(default, list):
        return isinstance(v, list) and all(isinstance(x, str) for x in v)
    return isinstance(v, type(default))


def load_config(path=CONFIG_PATH):
    """local-config.json, created with the defaults if missing; a bad value falls back to its default."""
    cfg = dict(DEFAULTS)
    try:
        with open(path, encoding="utf-8-sig") as f:
            data = json.load(f)
        if isinstance(data, dict):
            for k, v in data.items():
                if k in DEFAULTS and _ok(DEFAULTS[k], v):
                    cfg[k] = v
    except FileNotFoundError:
        try:
            save_config(path, cfg)
        except Exception:
            pass
    except Exception:
        pass
    if cfg["port"] in RESERVED_PORTS:
        cfg["port"] = DEFAULTS["port"]
    return cfg


def save_config(path, cfg):
    data = {k: cfg.get(k, v) for k, v in DEFAULTS.items()}
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=1)
    os.replace(tmp, path)


def set_config(path=CONFIG_PATH, **changes):
    c = load_config(path)
    c.update(changes)
    save_config(path, c)
    return load_config(path)


# ---------- one request ----------
_NOPROXY = urllib.request.build_opener(urllib.request.ProxyHandler({}))   # 127.0.0.1 never goes via a proxy
THINK = re.compile(r"<think>.*?</think>", re.S | re.I)


def strip_think(text):
    """Drop any <think>...</think> block (and an unclosed one), whatever the model's settings."""
    text = THINK.sub("", str(text or ""))
    if re.search(r"<think>", text, re.I):
        text = re.split(r"<think>", text, flags=re.I)[0]
    return text.strip()


def ask(messages, max_tokens=8, temperature=0.0, timeout=3.0, url=None, model_name=None, opener=None):
    """One chat completion from the configured server. Returns the text, or None on any problem."""
    try:
        if url is None or model_name is None:
            c = load_config()
            url = url or c["url"]
            model_name = c["model_name"] if model_name is None else model_name
        body = {"model": model_name or "local", "messages": messages, "max_tokens": int(max_tokens),
                "temperature": float(temperature), "stream": False,
                "chat_template_kwargs": {"enable_thinking": False}}
        req = urllib.request.Request(url, data=json.dumps(body).encode("utf-8"),
                                     headers={"Content-Type": "application/json"}, method="POST")
        with (opener or _NOPROXY).open(req, timeout=timeout) as r:
            data = json.loads(r.read().decode("utf-8", "replace"))
        msg = (data.get("choices") or [{}])[0].get("message") or {}
        return strip_think(msg.get("content") or "")
    except Exception:
        return None


def base_url(url):
    m = re.match(r"(https?://[^/]+)", url or "")
    return m.group(1) if m else ""


def server_up(url, timeout=1.5, opener=None):
    """True if an OpenAI-style server answers at this url's host (GET /v1/models)."""
    try:
        with (opener or _NOPROXY).open(base_url(url) + "/v1/models", timeout=timeout) as r:
            return r.status == 200
    except Exception:
        return False


# ---------- the process ----------
def free_vram_mb(run=subprocess.run):
    """Free video memory in MiB from nvidia-smi (the first GPU), or None if it can't be read."""
    try:
        p = run(["nvidia-smi", "--query-gpu=memory.free", "--format=csv,noheader,nounits"],
                capture_output=True, text=True, timeout=10, creationflags=NOWIN)
        return int(p.stdout.strip().splitlines()[0].strip())
    except Exception:
        return None


def pid_alive(pid, exe, run=subprocess.run):
    """True if process `pid` is running and its image is this exe (tasklist, no extra modules)."""
    try:
        p = run(["tasklist", "/FI", f"PID eq {int(pid)}", "/FO", "CSV", "/NH"], capture_output=True,
                text=True, timeout=10, creationflags=NOWIN)
        return os.path.basename(exe).lower() in p.stdout.lower()
    except Exception:
        return False


class Engine:
    """Starts, adopts and stops the model server the bridge owns. Launching never blocks a caller:
    until the state is "ready", call() returns None and every caller uses its fallback."""
    LOAD_SECONDS = 240
    RETRY_SECONDS = 300

    def __init__(self, config_path=CONFIG_PATH, pid_file=PID_FILE, log_file=LOG_FILE, log=None,
                 run=subprocess.run, popen=subprocess.Popen, up=None, vram=None, alive=None, now=time.time):
        self.config_path, self.pid_file, self.log_file = config_path, pid_file, log_file
        self.log = log or (lambda m: None)
        self.run, self.popen, self.now = run, popen, now
        self.up = up or (lambda url: server_up(url))
        self.vram = vram or (lambda: free_vram_mb(run))
        self.alive = alive or (lambda pid, exe: pid_alive(pid, exe, run))
        self.state, self.reason = "off", ""
        self.proc, self.pid, self.exe = None, None, ""
        self.retry_after = 0.0
        self.last_use = 0.0
        self.lock = threading.RLock()
        self.call_lock = threading.Lock()   # scribe calls one at a time
        self.screening = 0                  # chat-screen calls in flight: the scribe waits for them
        self._adopt()

    def cfg(self):
        return load_config(self.config_path)

    def status(self):
        return {"state": self.state, "reason": self.reason}

    def ready(self):
        return self.state == "ready"

    def _owned(self):
        return self.proc is not None or self.pid is not None

    def _set(self, state, reason=""):
        if (state, reason) != (self.state, self.reason):
            self.log(f"local model: {state}" + (f" ({reason})" if reason else ""))
        self.state, self.reason = state, reason

    # a process this bridge started before a restart: adopt it if it is still the same program
    def _adopt(self):
        try:
            with open(self.pid_file, encoding="utf-8") as f:
                rec = json.load(f)
        except Exception:
            return
        pid, exe = rec.get("pid"), rec.get("exe") or ""
        if pid and self.alive(pid, exe):
            self.pid, self.exe = int(pid), exe
            self.last_use = self.now()
            self._set("starting", "adopted from an earlier bridge")
            self._watch_load()
        else:
            self._remove_pid()

    def _remove_pid(self):
        try:
            os.remove(self.pid_file)
        except Exception:
            pass

    def ensure(self):
        """Someone talked to the DM: make sure the model is (or is getting) ready. Never blocks long."""
        self.last_use = self.now()
        c = self.cfg()
        with self.lock:
            if not c["enabled"]:
                if self.state != "off":
                    self.stop("switched off")
                return self.status()
            if self.state in ("starting", "ready") and (self._owned() or not c["manage_process"]):
                return self.status()
            if self.now() < self.retry_after:
                return self.status()
            if self.up(c["url"]):
                self._set("ready", "" if self._owned() else "a server was already answering")
                return self.status()
            if not c["manage_process"]:
                self.retry_after = self.now() + 60
                self._set("unavailable", "no model server answers at " + base_url(c["url"]))
                return self.status()
            exe, model = c["exe"], c["model_file"]
            if not model or not os.path.exists(model):
                self.retry_after = self.now() + self.RETRY_SECONDS
                self._set("unavailable", "no model file set up")
                return self.status()
            if not os.path.exists(exe):
                self.retry_after = self.now() + self.RETRY_SECONDS
                self._set("unavailable", "KoboldCpp not found")
                return self.status()
            free = self.vram()
            if free is None or free < c["min_free_vram_mb"]:
                self.retry_after = self.now() + self.RETRY_SECONDS
                self._set("unavailable", "not enough free video memory" +
                          (f" ({free} MB free, {c['min_free_vram_mb']} MB needed)" if free is not None
                           else " (nvidia-smi could not be read)"))
                return self.status()
            self._launch(c)
            return self.status()

    def _launch(self, c):
        args = [c["exe"], "--model", c["model_file"], "--host", "127.0.0.1", "--port", str(int(c["port"]))]
        args += [str(a) for a in c["launch_args"] if str(a) not in ("--port", "--host", "--model")]
        try:
            os.makedirs(os.path.dirname(self.log_file), exist_ok=True)
            out = open(self.log_file, "a", encoding="utf-8")
            out.write(time.strftime("\n%Y-%m-%d %H:%M:%S ") + "starting: " + " ".join(args) + "\n")
            out.flush()
            try:
                self.proc = self.popen(args, stdout=out, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL,
                                       cwd=os.path.dirname(c["exe"]) or None, creationflags=NOWIN)
            finally:
                out.close()                           # the server keeps its own handle to the log
        except Exception as e:
            self.proc = None
            self.retry_after = self.now() + self.RETRY_SECONDS
            self._set("unavailable", f"could not start KoboldCpp ({e})")
            return
        self.pid, self.exe = self.proc.pid, c["exe"]
        try:
            with open(self.pid_file, "w", encoding="utf-8") as f:
                json.dump({"pid": self.pid, "exe": self.exe, "port": int(c["port"]), "t": time.time()}, f)
        except Exception:
            pass
        self._set("starting")
        self._watch_load()

    def _watch_load(self):
        def run():
            end = self.now() + self.LOAD_SECONDS
            while self.now() < end:
                with self.lock:
                    if self.state != "starting":
                        return
                    c = self.cfg()
                    if self.proc is not None and self.proc.poll() is not None:
                        self.proc, self.pid = None, None
                        self._remove_pid()
                        self.retry_after = self.now() + self.RETRY_SECONDS
                        self._set("unavailable", "the model server stopped while loading (see logs\\local-model.log)")
                        return
                if self.up(c["url"]):
                    with self.lock:
                        if self.state == "starting":
                            self._set("ready")
                    return
                time.sleep(1)
            self.stop("it did not load in time")
            self.retry_after = self.now() + self.RETRY_SECONDS
            self._set("unavailable", "the model server did not load in time")
        threading.Thread(target=run, daemon=True).start()

    def stop(self, why=""):
        """Stop the model server this bridge started (never anything else)."""
        with self.lock:
            pid = self.proc.pid if self.proc is not None else self.pid
            if pid:
                try:
                    self.run(["taskkill", "/T", "/F", "/PID", str(pid)], capture_output=True, timeout=20,
                             creationflags=NOWIN)
                except Exception:
                    pass
                self.log(f"local model stopped (pid {pid})" + (f": {why}" if why else ""))
            self.proc, self.pid = None, None
            self._remove_pid()
            self._set("off", why if why in ("switched off",) else "")

    def idle_due(self):
        c = self.cfg()
        return self._owned() and self.now() - self.last_use > c["idle_stop_minutes"] * 60

    def call(self, messages, max_tokens=8, temperature=0.0, timeout=3.0, priority=False):
        """A model call through the configured url; None unless the model is ready. The chat screen
        (priority) goes straight through; scribe calls go one at a time and wait for screen calls."""
        if not self.ready():
            return None
        c = self.cfg()
        if priority:
            self.screening += 1
            try:
                return ask(messages, max_tokens, temperature, timeout, url=c["url"], model_name=c["model_name"])
            finally:
                self.screening -= 1
        with self.call_lock:
            for _ in range(50):
                if not self.screening:
                    break
                time.sleep(0.1)
            return ask(messages, max_tokens, temperature, timeout, url=c["url"], model_name=c["model_name"])


# ---------- the chat screen ----------
NAMES_DM = re.compile(r"\b(dm|gm|claude|tutor)\b", re.I)
SCREEN_SYSTEM = """You sort lines typed into the text chat of an online tabletop roleplaying game. A game master (the GM, also called the DM) runs the game; several players type in the same chat. Decide whether the newest line is meant for the game master.

Answer with exactly one word: DM, TABLE or UNSURE.

DM: a question about the rules or about the state of the game; a request to the game master (undo, fix, repeat, wait, a recap, "I misclicked"); an answer to something the game master just asked; an in-game action or speech typed into the chat by mistake.
TABLE: players talking to each other, jokes, reactions, real-life talk, thinking aloud, a question put to another player by name.
UNSURE: you cannot tell.

Examples:
"oops I clicked the wrong skill, can that roll not count" -> DM
"what did the letter say again" -> DM
"does armour count against that" -> DM
"I draw my sword and step in front of the door" -> DM
"yes" (just after the game master asked "do you go in?") -> DM
"lol what?" -> TABLE
"Ben, you want to take the left side?" -> TABLE
"brb, getting a drink" -> TABLE
"anyone want pizza?" -> TABLE
"hmm" -> UNSURE"""


def screen_messages(line, author, recent=(), dm_tail=""):
    """The chat screen's request: the line, its author, up to six recent chat lines and the end of
    the game master's latest reply (so a bare "yes" after a question is understood)."""
    ctx = []
    if dm_tail:
        ctx.append("The game master's latest message ended with:\n" + str(dm_tail)[-300:].strip())
    rec = [f"{a}: {t}" for a, t in list(recent)[-6:]]
    if rec:
        ctx.append("Recent chat lines, oldest first:\n" + "\n".join(rec))
    ctx.append(f"Newest line, from {author or 'a player'}:\n{line}")
    return [{"role": "system", "content": SCREEN_SYSTEM},
            {"role": "user", "content": "\n\n".join(ctx) + "\n\nOne word: DM, TABLE or UNSURE."}]


def parse_label(text):
    """The first word of the answer as DM / TABLE / UNSURE, or None for anything else."""
    m = re.match(r"\W*([A-Za-z]+)", str(text or ""))
    if not m:
        return None
    w = m.group(1).upper()
    return {"DM": "DM", "GM": "DM", "TABLE": "TABLE", "UNSURE": "UNSURE"}.get(w)
