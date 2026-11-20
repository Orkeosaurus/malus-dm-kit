"""Gemma on the processor when the graphics card is full: the PC step's live test. Start it with
test-where.mjs (it says what each part does). Python 3.10, standard library only, Windows only."""
import json, os, statistics, subprocess, sys, tempfile, time, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
PANEL = os.path.normpath(os.path.join(HERE, "..", "..", "panel"))
sys.path.insert(0, PANEL)
import local_model as L  # noqa: E402
import scribe as S  # noqa: E402

BRIDGE = "http://127.0.0.1:30777"
BENCH_PORT, FILL_PORT = 5003, 5004
BENCH_ONLY = "--bench-only" in sys.argv
fails = 0


def out(kind, what, info=""):
    print(f"{kind} {what}" + (f": {info}" if info != "" else ""), flush=True)


def ok(cond, what, info=""):
    global fails
    if not cond:
        fails += 1
    out("PASS" if cond else "FAIL", what, info)
    return cond


def card():
    """(total, free, used) MiB of the first GPU, or None."""
    try:
        p = subprocess.run(["nvidia-smi", "--query-gpu=memory.total,memory.free,memory.used", "--format=csv,noheader,nounits"],
                           capture_output=True, text=True, timeout=15, creationflags=L.NOWIN)
        return tuple(int(x) for x in p.stdout.strip().splitlines()[0].split(","))
    except Exception:
        return None


def ps(script):
    p = subprocess.run(["powershell", "-NoProfile", "-NonInteractive", "-Command", script], capture_output=True,
                       text=True, timeout=60, creationflags=L.NOWIN)
    return p.stdout


def gpu_users():
    """[(MiB, pid, name)] of dedicated video memory per process, biggest first (Windows' GPU counters)."""
    txt = ps("$s = (Get-Counter '\\GPU Process Memory(*)\\Dedicated Usage' -ErrorAction SilentlyContinue).CounterSamples; "
             "foreach ($x in $s) { if ($x.InstanceName -match 'pid_(\\d+)_') { '{0}|{1}' -f $matches[1], [int64]$x.CookedValue } }")
    per = {}
    for line in txt.splitlines():
        if "|" in line:
            pid, b = line.strip().split("|", 1)
            per[int(pid)] = per.get(int(pid), 0) + int(b)
    names = {}
    if per:
        ids = ",".join(str(p) for p in per)
        for line in ps(f"Get-Process -Id {ids} -ErrorAction SilentlyContinue | ForEach-Object {{ '{{0}}|{{1}}' -f $_.Id, $_.ProcessName }}").splitlines():
            if "|" in line:
                a, b = line.strip().split("|", 1)
                names[int(a)] = b
    return sorted(((round(v / 1048576), p, names.get(p, "?")) for p, v in per.items()), reverse=True)


def priority(pid):
    return ps(f"(Get-Process -Id {int(pid)} -ErrorAction SilentlyContinue).PriorityClass").strip()


def wait(cond, seconds, step=1.0):
    end = time.time() + seconds
    while time.time() < end:
        v = cond()
        if v:
            return v
        time.sleep(step)
    return cond()


def url(port):
    return f"http://127.0.0.1:{port}/v1/chat/completions"


SCREEN = [("what did the letter say again", "DM"), ("lol what?", "TABLE"), ("does armour count against that", "DM"),
          ("brb, getting a drink", "TABLE"), ("I draw my sword and step in front of the door", "DM"),
          ("anyone want pizza?", "TABLE")]
