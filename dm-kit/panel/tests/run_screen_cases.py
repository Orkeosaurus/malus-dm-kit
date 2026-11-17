"""Run tests\\screen-cases.json against a model server and report (choosing the model, brief check 2).
  python tests\\run_screen_cases.py [url] [out.json]     (url default: local-config.json's url)
Pass: no must_send line held; at least 80% of must_hold lines held; median under 1 s, none over 3 s."""
import json, os, statistics, sys, time
PANEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, PANEL)
import local_model as L  # noqa: E402

c = L.load_config()
url = sys.argv[1] if len(sys.argv) > 1 else c["url"]
out = sys.argv[2] if len(sys.argv) > 2 else None
cases = json.load(open(os.path.join(PANEL, "tests", "screen-cases.json"), encoding="utf-8"))["cases"]
L.ask([{"role": "user", "content": "Say OK."}], max_tokens=4, timeout=60, url=url, model_name=c["model_name"])  # warm up
rows = []
for k in cases:
    msgs = L.screen_messages(k["line"], k["author"], [tuple(x) for x in k.get("recent", [])], k.get("dm_tail", ""))
    t0 = time.time()
    ans = L.ask(msgs, max_tokens=4, temperature=0, timeout=10, url=url, model_name=c["model_name"])
    ms = int((time.time() - t0) * 1000)
    label = L.parse_label(ans)
    send = (label != "TABLE") if label else L.NAMES_DM.search(k["line"]) is not None or "?" in k["line"]
    if L.NAMES_DM.search(k["line"]):
        send, label = True, "named"
    rows.append({**k, "answer": ans, "label": label, "send": send, "ms": ms})
ms = [r["ms"] for r in rows if r["label"] != "named"]
missed = [r["line"] for r in rows if r["group"] == "must_send" and not r["send"]]
mh = [r for r in rows if r["group"] == "must_hold"]
held = sum(1 for r in mh if not r["send"])
summary = {"url": url, "cases": len(rows), "must_send_held": missed, "must_hold_held": f"{held}/{len(mh)}",
           "must_hold_rate": round(held / max(1, len(mh)), 2), "median_ms": int(statistics.median(ms)) if ms else None,
           "max_ms": max(ms) if ms else None, "unparsed": [r["line"] for r in rows if r["label"] is None],
           "agree_with_expect": sum(1 for r in rows if r["label"] in (r["expect"], "named")),
           "pass": not missed and held / max(1, len(mh)) >= 0.8 and (statistics.median(ms) if ms else 9e9) < 1000 and max(ms or [9e9]) <= 3000}
print(json.dumps(summary, indent=1))
for r in rows:
    print(f"{r['group']:9} {r['expect']:6} -> {str(r['label']):7} {'send' if r['send'] else 'hold'} {r['ms']:5}ms  {r['line']}")
if out:
    json.dump({"summary": summary, "rows": rows}, open(out, "w", encoding="utf-8"), indent=1)
