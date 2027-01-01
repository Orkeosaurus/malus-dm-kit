#!/usr/bin/env python3
"""Turn the checked records into the world timeline, dm-kit/foundry/timeline.json (world timeline
Build 1; brief project-files/briefs/world-timeline.md, section 2 "Making the data", steps 4 to 7).

    python3 tools/timeline/build-timeline.py --cands C.jsonl [--records 'out/*.json'] \\
        --fixes fixes.py [--places tools/timeline/places.json] [--out dm-kit/foundry/timeline.json] \\
        [--add] [--check]
    python3 tools/timeline/build-timeline.py --holy

  --cands    the candidates file find-dates.py wrote (BOOK TEXT: it stays in the session's scratch
             folder and is read here only for the sources, the order and the copy check)
  --records  the workers' records, one JSON list per file: {id, keep, reason, when, place, land, sky,
             size, tags, what, say, signs, names, adventure, storm, fated}, and an optional where (a spot
             given outright, as for the Lexicanum gap records: tier 4, no book text, order 10000+)
  --fixes    the recheck's changes: a .json {id: {...}} or a .py that fills a dict F. A change is any
             record field to replace (needs too: a link into the chain), plus "where" (the spot, overriding the gazetteer), "drop" (a
             reason) and "merge" (the id of the record this one joins as another source).
             The branching timeline (#45, brief project-files/briefs/branching-timeline.md): "leans", a list of
             {on, strength, effect, days?, because, cand}, where cand names the passage (or passages, the first one
             the source) it was read from, and "instead", the event an alternative stands in for (with no date of
             its own it takes that event's). With --add an event already in the file is changed under its own id:
             needs, leans and instead only
  --places   the gazetteer: places, regions, far lands (ours, rough; copied into the output)
  --add      keep the events and pillars already in --out and add the new ones (Builds 2 and 3)
  --check    write nothing: report what would stop the build, and the counts
  --holy     put tools/timeline/holy-days.json (the dated festivals, #191, brief project-files/briefs/holy-days.md)
             into the file already at --out and change nothing else; a full build takes them in by itself

The build stops (exit 1) on a record whose spot it cannot place, on a field over its length, on a lean
that names no passage, and on a run of words shared with its source (five words in a row with three or more content words, or
eight in a row): the timeline is written in our own words (brief section 1). It prints counts only,
never an event's words, so the reply to Dustin can quote it (he does not read the data: spoilers).
"""
import argparse
import collections
import glob
import json
import os
import re
import sys
import unicodedata

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
# the Imperial calendar: twelve months and six festival days (one-day months here), 400 days a year. The lint and
# world.js's fallback read dates on it; in play world.js uses the world's own calendar module when there is one.
CALENDAR = [{"name": n, "days": d, **({"fest": True} if d == 1 else {})} for n, d in [
    ("Hexenstag", 1), ("Nachexen", 32), ("Jahrdrung", 33), ("Mitterfruhl", 1), ("Pflugzeit", 33), ("Sigmarzeit", 33),
    ("Sommerzeit", 33), ("Sonnstill", 1), ("Vorgeheim", 33), ("Geheimnistag", 1), ("Nachgeheim", 32), ("Erntezeit", 33),
    ("Mittherbst", 1), ("Brauzeit", 33), ("Kaldezeit", 33), ("Ulriczeit", 33), ("Mondstille", 1), ("Vorhexen", 33)]]
WHAT_MAX, SAY_MAX, SIGNS_MAX, BECAUSE_MAX = 300, 160, 200, 120
HOLY = os.path.join(ROOT, "tools", "timeline", "holy-days.json")
LINKS = ("needs", "leans", "instead")                  # what a fix may change on an event already in the file
STOP = set("the a an of and to in on at by for with from as is was were be been his her their its that this "
           "he she they it who which into but or not are has had have".split())


def fold(s):
    s = unicodedata.normalize("NFD", str(s or "").strip().lower())
    s = "".join(c for c in s if unicodedata.category(c) != "Mn").replace("’", "'").replace("`", "'")
    return re.sub(r"^the\s+", "", s)


def toks(s):
    return re.findall(r"[^\W_]+(?:'[^\W_]+)?", s or "")


