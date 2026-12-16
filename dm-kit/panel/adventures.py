"""Loaded adventures at the table (adventure loader Build 1's table half, issue #55; brief
project-files/briefs/adventure-loader.md, section 4).

Pure code, no Foundry or Claude dependency (python -m unittest test_adventures -v). The bridge uses it
in the campaign conversation only: packs are never loaded into the sandbox.

- load(folder): every adventure pack in Malus DM\\adventures\\<slug>\\ (pack.json, the scene notes'
  heads, clocks.json), for GET /adventures (the DM Helper's `adventure` action reads it) and for the
  hand-over below. Only machine data: the notes' text is never served.
- Handover: which scene notes this DM conversation has been handed. When the table moves to a map
  prepared under a pack's place name (any loaded pack), or a player's line, the digest or the DM's own
  reply names a started adventure's place, that place's notes go on the DM's next prompt under a
  header that says they are the DM's alone: one scene's notes in full per prompt (4 KB at most), the
  rest as paths. Once per conversation, again only when the file changed. A conversation's first
  prompt lists the started adventures, their current part and the scenes already visited.
- The state (which pack is waiting, started or finished, its part, the scenes visited) belongs to the
  DM Helper's journal; the macro posts a copy to the bridge (POST /adventures) after each change, so
  the bridge knows what is started without asking Foundry.
"""
import hashlib
import json
import os
import re

MAX_FULL = 1            # scene notes handed in full per prompt; more are given as paths
MAX_NOTE_CHARS = 4500   # a scene file is 4 KB at most by the pack's lint; this is the safety cut
MAX_HEARD = 6           # the DM's own replies kept for the next prompt's place match

HEADER = ("[Scene notes from a loaded adventure, from the DM Helper. Yours alone: never read out, shown, quoted "
          "or put in a journal. The book stays the source: where the notes do not answer, open the book at the "
          "lines they give. \"Put them in\" is one Scene Maker cast call: drop whoever the story has moved or "
          "killed, then call it once.]")
LIST_HEADER = ("[Started adventures (adventures\\). Before play, read each one's outline and current part; on "
               "arriving somewhere, its scene notes come to you on the next prompt.]")
WAITING = ("This adventure is loaded but not started: once the party takes its hook, call the DM Helper's "
           "adventure {{op: \"start\", slug: \"{slug}\"}}.")
LAST_LOADED = ("the last part loaded: when the party nears its end, tell Dustin out of the game; the next part is "
               "his word (\"load the next part\")")


def last_loaded(pack, n):
    """True when part n is the last part of the pack loaded (or past it) and the outline has more (a long book,
    Build 3). The DM's first-prompt list and Check Malus's yellow line both read it."""
    loaded = [x["n"] for x in pack["parts"] if x["loaded"]]
    return bool(loaded) and n >= max(loaded) and any(x["n"] > max(loaded) and not x["loaded"] for x in pack["parts"])


def fold(s):
    """A name for comparing: lower case, every run of other characters one space."""
    return re.sub(r"[^a-z0-9]+", " ", str(s or "").lower()).strip()


def _head(text):
    """The `key: value` lines between a notes file's opening --- lines."""
    m = re.match(r"﻿?\s*---\s*\n(.*?)\n---\s*(?:\n|$)", text, re.S)
    out = {}
    if not m:
        return out
    for line in m.group(1).splitlines():
        if ":" in line:
            k, v = line.split(":", 1)
            out[k.strip().lower()] = v.strip()
    return out


def _read(path):
    with open(path, encoding="utf-8-sig") as f:
        return f.read()


def _sha(text):
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def rel(slug, *parts):
    """A pack file's path as the DM writes it (from the Malus DM folder)."""
    return "adventures\\" + "\\".join((slug,) + tuple(p.replace("/", "\\") for p in parts))


