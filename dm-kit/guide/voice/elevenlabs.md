When: voice\elevenlabs.json exists (ElevenLabs is set up) and a cast entry is added or changed.
# ElevenLabs voices (from the guide)
- When ElevenLabs is set up (voice\elevenlabs.json exists), each cast entry's `"eleven"` names
  its ElevenLabs voice (list: `python voice\voice.py --refresh-eleven`). Give new cast entries
  one too, plus `"gender": "female"` for women. Never use voice clones of real people.
