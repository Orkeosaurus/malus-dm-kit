"""Check Malus: the pre-session check (2026-11-18).

  pythonw check_malus.py --open              check everything, open the report page (Start Malus does this)
  pythonw check_malus.py --open-if-problems  open the page only if something is red at the end
  python  check_malus.py --once --no-voice   one pass, no spoken test line (for tests)

It only looks and reports, in plain words, with the fix for each problem. It changes nothing:
no restarts, no logins, no fixes. Its only writes are logs\\check-report.html, logs\\check-last.json
and the one spoken test line. While something is still starting up (Foundry, the GM login) it
looks again every few seconds for up to three minutes, then writes the final page.
Settings: check-config.json. Works even when the DM bridge is down (that is one of the findings).
The page's first row is the MAGI board (spec #112): Melchior 1, Balthasar 2 and Casper 3, each ready, off, standing in
or in trouble, read off the rows under it, which carry their mind's name in front. Both are the page's only:
check-last.json (which the DM reads at a session's start) keeps the rows as they were, with no mind in them.
"""
import datetime
import glob
import html
import json
import os
import re
import shutil
import subprocess
import sys
import time
import urllib.request

import dm_stopped as DS

HERE = os.path.dirname(os.path.abspath(__file__))
DM_DIR = os.path.dirname(HERE)
CONFIG = os.path.join(HERE, "check-config.json")
REPORT = os.path.join(HERE, "logs", "check-report.html")
LAST = os.path.join(HERE, "logs", "check-last.json")
NOWIN = 0x08000000 if os.name == "nt" else 0
STATES = ("ok", "warn", "fail", "wait", "info")


def load_config(path=CONFIG):
    with open(path, encoding="utf-8-sig") as f:
        c = json.load(f)
    for k in ("foundry_data", "backups"):
        c[k] = os.path.expandvars(c[k])
    return c


def cap(s):
    return s[:1].upper() + s[1:]


def clip(text, n):
    """text cut to about n characters at a word, with "..." (never mid-word, never on an open quote or a comma)."""
    text = str(text)
    if len(text) <= n:
        return text
    cut = text[:n + 1].rsplit(" ", 1)[0] if " " in text[:n + 1] else text[:n]
    return cut.rstrip(" ,;:(\"'") + "..."


def result(cid, name, state, detail, fix=""):
    assert state in STATES
    return {"id": cid, "name": name, "state": state, "detail": detail, "fix": fix}


def get_json(url, timeout=5):
    with urllib.request.urlopen(url, timeout=timeout) as r:
        return json.loads(r.read().decode("utf-8"))


def ago(seconds):
    if seconds is None:
        return "never"
    s = int(seconds)
    if s < 90:
        return f"{s} seconds ago"
    if s < 5400:
        return f"{s // 60} minutes ago"
    return f"{s / 3600:.1f} hours ago"


# ---------- the checks; each returns one result ----------
def check_foundry(c, st):
    try:
        s = get_json(c["foundry_url"] + "/api/status")
    except Exception:
        return result("foundry", "Foundry", "wait", "Foundry isn't answering.", 'Double-click "Start Malus".')
    st["foundry_status"] = s
    if not s.get("active"):
        return result("foundry", "Foundry", "wait", "Foundry is running but no world is open yet.", 'Double-click "Start Malus".')
    if s.get("world") != c["world"]:
        return result("foundry", "Foundry", "fail", f'Foundry has the world "{s.get("world")}" open, not "{c["world"]}".',
                      f'In Foundry, go back to Setup and launch "{c["world"].title()}", or close Foundry and double-click "Start Malus".')
    return result("foundry", "Foundry", "ok", f'Running, with the {c["world"].title()} world open (Foundry {s.get("version", "?")}).')


def backup_state(c, now=None):
    """(newest backup folder, its age in hours, files in it) or (None, None, 0)."""
    now = now or time.time()
    dirs = [d for d in glob.glob(os.path.join(c["backups"], "*")) if os.path.isdir(d)]
    if not dirs:
        return None, None, 0
    newest = max(dirs, key=made_at)
    n = sum(len(fs) for _, _, fs in os.walk(newest))
    return newest, (now - made_at(newest)) / 3600, n


def made_at(path):
    """When a backup was made: from its name (malus-YYYY-MM-DD_HHMMSS, as Start Malus names it, with or without
    words after it: malus-..._232513-before-map-rebuild), else the folder's creation time, which a backup moved to
    another drive loses. Not its modified time: the copy keeps the world's old dates."""
    m = re.search(r"(\d{4}-\d{2}-\d{2})_(\d{6})(?!\d)", os.path.basename(path))
    if m:
        try:
            return time.mktime(time.strptime(m.group(1) + m.group(2), "%Y-%m-%d%H%M%S"))
        except ValueError:
            pass
    return os.path.getctime(path) if os.name == "nt" else os.path.getmtime(path)


ONLINE = 0x400000 | 0x1000     # Windows' marks on a file whose data is online only (recall on access, offline)
WORLD = re.compile(r"malus-\d{4}-\d\d-\d\d_\d{6}(\.zip)?$")      # Start Malus's own backups, and the weekly zips of them
OPEN_ONEDRIVE = ("Open OneDrive from the Start menu and sign in if it asks. If it closes again, wake it in CCleaner: "
                 "Performance Optimizer, Sleeping Programs.")


def offsite_state(c, now=None, attrs=lambda p: getattr(os.stat(p), "st_file_attributes", 0)):
    """The weekly copy off the PC (tools/weekly-copy.mjs zips the newest backup into OneDrive): (words, None) when it
    is in order, else (words, what to do). An emptied file is one OneDrive has uploaded. Late = the last copy is over
    9 days old (it is due after 7) and a newer backup has waited over 2."""
    now, day = now or time.time(), 86400
    zips, backups = ([p for p in sorted(glob.glob(os.path.join(c[k], "malus-*"))) if WORLD.match(os.path.basename(p))]
                     for k in ("offsite", "backups"))
    last = made_at(zips[-1]) if zips else 0
    late = any(last < made_at(b) < now - 2 * day for b in backups) and (not zips or now - os.path.getmtime(zips[-1]) > 9 * day)
    fix = "Leave the PC on for half an hour with no game running. If this still shows, tell Claude." if late else None
    if not zips:
        return "no copy in OneDrive yet", fix
    up = [z for z in zips if attrs(z) & ONLINE]
    stuck = zips[-1] not in up and now - os.path.getmtime(zips[-1]) > day
    if not up:
        return ("no copy has reached OneDrive", OPEN_ONEDRIVE) if stuck else ("the first copy is on its way to OneDrive", None)
    days = round((now - made_at(up[-1])) / day)
    words = f"the copy in OneDrive is from {days} day{'' if days == 1 else 's'} ago"
    if stuck:
        return words + ", and a newer one has not uploaded", OPEN_ONEDRIVE
    return words + (", and the weekly copy is late" if late else ""), fix


def play_state(c, now=None):
    """The copies made while Foundry runs (tools/play-copy.mjs, every 30 minutes when the world changed; each one is
    opened before it counts): (words, None) when in order, (words, what to do) when the last try made no copy that
    opens. A copy counts only with its copy.json, which is written once it has opened."""
    now = now or time.time()
    try:
        with open(c["play_status"], encoding="utf-8") as f:
            last = json.load(f)
    except (OSError, ValueError, KeyError):
        last = {}
    good = [p for p in sorted(glob.glob(os.path.join(c.get("play_backups") or "", "malus-*")))
            if WORLD.match(os.path.basename(p)) and os.path.isfile(os.path.join(p, "copy.json"))]
    if last.get("state") == "fail":
        when = f" {ago(now - last['at'])}" if isinstance(last.get("at"), (int, float)) else ""
        return (f"the last copy made in play did not open{when} ({str(last.get('why') or 'no reason given')[:160]})",
                "Tell Claude. The older copies and Start Malus's own backup are not touched; the copy is tried again every 15 minutes.")
    if not good:
        return "no copy made in play yet", None
    n = len(good)
    words = f"{n} cop{'y' if n == 1 else 'ies'} made in play, the newest {ago(now - made_at(good[-1]))}, each opened"
    ran = last.get("ran")
    if isinstance(ran, (int, float)) and now - ran > 3600:      # it runs every 15 minutes while the PC is on
        words += f" (the copy job last ran {ago(now - ran)})"
    return words, None


def check_backup(c, st):
    newest, hours, n = backup_state(c)
    log = os.path.join(HERE, "logs", "start-malus.log")
    last = ""
    try:
        with open(log, encoding="utf-8", errors="replace") as f:
            last = [l for l in f if " backup ok" in l or " backup had errors" in l][-1].strip()
    except Exception:
        pass
    if not newest:
        return result("backup", "World backup", "fail", "There is no backup of the world.", 'Double-click "Start Malus": it makes one each time.')
    name = os.path.basename(newest)
    play, play_fix = play_state(c) if c.get("play_backups") else ("", None)
    if play_fix:                      # red before any yellow below: the row stays red until a copy opens
        return result("backup", "World backup", "fail", f"{play[0].upper()}{play[1:]}.", play_fix)
    if n == 0:
        return result("backup", "World backup", "fail", f"The newest backup ({name}) is empty.", 'Run "Start Malus" again.')
    if "had errors" in last:
        return result("backup", "World backup", "warn", f"The last backup reported errors ({name}).", 'Run "Start Malus" again.')
    if hours > c["backup_max_hours"]:
        return result("backup", "World backup", "warn", f"The newest backup is {hours:.0f} hours old ({name}).", 'Run "Start Malus" again before you play.')
    words, fix = offsite_state(c) if c.get("offsite") else ("", None)
    made = f"Made {ago(hours * 3600)}, {n} files ({name})" + "".join(f"; {w}" for w in (words, play) if w) + "."
    return result("backup", "World backup", "warn" if fix else "ok", made, fix or "")


REPO_STATUS = r"J:\Malus\MalusRepoSync\status.json"


def check_repo(c, st, now=None):
    """The repo sync job's last word (tools\\sync-to-repo.ps1 in the malus-dm-kit clone writes it
    every 15 minutes): green and under 30 minutes old is ok; otherwise its own message."""
    path = os.path.expandvars(c.get("repo_status", REPO_STATUS))
    try:
        with open(path, encoding="utf-8-sig") as f:
            s = json.load(f)
        when = datetime.datetime.fromisoformat(s["time"]).timestamp()
    except Exception:
        return result("repo", "Repo sync", "warn", "The repo sync hasn't reported yet.",
                      'Tell Claude: the "Malus repo sync" task may be off.')
    age = (now or time.time()) - when
    msg = s.get("message") or "no message"
    if age > 1800:
        return result("repo", "Repo sync", "warn", f"Last reported {ago(age)}: {msg}",
                      'Tell Claude: the "Malus repo sync" task may be off.')
    if s.get("state") == "green":
        return result("repo", "Repo sync", "ok", f"Up to date (checked {ago(age)}).")
    if s.get("state") == "yellow":
        return result("repo", "Repo sync", "info", msg)
    return result("repo", "Repo sync", "warn", msg, "Tell Claude. The game plays fine meanwhile.")