RECENT = [("Player One", "ok I'm back"), ("Player Two", "where were we"), ("Player One", "the inn I think")]
TRANSCRIPT = "\n".join([
    "GM: Rain drums on the shutters of the Drowned Rat. The landlord, a stooped man called Oskar with one milky eye, "
    "wipes the same tankard for the third time and watches the door.",
    "Player One (Hedda): I ask Oskar if anyone came asking about a cart of salt from Grenzstadt.",
    "GM: {Oskar} \"Salt? Two men, yesterday. Black coats, silver buttons. They paid in Altdorf shillings and left "
    "before the bell.\" He taps the bar twice, as if that settles it.",
    "Player Two (Ulf): I put a shilling on the bar and ask which way they went.",
    "GM: Oskar's hand covers the coin. {Oskar} \"North road. Towards the old toll house. And they asked after a "
    "woman with a scar on her chin.\"",
    "[table] Ulf: Fortune 2 -> 1.",
    "Player One (Hedda): I check the mud by the door for cart tracks.",
    "GM: > Test for Hedda: Perception, Average (+20). Hedda rolled 34 against 52, +2 SL, Success.",
    "GM: Two sets of boot prints, heavy, and the narrow ruts of a handcart going north. One boot drags its heel.",
    "Player Two (Ulf): We pay for the room and leave at first light.",
    "GM: Oskar takes the coin for the room, 4 brass pennies, and hands over a key on a loop of greasy string. "
    "Upstairs, the floor creaks. Someone else is awake in the next room.",
] * 2)


def bench(c):
    out("INFO", "B. Gemma on the processor, port 5003")
    tmp = tempfile.mkdtemp(prefix="malus-cpu-bench-")
    bc = dict(c, port=BENCH_PORT, url=url(BENCH_PORT), gpu="never", enabled=True, manage_process=True)
    cfgp = os.path.join(tmp, "local-config.json")
    L.save_config(cfgp, bc)
    log = os.path.join(tmp, "bench.log")
    e = L.Engine(cfgp, pid_file=os.path.join(tmp, "bench.pid"), log_file=log, log=lambda m: out("INFO", "bench engine", m))
    before = card()
    t0 = time.time()
    st = e.ensure()
    ok(st["mode"] == "cpu" and st["state"] == "starting", "B1 starts on the processor", st)
    try:
        wait(lambda: e.state in ("ready", "unavailable"), 250)
        if not ok(e.state == "ready", "B2 loads", f"{round(time.time() - t0)} s, {e.status()}"):
            out("INFO", "bench log tail", open(log, encoding="utf-8", errors="replace").read()[-1500:])
            return
        after = card()
        if before and after:
            ok(before[1] - after[1] < 250, "B3 takes no video memory",
               f"{before[1]} MB free before, {after[1]} MB after")
        ok(priority(e.pid) == "BelowNormal", "B4 runs below normal priority, so Foundry comes first", priority(e.pid))
        times, right = [], 0
        def screen(i):
            nonlocal right
            line, want = SCREEN[i]
            t = time.time()
            ans = L.ask(L.screen_messages(line, "Player One", RECENT, "What do you do?"), max_tokens=4, temperature=0,
                        timeout=30, url=bc["url"], model_name="")
            dt = time.time() - t
            times.append(dt)
            got = L.parse_label(ans)
            right += got == want
            out("INFO", f"screen \"{line}\"", f"{got} in {dt:.1f} s (wanted {want})")
        for i in range(3):
            screen(i)
        t = time.time()
        ans = L.ask(S.notes_messages([], TRANSCRIPT), max_tokens=500, temperature=0.2, timeout=180, url=bc["url"], model_name="")
        dt = time.time() - t
        bullets = S.clean_bullets(ans) if ans else None
        ok(bool(bullets) and dt < 150, "B5 a scribe notes pass answers in time (the scribe waits up to 180 s)",
           f"{dt:.0f} s, {len(bullets or [])} bullets, {len(TRANSCRIPT)} chars of transcript")
        for b in (bullets or [])[:4]:
            out("INFO", "  bullet", b)
        for i in range(3, 6):
            screen(i)
        under = sum(1 for x in times if x <= c["screen_timeout_seconds"])
        out("INFO", "B6 chat screen on the processor",
            f"median {statistics.median(times):.1f} s, {under} of {len(times)} within the {c['screen_timeout_seconds']} s "
            f"limit (slower ones go by the question-mark rule), {right} of {len(times)} labelled as expected")
        speeds = [l.strip() for l in open(log, encoding="utf-8", errors="replace") if "CtxLimit" in l]
        for l in speeds[-4:]:
            out("INFO", "  koboldcpp", l)
    finally:
        pid = e.pid
        e.stop("bench done")
        ok(not L.server_up(bc["url"]) and not (pid and L.pid_alive(pid, c["exe"])), "B7 the bench model is stopped")


