"""Reads a Foundry compendium pack (a LevelDB folder: *.ldb tables, *.log journal) into plain JSON, with no Foundry and
no packages beyond Python's own (snappy is decoded here). Token placement Build 2 (2026-11-27, spec #2): the marking
job reads each ready map's scene (its picture, size, padding, grid and walls) from a copy of its module's pack folder.

    python3 tools/marks/foundry_pack.py <pack folder> [<scene id> ...]     prints the scenes as JSON

Generic: it knows LevelDB and Foundry's key names ("!scenes!<id>", "!scenes.walls!<scene>.<wall>"), nothing of one
module. Read a COPY of the folder (Foundry locks the live one while it runs). Pack content stays out of the repo."""
import json
import os
import struct
import sys
import zlib


def _varint(b, i):
    r = s = 0
    while True:
        c = b[i]
        i += 1
        r |= (c & 0x7F) << s
        if c < 0x80:
            return r, i
        s += 7


def snappy(b):
    """Snappy raw-format decompression (LevelDB's block compression)."""
    n, i = _varint(b, 0)
    out = bytearray()
    while i < len(b):
        t = b[i]
        i += 1
        k = t & 3
        if k == 0:
            ln = t >> 2
            if ln >= 60:
                nb = ln - 59
                ln = int.from_bytes(b[i:i + nb], "little")
                i += nb
            ln += 1
            out += b[i:i + ln]
            i += ln
            continue
        if k == 1:
            ln = 4 + ((t >> 2) & 7)
            off = ((t >> 5) << 8) | b[i]
            i += 1
        elif k == 2:
            ln = (t >> 2) + 1
            off = int.from_bytes(b[i:i + 2], "little")
            i += 2
        else:
            ln = (t >> 2) + 1
            off = int.from_bytes(b[i:i + 4], "little")
            i += 4
        start = len(out) - off
        for j in range(ln):              # copies may overlap themselves
            out.append(out[start + j])
    if len(out) != n:
        raise ValueError(f"snappy: {len(out)} bytes, expected {n}")
    return bytes(out)


def _block(data, off, size):
    raw, kind = data[off:off + size], data[off + size]
    if kind == 1:
        raw = snappy(raw)
    elif kind == 2:
        raw = zlib.decompress(raw)
    elif kind != 0:
        raise ValueError(f"block compression {kind} not known")
    nrest = struct.unpack_from("<I", raw, len(raw) - 4)[0]
    end = len(raw) - 4 - 4 * nrest
    i, key, out = 0, b"", []
    while i < end:
        shared, i = _varint(raw, i)
        nonshared, i = _varint(raw, i)
        vlen, i = _varint(raw, i)
        key = key[:shared] + raw[i:i + nonshared]
        i += nonshared
        out.append((key, raw[i:i + vlen]))
        i += vlen
    return out


def read_table(path):
    """(user key, sequence, kind, value) for every entry of one .ldb/.sst table."""
    data = open(path, "rb").read()
    foot = data[-48:]
    if struct.unpack_from("<Q", foot, 40)[0] != 0xDB4775248B80FB57:
        raise ValueError(f"{path}: not a LevelDB table")
    _, j = _varint(foot, 0)
    _, j = _varint(foot, j)
    ioff, j = _varint(foot, j)
    isize, j = _varint(foot, j)
    rows = []
    for _, handle in _block(data, ioff, isize):
        boff, k = _varint(handle, 0)
        bsize, k = _varint(handle, k)
        for ikey, val in _block(data, boff, bsize):
            tag = struct.unpack_from("<Q", ikey, len(ikey) - 8)[0]
            rows.append((ikey[:-8], tag >> 8, tag & 0xFF, val))
    return rows


def read_log(path):
    """(user key, sequence, kind, value) for every write in one .log journal."""
    data, recs, part, i = open(path, "rb").read(), [], b"", 0
    while i + 7 <= len(data):
        if (i % 32768) > 32768 - 7:
            i += 32768 - (i % 32768)
            continue
        ln, kind = struct.unpack_from("<HB", data, i + 4)
        if ln == 0 and kind == 0:
            i += 32768 - (i % 32768)
            continue
        chunk = data[i + 7:i + 7 + ln]
        i += 7 + ln
        if kind == 1:
            recs.append(chunk)
        elif kind == 2:
            part = chunk
        elif kind == 3:
            part += chunk
        elif kind == 4:
            recs.append(part + chunk)
            part = b""
    rows = []
    for r in recs:
        seq, count = struct.unpack_from("<QI", r, 0)
        j = 12
        for n in range(count):
            kind = r[j]
            j += 1
            kl, j = _varint(r, j)
            key = r[j:j + kl]
            j += kl
            val = b""
            if kind == 1:
                vl, j = _varint(r, j)
                val = r[j:j + vl]
                j += vl
            rows.append((key, seq + n, kind, val))
    return rows


def read_pack(folder):
    """Every live key of the pack folder as {key: JSON value}, the newest write winning."""
    best = {}
    for name in sorted(os.listdir(folder)):
        p = os.path.join(folder, name)
        if name.endswith((".ldb", ".sst")):
            rows = read_table(p)
        elif name.endswith(".log"):
            rows = read_log(p)
        else:
            continue
        for key, seq, kind, val in rows:
            if key not in best or seq > best[key][0]:
                best[key] = (seq, kind, val)
    out = {}
    for key, (seq, kind, val) in best.items():
        if kind == 1:
            try:
                out[key.decode("utf-8")] = json.loads(val.decode("utf-8"))
            except ValueError:
                pass
    return out


def scenes(folder):
    """The pack's scenes, each with its embedded documents (walls, lights, tiles, tokens...) put back in place of the
    ids the scene keeps for them."""
    keys = read_pack(folder)
    out, emb = {}, {}
    for k, v in keys.items():
        if k.startswith("!scenes!"):
            out[k[len("!scenes!"):]] = dict(v)
        elif k.startswith("!scenes.") and k.count("!") == 2:
            coll, rest = k[len("!scenes."):].split("!", 1)
            if "." not in coll:
                emb.setdefault((rest.split(".", 1)[0], coll), []).append(v)
    for (sid, coll), docs in emb.items():
        if sid in out:
            out[sid][coll] = docs
    return out


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(2)
    got = scenes(sys.argv[1])
    want = sys.argv[2:]
    json.dump({k: v for k, v in got.items() if not want or k in want}, sys.stdout, indent=1, ensure_ascii=False)
