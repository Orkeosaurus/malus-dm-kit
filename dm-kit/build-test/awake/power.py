"""What Windows itself says about staying awake, for test-awake.mjs (Windows only; it changes nothing that lasts).

  python power.py state      {"system": true | false}: does any program ask Windows to stay awake now?
  python power.py threads    a request made by a thread that has ended, and by awake.py's keeper while it runs
  python power.py restart    the active hours and a waiting restart as Windows keeps them, and Check Malus's row
"""
import ctypes
import json
import os
import sys
import threading
import time

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "panel"))
import awake as A  # noqa: E402
import check_malus as CM  # noqa: E402

SYSTEM_EXECUTION_STATE = 16


def held():
    """Is the "system required" bit set, over all programs? None when Windows won't say."""
    bits = ctypes.c_ulong(0)
    if ctypes.windll.powrprof.CallNtPowerInformation(SYSTEM_EXECUTION_STATE, None, 0, ctypes.byref(bits), 4):
        return None
    return bool(bits.value & A.ES_SYSTEM_REQUIRED)


def threads():
    out = {"before": held(), "during": None}

    def short():
        A.ask_windows(True)
        out["during"] = held()
    th = threading.Thread(target=short)
    th.start(), th.join()
    time.sleep(1)
    out["thread_ended"] = held()
    k = A.Keeper(every=1)
    k.start()
    k.hold("test")
    time.sleep(2)
    out["keeper"] = held()
    k.hold("test", False)
    time.sleep(2)
    out["keeper_let_go"] = held()
    return out


def restart():
    import winreg
    with winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE, r"SOFTWARE\Microsoft\WindowsUpdate\UX\Settings") as k:
        raw = {}
        for i in range(winreg.QueryInfoKey(k)[1]):
            name, value, _ = winreg.EnumValue(k, i)
            if "ActiveHours" in name:
                raw[name] = value
    return {"raw": raw, "read": CM.windows_update(), "row": CM.check_restart(CM.load_config(), {})}


if __name__ == "__main__":
    what = {"state": lambda: {"system": held()}, "threads": threads, "restart": restart}[sys.argv[1]]
    print(json.dumps(what()))
