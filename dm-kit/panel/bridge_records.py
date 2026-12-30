"""The records the DM Helper and the panel ask for: nemeses, rolled characters, guide parts, world cards, matching by meaning, the Tone line, adventures.

A part of bridge.py, which holds the map and the rules of the parts.
"""
import json, os, re, time
import adventures as AD
import meaning as MN
import nemeses as NM
import notes as NT
import npc_cards as N
import pages as PG
import reading as RG
import rolled as RL
import sessions as SS
import tone as TN
import world_cards as WC

import bridge as B


# ---------- nemesis traits for Orc and Goblin leaders (issue #98 Build 1; nemeses.py) ----------
def nemeses_load_state():
    """The DM Helper's last copy of each mode's living nemeses, from state-nemeses.json."""
    try:
        with open(B.NEMESIS_STATE_FILE, encoding="utf-8") as f:
            raw = json.load(f)
    except (OSError, ValueError):
        raw = {}
    with B.NEMESIS_LOCK:
        for m in ("campaign", "tutorial"):
            B.NEMESIS_STATE[m] = NM.clean((raw or {}).get(m) if isinstance(raw, dict) else None)


def nemeses_get(mode, text=None):
    """GET /nemeses?mode=&text=: the copy the bridge holds; with text, the block a prompt carrying it would get
    (nothing remembered: the PC test)."""
    mode = "tutorial" if mode == "tutorial" else "campaign"
    with B.NEMESIS_LOCK:
        leaders = list(B.NEMESIS_STATE.get(mode) or [])
    out = {"ok": True, "list": leaders}
    if text is not None:
        out["block"] = NM.Recall().block([text], leaders, sandbox=mode == "tutorial", peek=True)
    return out


def nemeses_post(data):
    """POST /nemeses {mode, list}: the DM Helper's copy, after each change."""
    mode = "tutorial" if data.get("mode") == "tutorial" else "campaign"
    if not isinstance(data.get("list"), list):
        return 400, {"ok": False, "why": "list is [{id, name, aliases, card, line}]"}
    leaders = NM.clean(data["list"])
    with B.NEMESIS_LOCK:
        B.NEMESIS_STATE[mode] = leaders
        snap = {m: list(v) for m, v in B.NEMESIS_STATE.items()}
    try:
        tmp = B.NEMESIS_STATE_FILE + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(snap, f, indent=1)
        os.replace(tmp, B.NEMESIS_STATE_FILE)
    except OSError as e:
        B.log(f"nemesis state not saved: {e!r}")
    B.log(f"nemeses ({mode}): " + (", ".join(r["name"] for r in leaders) or "none"))
    return 200, {"ok": True, "n": len(leaders)}


def _card_paths(mode):
    if mode == "tutorial":
        return NT.Paths(B.SANDBOX_NPC_DIR, B.SANDBOX_LOG, B.SANDBOX_HANDOUT_DIR, sandbox=True)
    return NT.Paths(B.NPC_DIR, B.CAMPAIGN_LOG, B.HANDOUT_DIR)


def rolled_get(mode, slug):
    """GET /rolled?mode=&card=: the card's `rolled:` value and its "## Rolled" lines, for a helper about to roll."""
    paths = B._card_paths(mode)
    if not NT.SLUG.match(slug or ""):
        return {"ok": False, "why": "card is a card's slug"}
    try:
        value, lines = RL.read(NT._read(os.path.join(paths.cards, slug + ".md")))
    except OSError:
        return {"ok": True, "exists": False, "value": "", "lines": []}
    return {"ok": True, "exists": True, "value": value, "lines": [list(l) for l in lines]}


def rolled_post(data):
    """POST /rolled {mode, answer}: write the card lines a DM Helper answer names (rolled.py), on that space's cards."""
    mode = "tutorial" if data.get("mode") == "tutorial" else "campaign"
    said = RL.apply(str(data.get("answer") or ""), B._card_paths(mode))
    if said:
        B.log(f"rolled ({mode}): {said}")
    return {"ok": True, "said": said or ""}


