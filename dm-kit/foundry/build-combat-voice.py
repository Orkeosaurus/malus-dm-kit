"""Render the narrator's combat announcements for the Malus combat banner (combat.js).

  python foundry\build-combat-voice.py                 make any clips that are missing
  python foundry\build-combat-voice.py Hilde Otto      also make "Hilde, your turn." etc. for those PCs
  python foundry\build-combat-voice.py --all           remake them all (after changing the narrator voice)

Clips go to Data\malus-combat (FoundryVTT Data folder). Uses the narrator's voice from
voice\cast.json / voice-config.json (ElevenLabs when set up, else the free voice).
Turn clips are per PC first name (turn-<firstname>.mp3); combat.js finds the PCs in Foundry and plays
the clip if it exists, so a new PC only needs its clip made (the card shows without it).
"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(HERE), "voice"))
import voice  # noqa: E402

ORDINAL = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"]
CLIPS = {
    "start": "Steel is drawn. The fight begins.",
    "end": "The fight is over.",
    "turn-enemy": "The enemy moves.",
    **{f"round-{n}": f"Round {ORDINAL[n]}." for n in range(2, 13)},
}

def main():
    cfg = voice.config()
    out = os.path.join(cfg["foundry_data"], "malus-combat")
    os.makedirs(out, exist_ok=True)
    redo = "--all" in sys.argv
    clips = dict(CLIPS)
    for pc in (a for a in sys.argv[1:] if not a.startswith("--")):
        first = pc.split()[0]
        clips["turn-" + "".join(c for c in first.lower() if c.isalnum() or c == "-")] = f"{first}, your turn."
    for name, text in clips.items():
        dest = os.path.join(out, name + ".mp3")
        if os.path.exists(dest) and not redo:
            continue
        tmp = dest + ".part"
        voice.synth(voice.segments(text, cfg), tmp)
        os.replace(tmp, dest)
        print("made", name)

if __name__ == "__main__":
    main()
