"""Extract Dustin's Warhammer Fantasy (Old World) novels to plain text for the DM.

Read-only on the source. Writes one .txt per book into lore/text/ (novels, stories,
anthologies) or lore/text/omnibus/ (collections that repeat books already extracted),
plus lore/tools/catalog.json with metadata.

Usage: python -I extract_novels.py "G:\\Warhammer Universe\\Warhammer Fantasy" "J:\\...\\lore"
"""
import html, json, os, re, sys, zipfile, posixpath
from html.parser import HTMLParser
import xml.etree.ElementTree as ET

SRC, OUT = sys.argv[1], sys.argv[2]
TEXT = os.path.join(OUT, "text")
OMNI = os.path.join(TEXT, "omnibus")
os.makedirs(OMNI, exist_ok=True)

OMNIBUS_PAT = re.compile(
    r"omnibus|trilogy|books 1-3|book 1-4|collection|chronicles, volume|skaven wars|"
    r"swords of the emperor|heroes of the empire|empire at war|undeath ascendant|"
    r"\bthe empire \(warhammer chronicles|thanquol and boneripper \(warhammer chronicles|"
    r"legend of sigmar \(warhammer chronicles|the sundering \(warhammer chronicles|"
    r"rise of nagash \(warhammer chronicles|war of vengeance \(warhammer chronicles|"
    r"masters of stone and steel \(warhammer chronicles|champions of chaos|knights of the empire|"
    r"warriors of the chaos wastes \(warhammer|warlords of karak eight peaks \(warlords",
    re.I)
SKIP_DIRS = ["\\The Ambassador Chronicles\\"]  # duplicate copies of the Ambassador books


def norm(name):
    n = re.sub(r"\s*\((\d)\)\s*", " ", name)
    n = re.sub(r"\[retail\]|\(retail\)|\(20th anniversary edition\)|\[missing\]", "", n, flags=re.I)
    n = re.sub(r"^[\d.]+\s+", "", n.strip())
    return re.sub(r"\s+", " ", n).strip().lower()


def slug(name):
    n = re.sub(r"\[retail\]|\(retail\)|\(\d\)", "", name, flags=re.I)
    n = re.sub(r"[^A-Za-z0-9]+", "_", n).strip("_")
    return n[:150]


class Txt(HTMLParser):
    BLOCK = {"p", "div", "br", "h1", "h2", "h3", "h4", "h5", "h6", "li", "tr", "blockquote", "section"}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.out, self.skip = [], 0

    def handle_starttag(self, tag, a):
        if tag in ("script", "style", "head"):
            self.skip += 1
        elif tag in self.BLOCK:
            self.out.append("\n")
            if tag.startswith("h"):
                self.out.append("\n## ")

    def handle_endtag(self, tag):
        if tag in ("script", "style", "head"):
            self.skip = max(0, self.skip - 1)
        elif tag in self.BLOCK:
            self.out.append("\n")

    def handle_data(self, d):
        if not self.skip:
            self.out.append(d)

    def text(self):
        t = "".join(self.out).replace("\xa0", " ")
        t = re.sub(r"[ \t]+", " ", t)
        t = re.sub(r" *\n *", "\n", t)
        t = re.sub(r"\n## \n", "\n", t)
        return re.sub(r"\n{3,}", "\n\n", t).strip()


def epub_text(path):
    z = zipfile.ZipFile(path)
    cont = ET.fromstring(z.read("META-INF/container.xml"))
    opf_path = cont.find(".//{*}rootfile").get("full-path")
    opf = ET.fromstring(z.read(opf_path))
    base = posixpath.dirname(opf_path)
    manifest = {i.get("id"): i.get("href") for i in opf.find("{*}manifest")}
    meta = {}
    md = opf.find("{*}metadata")
    if md is not None:
        for k in ("title", "creator", "date", "publisher"):
            e = md.find("{http://purl.org/dc/elements/1.1/}" + k)
            if e is not None and e.text:
                meta[k] = e.text.strip()
    parts = []
    for ref in opf.find("{*}spine"):
        href = manifest.get(ref.get("idref"))
        if not href:
            continue
        full = posixpath.normpath(posixpath.join(base, html.unescape(href).split("#")[0]))
        try:
            raw = z.read(full)
        except KeyError:
            from urllib.parse import unquote
            raw = z.read(unquote(full))
        p = Txt()
        p.feed(raw.decode("utf-8", "replace"))
        t = p.text()
        if t:
            parts.append(t)
    return "\n\n".join(parts), meta


def pdf_text(path):
    import pymupdf
    d = pymupdf.open(path)
    return "\n\n".join(f"[p{i+1}]\n" + pg.get_text() for i, pg in enumerate(d)), {}


def txt_text(path):
    raw = open(path, "rb").read()
    for enc in ("utf-8-sig", "cp1252", "latin-1"):
        try:
            return raw.decode(enc), {}
        except UnicodeDecodeError:
            pass


files = []
for dp, dn, fn in os.walk(SRC):
    if any(s in dp + "\\" for s in SKIP_DIRS):
        continue
    for f in fn:
        ext = os.path.splitext(f)[1].lower()
        if ext in (".epub", ".pdf", ".txt"):
            files.append(os.path.join(dp, f))

# choose one source per normalized title; prefer epub > txt > pdf, retail, no "(2)"
rank = {".epub": 0, ".txt": 1, ".pdf": 2}
chosen = {}
for p in files:
    b, ext = os.path.splitext(os.path.basename(p))
    if "[Missing]" in b:
        continue
    key = norm(b)
    score = (rank[ext.lower()], 0 if "retail" in b.lower() else 1, 1 if re.search(r"\(\d\)", b) else 0)
    if key not in chosen or score < chosen[key][0]:
        chosen[key] = (score, p)

catalog = []
for key, (_, p) in sorted(chosen.items()):
    b, ext = os.path.splitext(os.path.basename(p))
    try:
        if ext.lower() == ".epub":
            t, meta = epub_text(p)
        elif ext.lower() == ".pdf":
            t, meta = pdf_text(p)
        else:
            t, meta = txt_text(p)
    except Exception as e:
        print("FAIL", p, e)
        catalog.append({"source": p, "error": str(e)})
        continue
    omni = bool(OMNIBUS_PAT.search(b))
    rel = os.path.relpath(p, SRC)
    out_name = slug(re.sub(r"^[\d.]+\s+", "", b)) + ".txt"
    out_path = os.path.join(OMNI if omni else TEXT, out_name)
    header = (f"# {meta.get('title', b)}\n# Author: {meta.get('creator', '')}\n"
              f"# Source: {rel}\n\n")
    with open(out_path, "w", encoding="utf-8") as fh:
        fh.write(header + t)
    words = len(t.split())
    catalog.append({"file": os.path.relpath(out_path, OUT).replace("\\", "/"), "source": rel,
                    "series_dir": os.path.dirname(rel), "omnibus": omni, "words": words, **meta})
    print(f"{words:>7} {'O' if omni else ' '} {out_name}")

json.dump(catalog, open(os.path.join(OUT, "tools", "catalog.json"), "w", encoding="utf-8"), indent=1)
print("done", len(catalog))