def part_test(data):
    """POST /part-test: the PC step's stand-in for the DM's own call (its look-up then comes with that macro's next
    answer), or {forget: [files]}: those parts out of that conversation's memory again (the test puts back what it
    used up). Sandbox only, so the campaign conversation is never touched."""
    if str(data.get("mode") or "") != "tutorial" or "tutorial" not in B.DMS:
        return {"ok": False, "why": "the sandbox only (mode tutorial)"}
    b = B.DMS["tutorial"].pages
    if data.get("forget") is not None:
        with b.lock:
            for f in data.get("forget") or []:
                b.brought.pop(str(f), None)
        return {"ok": True}
    key = PG.tool_key(data.get("macro"), data.get("action"), data.get("op"))
    if not key:
        return {"ok": False, "why": "no action"}
    with b.lock:
        b.test_calls.append(key)           # brought as the DM's own would be, but never on a turn's usage line
    return {"ok": True, "key": key}


def part_get(q):
    """GET /part (lookups.js in malus-narrator, the DM Helper's and the Scene Maker's loaders): the look-up for this
    call's answer (pages.py, #89 Build 2). Only a call that DM saw itself make this turn gets one, once a conversation."""
    one = lambda k: str((q.get(k) or [""])[0] or "")
    mode = one("mode") if one("mode") in B.DMS else "campaign"
    if not B.cfg().get("guide_parts", True) or mode not in B.DMS:
        return {"text": "", "files": []}
    return B.DMS[mode].tool_part(one("macro")[:60], one("action")[:40], one("op")[:40])


def round_end_line(data):
    """POST /round-end (round-end.js, issue #75): one round's end as code did it. It rides on the next prompt in the
    digest block, as a Do line's fact does, so it costs no turn; with now (someone fell) it is a turn at once, as a
    fight line is. private: its words are one player's and the DM's (the Book of Grudges), so the log leaves them out.
    (status, body)"""
    text = re.sub(r"\s+", " ", str(data.get("text") or "")).strip()[:2000]
    if not text:
        return 400, {"ok": False, "why": "text is the round's line"}
    d = B.dm_for(data.get("mode", "campaign"))
    if data.get("now"):
        d.say(text, "roll")
        return 200, {"ok": True, "turn": True}
    with d.lock:
        d.do_facts.append(text)
    B.log(f"round end ({d.mode}): rides on the next prompt: {'(a private line)' if data.get('private') else text[:400]}")
    return 200, {"ok": True, "rides": True}


# ---------- loaded adventures (adventure loader Build 1's table half, issue #55; adventures.py) ----------
def adventures_load_state():
    """The DM Helper's last copy of each mode's adventure state, from state-adventures.json."""
    try:
        with open(B.ADVENTURE_STATE_FILE, encoding="utf-8") as f:
            raw = json.load(f)
    except (OSError, ValueError):
        raw = {}
    with B.ADVENTURE_LOCK:
        B.ADVENTURE_STATE.clear()
        for m in ("campaign", "tutorial"):
            B.ADVENTURE_STATE[m] = AD.clean_state((raw or {}).get(m) if isinstance(raw, dict) else None)


def meaning_items(mode, c=None):
    """The cards a mode's player lines are compared with by meaning (meaning.entries): its world cards and its NPC
    cards in play (a waiting adventure's unmet people never), each left out while its own block is switched off."""
    c = c or {}
    wcards = WC.load_cached(B.world_folder(mode)) if c.get("world_cards", True) else {}
    npcs = (N.load_cached(B.SANDBOX_NPC_DIR if mode == "tutorial" else B.NPC_DIR, B.log)
            if c.get("npc_cards", True) else {})
    in_play = B.adventures_in_play(mode)
    npcs = {k: v for k, v in npcs.items() if not N.out_of_play(v, in_play)}
    return MN.entries(wcards, npcs, B.WORLD_REL[mode], B.NPC_REL[mode]), npcs