def bstate():
    try:
        with L._NOPROXY.open(BRIDGE + "/state?since=1000000", timeout=5) as r:
            return json.loads(r.read().decode("utf-8")).get("local")
    except Exception:
        return None


def bswitch(on):
    req = urllib.request.Request(BRIDGE + "/local", data=json.dumps({"on": on}).encode("utf-8"),
                                 headers={"Content-Type": "application/json"}, method="POST")
    with L._NOPROXY.open(req, timeout=10) as r:
        return json.loads(r.read().decode("utf-8"))


class Filler:
    """A second copy of Gemma on the card (port 5004), only to fill it as a game's Foundry windows do."""
    def __init__(self, c):
        self.c, self.proc = c, None
        self.log = os.path.join(tempfile.mkdtemp(prefix="malus-fill-"), "fill.log")

    def start(self):
        args = [self.c["exe"], "--model", self.c["model_file"], "--host", "127.0.0.1", "--port", str(FILL_PORT)]
        args += [a for a in self.c["launch_args"] if a not in ("--port", "--host", "--model")]
        with open(self.log, "a", encoding="utf-8") as f:
            self.proc = subprocess.Popen(args, stdout=f, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL,
                                         cwd=os.path.dirname(self.c["exe"]), creationflags=L.NOWIN,
                                         env=L.child_env(L.TMP_DIR))     # unpacks on J:, not C:
        up = wait(lambda: L.server_up(url(FILL_PORT)) or self.proc.poll() is not None, 250)
        return L.server_up(url(FILL_PORT))

    def stop(self):
        if self.proc is not None and self.proc.poll() is None:
            subprocess.run(["taskkill", "/T", "/F", "/PID", str(self.proc.pid)], capture_output=True, timeout=20,
                           creationflags=L.NOWIN)
        self.proc = None
        time.sleep(5)
        L.sweep(L.TMP_DIR)


def live(c):
    if c["gpu"] != "auto":
        out("INFO", f"C skipped: the bridge's setting is \"{c['gpu']}\", not \"auto\" (Dustin, 2026-11-20: no processor)")
        return
    st = bstate()
    if not ok(st is not None, "C0 the bridge answers"):
        return
    if not ok("mode" in st, "C0 the bridge runs the new code", st):
        out("INFO", "restart it first: node dm-kit/build-test/resume-rule/restart-bridge.mjs")
        return
    out("INFO", "bridge's model before the test", st)
    fill = Filler(c)
    t_start = time.strftime("%Y-%m-%d %H:%M:%S")
    try:
        out("INFO", "C. the card filled first, then the scribe switched on")
        bswitch(False)
        wait(lambda: (bstate() or {}).get("state") == "off", 30)
        if not ok(fill.start(), "C1 a second copy of Gemma fills the card", card()):
            out("INFO", "fill log tail", open(fill.log, encoding="utf-8", errors="replace").read()[-1200:])
            return
        free = (card() or (0, 0, 0))[1]
        if free >= c["min_free_vram_mb"]:
            out("INFO", f"C2 the card still has {free} MB free: the full-card start can't be shown here")
        else:
            bswitch(True)
            st = wait(lambda: (lambda s: s if s and s.get("state") in ("ready", "unavailable") else None)(bstate()), 250)
            ok(bool(st) and st.get("state") == "ready" and st.get("mode") == "cpu"
               and st.get("reason", "").startswith("on the processor"),
               f"C2 the bridge's model comes up on the processor at {free} MB free", st)
            t = time.time()
            ans = L.ask(L.screen_messages("what did the letter say again", "Player One"), max_tokens=4, temperature=0,
                        timeout=30, url=c["url"], model_name="")
            ok(L.parse_label(ans) is not None, "C3 it answers a chat-screen call", f"{ans!r} in {time.time() - t:.1f} s")
    finally:
        fill.stop()
        out("INFO", "card after the test", card())
        try:
            lines = [l.rstrip() for l in open(os.path.join(PANEL, "logs", "bridge.log"), encoding="utf-8", errors="replace")
                     if l[:19] >= t_start and ("local model" in l or "scribe (local model)" in l)]
            for l in lines[-14:]:
                out("INFO", "  bridge.log", l)
        except Exception as e:
            out("INFO", "bridge.log not read", repr(e))


