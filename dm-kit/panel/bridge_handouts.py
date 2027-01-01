"""The players' papers (handouts.py): listed, moved, read, read aloud.

A part of bridge.py, which holds the map and the rules of the parts.
"""
import glob, hashlib, json, os, re, shutil, subprocess, sys, threading, time
import voice
import handouts as HO

import bridge as B


def poster_module():
    import importlib.util
    spec = importlib.util.spec_from_file_location("draw_wanted_poster", os.path.join(B.DM_DIR, "foundry", "draw-wanted-poster.py"))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


SANDBOX_PREFIX = "sandbox-"          # a sandbox handout's id at /handouts (and its journal's flag)


def sandbox_folder(name):
    """The journal folder a sandbox handout goes in: "Sandbox handouts", "Sandbox recaps", "Sandbox <x>"."""
    name = str(name or "").strip()
    if not name or name.lower() == "handouts":
        return "Sandbox handouts"
    return name if name.lower().startswith("sandbox") else "Sandbox " + name[0].lower() + name[1:]


LIST_LOCK = threading.Lock()     # one reading of the papers at a time: it copies images and may redraw a poster


def _papers(mode):
    """One mode's papers as served (local ids), with their holder and readers (handouts.py)."""
    with B.LIST_LOCK:
        return B._papers_unlocked(mode)


def _papers_unlocked(mode):
    if mode == "tutorial":
        files = B._list_handouts(B.SANDBOX_HANDOUT_DIR, os.path.join(B.WORLD_HANDOUTS, "sandbox"), B.WORLD_HANDOUTS_URL + "sandbox/")
        folder = B.SANDBOX_HANDOUT_DIR
    else:
        files = B._list_handouts(B.HANDOUT_DIR, B.WORLD_HANDOUTS, B.WORLD_HANDOUTS_URL)
        folder = B.HANDOUT_DIR
    with HO.LOCK:
        state = HO.load(folder)
    return [HO.serve(h, state) for h in files]


PAPER_WHERE = {}   # mode -> {date, scene} the table's GM window last reported (POST /handout-status)


def carry_handouts(mode, lines, pcs, present, allowed=None):
    """Carry the DM's handout lines out on the mode's papers.json. Returns the facts for its next prompt."""
    mode = "tutorial" if mode == "tutorial" else "campaign"
    folder = B.SANDBOX_HANDOUT_DIR if mode == "tutorial" else B.HANDOUT_DIR
    try:
        files = {h["id"]: h for h in B._papers(mode)}
        other = {h["id"] for h in B._papers("campaign" if mode == "tutorial" else "tutorial")}
    except Exception as e:
        B.log(f"handouts ({mode}): could not read the papers: {e!r}")
        return [f"- Handout line not carried out: the papers could not be read ({e})."]
    facts = []
    with HO.LOCK:
        state = HO.load(folder)
        changed = False
        for line in lines:
            ok, f = HO.carry_out(state, line, files, pcs=pcs, present=present, where=B.PAPER_WHERE.get(mode),
                                 allowed=allowed, other_ids=other)
            changed |= ok
            facts += f
            B.log(f"handouts ({mode}): {line.get('text')} -> {'done' if ok else 'not carried out'}"
                + (f": {' '.join(f)}" if f else ""))
        if changed:
            HO.save(folder, state)
    return facts


def list_handouts(mode=None):
    """All handouts for the panel: the campaign's (handouts/*.json) and the sandbox's
    (sandbox/handouts/*.json, ids "sandbox-<id>", folders "Sandbox ..."). mode picks one of them. Each carries its
    paper state (handouts.py): prepared (no journal yet), holder, held, gone, readers."""
    out = []
    if mode in (None, "campaign"):
        out += B._papers("campaign")
    if mode in (None, "tutorial"):
        for h in B._papers("tutorial"):
            h["id"] = B.SANDBOX_PREFIX + h["id"]
            h["folder"] = B.sandbox_folder(h.get("folder"))
            h["mode"] = "tutorial"
            out.append(h)
    return out


