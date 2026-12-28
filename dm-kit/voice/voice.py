"""Malus DM narrator voice.

Run by Claude Code as a Stop hook: reads the DM's last reply and speaks it
with a Microsoft neural voice (edge-tts), without blocking the game.

  python voice.py           hook mode (reads hook JSON on stdin)
  python voice.py --say "x" speak some text (for testing)
  python voice.py --stop    stop whatever is being spoken
"""
import json, os, re, subprocess, sys, tempfile, time

# edge-tts lives in the per-user site-packages. When this runs from a process started
# without APPDATA (e.g. the panel bridge launched hidden), Python can't find that folder,
# so add it by hand.
_roamings = [os.environ.get("APPDATA"), os.path.expanduser(r"~\AppData\Roaming")]
if os.environ.get("LOCALAPPDATA"):
    _roamings.append(os.path.join(os.path.dirname(os.environ["LOCALAPPDATA"]), "Roaming"))
if "\\AppData\\Local\\" in sys.executable:   # Python installed per-user: ...\AppData\Local\Programs\Python
    _roamings.append(sys.executable.split("\\AppData\\Local\\")[0] + "\\AppData\\Roaming")
# pip run from inside the Claude desktop app lands in its MSIX package's virtualized Roaming,
# which a detached process outside the package can't see. Look there too.
import glob as _glob
_roamings += _glob.glob(os.path.expanduser(r"~\AppData\Local\Packages\Claude_*\LocalCache\Roaming"))
for _r in filter(None, _roamings):
    _usersite = os.path.join(_r, "Python", f"Python{sys.version_info[0]}{sys.version_info[1]}", "site-packages")
    if os.path.isdir(_usersite):
        if _usersite not in sys.path:
            sys.path.append(_usersite)

HERE = os.path.dirname(os.path.abspath(__file__))
CONFIG = os.path.join(HERE, "voice-config.json")
TMP = os.path.join(tempfile.gettempdir(), "malus-voice")
PIDFILE = os.path.join(TMP, "speaking.pid")
LOG = os.path.join(TMP, "voice.log")
os.makedirs(TMP, exist_ok=True)

DEFAULTS = {"enabled": True, "voice": "en-GB-RyanNeural", "rate": "-5%", "pitch": "-5Hz", "volume": "+0%",
            "output": "speakers",  # "speakers", "foundry" or "both"
            "foundry_data": r"B:\Malus\FoundryVTT\Data"}
FOUNDRY_KEEP = 1000  # clips left in Data\malus-narrator: each DM chat message has a play button (issue #25), a reply is several beat clips


def log(msg):
    try:
        with open(LOG, "a", encoding="utf-8") as f:
            f.write(time.strftime("%H:%M:%S ") + msg + "\n")
    except Exception:
        pass


def config():
    cfg = dict(DEFAULTS)
    try:
        with open(CONFIG, encoding="utf-8") as f:
            cfg.update(json.load(f))
    except Exception:
        pass
    return cfg


def foundry_dir(cfg):
    return os.path.join(cfg["foundry_data"], "malus-narrator")


def foundry_publish(cfg, clip=None, stop=False):
    """Tell the Malus Narrator module (Foundry) to play a clip, or to stop."""
    d = foundry_dir(cfg)
    os.makedirs(d, exist_ok=True)
    feed = {"id": f"{time.time():.3f}", "stop": stop}
    if clip:
        feed["src"] = "malus-narrator/" + os.path.basename(clip)
    tmp = os.path.join(d, "latest.json.tmp")
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(feed, f)
    os.replace(tmp, os.path.join(d, "latest.json"))
    clips = sorted((p for p in os.listdir(d) if p.endswith(".mp3")),
                   key=lambda p: os.path.getmtime(os.path.join(d, p)))
    for old in clips[:-FOUNDRY_KEEP]:
        try:
            os.remove(os.path.join(d, old))
        except Exception:
            pass


