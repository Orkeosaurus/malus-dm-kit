"""Writes marks into dm-kit/foundry/map-catalogue.json. Token placement Build 2 (2026-11-27, spec #2, brief
project-files/briefs/token-placement.md, "The marking job").

    python3 tools/marks/catalogue.py set <map id>[:<floor> | @<variant>] <marks.json>
        marks.json is {"marks": {...}, "ways_in"?: [...], "spots"?: [...]}: the marks and ways in go on the map, the
        floor or the variant (time, season or other, by its name: "@night"); a floor or variant that is another
        picture may carry its own spots too
    python3 tools/marks/catalogue.py check
        rewrites nothing; exits 1 when the file is not as write() would write it

The file stays as json.dumps(indent=1) writes it, except inside "marks": there each room, solid, area and spot is one
line, so a map's marks read as a list and not one number a line."""
import json
import sys
from pathlib import Path

PATH = Path(__file__).resolve().parents[2] / "dm-kit" / "foundry" / "map-catalogue.json"


def _one(v):
    return json.dumps(v, ensure_ascii=False)


def dumps(v, level=0, marks=False):
    pad, inner = " " * level, " " * (level + 1)
    if isinstance(v, dict):
        if not v:
            return "{}"
        items = [f'{inner}{_one(k)}: {dumps(x, level + 1, marks or k == "marks")}' for k, x in v.items()]
        return "{\n" + ",\n".join(items) + "\n" + pad + "}"
    if isinstance(v, list):
        if not v:
            return "[]"
        if marks:
            return "[\n" + ",\n".join(inner + _one(x) for x in v) + "\n" + pad + "]"
        return "[\n" + ",\n".join(inner + dumps(x, level + 1) for x in v) + "\n" + pad + "]"
    return _one(v)


def read():
    return json.loads(PATH.read_text(encoding="utf-8"))


def write(cat):
    PATH.write_text(dumps(cat), encoding="utf-8")


def target(cat, key):
    mid, floor, variant = key, None, None
    if ":" in key:
        mid, floor = key.split(":", 1)
    elif "@" in key:
        mid, variant = key.split("@", 1)
    e = next((m for m in cat["maps"] if m["id"] == mid), None)
    if e is None:
        raise SystemExit(f"no map {mid}")
    if floor:
        f = next((f for f in e.get("floors") or [] if f["name"] == floor), None)
        if f is None:
            raise SystemExit(f"{mid} has no floor {floor}")
        return f, True
    if variant:
        for group in (e.get("variants") or {}).values():
            if variant in (group or {}):
                return group[variant], True
        raise SystemExit(f"{mid} has no variant {variant}")
    return e, False


def main(argv):
    if argv[:1] == ["check"]:
        ok = PATH.read_text(encoding="utf-8") == dumps(read())
        print("as written" if ok else "not as write() writes it")
        return 0 if ok else 1
    if len(argv) != 3 or argv[0] != "set":
        print(__doc__)
        return 2
    cat = read()
    t, own = target(cat, argv[1])
    new = json.loads(Path(argv[2]).read_text(encoding="utf-8"))
    t["marks"] = new["marks"]
    for k in ("ways_in", "spots") if own else ("ways_in",):
        if k in new:
            t[k] = new[k]
    if not own and "spots" in new:
        raise SystemExit("a map's own spots (find's words) are edited by hand: put stand spots in marks.spots")
    write(cat)
    print(f"{argv[1]}: marks written")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
