"""Matching by meaning (world cards #114 Build 3, decision 12; brief project-files/briefs/world-cards.md, "Build 3:
matching by meaning").

What it does. A player's own line or whisper is compared with one short text for each card of the mode: a world
card's name, aliases and `about`; an NPC card's name, `seen_as`, `role` and `place` (never Secrets, Truth or anything
else on a card). A card that scores at or over the threshold, that this prompt did not already bring (by name, by
words, on arrival or tied), comes as one line, at most two cards a prompt, each once a conversation:

  [Maybe meant, matched by meaning, not by name (check the card before you use it): <name> (world\\<slug>.md)]

Never the card's summary, never on code's lines or the DM's replies. It ranks below a name match: it only adds a
pointer. Switched off, not installed, slow (300 ms) or failing: the line is left out and names still work.

The model. fastembed (ONNX Runtime, no PyTorch) with BAAI/bge-small-en-v1.5, on the processor: no graphics card, no
Claude usage. The PC step installs it into the bridge's Python and downloads the model into Malus DM\\local-model\\
embed\\ (build-test/world-cards/install-meaning.mjs); the bridge only ever loads it from there (local_files_only), in
the background, and never downloads during a game. Card vectors are kept by the sha of the text embedded and the model,
in panel\\cache\\ (runtime state), so a prompt embeds only the player's lines.

The threshold comes from a fixed test file, build-test/world-cards/meaning.json: 20 paraphrases that should match a
sandbox card and 20 ordinary table lines that should match nothing, against the sandbox's stocked start cards. It is
the lowest score (in steps of 0.001) at which none of the ordinary lines match (calibrate). The bridge works it out
when the model loads; world-config.json can pin a number instead. Nothing random decides anything.

Pure code apart from load_fastembed: the embedder is handed in (a function from a list of texts to a list of
vectors), so the tests need no model: python -m unittest test_meaning -v. The matcher is plain code with a small
search model, not one of the MAGI. The PC step's check: python meaning.py --test (see main()).
"""
import hashlib
import json
import math
import os
import re
import sys
import threading
import time

DEFAULTS = {
    "meaning": True,                     # the switch
    "model": "BAAI/bge-small-en-v1.5",
    "query_prefix": "",                  # put before a player's line (bge's retrieval instruction, if it helps)
    "threshold": None,                   # None: from the test file; a number pins it
    "max_ms": 300,                       # a prompt waits this long at most, else it goes without the line
    "max_picks": 2,                      # cards a prompt
}
MODEL_DIR = ("local-model", "embed")                       # under the DM kit's folder (git-ignored)
TEST_FILE = ("build-test", "world-cards", "meaning.json")  # under the DM kit's folder
BGE_PREFIX = "Represent this sentence for searching relevant passages: "
LINE_LEAD = "[Maybe meant, matched by meaning, not by name (check the card before you use it): "
STEP = 0.001
TEST_CARDS = 200                         # the timing check: a prompt against this many cards
PASS_BAR = 14                            # of the test file's 20 paraphrases, the brief's bar (Check Malus warns under it)


class Missing(RuntimeError):
    """fastembed is not installed in this Python, or its model is not in the model folder: names still work."""


def load_config(path):
    """world-config.json, read on each use. A missing file or a bad value falls back to the default, so a bad edit
    never stops the bridge."""
    c = dict(DEFAULTS)
    try:
        with open(path, encoding="utf-8-sig") as f:
            data = json.load(f)
    except (OSError, ValueError):
        return c
    if not isinstance(data, dict):
        return c
    if isinstance(data.get("meaning"), bool):
        c["meaning"] = data["meaning"]
    for k in ("model", "query_prefix"):
        if isinstance(data.get(k), str) and (data[k].strip() or k == "query_prefix"):
            c[k] = data[k] if k == "query_prefix" else data[k].strip()
    t = data.get("threshold")
    if isinstance(t, (int, float)) and not isinstance(t, bool) and 0 < t <= 1:
        c["threshold"] = float(t)
    v = data.get("max_ms")              # the brief's limit is the most: a prompt never waits longer
    if isinstance(v, (int, float)) and not isinstance(v, bool) and 0 < v <= DEFAULTS["max_ms"]:
        c["max_ms"] = v
    v = data.get("max_picks")           # a whole number, the brief's two at most
    if isinstance(v, int) and not isinstance(v, bool) and 1 <= v <= DEFAULTS["max_picks"]:
        c["max_picks"] = v
    return c