def room(c):
    """D: the move off the card, on a test copy (port 5003) that starts on the card whatever is free and looks
    every 10 s, so it does not hang on today's numbers; the floor is the real setting."""
    out("INFO", f"D. a test copy on the card, then the card fills (floor {c['gpu_floor_mb']} MB)")
    tmp = tempfile.mkdtemp(prefix="malus-room-")
    rc = dict(c, port=BENCH_PORT, url=url(BENCH_PORT), gpu="auto", min_free_vram_mb=0, enabled=True, manage_process=True)
    cfgp = os.path.join(tmp, "local-config.json")
    L.save_config(cfgp, rc)
    e = L.Engine(cfgp, pid_file=os.path.join(tmp, "room.pid"), log_file=os.path.join(tmp, "room.log"),
                 log=lambda m: out("INFO", "test engine", m))
    e.ROOM_SECONDS = 10
    fill = Filler(c)
    try:
        before = card()
        e.ensure()
        wait(lambda: e.state in ("ready", "unavailable"), 250)
        if not ok(e.state == "ready" and e.mode == "gpu", "D1 the test copy is ready on the card",
                  f"{e.status()}, card {before} -> {card()}"):
            return
        if not ok(fill.start(), "D2 the filler fills the card", card()):
            return
        ok(wait(lambda: e.mode == "cpu", 120) and "moved off the graphics card" in e.reason,
           "D3 the test copy moves to the processor by itself", f"{e.status()}, card {card()}")
        wait(lambda: e.state in ("ready", "unavailable"), 250)
        ok(e.state == "ready" and e.mode == "cpu", "D4 and it is ready there", e.status())
        ok(L.parse_label(L.ask(L.screen_messages("lol what?", "Player One"), max_tokens=4, temperature=0, timeout=30,
                               url=rc["url"], model_name="")) is not None, "D5 it answers there")
    finally:
        pid = e.pid
        e.stop("test done")
        fill.stop()
        ok(not L.server_up(rc["url"]) and not L.server_up(url(FILL_PORT)) and not (pid and L.pid_alive(pid, c["exe"])),
           "D6 the test copy and the filler are stopped", card())


def main():
    c = L.load_config()
    out("INFO", "settings", {k: c[k] for k in ("gpu", "min_free_vram_mb", "gpu_floor_mb", "launch_args_cpu")})
    ok(os.path.exists(c["exe"]) and os.path.exists(c["model_file"]), "KoboldCpp and the model file are there")
    helptext = subprocess.run([c["exe"], "--help"], capture_output=True, text=True, timeout=120,
                              cwd=os.path.dirname(c["exe"]), creationflags=L.NOWIN).stdout
    ok("--usecpu" in helptext, "this KoboldCpp knows --usecpu")
    out("INFO", "A. the graphics card now", card())
    for mb, pid, name in gpu_users()[:10]:
        out("INFO", f"  {mb} MB", f"{name} (pid {pid})")
    bench(c)
    if not BENCH_ONLY:
        live(c)
        room(c)
    out("INFO", "done", f"{fails} failed")
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