def shared_runs(field, source, n=5, need=3):
    """Runs of words `field` shares with `source`: n in a row with `need` content words, or 8 in a row."""
    st = [w.lower() for w in toks(source)]
    grams = set(tuple(st[i:i + n]) for i in range(len(st) - n + 1))
    w = toks(field)
    wl = [x.lower() for x in w]
    out, i = [], 0
    while i <= len(wl) - n:
        if tuple(wl[i:i + n]) in grams:
            j = i + n
            while j < len(wl) and tuple(wl[j - n + 1:j + 1]) in grams:
                j += 1
            run = w[i:j]
            content = [x for x in run if x[0].islower() and x.lower() not in STOP]
            if len(content) >= need or len(run) >= 8:
                out.append(" ".join(run))
            i = j
        else:
            i += 1
    return out


def slug(s, words=3):
    s = unicodedata.normalize("NFD", str(s or ""))
    s = "".join(c for c in s if unicodedata.category(c) != "Mn").lower()
    s = re.sub(r"^(the|a|an)\s+", "", s)
    parts = [p for p in re.split(r"[^a-z0-9]+", s) if p and p not in ("the", "of", "a", "an", "and")]
    return "-".join(parts[:words]) or "event"


def read_json(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def write_json(path, data):
    with open(path, "w", encoding="utf-8", newline="\n") as fh:
        json.dump(data, fh, ensure_ascii=False, indent=1)
        fh.write("\n")


def with_holy(timeline):
    """The timeline with the holy days of their own file in it, before the pillars and the events."""
    holy = read_json(HOLY)
    rest = {k: v for k, v in timeline.items() if k not in ("holyFolk", "holyDays")}
    tail = {k: rest.pop(k) for k in ("pillars", "events") if k in rest}
    return {**rest, "holyFolk": holy["folk"], "holyDays": holy["days"], **tail}


def load_fixes(path):
    if not path:
        return {}
    if path.endswith(".json"):
        return read_json(path)
    ns = {}
    with open(path, encoding="utf-8") as f:
        exec(compile(f.read(), path, "exec"), ns)
    return ns.get("F", {})


class Gazetteer:
    def __init__(self, g):
        self.g = g
        self.place = {}
        for name, p in g["places"].items():
            self.place[fold(name)] = name
            for a in p.get("aliases", []):
                self.place[fold(a)] = name
        self.region = {}
        for name, r in g["regions"].items():
            self.region[fold(name)] = name
            for a in r.get("aliases", []):
                self.region[fold(a)] = name
        self.far = {}
        for name, f in g["far"].items():
            self.far[fold(name)] = name
            for a in f.get("aliases", []):
                self.far[fold(a)] = name
        self.inside = {fold(n): region for region, names in g.get("inside", {}).items() for n in names}

    @staticmethod
    def shown(written, canon):
        """Keep the book's own name for a place (Reikdorf, Tor Alessi), but not a description of a spot."""
        w = str(written or "").strip()
        if not w or "," in w or re.match(r"(?i)^(a|an|the)\s", w) or not w[0].isupper():
            return canon
        return w

    def settle(self, w):
        """A `where` given by the recheck -> the same, with region and far names made canonical."""
        w = dict(w)
        if w.get("sky"):
            return {"sky": True}, None
        if "far" in w:
            f = self.far.get(fold(w["far"]))
            if not f:
                return None, f"far land not in the gazetteer: {w['far']}"
            w["far"] = f
            return w, None
        if "region" in w:
            r = self.region.get(fold(w["region"]))
            if not r:
                return None, f"region not in the gazetteer: {w['region']}"
            w["region"] = r
            return w, None
        if "at" in w:
            return w, None
        if "name" in w:
            if fold(w["name"]) in self.place:
                return w, None
            r = self.inside.get(fold(w["name"]))
            if r:
                return {"region": r, "name": w["name"]}, None
            return None, f"place not in the gazetteer: {w['name']}"
        return None, "an empty where"

    def resolve(self, rec):
        if rec.get("sky"):
            return {"sky": True}
        p, land = rec.get("place"), rec.get("land")
        fp, fl = fold(p), fold(land)
        if p and fp in self.far:
            return {"far": self.far[fp]}
        if land and fl in self.far:
            return {"far": self.far[fl], **({"name": p} if p and fp != fl else {})}
        if p and land and fp == fl and fl in self.region:
            return {"region": self.region[fl]}
        if p and fp in self.place:
            return {"name": self.shown(p, self.place[fp])}
        if p and fp in self.region:
            return {"region": self.region[fp]}
        if p and fp in self.inside:
            return {"region": self.inside[fp], "name": p}
        if land and fl in self.region:
            return {"region": self.region[fl], **({"name": p} if p and fp != fl else {})}
        for n in rec.get("names") or []:
            if fold(n) in self.place:
                return {"name": self.shown(n, self.place[fold(n)])}
        for n in rec.get("names") or []:
            if fold(n) in self.region:
                return {"region": self.region[fold(n)]}
        return None


def clean_when(w):
    out = {}
    for k in ("y", "m", "d", "fest", "season", "part", "y2", "season2", "approx"):
        v = w.get(k)
        if v is None or v == "" or v is False:          # 0 is a year (Sigmar's crowning), never "no value"
            continue
        out[k] = v
    return out


def plain(cand):
    return cand["text"].replace("[[", "").replace("]]", "")   # without the finder's date marks


def settle_leans(leans, cands, own=()):
    """The fixes' leans -> (the leans as the file keeps them, what is wrong). A lean is read from the passages its
    `cand` names, else from the record's own; the first is its source, and `because` may copy none of them."""
    out, wrong = [], []
    for lean in leans:
        lean = dict(lean)
        named = lean.pop("cand", None) or list(own)
        named = [named] if isinstance(named, str) else named
        at, because = f"lean on {lean.get('on')}", lean.get("because") or ""
        missing = [c for c in named if c not in cands]
        if missing or not named:
            wrong.append(f"{at}: read from {', '.join(missing)}, which is not in the candidates" if missing else f"{at}: names no passage (cand)")
            continue
        if len(because) > BECAUSE_MAX:
            wrong.append(f"{at}: because is {len(because)} characters, over {BECAUSE_MAX}")
        for c in named:
            hits = shared_runs(because, plain(cands[c]))
            if hits:
                wrong.append(f"{at}: because shares {len(hits)} run(s) of words with {c}: " + " | ".join(h[:60] for h in hits))
        lean["src"] = {k: cands[named[0]][k] for k in ("book", "ref")}
        out.append(lean)
    return out, wrong


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--cands")
    ap.add_argument("--records", default=[], nargs="+")
    ap.add_argument("--fixes")
    ap.add_argument("--places", default=os.path.join(ROOT, "tools", "timeline", "places.json"))
    ap.add_argument("--out", default=os.path.join(ROOT, "dm-kit", "foundry", "timeline.json"))
    ap.add_argument("--add", action="store_true")
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--holy", action="store_true")
    a = ap.parse_args(argv)
    if a.holy:
        out = with_holy(read_json(a.out))
        if not a.check:
            write_json(a.out, out)
        print(f"{'would write' if a.check else 'wrote'} {os.path.relpath(a.out, ROOT)}: {len(out['holyDays'])} holy days")
        return 0
    if not a.cands:
        ap.error("--cands is needed (or --holy)")

    cands, order = {}, {}
    with open(a.cands, encoding="utf-8") as fh:
        for i, line in enumerate(fh):
            c = json.loads(line)
            cands[c["id"]] = c
            order[c["id"]] = int(c.get("order", i))
    recs = []
    for pat in a.records:
        for f in sorted(glob.glob(pat)):
            recs += read_json(f)
    fixes = load_fixes(a.fixes)
    gaz = Gazetteer(read_json(a.places))
    problems = []

    events, seen_ids, pillars = [], set(), []
    if a.add and os.path.exists(a.out):
        old = read_json(a.out)
        events = old.get("events", [])
        pillars = old.get("pillars", [])               # Build 2's chain: kept as it is
        seen_ids = {e["id"] for e in events}

    # fixes to events already in the file
    for e in events:
        f = fixes.get(e["id"], {})
        problems += [f"{e['id']}: {k}: only needs, leans and instead of an event in the file can be changed" for k in f if k not in LINKS]
        leans, wrong = settle_leans(f.get("leans", []), cands)
        problems += [f"{e['id']}: {w}" for w in wrong]
        e.update({**{k: f[k] for k in LINKS if k in f}, **({"leans": leans} if leans else {})})
    problems += [f"{i}: a fix for neither a candidate nor an event in the file" for i in fixes if i not in cands and i not in seen_ids]

    by = {}
    dropped = collections.Counter()
    for r in recs:
        r = dict(r)
        f = fixes.get(r["id"], {})
        for k, v in f.items():
            if k not in ("drop", "merge", "where"):
                r[k] = v
        if "drop" in f or (not r.get("keep") and "merge" not in f and not f.get("keep")):
            dropped["not an event" if r.get("keep") is False and "drop" not in f else "dropped on recheck"] += 1
            continue
        if r.get("storm"):
            dropped["the Storm of Chaos (decision 1)"] += 1
            continue
        r["_fix"] = f
        by[r["id"]] = r

    # merges: a record joins its target as another source
    joined = collections.defaultdict(list)
    for i, r in list(by.items()):
        t = r["_fix"].get("merge")
        if not t:
            continue
        while t in by and by[t]["_fix"].get("merge"):
            t = by[t]["_fix"]["merge"]
        if t not in by:
            problems.append(f"{i}: merges into {t}, which is not kept")
            continue
        joined[t].append(r)
        del by[i]

    # what is already in the file: a source and a date, and for an alternative the event it stands in for (the same page often gives both)
    have_src = {(s["book"], s["ref"], json.dumps(e["when"], sort_keys=True), e.get("instead")) for e in events for s in e.get("src", [])}

    new = []
    for i, r in sorted(by.items(), key=lambda kv: order[kv[0]]):
        c = cands[i]
        if r.get("instead") and not r.get("when"):     # an alternative with no date: the window of what it stands in for
            r["when"] = next((e["when"] for e in events + new if e["id"] == r["instead"]), None)
        if not r.get("when") or r["when"].get("y") is None:
            problems.append(f"{i}: kept with no date")
            continue
        when = clean_when(r["when"])
        given = r["_fix"].get("where") or r.get("where")
        if given:
            where, err = gaz.settle(given)
            if err:
                problems.append(f"{i}: {err}")
                continue
        else:
            where = gaz.resolve(r)
            if not where:
                problems.append(f"{i}: no spot (place {r.get('place')!r}, land {r.get('land')!r}, book {c['book']})")
                continue
        src = [{"book": c["book"], "ref": c["ref"], "tier": c["tier"]}]
        also = []
        for m in sorted(joined.get(i, []), key=lambda m: order[m["id"]]):
            mc = cands[m["id"]]
            if mc["tier"] < c["tier"]:
                problems.append(f"{m['id']}: merges into {i}, a lower tier source: swap them")
            mw = clean_when(m.get("when") or {})
            s = {"book": mc["book"], "ref": mc["ref"], "tier": mc["tier"]}
            if mw and mw != when:
                also.append({"when": mw, **s})
            elif s not in src:
                src.append(s)
        if (c["book"], c["ref"], json.dumps(when, sort_keys=True), r.get("instead")) in have_src:
            continue                                   # already in the file (--add)
        e = {"id": None, "when": when, "order": order[i], "where": where,
             "size": int(r.get("size") or 1), "tags": list(r.get("tags") or []),
             "what": (r.get("what") or "").strip(), "say": (r.get("say") or "").strip()}
        if (r.get("signs") or "").strip():
            e["signs"] = r["signs"].strip()
        if r.get("names"):
            e["names"] = list(r["names"])
        if r.get("fated"):
            e["fated"] = True
        if r.get("needs"):                             # a link into the chain, given by the recheck (Build 3)
            e["needs"] = list(r["needs"])
        if r.get("leans"):
            e["leans"], wrong = settle_leans(r["leans"], cands, [i] + [m["id"] for m in joined.get(i, [])])
            problems += [f"{i}: {w}" for w in wrong]
        if r.get("instead"):
            e["instead"] = r["instead"]
        e["adventure"] = r.get("adventure") or None
        e["src"] = src
        if also:
            e["also"] = also
        e["_cand"] = [i] + [m["id"] for m in joined.get(i, [])]
        base = f"e-{'m' + str(-when['y']) if when['y'] < 0 else when['y']}-" + slug(
            where.get("name") or (r.get("names") or [None])[0] or where.get("region") or where.get("far") or "sky")
        eid, k = base, 2
        while eid in seen_ids:
            eid, k = f"{base}-{k}", k + 1
        seen_ids.add(eid)
        e["id"] = eid
        new.append(e)

    # lengths and our own words
    copy = 0
    for e in new:
        for fld, mx in (("what", WHAT_MAX), ("say", SAY_MAX), ("signs", SIGNS_MAX)):
            if len(e.get(fld) or "") > mx:
                problems.append(f"{e['_cand'][0]} ({e['id']}): {fld} is {len(e[fld])} characters, over {mx}")
        if e["when"]["y"] >= 2500 and not e["say"]:
            problems.append(f"{e['_cand'][0]} ({e['id']}): no say (news needs what folk say)")
        if not e["what"]:
            problems.append(f"{e['_cand'][0]} ({e['id']}): no what")
        for ci in e["_cand"]:
            text = plain(cands[ci])
            for fld in ("what", "say", "signs"):
                hits = shared_runs(e.get(fld), text)
                if hits:
                    copy += 1
                    problems.append(f"{e['_cand'][0]} ({e['id']}): {fld} shares {len(hits)} run(s) of words with {ci}: "
                                    + " | ".join(h[:60] for h in hits))

    # possible repeats: the same year and place, or the same year and two shared names
    groups = collections.defaultdict(list)
    for e in new:
        key = (e["when"]["y"], fold(e["where"].get("name") or e["where"].get("region") or e["where"].get("far") or "sky"))
        groups[key].append(e)
    repeats = [g for g in groups.values() if len(g) > 1 and len({s["book"] for x in g for s in x["src"]}) > 1]

    # counts only
    cent = collections.Counter()
    for e in new:
        y = e["when"]["y"]
        cent[(y // 100) * 100 if y >= 0 else -1000 * ((-y + 999) // 1000)] += 1
    books = collections.Counter(s["book"] for e in new for s in e["src"][:1])
    late = sum(1 for e in new if 2512 <= e["when"]["y"] <= 2528)
    adv = sum(1 for e in new if e["adventure"])
    print(f"records read: {len(recs)}; kept as events: {len(new)} (+{sum(len(v) for v in joined.values())} merged in as sources); "
          f"left out: {dict(dropped)}")
    print(f"2512 to 2528: {late}; waiting for an adventure: {adv}; sky: {sum(1 for e in new if e['where'].get('sky'))}; "
          f"far lands: {sum(1 for e in new if e['where'].get('far'))}")
    print("by source:", json.dumps(dict(books.most_common()), ensure_ascii=False))
    print("by century:", ", ".join(f"{k}s: {v}" if k >= 0 else f"{-k - 999} to {-k} years before the Empire: {v}" for k, v in sorted(cent.items())))
    leans = [x for e in events + new for x in e.get("leans", [])]
    def tally(key, words):
        return ", ".join(f"{w} {sum(1 for x in leans if x.get(key) == w)}" for w in words)
    print(f"leans: {len(leans)} ({tally('strength', ('strong', 'medium', 'loose'))}; {tally('effect', ('smaller', 'later', 'stops'))}); "
          f"alternatives: {sum(1 for e in events + new if e.get('instead'))}")
    if repeats:
        print(f"possible repeats to look at: {len(repeats)} groups")
        for g in repeats:
            print("  ", " ".join(f"{x['_cand'][0]}" for x in g))
    if problems:
        print(f"{len(problems)} problem(s):")
        for p in problems:
            print("  ", p)
    if problems or a.check:
        return 1 if problems else 0

    for e in new:
        del e["_cand"]
    g = gaz.g
    out = {
        "about": ("The world timeline (brief project-files/briefs/world-timeline.md): dated events from the books Dustin owns "
                  "(src tier 1 4e books and modules, 2 End Times, 3 novels) and, where they are silent, from the Lexicanum fan wiki's "
                  "timeline (tier 4, ranked below every book; Dustin's choice 2026-11-21), written in our own words; no record quotes a source. what is the GM truth, say what common folk say when the "
                  "news comes, signs what could be seen beforehand where the book gives it. src names the book and page; also "
                  "holds another source's different date. size, reach, far, regions, places and say are ours, never the books'. "
                  "An event with adventure waits for the party. Made by tools/timeline/build-timeline.py; checked by "
                  "tools/timeline/lint.mjs. GM material: never shown to players as it stands. Build 2 (the chain): pillars are the "
                  "people, things and forces the books say events depend on; needs, any and ends are links the books make plain, "
                  "each checked against its source; state durations and the one end record's place in the chain are ours. The "
                  "branching timeline (brief project-files/briefs/branching-timeline.md): leans, with their strengths and "
                  "effects, are ours, read from the sources they name; instead marks what a book itself says happens when "
                  "another event does not. holyDays (#191, brief project-files/briefs/holy-days.md) are the books' dated "
                  "festivals and holyFolk who keeps them, both from tools/timeline/holy-days.json."),
        "version": 1,
        "calendar": {"seasons": {"spring": "Mitterfruhl", "summer": "Sonnstill", "autumn": "Mittherbst", "winter": "Mondstille"},
                     "months": CALENDAR},
        "reach": {"1": 50, "2": 150, "3": 600, "4": 1500, "5": None},
        "miles_per_px": 0.1965,
        "far": {k: {kk: vv for kk, vv in v.items() if kk != "aliases"} | ({"aliases": v["aliases"]} if v.get("aliases") else {})
                for k, v in g["far"].items()},
        "regions": g["regions"],
        "places": g["places"],
        "pillars": pillars,
        "events": sorted(events + new, key=lambda e: (e["when"]["y"], e["order"])),
    }
    write_json(a.out, with_holy(out))
    print(f"wrote {os.path.relpath(a.out, ROOT)}: {len(out['events'])} events")
    return 0


if __name__ == "__main__":
    sys.exit(main())