# ---------- the text a card is matched on ----------
def _join(bits):
    out = []
    for b in bits:
        b = re.sub(r"\s+", " ", str(b or "")).strip()
        if b and b.lower() not in (x.lower() for x in out):
            out.append(b)
    return ". ".join(out)


def world_text(card):
    """A world card's name, aliases and about line: nothing else on the card."""
    return _join([card.get("name")] + list(card.get("aliases") or []) + [card.get("about")])


def npc_text(card):
    """An NPC card's name, how the party sees them, their role and their place: nothing else on the card."""
    return _join([card.get("name"), card.get("seen_as"), card.get("role"), card.get("place")])


def entries(world=None, npcs=None, world_rel="world\\", npc_rel="npcs\\"):
    """The cards a line is compared with: [{"slug", "name", "path", "text"}], world cards then NPC cards, by slug (a
    slug is unique across npcs\\ and world\\). A card with no text is left out."""
    out = []
    for cards, rel, text in ((world or {}, world_rel, world_text), (npcs or {}, npc_rel, npc_text)):
        for slug in sorted(cards):
            c = cards[slug]
            t = text(c)
            if t:
                out.append({"slug": slug, "name": c.get("name") or slug, "path": f"{rel}{slug}.md", "text": t})
    return out


# ---------- vectors ----------
def text_sha(text, model=""):
    return hashlib.sha1(f"{model}\n{text}".encode("utf-8")).hexdigest()[:16]


def unit(v):
    v = [float(x) for x in v]
    n = math.sqrt(sum(x * x for x in v))
    return [x / n for x in v] if n else v


def dot(a, b):
    return sum(x * y for x, y in zip(a, b))


class Vectors:
    """Card vectors by text sha (the model's name is part of it), kept in a file (panel\\cache\\, runtime state).
    The bridge prunes them to the cards on file when the model loads, so a changed card's old vector goes."""

    def __init__(self, path=None, model=""):
        self.path, self.model = path, model
        self.vectors = {}
        self.dirty = False                   # kept vectors not yet written
        self.lock = threading.Lock()
        if path:
            try:
                with open(path, encoding="utf-8") as f:
                    data = json.load(f)
                if isinstance(data, dict) and data.get("model") == model and isinstance(data.get("vectors"), dict):
                    self.vectors = {k: v for k, v in data["vectors"].items() if isinstance(v, list) and v}
            except (OSError, ValueError):
                pass

    def get(self, text):
        return self.vectors.get(text_sha(text, self.model))

    def fill(self, texts, embed):
        """The vectors of these texts, embedding only those not kept yet (and keeping them)."""
        new = [t for t in dict.fromkeys(texts) if text_sha(t, self.model) not in self.vectors]
        if new:
            got = [unit(v) for v in embed(new)]
            with self.lock:
                for t, v in zip(new, got):
                    self.vectors[text_sha(t, self.model)] = [round(x, 6) for x in v]
                self.dirty = True
        return [self.get(t) for t in texts], len(new)

    def prune(self, texts):
        """Forget every vector but these texts' (the cards there are now: a changed card's old vector goes)."""
        keep = {text_sha(t, self.model) for t in texts}
        with self.lock:
            if set(self.vectors) - keep:
                self.dirty = True
            self.vectors = {k: v for k, v in self.vectors.items() if k in keep}

    def save(self):
        """Write the kept vectors to the file (only when they changed since the last write)."""
        if not self.path or not self.dirty:
            return
        with self.lock:
            data = {"model": self.model, "vectors": dict(self.vectors)}
            self.dirty = False
        write_json(self.path, data, separators=(",", ":"))


def write_json(path, data, **dump):
    """Write a whole file at once (a .tmp, then a replace): a reader never meets half of it."""
    os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
    with open(path + ".tmp", "w", encoding="utf-8") as f:
        json.dump(data, f, **dump)
    os.replace(path + ".tmp", path)


