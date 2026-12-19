"""The DM guide in tightened English (#117, brief project-files/briefs/guide-tightening.md): the cloud check.

    python3 dm-kit/build-test/guide-tight/check_map.py --make [<git ref>]   write map.json against the guide at <ref>
    python3 dm-kit/build-test/guide-tight/check_map.py                      check the new guide against map.json

map.json holds, for every sentence of the old guide (guide look-ups #89's sentence split), the sentence of the new
guide that carries it: the best word match inside the same "## " section (the rewrite keeps every heading, so the
sections line up). same-meaning.mjs, on the PC, has Haiku judge every pair; this file checks what code can tell:

1. every old sentence has its entry, and each entry's new sentence is in the new guide;
2. facts kept: every number, `code` span and "quoted" span of an old section is in the same new section, unless
   dropped.json names it with the reason (a duplicate, an example shortened);
3. the RULE ZERO section byte for byte, and every heading kept in the same order;
4. every line start the fight desk, the roll desk and the practice judge cut by is still found;
5. pairs whose word match is under 0.5 are listed to read (not a failure: Haiku judges every pair).
Exit 1 when 1-4 fail.
"""
import hashlib
import importlib.util
import json
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
KIT = os.path.dirname(os.path.dirname(HERE))
REPO = os.path.dirname(KIT)
sys.path.insert(0, os.path.join(KIT, "panel"))
_spec = importlib.util.spec_from_file_location("lookups_nothing_lost", os.path.join(KIT, "build-test", "guide-lookups",
                                                                               "nothing_lost.py"))
NL = importlib.util.module_from_spec(_spec)   # #89's sentences, norm
_spec.loader.exec_module(NL)
import fight_desk as FD  # noqa: E402

BEFORE = "89092088"          # main before the rewrite (the brief's commit); at the merge, the main it is merged onto
MAP = os.path.join(HERE, "map.json")
DROPPED = os.path.join(HERE, "dropped.json")
DESKS = {"fight desk": "dm-kit/panel/fight-config.json", "roll desk": "dm-kit/panel/roll-config.json",
         "practice judge": "dm-kit/practice/rubric.json"}
STOP = set("""a an the and or but of to in on at by for with from as is are be been it its this that these those
who whom what which when where how than then so not no never do does did if else only one their them they you your
he she his her our we us all any each every there here into onto up out over under about after before while""".split())


def git_show(ref, path):
    return subprocess.run(["git", "-C", REPO, "show", f"{ref}:{path}"], capture_output=True, text=True,
                          encoding="utf-8", check=True).stdout


def read(path):
    with open(path, encoding="utf-8") as f:
        return f.read()


def sections(text):
    """[(heading, body)] by "## " headings; the text before the first is under ""."""
    out, head, cur = [], "", []
    for ln in text.split("\n"):
        if ln.startswith("## "):
            out.append((head, "\n".join(cur)))
            head, cur = ln.strip(), []
        else:
            cur.append(ln)
    out.append((head, "\n".join(cur)))
    return out


def words(s):
    """Its content words; a sentence of only small words ("What do you do?") is all of its words."""
    every = set(re.findall(r"[a-z0-9']+", s.lower()))
    return {w for w in every if w not in STOP and len(w) > 1} or every


def facts(text):
    """What must survive a rewrite of a section: numbers (with their sign or page), `code` spans, "quoted" spans."""
    fences = set(NL.norm(b) for b in re.findall(r"```.*?```", text, re.S))   # a fenced example: kept whole
    t = NL.norm(re.sub(r"```.*?```", " ", text, flags=re.S))
    code = fences | set(re.findall(r"`[^`]+`", t))
    bare = re.sub(r"`[^`]+`", " ", t)
    quoted = set(re.findall(r"\"[^\"]{2,}\"", bare))
    nums = set(re.findall(r"(?:pp?\. ?)?[-+]?\d+(?:[.,:]\d+)*%?", re.sub(r"\"[^\"]*\"", " ", bare)))
    return code | quoted | nums


