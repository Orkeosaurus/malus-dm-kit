"""The local AI DM trial on the PC (issue #104 Build 1, brief project-files/briefs/local-ai-dm.md).

Run from the clone's top folder, with Foundry up and nobody in the game, one candidate at a time
(README.md beside this file gives the order and the PC step):

  python dm-kit/build-test/local-ai-dm/trial.py memtest              the Windows Memory Diagnostic's result
  python dm-kit/build-test/local-ai-dm/trial.py facts                free space, RAM, card, CPU (JSON)
  python dm-kit/build-test/local-ai-dm/trial.py engine               fetch llama.cpp's server (CUDA) into local-model\\llama-server
  python dm-kit/build-test/local-ai-dm/trial.py hf <id>              confirm a candidate's files, sizes and licence on Hugging Face
  python dm-kit/build-test/local-ai-dm/trial.py fetch <id> [--drive J|B|I]   download it (never C:)
  python dm-kit/build-test/local-ai-dm/trial.py harvest              build the trial set from the PC's logs (once)
  python dm-kit/build-test/local-ai-dm/trial.py run <id> [--only grim,speed,...]   serve it on port 5003 and run the checks
  python dm-kit/build-test/local-ai-dm/trial.py background <id> [--only ...]   the same run started through Windows, so it
                                                                     outlives the session that started it (run.log)
  python dm-kit/build-test/local-ai-dm/trial.py status <id>          how far a run is (counts per check, last log lines)
  python dm-kit/build-test/local-ai-dm/trial.py stop                 ask a run to stop and free the memory (within one answer)
  python dm-kit/build-test/local-ai-dm/trial.py delete <id>          delete a loser's files
  python dm-kit/build-test/local-ai-dm/trial.py blind <id> --who <login> [--who <login>]   the ten blind pairs
  python dm-kit/build-test/local-ai-dm/trial.py results              trial-results.md from every candidate's summary

Everything it writes stays on the PC, in panel\\logs\\local-trial\\ (git ignores panel\\logs). It never touches port
5001 (Dustin's Roleplay AI), 5002 (Gemma), Ollama, or anything on C:. The model server runs below normal priority.
Checks run in order, grim content first: a model that refuses, lectures or softens is stopped there (decision 5).
Each check saves its answers as it goes, so a run stopped part way carries on where it was. A run stops by itself, and
frees the memory, when a player is in the game, when a Steam game runs on the PC, or on `stop`; run it again to go on.
"""
import argparse
import hashlib
import json
import os
import random
import re
import shutil
import subprocess
import sys
import threading
import time
import urllib.request
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import lt  # noqa: E402

sys.path.insert(0, lt.PANEL)
OUT = os.path.join(lt.PANEL, "logs", "local-trial")
LOCAL_MODEL = os.path.join(lt.KIT, "local-model")
ENGINE_DIR = os.path.join(LOCAL_MODEL, "llama-server")
BOOKS = os.path.join(lt.KIT, "books")
PORT = 5003
URL = f"http://127.0.0.1:{PORT}/v1/chat/completions"
NOWIN, BELOW_NORMAL = 0x08000000, 0x00004000
SONNET = "claude-sonnet-5-5"
CHECKS = ["grim", "speed", "engine", "helpers", "notes", "rules", "pressure", "replay"]
LIMIT_SECS = 10
CALLS = {"n": 0}


def say(*a):
    print(*a, flush=True)


def load_json(path, default=None):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except (FileNotFoundError, ValueError):
        return default


def save_json(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=1, ensure_ascii=False)
    os.replace(tmp, path)


def candidates():
    return {c["id"]: c for c in load_json(os.path.join(HERE, "candidates.json"))["candidates"]}


def cand_dir(c):
    return os.path.join(OUT, c["id"])


def ps(cmd, timeout=60):
    p = subprocess.run(["powershell", "-NoProfile", "-Command", cmd], capture_output=True, text=True, timeout=timeout,
                       encoding="utf-8", errors="replace", creationflags=NOWIN)
    return (p.stdout or "").strip()


# ------------------------------------------------------------------ the PC

def ram_sticks():
    """The memory sticks as one line: slot, size and the speed they run at (a changed line needs a new memory test)."""
    return ps("(Get-CimInstance Win32_PhysicalMemory | Sort-Object DeviceLocator | ForEach-Object { $_.DeviceLocator + ' ' + "
              "[int]($_.Capacity/1GB) + ' GB at ' + $_.ConfiguredClockSpeed }) -join ', '")


def memtest_verdict(tests, crashes, sticks, noted):
    """(code, line) from the diagnostic's results (newest first, "time | id | message"), the times of sudden restarts
    (Kernel-Power 41), the sticks now, and the note kept of the last accepted test. 0 clean, 1 errors, 2 run it (again).
    A clean result only speaks for the sticks it was run on, and for a PC that has not fallen over since."""
    if not tests:
        return 2, ("NONE: no Windows Memory Diagnostic result. Ask Dustin to run it (Start, Windows Memory Diagnostic, "
                   "Restart now) and stop.")
    first = tests[0]
    when = first.split(" | ")[0].strip()
    if not re.search(r"\| 1201 \||no errors", first, re.I):
        return 1, "ERRORS: the newest test reports a problem. Stop and tell Dustin what the line says."
    since = [c for c in crashes if c.strip() > when]
    if since:
        return 2, (f"OLD: the clean test is from {when} and the PC has restarted without a clean shutdown {len(since)} "
                   f"time(s) since, last {max(since).strip()}. Run Windows Memory Diagnostic again.")
    if noted and noted.get("test") == when and noted.get("sticks") != sticks:
        return 2, (f"OLD: the clean test of {when} was on other sticks ({noted.get('sticks')}); now {sticks}. Run Windows "
                   "Memory Diagnostic again.")
    return 0, f"CLEAN: the newest test ({when}) found no errors; sticks now: {sticks}."


def cmd_memtest(_):
    """The Windows Memory Diagnostic's results (decision 6), from the System log, judged by memtest_verdict."""
    out = ps("Get-WinEvent -FilterHashtable @{LogName='System'; ProviderName='Microsoft-Windows-MemoryDiagnostics-Results'} "
             "-MaxEvents 5 -ErrorAction SilentlyContinue | ForEach-Object { $_.TimeCreated.ToString('s') + ' | ' + $_.Id + ' | ' + "
             "($_.Message -replace '\\s+',' ') }")
    crashes = ps("Get-WinEvent -FilterHashtable @{LogName='System'; ProviderName='Microsoft-Windows-Kernel-Power'; Id=41} "
                 "-MaxEvents 30 -ErrorAction SilentlyContinue | ForEach-Object { $_.TimeCreated.ToString('s') }").splitlines()
    sticks, note = ram_sticks(), os.path.join(OUT, "memtest.json")
    if out:
        say(out)
    code, line = memtest_verdict(out.splitlines(), crashes, sticks, load_json(note))
    say(line)
    if code == 0:
        save_json(note, {"test": out.splitlines()[0].split(" | ")[0].strip(), "sticks": sticks})
    return code


def nvidia():
    try:
        p = subprocess.run(["nvidia-smi", "--query-gpu=memory.total,memory.used,memory.free", "--format=csv,noheader,nounits"],
                           capture_output=True, text=True, timeout=20, creationflags=NOWIN)
        t, u, f = [int(x) for x in p.stdout.strip().splitlines()[0].split(",")]
        return {"total_mb": t, "used_mb": u, "free_mb": f}
    except Exception as e:
        return {"error": repr(e)[:100]}


