"""KoboldCpp unpacks on J: and leaves nothing behind (2026-11-20, thread "Get Gemma loading reliably during
games"). Start it with test-tmp.mjs, which says what it does. Python 3.10, standard library only, Windows only."""
import json, os, shutil, sys, time, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
PANEL = os.path.normpath(os.path.join(HERE, "..", "..", "panel"))
sys.path.insert(0, PANEL)
import local_model as L  # noqa: E402

BRIDGE = "http://127.0.0.1:30777"
C_TEMP = os.path.join(os.environ.get("LOCALAPPDATA", r"C:\Users\daldr\AppData\Local"), "Temp")
fails = 0


def out(kind, what, info=""):
    print(f"{kind} {what}" + (f": {info}" if info != "" else ""), flush=True)


def ok(cond, what, info=""):
    global fails
    if not cond:
        fails += 1
    out("PASS" if cond else "FAIL", what, info)
    return cond


def meis(folder):
    try:
        return sorted(n for n in os.listdir(folder) if n.startswith(("_MEI", "_gone")) and os.path.isdir(os.path.join(folder, n)))
    except Exception:
        return []


def files(folder):
    found = set()
    for root, _dirs, names in os.walk(folder):
        found.update(os.path.relpath(os.path.join(root, n), folder) for n in names)
    return found


def state():
    try:
        with L._NOPROXY.open(BRIDGE + "/state?since=1000000", timeout=5) as r:
            return json.loads(r.read().decode("utf-8")).get("local")
    except Exception:
        return None


def switch(on):
    req = urllib.request.Request(BRIDGE + "/local", data=json.dumps({"on": on}).encode("utf-8"),
                                 headers={"Content-Type": "application/json"}, method="POST")
    with L._NOPROXY.open(req, timeout=10) as r:
        return json.loads(r.read().decode("utf-8")).get("local")


def wait(cond, seconds):
    end = time.time() + seconds
    while time.time() < end:
        v = cond()
        if v:
            return v
        time.sleep(1)
    return cond()


def main():
    c = L.load_config()
    free_c = shutil.disk_usage("C:\\").free // 1048576
    c_before = meis(C_TEMP)
    out("INFO", "C: free", f"{free_c} MB; {len(c_before)} unpack folder(s) in {C_TEMP} (this test touches none of them)")
    out("INFO", "unpack folder", f"{L.TMP_DIR}: {meis(L.TMP_DIR)}")
    st = state()
    if not ok(st is not None, "the bridge answers", st):
        return
    switch(False)
    wait(lambda: (state() or {}).get("state") == "off", 30)
    time.sleep(7)                                          # the bridge's sweep runs 5 s after a stop
    out("INFO", "after switching the scribe off", f"{meis(L.TMP_DIR)}")
    switch(True)
    st = wait(lambda: (lambda s: s if s and s.get("state") in ("ready", "unavailable") else None)(state()), 250)
    if not st or st.get("state") != "ready":
        out("INFO", "the model did not start (the card is short?), so the unpack can't be shown now", st)
        return
    mine = meis(L.TMP_DIR)
    ok(len(mine) == 1 and mine[0].startswith("_MEI"), "1. KoboldCpp unpacked on J:", f"{L.TMP_DIR}: {mine}")
    ok(meis(C_TEMP) == c_before, "2. nothing new in C:'s temp folder", f"{len(meis(C_TEMP))} there now")
    run_dir = os.path.join(L.TMP_DIR, mine[0])
    dlls = [f for f in os.listdir(run_dir) if L._PYTHON_DLL.match(f)]
    ok(len(dlls) == 1, "3a. the running server's folder has the python DLL the sweep tries", f"{dlls}")
    before = files(run_dir)
    n = L.sweep(L.TMP_DIR, min_age=0)                      # no age margin: the DLL alone must protect it
    after = files(run_dir)
    ok(n == 0 and after == before and L.server_up(c["url"]),
       "3. a sweep leaves a running server's folder alone",
       f"swept {n}, {len(before)} files before, {len(after)} after, {len(before - after)} gone, "
       f"server up {L.server_up(c['url'])}")
    age = time.time() - os.path.getmtime(run_dir)
    if age < L.SWEEP_MIN_AGE + 5:                          # a younger folder is left for a later sweep
        out("INFO", "waiting until the folder is old enough to sweep", f"{int(L.SWEEP_MIN_AGE + 5 - age)} s")
        time.sleep(L.SWEEP_MIN_AGE + 5 - age)
    switch(False)
    wait(lambda: (state() or {}).get("state") == "off", 30)
    left = wait(lambda: not meis(L.TMP_DIR), 30)
    ok(bool(left) or not meis(L.TMP_DIR), "4. after a stop its unpack folder is deleted", f"{meis(L.TMP_DIR)}")
    ok(meis(C_TEMP) == c_before, "5. still nothing new in C:'s temp folder", f"{len(meis(C_TEMP))} there now")
    st = switch(True)
    out("INFO", "the scribe is on again", st)


if __name__ == "__main__":
    main()
    out("INFO", "done", f"{fails} failed")
    sys.exit(1 if fails else 0)
