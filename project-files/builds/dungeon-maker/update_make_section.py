"""Replaces the dungeon maker section in an already patched scene-maker.js with a newer make-section.js.
Usage: python -I update_make_section.py <scene-maker.js> <make-section.js>
The section runs from its first line ("// ---------- places made from scratch") to just before
"switch (act) {". Stops with nothing written if either end is not found exactly once."""
import sys
sm_p, sec_p = sys.argv[1:3]
src = open(sm_p, encoding="utf8").read()
sec = open(sec_p, encoding="utf8").read().rstrip() + "\n\n"
start = "// ---------- places made from scratch"
if src.count(start) != 1 or src.count("\nswitch (act) {") != 1:
    print("STOP: section start or 'switch (act) {' not found once; nothing written"); sys.exit(1)
a = src.index(start); b = src.index("\nswitch (act) {") + 1
if a > b:
    print("STOP: section is not before the switch; nothing written"); sys.exit(1)
new = src[:a] + sec + src[b:]
if new == src:
    print("no change"); sys.exit(0)
open(sm_p, "w", encoding="utf8", newline="\n").write(new)
print(f"done: section replaced ({b - a} chars -> {len(sec)} chars)")