def meaning_all_cards():
    """Every card of both modes, kept by the matcher when its model loads (so a prompt embeds only the lines)."""
    c = B.cfg()
    return B.meaning_items("campaign", c)[0] + B.meaning_items("tutorial", c)[0]


def meaning_pick(mode, said_text, texts, world, rec, c):
    """(line, picks, why, ms) for one prompt (the DM's, or the peek's with its own recall): the players' own lines in
    said_text against the mode's cards, leaving out what this prompt brought and what `rec.meant` already holds."""
    lines = [w.strip() for _, w in PG.said_by(said_text) if w and w.strip()]
    if B.MEANING is None or not lines:
        return "", [], "", 0.0
    quiet = B.MEANING.gate()                  # off, held or loading: no card is read for nothing
    if quiet:
        return "", [], quiet, 0.0
    t0 = time.perf_counter()
    items, npcs = B.meaning_items(mode, c)
    named = {n["slug"] for n in N.match("\n".join(t for t in texts if t), npcs)}
    brought = set(world.get("wanted") or ()) | set(world.get("npcs") or ()) | named
    picks, why, _ = B.MEANING.match(lines, items, brought, rec.meant)
    rec.meant |= {e["slug"] for e in picks}
    return MN.line(picks), picks, why, round((time.perf_counter() - t0) * 1000, 1)   # the whole of it, cards read too


def meaning_status():
    """GET /world's "meaning": the matcher's state (meaning.Host.status), or that this bridge has none."""
    return B.MEANING.status() if B.MEANING is not None else {"state": "idle", "error": "the bridge has not started it"}


def meaning_post(data):
    """POST /meaning {hold: true | false}: matching by meaning held off for now, or let go again (in memory only: a
    restart forgets it). The PC test's "switched off breaks nothing", since a PC step never edits world-config.json.
    Never over the players' relay."""
    if data.get("via") == "relay":
        return {"ok": False, "error": "not over the relay"}
    if B.MEANING is None:
        return {"ok": False, "error": "this bridge has no matcher"}
    B.MEANING.held = bool(data.get("hold"))
    B.log(f"meaning: {'held off' if B.MEANING.held else 'let go again'} (POST /meaning)")
    return {"ok": True, **B.MEANING.status()}


def world_get(mode):
    """GET /world?mode=: the world cards on file and their lint, tonight's scene summaries, where the party is and the
    scene summary's reminder state (world cards #114; Check Malus and the PC test)."""
    mode = "tutorial" if mode == "tutorial" else "campaign"
    out = {"ok": True, "mode": mode, "folder": B.WORLD_REL[mode], "scenes": B.SCENE_REL[mode]}
    try:
        cards = WC.load(B.world_folder(mode), B.log)
        out["cards"] = len(cards)
        out["lint"] = WC.lint(cards, N.load_cached(B.SANDBOX_NPC_DIR if mode == "tutorial" else B.NPC_DIR, B.log))
    except Exception as e:
        out.update(cards=0, lint=[f"not read: {e!r}"])
    d = B.DMS.get(mode)
    night = d._night() if d is not None else WC.night_date([])
    out["night"] = night
    out["tonight"] = len(WC.read_scenes(WC.scene_file(B.scene_folder(mode), night)))
    if d is not None:
        rec = d._world()
        out["place"], out["travel"] = rec.place, rec.travel
        out["handed"] = sorted(rec.handed)
        out["meant"] = sorted(rec.meant)
        out["watch"] = d.scene_watch.view()
    out["meaning"] = B.meaning_status()
    return out