def check_disks(c, st):
    bad, parts = [], []
    state = "ok"
    for drive, (warn_gb, fail_gb) in c["disks"].items():
        try:
            free = shutil.disk_usage(drive).free / 1e9
        except Exception:
            continue
        parts.append(f"{drive[0]}: {free:.1f} GB free")
        if free < fail_gb:
            state, _ = "fail", bad.append(drive[0])
        elif free < warn_gb and state != "fail":
            state, _ = "warn", bad.append(drive[0])
    fix = f"Free some space on {', '.join(b + ':' for b in bad)}. Tell Claude if you are not sure what can go." if bad else ""
    return result("disk", "Disk space", state, "; ".join(parts) or "Couldn't read the drives.", fix)


def restart_waiting():
    """Does Windows wait to restart for an update? Read from Windows' own settings; None off Windows."""
    if os.name != "nt":
        return None
    import winreg

    def there(path):
        try:
            winreg.CloseKey(winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE, r"SOFTWARE\Microsoft\Windows\CurrentVersion" + path))
            return True
        except FileNotFoundError:
            return False
    return there(r"\WindowsUpdate\Auto Update\RebootRequired") or there(r"\Component Based Servicing\RebootPending")


def check_restart(c, st, read=restart_waiting):
    """Can Windows restart for an update in the middle of a game night (brief no-windows-stops.md)? The active hours are
    left out on purpose: Dustin keeps them as they are."""
    waiting = read()
    if waiting is None:
        return None
    if waiting:
        return result("restart", "Windows restart", "warn", "Windows is waiting to restart for an update.",
                      "Restart the PC before you play. Start Malus opens by itself once you sign in.")
    return result("restart", "Windows restart", "ok", "No restart is waiting.")


def check_bridge(c, st):
    try:
        st["health"] = get_json(c["bridge_url"] + "/health")
        st["state"] = get_json(c["bridge_url"] + "/state?since=999999")
    except Exception:
        st["health"] = None
        return result("bridge", "The DM (bridge)", "wait", "The DM isn't running in the background.", 'Double-click "Start Malus".')
    return result("bridge", "The DM (bridge)", "ok", "Running and answering.")


def run(cmd, cwd=None, timeout=20):
    return subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, encoding="utf-8", errors="replace",
                          timeout=timeout, creationflags=NOWIN)


def claude_exe():
    for x in (shutil.which("claude"), os.path.expanduser(r"~\.local\bin\claude.exe")):
        if x and os.path.exists(x):
            return x
    return None


SIGN_IN_FIX = "Open Command Prompt and run: claude auth login"
SIGN_IN_WARN_DAYS = 10      # the sign-in ended once unwarned (2026-12-11: 662 failed tries that night); check-config.json claude_warn_days


def sign_in_days(data, now=None):
    """Whole days until the sign-in ends (loginExpiresAt of `claude auth status --json`), None when it names no end."""
    try:
        end = datetime.datetime.fromisoformat(str(data.get("loginExpiresAt")).replace("Z", "+00:00"))
        if end.tzinfo is None:
            end = end.replace(tzinfo=datetime.timezone.utc)
        return (end - (now or datetime.datetime.now(datetime.timezone.utc))).days
    except Exception:
        return None


def claude_row(data, c, now=None):
    """The sign-in's row from what `claude auth status --json` said (None: it could not be asked). It warns from
    claude_warn_days (10) days before the end, naming the day, and is red once signed out or past the end."""
    if not isinstance(data, dict):
        return result("claude", "Claude sign-in", "warn", "Couldn't ask Claude Code whether it is signed in.", SIGN_IN_FIX)
    if not data.get("loggedIn"):
        return result("claude", "Claude sign-in", "fail", "Claude Code is signed out, so the DM can't think.", SIGN_IN_FIX)
    left = sign_in_days(data, now)
    if left is None:
        return result("claude", "Claude sign-in", "ok", "Signed in.")
    if left < 0:
        return result("claude", "Claude sign-in", "fail", "Claude Code's sign-in has run out, so the DM can't think.", SIGN_IN_FIX)
    try:
        warn = int((c or {}).get("claude_warn_days", SIGN_IN_WARN_DAYS))
    except (TypeError, ValueError):
        warn = SIGN_IN_WARN_DAYS
    if left < warn:
        when = "today" if left == 0 else "tomorrow" if left == 1 else f"in {left} days"
        return result("claude", "Claude sign-in", "warn", f"Signed in, but the sign-in runs out {when}. When it does, the DM stops answering.",
                      SIGN_IN_FIX)
    return result("claude", "Claude sign-in", "ok", f"Signed in (good for {left} more days).")


def ask_claude():
    """What `claude auth status --json` says, as a dict; None when it could not be asked; "none" with no Claude Code."""
    exe = claude_exe()
    if not exe:
        return "none"
    try:
        data = json.loads(run([exe, "auth", "status", "--json"], timeout=20).stdout)
        return data if isinstance(data, dict) else None
    except Exception:
        return None


def check_claude(c, st):
    data = ask_claude()
    if data == "none":
        return result("claude", "Claude sign-in", "fail", "Claude Code isn't installed on this PC.", "Tell Claude.")
    return claude_row(data, c)


def fresh_health(c, st):
    h = (st.get("health") or {})
    if h.get("table_seen_seconds") is None or h["table_seen_seconds"] > c["table_alive_seconds"]:
        return None
    return h.get("health")


HIDDEN = "Claude"        # the hidden login: with no Gamemaster window in, its window is the table (#135, #168)


def check_gm(c, st):
    """Is a window the table: a Gamemaster window, or the hidden Claude login, which is enough to play."""
    name = "The table's window"
    if st.get("health") is None:
        return result("gm", name, "wait", "Can't tell yet: the DM isn't running.", 'Double-click "Start Malus".')
    seen = st["health"].get("table_seen_seconds")
    if seen is None or seen > c["table_alive_seconds"]:
        gone = (st.get("state") or {}).get("table_login")       # login_watch.py tried and gave up
        if gone:
            return result("gm", name, "fail", gone, 'Close Foundry, then double-click "Start Malus".')
        return result("gm", name, "wait", "Waiting for the hidden Claude login (or a Gamemaster window) to run the table.",
                      "It comes in by itself within a few minutes. Logging into Malus as Gamemaster in the Foundry window works too.")
    if ((st["health"].get("health") or {}).get("reportedBy")) == HIDDEN:
        return result("gm", name, "ok", f"The hidden Claude login runs the table (it last checked in {ago(seen)}). No Gamemaster window is needed.")
    return result("gm", name, "ok", f"The Gamemaster window is connected (it last checked in {ago(seen)}).")


def check_inside(c, st):
    h = fresh_health(c, st)
    if not h:
        return result("inside", "Inside Foundry", "wait", "Waiting for the table's window.", "See the line above.")
    mods = h.get("modules") or {}
    problems, fixes = [], []
    for m in c["required_modules"]:
        if m not in mods:
            problems.append(f'module "{m}" is off')
            fixes.append(f'switch on "{m}" in Manage Modules')
    if not any(re.search(c["mcp_module_pattern"], m, re.I) for m in mods):
        problems.append("the Foundry MCP module is off")
        fixes.append("switch on the Foundry MCP module in Manage Modules")
    have = set(h.get("macros") or [])
    for m in c["required_macros"]:
        if m not in have:
            problems.append(f'macro "{m}" is missing')
            fixes.append(f'tell Claude the macro "{m}" is missing')
    if h.get("dmHelperScript") is False:
        problems.append("the DM Helper's script doesn't load")
        fixes.append("tell Claude the DM Helper script is missing")
    warn = []
    if h.get("audioLocked"):
        if h.get("reportedBy") == HIDDEN:        # nobody can click there (soundscape.js wakeSound should have unlocked it)
            warn.append("the music can't start by itself, as the hidden login's sound is blocked")
            fixes.append("tell Claude; for tonight, log into Malus as Gamemaster and click once in that window")
        else:
            warn.append("sound is blocked until someone clicks")
            fixes.append("click once anywhere in the Foundry window")
    for snd in h.get("sounds") or []:        # each login plays the DM's voice itself (issue #25, chat-story.js)
        if snd.get("locked") and not (h.get("audioLocked") and snd.get("name") == h.get("reportedBy")):   # said above
            warn.append(f"{snd.get('name')}: sound is waiting for a click")
            fixes.append(f"{snd.get('name')} clicks once anywhere in their Foundry window")
        elif snd.get("on") is False:
            warn.append(f"{snd.get('name')} has the DM voice off")
            fixes.append(f"{snd.get('name')} presses \"DM voice: off\" beside the chat to hear the DM")
    ssf = (h.get("soundscape") or {}).get("failure")
    if ssf and time.time() * 1000 - float(ssf.get("t") or 0) < 6 * 3600 * 1000:
        warn.append(f"the scene music last failed ({ssf.get('why', 'unknown reason')})")
        fixes.append("check the internet; the built-in ambience plays instead")
    if h.get("paused"):
        warn.append("the game is paused")
        fixes.append("press Space in Foundry (or Begin in the panel) when you start")
    if problems:
        return result("inside", "Inside Foundry", "fail", cap("; ".join(problems + warn)) + ".", cap("; ".join(fixes)) + ".")
    if warn:
        return result("inside", "Inside Foundry", "warn", "Everything is loaded, but " + " and ".join(warn) + ".", cap("; ".join(fixes)) + ".")
    return result("inside", "Inside Foundry", "ok", "Narrator, panel, Foundry Tube, the MCP module and the DM's macros are all loaded.")


def check_mcp(c, st):
    exe = claude_exe()
    if not exe:
        return result("mcp", "Foundry tools for the DM", "fail", "Claude Code isn't installed.", "Tell Claude.")
    try:
        p = run([exe, "mcp", "list"], cwd=DM_DIR, timeout=25)
    except Exception:
        return result("mcp", "Foundry tools for the DM", "warn", "Couldn't ask Claude Code about its Foundry tools.", "Tell Claude.")
    line = next((l for l in p.stdout.splitlines() if l.strip().startswith("foundry-mcp")), "")
    if not line:
        return result("mcp", "Foundry tools for the DM", "fail", "The DM's Foundry tools (foundry-mcp) aren't set up.", "Tell Claude.")
    if re.search(r"connected", line, re.I) and not re.search(r"fail|not connected", line, re.I):
        return result("mcp", "Foundry tools for the DM", "ok", "The DM can reach Foundry (foundry-mcp connected).")
    state = "wait" if fresh_health(c, st) is None else "fail"
    return result("mcp", "Foundry tools for the DM", state, "The DM can't reach Foundry yet (foundry-mcp not connected).",
                  "Press F5 in the Foundry Gamemaster window. If it stays red, tell Claude.")


