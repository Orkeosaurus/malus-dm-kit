"""Malus DM: the DM Helper's local model (2026-11-17, brief briefs/dm-helper-local-model.md).

A small free model on this PC does two chores for the DM Helper: the chat screen (is a table-chat
line for the DM, or table talk?) and the scribe (running notes of the story, see scribe.py).
Claude stays the decision-maker: the local model never speaks to players, never touches Foundry
and never writes the campaign log, and everything it does has a plain-code fallback.

This file is the engine behind one small interface, with no bridge, Foundry or Claude imports:
  ask(messages, ...)    one OpenAI-style chat request; None on any error or timeout, never raises
  Engine                starts the model server when someone talks to the DM, adopts one it started
                        earlier, stops it when idle; on the graphics card when there is room, else on
                        the processor, and off the card again if Foundry's windows fill it (2026-11-20)
  screen_messages(), parse_label()   the chat screen's prompt and answer
Any OpenAI-compatible server works (KoboldCpp, Ollama, llama-server): only `url` is used.
Settings: local-config.json next to this file, read on each use. Campaign-neutral: no scene,
actor, player or plot name lives here.
"""
import json, os, re, shutil, subprocess, threading, time, urllib.request

import magi as MG

HERE = os.path.dirname(os.path.abspath(__file__))
CONFIG_PATH = os.path.join(HERE, "local-config.json")
PID_FILE = os.path.join(HERE, "local-model.pid")
LOG_FILE = os.path.join(HERE, "logs", "local-model.log")
# KoboldCpp is a one-file program: each start unpacks about 1 GB into the temp folder, and a forced stop leaves it
# there (2026-11-20: ten of them filled C:). So it unpacks here instead, on the model's drive (git ignores
# dm-kit/local-model/), and sweep() deletes the unpack folders nothing uses after each stop.
TMP_DIR = os.path.normpath(os.path.join(HERE, "..", "local-model", "koboldcpp-tmp"))
NOWIN = 0x08000000           # CREATE_NO_WINDOW: the model server runs hidden
BELOW_NORMAL = 0x00004000    # BELOW_NORMAL_PRIORITY_CLASS: on the processor, Foundry always comes first
GPU_CHOICES = ("auto", "always", "never")
RESERVED_PORTS = (5001,)     # Dustin's own Roleplay AI: never used, started or stopped from here

ON_HOLD = "on hold"          # the status's reason while local-config.json says on_hold (Check Malus reads it)

