"""The Sandbox check's bridge part (test sandbox Build 2, issue #36; brief project-files/briefs/test-sandbox.md).

The "Sandbox check" macro (dm-kit/foundry/sandbox-check.js) fires every tool once on the sandbox, in a GM window,
with nobody playing. What it needs from the DM's folder goes through the bridge:

  GET  /sandbox-check                 {campaign_player_seconds, last}: how long since a player's line reached the
                                      campaign DM (the macro refuses while the campaign is being played from the
                                      Gamemaster window), and the last run's counts
  GET  /sandbox-check-page            the green and red page of the last run (logs\\sandbox-check-report.html)
  POST /sandbox-check {op: ...}
       files {hub, at}                the check's own card, pinned paper and recap, in sandbox\\npcs and
                                      sandbox\\handouts (the reset at the run's end takes them out again)
       files-clear                    takes them out (the reset does too; this holds when it cannot run)
       whisper {to}                   queues a whisper that is only a rules line, for the round trip
       whisper-state {id}             where it got to (whispers.json)
       whisper-clear {id}             marks it done, so the GM window stops delivering it
       finding-clear {n}              takes one of the check's own findings (#n) out again: its bug report (it
                                      carries BUG_MARK) or a red line's (kind "sandbox check"), never another's
       report {results, campaign}     writes logs\\sandbox-check-last.json and the page; each red line is a finding

Everything here touches only the sandbox's folders and the bridge's logs. The functions take their folders as
arguments, so test_sandbox_check.py runs them on temporary folders.
"""
import glob
import json
import os
import re
import time

import check_malus as CM

CARD_SLUG = "zz-sandbox-check"
CARD_NAME = "Sandbox Tester"
PAPER_ID = "zz-sandbox-check"
RECAP_ID = "zz-sandbox-check-recap"
BUG_MARK = "zz Sandbox check: a test of the bug command, taken out again at once"
WHISPER_TEXT = "> Sandbox check: a test of private whispers. Nothing to do: it is cleared at once."
PLAYER_WINDOW = 1800            # a player's line reached the campaign DM this recently: the campaign is being played
MAX_FINDINGS = 12               # red lines written as findings in one run; the rest are named in one more
LAST_NAME = "sandbox-check-last.json"
PAGE_NAME = "sandbox-check-report.html"
ENTRY = re.compile(r"^## #(\d+), .*?(?=^## #|\Z)", re.S | re.M)


# ---------- the check's own files (a card, a paper on the hub's wall, a recap) ----------
def card_text(place):
    """The check's own NPC card: met, so it shows in "People you've met (Sandbox)" and its token wears its name."""
    return f"""---
name: {CARD_NAME}
aliases: []
role: the Sandbox check's own test person (not canon, taken out by the reset at the end of the check)
place: {place}
status: alive
met: true
source: the Sandbox check (dm-kit/foundry/sandbox-check.js)
seen_as: A person with a slate and chalk
group: Sandbox check
---
## At the table
- Tell: ticks things off on a slate

## Wants
- Nothing: a test

## Knows
- Nothing

## Secrets
- None

## Feels about each PC
- (each sandbox copy): neutral (0). Why: a test

## Promises, debts and grudges
- None

## What happened
- Made by the Sandbox check for one run

## Players know
{CARD_NAME}, made by the Sandbox check to test this page. It goes again when the check ends.
"""


def paper(hub, at):
    """A paper pinned on the hub: handouts.js makes its journal and its pin, and no one is handed it."""
    return {"title": "Sandbox check paper", "style": "note",
            "text": "A test of papers pinned on a wall, made by the Sandbox check. It goes again when the check ends.",
            "pin": {"scene": hub, "at": at, "label": "Sandbox check"}}