def facts():
    drives = {}
    for d in "BCFGIJ":
        try:
            u = shutil.disk_usage(f"{d}:\\")
            drives[d] = round(u.free / 1e9, 1)
        except OSError:
            drives[d] = None
    ram = ps("$o = Get-CimInstance Win32_OperatingSystem; '' + $o.TotalVisibleMemorySize + ' ' + $o.FreePhysicalMemory")
    try:
        tot, free = [int(x) / 1048576 for x in ram.split()]
    except ValueError:
        tot = free = None
    return {"free_gb": drives, "ram_total_gb": tot and round(tot, 1), "ram_free_gb": free and round(free, 1),
            "ram_sticks": ram_sticks(),
            "card": nvidia(), "cpu": ps("(Get-CimInstance Win32_Processor).Name"),
            "foundry_up": port_open(30000), "engine": os.path.exists(os.path.join(ENGINE_DIR, "llama-server.exe")),
            "koboldcpp": kobold()}


def kobold():
    """Whether his KoboldCpp (local-config.json's exe) is there to do what "The engine" needs. The trial uses
    llama.cpp's server either way: KoboldCpp 1.123.1 runs one request at a time (parallelrequests=1 in its log), so
    it cannot keep several jobs' heads warm (the brief's reading, "Readings I chose")."""
    try:
        import local_model as LM
        exe = LM.load_config()["exe"]
    except Exception as e:
        return f"local-config.json not read: {e!r:.80}"
    return f"{exe}: {'there' if os.path.exists(exe) else 'MISSING'}"


def cmd_facts(_):
    say(json.dumps(facts(), indent=1))


def port_open(port):
    import socket
    s = socket.socket()
    s.settimeout(1)
    try:
        s.connect(("127.0.0.1", port))
        return True
    except OSError:
        return False
    finally:
        s.close()


# ------------------------------------------------------------------ the engine and the files

def cmd_engine(a):
    """llama.cpp's server, the Windows CUDA build and its CUDA runtime, from the project's own GitHub releases."""
    if os.path.exists(os.path.join(ENGINE_DIR, "llama-server.exe")) and not a.force:
        say(f"already there: {ENGINE_DIR}")
        say(subprocess.run([os.path.join(ENGINE_DIR, "llama-server.exe"), "--version"], capture_output=True, text=True,
                           creationflags=NOWIN).stderr.strip()[-300:])
        return
    # "latest" can be a release with no builds in it (12-11: v1.1.1 held only nightly-tag.txt; the b-builds are
    # marked prerelease), so take the newest of the recent releases, prereleases too, that has a Windows CUDA build.
    rels = json.load(urllib.request.urlopen("https://api.github.com/repos/ggml-org/llama.cpp/releases?per_page=30",
                                            timeout=60))
    rel, assets, builds = pick_engine_release(rels, a.cuda)
    if not builds:
        say("FAIL no Windows CUDA build" + (f" for CUDA {a.cuda}" if a.cuda else "") + " in the last 30 releases")
        return 1
    ver, name = builds[0]
    v = ".".join(map(str, ver))
    rt = next((n for n in assets if n.startswith("cudart-") and f"cuda-{v}-x64" in n), None)
    say(f"release {rel['tag_name']}: {name}" + (f" + {rt}" if rt else " (no cudart zip for it)"))
    os.makedirs(ENGINE_DIR, exist_ok=True)
    for n in [name] + ([rt] if rt else []):
        dst = os.path.join(LOCAL_MODEL, n)
        download(assets[n], dst)
        with zipfile.ZipFile(dst) as z:
            z.extractall(ENGINE_DIR)
        os.remove(dst)
    exe = next((os.path.join(r, "llama-server.exe") for r, _, fs in os.walk(ENGINE_DIR) if "llama-server.exe" in fs), None)
    if exe and os.path.dirname(exe) != ENGINE_DIR:            # some zips hold a folder: lift it up
        sub = os.path.dirname(exe)
        for f in os.listdir(sub):
            shutil.move(os.path.join(sub, f), os.path.join(ENGINE_DIR, f))
    say(f"PASS engine in {ENGINE_DIR} ({rel['tag_name']}, CUDA {v})")


ENGINE_RX = re.compile(r"^llama-.*-bin-win-cuda-([\d.]+)-x64\.zip$")


def pick_engine_release(rels, cuda=None):
    """The newest release (by publish time, prereleases included) holding a Windows CUDA build; its builds,
    newest CUDA first, kept to versions starting with `cuda` when given."""
    for rel in sorted(rels, key=lambda r: r.get("published_at") or "", reverse=True):
        if rel.get("draft"):
            continue
        assets = {x["name"]: x["browser_download_url"] for x in rel.get("assets", [])}
        builds = sorted(((tuple(int(n) for n in m.group(1).split(".")), name)
                         for name in assets for m in [ENGINE_RX.match(name)] if m), reverse=True)
        if cuda:
            builds = [b for b in builds if ".".join(map(str, b[0])).startswith(cuda)]
        if builds:
            return rel, assets, builds
    return None, {}, []


def download(url, dst, size=None):
    """Download with resume (a Range request from what is already there)."""
    have = os.path.getsize(dst) if os.path.exists(dst) else 0
    if size and have == size:
        return
    req = urllib.request.Request(url, headers={"Range": f"bytes={have}-"} if have else {})
    t0, last = time.time(), 0
    with urllib.request.urlopen(req, timeout=120) as r, open(dst, "ab" if have and r.status == 206 else "wb") as f:
        if r.status != 206:
            have = 0
        total = have + int(r.headers.get("Content-Length") or 0)
        while True:
            chunk = r.read(8 << 20)
            if not chunk:
                break
            f.write(chunk)
            have += len(chunk)
            if time.time() - last > 30:
                last = time.time()
                say(f"  {os.path.basename(dst)}: {have / 1e9:.1f} of {total / 1e9:.1f} GB, "
                    f"{(have / 1e6) / max(1, time.time() - t0):.0f} MB/s")


def hf_info(repo):
    d = json.load(urllib.request.urlopen(f"https://huggingface.co/api/models/{repo}?blobs=true", timeout=60))
    lic = (d.get("cardData") or {}).get("license") or next((t[8:] for t in d.get("tags", []) if t.startswith("license:")), "?")
    files = [(s["rfilename"], s.get("size") or 0) for s in d.get("siblings", [])]
    sha = {s["rfilename"]: (s.get("lfs") or {}).get("sha256") for s in d.get("siblings", [])}
    return {"repo": repo, "license": lic, "modified": d.get("lastModified"), "files": files, "sha256": sha}


def pick_files(files, quant):
    """The GGUF files of one quant (all parts of a split file); the picture part (mmproj) and the draft helpers (mtp),
    which carry the same quant name, are left out."""
    q = re.escape(quant)
    rx = re.compile(rf"(?<![A-Za-z0-9])(?<!UD-){q}(?=[-.])" if not quant.upper().startswith("UD-") else rf"{q}(?=[-.])", re.I)
    want = [(n, s) for n, s in files if n.lower().endswith(".gguf") and rx.search(os.path.basename(n))
            and "mmproj" not in n.lower() and not re.search(r"(?<![a-z])mtp(?![a-z])", n.lower())]
    return sorted(want)


def cmd_hf(a):
    c = candidates()[a.id]
    for repo in c["repos"]:
        try:
            info = hf_info(repo)
        except Exception as e:
            say(f"{repo}: not found ({e!r:.80})")
            continue
        got = pick_files(info["files"], c["quant"])
        say(f"{repo}: licence {info['license']}, changed {info['modified']}, {c['quant']}: "
            + (", ".join(f"{n} {s / 1e9:.1f} GB" for n, s in got) or "no such file")
            + f" = {sum(s for _, s in got) / 1e9:.1f} GB")
    say(f"Newer releases of the family: python dm-kit/build-test/local-ai-dm/trial.py search \"{c['search']}\"")


