"""The test sandbox: its reset, findings, the tutorial run, the sandbox check.

A part of bridge.py, which holds the map and the rules of the parts.
"""
import glob, json, os, re, shutil, time
import practice as PR
import sandbox_check as SCK
import scene as SC
import tutorial_run as TU

import bridge as B


# ---------- the bug command and the sandbox's findings (2026-11-19, brief test-sandbox.md) ----------
# One file per real date in sandbox\findings, one entry per report, numbered across all files. A
# finding never holds book text or a key: the reporter's words, where the game was, and the newest
# action log's name, line count and latest fact lines (never chat lines, whispers or DM replies).
FACT_SKIP = re.compile(r"^- \S+ \[[^\]]*\] chat\b|whisper|\(blind\)", re.I)
FINDING_NUM = re.compile(r"^## #(\d+)\b", re.M)


def action_log_tail(n=10):
    """(file name, line count, its last n fact lines) of the newest action log, or (None, 0, [])."""
    try:
        files = sorted(glob.glob(os.path.join(B.ACTION_LOG_DIR, "*.md")), key=os.path.getmtime)
        if not files:
            return None, 0, []
        with open(files[-1], encoding="utf-8", errors="replace") as f:
            lines = [l.rstrip("\n") for l in f]
        facts = [l for l in lines if l.startswith("- ") and not B.FACT_SKIP.search(l)]
        return os.path.basename(files[-1]), len(lines), [l[2:][:220] for l in facts[-n:]]
    except Exception as e:
        B.log(f"action log tail failed: {e!r}")
        return None, 0, []


def next_finding_number():
    n = 0
    for path in glob.glob(os.path.join(B.FINDINGS_DIR, "*.md")):
        try:
            with open(path, encoding="utf-8") as f:
                n = max([n] + [int(x) for x in B.FINDING_NUM.findall(f.read())])
        except Exception:
            pass
    return n + 1


def add_finding(kind, text, who="", pc="", mode="tutorial", scene=None):
    """Save one finding; returns its number. kind: "bug report" | "tool error"."""
    text = re.sub(r"\s+", " ", str(text or "")).strip()[:2000] or "(no text)"
    scene = scene or B.TABLE.get("scene") or "unknown"
    name, count, facts = B.action_log_tail()
    with B.FINDINGS_LOCK:
        os.makedirs(B.FINDINGS_DIR, exist_ok=True)
        n = B.next_finding_number()
        path = os.path.join(B.FINDINGS_DIR, time.strftime("%Y-%m-%d") + ".md")
        new = not os.path.exists(path)
        who_line = ", ".join(x for x in (who, f"playing {pc}" if pc and pc not in (who or "") else "") if x) or "someone"
        entry = [f"## #{n}, {time.strftime('%H:%M')}, {kind}", "",
                 f"- From: {who_line}",
                 f"- Mode: {'sandbox' if mode == 'tutorial' else 'campaign'}; scene: {scene}",
                 f"- Report: {text}",
                 f"- Action log: {name}, {count} lines at the report" if name else "- Action log: none found"]
        if facts:
            entry.append("- Latest facts in it:")
            entry += [f"  - {l}" for l in facts]
        with open(path, "a", encoding="utf-8") as f:
            if new:
                f.write(f"# Sandbox findings, {time.strftime('%Y-%m-%d')}\n\n"
                        "Written by the bridge (the Bug button, /bug, and tool errors in the sandbox). A thread that "
                        "fixes one adds a line under it: `- fixed <date>, <commit>`.\n\n")
            f.write("\n".join(entry) + "\n\n")
    B.log(f"finding #{n} ({kind}, {mode}) saved to {os.path.basename(path)}")
    return n


def _copy_tree_files(src, dst, pattern):
    """Copy src/<pattern> files into dst (made if missing). Returns how many."""
    os.makedirs(dst, exist_ok=True)
    k = 0
    for p in glob.glob(os.path.join(src, pattern)):
        if os.path.isfile(p):
            shutil.copy2(p, os.path.join(dst, os.path.basename(p)))
            k += 1
    return k


# While the tutorial runs, the sync job must not commit its cards and papers: their file names are the story's people
# and papers, and its commit message lists every file (the story is kept from Dustin, who will play it; #100 B4). A
# .gitignore in each of the two folders keeps every untracked file there out of git. It is written before the tutorial's
# files are copied in and taken away only after the stocked reset has removed them. (The stocked start's own files,
# which git tracks, are removed for the tutorial and come back with the stocked reset: the sync commits both, by their
# stocked names.) The repo's own .gitignore keeps these two .gitignore files out too.
SANDBOX_KEEP_OUT = ((lambda: B.SANDBOX_NPC_DIR, "*.md"), (lambda: B.SANDBOX_HANDOUT_DIR, "*.json"))