DEFAULTS = {
    "enabled": True,              # the panel's "Scribe" switch; false = every fallback, no process
    # true = the model is set aside (#104 on hold, Dustin 2026-12-23 "until i get a hard drive"): nothing is looked for
    # or started, and no "KoboldCpp not found" at every start of the DM. Unlike "enabled": false it leaves the scribe's
    # notes on, so the table hand keeps them (table_hand.standin_due).
    "on_hold": False,
    "url": "http://127.0.0.1:5002/v1/chat/completions",
    "model_name": "",             # sent as "model" (Ollama needs it; KoboldCpp ignores it)
    "manage_process": True,       # false = never start or stop anything, just use url
    "exe": r"J:\Claude Projects\ERP\koboldcpp\koboldcpp.exe",
    "model_file": "",
    "port": 5002,
    "launch_args": ["--usecublas", "--gpulayers", "99", "--contextsize", "8192", "--flashattention", "--quantkv", "1",
                    "--batchsize", "128", "--skiplauncher", "--quiet"],   # batch 128: about 0.4 GB less video memory
    # Free video memory needed to start on the card. Measured 2026-11-20: the model takes 3.53 GB, and Windows
    # keeps about 320 MB of the card free even when it is overfull, so 3850 is the least it can start with.
    "min_free_vram_mb": 3850,
    # Where the model runs. Dustin, 2026-11-20 (thread "Get Gemma loading reliably during games"): "no dont put
    # it on the cpu". So "always": the card, or off while the card is short. "auto" (the card when it has room,
    # else the processor, and off the card when Foundry fills it) and "never" (the processor only) are kept for a
    # later choice of his; nothing uses them unless this setting is changed.
    "gpu": "always",
    "launch_args_cpu": ["--usecpu", "--contextsize", "8192", "--threads", "8", "--batchsize", "512",
                        "--skiplauncher", "--quiet"],
    "gpu_floor_mb": 500,          # on the card and free video memory falls below this: move to the processor (0 = stay)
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
    if cfg["gpu"] not in GPU_CHOICES:
        cfg["gpu"] = DEFAULTS["gpu"]
    return cfg


def save_config(path, cfg):
    """One setting per line, lists kept on their line: the panel's Scribe switch then changes one line of a
    file git keeps (dm-kit/panel/local-config.json), and switching back leaves it as it was."""
    data = {k: cfg.get(k, v) for k, v in DEFAULTS.items()}
    body = ",\n".join(f" {json.dumps(k)}: {json.dumps(v, ensure_ascii=False)}" for k, v in data.items())
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8", newline="\n") as f:     # LF, as git keeps it
        f.write("{\n" + body + "\n}\n")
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


def child_env(tmp_dir):
    """The model server's environment: TMP and TEMP point at tmp_dir, so its unpack folder lands there."""
    os.makedirs(tmp_dir, exist_ok=True)
    env = dict(os.environ)
    env["TMP"] = env["TEMP"] = tmp_dir
    return env


SWEEP_MIN_AGE = 120     # seconds: a younger unpack folder may still be unpacking, its DLL not loaded yet
_PYTHON_DLL = re.compile(r"^python3\d+\.dll$", re.I)    # python311.dll; not python3.dll, which may never load


def sweep(tmp_dir, remove=os.remove, now=time.time, min_age=SWEEP_MIN_AGE):
    """Delete the unpack folders (_MEI...) in tmp_dir that no running program uses; returns how many went.
    A running KoboldCpp has its folder's python3NN.dll loaded, and Windows refuses to delete a loaded DLL. So a
    folder is deleted only if it is older than min_age and its python DLL deletes (or it has none left, as a
    half-deleted folder). Renaming tells nothing: Windows renames a running server's folder (PC step 2026-11-21).
    Only _MEI and _gone (left by that first sweep) folders directly in tmp_dir are looked at."""
    try:
        names = os.listdir(tmp_dir)
    except Exception:
        return 0
    n = 0
    for name in names:
        p = os.path.join(tmp_dir, name)
        if not name.startswith(("_MEI", "_gone")) or not os.path.isdir(p) or os.path.islink(p):
            continue
        try:
            if now() - os.path.getmtime(p) < min_age:
                continue
            for f in os.listdir(p):
                if _PYTHON_DLL.match(f):
                    remove(os.path.join(p, f))        # PermissionError while a server runs from this folder
        except OSError:
            continue
        shutil.rmtree(p, ignore_errors=True)
        n += not os.path.exists(p)
    return n


class Engine:
    """Starts, adopts and stops the model server the bridge owns. Launching never blocks a caller:
    until the state is "ready", call() returns None and every caller uses its fallback.
    `mode` is where it runs: "gpu" (the graphics card) or "cpu" (the processor); `reason` says it in words."""
    LOAD_SECONDS = 240
    RETRY_SECONDS = 300
    ROOM_SECONDS = 60       # on the card: how often it looks whether Foundry still has room

    def __init__(self, config_path=CONFIG_PATH, pid_file=PID_FILE, log_file=LOG_FILE, log=None,
                 run=subprocess.run, popen=subprocess.Popen, up=None, vram=None, alive=None, now=time.time,
                 tmp_dir=TMP_DIR):
        self.config_path, self.pid_file, self.log_file = config_path, pid_file, log_file
        self.tmp_dir = tmp_dir
        self.log = log or (lambda m: None)
        self.run, self.popen, self.now = run, popen, now
        self.up = up or (lambda url: server_up(url))
        self.vram = vram or (lambda: free_vram_mb(run))
        self.alive = alive or (lambda pid, exe: pid_alive(pid, exe, run))
        self.state, self.reason = "off", ""
        self.proc, self.pid, self.exe = None, None, ""
        self.mode, self.where = "", ""      # "gpu" / "cpu", and the words for it shown with "ready"
        self.gen = 0                        # one per launch: a watcher of an older launch stops
        self.room_gen = -1                  # the launch the room watcher is watching
        self.retry_after = 0.0
        self.last_use = 0.0
        self.lock = threading.RLock()
        self.call_lock = threading.Lock()   # scribe calls one at a time
        self.screening = 0                  # chat-screen calls in flight: the scribe waits for them
        self.work = MG.Work("melchior", MG.MELCHIOR)   # the call under way and the last ones, for the MAGI board
        self._adopt()
        self._sweep_later(0)                # leftovers of earlier runs (an adopted server's DLL is loaded)

    def cfg(self):
        return load_config(self.config_path)

    def status(self):
        return {"state": self.state, "reason": self.reason,
                "mode": self.mode if self.state in ("starting", "ready") else ""}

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
            self.mode = rec.get("mode") if rec.get("mode") in ("gpu", "cpu") else "gpu"   # older records: the card
            self.where = rec.get("where") or ("on the graphics card" if self.mode == "gpu" else "on the processor")
            self.last_use = self.now()
            self.gen += 1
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
            if c["on_hold"]:
                if self._owned() or self.state in ("starting", "ready"):
                    self.stop(ON_HOLD)
                self._set("off", ON_HOLD)
                return self.status()
            if self.state in ("starting", "ready") and (self._owned() or not c["manage_process"]):
                return self.status()
            if self.now() < self.retry_after:
                return self.status()
            if self.up(c["url"]):
                self._set("ready", self.where if self._owned() else "a server was already answering")
                if self._owned() and self.mode == "gpu":
                    self._watch_room()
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
            mode, where = self._choose(c)
            if mode is None:
                self.retry_after = self.now() + self.RETRY_SECONDS
                self._set("unavailable", where)
                return self.status()
            self._launch(c, mode, where)
            return self.status()

    def _choose(self, c):
        """(mode, words): the graphics card when it has room, else the processor ("gpu" setting "auto"),
        or (None, why) when the setting allows neither."""
        if c["gpu"] == "never":
            return "cpu", "on the processor"
        free = self.vram()
        if free is not None and free >= c["min_free_vram_mb"]:
            return "gpu", "on the graphics card"
        short = (f"{free} MB free, {c['min_free_vram_mb']} MB needed" if free is not None
                 else "nvidia-smi could not be read")
        if c["gpu"] == "always":
            return None, f"not enough free video memory ({short})"
        return "cpu", f"on the processor: not enough free video memory ({short})"

    def _launch(self, c, mode="gpu", where="on the graphics card"):
        args = [c["exe"], "--model", c["model_file"], "--host", "127.0.0.1", "--port", str(int(c["port"]))]
        extra = c["launch_args"] if mode == "gpu" else c["launch_args_cpu"]
        args += [str(a) for a in extra if str(a) not in ("--port", "--host", "--model")]
        try:
            os.makedirs(os.path.dirname(self.log_file), exist_ok=True)
            out = open(self.log_file, "a", encoding="utf-8")
            out.write(time.strftime("\n%Y-%m-%d %H:%M:%S ") + "starting: " + " ".join(args) + "\n")
            out.flush()
            try:
                try:
                    env = child_env(self.tmp_dir)
                except Exception:
                    env = None                          # the folder can't be made: the usual temp folder
                self.proc = self.popen(args, stdout=out, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL,
                                       cwd=os.path.dirname(c["exe"]) or None, env=env,
                                       creationflags=NOWIN | (BELOW_NORMAL if mode == "cpu" else 0))
            finally:
                out.close()                           # the server keeps its own handle to the log
        except Exception as e:
            self.proc = None
            self.retry_after = self.now() + self.RETRY_SECONDS
            self._set("unavailable", f"could not start KoboldCpp ({e})")
            return
        self.pid, self.exe = self.proc.pid, c["exe"]
        self.mode, self.where = mode, where
        self.gen += 1
        try:
            with open(self.pid_file, "w", encoding="utf-8") as f:
                json.dump({"pid": self.pid, "exe": self.exe, "port": int(c["port"]), "t": time.time(),
                           "mode": mode, "where": where}, f)
        except Exception:
            pass
        self._set("starting", where)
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
                        self.mode, self.where = "", ""
                        self._remove_pid()
                        self.retry_after = self.now() + self.RETRY_SECONDS
                        self._set("unavailable", "the model server stopped while loading (see logs\\local-model.log)")
                        return
                if self.up(c["url"]):
                    with self.lock:
                        if self.state == "starting":
                            self._set("ready", self.where)
                            if self.mode == "gpu":
                                self._watch_room()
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
            self.mode, self.where = "", ""
            self.gen += 1
            self._remove_pid()
            self._set("off", why if why in ("switched off",) else "")
            if pid:
                self._sweep_later(5)                  # its unpack folder, once Windows has let go of it

    def _sweep_later(self, delay):
        gen = self.gen
        def run():
            if delay:
                time.sleep(delay)
            if self.gen != gen:
                return                                # launched since: the next stop or start sweeps
            try:
                n = sweep(self.tmp_dir)
            except Exception:
                n = 0
            if n:
                self.log(f"local model: deleted {n} unpack folder(s) of earlier KoboldCpp runs")
        th = threading.Thread(target=run, daemon=True)
        th.start()
        return th

    def _watch_room(self):
        """On the card: once a minute, look whether the card still has room. A game's Foundry windows grow
        (a player window opened on this PC, big maps); below gpu_floor_mb free the model moves to the
        processor, so it never crowds Foundry. It never moves back while it runs: the next start chooses."""
        gen = self.gen
        if self.room_gen == gen:            # this launch is watched already
            return
        self.room_gen = gen
        def run():
            while True:
                time.sleep(self.ROOM_SECONDS)
                if self.gen != gen or self.mode != "gpu" or self.state != "ready":
                    return
                if self.check_room():
                    return
        threading.Thread(target=run, daemon=True).start()

    def check_room(self):
        """One look (see _watch_room). True if it moved the model to the processor."""
        c = self.cfg()
        if (self.mode != "gpu" or self.state != "ready" or not self._owned() or c["gpu"] != "auto"
                or c["gpu_floor_mb"] <= 0 or not c["manage_process"]):
            return False
        free = self.vram()
        if free is None or free >= c["gpu_floor_mb"]:
            return False
        if not self.call_lock.acquire(blocking=False):     # a scribe call is running: look again next time
            return False
        try:
            with self.lock:
                if self.mode != "gpu" or self.state != "ready":
                    return False
                self.log(f"local model: the graphics card is down to {free} MB free, moving to the processor")
                self.stop("moving to the processor")
                self._launch(c, "cpu", f"on the processor: moved off the graphics card at {free} MB free")
                return True
        finally:
            self.call_lock.release()

    def idle_due(self):
        c = self.cfg()
        return self._owned() and self.now() - self.last_use > c["idle_stop_minutes"] * 60

    def call(self, messages, max_tokens=8, temperature=0.0, timeout=3.0, priority=False):
        """A model call through the configured url; None unless the model is ready. The chat screen
        (priority) goes straight through; scribe calls go one at a time and wait for screen calls."""
        if not self.ready():
            return None
        c = self.cfg()

        def one(kind):
            with self.work.on(kind) as job:
                ans = ask(messages, max_tokens, temperature, timeout, url=c["url"], model_name=c["model_name"])
                if ans is None:
                    job["v"] = "opposite"
            return ans
        if priority:
            self.screening += 1
            try:
                return one("screen")
            finally:
                self.screening -= 1
        with self.call_lock:
            for _ in range(50):
                if not self.screening:
                    break
                time.sleep(0.1)
            return one("notes")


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
