r"""The blind reading of the speech build's PC test (speech.py, #206; brief project-files/briefs/npc-speech.md, "How to
check it worked", PC): a fresh Claude is given lines with the names taken off and only the list of peoples, and says
who spoke each. No Foundry, no DM turn.
  python dm-kit\panel\tests\run_speech_judge.py <lines.json> [out.json]
lines.json: {"peoples": ["Orc boss", ...], "sets": {"on": [{"who": "Orc boss", "line": "..."}, ...], "off": [...]}}
Prints one line a set, "on: 5 of 6 (missed: ...)", and writes every answer to out.json. Exit 0 when it ran; the test
script holds the count to its bar. Each call is a "practice:speech-judge" line in usage.jsonl."""
import json
import os
import random
import re
import sys

PANEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, PANEL)
import table_hand as TH  # noqa: E402
import usage as U  # noqa: E402

MODEL = "claude-sonnet-5-5"
USAGE = os.path.join(PANEL, "logs", "usage.jsonl")
SYSTEM = ("You are given lines spoken by strangers in a Warhammer Fantasy (Old World) roleplaying game, with every name "
          "taken off. For each line say which of the listed peoples spoke it. Each people on the list spoke exactly one "
          "of the lines. Answer with JSON only: a list of the peoples' names, one for each line, in the lines' order.")


def prompt_of(peoples, lines):
    return ("Peoples: " + "; ".join(peoples) + "\n\nLines:\n"
            + "\n".join(f"{n}. {ln}" for n, ln in enumerate(lines, 1)) + "\n\nJSON list only.")


def read_answer(text, n):
    """The list the judge gave, or None when it is no list of n names."""
    m = re.search(r"\[.*\]", text or "", re.S)
    try:
        got = json.loads(m.group(0)) if m else None
    except ValueError:
        return None
    return [str(x) for x in got] if isinstance(got, list) and len(got) == n else None


def judge(peoples, rows, ask, rng=random):
    """{"right", "of", "missed": [{"who", "said", "line"}], "error"?}: the rows in a shuffled order, so that the order
    the test asked in tells nothing."""
    rows = list(rows)
    rng.shuffle(rows)
    listed = list(peoples)
    rng.shuffle(listed)
    text = ask(SYSTEM, prompt_of(listed, [r["line"] for r in rows]))
    got = read_answer(text, len(rows))
    if got is None:
        return {"right": 0, "of": len(rows), "missed": [], "error": f"no list of {len(rows)} names: {str(text)[:200]}"}
    same = lambda a, b: a.strip().lower() == b.strip().lower()      # noqa: E731
    missed = [{"who": r["who"], "said": g, "line": r["line"]} for r, g in zip(rows, got) if not same(r["who"], g)]
    return {"right": len(rows) - len(missed), "of": len(rows), "missed": missed}


def main(argv):
    if len(argv) < 2:
        print(__doc__)
        return 2
    with open(argv[1], encoding="utf-8") as f:
        data = json.load(f)

    def ask(system, prompt):
        ans, ev = TH.run_claude(system, prompt, 120, model=MODEL, effort="low")
        try:
            U.log_line(USAGE, {"mode": "tutorial", "kind": "practice:speech-judge", **U.TurnMeter().finish(ev), "model": MODEL})
        except Exception:                        # the count is not worth losing the answer for
            pass
        return ans

    out = {}
    for name, rows in (data.get("sets") or {}).items():
        try:
            out[name] = judge(data["peoples"], rows, ask)
        except Exception as e:
            out[name] = {"right": 0, "of": len(rows), "missed": [], "error": repr(e)[:300]}
        r = out[name]
        print(f"{name}: {r['right']} of {r['of']}" + (f" (ERROR {r['error']})" if r.get("error") else "")
              + ("".join(f"\n   {m['who']} was read as {m['said']}: {m['line'][:140]}" for m in r["missed"])))
    if len(argv) > 2:
        with open(argv[2], "w", encoding="utf-8") as f:
            json.dump(out, f, indent=1)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