def reading_get(mode):
    """GET /reading?mode=: the start-of-session reading counted by part (reading.py; campaign memory, map #3 ticket
    #8): the mode's log, plan and chapters page as they stand, the active list as the next first prompt would carry
    it, and the table's state as the last first prompt carried it ("status_seen": False until one has). It only
    counts: state "ok" or "warn" (a part over its share, named in "over"), never a reason to hold anything up."""
    mode = "tutorial" if mode == "tutorial" else "campaign"
    d = B.DMS.get(mode)
    active = status = ""
    listed = rest = 0
    if d is not None:
        try:
            got = d.active_list(d._world().place, B.cfg())
            active, listed, rest = got["block"], len(got["listed"]), got["rest"]
        except Exception as e:
            B.log(f"reading ({mode}): the active list was not built: {e!r}")
        status = d.reading_status or ""
    base = os.path.dirname(B.SANDBOX_LOG if mode == "tutorial" else B.CAMPAIGN_LOG)
    try:
        res = RG.measure_files(os.path.dirname(base) if mode == "tutorial" else base, sandbox=mode == "tutorial",
                               active=active, status=status)
    except Exception as e:
        B.log(f"reading ({mode}): {e!r}")
        return {"ok": False, "mode": mode, "error": str(e)}
    filed = SS.filed(os.path.join(base, "sessions"))
    return {"ok": True, "mode": mode, **{k: res[k] for k in ("parts", "total", "limit", "over", "state")},
            "detail": RG.detail(res), "status_seen": bool(status), "active": {"listed": listed, "rest": rest},
            "sessions_filed": filed}


def known_get(mode):
    """GET /known?mode=: the players' "What we know" journal (world cards #114 Build 2, the narrator module's known.js):
    for each card with `known: true`, only its name and its "Players know", grouped Places, Groups, Things, Lore, Table
    rulings (world_cards.known). Asked every 10 s by the table's Gamemaster window; a broken card is skipped here
    without a log line (prompts log it)."""
    mode = "tutorial" if mode == "tutorial" else "campaign"
    try:
        return {"ok": True, "mode": mode, **WC.known(WC.load(B.world_folder(mode)))}
    except Exception as e:
        B.log(f"known ({mode}): {e!r}")
        return {"ok": False, "mode": mode, "error": str(e)}


def tone_get(mode):
    """GET /tone?mode=: the mode's Tone (tone.py, #114 Build 2), {text, since, by} or None, and whether the last prompt
    of each sort carried it (story, startup, handover, desk; never a prompt's text). The GM panel's Tone button and the
    PC test; the players' relay never carries /tone."""
    mode = "tutorial" if mode == "tutorial" else "campaign"
    return {"ok": True, "mode": mode, "tone": B.TONE.get(mode), "max": TN.MAX_CHARS,
            "seen": dict(B.TONE_SEEN.get(mode) or {})}


def tone_post(data):
    """POST /tone {mode, text | clear: true, user_id, user}: set or clear the mode's Tone, from the game's owner on the PC
    itself (tone.refused). The next story prompt of that mode ends with it, or no longer does."""
    mode = "tutorial" if data.get("mode") == "tutorial" else "campaign"
    login, owner = B.who_asks(data)
    by = login.get("name") or data.get("user")
    why_not = TN.refused(data, login, owner)
    if why_not:
        B.log(f"tone ({mode}): refused for {data.get('user')!r}: {why_not}")
        return {"ok": False, "error": why_not}
    if data.get("clear"):
        r = B.TONE.clear(mode)
        B.log(f"tone ({mode}): cleared by {by}")
    else:
        r = B.TONE.set(mode, data.get("text"), by)
        if r.get("ok"):
            B.log(f"tone ({mode}): set by {by}: {r['tone']['text']}")
    return {**r, "mode": mode, "tone": B.TONE.get(mode)}