def voice_config():
    try:
        with open(os.path.join(DM_DIR, "voice", "voice-config.json"), encoding="utf-8-sig") as f:
            return json.load(f)
    except Exception:
        return {}


def last_reply_seconds(st):
    h = st.get("health") or {}
    return (h.get("dm") or {}).get("last_reply_seconds")


def check_voice(c, st, speak=True):
    vc = voice_config()
    if not vc:
        return result("voice", "Narrator voice", "fail", "The voice settings file is missing.", "Tell Claude.")
    if vc.get("enabled") is False:
        return result("voice", "Narrator voice", "warn", "The narrator voice is switched off.", "Tell Claude to switch the voice back on.")
    engine = vc.get("engine", "auto")
    if not speak:
        return result("voice", "Narrator voice", "info", f"Voice settings are fine (engine {engine}); no test line this time.")
    if fresh_health(c, st) is None:
        return result("voice", "Narrator voice", "wait", "The test line waits for the table's window.",
                      "See \"The table's window\" above.")
    last = last_reply_seconds(st)
    if last is not None and last < c["voice_quiet_minutes"] * 60:
        return result("voice", "Narrator voice", "info", f"The DM spoke {ago(last)}, so no test line during a game.")
    feed = os.path.join(c["foundry_data"], "malus-narrator", "latest.json")
    try:
        before = json.load(open(feed, encoding="utf-8")).get("id")
    except Exception:
        before = None
    try:
        p = run([c["python"], os.path.join(DM_DIR, "voice", "voice.py"), "--say", c["voice_line"]], cwd=os.path.join(DM_DIR, "voice"), timeout=60)
    except Exception as e:
        return result("voice", "Narrator voice", "fail", f"The voice program didn't run ({e.__class__.__name__}).", "Tell Claude.")
    clip, end = None, time.time() + c["voice_wait_seconds"]
    while time.time() < end:
        try:
            clip = json.load(open(feed, encoding="utf-8")).get("id")
        except Exception:
            clip = None
        if clip and clip != before:
            break
        time.sleep(1)
    if not clip or clip == before:
        return result("voice", "Narrator voice", "fail", "No test clip was made: the voice service may be down or the internet is out.",
                      "Check the internet. If it stays red, tell Claude.")
    while time.time() < end:
        try:
            played = ((get_json(c["bridge_url"] + "/health").get("health") or {}).get("lastClip"))
        except Exception:
            played = None
        if played == clip:
            return result("voice", "Narrator voice", "ok", f'You should have just heard "{c["voice_line"]}" (engine {engine}).')
        time.sleep(2)
    return result("voice", "Narrator voice", "warn", "The test clip was made but the Gamemaster window didn't play it.",
                  "Click once in the Foundry window (browsers block sound until you do), then run Check Malus again.")


def check_action_log(c, st):
    files = glob.glob(os.path.join(c["foundry_data"], "malus-log", "*.md"))
    if not files:
        return result("log", "Action log", "warn", "There is no action log yet.", "Press F5 in the Foundry Gamemaster window.")
    newest = max(files, key=os.path.getmtime)
    age = time.time() - os.path.getmtime(newest)
    if fresh_health(c, st) is None:
        return result("log", "Action log", "info", f"Last written {ago(age)} ({os.path.basename(newest)}).")
    if age > c["action_log_minutes"] * 60 and age > 15 * 60:
        return result("log", "Action log", "warn", f"Last written {ago(age)}, although the Gamemaster is on.", "Press F5 in the Foundry Gamemaster window.")
    return result("log", "Action log", "ok", f"Being written ({os.path.basename(newest)}, {ago(age)}).")


def check_notes(c, st):
    missing = []
    for name in ("CLAUDE.md", "campaign-log.md"):
        try:
            with open(os.path.join(DM_DIR, name), encoding="utf-8") as f:
                if not f.read(200).strip():
                    missing.append(name)
        except Exception:
            missing.append(name)
    if missing:
        return result("notes", "The DM's notes", "fail", f"Can't read {', '.join(missing)}.", "Tell Claude.")
    return result("notes", "The DM's notes", "ok", "The DM's guide and campaign log are there.")


def check_internet(c, st):
    try:
        req = urllib.request.Request(c["internet_url"], method="HEAD", headers={"User-Agent": "Mozilla/5.0"})
        urllib.request.urlopen(req, timeout=8)
        return result("net", "Internet and YouTube", "ok", "YouTube answers.")
    except Exception:
        return result("net", "Internet and YouTube", "warn", "YouTube isn't answering.",
                      "Check the internet. Scene music falls back to the built-in ambience.")


def check_music(c, st):
    """The score's tags (issue #38): tracks in the live playlist with no tags, and tags nobody has confirmed. Both play
    only when asked, so this is a yellow line at most, never red. Nothing to show until the Gamemaster window has read
    the playlist."""
    h = fresh_health(c, st)
    tags = ((h or {}).get("soundscape") or {}).get("tags")
    if not tags:
        return None
    un, unc = int(tags.get("untagged") or 0), int(tags.get("unconfirmed") or 0)
    pl = tags.get("playlist") or "the music playlist"
    if not un and not unc:
        return result("music", "Music tags", "ok", f'Every track in "{pl}" has tags.')
    bits = []
    if un:
        bits.append(f'{un} track{"s" if un != 1 else ""} in "{pl}" ha{"ve" if un != 1 else "s"} no tags')
    if unc:
        bits.append(f'{unc} tagged track{"s" if unc != 1 else ""} {"are" if unc != 1 else "is"} not confirmed')
    return result("music", "Music tags", "warn", cap(" and ".join(bits)) + ": they play only when asked.",
                  "Nothing to do before play. The DM tags the ones it knows; tell Claude which tracks fit what.")


def check_rules(c, st, today=None):
    import rules_clerk as R
    d = c["rules_dir"]
    if not os.path.isdir(d):
        return result("rules", "Rules clerk", "fail", "The rules clerk's folder is missing.", "Tell Claude.")
    pages = sum(len(fs) for _, _, fs in os.walk(os.path.join(d, "books")))
    if not os.path.exists(os.path.join(d, "CLAUDE.md")) or pages == 0:
        return result("rules", "Rules clerk", "fail", "The rules clerk's instructions or library are missing.", "Tell Claude.")
    detail, fixes, state = [f"Ready, with {pages} rulebook pages."], [], "ok"
    # the rules button's one-click questions (#109): one the clerk could not answer has no button
    failed = R.failed_quick(d)
    if failed:
        state = "warn"
        detail.append(f"{len(failed)} one-click question{'s' if len(failed) != 1 else ''} on the Rules button "
                      f"could not be answered: " + "; ".join(f'"{f.get("question", "?")}" ({f.get("why", "no answer")})'
                                                            for f in failed) + ".")
        fixes.append("Nothing to do before play: that button stays hidden. Tell Claude to reword the question.")
    # questions the books couldn't answer (never red: a list for Dustin's table rules)
    gaps = R.recent_gaps(c.get("rules_gaps") or os.path.join(HERE, R.GAPS_FILE), today)
    if gaps:
        n = len(gaps)
        detail.append(f"{n} question{'s' if n != 1 else ''} the books couldn't answer in the last {R.GAP_DAYS} days"
                      f"{', newest first' if n > 1 else ''}: " + "; ".join(f'"{q}"' for q in gaps[:5]) + ".")
        fixes.append("Nothing to do before play. Tell Claude which of them should get a table rule.")
    return result("rules", "Rules clerk", state, " ".join(detail), " ".join(fixes))


def check_local(c, st):
    if not os.path.exists(os.path.join(HERE, "local-config.json")):
        return None
    loc = (st.get("state") or {}).get("local")
    if not loc:
        return result("local", "Scribe (local model)", "info", "Can't tell: the DM isn't running.")
    s, why = loc.get("state", "off"), loc.get("reason", "")
    if s == "ready":
        return result("local", "Scribe (local model)", "ok", f"Running {why}." if why.startswith("on the ") else "Running.")
    if s == "off" and why == "on hold":
        return result("local", "Scribe (local model)", "info", "On hold until the new hard drive is in (local-config.json, on_hold): "
                      "it is not looked for or started. The table hand keeps the scribe's notes meanwhile.")
    if s in ("off", "starting"):
        return result("local", "Scribe (local model)", "info", "Starts by itself when someone talks to the DM." if s == "off" else "Starting.")
    return result("local", "Scribe (local model)", "info", f"Not available: {why}. The DM plays fine without it.")


def post_json(url, body, timeout=40):
    req = urllib.request.Request(url, data=json.dumps(body).encode("utf-8"), headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode("utf-8"))


def hand_test(c, st, post=post_json):
    """One tiny Haiku call through the bridge, once per check: the table hand's row, and the plan's (its answer says how much
    of the plan is used)."""
    if "hand_test" not in st:
        try:
            st["hand_test"] = post(c["bridge_url"] + "/hand-test", {"mode": "campaign"})
        except Exception as e:
            st["hand_test"] = {"ok": False, "why": f"the bridge didn't answer ({e.__class__.__name__})"}
    return st["hand_test"] or {}


def check_plan(c, st, get=get_json, post=post_json):
    """How much of the Claude plan is used (2026-12-26, brief dm-stopped.md, #137): yellow from plan_warn_percent, or when
    Claude itself warns, and red when a limit is reached: then the DM can't answer."""
    name = "Claude plan (how much is used)"
    if st.get("health") is None:
        return result("plan", name, "info", "Can't tell: the DM isn't running.")
    hand_test(c, st, post)
    try:
        plan = (get(c["bridge_url"] + "/claude-plan") or {}).get("plan")
    except Exception as e:
        return result("plan", name, "warn", f"The bridge didn't answer ({e.__class__.__name__}).",
                      "Nothing to do before play. Tell Claude if it stays.")
    if not plan:
        return result("plan", name, "info", "Not known yet: Claude Code says it with its next answer.")
    now, windows, out = time.time(), plan["windows"], plan["out"]
    hours = round((now - plan["t"]) / 3600)
    heard = f" (heard {hours} hour{'s' * (hours > 1)} ago)" if hours else ""      # the small call failed: an old reading
    used = f"Used{heard}: {DS.shares(windows, now)}." if windows else ""
    if out:
        until = f" {DS.when(out['until'], now)}" if out["until"] else ""
        return result("plan", name, "fail", f"The {out['name']} limit is reached: the DM can't answer until it resets{until}. {used}".strip(),
                      "Play after that. The DM answers again by itself.")
    if any(w["warn"] or w["used"] >= c["plan_warn_percent"] for w in windows):
        return result("plan", name, "warn", f"Close to a limit. {used}",
                      "You can start, but the DM may stop in the middle: the chat then says when it is back. Other Claude work "
                      "uses the same plan, so let it rest tonight.")
    return result("plan", name, "ok", used or "Its limits have just reset.")