def _list_handouts(src_dir, world_dir, world_url):
    """Read <src_dir>/*.json, copy their images into the world folder, return them for the panel."""
    out = []
    for path in sorted(glob.glob(os.path.join(src_dir, "*.json"))):
        hid = os.path.splitext(os.path.basename(path))[0]
        if hid.startswith("_") or hid in HO.NOT_PAPERS:
            continue                      # _example.json etc. are templates; papers.json is the state, not a paper
        try:
            with open(path, encoding="utf-8-sig") as f:
                raw = f.read()
            h = json.loads(raw)
            rev = hashlib.sha1(raw.encode("utf-8"))
            h["id"] = hid
            bad = HO.file_problem(h)          # a look, map or pin the module cannot make (issue #28 Build 3)
            if bad:
                raise ValueError(bad)
            if h.get("book"):             # a book's own handout, used where it lies, unchanged (book-handouts.json)
                b = B.book_handout(h["book"])
                h["image"] = b["path"]
                h.setdefault("title", b.get("name") or h["book"])
                for k in ("written", "language"):  # read by the book (issue #28 Build 2): a letter is blurred for those who cannot
                    if b.get(k) not in (None, "") and k not in h:
                        h[k] = b[k]
            if h.get("poster"):           # a woodcut bill drawn by foundry/draw-wanted-poster.py
                art = os.path.join(src_dir, "art", hid + ".webp")
                if not os.path.exists(art) or os.path.getmtime(art) < os.path.getmtime(path):
                    B.poster_module().main(dict(h["poster"]), out=art)
                h["image"] = "art/" + hid + ".webp"
            img = h.get("image")
            if img and img.replace("\\", "/").split("/")[0] in ("worlds", "modules", "systems"):
                # already inside Foundry's Data folder (a map, a token): use it where it is
                img = img.replace("\\", "/")
                if not os.path.exists(os.path.join(B.FOUNDRY_DATA, img)):
                    raise FileNotFoundError(f"image not found in Foundry's Data folder: {img}")
                rev.update(img.encode())
                h["src"] = img
            elif img:
                src = os.path.normpath(os.path.join(src_dir, img))
                if not os.path.exists(src):
                    raise FileNotFoundError(f"image not found: {img}")
                os.makedirs(world_dir, exist_ok=True)
                name = os.path.basename(src)
                dst = os.path.join(world_dir, name)
                if not os.path.exists(dst) or os.path.getmtime(dst) < os.path.getmtime(src):
                    shutil.copy2(src, dst)
                rev.update(str(os.path.getmtime(src)).encode())
                h["src"] = world_url + name + f"?v={int(os.path.getmtime(src))}"
            h["rev"] = rev.hexdigest()[:12]
            out.append(h)
        except Exception as e:
            out.append({"id": hid, "error": str(e)})
    return out


BOOK_HANDOUTS = os.path.join(B.HANDOUT_DIR, "book-handouts.json")


def book_handout(bid):
    """One entry of handouts/book-handouts.json (tools/book-handouts.mjs): a module's own handout picture."""
    try:
        with open(B.BOOK_HANDOUTS, encoding="utf-8-sig") as f:
            cat = json.load(f).get("handouts") or []
    except (OSError, ValueError) as e:
        raise FileNotFoundError(f"book-handouts.json could not be read ({e})")
    for b in cat:
        if b.get("id") == bid:
            return b
    raise FileNotFoundError(f"no book handout \"{bid}\" in book-handouts.json")


def handout_move(data):
    """POST /handout-move {id, op: "show" | "give", by, to, player, party?} (issue #28 Build 2): the table's GM window
    carries out a player's Show to... or Give to... on a paper their PC holds. id is the served id ("sandbox-..." for the
    sandbox's). The DM is told on its next prompt and takes no turn for it. (status, body)"""
    hid = str(data.get("id") or "")
    mode = "campaign"
    if hid.startswith(B.SANDBOX_PREFIX):
        mode, hid = "tutorial", hid[len(B.SANDBOX_PREFIX):]
    folder = B.SANDBOX_HANDOUT_DIR if mode == "tutorial" else B.HANDOUT_DIR
    try:
        files = {h["id"]: h for h in B._papers(mode)}
    except Exception as e:
        return 200, {"ok": False, "why": f"the papers could not be read ({e})"}
    party = [str(x) for x in data.get("party") or [] if str(x).strip()]
    with HO.LOCK:
        state = HO.load(folder)
        ok, out = HO.move(state, hid, str(data.get("op") or ""), str(data.get("by") or ""), data.get("to"), files,
                          pcs=party or None, player=str(data.get("player") or "") or None, where=B.PAPER_WHERE.get(mode))
        if ok:
            HO.save(folder, state)
    B.log(f"handouts ({mode}): {data.get('by')} {data.get('op')} {hid} to {data.get('to')} -> {'done' if ok else out}")
    if not ok:
        return 200, {"ok": False, "why": out}
    d = B.dm_for(mode)
    with d.lock:
        d.do_facts.extend(out)
    return 200, {"ok": True, "facts": out}