def make(ref):
    old, new = git_show(ref, "dm-kit/CLAUDE.md"), read(os.path.join(KIT, "CLAUDE.md"))
    new_secs = dict(sections(new))
    entries = []
    for head, body in sections(old):
        cands = NL.sentences(new_secs.get(head, ""))
        for s in NL.sentences(body):
            w = words(s)
            best, score = "", 0.0
            for c in cands:
                sc = len(w & words(c)) / max(1, len(w))
                if sc > score:
                    best, score = c, sc
            entries.append({"section": head, "old": s, "new": best, "match": round(score, 2)})
    with open(MAP, "w", encoding="utf-8") as f:
        json.dump({"old_ref": ref, "old_sha": hashlib.sha1(old.encode()).hexdigest()[:12], "entries": entries}, f,
                  indent=1, ensure_ascii=False)
        f.write("\n")
    print(f"map.json: {len(entries)} sentences of the guide at {ref}")


def check():
    m = json.loads(read(MAP))
    old, new = git_show(m["old_ref"], "dm-kit/CLAUDE.md"), read(os.path.join(KIT, "CLAUDE.md"))
    dropped = json.loads(read(DROPPED)) if os.path.exists(DROPPED) else {}
    bad = 0

    def fail(msg):
        nonlocal bad
        bad += 1
        print("FAIL " + msg)

    if hashlib.sha1(old.encode()).hexdigest()[:12] != m["old_sha"]:
        fail(f"map.json was made against another guide than {m['old_ref']}: run --make again")
    have = {(e["section"], e["old"]) for e in m["entries"]}
    new_secs = dict(sections(new))
    new_sent = {h: set(NL.sentences(b)) for h, b in new_secs.items()}
    for head, body in sections(old):
        for s in NL.sentences(body):
            if (head, s) not in have:
                fail(f"1 not in the map ({head or 'top'}): {s[:120]}")
    for e in m["entries"]:
        if e["new"] not in new_sent.get(e["section"], set()):
            fail(f"1 the map's new sentence is not in the new guide ({e['section'] or 'top'}): {e['new'][:120]}")
    for head, body in sections(old):
        lost = facts(body) - facts(new_secs.get(head, "")) - set(dropped.get(head or "top", {}))
        for x in sorted(lost):
            fail(f"2 {head or 'top'}: {x} is gone (dropped.json names a deliberate drop)")
    rz = [b for h, b in sections(old) if h.startswith("## RULE ZERO")]
    if not rz or [b for h, b in sections(new) if h.startswith("## RULE ZERO")] != rz:
        fail("3 the RULE ZERO section is not byte for byte the same")
    if [h for h, _ in sections(old)] != [h for h, _ in sections(new)]:
        fail("3 the headings changed: " + str(sorted(set(h for h, _ in sections(old)) ^ set(h for h, _ in sections(new)))))
    for name, path in DESKS.items():
        cfg = json.loads(read(os.path.join(REPO, *path.split("/"))))
        _, missing = FD.cut(new, cfg.get("sections") or cfg.get("entries") or [], KIT)
        for x in missing:
            fail(f"4 the {name}'s entry is not found: {x}")
    low = [e for e in m["entries"] if e["match"] < 0.5]
    for e in low:
        print(f"READ {e['match']:.2f} ({e['section'] or 'top'}) {e['old'][:100]}\n          -> {e['new'][:100]}")
    o, n = len(old.encode()), len(new.encode())
    print(f"guide {o} -> {n} bytes ({100 * (o - n) // o}% less); {len(m['entries'])} sentences mapped, {len(low)} to read")
    print(f"{bad} check(s) FAILED" if bad else "all checks passed")
    return 1 if bad else 0


if __name__ == "__main__":
    if "--make" in sys.argv:
        i = sys.argv.index("--make")
        make(sys.argv[i + 1] if len(sys.argv) > i + 1 else BEFORE)
    else:
        sys.exit(check())