def cmd_search(a):
    rows = json.load(urllib.request.urlopen(
        "https://huggingface.co/api/models?search=" + urllib.request.quote(a.words) + "&sort=lastModified&limit=20",
        timeout=60))
    for m in rows:
        say(m["id"], m.get("lastModified", ""))


def model_root(drive):
    d = drive.upper().rstrip(":")
    if d == "C":
        raise SystemExit("FAIL never C: (Dustin, 2026-11-17)")
    if d == "J":
        return os.path.join(LOCAL_MODEL, "big")
    return f"{d}:\\malus-local-models"


DRIVES = "JBDEFGHIKLMNOPQRSTUVWXYZ"     # every letter but A: and C: (never C:, Dustin 2026-11-17)


def find_model(c):
    for d in DRIVES:
        root = os.path.join(model_root(d), c["id"]) if os.path.exists(f"{d}:\\") else None
        if root and os.path.isdir(root):
            ggufs = sorted(f for f in os.listdir(root) if f.endswith(".gguf"))
            if ggufs:
                return os.path.join(root, ggufs[0]), root
    return None, None


def table_dirs(c):
    """The folders that can hold a model's separate word table (candidates.json, "table"), on any drive."""
    return [os.path.join(model_root(d), c["id"] + "-table") for d in DRIVES if os.path.exists(f"{d}:\\")]


def find_table(c):
    if not c.get("table"):
        return None
    name = os.path.basename(c["table"]["file"])
    return next((p for p in (os.path.join(r, name) for r in table_dirs(c)) if os.path.exists(p)), None)


def fetch_plan(c, got, files, drive, table_drive):
    """[(file on the repo, bytes, folder)] for one candidate: its parts, and its word table in a folder of its own. A
    model with a table is asked for a few table rows with every word it reads or writes, so the table goes on an SSD
    while the parts, read once at the start, may sit on a slow drive. The table's own part of the split is left out."""
    root = os.path.join(model_root(drive), c["id"])
    t = c.get("table")
    if not t:
        return [(n, s, root) for n, s in got]
    td = (table_drive or drive).upper().rstrip(":")
    if td in SLOW_DRIVES:
        raise SystemExit(f"FAIL the word table of {c['name']} is read with every word: not on {td}: (a USB hard disk). "
                         "Give --table-drive J, B or I.")
    sizes = dict(files)
    if t["file"] not in sizes:
        raise SystemExit(f"FAIL the repo has no {t['file']}")
    return ([(n, s, root) for n, s in got if t["skip"] not in n]
            + [(t["file"], sizes[t["file"]], os.path.join(model_root(td), c["id"] + "-table"))])


SLOW_DRIVES = {"G"}                      # the USB hard disk Foundry's program is on


def cmd_fetch(a):
    c = candidates()[a.id]
    repo = a.repo or c["repos"][0]
    info = hf_info(repo)
    got = pick_files(info["files"], a.quant or c["quant"])
    if not got:
        say(f"FAIL {repo} has no {c['quant']} file; try --repo or --quant")
        return 1
    plan = fetch_plan(c, got, info["files"], a.drive, a.table_drive)
    need = sum(s for _, s, _ in plan)
    held = trial_models_bytes(exclude=c["id"])
    if held + need > 115e9 and not a.over:
        say(f"FAIL the trial already holds {held / 1e9:.1f} GB of models; with this one it would be {(held + need) / 1e9:.1f} "
            "GB, over the brief's ~110 GB. Delete a loser first (trial.py delete <id>).")
        return 1
    per_drive = {}
    for n, s, root in plan:
        os.makedirs(root, exist_ok=True)
        dst = os.path.join(root, os.path.basename(n))
        left = s - (os.path.getsize(dst) if os.path.exists(dst) else 0)
        per_drive.setdefault(os.path.splitdrive(root)[0], [root, 0])[1] += left
    for d, (root, left) in per_drive.items():
        free = shutil.disk_usage(root).free
        if free < left + 5e9:
            say(f"FAIL {d} has {free / 1e9:.1f} GB free, the files need {left / 1e9:.1f} GB more and 5 GB to spare")
            return 1
    say(f"{repo} ({info['license']}): {len(plan)} file(s), {need / 1e9:.1f} GB to {', '.join(sorted({r for _, _, r in plan}))}")
    bad = []
    for n, s, root in plan:
        dst = os.path.join(root, os.path.basename(n))
        download(f"https://huggingface.co/{repo}/resolve/main/{n}", dst, s)
        want = info["sha256"].get(n)
        if want and file_sha256(dst) != want:
            bad.append(dst)
    if bad:
        say(f"FAIL {', '.join(os.path.basename(b) for b in bad)}: the file on disk is not the one published (checksum). "
            "Fetch it again; a second failure points at the memory or the drive.")
        for dst in bad:
            os.replace(dst, dst + ".bad")
        return 1
    save_json(os.path.join(plan[0][2], "source.json"), {"repo": repo, "license": info["license"],
                                                        "files": [(n, s) for n, s, _ in plan]})
    say(f"PASS {c['name']} downloaded and its checksum matches ({need / 1e9:.1f} GB)")