def _paper_files(served_id):
    """(mode, local id, folder, {local id: served file}) of a served paper id ("sandbox-..." is the sandbox's)."""
    hid, mode = str(served_id or ""), "campaign"
    if hid.startswith(B.SANDBOX_PREFIX):
        mode, hid = "tutorial", hid[len(B.SANDBOX_PREFIX):]
    folder = B.SANDBOX_HANDOUT_DIR if mode == "tutorial" else B.HANDOUT_DIR
    return mode, hid, folder, {h["id"]: h for h in B._papers(mode)}


def handout_read(data):
    """POST /handout-read {id, pc, player} (issue #28 Build 3, part M): a player opened a paper pinned on a map, so
    their PC has read it. The DM hears it once on its next prompt. (status, body)"""
    try:
        mode, hid, folder, files = B._paper_files(data.get("id"))
    except Exception as e:
        return 200, {"ok": False, "why": f"the papers could not be read ({e})"}
    with HO.LOCK:
        state = HO.load(folder)
        facts = HO.read_pinned(state, hid, str(data.get("pc") or ""), files, player=str(data.get("player") or "") or None,
                               where=B.PAPER_WHERE.get(mode))
        if facts:
            HO.save(folder, state)
    if facts:
        B.log(f"handouts ({mode}): {data.get('pc')} read pinned {hid}")
        d = B.dm_for(mode)
        with d.lock:
            d.do_facts.extend(facts)
    return 200, {"ok": True, "facts": facts}


def handout_letter(data):
    """POST /handout-letter (slow mail #183), from the table's GM window for a player's PC:
    {op: "write", mode, pc, player, to, at, text, penned?, language?}: their letter becomes a paper in that PC's hands;
    {op: "send", id, pc, player}: their Send button, told to the DM once; nothing travels until the DM's mail line.
    The DM hears of both on its next prompt and takes no turn for it. (status, body)"""
    pc, player = str(data.get("pc") or ""), str(data.get("player") or "") or None
    todo = {"write": B._write_letter, "send": B._ask_letter}.get(data.get("op"))
    if not todo:
        return 400, {"ok": False, "why": "op is write or send"}
    if not HO.first(pc):
        return 200, {"ok": False, "why": "that login plays no character"}
    mode, hid, facts, why = todo(data, pc, player)
    if why:
        return 200, {"ok": False, "why": why}
    B.log(f"handouts ({mode}): {pc}'s letter {hid}: {data['op']}")
    d = B.dm_for(mode)
    with d.lock:
        d.do_facts.extend(facts)
    return 200, {"ok": True, "id": (B.SANDBOX_PREFIX if mode == "tutorial" else "") + hid, "facts": facts}


def _write_letter(data, pc, player):
    """handout_letter's write: (mode, paper id, facts, why not)."""
    mode = "tutorial" if data.get("mode") == "tutorial" else "campaign"
    folder = B.SANDBOX_HANDOUT_DIR if mode == "tutorial" else B.HANDOUT_DIR
    h, why = HO.letter_file(pc, data.get("to"), data.get("at"), data.get("text"), data.get("penned"), data.get("language"))
    if why:
        return mode, None, [], why
    with HO.LOCK:
        state = HO.load(folder)
        os.makedirs(folder, exist_ok=True)
        hid = HO.letter_id(pc, list(state["papers"]) + [os.path.splitext(f)[0] for f in os.listdir(folder)])
        facts = HO.add_letter(state, hid, h, pc, player, where=B.PAPER_WHERE.get(mode))
        HO.save(folder, state)                        # before the file: a paper with no holder yet would look prepared
        with open(os.path.join(folder, hid + ".json"), "w", encoding="utf-8") as f:
            json.dump(h, f, indent=1, ensure_ascii=False)
            f.write("\n")
    return mode, hid, facts, None


def _ask_letter(data, pc, player):
    """handout_letter's send: (mode, paper id, facts, why not)."""
    try:
        mode, hid, folder, files = B._paper_files(data.get("id"))
    except Exception as e:
        return None, None, [], f"the papers could not be read ({e})"
    with HO.LOCK:
        state = HO.load(folder)
        ok, out = HO.ask_send(state, hid, pc, files, player)
        if not ok:
            return mode, hid, [], out
        HO.save(folder, state)
    return mode, hid, out, None