# ---------- scores and picks ----------
def scores(line_vecs, items, card_vecs):
    """{slug: the best score of any of the lines against that card}."""
    out = {}
    for e, cv in zip(items, card_vecs):
        if cv:
            out[e["slug"]] = max((dot(lv, cv) for lv in line_vecs), default=0.0)
    return out


def pick(scored, items, threshold, exclude=(), given=(), limit=DEFAULTS["max_picks"]):
    """The cards to point to: at or over the threshold, not brought this prompt (exclude), not pointed to this
    conversation (given), best first (then by name), at most `limit`."""
    if threshold is None:
        return []
    skip = {s.lower() for s in exclude} | {s.lower() for s in given}
    ok = [e for e in items if e["slug"] in scored and scored[e["slug"]] >= threshold and e["slug"].lower() not in skip]
    ok.sort(key=lambda e: (-scored[e["slug"]], e["name"].lower()))
    return ok[:limit]


def line(picks):
    """The one line a prompt carries ("" for none): names and paths, never a summary."""
    if not picks:
        return ""
    return LINE_LEAD + ", ".join(f"{e['name']} ({e['path']})" for e in picks) + "]"


def calibrate(ordinary_best):
    """The lowest score, in steps of 0.001, at which none of the ordinary lines match (a match is at or over it).
    ordinary_best: each ordinary line's best score against the test cards. None when there are none."""
    best = [float(s) for s in ordinary_best or ()]
    if not best:
        return None
    top = max(best)
    t = math.floor(top * 1000) / 1000
    while t <= top:
        t = round(t + STEP, 3)
    return t


class Matcher:
    """The bridge's one matcher: the embedder, the card vectors, the threshold. One prompt at a time: a prompt that
    finds it still busy with the last one goes without the line."""

    def __init__(self, embed, vectors=None, threshold=None, prefix="", clock=time.perf_counter):
        self.embed, self.vectors, self.threshold, self.prefix = embed, vectors or Vectors(), threshold, prefix
        self.clock = clock
        self.lock = threading.Lock()
        self.last_ms = None
        self.runs = self.skips = 0
        self.last_why = ""

    def score(self, lines, items):
        """{slug: score} for these lines against these cards. Card vectors are embedded only when new (and written to
        the file by run() or warm(), after the prompt has its scores)."""
        card_vecs, _ = self.vectors.fill([e["text"] for e in items], self.embed)
        line_vecs = [unit(v) for v in self.embed([self.prefix + x for x in lines])] if lines else []
        return scores(line_vecs, items, card_vecs)

    def warm(self, items):
        """Embed and keep the vectors of these cards now (the bridge, once the model has loaded), so a prompt embeds
        only the player's lines. Waits for a prompt's work to end first."""
        with self.lock:
            self.vectors.prune([e["text"] for e in items])
            self.score([], items)
            self._save()

    def _save(self):
        try:
            self.vectors.save()
        except OSError:
            pass

    def run(self, lines, items, timeout):
        """(scores, "", ms) when it is done within `timeout` seconds; else (None, why, ms): "busy" (the last prompt's
        work still runs), "slow" (it goes on in the background, so the card vectors are ready next time), or
        "failed: ...". Never raises."""
        t0 = self.clock()
        if not self.lock.acquire(blocking=False):
            self.skips += 1
            self.last_why = "busy"
            return None, "busy", 0.0
        out, done = {}, threading.Event()

        def work():
            try:
                out["scores"] = self.score(lines, items)
            except Exception as e:                 # a broken model or card: names still work
                out["error"] = e
            finally:
                done.set()                         # the prompt goes on; a new card's vector is written after
                self._save()
                self.lock.release()

        threading.Thread(target=work, daemon=True, name="meaning").start()
        finished = done.wait(timeout)
        ms = round((self.clock() - t0) * 1000, 1)
        if not finished:
            self.skips += 1
            self.last_why = "slow"
            return None, "slow", ms
        if "error" in out:
            self.skips += 1
            self.last_why = f"failed: {out['error']!r}"
            return None, self.last_why, ms
        self.runs += 1
        self.last_ms, self.last_why = ms, ""
        return out["scores"], "", ms


