"""Nothing lost: every sentence of the guide before the look-ups build is in the new guide or in exactly one
part (guide look-ups #89, Build 1, brief project-files/briefs/guide-lookups.md, check 1).

    python3 dm-kit/build-test/guide-lookups/nothing_lost.py [<git ref of the guide before>]

The guide before is `git show <ref>:dm-kit/CLAUDE.md` (default 4b22c78, the last commit before the build).
Where a sentence went: the new guide, a part under dm-kit/guide/, a procedure file, or the library index
(the premium modules paragraph). A sentence found nowhere is listed; the build reads each one and either
puts it back or names it in reworded.json with where its meaning now lives (a stub, a prompt the bridge
writes). A sentence in the guide and a part both, or in two parts, is listed as a duplicate.
Exit 0 when nothing is missing or doubled, else 1. Pure: reads files and git, writes nothing.
"""
import json
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
KIT = os.path.dirname(os.path.dirname(HERE))          # dm-kit
REPO = os.path.dirname(KIT)
BEFORE = "4b22c78"


def norm(text):
    """One line of text: markdown line starts (bullets, numbers) dropped, whitespace collapsed."""
    out = []
    for ln in text.split("\n"):
        ln = re.sub(r"^\s*(?:[-*]|\d+\.)\s+", "", ln)
        out.append(ln.strip())
    return re.sub(r"\s+", " ", " ".join(out)).strip()


def blocks(text):
    """The guide's units: a heading, a table row, a bullet with its wrapped lines, a paragraph."""
    cur, out = [], []
    for ln in text.split("\n"):
        new = (not ln.strip() or ln.startswith("#") or ln.lstrip().startswith("|")
               or re.match(r"^\s*(?:[-*]|\d+\.)\s", ln) or ln.strip().startswith("```"))
        if new and cur:
            out.append(cur)
            cur = []
        if ln.strip():
            cur.append(ln)
        if ln.startswith("#") or ln.lstrip().startswith("|") or ln.strip().startswith("```"):
            out.append(cur)
            cur = []
    if cur:
        out.append(cur)
    return [b for b in out if b]


def sentences(text):
    """Every sentence of a text, normalized (a table row or heading is one)."""
    out = []
    for b in blocks(text):
        s = norm("\n".join(b))
        if not s or set(s) <= set("|-: `"):
            continue
        if b[0].lstrip().startswith(("|", "#")):
            out.append(s)
            continue
        out += [x.strip() for x in re.split(r"(?<=[.!?])\s+(?=[A-Z*`\"(\[>])", s) if len(x.strip()) > 3]
    return out


def read(path):
    with open(path, encoding="utf-8") as f:
        return f.read()


def destinations():
    """name -> normalized text of every place a moved sentence may now be."""
    d = {"guide": norm(read(os.path.join(KIT, "CLAUDE.md")))}
    gdir = os.path.join(KIT, "guide")
    for root, _, files in os.walk(gdir):
        for f in sorted(files):
            if f.endswith(".md"):
                p = os.path.join(root, f)
                text = read(p).split("\n", 1)[1] if read(p).startswith("When:") else read(p)
                d[os.path.relpath(p, KIT).replace("\\", "/")] = norm(text)
    for f in sorted(os.listdir(os.path.join(KIT, "procedures"))):
        if f.endswith(".md"):
            d["procedures/" + f] = norm(read(os.path.join(KIT, "procedures", f)))
    d["digests/library-index.md"] = norm(read(os.path.join(KIT, "digests", "library-index.md")))
    return d


def check(old_text, dest, reworded):
    missing, doubled, seen = [], [], set()
    for s in sentences(old_text):
        if s in seen:
            continue
        seen.add(s)
        where = [k for k, v in dest.items() if s in v]
        parts = [k for k in where if k.startswith("guide/") or k == "digests/library-index.md"]
        if not where:
            if s not in reworded:
                missing.append(s)
        elif len(s) > 40 and (len(parts) > 1 or ("guide" in where and parts)):
            doubled.append((s, where))
    return missing, doubled


def main(argv):
    ref = argv[1] if len(argv) > 1 else BEFORE
    old_text = subprocess.run(["git", "-C", REPO, "show", f"{ref}:dm-kit/CLAUDE.md"], capture_output=True,
                              text=True, encoding="utf-8", check=True).stdout
    rw_path = os.path.join(HERE, "reworded.json")
    reworded = json.loads(read(rw_path)) if os.path.isfile(rw_path) else {}
    missing, doubled = check(old_text, destinations(), reworded)
    for s in missing:
        print("MISSING  " + s[:220])
    for s, where in doubled:
        print(f"DOUBLED  ({', '.join(where)})  {s[:160]}")
    print(f"{len(sentences(old_text))} sentences before; {len(missing)} missing, {len(doubled)} doubled; "
          f"{len(reworded)} reworded on purpose (reworded.json)")
    return 1 if missing or doubled else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