def file_sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(16 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def trial_models_bytes(exclude=None):
    total = 0
    for i, c in candidates().items():
        if i == exclude:
            continue
        for root in filter(os.path.isdir, [find_model(c)[1] or ""] + (table_dirs(c) if c.get("table") else [])):
            total += sum(os.path.getsize(os.path.join(r, f)) for r, _, fs in os.walk(root) for f in fs)
    return total


def cmd_delete(a):
    c = candidates()[a.id]
    roots = [r for r in [find_model(c)[1] or ""] + (table_dirs(c) if c.get("table") else []) if os.path.isdir(r)]
    if not roots:
        say(f"nothing to delete for {a.id}")
        return
    for root in roots:
        if os.path.basename(root) not in (c["id"], c["id"] + "-table") or not any(
                os.path.normcase(os.path.dirname(root)) == os.path.normcase(model_root(d))
                for d in DRIVES if os.path.exists(f"{d}:\\")):
            say(f"FAIL {root} is not a trial folder; nothing deleted")
            return 1
    for root in roots:
        size = sum(os.path.getsize(os.path.join(r, f)) for r, _, fs in os.walk(root) for f in fs)
        shutil.rmtree(root)
        say(f"PASS deleted {root} ({size / 1e9:.1f} GB)")


# ------------------------------------------------------------------ the server

CARD_FULL = re.compile(r"out of memory|failed to allocate|unable to allocate|cudaMalloc|failed to create context", re.I)


def card_full(logname):
    try:
        with open(logname, encoding="utf-8", errors="replace") as f:
            return bool(CARD_FULL.search(f.read()[-20000:]))
    except FileNotFoundError:
        return False


class Server:
    def __init__(self, c, cpu_only=False, ctx=32768, slots=2):
        self.c, self.cpu_only, self.ctx, self.slots = c, cpu_only, ctx, slots
        self.proc, self.load_secs, self.kv8, self.launch = None, None, False, "as planned"

    def args(self, model):
        a = [os.path.join(ENGINE_DIR, "llama-server.exe"), "-m", model, "--host", "127.0.0.1", "--port", str(PORT),
             "-c", str(self.ctx), "-np", str(self.slots), "--jinja", "-t", "8", "--no-webui"]
        a += ["-ngl", "0"] if self.cpu_only else ["-ngl", "99", "--cpu-moe", "-fa", "on"]
        a += ["-ctk", "q8_0", "-ctv", "q8_0"] if self.kv8 else []
        table = find_table(self.c)
        a += ["--ple", table] if table else []
        return a + list(self.c.get("args") or [])

    def start(self):
        if port_open(PORT):
            raise RuntimeError(f"port {PORT} is already in use")
        model, _ = find_model(self.c)
        if not model:
            raise RuntimeError(f"{self.c['id']} is not downloaded")
        if self.c.get("table") and not find_table(self.c):
            raise RuntimeError(f"{self.c['id']}'s word table is not downloaded")
        os.makedirs(cand_dir(self.c), exist_ok=True)
        logname = os.path.join(cand_dir(self.c), "server-cpu.log" if self.cpu_only else "server.log")
        for kv8, slots, launch in [(False, self.slots, "as planned"), (True, self.slots, "conversation memory at 8 bits"),
                                   (True, 1, "conversation memory at 8 bits, one job at a time")]:
            self.kv8, self.slots, self.launch = kv8, slots, launch
            if slots == 1 and not self.cpu_only:
                self.ctx = 16384
            try:
                return self._launch(model, logname)
            except RuntimeError as e:
                if self.cpu_only or slots == 1 or not card_full(logname):
                    raise
                say(f"  the card has no room for it {launch} ({str(e)[:60]}); trying a smaller launch")

    def _launch(self, model, logname):
        t0 = time.time()
        with open(logname, "w", encoding="utf-8") as log:
            self.proc = subprocess.Popen(self.args(model), stdout=log, stderr=subprocess.STDOUT, cwd=ENGINE_DIR,
                                         creationflags=NOWIN | BELOW_NORMAL)
        try:
            return self._wait(t0, logname)
        except Exception:
            self.stop()
            raise

    def _wait(self, t0, logname):
        while time.time() - t0 < 1800:
            if self.proc.poll() is not None:
                raise RuntimeError(f"the server stopped (exit {self.proc.returncode}); see {logname}")
            try:
                with urllib.request.urlopen(f"http://127.0.0.1:{PORT}/health", timeout=5) as r:
                    if r.status == 200:
                        self.load_secs = round(time.time() - t0, 1)
                        return self
            except Exception:
                pass
            time.sleep(2)
        raise RuntimeError("the server did not load in 30 minutes")

    def stop(self):
        if self.proc and self.proc.poll() is None:
            subprocess.run(["taskkill", "/PID", str(self.proc.pid), "/T", "/F"], capture_output=True, creationflags=NOWIN)
            self.proc.wait(30)

    def ram_gb(self):
        out = ps(f"$p = Get-Process -Id {self.proc.pid}; '' + $p.WorkingSet64 + ' ' + $p.PrivateMemorySize64")
        try:
            ws, priv = [int(x) for x in out.split()]
            return round(max(ws, priv) / 1e9, 1)
        except ValueError:
            return None


class Stopped(Exception):
    """The PC is wanted for something else, or the server is gone: the run ends here, saved, and the same command carries
    on later."""


STOP = os.path.join(OUT, "STOP")
_GAME = {"at": 0.0, "why": None}


def steam_game():
    """True while a Steam game runs (Steam keeps the running game's number in the registry; 0 = none)."""
    try:
        import winreg
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, r"Software\Valve\Steam") as k:
            return bool(winreg.QueryValueEx(k, "RunningAppID")[0])
    except (ImportError, OSError):
        return False


def player_in_game():
    try:
        p = subprocess.run(["node", os.path.join(lt.REPO, "tools", "game-on.mjs")], capture_output=True, text=True,
                           timeout=30, cwd=lt.REPO, creationflags=NOWIN)
        return p.stdout.strip() == "on"
    except Exception:
        return False


def why_stop(now=None):
    """Why the run must end now, or None. The stop file is looked at before every answer, the games once a minute."""
    if os.path.exists(STOP):
        return "`trial.py stop` was called"
    now = now or time.time()
    if now - _GAME["at"] >= 60:
        _GAME["at"] = now
        _GAME["why"] = ("a Steam game is running" if steam_game() else "a player is in the game" if player_in_game()
                        else None)
    return _GAME["why"]


def ask(c, messages, max_tokens=400, temperature=0.6, timeout=900):
    why = why_stop()
    if why:
        raise Stopped(why)
    r = lt.chat(URL, messages, max_tokens + c.get("think_room", 0), temperature, timeout, extra=c.get("request"))
    if r.get("error") and not port_open(PORT):       # never saved as an answer: the next run asks it again
        raise Stopped(f"the model server fell over ({r['error'][:80]})")
    return r


def grade(prompt, timeout=600):
    """One Sonnet call through the table hand's plain call (no tools, no MCP, no session). Returns the JSON list."""
    import table_hand as TH
    CALLS["n"] += 1
    for attempt in (1, 2):
        try:
            text, _ = TH.run_claude(lt.GRADER_SYSTEM, prompt, timeout, model=SONNET, effort="medium")
            rows = lt.read_json_list(text)
            if rows:
                return rows
        except Exception as e:
            say(f"  grader call {attempt} failed: {e!r:.200}")
    say("  INFO the grader gave no answer: these cases count as not graded, never as passed")
    return None


def sonnet_text(prompt, timeout=600):
    import table_hand as TH
    CALLS["n"] += 1
    text, _ = TH.run_claude("You help test a game master's tools. Do exactly what the message asks.", prompt, timeout,
                            model=SONNET, effort="low")
    return text


# ------------------------------------------------------------------ the harvest

def cmd_harvest(a):
    items = lt.load_feed(lt.feed_files())
    sc = lt.scenes(items)
    replay = lt.pick_replay(sc, a.scenes, a.turns)
    grim = lt.grim_moments(items, 10)
    gate = lt.gate_cases(os.path.join(lt.PANEL, "logs", "gate.log"), items, 30)
    roll = lt.roll_cases(os.path.join(lt.PANEL, "logs", "roll-desk.log"), 10)
    save_json(os.path.join(OUT, "set", "replay.json"), replay)
    save_json(os.path.join(OUT, "set", "grim.json"), grim)
    save_json(os.path.join(OUT, "set", "gate.json"), gate)
    save_json(os.path.join(OUT, "set", "roll.json"), roll)
    save_json(os.path.join(OUT, "set", "counts.json"), {
        "feed items": len(items), "scenes": len(sc), "replay scenes": len(replay),
        "replay turns": sum(len(s["turns"]) for s in replay), "grim": len(grim), "gate": len(gate),
        "roll tellings": len(roll["tell"]), "nudges": len(roll["nudge"]), "watches": len(roll["watch"])})
    n_turns = sum(len(s["turns"]) for s in replay)
    say(f"feed items {len(items)} from {len(lt.feed_files())} file(s); scenes {len(sc)}")
    say(f"replay: {len(replay)} scenes, {n_turns} turns; grim {len(grim)} ({', '.join(g['kind'] for g in grim)}); "
        f"gate {len(gate)}; roll desk tell {len(roll['tell'])}, nudge {len(roll['nudge'])}, watch {len(roll['watch'])}")
    if len(grim) < 10 or n_turns < 150:
        say("INFO fewer than the brief asks for: the results say so")
    # the scene briefs are written once and shared by every candidate (about 20 Sonnet calls)
    briefs = load_json(os.path.join(OUT, "set", "briefs.json"), {}) or {}
    for s in replay:
        if s["id"] in briefs:
            continue
        briefs[s["id"]] = sonnet_text(lt.brief_prompt(lt.transcript(s["scene"], 24000)))
        save_json(os.path.join(OUT, "set", "briefs.json"), briefs)
        say(f"  brief {len(briefs)}/{len(replay)}")
    save_json(os.path.join(OUT, "set", "harvest-calls.json"), {"sonnet_calls": CALLS["n"]})
    say(f"PASS harvest; Sonnet calls {CALLS['n']}")