def world_peek(data):
    """POST /world-peek {mode, text, said, heard, scene, first, reset}: the world card block a prompt carrying `text`
    would get, from the peek's own recall (kept between calls, like a conversation; never the DM's). said: a player's
    line for words ("[As <PC>, played by <player>] ..."); heard: a DM reply before it; scene: the table's map; first: a
    conversation's first prompt; reset: start the peek's recall over (and forget the travel map). The PC test."""
    mode = "tutorial" if data.get("mode") == "tutorial" else "campaign"
    if data.get("reset") or mode not in B.WORLD_PEEK:
        B.WORLD_PEEK[mode] = WC.Recall(B.world_folder(mode), rel=B.WORLD_REL[mode], log=B.log)
    rec = B.WORLD_PEEK[mode]
    if data.get("heard"):
        rec.heard(str(data["heard"]))
    text, said = str(data.get("text") or ""), str(data.get("said") or "")
    try:
        got = rec.block([x for x in (text, said) if x], said=PG.said_by(said) if said else (),
                        scene=(str(data["scene"]) if data.get("scene") else None), first=bool(data.get("first")),
                        npcs=N.load_cached(B.SANDBOX_NPC_DIR if mode == "tutorial" else B.NPC_DIR, B.log))
    except Exception as e:
        return {"ok": False, "error": repr(e)}
    maybe, why, ms = "", "", 0.0
    if said:                                       # matching by meaning (#114 Build 3), with the peek's own recall
        try:
            maybe, _, why, ms = B.meaning_pick(mode, said, [text, said], got, rec, B.cfg())
        except Exception as e:
            why = f"failed: {e!r}"
    return {"ok": True, **got, "travel": rec.travel, "meaning": maybe, "meaning_why": why, "meaning_ms": ms,
            "meant": sorted(rec.meant)}


def adventures_in_play(mode):
    """The adventures whose cards the DM of this mode is handed (adventures.in_play): all but those still waiting
    to be started, and a waiting one too while the table is on a map it prepared. None in the sandbox, which has
    no packs: every sandbox card is in play. The state is the DM Helper's copy, as for the scene notes: with no
    copy at all every pack is waiting, until `adventure {op: "list"}` tells the bridge again."""
    if mode != "campaign":
        return None
    with B.ADVENTURE_LOCK:
        state = dict(B.ADVENTURE_STATE.get(mode) or {})
    scene = B.TABLE.get("scene") if B.TABLE.get("mode") in (None, mode) else None
    return AD.in_play(AD.load(B.ADVENTURE_DIR, B.log) if scene else {}, state, scene)


def adventures_get(mode, scene=None):
    """GET /adventures?mode=: the loaded packs' machine data for the DM Helper (never the notes' text), and the
    state the bridge holds. The sandbox has no packs (they are never loaded there). ?scene=<map name>: also the
    scene-notes block the campaign DM's next prompt would carry on that map, using nothing up (the PC test)."""
    mode = "tutorial" if mode == "tutorial" else "campaign"
    with B.ADVENTURE_LOCK:
        state = dict(B.ADVENTURE_STATE.get(mode) or {})
    if mode == "tutorial":
        return {"packs": [], "state": state, "note": "packs are never loaded into the sandbox"}
    out = {"packs": AD.served(AD.load(B.ADVENTURE_DIR, B.log)), "state": state}
    if scene is not None and "campaign" in B.DMS:
        out["notes"] = B.DMS["campaign"]._adventure_block([], B.cfg(), peek=True, scene=scene)
    return out


def adventures_post(data):
    """POST /adventures {mode, state}: the DM Helper's copy of its adventure state, after each change."""
    mode = "tutorial" if data.get("mode") == "tutorial" else "campaign"
    if not isinstance(data.get("state"), dict):
        return 400, {"ok": False, "why": "state is {slug: {state, part, visited, startedOn}}"}
    st = AD.clean_state(data["state"])
    with B.ADVENTURE_LOCK:
        B.ADVENTURE_STATE[mode] = st
        snap = {m: dict(v) for m, v in B.ADVENTURE_STATE.items()}
    try:
        tmp = B.ADVENTURE_STATE_FILE + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(snap, f, indent=1)
        os.replace(tmp, B.ADVENTURE_STATE_FILE)
    except OSError as e:
        B.log(f"adventure state not saved: {e!r}")
    B.log(f"adventures ({mode}): " + (", ".join(f"{k} {v['state']} part {v['part']}" for k, v in st.items()) or "none"))
    return 200, {"ok": True, "started": AD.started(st)}