def stop_speaking():
    cfg = config()
    if cfg["output"] in ("foundry", "both") and os.path.isdir(foundry_dir(cfg)):
        try:
            foundry_publish(cfg, stop=True)
        except Exception as e:
            log(f"foundry stop error: {e!r}")
    try:
        with open(PIDFILE) as f:
            pid = f.read().strip()
        if pid:
            subprocess.run(["taskkill", "/T", "/F", "/PID", pid], capture_output=True)
    except Exception:
        pass
    try:
        os.remove(PIDFILE)
    except Exception:
        pass


def last_reply_from_transcript(path):
    for _ in range(10):  # transcript can lag a moment behind the hook
        try:
            with open(path, encoding="utf-8") as f:
                lines = f.readlines()
        except Exception:
            return ""
        for line in reversed(lines):
            try:
                e = json.loads(line)
            except Exception:
                continue
            if e.get("type") == "user":
                content = (e.get("message") or {}).get("content")
                if isinstance(content, str) or any(
                    isinstance(c, dict) and c.get("type") == "text" for c in (content or [])
                ):
                    break  # reached the player's message: nothing new to say yet
            if e.get("type") == "assistant":
                parts = [c.get("text", "") for c in (e.get("message") or {}).get("content", [])
                         if isinstance(c, dict) and c.get("type") == "text"]
                text = "\n".join(p for p in parts if p.strip())
                if text:
                    return text
        time.sleep(0.3)
    return ""


def clean(text):
    """Keep the story, drop the mechanics and markdown."""
    text = re.sub(r"```.*?```", " ", text, flags=re.S)
    # private [whisper Name] ... [/whisper] notes are never read aloud to the table
    text = re.sub(r"\[whisper\b[^\]]*\].*?(?:\[/whisper\]|$)", " ", text, flags=re.S | re.I)
    out = []
    for line in text.splitlines():
        s = line.strip()
        if not s or s.startswith(("|", ">", "---", "***")):
            continue  # tables, blockquoted mechanics, rules
        s = re.sub(r"^#+\s*", "", s)
        s = re.sub(r"^[-*+]\s+", "", s)
        s = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", s)
        s = re.sub(r"[*_`~]", "", s)
        s = re.sub(r"\b\d*d\d+\b", "", s)
        out.append(s)
    return re.sub(r"\s+", " ", " ".join(out)).strip()


def replay(name):
    """Play an earlier clip again (name without .mp3). Returns False if it's gone."""
    cfg = config()
    clip = os.path.join(foundry_dir(cfg), os.path.basename(name) + ".mp3")
    if not os.path.exists(clip):
        return False
    stop_speaking()
    os.utime(clip)                       # replayed clips count as recent, so they aren't pruned first
    foundry_publish(cfg, clip)
    return True


def launch(text, clip_name=None):
    """Speak in a detached process so the hook returns at once.
    clip_name names the Foundry clip so the panel can replay it later."""
    stop_speaking()
    fd, path = tempfile.mkstemp(suffix=".txt", dir=TMP)
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        f.write(text)
    flags = 0x00000008 | 0x00000200 | 0x08000000  # DETACHED | NEW_GROUP | NO_WINDOW
    exe = sys.executable
    w = os.path.join(os.path.dirname(exe), "pythonw.exe")
    if os.path.exists(w):
        exe = w
    p = subprocess.Popen([exe, os.path.abspath(__file__), "--speak-file", path] + ([clip_name] if clip_name else []),
                         creationflags=flags, close_fds=True)
    with open(PIDFILE, "w") as f:
        f.write(str(p.pid))


CAST = os.path.join(HERE, "cast.json")
# {Name} "speech"  (also {Name/f} or {Name/m} to hint the gender of an NPC not in the cast yet)
SPEECH = re.compile(r"\{([^{}]{1,60})\}\s*[:,-]?\s*([\"“])(.+?)([\"”]|$)", re.S)


def load_cast():
    try:
        with open(CAST, encoding="utf-8") as f:
            return json.load(f)
    except Exception as e:
        log(f"cast.json error: {e!r}")
        return {}