def check_hand(c, st, post=post_json):
    """The table hand (2026-11-21, brief haiku-small-jobs.md): one tiny Haiku call through the bridge, once per check."""
    if not os.path.exists(os.path.join(HERE, "hand-config.json")):
        return None
    if st.get("health") is None:
        return result("hand", "Table hand (small chores)", "info", "Can't tell: the DM isn't running.")
    r = hand_test(c, st, post)
    if r.get("ok"):
        off = "" if r.get("on", True) else " It is switched off in panel\\hand-config.json, so the DM does these chores itself."
        return result("hand", "Table hand (small chores)", "ok", f"Answered in {r.get('seconds')} s.{off}")
    return result("hand", "Table hand (small chores)", "warn",
                  f"No answer: {r.get('why') or 'unknown'}. The DM plays fine without it: it does the small chores itself "
                  "(quiet-table nudges, music moods, names on tokens).", "Nothing to do before play. Tell Claude if it stays.")


def check_gate(c, st, get=get_json):
    """The gatekeeper (2026-11-21, brief haiku-gatekeeper.md): its switches, and whether its warm Haiku is ready. No call."""
    name = "Gatekeeper (sorts typed lines)"
    if st.get("health") is None:
        return result("gate", name, "info", "Can't tell: the DM isn't running.")
    try:
        r = get(c["bridge_url"] + "/gate") or {}
    except Exception as e:
        return result("gate", name, "warn", f"The bridge didn't answer ({e.__class__.__name__}).",
                      "Nothing to do before play: every line goes to the DM. Tell Claude if it stays.")
    g = r.get("gate") or {}
    modes = f"sandbox {g.get('tutorial', '?')}, campaign {g.get('campaign', '?')}"
    if all(g.get(m) == "off" for m in ("tutorial", "campaign")):
        return result("gate", name, "info", "It is switched off in panel\\hand-config.json: every line goes to the DM.")
    if r.get("ready"):
        return result("gate", name, "ok", f"Warm and ready ({modes}).")
    return result("gate", name, "info", f"Not warm yet ({modes}): typed lines go to the DM until it is. It warms by itself "
                  "once the Gamemaster window is open.")


def check_rule_zero(c, st, get=get_json):
    """The Rule Zero check on the DM's words (2026-12-23, brief rule-zero-check.md, #127): its switches, whether it is warm,
    and tonight's counts. Never a word it read: some of it is the tutorial's story."""
    name = "Rule Zero check (the DM's words)"
    if st.get("health") is None:
        return result("rulezero", name, "info", "Can't tell: the DM isn't running.")
    try:
        r = get(c["bridge_url"] + "/rule-zero") or {}
    except Exception as e:
        return result("rulezero", name, "warn", f"The bridge didn't answer ({e.__class__.__name__}).",
                      "Nothing to do before play: the DM's replies show as written. Tell Claude if it stays.")
    z, says = r.get("rule_zero") or {}, {"off": "off", "watch": "watching only", "cut": "on"}
    if all(z.get(m) == "off" for m in ("tutorial", "campaign")):
        return result("rulezero", name, "info", "It is switched off in panel\\hand-config.json: replies show as written.")
    t = r.get("tonight") or {}
    cut = "cut" if "cut" in (z.get("tutorial"), z.get("campaign")) else "it would have cut"
    counts = (f"Tonight: {t.get('read', 0)} replies read, {t.get('cut', 0)} {cut}, {t.get('not_read', 0)} not read."
              if t.get("read") or t.get("not_read") else "Nothing read yet tonight.")
    return result("rulezero", name, "ok", f"Sandbox {says.get(z.get('tutorial'), '?')}, campaign {says.get(z.get('campaign'), '?')}. "
                  + ("Warm. " if r.get("ready") else "It warms up with the DM's first turn. ") + counts)


def check_old_facts(c, st, get=get_json):
    """Old facts (2027-01, brief old-facts-check.md, #177): the switches, whether the check is warm, tonight's counts. Never a
    word of what was read: some of it is the story's secrets."""
    name = "Old facts (earlier sessions)"
    if st.get("health") is None:
        return result("oldfacts", name, "info", "Can't tell: the DM isn't running.")
    try:
        r = get(c["bridge_url"] + "/old-facts") or {}
    except Exception as e:
        return result("oldfacts", name, "warn", f"The bridge didn't answer ({e.__class__.__name__}).",
                      "Nothing to do before play: answers about old sessions show as written. Tell Claude if it stays.")
    z, says = r.get("old_facts") or {}, {"off": "off", "search": "search only", "on": "on"}
    if all(z.get(m) == "off" for m in ("tutorial", "campaign")):
        return result("oldfacts", name, "info", "It is switched off in panel\\hand-config.json: answers show as written.")
    t = r.get("tonight") or {}
    counts = (f"Tonight: {t.get('read', 0)} answers read, {t.get('again', 0)} written again, {t.get('cut', 0)} cut, {t.get('not_read', 0)} not read."
              if t.get("read") or t.get("not_read") else "No old session asked about yet tonight.")
    return result("oldfacts", name, "ok", f"Sandbox {says.get(z.get('tutorial'), '?')}, campaign {says.get(z.get('campaign'), '?')}. "
                  + ("Warm. " if r.get("ready") else "It warms up with the first question about an earlier session. ") + counts)


def check_vote(c, st, get=get_json):
    """The MAGI vote on big calls (2026-12-24, brief magi-vote.md, #113): its switches and tonight's votes by kind. Never a
    word of a vote: a plot vote's are the story's secret."""
    name = "The MAGI vote (big calls)"
    if st.get("health") is None:
        return result("vote", name, "info", "Can't tell: the DM isn't running.")
    try:
        r = get(c["bridge_url"] + "/magi") or {}
    except Exception as e:
        return result("vote", name, "warn", f"The bridge didn't answer ({e.__class__.__name__}).",
                      "Nothing to do before play: the DM decides big calls alone. Tell Claude if it stays.")
    v, says = r.get("magi") or {}, {"off": "off", "watch": "watching only", "on": "on"}
    if all(v.get(m) == "off" for m in ("tutorial", "campaign")):
        return result("vote", name, "info", "It is switched off in panel\\magi-config.json: the DM decides big calls alone.")
    n = {k: sum((x or {}).get(k, 0) for x in (r.get("tonight") or {}).values()) for k in ("death", "ruling", "plot")}
    held = ", ".join(f"{n[k]} {word}{'' if n[k] == 1 else 's'}" for k, word in (("death", "death"), ("ruling", "ruling"), ("plot", "plot turn")))
    return result("vote", name, "ok", f"Sandbox {says.get(v.get('tutorial'), '?')}, campaign {says.get(v.get('campaign'), '?')}. "
                  + (f"Voted on tonight: {held}." if any(n.values()) else "No vote yet tonight."))


def check_fight(c, st, guide=None, config=None, head=None, get=get_json):
    """The fight desk (2026-11-21, brief haiku-fights-and-help.md, issue #33): every section its guide is cut from is still
    in the DM's guide, its look-ups and its head file are there, read from the files (so it shows with the bridge down too); the bridge's
    own start-up check when it runs (the desk's folder made); and where its switch sends fights."""
    import fight_desk as FD
    name = "Fight desk (Haiku tells fights)"
    config = config or os.path.join(HERE, "fight-config.json")
    if not os.path.exists(config):
        return None
    fc = FD.load_config(config)
    off = "Nothing to do before play: every fight stays with the DM tonight. Tell Claude."
    try:
        gp = guide or os.path.join(DM_DIR, "CLAUDE.md")
        with open(gp, encoding="utf-8") as f:
            kit = os.path.dirname(os.path.abspath(gp))
            missing = FD.cut(f.read(), fc["sections"], kit)[1] + FD.lost_look_ups(fc["look_ups"], kit)
    except OSError as e:
        return result("fight", name, "warn", f"The DM's guide could not be read ({e.__class__.__name__}).", "Tell Claude.")
    if missing:
        return result("fight", name, "warn", "The DM's guide no longer has " + "; ".join(f'"{m}"' for m in missing)
                      + ", so every fight stays with the DM tonight.",
                      "Nothing to do before play. Tell Claude: the list in panel\\fight-config.json must match the guide.")
    if not os.path.isfile(head or os.path.join(DM_DIR, "fight", "HEAD.md")):
        return result("fight", name, "warn", "The fight desk's head file (fight\\HEAD.md) is missing, so every fight stays "
                      "with the DM tonight.", off)
    if st.get("health") is not None:
        try:
            err = ((get(c["bridge_url"] + "/fight?mode=tutorial") or {}).get("check") or {}).get("error")
        except Exception:
            err = None                    # the bridge's own line says when it doesn't answer
        if err:
            return result("fight", name, "warn", f"The bridge could not set the fight desk up ({err}), so every fight "
                          "stays with the DM tonight.", off)
    where = {m: "the fight desk" if FD.desk_on(fc, m) else "the DM" for m in ("tutorial", "campaign")}
    return result("fight", name, "ok", f"Ready: sandbox fights go to {where['tutorial']}, campaign fights to "
                  f"{where['campaign']}.")