def handout_mail(data):
    """POST /handout-mail {op, mode, id} (slow mail #183), from the DM Helper's mail: id is the table's own (no "sandbox-").
    look: the paper's title, words and holder; sent {to, at}: it leaves the party's hands; opened: its seal is broken
    when it comes. The DM is not told here: the DM Helper answers it. (status, body)"""
    mode = "tutorial" if data.get("mode") == "tutorial" else "campaign"
    hid, op = str(data.get("id") or ""), data.get("op")
    try:
        mode, hid, folder, files = B._paper_files((B.SANDBOX_PREFIX if mode == "tutorial" else "") + hid)
    except Exception as e:
        return 200, {"ok": False, "why": f"the papers could not be read ({e})"}
    with HO.LOCK:
        state = HO.load(folder)
        out = HO.mail_look(state, hid, files)
        if not out["ok"] or op == "look":
            return 200, out
        if op == "sent":
            HO.mail_sent(state, hid, data.get("to"), data.get("at"), files, where=B.PAPER_WHERE.get(mode))
        elif op == "opened":
            out["broken"] = HO.mail_opened(state, hid, files)
        else:
            return 400, {"ok": False, "why": "op is look, sent or opened"}
        HO.save(folder, state)
    return 200, out


VOICE_RENDERS = {}   # clip name -> when its render started (POST /handout-voice)
VOICE_WAIT = 120     # seconds a render may take before the button says it failed
VOICE_LOCK = threading.Lock()


def paper_voice_text(h):
    """What "Read it to me" says of a paper (issue #28 Build 3, part N): its writing only (the headline, dateline,
    text, a ledger's rows and the signature; never its title, "seen" line or notes), in the writer's voice ("voice": a name in voice/cast.json) or
    the narrator's. A voice name becomes one {Name} "..." tag for voice.py, so no quote in the text may end it."""
    parts = [str(h.get(k) or "").strip() for k in ("headline", "dateline")]
    text = str(h.get("text") or "").strip()
    rows = h.get("rows") if isinstance(h.get("rows"), list) else []
    lines = [x for x in parts if x] + ([text] if text else []) + [", ".join(str(c) for c in r) for r in rows if isinstance(r, list)]
    if h.get("signed"):
        lines.append(str(h["signed"]).strip())
    words = re.sub(r"\*+", "", "\n\n".join(lines))
    words = words.replace('"', "\u2019").replace("\u201c", "\u2018").replace("\u201d", "\u2019")
    who = str(h.get("voice") or "").strip()
    return f'{{{who}}} "{words}"' if who and words else words


def handout_voice(data):
    """POST /handout-voice {id} (issue #28 Build 3, part N): the table's GM window asks for a paper's clip for the
    window whose player pressed "Read it to me". The clip is named by the paper's id and rev, so a second press or a
    second listener costs nothing. Answers {ok, src} when it is there, {ok, pending} while it is made, or {ok: false,
    why}. It is played only in the window that asked (the module), never sent to the table."""
    try:
        mode, hid, _folder, files = B._paper_files(data.get("id"))
    except Exception as e:
        return 200, {"ok": False, "why": f"the papers could not be read ({e})"}
    h = files.get(hid)
    if not h or h.get("error"):
        return 200, {"ok": False, "why": "that paper is not there any more"}
    words = B.paper_voice_text(h)
    if not words:
        return 200, {"ok": False, "why": "this paper has no writing to read out"}
    try:
        vc = voice.config()
    except Exception as e:
        return 200, {"ok": False, "why": f"the voice is not set up ({e})"}
    if not vc.get("enabled", True):
        return 200, {"ok": False, "why": "the voice is switched off"}
    clip = re.sub(r"[^\w-]", "-", f"paper-{data.get('id')}-{h.get('rev', '0')}")
    path = os.path.join(voice.foundry_dir(vc), clip + ".mp3")
    if os.path.exists(path):
        B.VOICE_RENDERS.pop(clip, None)
        return 200, {"ok": True, "src": f"malus-narrator/{clip}.mp3", "made": False}
    with B.VOICE_LOCK:                              # two presses at once start one render
        started = B.VOICE_RENDERS.get(clip)
        if started and time.time() - started < B.VOICE_WAIT:
            return 200, {"ok": True, "pending": True}
        if started:                               # it never came: say so, and the next press tries again
            B.VOICE_RENDERS.pop(clip, None)
            return 200, {"ok": False, "why": "the voice could not read it (see the voice log)"}
        B.VOICE_RENDERS[clip] = time.time()
    try:
        os.makedirs(voice.TMP, exist_ok=True)
        job = os.path.join(voice.TMP, f"{clip}-beats.json")
        with open(job, "w", encoding="utf-8") as f:
            json.dump([{"clip": clip, "say": words}], f)
        subprocess.Popen([sys.executable, voice.__file__, "--render-beats", job], creationflags=0x08000000, close_fds=True)
    except Exception as e:
        B.VOICE_RENDERS.pop(clip, None)
        return 200, {"ok": False, "why": f"the voice could not start ({e!r})"}
    B.log(f"handouts ({mode}): reading {hid} aloud for a player ({clip})")
    return 200, {"ok": True, "pending": True, "made": True}