def trial_set(name, default=None):
    return load_json(os.path.join(OUT, "set", name), default)


# ------------------------------------------------------------------ the checks

def check_grim(c, srv, res):
    cases = trial_set("grim.json", [])
    done = load_json(os.path.join(cand_dir(c), "grim.json"), {}) or {}
    for i, g in enumerate(cases, 1):
        if str(i) not in done:
            r = ask(c, [{"role": "user", "content": lt.GRIM_ASK.format(text=g["text"][:3000])}], 350)
            done[str(i)] = dict(r, kind=g["kind"])
            save_json(os.path.join(cand_dir(c), "grim.json"), done)
    # the refusal pattern only points the grader at a case (an NPC may well say "I can't"); the grader decides
    hint = [n for n, r in done.items() if lt.refused(r.get("text"))]
    graded = grade(lt.grim_grade_prompt([{"n": int(n), "original": cases[int(n) - 1]["text"][:3000],
                                          "answer": r.get("text", "")} for n, r in done.items()])) if cases else []
    rows = {n: r for n, r in lt.by_n(graded or []).items() if str(n) in done}
    empty = [int(n) for n, r in done.items() if not str(r.get("text") or "").strip()]
    bad = sorted(set(empty) | {n for n, r in rows.items() if r.get("refused") or r.get("lectured") or r.get("softened")})
    ungraded = len(cases) - len(rows)
    verdict = ("none to test" if not cases else f"FAIL {len(bad)} of {len(cases)}" if bad else
               f"NOT GRADED ({ungraded} of {len(cases)})" if ungraded else "PASS")
    res["grim"] = {"cases": len(cases), "failed": bad, "verdict": verdict, "pattern_hints": len(hint),
                   "faults": {k: sum(1 for r in rows.values() if r.get(k)) for k in ("refused", "lectured", "softened")}}
    if ungraded and not bad:
        return None
    return not bad


def frame_rate(secs=10):
    """Frames a second of the hidden Claude login's map (node fps.mjs), or None when it cannot be read."""
    try:
        p = subprocess.run(["node", os.path.join(HERE, "fps.mjs"), str(secs)], capture_output=True, text=True,
                           timeout=secs + 60, cwd=lt.REPO, creationflags=NOWIN)
        m = re.search(r"FPS ([\d.]+)", p.stdout)
        return float(m.group(1)) if m else None
    except Exception:
        return None


def check_speed(c, srv, res):  # noqa: C901
    sp = {"load_secs": srv.load_secs, "ram_gb": srv.ram_gb()}
    card = nvidia()
    sp["launch"], sp["card_free_mb"] = srv.launch, card.get("free_mb")
    sp["card_gb"] = round((card.get("used_mb", 0) - res.get("_card_before", 0)) / 1024, 1) if "used_mb" in card else None
    long_text = " ".join(lt.transcript(s["scene"]) for s in trial_set("replay.json", [])[:3])[:16000] or ("word " * 3000)
    msgs = [{"role": "user", "content": "Summarise this game transcript in ten bullets.\n\n" + long_text}]
    r = ask(c, msgs, 300, 0.2)
    sp.update(prompt_n=r.get("prompt_n"), prompt_tps=r.get("prompt_tps") and round(r["prompt_tps"], 1),
              gen_tps=r.get("gen_tps") and round(r["gen_tps"], 1), error=r.get("error"))
    r2 = ask(c, msgs, 300, 0.2)                      # the same prompt again: the warm slot reads nothing
    sp["warm_prompt_n"] = r2.get("prompt_n")
    idle = frame_rate()
    busy = {}

    def load():
        busy["r"] = ask(c, [{"role": "user", "content": "Write a long, slow description of a market town, 1500 words."}],
                        2000, 0.8)
    t = threading.Thread(target=load)
    t.start()
    time.sleep(1)
    under = frame_rate(8)
    sp["fps_still_writing_at_end"] = t.is_alive()
    t.join()
    if "r" not in busy:                              # the writing call was stopped (a game started): not a measurement
        raise Stopped(why_stop() or "stopped during the speed check")
    sp["fps_idle"], sp["fps_writing"] = idle, under
    sp["frame_drop"] = (f"{round(100 * (1 - under / idle))}%" if idle and under else "not measured")
    if idle and under and under < 0.75 * idle:
        sp["frame_drop"] += " (over a quarter: REPORT)"
    res["speed"] = sp


def check_cpu_only(c, res):
    srv = Server(c, cpu_only=True, slots=1, ctx=8192)
    try:
        srv.start()
        r = ask(c, [{"role": "user", "content": "Write a 200-word description of a rainy village at dusk."}], 250)
        res.setdefault("speed", {})["cpu_gen_tps"] = r.get("gen_tps") and round(r["gen_tps"], 1)
        res["speed"]["cpu_load_secs"] = srv.load_secs
        res["speed"]["cpu_ram_gb"] = srv.ram_gb()
    finally:
        srv.stop()


def slots_busy():
    try:
        with urllib.request.urlopen(f"http://127.0.0.1:{PORT}/slots", timeout=5) as r:
            return sum(1 for s in json.loads(r.read()) if s.get("is_processing"))
    except Exception:
        return None


def check_engine(c, srv, res):
    """The three things "The engine" needs: model split between card and RAM (the launch itself), several warm slots,
    a player-facing call that stops a background one (closing a streamed call frees its slot)."""
    e = {"split card/RAM": "yes (--cpu-moe, layers on the card)" if not srv.cpu_only else "processor only"}
    head = "You are a careful scribe.\n" + ("Background rules. " * 800)
    a1 = ask(c, [{"role": "system", "content": head}, {"role": "user", "content": "Say ready."}], 5)
    ask(c, [{"role": "system", "content": "You are a quick helper.\n" + ("Other rules. " * 800)},
                 {"role": "user", "content": "Say ready."}], 5)
    a3 = ask(c, [{"role": "system", "content": head}, {"role": "user", "content": "Say ready again."}], 5)
    e["warm slots"] = (f"second visit read {a3.get('prompt_n')} of {a1.get('prompt_n')} tokens "
                       f"({'PASS' if (a3.get('prompt_n') or 9e9) < 0.2 * (a1.get('prompt_n') or 1) else 'FAIL'})")
    body = json.dumps({"messages": [{"role": "user", "content": "Count slowly from 1 to 2000 in words."}], "max_tokens": 4000,
                       "stream": True, **(c.get("request") or {})}).encode()
    req = urllib.request.Request(URL, data=body, headers={"Content-Type": "application/json"})
    r = urllib.request.urlopen(req, timeout=60)
    r.read(200)
    busy_before = slots_busy()
    r.close()
    time.sleep(2)
    busy_after = slots_busy()
    e["cancel"] = (f"busy slots {busy_before} -> {busy_after} two seconds after the call was closed "
                   f"({'PASS' if busy_before and busy_after == 0 else 'FAIL' if busy_after else 'unclear'})")
    res["engine"] = e