def check_rolls(c, st, guide=None, config=None, head=None, get=get_json):
    """The roll desk (2026-11-25, brief haiku-rolls-nudges-alerts.md, issue #54): every section its instructions are cut
    from is still in the DM's guide and its head file is there, read from the files (so it shows with the bridge down
    too); the bridge's own cut when it runs; and where its switch sends rolls. Never red: every roll can go to the DM."""
    import roll_desk as RD
    name = "Roll desk (Haiku tells rolls)"
    config = config or os.path.join(HERE, "roll-config.json")
    if not os.path.exists(config):
        return None
    rc = RD.load_config(config)
    off = "Nothing to do before play: every roll goes to the DM tonight. Tell Claude."
    try:
        _, missing = RD.system_text(guide or os.path.join(DM_DIR, "CLAUDE.md"),
                                    head or os.path.join(DM_DIR, "roll", "HEAD.md"), rc["sections"])
    except OSError as e:
        return result("rolls", name, "warn", f"The roll desk's files could not be read ({e.__class__.__name__}: the guide "
                      "or roll\\HEAD.md), so every roll goes to the DM tonight.", off)
    if missing:
        return result("rolls", name, "warn", "The DM's guide no longer has " + "; ".join(f'"{m}"' for m in missing)
                      + ", so every roll goes to the DM tonight.",
                      "Nothing to do before play. Tell Claude: the list in panel\\roll-config.json must match the guide.")
    if st.get("health") is not None:
        try:
            r = get(c["bridge_url"] + "/rolldesk") or {}
            err = (r.get("check") or {}).get("error") or "; ".join((r.get("check") or {}).get("missing") or [])
        except Exception:
            err = None                    # the bridge's own line says when it doesn't answer
        if err:
            return result("rolls", name, "warn", f"The bridge could not cut the roll desk's instructions ({err}), so every "
                          "roll goes to the DM tonight.", off)
    where = {m: "the roll desk" if RD.switch(rc, m) == "haiku" else "the DM" for m in ("tutorial", "campaign")}
    jobs = {"nudges": "quiet nudges", "watches": "tripped watches"}          # Build 2 (2026-11-26)
    more = "; ".join(f"{label}: " + ", ".join(f"{'sandbox' if m == 'tutorial' else m} to "
                                              f"{'the roll desk' if RD.switch(rc, m, j) == 'haiku' else 'the DM'}"
                                              for m in ("tutorial", "campaign")) for j, label in jobs.items())
    return result("rolls", name, "ok", f"Ready: sandbox rolls go to {where['tutorial']}, campaign rolls to "
                  f"{where['campaign']} (a test with no roll brief always goes to the DM); {more}.")


def check_blows(c, st, config=None):
    """Routine blows told by code (brief blows-by-code.md, issue #88): where the switch sends a plain hit or miss, read
    from panel\\blows-config.json, so it shows with the bridge down too. Never red: every result can go to the DM."""
    import blows as BL
    name = "Blows (plain hits and misses told by code)"
    config = config or os.path.join(HERE, "blows-config.json")
    if not os.path.exists(config):
        return None
    b = BL.load_config(config)["blows"]
    where = {m: "told by code, no DM turn" if b[m] == "code" else "told by the DM" for m in ("tutorial", "campaign")}
    on = any(v == "code" for v in b.values())
    return result("blows", name, "ok" if on else "info",
                  f"In a fight, a plain hit or miss is {where['tutorial']} in the sandbox and {where['campaign']} in the "
                  "campaign. Criticals, fumbles and anyone going down always go to the DM.")


def check_gather(c, st, config=None, logfile=None):
    """Gathering the table (2026-11-25, brief gather-table.md, issue #57): the wait setting and the last hold, read from
    the files (panel\\gather-config.json, logs\\gather.log), so it shows with the bridge down too. Never red: lines
    always reach the DM."""
    import gather as GA
    name = "Gather (lines that come together)"
    config = config or os.path.join(HERE, "gather-config.json")
    if not os.path.exists(config):
        return None
    g = GA.load_config(config)
    if g["wait_seconds"] <= 0:
        text = ("The wait is off in panel\\gather-config.json: nothing waits for a player still typing; lines that queue "
                "while the DM is busy still go together.")
    else:
        text = (f"The DM waits up to {g['wait_seconds']:g} s for a player still typing, then answers the lines together"
                + ("." if g["merge_busy"] else "; lines that queue while it is busy go one at a time (merge_busy off)."))
    last = None
    try:
        with open(logfile or os.path.join(HERE, "logs", "gather.log"), "rb") as f:
            f.seek(0, os.SEEK_END)
            size = f.tell()
            f.seek(max(0, size - 8192))                     # the tail only: the log grows a line per hold
            tail = f.read().decode("utf-8", "replace").splitlines()
        for l in tail[1:] if size > 8192 else tail:         # the first line of a cut tail may be half a line
            try:
                last = json.loads(l)
            except ValueError:
                pass
    except OSError:
        pass
    if isinstance(last, dict) and last.get("t"):
        mode = {"tutorial": "sandbox", "campaign": "campaign"}.get(last.get("mode"), last.get("mode") or "?")
        text += (f" Last hold: {time.strftime('%a %H:%M', time.localtime(last['t']))} ({mode}), {last.get('lines')} "
                 f"line(s), let go after {(last.get('ms') or 0) / 1000:.1f} s ({last.get('why')}).")
    else:
        text += " No hold yet."
    return result("gather", name, "ok" if g["wait_seconds"] > 0 else "info", text)


def check_do(c, st, config=None, logfile=None):
    """Do lines (2026-11-25, brief do-lines.md, issue #56): the two switches and the last line that did not happen, read
    from the files (panel\\do-config.json, logs\\do.log), so it shows with the bridge down too. Never red: with the
    lines off the DM is told to use the tool."""
    import do_lines as DL
    name = "Do lines (changes by code)"
    config = config or os.path.join(HERE, "do-config.json")
    if not os.path.exists(config):
        return None
    g = DL.load_config(config)
    text = ("The DM's > Do: lines are run by code" if g["lines"] == "on"
            else "Do lines are off in panel\\do-config.json: the DM is told to use the tool instead")
    text += ("; the table's state goes with a session start, a fresh conversation and a new map."
             if g["state"] == "on" else "; the table's state is not handed over (state off).")
    last = None
    try:
        with open(logfile or os.path.join(HERE, "logs", "do.log"), "rb") as f:
            f.seek(0, os.SEEK_END)
            size = f.tell()
            f.seek(max(0, size - 16384))                    # the tail only: the log grows a line per Do line
            tail = f.read().decode("utf-8", "replace").splitlines()
        for l in tail[1:] if size > 16384 else tail:        # the first line of a cut tail may be half a line
            try:
                rec = json.loads(l)
            except ValueError:
                continue
            if isinstance(rec, dict) and rec.get("line") and not str(rec.get("result") or "").lower().startswith("ok"):
                last = rec
    except OSError:
        pass
    if isinstance(last, dict) and last.get("t"):
        mode = {"tutorial": "sandbox", "campaign": "campaign"}.get(last.get("mode"), last.get("mode") or "?")
        text += (f" Last one that did not happen: {time.strftime('%a %H:%M', time.localtime(last['t']))} ({mode}), "
                 f"{clip(last.get('line'), 80)}: {clip(last.get('result'), 120)}")
    else:
        text += " None has failed yet."
    return result("do", name, "ok" if g["lines"] == "on" else "info", text)


def check_practice(c, st, logdir=None, config=None):
    """Practice nights (issue #100, brief practice-players.md): the last night's date, runs and breaks, from
    panel\\logs\\practice-last.json, so it shows with the bridge down too. Never red: a practice night is a test aid."""
    import practice as PR
    name = "Practice night"
    cfgp = config or os.path.join(HERE, "practice-config.json")
    if not os.path.exists(cfgp):
        return None
    if not PR.load_config(cfgp)["on"]:
        return result("practice", name, "info", "Switched off in panel\\practice-config.json.")
    last = PR.last_night(logdir or os.path.join(HERE, "logs"))
    if not last:
        return result("practice", name, "info", "No practice night has run yet: the Practice night button starts one.")
    text = (f"Last night {last.get('date')}: {last.get('runs', 0)} run(s), {last.get('breaks', 0)} break(s), "
            f"stopped: {last.get('why', '?')}; about ${last.get('dollars', 0):.2f}. Report: dm-kit\\practice\\reports\\{last.get('report')}.")
    if last.get("first"):
        return result("practice", name, "warn", text + " " + str(last["first"]), "Read the report's first line.")
    return result("practice", name, "ok", text)


def check_tastes(c, st, folder=None, state_file=None):
    """What each player enjoys (issue #77, brief player-tastes.md): how many players have a quiz, and the last night's
    read, from the files (dm-kit\\players, panel\\state-tastes.json), so it shows with the bridge down too. Never red:
    the game runs the same without a note. Never a note's text."""
    import tastes as TS
    name = "Player notes (what each player enjoys)"
    t = TS.load_config()
    if not t["on"]:
        return result("tastes", name, "info", "Switched off in panel\\tastes-config.json: no quiz, no read, no notes for the DM.")
    s = TS.Notes(folder or os.path.join(os.path.dirname(HERE), "players")).summary()
    text = f"{s['quiz']} player(s) have taken the quiz" + (f", {s['notes']} note(s) in all." if s["notes"] != s["quiz"] else ".")
    try:
        with open(state_file or os.path.join(HERE, "state-tastes.json"), encoding="utf-8") as f:
            reads = json.load(f)
    except (OSError, ValueError):
        reads = {}
    reads = {k: v for k, v in reads.items() if isinstance(v, dict)} if isinstance(reads, dict) else {}
    if reads:
        key, r = max(reads.items(), key=lambda kv: kv[1].get("t", 0))
        mode, _, date = key.partition(":")
        mode = {"tutorial": "sandbox"}.get(mode, mode)
        how = (f"read, {r.get('players', 0)} player(s), kept {r.get('kept', 0)}, dropped {r.get('dropped', 0)}"
               if r.get("done") else f"not read yet, {r.get('tries', 0)} failed tr{'y' if r.get('tries') == 1 else 'ies'}")
        text += f" Last night's read: {date} ({mode}): {how}."
    else:
        text += " No night read yet."
    if t.get("spotlight", True):               # spotlight moments (#100 Build 2): counts only, never a kind
        import spotlight as SP
        notes = TS.Notes(folder or os.path.join(os.path.dirname(HERE), "players"))
        for mode, label in (("campaign", "campaign"), ("tutorial", "sandbox")):
            n = SP.Sheet(os.path.join(notes.folder, f"spotlight-{mode}.json"), notes).counts()
            if n:
                text += f" Spotlight, {n['date']} ({label}): {n['planned']} planned, {n['given']} given."
    return result("tastes", name, "ok" if s["quiz"] else "info", text)


def check_players(c, st):
    h = fresh_health(c, st)
    if not h:
        return result("players", "Players", "info", "Shown once the Gamemaster window is connected.")
    on = [f"{u['name']}{' (' + u['pc'] + ')' if u.get('pc') else ''}" for u in h.get("users", []) if u.get("active") and not u.get("gm")]
    off = h.get("pcsNoPlayer") or []
    text = ("Logged in: " + ", ".join(on) if on else "No players logged in yet") + "."
    if off:
        text += " No player login yet for: " + ", ".join(off) + "."
    t = h.get("table") or {}
    if t.get("scene"):
        text += f" Players' scene: {t['scene']}" + (" (has a map)." if t.get("map") else " (no map: played in words).")
    if t.get("accountsDue") is not None:
        n = t["accountsDue"]
        text += f" Open accounts due within 3 days: {n}." if n else " No open accounts due within 3 days."
    return result("players", "Players", "info", text)


