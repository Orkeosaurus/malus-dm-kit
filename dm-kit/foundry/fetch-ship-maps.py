"""Downloads the free versions of four ship maps by Limithron into Data\\assets\\ship-maps\\limithron\\, for the decks of
the Sea of Claws' ships (Dustin, 2026-12-26: "yes download the free ships"). Each is the file behind "Download Free Version" on
the ship's own page at limithron.com. Personal use; the pictures never go into the repo.

Usage:  python -I fetch-ship-maps.py [--dry-run] [--only NAME]
  --dry-run   says what each link answers, keeps nothing
  --only      one of galleon, galley, longship, tartane

A link may answer with a picture or with a zip: of a zip only the pictures are taken, each under its own plain name. A link that
answers with a web page (a log-in, a check for robots) is told as FAILED and nothing of it is kept: no log-in is tried. What is
there already is left as it is, and nothing is ever deleted. Tests: dm-kit/panel/test_ship_maps.py.
"""
import argparse, io, os, re, struct, sys, urllib.error, urllib.request, zipfile

OUT = r"B:\Malus\FoundryVTT\Data\assets\ship-maps\limithron"
FILE = "https://www.patreon.com/file?h=41712155&i="
SHIPS = {                                     # the page each link stands on: limithron.com/<name>
    "galleon": FILE + "15980378",             # the Greatship's deck
    "galley": FILE + "7120085",               # the Wargalley's and the Wolfship's
    "longship": FILE + "8423544",             # the Norse longship's
    "tartane": FILE + "11071417",             # the Arabyan xebec's
}
UA = {"User-Agent": "Mozilla/5.0"}
MOST = 300 * 1024 * 1024                      # one download, and all the pictures of one zip together


def kind(data):
    """what the bytes are, whatever the name says"""
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return "png"
    if data[:3] == b"\xff\xd8\xff":
        return "jpg"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "webp"
    if data[:4] == b"PK\x03\x04":
        return "zip"
    if re.match(rb"\s*(<!doctype html|<html)", data[:300], re.I):
        return "page"
    return None


def size(data):
    """a picture's width and height, read from its head; None for a kind it cannot read"""
    k = kind(data)
    if k == "png":
        return struct.unpack(">II", data[16:24])
    if k == "jpg":
        i = 2
        while i + 9 < len(data):
            if data[i] != 0xFF:
                return None
            mark = data[i + 1]
            if mark == 0xFF:
                i += 1
                continue
            if 0xC0 <= mark <= 0xCF and mark not in (0xC4, 0xC8, 0xCC):
                h, w = struct.unpack(">HH", data[i + 5:i + 9])
                return w, h
            i += 2 + struct.unpack(">H", data[i + 2:i + 4])[0]
    if k == "webp":
        form = data[12:16]
        if form == b"VP8X":
            return 1 + int.from_bytes(data[24:27], "little"), 1 + int.from_bytes(data[27:30], "little")
        if form == b"VP8 ":
            w, h = struct.unpack("<HH", data[26:30])
            return w & 0x3FFF, h & 0x3FFF
        if form == b"VP8L":
            bits = int.from_bytes(data[21:25], "little")
            return (bits & 0x3FFF) + 1, ((bits >> 14) & 0x3FFF) + 1
    return None


def plain(name):
    """a file name of its own, without folders or anything Windows or a web address minds"""
    base = re.split(r"[\\/]", name)[-1]
    stem, _, ext = base.rpartition(".")
    return re.sub(r"[^A-Za-z0-9]+", "-", stem or ext).strip("-").lower() or "map"


def pictures(ship, data):
    """[(file name, bytes)] of a download: the picture itself, or the pictures of a zip"""
    k = kind(data)
    if k in ("png", "jpg", "webp"):
        return [(f"{ship}.{k}", data)]
    if k != "zip":
        raise ValueError("a web page, not a file (a log-in or a check for robots?)" if k == "page" else f"neither a picture nor a zip: {data[:16]!r}")
    out, total, taken = [], 0, set()
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        for e in z.infolist():
            if e.is_dir() or "__MACOSX" in e.filename or not re.search(r"\.(png|jpe?g|webp)$", e.filename, re.I):
                continue
            total += e.file_size
            if total > MOST:
                raise ValueError("the zip's pictures are over 300 MB")
            b = z.read(e)
            if kind(b) not in ("png", "jpg", "webp"):
                continue
            stem, n = plain(e.filename), 2
            name = f"{ship}-{stem}.{kind(b)}"
            while name in taken:
                name, n = f"{ship}-{stem}-{n}.{kind(b)}", n + 1
            taken.add(name)
            out.append((name, b))
    if not out:
        raise ValueError("no picture in the zip")
    return out


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120) as r:
        data = r.read(MOST + 1)
    if len(data) > MOST:
        raise ValueError("over 300 MB")
    return data


def main(argv=None, fetch=get, out=OUT):
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--only", choices=sorted(SHIPS))
    a = ap.parse_args(argv)
    kept = there = failed = 0
    for ship, url in SHIPS.items():
        if a.only and ship != a.only:
            continue
        try:
            found = pictures(ship, fetch(url))
        except (ValueError, OSError, zipfile.BadZipFile) as e:   # URLError and HTTPError are OSErrors
            failed += 1
            print(f"FAILED {ship}: {e}")
            continue
        for name, data in found:
            path = os.path.join(out, name)
            wh = size(data)
            what = f"{name}  {f'{wh[0]} x {wh[1]}' if wh else 'size not read'}  {len(data) / 1048576:.1f} MB"
            if os.path.exists(path):
                there += 1
                print(f"there already: {what}")
            elif a.dry_run:
                print(f"would keep: {what}")
            else:
                os.makedirs(out, exist_ok=True)
                with open(path + ".part", "wb") as f:
                    f.write(data)
                os.replace(path + ".part", path)
                kept += 1
                print(f"kept: {what}")
    print(f"done: {kept} kept, {there} there already, {failed} failed, in {out}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
