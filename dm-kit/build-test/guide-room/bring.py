"""The look-up block the bridge would put on a prompt (pages.py, #89 and guide room #108), for situations.mjs: the same
code, the real DM kit. Reads JSON on stdin {"texts": [code-made lines], "events": [...], "said": "<the prompt's text>",
"pcs": ["Miri Starling", ...], "session_start": false}; prints {"block", "files"}.
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
KIT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(KIT, "panel"))
import pages  # noqa: E402

req = json.loads(sys.stdin.read() or "{}")
block, files = pages.Bringer(KIT).block(req.get("texts") or [], first=True, session_start=bool(req.get("session_start")),
                                        events=req.get("events") or (), said=pages.said_by(req.get("said") or ""),
                                        pcs=req.get("pcs") or ())
print(json.dumps({"block": block, "files": files}))