def check_space(c, st):
    """The test sandbox owns the world clock while a sandbox scene is active (space.js, 2026-11-19).
    Red when the campaign's date is parked while a campaign scene is active: the date switch failed."""
    h = fresh_health(c, st)
    if not h or not isinstance(h.get("space"), dict):
        return None
    sp = h["space"]
    if sp.get("active") == "campaign" and sp.get("parked"):
        return result("space", "Campaign date", "fail",
                      "The campaign's date is still parked while a campaign scene is active: the world clock shows the sandbox's date.",
                      "Reload the Gamemaster window (F5): it puts the campaign's date back. If it stays red, tell Claude.")
    if sp.get("active") == "sandbox":
        return result("space", "Campaign date", "info", "A sandbox scene is active: the calendar shows the sandbox's own date; "
                      "the campaign's is parked and comes back when a campaign scene is active.")
    return result("space", "Campaign date", "ok", "The calendar shows the campaign's own date.")


SANDBOX_LAST = os.path.join(HERE, "logs", "sandbox-check-last.json")


def check_sandbox(c, st, path=None):
    """The last Sandbox check (test sandbox Build 2, #36): the macro fires every tool once on the sandbox and writes
    logs\\sandbox-check-last.json. None when it has never run. Red only when the campaign was not left as it was;
    a red tool line is yellow here (its finding is in the sandbox's findings)."""
    try:
        with open(path or SANDBOX_LAST, encoding="utf-8") as f:
            last = json.load(f)
    except Exception:
        return None
    when = last.get("when") or "?"
    green, red = int(last.get("green") or 0), int(last.get("red") or 0)
    if last.get("campaign_ok") is False:
        return result("sandbox", "Sandbox check", "fail",
                      f"The Sandbox check of {when} found the campaign changed after its run: "
                      f"{(last.get('campaign') or {}).get('detail') or 'see its page'}.",
                      "Open http://127.0.0.1:30777/sandbox-check-page and tell Claude.")
    if red:
        return result("sandbox", "Sandbox check", "warn", f"The Sandbox check of {when}: {red} of {green + red} lines red.",
                      "Open http://127.0.0.1:30777/sandbox-check-page; each red line is in the sandbox's findings for Claude.")
    return result("sandbox", "Sandbox check", "ok", f"The Sandbox check of {when}: all {green} lines green, the campaign untouched.")


def check_world(c, st):
    """The world timeline (world timeline Build 1, #30): loaded in the Gamemaster window, and how many events it holds.
    None when the module is older than the line. Never red: play goes on without it, the news only waits."""
    h = fresh_health(c, st)
    if not h or "world" not in h:
        return None
    w = h.get("world")
    if not isinstance(w, dict):
        return result("world", "World timeline", "warn", "The world timeline is not loaded in the Gamemaster window: no world news comes.",
                      "Reload the Gamemaster window (F5). If it stays, tell Claude.")
    if w.get("error") or not w.get("events"):
        return result("world", "World timeline", "warn", f"The world timeline is not running: {w.get('error') or 'it holds no events'}.",
                      "Tell Claude.")
    return result("world", "World timeline", "ok", f"The world timeline is loaded: {w['events']} events.")


def check_ranges(c, st):
    """Weapon ranges on the map (#81): Range Finder on at the pinned version and the band gap fix in place, in the
    Gamemaster window. None when the module is older than the line. Never red: play goes on without the rings."""
    h = fresh_health(c, st)
    if not h or "ranges" not in h:
        return None
    r = h.get("ranges")
    if not isinstance(r, dict):
        return result("ranges", "Weapon ranges", "warn", "The weapon ranges did not load in the Gamemaster window.",
                      "Reload the Gamemaster window (F5). If it stays, tell Claude.")
    pin = c.get("range_finder") or r.get("pinned")
    rf = r.get("rangeFinder") or {}
    problems = []
    if not rf.get("active"):
        problems.append("Range Finder is off, so no range rings show")
    elif pin and rf.get("version") != pin:
        problems.append(f"Range Finder is {rf.get('version')}, not the pinned {pin}")
    elif not r.get("adapter"):
        problems.append("Range Finder is on but does not use the WFRP4e piece")
    if not r.get("gapFix"):
        problems.append("the range band fix is not in place" + (f" ({r['gapFixWhy']})" if r.get("gapFixWhy") else ""))
    if problems:
        return result("ranges", "Weapon ranges", "warn", cap("; ".join(problems)) + ".", "Tell Claude.")
    return result("ranges", "Weapon ranges", "ok", f"Range Finder {rf.get('version')} shows weapon ranges; the band fix is in place.")


def check_encounters(c, st):
    """An encounter on no scene (issue #75): our code always makes one on a scene, so one with none came from somewhere
    else, and the system's round end reads whichever encounter the window views. Named, never deleted. None when there
    is none (or the module is older than the line)."""
    h = fresh_health(c, st)
    enc = (h or {}).get("encounters")
    if not isinstance(enc, dict) or not enc.get("sceneless"):
        return None
    said = []
    for e in enc["sceneless"][:6]:
        n = int(e.get("combatants") or 0)
        said.append(f"{e.get('id')} ({n} combatant{'' if n == 1 else 's'}, {'started' if e.get('started') else 'not started'})")
    more = len(enc["sceneless"]) - len(said)
    return result("encounters", "Encounters", "warn",
                  f"An encounter on no scene is in the world: {', '.join(said)}{f' and {more} more' if more > 0 else ''}. "
                  "Nothing in our code makes one; the round end of a fight reads the encounter the tracker shows.",
                  "Tell Claude: a build removes it after a world backup. Don't delete it by hand during a game.")


def check_marks(c, st, starts=None, catalogue=None):
    """Maps opened as places that are not marked (token placement, 2026-11-26, brief briefs/token-placement.md): the
    placement engine knows their walls but not their furniture, so a token can land on a table. Read from the kept
    starts of the Scene Maker's places (Data/worlds/malus/scene-starts) and the map catalogue."""
    starts = starts or os.path.join(c["foundry_data"], "worlds", "malus", "scene-starts")
    catalogue = catalogue or os.path.join(DM_DIR, "foundry", "map-catalogue.json")
    if not os.path.isdir(starts) or not os.path.exists(catalogue):
        return None
    with open(catalogue, encoding="utf-8-sig") as f:
        maps = {m.get("id"): m for m in json.load(f).get("maps", [])}

    def is_marked(m, floor):
        """A floor of a ready map that is another picture carries marks of its own (Build 2, 2026-11-27)."""
        fl = next((x for x in m.get("floors") or [] if str(x.get("name", "")).lower() == str(floor or "").lower()), None)
        if fl and fl.get("source") and fl.get("source") != m.get("source"):
            return bool(fl.get("marks"))
        return bool(m.get("marks"))
    unmarked = {}
    for path in glob.glob(os.path.join(starts, "*.json")):
        if path.endswith(".before.json"):
            continue
        try:
            with open(path, encoding="utf-8-sig") as f:
                sc = (json.load(f) or {}).get("scene") or {}
        except Exception:
            continue
        flag = ((sc.get("flags") or {}).get("world") or {}).get("sceneMaker") or {}
        mid = flag.get("map")
        if not flag.get("place") or not mid or mid.startswith(("built:", "made:")):
            continue                     # built and made places carry their own marks
        if mid in maps and not is_marked(maps[mid], flag.get("floor")):
            key = f"{mid}, {flag['floor']}" if flag.get("floor") and maps[mid].get("floors") else mid
            unmarked.setdefault(key, []).append(sc.get("name") or "?")
    name = "Map marks"
    if not unmarked:
        return result("marks", name, "ok", "Every map opened as a place is marked: tokens and props keep off its furniture.")
    parts = [f"{k} ({', '.join(sorted(set(v)))})" for k, v in sorted(unmarked.items())]
    return result("marks", name, "info", "Opened as places but not marked (walls known, furniture not): " + "; ".join(parts) + ".",
                  "Nothing to do before play: ask Claude to mark them (token placement Build 2).")


def check_adventures(c, st, folder=None, state_file=None):
    """Long books loaded by part (adventure loader Build 3, issue #55; brief project-files/briefs/adventure-loader.md,
    section 8): a yellow line when a started adventure's current part is the last one loaded and its outline has more,
    so Dustin can say "load the next part" before the party gets there. Reads the packs' pack.json and the DM Helper's
    copy of which adventures are started (state-adventures.json, which the bridge keeps), with the table's own reading
    (adventures.py), so the DM and this line agree. Only the adventure's title and part numbers are said, never a
    part's title (it may give the story away). None when nothing is started."""
    import adventures as AD
    folder = folder or c.get("adventures_dir") or os.path.join(DM_DIR, "adventures")
    state_file = state_file or os.path.join(HERE, "state-adventures.json")
    try:
        with open(state_file, encoding="utf-8-sig") as f:
            state = (json.load(f) or {}).get("campaign") or {}
    except (OSError, ValueError):
        return None
    started = {k: v for k, v in state.items() if isinstance(v, dict) and v.get("state") == "started"}
    if not started:
        return None
    name = "Adventures"
    packs = AD.load(folder)
    behind, fine, missing = [], [], []
    for slug, v in sorted(started.items()):
        p = packs.get(slug)
        if not p:
            missing.append(slug)
            continue
        try:
            n = int(v.get("part") or 1)
        except (TypeError, ValueError):
            n = 1
        of = len(p["parts"]) or 1
        if AD.last_loaded(p, n):
            behind.append(f"The next part of {p['title']} is not loaded (the party is in part {n} of {of}, the last one loaded)")
        else:
            fine.append(f"{p['title']}, part {n} of {of}")
    detail = "; ".join(behind + ([f"Started but its pack is not in the DM kit: {', '.join(missing)}"] if missing else [])
                       + (["Started: " + "; ".join(fine)] if fine else [])) + "."
    if not (behind or missing):
        return result("adventures", name, "ok", detail)
    fix = (['Tell Claude "load the next part" of it in the project chat, between game nights.'] if behind else []) + \
          (["Tell Claude about the missing pack."] if missing else [])
    return result("adventures", name, "warn", detail, " ".join(fix) + " The game plays fine meanwhile: the DM says so if the "
                  "party gets there first, and a missing pack only means no scene notes for it.")


