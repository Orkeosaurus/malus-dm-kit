"""ElevenLabs engine for the Malus narrator.

Used when voice\\elevenlabs.json holds an API key (set-elevenlabs-key.cmd writes it) and
voice-config.json "engine" is "auto" or "elevenlabs". Voices are chosen by name in cast.json
("eleven": "George") and looked up in your ElevenLabs account. If anything fails (no key,
out of credits, network), voice.py falls back to the free edge-tts voices.
"""
import json, os, time, urllib.error, urllib.request
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
KEYFILE = os.path.join(HERE, "elevenlabs.json")
VOICECACHE = os.path.join(os.environ.get("TEMP", HERE), "malus-voice", "elevenlabs-voices.json")
API = "https://api.elevenlabs.io/v1"
FORMAT = "mp3_44100_128"           # every part uses the same format so the clips join cleanly
DEFAULT_MODEL = "eleven_multilingual_v2"


class ElevenError(Exception):
    pass


def settings():
    try:
        with open(KEYFILE, encoding="utf-8") as f:
            s = json.load(f)
        return s if s.get("api_key") else None
    except Exception:
        return None


def _call(path, key, body=None, timeout=60):
    req = urllib.request.Request(API + path, headers={"xi-api-key": key, "Content-Type": "application/json",
                                                     "Accept": "audio/mpeg" if body else "application/json"},
                                 data=json.dumps(body).encode("utf-8") if body is not None else None)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.read()
    except urllib.error.HTTPError as e:
        raise ElevenError(f"{e.code}: {e.read()[:300].decode('utf-8', 'replace')}")


def voices(key, refresh=False):
    """Your account's voices as {lowercase name: {id, name, gender}} (cached for a day)."""
    try:
        if not refresh and time.time() - os.path.getmtime(VOICECACHE) < 86400:
            with open(VOICECACHE, encoding="utf-8") as f:
                return json.load(f)
    except Exception:
        pass
    data = json.loads(_call("/voices", key))
    out = {}
    for v in data.get("voices", []):
        out[v["name"].split(" - ")[0].strip().lower()] = {
            "id": v["voice_id"], "name": v["name"], "gender": (v.get("labels") or {}).get("gender", ""),
            "desc": ", ".join(str(x) for x in (v.get("labels") or {}).values())}
    os.makedirs(os.path.dirname(VOICECACHE), exist_ok=True)
    with open(VOICECACHE, "w", encoding="utf-8") as f:
        json.dump(out, f, indent=1)
    return out


def resolve(entry, key, female=False):
    """Voice id for a cast entry's "eleven" name, falling back to a voice of the right gender."""
    vs = voices(key)
    name = (entry.get("eleven") or "").lower()
    if name in vs:
        return vs[name]["id"]
    if len(name) > 15 and " " not in name:      # a raw voice id
        return entry["eleven"]
    want = "female" if female else "male"
    pool = sorted(v["id"] for v in vs.values() if v["gender"] == want) or sorted(v["id"] for v in vs.values())
    if not pool:
        raise ElevenError("no voices in the account")
    return pool[sum(map(ord, name or "x")) % len(pool)]


def render(parts, s):
    """parts: [(cast_entry_dict, words, female_hint)] -> one MP3 as bytes."""
    key, model = s["api_key"], s.get("model", DEFAULT_MODEL)

    def one(p):
        entry, words, female = p
        vs = {"stability": 0.45, "similarity_boost": 0.8, "style": 0.35, "use_speaker_boost": True}
        vs.update(entry.get("eleven_settings", {}))
        return _call(f"/text-to-speech/{resolve(entry, key, female)}?output_format={FORMAT}", key,
                     {"text": words, "model_id": model, "voice_settings": vs}, timeout=120)

    with ThreadPoolExecutor(max_workers=2) as ex:   # free and starter plans allow only a few at once
        return b"".join(ex.map(one, parts))