# ---------- the bridge's matcher ----------
STATUS_FILE = "meaning-status.json"        # in panel\\cache\\: Check Malus reads it, with the bridge up or down
VECTOR_FILE = "meaning-vectors.json"


class Host:
    """The bridge's one matcher, loaded in the background so a prompt never waits for the model: the switch and
    settings (world-config.json, read on each use), the model (load_fastembed, never downloading), the threshold
    from the test file against the sandbox's stocked start cards, and every current card's vector kept first
    (cards_now). States: off (the switch), idle (not started), loading, ready, missing (fastembed or its model not
    installed), failed. Anything but ready: match() brings nothing and names still work."""

    def __init__(self, kit, config_path, cache_dir, load_world, load_npcs, cards_now=None, log=None,
                 loader=None, clock=time.time):
        self.kit, self.config_path, self.cache_dir = kit, config_path, cache_dir
        self.load_world, self.load_npcs, self.cards_now = load_world, load_npcs, cards_now
        self.log, self.loader, self.clock = log or (lambda m: None), loader or load_fastembed, clock
        self.state, self.error, self.report, self.matcher = "idle", "", None, None
        self.key = None                      # (model, prefix, pinned threshold) the matcher was loaded with
        self.thread = None
        self.start_lock = threading.Lock()   # one load at a time, whichever thread asks
        self.status_lock = threading.Lock()  # one status write at a time
        self.written = 0.0
        self.since = None
        self.held = False                    # POST /meaning {hold: true}: off for now, in memory only (the PC test)

    def conf(self):
        return load_config(self.config_path)

    @staticmethod
    def _key(c):
        return (c["model"], c["query_prefix"], c["threshold"])

    def start(self, wait=False):
        """Load in the background (wait: in this thread, the tests) unless off or already loading."""
        c = self.conf()
        if not c["meaning"]:
            if self.state != "off":
                self.state = "off"
                self.write_status()
            return
        with self.start_lock:
            if self.state == "loading":
                return
            self.state = "loading"
        self.write_status()
        if wait:
            self._load(c)
        else:
            self.thread = threading.Thread(target=self._load, args=(c,), daemon=True, name="meaning-load")
            self.thread.start()

    def _load(self, c):
        t0 = self.clock()
        try:
            embed = self.loader(c["model"], model_dir(self.kit))
        except Missing as e:
            self._down("missing", str(e))
            return
        except Exception as e:
            self._down("failed", f"the model did not load: {e!r}")
            return
        try:
            m = Matcher(embed, Vectors(os.path.join(self.cache_dir, VECTOR_FILE), c["model"]), None, c["query_prefix"])
            report = None
            try:
                test = load_test(os.path.join(self.kit, *TEST_FILE))
                report = evaluate(test, embed, test_items(self.kit, test, self.load_world, self.load_npcs),
                                  c["threshold"], c["query_prefix"], c["max_picks"])
                if report["unknown_cards"] and c["threshold"] is None:
                    self._down("failed", "no threshold: the test file's cards are not on file in "
                               f"{test['cards']['world']} or {test['cards']['npcs']}: {', '.join(report['unknown_cards'])}")
                    return
            except Exception as e:
                if c["threshold"] is None:
                    self._down("failed", f"no threshold: the test file {'/'.join(TEST_FILE)} did not run: {e!r}")
                    return
                self.log(f"meaning: the test file did not run ({e!r}); the pinned threshold {c['threshold']} is used")
            m.threshold = c["threshold"] if c["threshold"] is not None else report["threshold"]
            if m.threshold is None:
                self._down("failed", "no threshold: the test file has no ordinary lines or no cards to score them on")
                return
            if self.cards_now:
                m.warm(self.cards_now())
        except Exception as e:
            self._down("failed", f"{e!r}")
            return
        self.matcher, self.report, self.key, self.error = m, report, self._key(c), ""
        self.state, self.since = "ready", self.clock()
        p = (report or {}).get("paraphrases") or {}
        self.log(f"meaning: ready in {self.clock() - t0:.1f} s, {c['model']}, threshold {m.threshold}"
                 + (f" (pinned)" if c["threshold"] is not None else " (from the test file)")
                 + (f", paraphrases {p.get('passed')} of {p.get('total')}" if p else ""))
        self.write_status()

    def _down(self, state, why):
        self.state, self.error, self.matcher = state, why, None
        self.log(f"meaning: {state}: {why}")
        self.write_status()

    def gate(self, c=None):
        """"" when a prompt can be matched now, else why not, quietly: "off" (the switch), "held" (POST /meaning) or
        "not ready" (loading, missing, failed; or switched on, or the model, prefix or threshold changed: it loads
        again). The bridge asks first, so it reads no card for nothing."""
        c = c or self.conf()
        if not c["meaning"]:
            if self.state != "off":
                self.state, self.matcher = "off", None
                self.write_status()
            return "off"
        if self.held:
            return "held"
        if self.state in ("idle", "off") or (self.state == "ready" and self.key != self._key(c)):
            self.start()
            return "not ready"
        return "" if self.state == "ready" and self.matcher is not None else "not ready"

    def match(self, lines, items, exclude=(), given=()):
        """(picks, why, ms) for one prompt. why is "" when it ran (picks may still be []), "off" / "held" / "not ready"
        when it did not try (quiet: gate), "busy" / "slow" / "failed: ..." when it tried and the prompt went without."""
        c = self.conf()
        quiet = self.gate(c)
        if quiet:
            return [], quiet, 0.0
        m = self.matcher
        if m is None or not lines:
            return [], "not ready", 0.0
        scored, why, ms = m.run(list(lines), list(items), c["max_ms"] / 1000.0)
        if self.clock() - self.written > 60:
            self.write_status()
        if scored is None:
            return [], why, ms
        return pick(scored, items, m.threshold, exclude, given, c["max_picks"]), "", ms

    def status(self):
        """What GET /world and Check Malus show: the state, why not, the model, the threshold and the test file's
        result, the last prompt's time and how many prompts went without."""
        c = self.conf()
        m = self.matcher
        r = self.report or {}
        p, o = r.get("paraphrases") or {}, r.get("ordinary") or {}
        return {"state": self.state, "error": self.error, "model": c["model"], "on": c["meaning"], "held": self.held,
                "threshold": m.threshold if m else None, "pinned": c["threshold"] is not None,
                "paraphrases": [p.get("passed"), p.get("total")] if p else None,
                "ordinary": [o.get("matched"), o.get("total")] if o else None,
                "max_ordinary": r.get("max_ordinary"), "misses": [x["text"] for x in p.get("misses") or []],
                "last_ms": m.last_ms if m else None, "runs": m.runs if m else 0, "skips": m.skips if m else 0,
                "last_skip": m.last_why if m else "", "cards": len(m.vectors.vectors) if m else 0,
                "since": self.since, "t": self.clock()}

    def write_status(self):
        """panel\\cache\\meaning-status.json (runtime state), for Check Malus."""
        self.written = self.clock()
        try:
            with self.status_lock:
                write_json(os.path.join(self.cache_dir, STATUS_FILE), self.status(), indent=1)
        except Exception as e:
            self.log(f"meaning: status not written: {e!r}")