def check_lookups(c, st, kit=None):
    """The guide's look-ups (#89, brief project-files/briefs/guide-lookups.md): every part guide/parts.json lists is
    there. A missing one means the DM is sent to a file that is not there (red); a missing parts.json means code brings
    no look-ups, while the guide's own table still names them (yellow)."""
    import pages as PG
    kit = kit or DM_DIR
    name = "Guide look-ups"
    if not os.path.isfile(os.path.join(kit, "guide", "parts.json")):
        return result("lookups", name, "warn", "guide\\parts.json is missing: code brings no look-ups on the DM's prompt.",
                      "Tell Claude: the guide's look-ups list is missing from the DM kit.")
    parts = PG.load(kit)
    missing = [p["file"] for p in parts if not os.path.isfile(os.path.join(kit, *p["file"].split("/")))]
    if not parts or missing:
        what = ", ".join(missing[:6]) + (f" and {len(missing) - 6} more" if len(missing) > 6 else "") if missing else "none listed"
        return result("lookups", name, "fail", f"Look-ups the DM is sent to are not there: {what}.",
                      "Tell Claude which files are missing; the DM still plays, but it cannot read those steps.")
    brought = sum(1 for p in parts if p.get("event"))
    tied = sum(1 for p in parts if p.get("tool"))
    return result("lookups", name, "ok", f"{len(parts)} look-ups there, {brought} brought by code at their moment, "
                                         f"{tied} with a helper's answer.")


def check_cards(c, st, kit=None):
    """World cards and scene summaries (#114, brief project-files/briefs/world-cards.md): the cards on file in each mode
    (world\\, sandbox\\world\\) and the newest night of scene summaries. Read off the files, so it works with the
    bridge down. Yellow when a card's lines can never work as written (world_cards.lint): the DM still plays."""
    import world_cards as WC
    kit = kit or DM_DIR
    name = "World cards"
    parts, problems, nights = [], [], []
    for label, top in (("campaign", ()), ("sandbox", ("sandbox",))):
        cards = WC.load(os.path.join(kit, *top, "world"))
        parts.append(f"{len(cards)} in the {label}")
        problems += [f"{label}: {line}" for line in WC.lint(cards, WC.slugs(os.path.join(kit, *top, "npcs")))]
        folder = os.path.join(kit, *top, "scenes")
        files = sorted(n for n in os.listdir(folder) if re.fullmatch(r"\d{4}-\d{2}-\d{2}\.md", n)) if os.path.isdir(folder) else []
        if files:
            n = len(WC.read_scenes(os.path.join(folder, files[-1])))
            nights.append(f"{n} on the {label}'s last night played ({files[-1][:-3]})")
    scenes = "scene summaries: " + ", ".join(nights) if nights else "no scene summaries written yet"
    detail = "Cards on file: " + ", ".join(parts) + "; " + scenes + "."
    if problems:
        more = f" and {len(problems) - 3} more" if len(problems) > 3 else ""
        return result("cards", name, "warn", detail + " Not right as written: " + "; ".join(problems[:3]) + more + ".",
                      "Tell Claude which cards: the DM plays on, but those words or ties never bring a card.")
    return result("cards", name, "ok", detail)


def check_reading(c, st, get=get_json, kit=None):
    """The start-of-session reading (campaign memory, map #3 ticket #8; brief project-files/briefs/campaign-memory.md):
    what the DM reads in full before a session, counted against 60,000 characters with a share a part (reading.py).
    The bridge's count has the active list and the table's state in it; with the bridge down the files alone are
    counted. Green under every share, yellow naming the part that is over. Never red and never a reason to wait:
    nothing is lost while a part is over, the DM only reads more than it should."""
    import reading as RG
    name = "Start-of-session reading"
    r, how = None, ""
    if st.get("health") is not None:
        try:
            r = get(c["bridge_url"] + "/reading?mode=campaign")
        except Exception:
            r = None
    if not (isinstance(r, dict) and r.get("ok") and isinstance(r.get("parts"), list)):
        r = RG.measure_files(kit or DM_DIR)
        how = " (the files alone: the active list and the table's state are counted when the DM runs)"
    elif not r.get("status_seen"):
        how = " (the table's state is counted once a session has started)"
    detail = f"{r['total']:,} of {r['limit']:,} characters"
    if r["state"] == "ok":
        return result("reading", name, "ok", f"{detail}, every part within its share{how}.")
    over = [p for p in r["parts"] if p.get("over")]
    what = "; ".join(f"{p['name']} is {p['chars']:,} of {p['share']:,}" for p in over) or "the whole is over the limit"
    return result("reading", name, "warn", f"{detail}{how}. Over its share: {what}.",
                  "Nothing to do before play, and nothing is lost: the DM reads more than it should at the start. "
                  "Tell Claude which part is over.")


def check_meaning(c, st, cache=None, config=None, installed=None):
    """Matching by meaning (world cards #114 Build 3, meaning.py): the switch in world-config.json, and what the bridge
    last wrote to panel\\cache\\meaning-status.json (the model's state, the threshold the test file gave, how it scored,
    the last prompt's time). Read off files, so it works with the bridge down. Plain code with a small search model,
    not one of the MAGI: no MAGI row. Yellow when it is on but not working: the DM still plays, by names only."""
    import importlib.util
    import meaning as MN
    name = "Meaning match"
    conf = MN.load_config(config or os.path.join(HERE, "world-config.json"))
    if not conf["meaning"]:
        return result("meaning", name, "info", "Off in world-config.json: cards come to the DM by name only.")
    s = MN.read_status(cache or os.path.join(HERE, "cache")) or {}
    have = installed if installed is not None else importlib.util.find_spec("fastembed") is not None
    install = "Tell Claude: the install is node dm-kit/build-test/world-cards/install-meaning.mjs (PC step)."
    state = s.get("state")
    if state == "ready":
        p, o = s.get("paraphrases") or [None, None], s.get("ordinary") or [None, None]
        bits = [f"On: {s.get('model')} on the processor",
                f"threshold {s.get('threshold')}" + (" (pinned in world-config.json)" if s.get("pinned") else " from the test file")]
        if p[1]:
            bits.append(f"{p[0]} of {p[1]} test paraphrases found, {o[0]} of {o[1]} ordinary lines matched")
        if s.get("last_ms") is not None:
            bits.append(f"last prompt {s['last_ms']:.0f} ms")
        if s.get("skips"):
            bits.append(f"{s['skips']} prompt(s) went without it (slow or busy)")
        detail = "; ".join(bits) + "."
        if p[1] and p[0] is not None and p[0] < MN.PASS_BAR:
            return result("meaning", name, "warn", detail + f" It finds too few of the test file's paraphrases ({MN.PASS_BAR} is the bar).",
                          "Tell Claude: the DM still plays, by names, with a few guesses.")
        return result("meaning", name, "ok", detail)
    if state in ("missing", "failed"):
        return result("meaning", name, "warn", f"On, but {'not installed' if state == 'missing' else 'not working'}: "
                      f"{s.get('error') or 'no reason given'}. Cards come to the DM by name only.",
                      install if state == "missing" else "Tell Claude.")
    if not have:
        return result("meaning", name, "warn", "On, but fastembed is not installed in this Python: cards come to the DM by name only.",
                      install)
    return result("meaning", name, "info", "On; the bridge has not loaded the model yet (it loads in the background "
                                           "when the bridge starts). Cards come by name until then.")


def check_tone(c, st, path=None):
    """The Tone line (world cards #114 Build 2, tone.py): while Dustin has one set, a row says so, with its date and
    words ("Campaign: Tone set since <date>: <text>."), so a mood line is never left on by mistake. No row while none is
    set. Read off panel\\tone.json, so it works with the bridge down."""
    import tone as TN
    words = TN.shown(TN.Tone(path or os.path.join(HERE, "tone.json")))
    if not words:
        return None
    return result("tone", "Tone line", "info", words + " Every story prompt of that mode ends with it.",
                  "Clear it with the Tone button in the DM panel when the mood has passed.")


def check_versions(c, st, last):
    h = fresh_health(c, st)
    if not h:
        return result("versions", "Versions", "info", "Shown once the Gamemaster window is connected.")
    now = {"Foundry": h.get("foundry"), "game system": (h.get("system") or {}).get("version")}
    for m, v in (h.get("modules") or {}).items():
        if m in c["required_modules"] or re.search(c["mcp_module_pattern"], m, re.I) or m.startswith("wfrp4e"):
            now[m] = v.get("version") if isinstance(v, dict) else v
    st["versions"] = now
    pin = c.get("system_pin")
    if pin and now["game system"] and now["game system"] != pin:
        return result("versions", "Versions", "warn", f"The game system is {now['game system']}, and the fights and tests are built on {pin}.",
                      "Tell Claude before you play: rolls or fights may go wrong.")
    old = (last or {}).get("versions") or {}
    changed = [f"{k} {old[k]} to {v}" for k, v in now.items() if k in old and old[k] != v]
    if changed:
        return result("versions", "Versions", "info", "Updated since the last check: " + "; ".join(changed) + ".")
    return result("versions", "Versions", "info", f"Foundry {now['Foundry']}, game system {now['game system']}; nothing updated since the last check.")


ORDER = ["foundry", "backup", "repo", "disk", "restart", "bridge", "claude", "plan", "gm", "inside", "mcp", "voice", "log", "notes", "net", "music", "rules",
         "local", "hand", "gate", "rulezero", "oldfacts", "vote", "fight", "rolls", "blows", "gather", "do", "marks", "space", "sandbox", "world", "ranges", "encounters", "adventures", "lookups", "cards", "reading", "meaning", "tone", "tastes", "practice", "players", "versions"]


def run_checks(c, st, last, speak, only=None, voice_done=False):
    funcs = {
        "foundry": check_foundry, "backup": check_backup, "repo": check_repo, "disk": check_disks, "restart": check_restart, "bridge": check_bridge,
        "claude": check_claude, "plan": check_plan, "gm": check_gm, "inside": check_inside, "mcp": check_mcp,
        "voice": lambda c, st: check_voice(c, st, speak and not voice_done), "log": check_action_log,
        "notes": check_notes, "net": check_internet, "music": check_music, "rules": check_rules, "local": check_local, "hand": check_hand,
        "gate": check_gate, "rulezero": check_rule_zero, "oldfacts": check_old_facts, "vote": check_vote, "fight": check_fight, "rolls": check_rolls, "blows": check_blows, "gather": check_gather, "do": check_do,
        "marks": check_marks, "space": check_space, "sandbox": check_sandbox, "world": check_world, "ranges": check_ranges, "encounters": check_encounters,
        "adventures": check_adventures, "lookups": check_lookups, "cards": check_cards, "reading": check_reading, "meaning": check_meaning, "tone": check_tone, "tastes": check_tastes,
        "practice": check_practice,
        "players": check_players, "versions": lambda c, st: check_versions(c, st, last),
    }
    out = {}
    for k in ORDER:
        if only is not None and k not in only:
            continue
        try:
            r = funcs[k](c, st)
        except Exception as e:
            r = result(k, k, "warn", f"The check itself failed ({e.__class__.__name__}: {e}).", "Tell Claude.")
        if r:
            out[k] = r
    return out


