"""Dungeon maker build 2: puts the new make section into the live scene-maker.js and widens the help line.
Usage: python -I update_make_b2.py <scene-maker.js> <make-section.js>
Writes <scene-maker.js>.pre-make-b2.bak first (once). Stops with nothing written if an anchor is missing."""
import sys, os, shutil
sm_p, sec_p = sys.argv[1:3]
src = open(sm_p, encoding="utf8").read()
section = open(sec_p, encoding="utf8").read().rstrip() + "\n\n"
a = src.find("// ---------- places made from scratch")
b = src.find("\nswitch (act) {")
if a < 0 or b < 0 or b < a: print("STOP: make section or switch not found; nothing written"); sys.exit(1)
out = src[:a] + section + src[b + 1:]
old = '"make {place, kind: cave|tunnel|dungeon, by?, purpose?, folk?, rooms?: [name | {name, use?, off?, side?, size?, locked?, secret?}], only?, size?, state?, land?, lit?, go?} | " +'
new = '"make {place, kind: cave|tunnel|dungeon|crypt|sewer|mine, by?, purpose?, folk?, rooms?: [name | {name, use?, off?, side?, size?, locked?, secret?}], only?, size?, state?, now?, features?: [collapse | no collapse], land?, lit?, go?} | " +'
if new not in out:
    if out.count(old) != 1: print("STOP: help line not found once; nothing written"); sys.exit(1)
    out = out.replace(old, new)
old2 = "//   make      {place, kind, by?, purpose?, folk?, rooms?, only?, size?, state?, land?, lit?, go?}   a place drawn"
new2 = "//   make      {place, kind, by?, purpose?, folk?, rooms?, only?, size?, state?, now?, features?, land?, lit?, go?}   a place drawn"
if new2 not in out:
    if out.count(old2) != 1: print("STOP: header line not found once; nothing written"); sys.exit(1)
    out = out.replace(old2, new2)
bak = sm_p + ".pre-make-b2.bak"
if not os.path.exists(bak): shutil.copy2(sm_p, bak)
open(sm_p, "w", encoding="utf8", newline="\n").write(out)
print("done: section, help line, header; backup", bak)