def load(folder, log=None):
    """Every pack in the folder, by slug, in the order of their folder names. A broken pack is skipped (and
    logged), never fatal. Each: {slug, title, edition, kind, parts, scenes, clocks}; a scene is {id, part,
    place, file (pack-relative), path (absolute), sha}."""
    packs = {}
    try:
        names = sorted(os.listdir(folder))
    except OSError:
        return packs
    for name in names:
        d = os.path.join(folder, name)
        pj = os.path.join(d, "pack.json")
        if not os.path.isfile(pj):
            continue
        try:
            meta = json.loads(_read(pj))
            slug = str(meta.get("slug") or name)
            parts = [{"n": int(p.get("n")), "title": str(p.get("title") or ""), "file": str(p.get("file") or ""),
                      "loaded": bool(p.get("loaded"))} for p in meta.get("parts") or []]
            scenes = []
            sdir = os.path.join(d, "scenes")
            for f in sorted(os.listdir(sdir)) if os.path.isdir(sdir) else []:
                if not f.endswith(".md"):
                    continue
                path = os.path.join(sdir, f)
                text = _read(path)
                h = _head(text)
                place = h.get("place", "")
                try:
                    part = int(h.get("part") or 0)
                except ValueError:
                    part = 0
                scenes.append({"id": h.get("scene") or os.path.splitext(f)[0], "part": part,
                               "place": "" if fold(place) in ("", "none") else place,
                               "file": "scenes/" + f, "path": path, "sha": _sha(text)})
            clocks = []
            cj = os.path.join(d, "clocks.json")
            if os.path.isfile(cj):
                clocks = json.loads(_read(cj))
                if not isinstance(clocks, list):
                    raise ValueError("clocks.json is not a list")
            packs[slug] = {"slug": slug, "title": str(meta.get("title") or slug), "edition": meta.get("edition"),
                           "kind": meta.get("kind"), "module": str(meta.get("module") or "") or None,
                           "parts": parts, "scenes": scenes, "clocks": clocks}
        except (OSError, ValueError, TypeError) as e:
            if log:
                log(f"adventure pack {name} skipped: {e!r}")
    return packs


def served(packs):
    """GET /adventures: the packs' machine data, with no path on this PC and no notes text."""
    return [{"slug": p["slug"], "title": p["title"], "edition": p["edition"], "kind": p["kind"],
             "module": p.get("module"), "parts": p["parts"],
             "scenes": [{k: s[k] for k in ("id", "part", "place", "file")} for s in p["scenes"]],
             "clocks": p["clocks"]} for p in packs.values()]


def clean_state(state):
    """The DM Helper's copy, kept only in its known shape: {slug: {state, part, visited, startedOn, day}}."""
    out = {}
    if not isinstance(state, dict):
        return out
    for slug, s in state.items():
        if not isinstance(s, dict) or not isinstance(slug, str):
            continue
        st = str(s.get("state") or "waiting")
        if st not in ("waiting", "started", "finished"):
            continue
        try:
            part = int(s.get("part") or 1)
        except (TypeError, ValueError):
            part = 1
        visited = [str(v) for v in s.get("visited") or [] if isinstance(v, (str, int))][:200]
        out[slug[:80]] = {"state": st, "part": part, "visited": visited,
                          "startedOn": str(s.get("startedOn") or "")[:60]}
    return out


def started(state):
    return [slug for slug, s in (state or {}).items() if s.get("state") == "started"]


def in_play(packs, state, scene=None):
    """The slugs of the adventures whose people may come to the DM (npc_cards.out_of_play): every adventure but
    one still waiting to be started. A waiting pack counts while the table is on a map it prepared (scene: the
    table's map now): its scene notes are handed there too, with the line that says to start it. A finished
    adventure stays in play: its people are part of the campaign's past (decision 13)."""
    out = {slug for slug, s in (state or {}).items() if s.get("state") in ("started", "finished")}
    here = fold(scene) if scene else None
    if here:
        out |= {p["slug"] for p in packs.values() if any(fold(x["place"]) == here for x in p["scenes"])}
    return out


def _place_hits(text, places):
    """The places named in text, longest names first, a longer name's words not counted again for a shorter
    one ("The Hooded Man, cellar" is not also "The Hooded Man"). places: [(folded name, key)]. Returns keys
    in the order they first appear in the text."""
    t = " " + fold(text) + " "
    hits = []
    for name, key in sorted(places, key=lambda x: -len(x[0])):
        if not name:
            continue
        needle = " " + name + " "
        i = t.find(needle)
        if i < 0:
            continue
        hits.append((i, key))
        t = t.replace(needle, " " + "|" * (len(name)) + " ")
    return [k for _, k in sorted(hits)]


def started_list(packs, state):
    """The first prompt's list: each started adventure, its current part and the scenes already visited."""
    lines = []
    for slug in started(state):
        p = packs.get(slug)
        if not p:
            continue
        s = state[slug]
        n = s.get("part") or 1
        part = next((x for x in p["parts"] if x["n"] == n), None)
        loaded = [x["n"] for x in p["parts"] if x["loaded"]]
        files = [rel(slug, "outline.md")] + ([rel(slug, part["file"])] if part and part["file"] else [])
        bits = [f"part {n} of {len(p['parts']) or 1}"]
        if last_loaded(p, n):
            bits.append(LAST_LOADED)
        elif loaded and max(loaded) != len(p["parts"]):
            bits.append(f"loaded to part {max(loaded)}")
        if s.get("startedOn"):
            bits.append(f"started {s['startedOn']}")
        line = f"- {p['title']} ({rel(slug)}): {', '.join(bits)}. Read: {', '.join(files)}."
        seen = [x for x in p["scenes"] if x["id"] in (s.get("visited") or [])]
        if seen:
            line += " Scenes visited: " + ", ".join(rel(slug, x["file"]) for x in seen) + "."
        lines.append(line)
    return (LIST_HEADER + "\n" + "\n".join(lines)) if lines else ""


