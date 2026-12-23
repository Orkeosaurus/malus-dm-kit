"""Nothing lost (guide room #108, Builds 1 to 4, brief project-files/briefs/guide-room.md, checks 1 and 4).

    python3 dm-kit/build-test/guide-room/nothing_lost.py [<git ref of the guide before>]   Build 1 (reworded.json)
    python3 dm-kit/build-test/guide-room/nothing_lost.py --b2                            Build 2 (reworded-b2.json)
    python3 dm-kit/build-test/guide-room/nothing_lost.py --b3                            Build 3, the "Next to move"
                                                                                         list (reworded-b3.json)
    python3 dm-kit/build-test/guide-room/nothing_lost.py --b4                            Build 4, the second list
                                                                                         (reworded-b4.json)

1. The guide: every sentence of the guide before the build (its date stamps cut the same way, stamps.strip) is in
   the new guide or a part (guide look-ups #89's nothing_lost.destinations). A sentence found nowhere is listed;
   reworded.json names those changed on purpose (a stub, a merge) and where their meaning now lives.
2. The desks: the fight desk's, the roll desk's and the practice judge's whole text before (the old guide, stamps
   cut, the old config) and after (the new guide, the new config with its "part:" entries) hold the same sentences:
   every sentence before is there after, except those reworded.json names. Order may change. The fight desk's look-ups
   (look_ups) count as its text; what its config leaves out (leave_out) does not (#130).
Exit 0 when nothing is missing, else 1. Pure: reads files and git, writes nothing.
"""
import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
KIT = os.path.dirname(os.path.dirname(HERE))
REPO = os.path.dirname(KIT)
import importlib.util  # noqa: E402

sys.path.insert(0, os.path.join(KIT, "panel"))
sys.path.insert(0, HERE)
_spec = importlib.util.spec_from_file_location("lookups_nothing_lost", os.path.join(KIT, "build-test", "guide-lookups",
                                                                               "nothing_lost.py"))
NL = importlib.util.module_from_spec(_spec)   # #89's sentences, norm, destinations, check
_spec.loader.exec_module(NL)
import stamps  # noqa: E402
import fight_desk as FD  # noqa: E402

BEFORE = "10e5c6d"           # main before the build (the brief's commit)
BEFORE_B2 = "4380bd3"        # main before Build 2 (Build 1 passed, its report pushed)
BEFORE_B3 = "1da8b65"        # main before Build 3 (the "Next to move" list, 2026-12-19)
BEFORE_B4 = "12907bed"       # main before Build 4 (the second list, 2026-12-19); at the merge, the main it lands on
DESKS = {"fight desk": "dm-kit/panel/fight-config.json", "roll desk": "dm-kit/panel/roll-config.json",
         "practice judge": "dm-kit/practice/rubric.json"}


def git_show(ref, path):
    return subprocess.run(["git", "-C", REPO, "show", f"{ref}:{path}"], capture_output=True, text=True,
                          encoding="utf-8", check=True).stdout


def entries(cfg):
    return (cfg.get("sections") or cfg.get("entries") or []) + [FD.PART + f for f in cfg.get("look_ups") or []]


def desk_text(guide, cfg, kit=None):
    return FD.cut(guide, entries(cfg), kit, cfg.get("leave_out") or ())


def desk_check(ref, reworded):
    out = {}
    old_guide = stamps.strip(git_show(ref, "dm-kit/CLAUDE.md"))[0]
    with open(os.path.join(KIT, "CLAUDE.md"), encoding="utf-8") as f:
        new_guide = f.read()
    for name, path in DESKS.items():
        old_text, _ = desk_text(old_guide, json.loads(git_show(ref, path)))
        with open(os.path.join(REPO, *path.split("/")), encoding="utf-8") as f:
            new_text, missing = desk_text(new_guide, json.loads(f.read()), KIT)
        have = NL.norm(new_text)
        lost = [s for s in dict.fromkeys(NL.sentences(old_text)) if s not in have and s not in reworded]
        out[name] = (lost, missing, len(old_text), len(new_text))
    return out


def main(argv):
    b2, b3, b4 = "--b2" in argv, "--b3" in argv, "--b4" in argv
    args = [a for a in argv[1:] if a not in ("--b2", "--b3", "--b4")]
    ref = args[0] if args else (BEFORE_B4 if b4 else BEFORE_B3 if b3 else BEFORE_B2 if b2 else BEFORE)
    old = stamps.strip(git_show(ref, "dm-kit/CLAUDE.md"))[0]
    rw_path = os.path.join(HERE, "reworded-b4.json" if b4 else "reworded-b3.json" if b3 else "reworded-b2.json" if b2
                           else "reworded.json")
    reworded = json.loads(NL.read(rw_path)) if os.path.isfile(rw_path) else {}
    missing, doubled = NL.check(old, NL.destinations(), reworded)
    bad = bool(missing)
    for s in missing:
        print("MISSING  " + s[:220])
    for s, where in doubled:
        print(f"DOUBLED  ({', '.join(where)})  {s[:160]}")
    print(f"guide: {len(NL.sentences(old))} sentences before; {len(missing)} missing, {len(doubled)} said twice; "
          f"{len(reworded)} reworded on purpose ({os.path.basename(rw_path)})")
    for name, (lost, gone, a, b) in desk_check(ref, reworded).items():
        for s in lost:
            print(f"DESK LOST ({name})  {s[:200]}")
        for e in gone:
            print(f"DESK ENTRY NOT FOUND ({name})  {e}")
        print(f"{name}: {a} -> {b} characters; {len(lost)} sentences lost, {len(gone)} entries not found")
        bad = bad or bool(lost or gone)
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