def voice_for(name, cast, cfg):
    """Return the edge-tts settings for a speaker name."""
    name, _, hint = name.partition("/")
    key = name.strip().lower()
    chars = cast.get("characters", {})
    for full, v in chars.items():
        names = [full] + v.get("aliases", [])
        if any(key == n.lower() for n in names):
            return v
    for full, v in chars.items():   # "Hans" matches "Hans Jinkerst"
        if key and (full.lower().split()[0] == key or key.split()[0] == full.lower().split()[0]):
            return v
    pool = cast.get("unknown_female" if hint.strip().lower().startswith("f") else "unknown_male") or [cfg["voice"]]
    pick = pool[sum(map(ord, key)) % len(pool)]     # same unknown name -> same voice every time
    return {"voice": pick, "eleven": ""}


def segments(text, cfg):
    """Split cleaned text into (settings, words) parts: narrator, then each tagged NPC line."""
    cast = load_cast()
    narr = dict(cfg, **cast.get("narrator", {}))
    narr["_entry"], narr["_female"] = cast.get("narrator", {}), False
    out, pos = [], 0
    for m in SPEECH.finditer(text):
        before = text[pos:m.start()].strip()
        if before:
            out.append((narr, before))
        v = dict(narr, rate="+0%", pitch="+0Hz")
        entry = voice_for(m.group(1), cast, cfg)
        v.update({k: x for k, x in entry.items() if k in ("voice", "rate", "pitch", "volume")})
        v["_entry"] = dict(entry, eleven=entry.get("eleven") or m.group(1).split("/")[0].strip())
        v["_female"] = m.group(1).partition("/")[2].strip().lower().startswith("f") or entry.get("gender") == "female"
        words = m.group(3).strip()
        if words:
            out.append((v, words))
        pos = m.end()
    rest = re.sub(r"\{[^{}]{1,60}\}", "", text[pos:]).strip()
    if rest:
        out.append((narr, rest))
    return out


async def patiently(make, waits=(1.5, 4)):
    """What make() renders, asked again after each wait when the free voice service sends no sound: after some hundred clips
    in an evening it leaves out more and more of them (74 of 171 in the third campaign rehearsal, 2026-12-26)."""
    import asyncio
    for wait in waits:
        try:
            return await make()
        except Exception as e:
            log(f"no sound from the voice service, asked again in {wait} s: {e!r}")
            await asyncio.sleep(wait)
    return await make()


def synth(parts, mp3):
    """Render each part with its voice and join the MP3s into one clip.
    ElevenLabs when a key is set up (voice-config "engine": auto/elevenlabs), else free edge-tts."""
    engine = config().get("engine", "auto")
    if engine in ("auto", "elevenlabs"):
        import eleven
        s = eleven.settings()
        if s:
            try:
                audio = eleven.render([(v.get("_entry", {}), w, v.get("_female", False)) for v, w in parts], s)
                with open(mp3, "wb") as f:
                    f.write(audio)
                return
            except Exception as e:
                log(f"elevenlabs failed, using free voices: {e!r}")
    import asyncio, edge_tts

    async def one(v, words):
        audio = bytearray()
        async for chunk in edge_tts.Communicate(words, v["voice"], rate=v.get("rate", "+0%"),
                                                pitch=v.get("pitch", "+0Hz"), volume=v.get("volume", "+0%")).stream():
            if chunk["type"] == "audio":
                audio += chunk["data"]
        return bytes(audio)

    async def run():
        return await asyncio.gather(*(patiently(lambda v=v, w=w: one(v, w)) for v, w in parts))

    with open(mp3, "wb") as f:
        for audio in asyncio.run(run()):
            f.write(audio)