class Handover:
    """Which scene notes one DM conversation (the campaign's) has been handed."""

    def __init__(self, folder, log=None):
        self.folder, self.log = folder, log
        self.reset()

    def reset(self):
        self.handed = {}        # absolute path -> sha handed in this conversation
        self.scene = None       # the folded name of the table's map at the last prompt
        self.heard_texts = []   # the DM's replies since the last prompt
        self.told = None        # slug -> (state, part) this conversation was told; None: not known yet

    def heard(self, text):
        """A DM reply went out: a place it names hands its notes over on the next prompt."""
        if text:
            self.heard_texts = (self.heard_texts + [str(text)])[-MAX_HEARD:]

    def block(self, scene, texts, state, first=False, peek=False):
        """The block for the next prompt ("" when there is nothing). scene: the table's map now (None when the
        table is elsewhere). texts: what this prompt carries (the player's line, the digest, alerts). state: the
        DM Helper's copy. first: a conversation's first prompt. peek: say what it would hand, using nothing up."""
        if peek:
            saved = (dict(self.handed), self.scene, list(self.heard_texts), None if self.told is None else dict(self.told))
        try:
            return self._block(scene, texts, state or {}, first)
        finally:
            if peek:
                self.handed, self.scene, self.heard_texts, self.told = saved

    def _block(self, scene, texts, state, first):
        if first:
            self.reset()
        packs = load(self.folder, self.log)
        heard, self.heard_texts = self.heard_texts, []
        if not packs:
            return ""
        out = []
        now = {s: ("started", state[s].get("part")) for s in started(state) if s in packs}
        if first:
            lst = started_list(packs, state)
            if lst:
                out.append(lst)
            self.told = now
        elif self.told is None:                  # a conversation that began before this bridge did: it has read them
            self.told = now
        else:
            for slug in started(state):          # started, or moved to another part, since this conversation began
                p, s = packs.get(slug), state[slug]
                if not p or self.told.get(slug) == ("started", s.get("part")):
                    continue
                part = next((x for x in p["parts"] if x["n"] == s.get("part")), None)
                out.append(f"[Adventure {p['title']} is now at part {s.get('part')}: read "
                           f"{rel(slug, 'outline.md')}{' and ' + rel(slug, part['file']) if part and part['file'] else ''} "
                           f"before you narrate it{'; it is ' + LAST_LOADED if last_loaded(p, s.get('part')) else ''}.]")
                self.told[slug] = ("started", s.get("part"))
        live = set(started(state))
        wanted = []                               # (slug, place key) in the order they matter
        here = fold(scene) if scene else None
        if here != self.scene:
            self.scene = here
            if here:
                for p in packs.values():
                    if any(fold(x["place"]) == here for x in p["scenes"]):
                        wanted.append((p["slug"], here))
        places = [(fold(x["place"]), (p["slug"], fold(x["place"])))
                  for p in packs.values() if p["slug"] in live for x in p["scenes"] if x["place"]]
        for key in _place_hits("\n".join(t for t in list(texts) + heard if t), list(dict.fromkeys(places))):
            if key not in wanted:
                wanted.append(key)
        full, also = [], []
        for slug, place in wanted:
            p = packs[slug]
            s = state.get(slug) or {}
            visited = set(s.get("visited") or [])
            at = [x for x in p["scenes"] if fold(x["place"]) == place]
            fresh = [x for x in at if self.handed.get(x["path"]) != x["sha"]]
            fresh.sort(key=lambda x: x["id"] in visited)      # not yet visited first, then the book's order
            if not fresh:
                continue
            if slug not in live and place == here:
                out.append(WAITING.format(slug=slug))
            for x in fresh:
                (full if len(full) < MAX_FULL else also).append((p, x))
        if full:
            out.append(HEADER)
            for p, x in full:
                try:
                    text = _read(x["path"])
                except OSError as e:
                    if self.log:
                        self.log(f"scene notes {x['path']} unreadable: {e!r}")
                    continue
                if len(text) > MAX_NOTE_CHARS:
                    text = text[:MAX_NOTE_CHARS].rstrip() + "\n(cut here: read the rest in the file)"
                out.append(f"[{p['title']}, scene {x['id']}: {rel(p['slug'], x['file'])}]\n{text.strip()}")
                self.handed[x["path"]] = x["sha"]
        if also:
            out.append("Also for this place (read before you narrate it): " +
                       ", ".join(f"{x['id']} ({rel(p['slug'], x['file'])})" for p, x in also) + ".")
        return "\n\n".join(out)