def _tutorial_files_kept_out(on):
    for folder, pattern in B.SANDBOX_KEEP_OUT:
        p = os.path.join(folder(), ".gitignore")
        try:
            if on:
                os.makedirs(folder(), exist_ok=True)
                with open(p, "w", encoding="utf-8") as f:
                    f.write("# made by the bridge while the guided tutorial runs (sandbox_reset); the stocked reset "
                            "removes it\n" + pattern + "\n")
            elif os.path.exists(p):
                os.remove(p)
        except OSError as e:
            B.log(f"sandbox reset: {p}: {e!r}")


def sandbox_reset(which=None):
    """The sandbox's files back to the stocked start (sandbox\\start), or to the guided tutorial's start set
    (which="tutorial": sandbox\\tutorial, issue #101). Touches only sandbox\\."""
    out = []
    start_dir = B.TUTORIAL_DIR if which == "tutorial" else B.SANDBOX_START
    if not os.path.isdir(start_dir):
        return {"ok": False, "error": f"{start_dir} is missing"}
    if which == "tutorial":
        B._tutorial_files_kept_out(True)           # before its cards and papers come in (#100 B4)
    # NPC cards: exactly the start's cards
    os.makedirs(B.SANDBOX_NPC_DIR, exist_ok=True)
    gone = 0
    for p in glob.glob(os.path.join(B.SANDBOX_NPC_DIR, "*.md")):
        if not os.path.basename(p).startswith("_"):
            os.remove(p)
            gone += 1
    k = B._copy_tree_files(os.path.join(start_dir, "npcs"), B.SANDBOX_NPC_DIR, "*.md")
    out.append(f"NPC cards: {gone} removed, {k} from the start")
    # handouts: exactly the start's handouts (status.md and templates stay)
    os.makedirs(B.SANDBOX_HANDOUT_DIR, exist_ok=True)
    gone = 0
    for p in glob.glob(os.path.join(B.SANDBOX_HANDOUT_DIR, "*.json")):
        if not os.path.basename(p).startswith("_"):
            os.remove(p)
            gone += 1
    k = B._copy_tree_files(os.path.join(start_dir, "handouts"), B.SANDBOX_HANDOUT_DIR, "*.json")
    out.append(f"handouts: {gone} removed, {k} from the start")
    if which != "tutorial":
        B._tutorial_files_kept_out(False)          # only once the tutorial's cards and papers are gone
    # sandbox-log.md: the start's, with this file's "Tests tried" section kept (testing is not game state)
    tried = ""
    try:
        with open(B.SANDBOX_LOG, encoding="utf-8") as f:
            m = re.search(r"^## Tests tried\b.*?(?=^## |\Z)", f.read(), re.S | re.M)
            tried = m.group(0).rstrip() + "\n" if m else ""
    except OSError:
        pass
    with open(os.path.join(start_dir, "sandbox-log.md"), encoding="utf-8") as f:
        start = f.read()
    if tried:
        start = re.sub(r"^## Tests tried\b.*?(?=^## |\Z)", lambda _m: tried + "\n", start, flags=re.S | re.M)
    with open(B.SANDBOX_LOG, "w", encoding="utf-8") as f:
        f.write(start)
    out.append("sandbox-log.md: back to the start" + (" (Tests tried kept)" if tried else ""))
    if B.archive_note("tutorial", "reset"):
        out.append("handover note: moved to panel\\logs")
    if B.SCRIBE is not None:      # the sandbox DM's notes start over too (issue #25's fourth PC step, 2026-11-21)
        try:
            moved = B.SCRIBE.forget("tutorial", os.path.join(B.LOGDIR, time.strftime("scribe-tutorial-%Y-%m-%d_%H%M%S-reset")))
            if moved:
                out.append(f"the scribe's sandbox notes: {len(moved)} file(s) moved to panel\\logs")
        except OSError as e:
            B.log(f"scribe's sandbox notes not moved: {e!r}")
    # world cards and scene summaries (#114): the old ones moved to panel\\logs (never deleted), the start's cards back
    aside = os.path.join(B.LOGDIR, time.strftime("world-tutorial-%Y-%m-%d_%H%M%S-reset"))
    moved, stuck = 0, []
    for folder, sub in ((B.world_folder("tutorial"), "world"), (B.scene_folder("tutorial"), "scenes")):
        for p in glob.glob(os.path.join(folder, "*.md")):
            name = os.path.basename(p)
            if name.startswith("_") or name.lower() == "readme.md":
                continue
            try:
                os.makedirs(os.path.join(aside, sub), exist_ok=True)
                os.replace(p, os.path.join(aside, sub, name))
                moved += 1
            except OSError as e:
                stuck.append(name)
                B.log(f"sandbox reset: {sub}\\{name} not moved: {e!r}")
    k = B._copy_tree_files(os.path.join(start_dir, "world"), B.world_folder("tutorial"), "*.md")
    out.append(f"world cards and scene summaries: {moved} moved to panel\\logs, {k} card(s) from the start"
               + (f"; not moved (in use?): {', '.join(stuck)}" if stuck else ""))
    if B.NPCS_SANDBOX is not None:
        B.NPCS_SANDBOX.reset()
    B.WORLD_PEEK.pop("tutorial", None)
    with B.DARK_LOCK:
        B.dark_sheet("tutorial").forget()           # nothing has whispered yet (dark_voice.py)
    if "tutorial" in B.DMS:
        B.DMS["tutorial"].forget_world()
        if B.DMS["tutorial"].forget_opening():      # its recaps are the start's again: none has played (issue #27)
            out.append("the opening: no recap has played")
        B.DMS["tutorial"].mark_scene(SC.RESET)      # the sandbox starts over: tell the table where they are again
    if which == "tutorial":
        out.append("the tutorial's start set")
    B.log("sandbox reset: " + "; ".join(out))
    return {"ok": True, "done": out}


