"""Region travel Build 2: the fan distance table as text the DM can grep (2026-11-20, thread "Build region-map travel").

Brief: project-files/briefs/region-travel.md, R2-5: "WFRP Travel Distances Guide" by Jackdays, from Gitzman's page.
Run by fan-table.mjs on the PC:  python fan-table.py <the pdf> <out.txt>
Writes out.txt (the DM's books folder, kept out of git) and prints one JSON line with counts and the shape of the
lines only, never the table itself. The text comes from pypdf, pdfminer or pdftotext when one is installed, else from
the small reader below (enough for a PDF with a text layer, as Word writes them).
"""
import json
import os
import re
import shutil
import subprocess
import sys
import zlib

HEADER = """# FAN TABLE, NOT A BOOK: "Travel Distances in the Empire" (the WFRP Travel Distances Guide) by Jackdays, version 1.0
# (2012), from Gitzman's Gallery. Kept on the PC beside the world sheet; this is its text, made by
# build-test/region-travel/fan-table.mjs. Never quote it as a book: call it "a fan-made distance table".
# A route line: the starting town | the line as the table prints it: where to, by road, river or sea (a river line
# says upstream or downstream and names the river or canal), then three figures in miles: the average, the figure
# measured on Gitzman's map, and the figure from the official maps. Each route is listed from both ends.
# The owned books win wherever they give a distance or a journey's days. Find a route by both towns:
#   grep -n -i "altdorf" books/fan_travel_distances.txt | grep -i "nuln"
"""


# ---------- the text of each page ----------
def pages_text(pdf):
    errors = []
    if os.environ.get("FAN_TABLE_READER") == "built-in":   # the test of the small reader
        with open(pdf, "rb") as f:
            return mini_pages(f.read()), "built-in reader", ["asked for the built-in reader"]
    try:
        import pypdf
        r = pypdf.PdfReader(pdf)
        out = []
        for p in r.pages:
            try:
                t = p.extract_text(extraction_mode="layout")
            except TypeError:
                t = p.extract_text()
            out.append(t or "")
        if any(x.strip() for x in out):
            return out, "pypdf", errors
        errors.append("pypdf: no text")
    except ImportError:
        errors.append("pypdf not installed")
    except Exception as e:  # noqa: BLE001 - try the next reader
        errors.append(f"pypdf: {e}")
    try:
        from pdfminer.high_level import extract_text
        t = extract_text(pdf)
        if t.strip():
            return t.split("\f"), "pdfminer", errors
        errors.append("pdfminer: no text")
    except ImportError:
        errors.append("pdfminer not installed")
    except Exception as e:  # noqa: BLE001
        errors.append(f"pdfminer: {e}")
    exe = shutil.which("pdftotext")
    if exe:
        try:
            r = subprocess.run([exe, "-layout", "-enc", "UTF-8", pdf, "-"], capture_output=True, timeout=120)
            t = r.stdout.decode("utf-8", "replace")
            if t.strip():
                return t.split("\f"), "pdftotext", errors
            errors.append("pdftotext: no text")
        except Exception as e:  # noqa: BLE001
            errors.append(f"pdftotext: {e}")
    else:
        errors.append("pdftotext not found")
    with open(pdf, "rb") as f:
        return mini_pages(f.read()), "built-in reader", errors


# ---------- a small PDF text reader (no packages) ----------
OBJ_RX = re.compile(rb"(\d+)\s+(\d+)\s+obj\b(.*?)\bendobj", re.S)
REF_RX = re.compile(rb"(\d+)\s+(\d+)\s+R\b")


def objects(data):
    objs = {}
    for m in OBJ_RX.finditer(data):
        body = m.group(3)
        stream = None
        s = re.search(rb"stream\r?\n", body)
        if s:
            end = body.rfind(b"endstream")
            stream = body[s.end():end if end > 0 else len(body)]
            body = body[:s.start()]
        objs[int(m.group(1))] = (body, stream)
    return objs


def inflate(body, stream):
    if stream is None:
        return b""
    if b"FlateDecode" not in body:
        return stream
    for wbits in (15, -15):
        try:
            return zlib.decompressobj(wbits).decompress(stream)
        except zlib.error:
            continue
    return b""