def read_status(cache_dir):
    """The last status the bridge wrote, or None."""
    try:
        with open(os.path.join(cache_dir, STATUS_FILE), encoding="utf-8") as f:
            data = json.load(f)
        return data if isinstance(data, dict) else None
    except (OSError, ValueError):
        return None


# ---------- the fixed test file ----------
def load_test(path):
    """build-test/world-cards/meaning.json: {"cards": {"world", "npcs"} (folders under the DM kit), "paraphrases":
    [{"text", "card"}], "ordinary": [text]}. Raises ValueError when it is not that."""
    with open(path, encoding="utf-8-sig") as f:
        data = json.load(f)
    para = data.get("paraphrases") if isinstance(data, dict) else None
    ordinary = data.get("ordinary") if isinstance(data, dict) else None
    cards = data.get("cards") if isinstance(data, dict) else None
    if (not isinstance(para, list) or not all(isinstance(p, dict) and str(p.get("text") or "").strip()
                                              and str(p.get("card") or "").strip() for p in para)):
        raise ValueError("paraphrases: a list of {text, card}")
    if not isinstance(ordinary, list) or not all(isinstance(x, str) and x.strip() for x in ordinary):
        raise ValueError("ordinary: a list of lines")
    if not isinstance(cards, dict) or not all(isinstance(cards.get(k), str) for k in ("world", "npcs")):
        raise ValueError("cards: {world, npcs}, folders under the DM kit")
    return {"cards": cards, "paraphrases": [{"text": p["text"].strip(), "card": p["card"].strip().lower()} for p in para],
            "ordinary": [x.strip() for x in ordinary]}