def recap():
    """A recap as the DM writes one after a session (dm-kit CLAUDE.md, "Session recaps"), in the sandbox's folder."""
    return {"title": "Session 0: the Sandbox check", "for": ["all"], "folder": "Recaps", "show": False,
            "style": "chronicle", "dateline": "The sandbox, a test",
            "text": "A test of recaps, made by the Sandbox check. Nothing happened: the check only proves that a recap "
                    "file becomes a journal in Sandbox recaps.\n\n**Loose ends**\n\n- None: it goes again when the check ends.",
            "previously": "Previously, the Sandbox check made this recap to prove that recaps reach the journal."}


def write_files(npc_dir, handout_dir, hub, at):
    """The check's card, paper and recap. Refused for a hub name that is not a plain name."""
    hub = re.sub(r"\s+", " ", str(hub or "")).strip()
    if not hub or len(hub) > 120:
        return {"ok": False, "error": "hub is the sandbox hub's scene name"}
    pin_at = at if isinstance(at, (str, list)) else [4, 4]
    os.makedirs(npc_dir, exist_ok=True)
    os.makedirs(handout_dir, exist_ok=True)
    with open(os.path.join(npc_dir, CARD_SLUG + ".md"), "w", encoding="utf-8") as f:
        f.write(card_text(hub))
    for hid, body in ((PAPER_ID, paper(hub, pin_at)), (RECAP_ID, recap())):
        with open(os.path.join(handout_dir, hid + ".json"), "w", encoding="utf-8") as f:
            json.dump(body, f, indent=1)
    return {"ok": True, "card": {"slug": CARD_SLUG, "name": CARD_NAME}, "paper": "sandbox-" + PAPER_ID,
            "recap": "sandbox-" + RECAP_ID}


def remove_files(npc_dir, handout_dir):
    """The check's own files out again (a reset does the same; this is for a run that stopped before its reset)."""
    gone = []
    for p in (os.path.join(npc_dir, CARD_SLUG + ".md"), os.path.join(handout_dir, PAPER_ID + ".json"),
              os.path.join(handout_dir, RECAP_ID + ".json")):
        if os.path.exists(p):
            os.remove(p)
            gone.append(os.path.basename(p))
    return {"ok": True, "removed": gone}


# ---------- the check's own findings out again ----------
KIND = "sandbox check"           # a red line's finding (report below)
OWN_HEAD = re.compile(r"^## #\d+, [^,\n]*, " + re.escape(KIND) + r"\s*$", re.M)


def clear_finding(findings_dir, n):
    """Take finding #n out of the findings files, only when it is the check's own: its bug report (it carries BUG_MARK)
    or a red line's (kind "sandbox check"; the PC test's broken-on-purpose line). A file left with no finding in it goes
    too (it was made by this run). {found, removed}"""
    try:
        n = int(n)
    except (TypeError, ValueError):
        return {"found": False, "removed": False, "error": "n is the finding's number"}
    for path in sorted(glob.glob(os.path.join(findings_dir, "*.md"))):
        with open(path, encoding="utf-8") as f:
            text = f.read()
        for m in ENTRY.finditer(text):
            if int(m.group(1)) != n:
                continue
            if BUG_MARK not in m.group(0) and not OWN_HEAD.match(m.group(0)):
                return {"found": True, "removed": False, "error": f"finding #{n} is not the check's own"}
            rest = text[:m.start()] + text[m.end():]
            if not ENTRY.search(rest):
                os.remove(path)
            else:
                with open(path, "w", encoding="utf-8") as f:
                    f.write(rest)
            return {"found": True, "removed": True, "file": os.path.basename(path)}
    return {"found": False, "removed": False}


# ---------- is the campaign being played? ----------
def campaign_player_seconds(history, now=None):
    """Seconds since the last player's line in the campaign DM's history, or None when it has none."""
    now = time.time() if now is None else now
    ts = [float(e.get("t") or 0) for e in history or [] if isinstance(e, dict) and e.get("role") == "player"]
    return round(now - max(ts), 1) if ts else None


# ---------- the report ----------
STATES = {"ok", "fail", "info"}