def tutorial_load():
    """The running tutorial's record, or None when none runs."""
    try:
        with open(B.TUTORIAL_RUN_FILE, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


def tutorial_lessons():
    with open(os.path.join(B.TUTORIAL_DIR, "tutorial.json"), encoding="utf-8") as f:
        return json.load(f)


def _tutorial_save(run):
    tmp = B.TUTORIAL_RUN_FILE + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(run, f, indent=1)
    os.replace(tmp, B.TUTORIAL_RUN_FILE)


def tutorial_op(data, now=None):
    """POST /tutorial: the run's record (tutorial_run.py). Every op answers {ok, text}; end and status add the report."""
    now = time.time() if now is None else now
    op = data.get("op")
    try:
        T = B.tutorial_lessons()
    except (OSError, ValueError) as e:
        return {"ok": False, "text": f"sandbox\\tutorial\\tutorial.json could not be read: {e}"}
    with B.TUTORIAL_LOCK:
        run = B.tutorial_load()
        if op == "start":
            # a practice night's table has no host: its Gamemaster window only carries the stand-ins' lines (#100 B4)
            host = None if B.practice_on() else data.get("host")
            run = TU.new_run(T, now, host=host, claims=data.get("claims"))
            B._tutorial_save(run)
            B.log("tutorial: started" + (" (a practice run: no host)" if B.practice_on() else ""))
            return {"ok": True, "text": "tutorial run started"}
        if run is None:
            kept = B._tutorial_kept() if op == "status" else {}    # the practice run reads the last run and report as JSON
            return {"ok": op == "status", "running": False, "text": "no tutorial is running",
                    **({"last": kept["report"]} if kept.get("report") else {}),
                    **({"last_run": kept["run"]} if kept.get("run") else {})}
        if op == "reset":
            run = TU.reset(run, T, now, claims=data.get("claims", True) is not False)
            B._tutorial_save(run)
            return {"ok": True, "text": "tutorial run back at its start" + ("" if run["claims"] else ", claims cleared")}
        if op in ("end", "status"):
            rep = TU.report(run, T, now)
            if op == "end":
                os.makedirs(B.LOGDIR, exist_ok=True)
                kept = os.path.join(B.LOGDIR, time.strftime("tutorial-run-%Y-%m-%d_%H%M%S.json"))
                with open(kept, "w", encoding="utf-8") as f:
                    json.dump({"run": run, "report": rep}, f, indent=1)
                os.remove(B.TUTORIAL_RUN_FILE)
                B.log(f"tutorial: ended, report kept in {os.path.basename(kept)}")
            return {"ok": True, "running": op == "status", "report": rep, "text": TU.report_text(rep), "run": run,
                    "html": TU.report_html(rep, "Tutorial report" + (" (running)" if op == "status" else ""))}
        if op == "claim":
            ok, text = TU.claim(run, str(data.get("user") or ""), str(data.get("actor") or ""))
        elif op == "release":
            got = TU.release(run, str(data.get("user") or ""))
            ok, text = True, (f"{data.get('user')} let {got} go" if got else f"{data.get('user')} held nobody")
        elif op == "death":
            got = TU.death(run, str(data.get("user") or ""), now)
            ok, text = True, f"{got or 'nobody'} died; {data.get('user')} picks again"
        elif op == "lesson":
            ok, text = TU.mark_lesson(run, T, data.get("id"), data.get("who"), now)
        elif op == "seen":
            ok, text = TU.mark_seen(run, T, data.get("id"), data.get("who"), now)
        elif op == "beat":
            ok, text = TU.mark_beat(run, T, data.get("id"), now)
        else:
            return {"ok": False, "text": f"no tutorial op {op!r}"}
        if ok:
            B._tutorial_save(run)
        return {"ok": ok, "text": text}


def _tutorial_kept():
    """The newest ended run kept in panel\\logs, {"run", "report"} ({} when there is none)."""
    kept = sorted(glob.glob(os.path.join(B.LOGDIR, "tutorial-run-*.json")))
    try:
        with open(kept[-1], encoding="utf-8") as f:
            got = json.load(f)
        return got if isinstance(got, dict) else {}
    except (IndexError, OSError, ValueError):
        return {}


def tutorial_prompt_line(count_turn=False, now=None):
    """The sandbox DM's tutorial line while a run is on ("" otherwise); count_turn adds one DM turn to the record."""
    try:
        T = B.tutorial_lessons()
    except (OSError, ValueError):
        return ""
    with B.TUTORIAL_LOCK:
        run = B.tutorial_load()
        if run is None:
            return ""
        if count_turn:
            TU.turn(run)
            B._tutorial_save(run)
        now = time.time() if now is None else now
        if B.practice_on():       # a practice table plays faster than people: its minutes count as more of the plan's (#100 B4)
            try:
                k = float(PR.load_config().get("tutorial_clock") or 1)
            except (TypeError, ValueError):
                k = 1.0
            start = run.get("started", now)
            now = start + (now - start) * max(1.0, k)
        return TU.prompt_line(run, T, now)


def tutorial_desk_line(template, now=None):
    """A desk's lesson line while a tutorial runs ("" otherwise): the fight desk's turns, the roll desk's tellings."""
    try:
        T = B.tutorial_lessons()
    except (OSError, ValueError):
        return ""
    with B.TUTORIAL_LOCK:
        run = B.tutorial_load()
    return TU.desk_line(run, T, template) if run else ""


def sandbox_check_op(data):
    """POST /sandbox-check: the Sandbox check macro's bridge part (sandbox_check.py, issue #36). Touches only the
    sandbox's folders, its findings and the bridge's logs."""
    op = data.get("op")
    if op == "files":
        return SCK.write_files(B.SANDBOX_NPC_DIR, B.SANDBOX_HANDOUT_DIR, data.get("hub"), data.get("at"))
    if op == "files-clear":
        return SCK.remove_files(B.SANDBOX_NPC_DIR, B.SANDBOX_HANDOUT_DIR)
    if op == "whisper":
        to = [str(x) for x in data.get("to") or [] if str(x).strip()][:2]
        if not to:
            return {"ok": False, "error": "to names who the test whisper is for"}
        return {"ok": True, "id": B.add_whisper(to, SCK.WHISPER_TEXT, mode="tutorial")["id"]}
    if op == "whisper-state":
        with B.WHISPER_LOCK:
            w = next((w for w in B._load_whispers() if w.get("id") == data.get("id")), None)
        return {"ok": True, "found": w is not None, "status": (w or {}).get("status"), "done": bool((w or {}).get("done"))}
    if op == "whisper-clear":
        B.write_whisper_status({}, {str(data.get("id") or "")})
        return {"ok": True}
    if op == "finding-clear":
        with B.FINDINGS_LOCK:
            return {"ok": True, **SCK.clear_finding(B.FINDINGS_DIR, data.get("n"))}
    if op == "report":
        out = SCK.report(data, B.LOGDIR, B.add_finding, scene=B.TABLE.get("scene"))
        B.log(f"sandbox check: {out.get('green')} green, {out.get('red')} red, findings {out.get('findings')}")
        return out
    return {"ok": False, "error": "op is files, files-clear, whisper, whisper-state, whisper-clear, finding-clear or report"}