# ---------- the MAGI board (spec #112, brief project-files/briefs/magi-names.md) ----------
# The kit's three AI minds, one name per model: Melchior 1 the local model, Balthasar 2 Haiku 5.5, Casper 3 Sonnet 5.5.
# The names show on Dustin's page only; players (and the DM, through check-last.json) keep "The DM", "Rules clerk",
# "Table help". Code (blows, Do lines, gather) is no mind; the practice stand-ins and judge are outside the MAGI.
MELCHIOR, BALTHASAR, CASPER = "Melchior 1", "Balthasar 2", "Casper 3"
MAGI_ROWS = {             # row id: (the mind that runs it, the job's short name on the MAGI row)
    "local": (MELCHIOR, "scribe"),
    "hand": (BALTHASAR, "table hand"), "gate": (BALTHASAR, "gatekeeper"),
    "rulezero": (BALTHASAR, "Rule Zero check"), "oldfacts": (BALTHASAR, "old facts check"), "rules": (BALTHASAR, "rules clerk"),
    "rolls": (BALTHASAR, "roll desk"), "fight": (BALTHASAR, "fight desk"),
    "claude": (CASPER, "Claude sign-in"),
}
TROUBLE = ("fail", "wait", "warn")       # worst first; info is no trouble (a switched-off job, a can't-tell)


def worst(states):
    return next((s for s in TROUBLE if s in states), "ok")


def standin_switches(here=HERE):
    """Are the switches that let Balthasar keep the scribe's notes while Melchior is off all on (table_hand.standin_due:
    the table hand and its scribe_standin, the Scribe and its notes)? Read from hand-config.json and local-config.json,
    never written; a missing file or key counts as on, its default."""
    def read(name):
        try:
            with open(os.path.join(here, name), encoding="utf-8-sig") as f:
                d = json.load(f)
            return d if isinstance(d, dict) else {}
        except (OSError, ValueError):
            return {}
    hand, local = read("hand-config.json"), read("local-config.json")
    return all(cfg.get(k, True) is not False
               for cfg, k in ((hand, "on"), (hand, "scribe_standin"), (local, "enabled"), (local, "scribe")))


def magi_row(res, standin=True):
    """The MAGI row: each mind ready, off, standing in or in trouble, read off the rows this check already made (res,
    by id), no new calls. Every Haiku and Sonnet job runs inside the bridge, so with the bridge down Balthasar and
    Casper are off. Balthasar 2 is in trouble when one of its rows is; Casper 3 when Claude is signed out or the plan is
    used up (a sign-in running out soon, or a plan close to its limit, is still ready). Melchior 1 is ready only while the
    local model runs; off, it says Balthasar stands in when standin (its switches, standin_switches) is on and the table
    hand can. The row's mark is the worst of Balthasar's and Casper's; Melchior off is no trouble."""
    state_of = lambda k: (res.get(k) or {}).get("state")
    bridge = state_of("bridge")
    off = ("off", bridge if bridge in TROUBLE else "wait")
    bad = {job: state_of(k) for k, (mind, job) in MAGI_ROWS.items() if mind == BALTHASAR and state_of(k) in TROUBLE}
    if bad:
        balthasar = (f"trouble ({', '.join(bad)})", worst(bad.values()))
    else:
        balthasar = ("ready", "ok") if bridge == "ok" else off
    if state_of("claude") == "fail":
        casper = ("trouble (Claude sign-in)", "fail")
    elif state_of("plan") == "fail":
        casper = ("trouble (Claude plan)", "fail")
    else:
        casper = ("ready", "ok") if bridge == "ok" else off
    if state_of("local") == "ok":
        melchior = "ready"
    elif standin and bridge == "ok" and state_of("hand") not in TROUBLE:
        melchior = "off: Balthasar standing in"
    else:
        melchior = "off"
    detail = f"MELCHIOR 1 {melchior} · BALTHASAR 2 {balthasar[0]} · CASPER 3 {casper[0]}."
    if bridge != "ok":
        detail += " Balthasar and Casper run inside the DM's bridge, which isn't running."
    state = worst([balthasar[1], casper[1]])
    return result("magi", "MAGI", state, detail, "The rows below say what to do." if state != "ok" else "")


def board(res, standin=None):
    """The page's rows: the MAGI row first, then each check in ORDER with its mind's name in front of its title."""
    rows = [dict(r, name=f"{MAGI_ROWS[r['id']][0]}: {r['name']}") if r["id"] in MAGI_ROWS else r
            for r in (res[k] for k in ORDER if k in res)]
    return [magi_row(res, standin_switches() if standin is None else standin)] + rows


# ---------- the report ----------
MARK = {"ok": ("&#10004;", "ok"), "warn": ("!", "warn"), "fail": ("&#10008;", "fail"), "wait": ("&#8230;", "wait"), "info": ("i", "info")}


def summary_line(results, final):
    results = [r for r in results if r["id"] != "magi"]          # the MAGI row repeats the rows under it
    bad = [r for r in results if r["state"] == "fail" or (final and r["state"] == "wait")]
    waiting = [r for r in results if r["state"] == "wait"]
    warns = [r for r in results if r["state"] == "warn"]
    if bad:
        return f"{len(bad)} thing{'s' if len(bad) > 1 else ''} need{'' if len(bad) > 1 else 's'} fixing", "fail"
    if waiting:
        return "Still checking...", "wait"
    if warns:
        return f"Ready to play, with {len(warns)} thing{'s' if len(warns) > 1 else ''} to look at", "warn"
    return "Ready to play", "ok"


def render(results, final, when=None, page="Check Malus", headline=None):
    """The green and red page. page names it (the tab's title); headline is (text, state) in place of the summary line
    (the Sandbox check's page, sandbox_check.py)."""
    when = when or time.strftime("%H:%M:%S")
    if final:
        results = [dict(r, state="fail") if r["state"] == "wait" else r for r in results]
    title, cls = headline or summary_line(results, final)
    rows = []
    for r in results:
        mark, mc = MARK[r["state"]]
        fix = f'<div class="fix">{html.escape(r["fix"])}</div>' if r["fix"] and r["state"] in ("fail", "warn", "wait") else ""
        rows.append(f'<div class="row {mc}"><div class="mark">{mark}</div><div class="body"><div class="name">{html.escape(r["name"])}</div>'
                    f'<div class="detail">{html.escape(r["detail"])}</div>{fix}</div></div>')
    refresh = "" if final else '<meta http-equiv="refresh" content="3">'
    return f"""<!doctype html><html lang="en"><head><meta charset="utf-8">{refresh}
<meta name="viewport" content="width=device-width, initial-scale=1"><title>{html.escape(page)}</title>
<style>
:root{{--bg:#16130f;--card:#221d17;--line:#3a3127;--text:#efe6d6;--dim:#b3a58f;--ok:#6fbf73;--warn:#e0b04a;--fail:#e0604f;--wait:#8a8f99;--info:#7ea6d8}}
body{{margin:0;background:var(--bg);color:var(--text);font:15px/1.45 "Segoe UI",system-ui,sans-serif}}
main{{max-width:760px;margin:0 auto;padding:18px 16px 30px}}
h1{{font-size:22px;margin:0 0 2px}} .sub{{color:var(--dim);font-size:13px;margin-bottom:14px}}
h1.ok{{color:var(--ok)}} h1.warn{{color:var(--warn)}} h1.fail{{color:var(--fail)}} h1.wait{{color:var(--dim)}}
.row{{display:flex;gap:12px;background:var(--card);border:1px solid var(--line);border-radius:8px;padding:10px 12px;margin:6px 0}}
.mark{{flex:0 0 26px;height:26px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:700;color:#111}}
.ok .mark{{background:var(--ok)}} .warn .mark{{background:var(--warn)}} .fail .mark{{background:var(--fail)}} .wait .mark{{background:var(--wait)}} .info .mark{{background:var(--info)}}
.body{{min-width:0}} .name{{font-weight:600}} .detail{{color:var(--dim);overflow-wrap:anywhere}}
.fix{{margin-top:4px;color:var(--text)}} .fix::before{{content:"Fix: ";font-weight:600;color:var(--warn)}}
.fail .fix::before{{color:var(--fail)}}
</style></head><body><main>
<h1 class="{cls}">{html.escape(title)}</h1>
<div class="sub">{'Checked' if final else 'Checking'} at {when}{'' if final else '. This page updates by itself.'}</div>
{''.join(rows)}
</main></body></html>"""


def write(res, final, st):
    """The page (board: the MAGI row and the minds' names) and, when final, check-last.json: the rows as they are,
    with no MAGI row and no mind's name (the DM reads it at a session's start, and the names are Dustin's alone)."""
    os.makedirs(os.path.dirname(REPORT), exist_ok=True)
    tmp = REPORT + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        f.write(render(board(res), final))
    os.replace(tmp, REPORT)
    if final:
        data = {"t": time.time(), "when": time.strftime("%Y-%m-%d %H:%M"),
                "results": [res[k] for k in ORDER if k in res],
                "versions": st.get("versions") or (load_last() or {}).get("versions")}
        with open(LAST, "w", encoding="utf-8") as f:
            json.dump(data, f, indent=1)


def load_last():
    try:
        with open(LAST, encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return None


def open_page():
    try:
        os.startfile(REPORT)                      # Windows: the default browser
    except Exception:
        pass


def main(argv):
    c = load_config()
    once, speak = "--once" in argv, "--no-voice" not in argv
    want_open, if_problems = "--open" in argv, "--open-if-problems" in argv
    last = load_last()
    st = {}
    res = run_checks(c, st, last, speak)
    voice_done = res.get("voice", {}).get("state") not in ("wait",)
    write(res, once, st)
    if want_open:
        open_page()
    end = time.time() + c["retry_for_seconds"]
    while not once and time.time() < end and any(r["state"] in ("wait", "fail") for r in res.values()):
        time.sleep(c["retry_seconds"])
        redo = [k for k, r in res.items() if r["state"] in ("wait", "fail")]
        # what depends on the GM window or the bridge is looked at again with them
        redo += [k for k in ("inside", "players", "versions", "local", "hand", "gate", "rulezero", "oldfacts", "log") if k in res and k not in redo]
        if "voice" in redo and voice_done:
            redo.remove("voice")
        st.pop("health", None)
        if "bridge" not in redo:
            redo.append("bridge")
        new = run_checks(c, st, last, speak, only=set(redo), voice_done=voice_done)
        res.update(new)
        if "voice" in new and new["voice"]["state"] != "wait":
            voice_done = True
        write(res, False, st)
    final = [res[k] for k in ORDER if k in res]
    write(res, True, st)
    bad = any(r["state"] in ("fail", "wait") for r in final)
    if if_problems and bad and not want_open:
        open_page()
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