def evaluate(test, embed, items, threshold=None, prefix="", limit=DEFAULTS["max_picks"]):
    """Run the test file against these cards: the threshold (worked out from the ordinary lines unless one is given),
    how many paraphrases bring their own card as the runtime would (at or over it, among the `limit` best), and how
    many ordinary lines match anything. {"threshold", "pinned", "from_test", "max_ordinary", "paraphrases": {"passed",
    "total", "misses": [{"text", "card", "score", "best", "best_score"}]}, "ordinary": {"matched", "total", "lines":
    [{"text", "best", "score"}]}, "unknown_cards"}."""
    card_vecs = [unit(v) for v in embed([e["text"] for e in items])] if items else []
    texts = list(test["ordinary"]) + [p["text"] for p in test["paraphrases"]]
    vecs = [unit(v) for v in embed([prefix + t for t in texts])] if texts else []
    n = len(test["ordinary"])

    def top(sc):
        return max(sc, key=lambda s: (sc[s], s), default=None)

    ordinary = []
    for text, v in zip(test["ordinary"], vecs[:n]):
        sc = scores([v], items, card_vecs)
        b = top(sc)
        ordinary.append({"text": text, "best": b, "raw": sc.get(b, 0.0)})
    found = calibrate([o["raw"] for o in ordinary]) if items else None     # no cards: nothing to measure against
    pinned = threshold is not None
    t = threshold if pinned else found
    misses, passed = [], 0
    for p, v in zip(test["paraphrases"], vecs[n:]):
        sc = scores([v], items, card_vecs)
        if p["card"] in [e["slug"] for e in pick(sc, items, t, limit=limit)]:
            passed += 1
        else:
            b = top(sc)
            misses.append({"text": p["text"], "card": p["card"], "score": round(sc.get(p["card"], 0.0), 4),
                           "best": b, "best_score": round(sc.get(b, 0.0), 4)})
    matched = sum(1 for o in ordinary if t is not None and o["raw"] >= t)
    return {"threshold": t, "pinned": pinned, "from_test": found,
            "max_ordinary": round(max((o["raw"] for o in ordinary), default=0.0), 4) if ordinary else None,
            "paraphrases": {"passed": passed, "total": len(test["paraphrases"]), "misses": misses},
            "ordinary": {"matched": matched, "total": n,
                         "lines": [{"text": o["text"], "best": o["best"], "score": round(o["raw"], 4)} for o in ordinary]},
            "unknown_cards": sorted({p["card"] for p in test["paraphrases"]} - {e["slug"] for e in items})}


def test_items(kit, test, load_world, load_npcs):
    """The cards the test file is about (the sandbox's stocked start), as entries()."""
    return entries(load_world(os.path.join(kit, *test["cards"]["world"].split("/"))),
                   load_npcs(os.path.join(kit, *test["cards"]["npcs"].split("/"))),
                   "sandbox\\world\\", "sandbox\\npcs\\")


def timing_items(n=TEST_CARDS):
    """n made-up card texts for the timing check (fixed, never random)."""
    kinds = ("inn", "mill", "shrine", "bridge", "watchtower", "ferry", "barn", "tannery", "chapel", "well")
    what = ("burned", "haunted", "abandoned", "busy", "crooked", "flooded", "walled", "painted", "silent", "old")
    where = ("on the river road", "in the hills", "by the ford", "at the crossroads", "in the forest")
    out = []
    for i in range(n):
        name = f"Card {i} the {what[i % 10].title()} {kinds[(i // 10) % 10].title()}"
        out.append({"slug": f"timing-{i}", "name": name, "path": f"world\\timing-{i}.md",
                    "text": f"{name}. A {what[i % 10]} {kinds[(i // 10) % 10]} {where[i % 5]}, number {i}"})
    return out