def render_beats(job_path):
    """Render each beat of a DM reply to its own Foundry clip, in order, without playing them.
    Each login plays them from its own queue as the DM's chat messages arrive (chat-story.js, issue #25)."""
    cfg = config()
    with open(job_path, encoding="utf-8") as f:
        job = json.load(f)
    os.remove(job_path)
    d = foundry_dir(cfg)
    os.makedirs(d, exist_ok=True)
    for item in job:
        words = clean(item.get("say", ""))
        if not words:
            continue
        tmp = os.path.join(TMP, item["clip"] + ".mp3")
        try:
            synth(segments(words, cfg), tmp)
            shutil_copy(tmp, os.path.join(d, item["clip"] + ".mp3.part"))
            os.replace(os.path.join(d, item["clip"] + ".mp3.part"), os.path.join(d, item["clip"] + ".mp3"))
        except Exception as e:
            log(f"beat render error {item['clip']}: {e!r}")
        finally:
            try:
                os.remove(tmp)
            except Exception:
                pass


def shutil_copy(a, b):
    import shutil
    shutil.copyfile(a, b)


def speak_file(path, clip_name=None):
    cfg = config()
    with open(path, encoding="utf-8") as f:
        text = f.read()
    os.remove(path)
    mp3 = path[:-4] + ".mp3"
    synth(segments(text, cfg), mp3)
    if cfg["output"] in ("foundry", "both"):
        try:
            import shutil
            clip = os.path.join(foundry_dir(cfg), (clip_name or time.strftime("%Y%m%d-%H%M%S")) + ".mp3")
            os.makedirs(foundry_dir(cfg), exist_ok=True)
            shutil.copyfile(mp3, clip)
            foundry_publish(cfg, clip)
        except Exception as e:
            log(f"foundry error: {e!r}")
    if cfg["output"] not in ("speakers", "both"):
        os.remove(mp3)
        return
    ps = (
        "Add-Type -AssemblyName PresentationCore;"
        "$p = New-Object System.Windows.Media.MediaPlayer; $p.Volume = 1.0;"
        f"$p.Open([uri]'{mp3}');"
        "$n=0; while(-not $p.NaturalDuration.HasTimeSpan -and $n -lt 100){Start-Sleep -Milliseconds 100; $n++};"
        "$p.Play();"
        "Start-Sleep -Milliseconds ([int]$p.NaturalDuration.TimeSpan.TotalMilliseconds + 300);"
        "$p.Close()"
    )
    subprocess.run(["powershell", "-NoProfile", "-WindowStyle", "Hidden", "-Command", ps],
                   creationflags=0x08000000)
    try:
        os.remove(mp3)
    except Exception:
        pass


def main():
    args = sys.argv[1:]
    try:
        if args[:1] == ["--stop"]:
            stop_speaking()
        elif args[:1] == ["--speak-file"]:
            speak_file(args[1], args[2] if len(args) > 2 else None)
        elif args[:1] == ["--say"]:
            launch(" ".join(args[1:]))
        elif args[:1] == ["--render-beats"]:
            render_beats(args[1])
        elif args[:1] == ["--refresh-eleven"]:
            import eleven
            st = eleven.settings()
            if st:
                vs = eleven.voices(st["api_key"], refresh=True)
                print("ElevenLabs voices in your account:")
                for v in sorted(vs.values(), key=lambda v: v["name"]):
                    print(f"  {v['name']} ({v['desc']})")
        elif args[:1] == ["--voices"]:
            import asyncio, edge_tts
            for v in sorted(asyncio.run(edge_tts.list_voices()), key=lambda v: v["ShortName"]):
                if v["Locale"].startswith("en-"):
                    print(v["ShortName"], v["Gender"])
        else:
            if not config().get("enabled", True) or os.environ.get("MALUS_PANEL"):
                return  # the Foundry panel's bridge speaks its own replies
            data = json.loads(sys.stdin.read() or "{}")
            text = data.get("last_assistant_message") or ""
            if not text and data.get("transcript_path"):
                text = last_reply_from_transcript(data["transcript_path"])
            text = clean(text)
            if text:
                launch(text)
    except Exception as e:
        log(f"error: {e!r}")


if __name__ == "__main__":
    main()
