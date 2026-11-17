"""Feed archived panel conversations through the scribe's notes pass and rollup, into a scratch
folder (never panel\\scribe), with a real model (choosing the model, brief check 3).
  python tests\\run_scribe_transcripts.py <scratch folder> [url] <panel\\logs\\x.json> ...
Then read every bullet in <scratch>\\notes\\*.md against the transcript."""
import json, os, sys, time
PANEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, PANEL)
import local_model as L  # noqa: E402
import scribe as S  # noqa: E402

scratch = sys.argv[1]
args = sys.argv[2:]
url = args.pop(0) if args and args[0].startswith("http") else L.load_config()["url"]
c = L.load_config()
stats = {"calls": 0, "seconds": 0.0, "none": 0}


def call(messages, max_tokens=8, temperature=0.0, timeout=3.0):
    t0 = time.time()
    a = L.ask(messages, max_tokens, temperature, max(timeout, 300), url=url, model_name=c["model_name"])
    stats["calls"] += 1
    stats["seconds"] += time.time() - t0
    stats["none"] += a is None
    with open(os.path.join(scratch, "prompts.log"), "a", encoding="utf-8") as f:
        f.write(json.dumps({"messages": messages, "answer": a}, ensure_ascii=False) + "\n")
    return a


for path in args:
    st = json.load(open(path, encoding="utf-8"))
    mode = os.path.basename(path).split("-")[0]          # session / tutorial: separate notes per file
    root = os.path.join(scratch, os.path.splitext(os.path.basename(path))[0])
    os.makedirs(root, exist_ok=True)
    clock = [0.0]
    sc = S.Scribe(root, call=call, now=lambda: clock[0])
    for e in st.get("history", []):
        clock[0] = float(e.get("t") or clock[0])
        role = e.get("role")
        if role == "player":
            sc.append("campaign", "whisper_in" if e.get("private") else "player", text=e["text"],
                      **({"who": "a player", "pc": "a PC"} if e.get("private") else {}))
        elif role == "roll":
            sc.append("campaign", "roll", text=e["text"])
        elif role == "dm":
            sc.append("campaign", "dm", text=e["text"])
    clock[0] += 3600
    ok = sc.work("campaign", c["scribe_chunk_chars"], c["scribe_idle_minutes"], final=True)
    print(f"{path}: done={ok}; notes in {root}\\notes")
print(json.dumps(stats))