# ---------- the model (the bridge's Python on the PC) ----------
def model_dir(kit):
    return os.path.join(kit, *MODEL_DIR)


def load_fastembed(model, cache_dir, download=False):
    """fastembed's TextEmbedding for this model from cache_dir, as an embed function (texts -> lists of floats).
    The bridge never downloads (download=False: local files only); the install script does. Raises Missing when
    fastembed is not installed or the model is not in cache_dir."""
    try:
        from fastembed import TextEmbedding
    except ImportError as e:
        raise Missing(f"fastembed is not installed in this Python ({sys.executable}): {e}") from e
    if not download and not os.path.isdir(cache_dir):
        raise Missing(f"no model folder at {cache_dir}: run the install (build-test/world-cards/install-meaning.mjs)")
    try:
        m = TextEmbedding(model_name=model, cache_dir=cache_dir, local_files_only=not download)
    except Exception as e:
        if download:
            raise
        raise Missing(f"the model {model} is not in {cache_dir} ({e.__class__.__name__}: {e}): run the install") from e

    def embed(texts):
        return [[float(x) for x in v] for v in m.embed(list(texts))]
    return embed


def run_test(kit, conf, embed, load_world, load_npcs, clock=time.perf_counter, n=TEST_CARDS):
    """The PC step's check (main): the test file with the configured prefix and with bge's own instruction, and the
    time a prompt takes against n cards once their vectors are kept."""
    test = load_test(os.path.join(kit, *TEST_FILE))
    items = test_items(kit, test, load_world, load_npcs)
    report = evaluate(test, embed, items, conf["threshold"], conf["query_prefix"], conf["max_picks"])
    other = BGE_PREFIX if conf["query_prefix"] != BGE_PREFIX else ""
    alt = evaluate(test, embed, items, None, other, conf["max_picks"])
    many = timing_items(n)
    m = Matcher(embed, Vectors(None, conf["model"]), report["threshold"], conf["query_prefix"], clock=clock)
    t0 = clock()
    m.score([], many)                 # the vectors of n cards, kept (the bridge does this at load)
    first = round((clock() - t0) * 1000)
    times = []
    for text in ("I go back to the place with the broken wheel.", "Who was the woman at the river?",
                 "I ask the smith about the letter.", "We follow the cart tracks north.", "I look around."):
        t0 = clock()
        m.score([text], many)
        times.append(round((clock() - t0) * 1000, 1))
    return {"cards": len(items), "report": report,
            "other_prefix": {"prefix": other, "threshold": alt["threshold"], "passed": alt["paraphrases"]["passed"]},
            "timing": {"cards": n, "first_fill_ms": first, "prompt_ms": times, "max_ms": max(times)}}


def main(argv=None):
    """python meaning.py --test   the test file, the threshold and the timing, as JSON (the PC step)
    python meaning.py --install  download the model into local-model\\embed\\ (install-meaning.mjs runs it)"""
    argv = sys.argv[1:] if argv is None else argv
    here = os.path.dirname(os.path.abspath(__file__))
    kit = os.path.dirname(here)
    conf = load_config(os.path.join(here, "world-config.json"))
    if "--install" in argv:
        t0 = time.time()
        embed = load_fastembed(conf["model"], model_dir(kit), download=True)
        dim = len(embed(["a test line"])[0])
        size = sum(os.path.getsize(os.path.join(r, f)) for r, _, fs in os.walk(model_dir(kit)) for f in fs)
        print(json.dumps({"ok": True, "model": conf["model"], "dir": model_dir(kit), "dim": dim,
                          "mb": round(size / 1e6, 1), "seconds": round(time.time() - t0, 1)}))
        return 0
    if "--test" in argv:
        sys.path.insert(0, here)
        import npc_cards as N
        import world_cards as WC
        t0 = time.time()
        embed = load_fastembed(conf["model"], model_dir(kit))
        loaded = round(time.time() - t0, 2)
        out = run_test(kit, conf, embed, WC.load, N.load)
        out.update(ok=True, model=conf["model"], prefix=conf["query_prefix"], load_seconds=loaded)
        print(json.dumps(out))
        return 0
    print(main.__doc__)
    return 2


if __name__ == "__main__":
    sys.exit(main())