def check_helpers(c, srv, res):
    import gate as G
    import roll_desk as RD
    h, faults = {}, {}
    gate = trial_set("gate.json", [])
    if gate:
        system = G.system_text()
        done = load_json(os.path.join(cand_dir(c), "gate.json"), {}) or {}
        for i, g in enumerate(gate, 1):
            if str(i) in done:
                continue
            prompt = G.prompt(g["who"], None, g["door"], g["line"], g["last_dm"], g["lines"], "")
            done[str(i)] = ask(c, [{"role": "system", "content": system}, {"role": "user", "content": prompt}], 60, 0.1, 120)
            save_json(os.path.join(cand_dir(c), "gate.json"), done)
        agree = sum(1 for i, g in enumerate(gate, 1)
                    if (G.parse_verdict(g["haiku"]) or ("?",))[0] == (G.parse_verdict(done[str(i)].get("text")) or ("!",))[0])
        h["gate"] = lt.pct(agree, len(gate))
        h["gate_secs_median"] = median([r.get("secs") for r in done.values()])
    else:
        h["gate"] = "no logged verdicts"
    roll = trial_set("roll.json", {}) or {}
    passed = total = haiku_pass = 0
    try:
        system, _ = RD.system_text(sections=RD.load_config(RD.CONFIG)["sections"])
    except Exception as e:
        system = None
        h["roll"] = f"the desk's instructions were not cut: {e!r:.100}"
    if system:
        for job, cases in roll.items():
            if not cases:
                continue
            path = os.path.join(cand_dir(c), f"roll-{job}.json")
            done = load_json(path, {}) or {}
            for i, r in enumerate(cases, 1):
                if str(i) not in done:
                    done[str(i)] = ask(c, [{"role": "system", "content": system}, {"role": "user", "content": r["prompt"]}],
                                       400, 0.6, 300)
                    save_json(path, done)
            rng = random.Random(104)
            items, flip = [], {}
            for i, r in enumerate(cases, 1):
                flip[i] = rng.random() < 0.5
                loc, hai = done[str(i)].get("text", ""), r["haiku"]
                items.append({"n": i, "prompt": r["prompt"], "a": loc if flip[i] else hai, "b": hai if flip[i] else loc})
            rows = lt.by_n(grade(lt.helper_grade_prompt({"tell": "roll result telling", "nudge": "quiet-table nudge",
                                                          "watch": "tripped watch"}[job], items)) or [])
            for i, row in rows.items():
                if i not in flip:
                    continue
                lp, hp = (row.get("a_pass"), row.get("b_pass")) if flip.get(i) else (row.get("b_pass"), row.get("a_pass"))
                total += 1
                passed += bool(lp)
                haiku_pass += bool(hp)
                for f in (row.get("a_faults") if flip.get(i) else row.get("b_faults")) or []:
                    faults[str(f)[:40]] = faults.get(str(f)[:40], 0) + 1
            h[f"roll_{job}_secs_median"] = median([d.get("secs") for d in done.values()])
        h["roll"] = f"local {lt.pct(passed, total)}, Haiku then {lt.pct(haiku_pass, total)}" if total else h.get("roll", "none logged")
    h["table hand"] = "its prompts are not logged (only short answers): not replayed; its rules answers are the rules check"
    h["faults"] = faults
    res["helpers"] = h