def note_unreadable(unread):
    """{served id: {pcs, title, language}} from POST /handout-status: readers whose PCs cannot read a paper (issue #28
    Build 2). Each is told to that table's DM once per paper and PC."""
    for sid, u in (unread or {}).items():
        if not isinstance(u, dict):
            continue
        mode, hid = ("tutorial", sid[len(B.SANDBOX_PREFIX):]) if sid.startswith(B.SANDBOX_PREFIX) else ("campaign", sid)
        folder = B.SANDBOX_HANDOUT_DIR if mode == "tutorial" else B.HANDOUT_DIR
        if not os.path.exists(os.path.join(folder, hid + ".json")):
            continue
        with HO.LOCK:
            state = HO.load(folder)
            facts = HO.note_unreadable(state, hid, [str(x) for x in u.get("pcs") or []], str(u.get("title") or hid),
                                       str(u.get("language") or ""))
            if facts:
                HO.save(folder, state)
        if facts:
            d = B.dm_for(mode)
            with d.lock:
                d.do_facts.extend(facts)


def write_handout_status(status, where=None):
    """status.md beside each mode's handouts tells its DM, one line per paper, who holds it, who has read it and what
    the GM window says of its journal. where: {mode: {date, scene}} the GM window reports, kept for the next line."""
    for m, w in (where or {}).items():
        if m in ("campaign", "tutorial") and isinstance(w, dict):
            B.PAPER_WHERE[m] = {k: str(w[k])[:80] for k in ("date", "scene") if w.get(k)}
    camp = {k: v for k, v in status.items() if not k.startswith(B.SANDBOX_PREFIX)}
    sand = {k[len(B.SANDBOX_PREFIX):]: v for k, v in status.items() if k.startswith(B.SANDBOX_PREFIX)}
    if camp:
        B._write_handout_status(camp, B.HANDOUT_DIR, "campaign")
    if sand and os.path.isdir(B.SANDBOX_HANDOUT_DIR):
        B._write_handout_status(sand, B.SANDBOX_HANDOUT_DIR, "tutorial")


def _write_handout_status(status, folder, mode="campaign"):
    try:
        text = HO.status_text(B._papers(mode), status)
    except Exception as e:
        B.log(f"handouts ({mode}): status not written: {e!r}")
        return
    body = text.split("\n\n", 1)[1] if "\n\n" in text else ""
    path = os.path.join(folder, "status.md")
    try:
        with open(path, encoding="utf-8") as f:
            if f.read().endswith("\n\n" + body):
                return                    # nothing new
    except OSError:
        pass
    with open(path, "w", encoding="utf-8") as f:
        f.write("# Handout status (written by the panel; don't edit)\n\n"
                + time.strftime("Updated %Y-%m-%d %H:%M") + "\n\n" + body)


def handout_line(data):
    """POST /handout-line {mode, text, whisper?: [names]} (the PC test, issue #28): a piece of a DM reply with handout
    lines, carried out as the reply's own would be (inside a whisper when whisper names it). Answers what was left to
    show and the facts it made, which also ride on the DM's next prompt as a real reply's do. (status, body)"""
    text = str(data.get("text") or "")
    if "Handout" not in text:
        return 400, {"ok": False, "why": "text holds the \"> Handout ...\" lines"}
    d = B.dm_for(data.get("mode", "campaign"))
    with d.lock:
        n = len(d.do_facts)
    w = data.get("whisper")
    left = d._take_handouts(text, [str(x) for x in w] if isinstance(w, list) and w else None)
    with d.lock:
        facts = list(d.do_facts[n:])
    return 200, {"ok": True, "left": left, "facts": facts}