def ref(body, key):
    m = re.search(rb"/" + key + rb"\s+(\d+)\s+\d+\s+R", body)
    return int(m.group(1)) if m else None


def unescape(s):
    out, i = bytearray(), 0
    while i < len(s):
        c = s[i]
        if c == 0x5C and i + 1 < len(s):
            n = s[i + 1]
            esc = {ord("n"): 10, ord("r"): 13, ord("t"): 9, ord("b"): 8, ord("f"): 12}
            if n in esc:
                out.append(esc[n]); i += 2; continue
            if 0x30 <= n <= 0x37:
                j = i + 1
                while j < len(s) and j < i + 4 and 0x30 <= s[j] <= 0x37:
                    j += 1
                out.append(int(s[i + 1:j], 8) & 255); i = j; continue
            if n in (10, 13):
                i += 2 + (1 if n == 13 and i + 2 < len(s) and s[i + 2] == 10 else 0); continue
            out.append(n); i += 2; continue
        out.append(c); i += 1
    return bytes(out)


def cmap_of(text):
    """code (int) -> unicode string, from a ToUnicode CMap; and the code width in bytes"""
    m, width = {}, 1
    for a in re.finditer(rb"begincodespacerange(.*?)endcodespacerange", text, re.S):
        h = re.findall(rb"<([0-9A-Fa-f]+)>", a.group(1))
        if h:
            width = max(1, len(h[0]) // 2)
    u = lambda h: bytes.fromhex(h.decode()).decode("utf-16-be", "replace")  # noqa: E731
    for blk in re.finditer(rb"beginbfchar(.*?)endbfchar", text, re.S):
        for a, b in re.findall(rb"<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]*)>", blk.group(1)):
            m[int(a, 16)] = u(b)
    for blk in re.finditer(rb"beginbfrange(.*?)endbfrange", text, re.S):
        for a, b, rest in re.findall(rb"<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*(<[0-9A-Fa-f]*>|\[[^\]]*\])", blk.group(1)):
            lo, hi = int(a, 16), int(b, 16)
            if rest.startswith(b"["):
                for k, h in enumerate(re.findall(rb"<([0-9A-Fa-f]*)>", rest)):
                    m[lo + k] = u(h)
            else:
                base = bytes.fromhex(rest[1:-1].decode())
                for k in range(hi - lo + 1):
                    v = int.from_bytes(base, "big") + k
                    m[lo + k] = v.to_bytes(max(2, len(base)), "big").decode("utf-16-be", "replace")
    return m, width


def font_maps(objs, page_body):
    """resource name -> (cmap or None, code width) for the fonts of one page"""
    res = page_body
    r = ref(page_body, rb"Resources")
    if r is not None and r in objs:
        res = objs[r][0]
    fd = re.search(rb"/Font\s*<<(.*?)>>", res, re.S)
    if not fd:
        r = ref(res, rb"Font")
        fd = re.search(rb"<<(.*)>>", objs[r][0], re.S) if r is not None and r in objs else None
    fonts = {}
    if not fd:
        return fonts
    for name, num in re.findall(rb"/([^\s/<>\[\]()]+)\s+(\d+)\s+\d+\s+R", fd.group(1)):
        body = objs.get(int(num), (b"", None))[0]
        tu = ref(body, rb"ToUnicode")
        cm, width = (cmap_of(inflate(*objs[tu])) if tu in objs else ({}, 1))
        if b"Identity-H" in body or b"Type0" in body:
            width = 2
        fonts[name.decode("latin-1")] = (cm or None, width)
    return fonts


TOK_RX = re.compile(rb"\((?:\\.|[^\\()])*\)|<[0-9A-Fa-f\s]*>|\[|\]|/[^\s/<>\[\]()]+|[-+]?(?:\d+\.?\d*|\.\d+)|[A-Za-z'\"*]+|<<|>>")


def tokens(content):
    i, n = 0, len(content)
    while i < n:
        c = content[i:i + 1]
        if c == b"(":   # a literal string, with nested brackets
            depth, j = 0, i
            while j < n:
                ch = content[j:j + 1]
                if ch == b"\\":
                    j += 2; continue
                if ch == b"(":
                    depth += 1
                elif ch == b")":
                    depth -= 1
                    if depth == 0:
                        break
                j += 1
            yield ("str", unescape(content[i + 1:j])); i = j + 1; continue
        m = TOK_RX.match(content, i)
        if not m:
            i += 1; continue
        t = m.group(0); i = m.end()
        if t.startswith(b"<") and t != b"<<":
            h = re.sub(rb"\s", b"", t[1:-1])
            yield ("str", bytes.fromhex((h + b"0" * (len(h) % 2)).decode()))
        elif re.match(rb"[-+]?(\d|\.)", t):
            yield ("num", float(t))
        elif t.startswith(b"/"):
            yield ("name", t[1:].decode("latin-1"))
        elif t in (b"[", b"]"):
            yield (t.decode(), None)
        else:
            yield ("op", t.decode("latin-1"))


def decode(s, font):
    cm, width = font if font else (None, 1)
    if cm:
        out = []
        for k in range(0, len(s) - width + 1, width):
            out.append(cm.get(int.from_bytes(s[k:k + width], "big"), ""))
        return "".join(out)
    if width == 2:
        return s.decode("utf-16-be", "replace")
    return s.decode("cp1252", "replace")


def page_runs(content, fonts):
    """text runs of one page: (y, x, text, size)"""
    runs, stack, args = [], [], []
    font, size, tm, lm, lead = None, 10.0, [1, 0, 0, 1, 0, 0], [1, 0, 0, 1, 0, 0], 0
    ctm = [1, 0, 0, 1, 0, 0]          # the page's own transform (cm): some writers flip y, so lines are ordered through it
    mul = lambda m, n: [m[0] * n[0] + m[1] * n[2], m[0] * n[1] + m[1] * n[3], m[2] * n[0] + m[3] * n[2], m[2] * n[1] + m[3] * n[3],  # noqa: E731
                        m[4] * n[0] + m[5] * n[2] + n[4], m[4] * n[1] + m[5] * n[3] + n[5]]
    arr = None
    for kind, v in tokens(content):
        if kind == "[":
            arr = []; continue
        if kind == "]":
            args.append(("arr", arr)); arr = None; continue
        if arr is not None:
            arr.append((kind, v)); continue
        if kind != "op":
            args.append((kind, v)); continue
        nums = [a[1] for a in args if a[0] == "num"]
        if v == "BT":
            tm, lm = [1, 0, 0, 1, 0, 0], [1, 0, 0, 1, 0, 0]
        elif v == "Tf" and args:
            font = fonts.get(next((a[1] for a in args if a[0] == "name"), ""), None)
            size = nums[-1] if nums else size
        elif v == "TL" and nums:
            lead = nums[-1]
        elif v in ("Td", "TD") and len(nums) >= 2:
            if v == "TD":
                lead = -nums[1]
            lm = [lm[0], lm[1], lm[2], lm[3], lm[4] + nums[0] * lm[0] + nums[1] * lm[2], lm[5] + nums[0] * lm[1] + nums[1] * lm[3]]
            tm = list(lm)
        elif v == "Tm" and len(nums) >= 6:
            lm = nums[-6:]; tm = list(lm)
        elif v in ("T*", "'", '"'):
            lm = [lm[0], lm[1], lm[2], lm[3], lm[4] - lead * lm[2], lm[5] - lead * lm[3]]; tm = list(lm)
        elif v == "cm" and len(nums) >= 6:
            ctm = mul(nums[-6:], ctm)
        elif v == "q":
            stack.append((font, size, ctm))
        elif v == "Q" and stack:
            font, size, ctm = stack.pop()
        if v in ("Tj", "'", '"', "TJ"):
            text = ""
            for a in args:
                if a[0] == "str":
                    text += decode(a[1], font)
                elif a[0] == "arr":
                    for k, x in a[1]:
                        if k == "str":
                            text += decode(x, font)
                        elif k == "num" and x < -250:
                            text += " "
            if text:
                at = mul(tm, ctm)
                fs = abs(size * (at[3] or at[0] or 1))
                runs.append((at[5] if at[3] >= 0 else -at[5], at[4], text, fs))
                tm = [tm[0], tm[1], tm[2], tm[3], tm[4] + len(text) * fs * 0.5, tm[5]]
        args = []
    return runs


def lines_of(runs):
    runs = sorted(runs, key=lambda r: (-round(r[0], 0), r[1]))
    lines, cur, y0 = [], [], None
    for y, x, t, fs in runs:
        if y0 is None or abs(y - y0) > max(2.0, fs * 0.4):
            if cur:
                lines.append(cur)
            cur, y0 = [], y
        cur.append((x, t, fs))
    if cur:
        lines.append(cur)
    out = []
    for ln in lines:
        ln.sort()
        s, end = "", None
        for x, t, fs in ln:
            if end is not None and x > end + fs * 0.15 and not s.endswith(" ") and not t.startswith(" "):
                s += " "
            s += t
            end = x + len(t) * fs * 0.45
        out.append(s)
    return "\n".join(out)


def mini_pages(data):
    objs = objects(data)
    root = None
    for num, (body, _) in objs.items():
        if re.search(rb"/Type\s*/Catalog", body):
            root = num
    order = []

    def walk(num, seen):
        if num in seen or num not in objs:
            return
        seen.add(num)
        body = objs[num][0]
        if re.search(rb"/Type\s*/Pages\b", body):
            kids = re.search(rb"/Kids\s*\[(.*?)\]", body, re.S)
            for k in REF_RX.findall(kids.group(1) if kids else b""):
                walk(int(k[0]), seen)
        elif re.search(rb"/Type\s*/Page\b", body):
            order.append(num)
    pages_ref = ref(objs[root][0], rb"Pages") if root in objs else None
    if pages_ref is not None:
        walk(pages_ref, set())
    if not order:
        order = sorted(n for n, (b, _) in objs.items() if re.search(rb"/Type\s*/Page\b", b))
    out = []
    for num in order:
        body = objs[num][0]
        c = re.search(rb"/Contents\s*(\[(.*?)\]|(\d+)\s+\d+\s+R)", body, re.S)
        refs = [int(x[0]) for x in REF_RX.findall(c.group(2))] if c and c.group(2) is not None else ([int(c.group(3))] if c else [])
        content = b"\n".join(inflate(*objs[r]) for r in refs if r in objs)
        out.append(lines_of(page_runs(content, font_maps(objs, body))))
    return out


# ---------- the table's lines ----------
WORDS = re.compile(r"\b(road|river|sea|miles?|average|gitzman|official|route|destination|upstream|downstream|canal|page|version|distance|travel|from|to)\b", re.I)
KIND = {"road": re.compile(r"\broad\b", re.I), "river": re.compile(r"\b(river|upstream|downstream|canal)\b", re.I), "sea": re.compile(r"\bsea\b", re.I)}


def table(pages):
    out, starts, routes, kinds = [], [], 0, {"road": 0, "river": 0, "sea": 0, "other": 0}
    cur, shapes = None, []
    for p, text in enumerate(pages, 1):
        out.append(f"## page {p}")
        for raw in text.splitlines():
            line = re.sub(r"\s+", " ", raw).strip()
            if not line:
                continue
            nums = re.findall(r"(?<![\w.])\d{1,4}(?![\w.])", line)
            if len(nums) >= 3:
                routes += 1
                k = next((n for n, rx in KIND.items() if rx.search(line)), "other")
                kinds[k] += 1
                tagged = f"{cur} | {line}" if cur and not line.lower().startswith(cur.lower()) else line
                out.append(tagged)
                if len(shapes) < 2:   # the line's shape only: words as W, numbers as 9
                    shapes.append(re.sub(r"[A-Za-zÀ-ÿ'’-]+", "W", re.sub(r"\d+", "9", tagged))[:120])
            elif not re.search(r"\d", line) and len(line.split()) <= 4 and line[:1].isupper() and not WORDS.search(line):
                cur = line
                starts.append(line)
                out.append(f"### {line}")
            else:
                out.append(f"# {line}")
    return "\n".join(out) + "\n", {"routes": routes, "kinds": kinds, "starting_places": len(starts), "line_shapes": shapes}


def main():
    pdf, dest = sys.argv[1], sys.argv[2]
    pages, how, errors = pages_text(pdf)
    text, stats = table(pages)
    with open(dest, "w", encoding="utf-8", newline="\n") as f:
        f.write(HEADER + "\n" + text)
    print(json.dumps({"ok": stats["routes"] > 0, "reader": how, "tried": errors, "pages": len(pages), "chars": sum(len(p) for p in pages), **stats}))


if __name__ == "__main__":
    main()