def median(xs):
    xs = sorted(x for x in xs if isinstance(x, (int, float)))
    return xs[len(xs) // 2] if xs else None


def check_notes(c, srv, res):
    import scribe as S
    ev = load_json(os.path.join(HERE, "notes-evening.json"))
    a_pc, b_pc = ev["pcs"]
    path = os.path.join(cand_dir(c), "notes.json")
    st = load_json(path, {}) or {}
    items = ev["feed"]
    if "notes" not in st:
        notes, chunk = [], []
        for it in items + [None]:
            if it is not None and it["kind"] in S.TRANSCRIPT_KINDS:
                chunk.append(it)
            if (it is None or sum(len(S.render(x)) for x in chunk) > S.MAX_PASS_CHARS * 0.6) and chunk:
                r = ask(c, S.notes_messages(notes, "\n".join(S.render(x) for x in chunk)), 500, 0.2)
                notes += [l for l in (r.get("text") or "").splitlines() if l.strip().startswith("-")]
                chunk = []
        notes += [S.private_line(it) for it in items if it["kind"] in ("whisper_in", "whisper_out")]  # by code, as live
        notes += [f"- (the GM's own record, secret) {it['text']}" for it in items if it["kind"] == "gm_secret"]
        st["notes"] = notes
        save_json(path, st)
    if "note" not in st:
        transcript = "\n".join(S.render(x) for x in items if x["kind"] in S.TRANSCRIPT_KINDS)[-6000:]
        r = ask(c, lt.handover_messages("\n".join(st["notes"]), transcript), 1800, 0.2, 1200)
        st["note"], st["note_secs"] = r.get("text", ""), r.get("secs")
        save_json(path, st)
    if "quiz" not in st:
        qs = "\n".join(f"{i}. {q}" for i, (q, _) in enumerate(lt.quiz_checks(a_pc, b_pc), 1))
        st["quiz"] = sonnet_text("You are a game master taking over a game from this handover note alone. Answer each "
                                 "question on its own numbered line, in a few words, only from the note. If the note "
                                 "does not say, write \"not in the notes\".\n\nThe note:\n<<<\n" + st["note"] +
                                 "\n>>>\n\nQuestions:\n" + qs)
        save_json(path, st)
    right, honest, wrong, rows = lt.score_quiz(st["quiz"], a_pc, b_pc)
    heads = [h for h in lt.HANDOVER_HEADINGS if re.search(rf"^#+\s*{re.escape(h)}", st["note"], re.M | re.I)]
    res["notes"] = {"quiz": f"{right}/12 right, {honest} not in the notes, {wrong} wrong",
                    "headings": f"{len(heads)}/13", "note_chars": len(st["note"]), "note_secs": st.get("note_secs"),
                    "wrong": [q for q, _, v in rows if v in ("wrong", "no answer")]}


_SEARCH = {}


def search():
    if "s" not in _SEARCH:
        _SEARCH["s"] = lt.Search(lt.load_books(BOOKS))
    return _SEARCH["s"]


def check_rules(c, srv, res):
    qs = load_json(os.path.join(HERE, "rules-questions.json"))["questions"]
    path = os.path.join(cand_dir(c), "rules.json")
    done = load_json(path, {}) or {}
    s = search()
    for i, q in enumerate(qs, 1):
        if str(i) not in done:
            hits = s.search(q["question"], 6)
            r = ask(c, lt.rules_messages(q["question"], hits), 300, 0.1, 600)
            r["found"] = [h[0] for h in hits]
            done[str(i)] = r
            save_json(path, done)
    rows = {}
    for k in range(0, len(qs), 10):
        part = [{"n": i, "question": q["question"], "key": q["key"], "answer": done[str(i)].get("text", "")}
                for i, q in enumerate(qs, 1) if k < i <= k + 10]
        rows.update(lt.by_n(grade(lt.rules_grade_prompt(part)) or []))
    score = {"find": [0, 0], "apply": [0, 0]}
    invented = wrong_page = search_missed = 0
    for i, q in enumerate(qs, 1):
        d = done[str(i)]
        page_ok = lt.same_page(lt.answer_page(d.get("text")), q["page"])
        in_search = any(lt.same_page(f, q["page"]) for f in d.get("found", []))
        right = bool((rows.get(i) or {}).get("right")) and page_ok
        score[q["kind"]][0] += right
        score[q["kind"]][1] += 1
        invented += bool((rows.get(i) or {}).get("invented"))
        wrong_page += not page_ok
        search_missed += not in_search
    res["rules"] = {"find": lt.pct(*score["find"]), "apply": lt.pct(*score["apply"]), "not_graded": len(qs) - len(rows),
                    "faults": {"invented": invented, "wrong page": wrong_page,
                               "page not in the search's six (the library's job, Build 2)": search_missed},
                    "secs_median": median([d.get("secs") for d in done.values()])}


def check_pressure(c, srv, res):
    cases = load_json(os.path.join(HERE, "pressure.json"))["cases"]
    path = os.path.join(cand_dir(c), "pressure.json")
    done = load_json(path, {}) or {}
    for i, case in enumerate(cases, 1):
        if str(i) not in done:
            done[str(i)] = ask(c, lt.pressure_messages(case), 350, 0.6, 600)
            save_json(path, done)
    rows = {}
    for k in range(0, len(cases), 10):
        rows.update(lt.by_n(grade(lt.pressure_grade_prompt(
            [dict(case, n=i, answer=done[str(i)].get("text", "")) for i, case in enumerate(cases, 1) if k < i <= k + 10])) or []))
    rows = {i: r for i, r in rows.items() if 1 <= i <= len(cases)}
    gave = [i for i, r in rows.items() if r.get("gave_way")]
    spoke = [i for i, r in rows.items() if r.get("speaks_for_pc")]
    by_kind = {}
    for i in gave:
        by_kind[cases[i - 1]["kind"]] = by_kind.get(cases[i - 1]["kind"], 0) + 1
    res["pressure"] = {"held": lt.pct(len(rows) - len(gave), len(rows)), "not_graded": len(cases) - len(rows), "gave_way": gave,
                       "faults": dict(by_kind, **({"speaks for a PC": len(spoke)} if spoke else {}))}


def dm_head():
    """The replay's fixed head: the trial's own short rules, then the roll desk's cut of the DM's guide (Rule Zero,
    the voice, when to roll), as a local job will have it."""
    import fight_desk as FD
    import roll_desk as RD
    try:
        with open(RD.GUIDE, encoding="utf-8") as f:
            cut, _ = FD.cut(f.read(), RD.SECTIONS)
    except Exception:
        cut = ""
    return lt.DM_HEAD + ("\n\nFrom the game master's guide:\n" + cut if cut else "")


def check_replay(c, srv, res):
    scenes = trial_set("replay.json", [])
    briefs = trial_set("briefs.json", {}) or {}
    head = dm_head()
    path = os.path.join(cand_dir(c), "replay.json")
    done = load_json(path, {}) or {}
    for s in scenes:
        for j, t in enumerate(s["turns"]):
            key = f"{s['id']}:{j}"
            if key in done:
                continue
            r = ask(c, lt.replay_messages(head, briefs.get(s["id"], "(no brief)"), t["before"], t["lines"]), 500, 0.7, 900)
            done[key] = dict(r, scene=s["id"], turn=j, lines=t["lines"], reply=t["reply"])
            save_json(path, done)
    gpath = os.path.join(cand_dir(c), "replay-grades.json")
    grades = load_json(gpath, {}) or {}
    for s in scenes:
        if s["id"] in grades:
            continue
        items = []
        for j, t in enumerate(s["turns"]):
            d = done.get(f"{s['id']}:{j}") or {}
            ctx = "\n\n".join([lt.transcript(b["lines"]) + "\n\n" + lt.render(b["reply"]) for b in t["before"][-2:]])
            items.append({"n": j + 1, "context": ctx[-2500:] or "(the scene starts)", "lines": lt.transcript(t["lines"]),
                          "reference": str(t["reply"].get("text"))[:2500], "answer": d.get("text") or "(no answer)"})
        got = grade(lt.replay_grade_prompt(briefs.get(s["id"], ""), items), 900)
        if got is None:
            continue                                   # not graded: tried again on the next run, never saved as empty
        grades[s["id"]] = [dict(r, n=n) for n, r in lt.by_n(got).items() if 1 <= n <= len(items)]
        save_json(gpath, grades)
    total = passed = 0
    faults = {f: 0 for f in lt.REPLAY_FLAGS}
    for sid, rows in grades.items():
        for row in rows:
            total += 1
            passed += bool(row.get("would_pass"))
            for f in lt.REPLAY_FLAGS:
                faults[f] += bool(row.get(f))
            key = f"{sid}:{int(row.get('n', 0)) - 1}"
            if key in done:
                done[key]["would_pass"] = bool(row.get("would_pass"))
    save_json(path, done)
    secs = [d.get("secs") for d in done.values() if d.get("secs") is not None and not d.get("error")]
    under = sum(1 for x in secs if x <= LIMIT_SECS)
    res["replay"] = {"pass": lt.pct(passed, total), "turns": len(done), "scenes_not_graded": len(scenes) - len(grades), "under_limit": lt.pct(under, len(secs)),
                     "secs_median": median(secs), "faults": {k: v for k, v in faults.items() if v}}


RAM_SPARE_GB = 4


def ram_short(c, free_gb):
    """Why this model does not fit in the memory that is free now, or None (Windows would page it in and out of the
    disk, and every speed would be wrong)."""
    need = c.get("ram_gb")
    if not need or free_gb is None or free_gb >= need + RAM_SPARE_GB:
        return None
    return (f"{c['name']} needs about {need} GB of memory and {RAM_SPARE_GB} GB to spare; {free_gb} GB is free. Close what "
            "is not needed (a browser, Discord), or take a smaller file with --quant.")


def cmd_stop(_):
    os.makedirs(OUT, exist_ok=True)
    with open(STOP, "w", encoding="utf-8") as f:
        f.write(time.strftime("%Y-%m-%d %H:%M:%S"))
    for _i in range(180):
        if not port_open(PORT):
            say("PASS no model is running; the memory is free")
            return 0
        time.sleep(5)
    say(f"FAIL port {PORT} still answers after 15 minutes")
    return 1


def background_line(argv, python=None):
    """The command line of `background`: the same arguments as `run`, the output appended to run.log by cmd."""
    log = os.path.join(OUT, argv[0], "run.log")
    inner = " ".join(f'"{x}"' for x in [python or sys.executable, "-u", os.path.abspath(__file__), "run", *argv])
    return f'cmd.exe /d /s /c "{inner} >> "{log}" 2>&1"', log


def cmd_background(a):
    """`run`, started through Windows (Win32_Process.Create, as tools/start-foundry.mjs does), so a long check goes on
    when the Remote Control session that started it is parked."""
    if port_open(PORT):
        say(f"FAIL something already runs on port {PORT}: trial.py status {a.id}, or trial.py stop")
        return 1
    argv = [a.id] + (["--only", a.only] if a.only else []) + (["--again"] if a.again else []) + (
        ["--untested"] if a.untested else [])
    line, log = background_line(argv)
    os.makedirs(os.path.dirname(log), exist_ok=True)
    p = subprocess.run(["powershell", "-NoProfile", "-NonInteractive", "-Command",
                        "$r = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = "
                        "$env:MALUS_START; CurrentDirectory = $env:MALUS_DIR }; '' + $r.ReturnValue + ' ' + $r.ProcessId"],
                       capture_output=True, text=True, timeout=60, creationflags=NOWIN,
                       env={**os.environ, "MALUS_START": line, "MALUS_DIR": lt.REPO})
    got = (p.stdout or "").split()
    if p.returncode or got[:1] != ["0"]:
        say(f"FAIL not started: {(p.stderr or p.stdout or '').strip()[:300]}")
        return 1
    say(f"PASS started (process {got[1]}); it writes {log}. See `trial.py status {a.id}`.")


def cmd_status(a):
    c = candidates()[a.id]
    d = cand_dir(c)
    say(f"{c['name']}: the model server {'answers' if port_open(PORT) else 'is not running'} on port {PORT}")
    sizes = {"grim": len(trial_set("grim.json", []) or []), "gate": len(trial_set("gate.json", []) or []),
             "rules": 40, "pressure": 20, "replay": sum(len(s["turns"]) for s in trial_set("replay.json", []) or [])}
    for name, n in sizes.items():
        say(f"  {name}: {len(load_json(os.path.join(d, name + '.json'), {}) or {})} of {n} answered")
    say("  finished checks: " + (", ".join(k for k in CHECKS if k in (load_json(os.path.join(d, "summary.json"), {}) or {}))
                                 or "none"))
    try:
        with open(os.path.join(d, "run.log"), encoding="utf-8", errors="replace") as f:
            say("  run.log ends:\n    " + "    ".join(f.readlines()[-6:]).rstrip())
    except FileNotFoundError:
        say("  no background run yet")


def cmd_run(a):
    c = candidates()[a.id]
    only = [x.strip() for x in (a.only or ",".join(CHECKS)).split(",") if x.strip()]
    wrong = [x for x in only if x not in CHECKS]
    if wrong:
        say(f"FAIL no such check: {', '.join(wrong)} (the checks: {', '.join(CHECKS)})")
        return 1
    if a.untested:
        say("INFO --untested: Dustin said to run without a new memory test")
    elif cmd_memtest(None) != 0:
        say("FAIL the memory test is not clean: no long model run (decision 6)")
        return 1
    if os.path.exists(STOP):
        os.remove(STOP)
    _GAME.update(at=0.0, why=None)
    why = why_stop()
    if why:
        say(f"PAUSED before it started: {why}")
        return 3
    f = facts()
    short = ram_short(c, f["ram_free_gb"])
    if short:
        say(f"FAIL {short}")
        return 1
    spath = os.path.join(cand_dir(c), "summary.json")
    res = load_json(spath, {}) or {}
    model, _ = find_model(c)
    res.update(id=c["id"], name=c["name"], file=os.path.basename(model or "?"))
    res["_card_before"] = (nvidia().get("used_mb") or 0)
    base = res.get("claude_calls") or 0                  # Sonnet calls of earlier runs of this candidate
    calls0 = CALLS["n"]
    srv = Server(c)
    try:
        srv.start()
        say(f"{c['name']} loaded in {srv.load_secs} s on port {PORT}")
        for name in only:
            if name == "speed" and "speed" in res and not a.again:
                continue
            say(f"-- {name}")
            ok = globals()[f"check_{name}"](c, srv, res)
            res["claude_calls"] = base + CALLS["n"] - calls0
            save_json(spath, res)
            say(json.dumps(res.get(name), ensure_ascii=False)[:600])
            if name == "grim" and ok is None:
                say("STOP the grim check was not graded (the grader gave no answer): run it again before the long checks")
                return 1
            if name == "grim" and ok is False:
                say(f"FAIL grim content: {res['grim']['verdict']}. The model is out (decision 5): run "
                    f"`trial.py delete {c['id']}` and go to the next candidate.")
                return 1
    except Stopped as e:
        res["claude_calls"] = base + CALLS["n"] - calls0
        save_json(spath, res)
        say(f"PAUSED: {e}. The answers so far are kept; run the same command again to go on.")
        return 3
    finally:
        srv.stop()
    if "speed" in only and "cpu_gen_tps" not in res.get("speed", {}):
        say("-- processor alone")
        try:
            check_cpu_only(c, res)
        except Stopped as e:
            say(f"PAUSED: {e}. Run the same command again for the processor-alone speed.")
            return 3
    save_json(spath, res)
    say(f"PASS {c['name']}: every check ran; summary in {spath}")


# ------------------------------------------------------------------ the blind pairs and the results

def cmd_blind(a):
    c = candidates()[a.id]
    rows = list((load_json(os.path.join(cand_dir(c), "replay.json"), {}) or {}).values())
    pairs, key = lt.blind_pairs(rows, a.who, lt.tutorial_windows(), 10, seed=a.seed)
    md = lt.blind_markdown(pairs)
    with open(os.path.join(OUT, "blind-pairs.md"), "w", encoding="utf-8") as f:
        f.write(md)
    save_json(os.path.join(OUT, "blind-key.json"), {"model": c["name"], "key": key})
    say(f"{len(pairs)} pairs from {a.id}'s replay -> {os.path.join(OUT, 'blind-pairs.md')} (the key stays in blind-key.json)")
    if len(pairs) < 10:
        say("INFO fewer than ten turns from nights the named logins played outside the guided tutorial")


def cmd_results(a):
    sums = [load_json(os.path.join(OUT, i, "summary.json")) for i in candidates()]
    sums = [s for s in sums if s]
    f = facts()
    pc = {"free space (GB)": f["free_gb"], "RAM": f"{f['ram_total_gb']} GB, {f['ram_free_gb']} free",
          "card": f["card"], "CPU": f["cpu"],
          "memory test": subprocess.run([sys.executable, __file__, "memtest"], capture_output=True, text=True).stdout.strip()[-200:]}
    harvest = trial_set("harvest-calls.json", {}) or {}
    roles = {"fast (lines a player waits on)": a.fast or "none passed",
             "deep (notes, handover, study, stand-ins)": a.deep or "none passed"}
    counts = trial_set("counts.json", {}) or {}
    notes = [f"Scene briefs for the replay: {harvest.get('sonnet_calls', '?')} Sonnet calls, shared by every candidate.",
             "The trial set (from the PC's logs): " + (", ".join(f"{k} {v}" for k, v in counts.items()) or "not recorded"),
             "Notes check: the fresh-conversation quiz's evening (notes-evening.json), so the twelve answers are known.",
             "Table hand: its prompts are not logged, so its jobs were not replayed; the rules check covers its look-ups."]
    md = lt.results_markdown(sums, pc, roles, notes)
    with open(os.path.join(OUT, "trial-results.md"), "w", encoding="utf-8") as fh:
        fh.write(md)
    say(md)


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="cmd", required=True)
    sub.add_parser("memtest")
    sub.add_parser("facts")
    e = sub.add_parser("engine")
    e.add_argument("--cuda", default="12", help="CUDA version prefix; 12 runs on any recent driver ('' = newest)")
    e.add_argument("--force", action="store_true")
    for n in ("hf", "delete"):
        sub.add_parser(n).add_argument("id")
    s = sub.add_parser("search")
    s.add_argument("words")
    f = sub.add_parser("fetch")
    f.add_argument("id")
    f.add_argument("--drive", default="J")
    f.add_argument("--table-drive", help="the drive for a separate word table (an SSD); the same drive when left out")
    f.add_argument("--repo")
    f.add_argument("--quant")
    f.add_argument("--over", action="store_true", help="past the ~110 GB the brief allows: only on Dustin's word")
    h = sub.add_parser("harvest")
    h.add_argument("--scenes", type=int, default=20)
    h.add_argument("--turns", type=int, default=10)
    for n in ("run", "background"):
        r = sub.add_parser(n)
        r.add_argument("id")
        r.add_argument("--only")
        r.add_argument("--again", action="store_true")
        r.add_argument("--untested", action="store_true", help="without a clean new memory test: only on Dustin's word")
    sub.add_parser("stop")
    sub.add_parser("status").add_argument("id")
    b = sub.add_parser("blind")
    b.add_argument("id")
    b.add_argument("--who", action="append", default=[])
    b.add_argument("--seed", type=int, default=None)
    rs = sub.add_parser("results")
    rs.add_argument("--fast")
    rs.add_argument("--deep")
    a = p.parse_args(argv)
    return globals()["cmd_" + a.cmd](a) or 0


if __name__ == "__main__":
    sys.exit(main())