def clean(results):
    """The macro's results as Check Malus results (check_malus.result), in the order they came."""
    out = []
    for r in results if isinstance(results, list) else []:
        if not isinstance(r, dict):
            continue
        state = r.get("state") if r.get("state") in STATES else "fail"
        name = " ".join(str(r.get("name") or r.get("id") or "?").split())[:160]
        group = " ".join(str(r.get("group") or "").split())[:60]
        out.append(dict(CM.result(str(r.get("id") or "?")[:80], f"{group}: {name}" if group else name, state,
                                  " ".join(str(r.get("detail") or "").split())[:900], " ".join(str(r.get("fix") or "").split())[:300]),
                        group=group))
    return out


def counts(results):
    return {"green": sum(r["state"] == "ok" for r in results), "red": sum(r["state"] == "fail" for r in results),
            "info": sum(r["state"] == "info" for r in results)}


def headline(results):
    c = counts(results)
    if c["red"]:
        return f"{c['red']} of {c['green'] + c['red']} lines red", "fail"
    return f"All {c['green']} lines green", "ok"


def report(data, logdir, add_finding, scene=None, when=None):
    """Writes the last run (sandbox-check-last.json) and its page; each red line becomes a finding (at most
    MAX_FINDINGS, the rest named in one more). add_finding(kind, text, who=, mode=, scene=) -> its number."""
    results = clean(data.get("results"))
    if not results:
        return {"ok": False, "error": "results is the list of the check's lines"}
    when = when or time.strftime("%Y-%m-%d %H:%M")
    c = counts(results)
    red = [r for r in results if r["state"] == "fail"]
    nums = []
    for r in red[:MAX_FINDINGS]:
        nums.append(add_finding(KIND, f"{r['name']}: {r['detail']}", who="the Sandbox check", mode="tutorial",
                                scene=scene))
    if len(red) > MAX_FINDINGS:
        more = "; ".join(r["name"] for r in red[MAX_FINDINGS:])
        nums.append(add_finding(KIND, f"{len(red) - MAX_FINDINGS} more red lines: {more}. "
                                f"Every line: panel\\logs\\{LAST_NAME}.", who="the Sandbox check", mode="tutorial", scene=scene))
    campaign = data.get("campaign") if isinstance(data.get("campaign"), dict) else {}
    last = {"t": time.time(), "when": when, **c, "campaign_ok": campaign.get("ok") is True,
            "campaign": {"ok": campaign.get("ok") is True, "detail": " ".join(str(campaign.get("detail") or "").split())[:900]},
            "dm_turn": bool(data.get("dm")), "seconds": data.get("seconds"), "findings": nums, "results": results}
    os.makedirs(logdir, exist_ok=True)
    with open(os.path.join(logdir, LAST_NAME), "w", encoding="utf-8") as f:
        json.dump(last, f, indent=1)
    tmp = os.path.join(logdir, PAGE_NAME + ".tmp")
    with open(tmp, "w", encoding="utf-8") as f:
        f.write(render(results, when))
    os.replace(tmp, os.path.join(logdir, PAGE_NAME))
    return {"ok": True, **c, "findings": nums, "page": "/sandbox-check-page"}


def render(results, when):
    return CM.render(results, True, when=when, page="Sandbox check", headline=headline(results))


def load_last(logdir):
    try:
        with open(os.path.join(logdir, LAST_NAME), encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return None


def page(logdir):
    try:
        with open(os.path.join(logdir, PAGE_NAME), encoding="utf-8") as f:
            return f.read()
    except OSError:
        return CM.render([CM.result("none", "No run yet", "info", "Run the Sandbox check macro in a Gamemaster window "
                                    "(Macros > Sandbox), with nobody playing.")], True, page="Sandbox check",
                         headline=("No Sandbox check has run yet", "wait"))


def status(campaign_history, logdir, now=None):
    last = load_last(logdir) or {}
    return {"ok": True, "campaign_player_seconds": campaign_player_seconds(campaign_history, now),
            "player_window": PLAYER_WINDOW,
            "last": {k: last.get(k) for k in ("when", "green", "red", "info", "campaign_ok")} if last else None}
