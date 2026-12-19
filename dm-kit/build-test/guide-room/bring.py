"""The look-up block the bridge would put on a prompt (pages.py, #89 and guide room #108), for situations.mjs and
next-to-move.mjs: the same code, the real DM kit. Reads JSON on stdin {"texts": [code-made lines], "events": [...],
"said": "<the prompt's text>", "pcs": ["Miri Starling", ...], "session_start": false, "tool": "Scene Maker/open"};
prints {"block", "files"}. With "tool" ("<macro>/<action>[/<op>]"), the block is what the answer to that call of the
DM's own carries (Bringer.saw then for_tool, as the bridge's GET /part does).
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
KIT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(KIT, "panel"))
import pages  # noqa: E402

req = json.loads(sys.stdin.read() or "{}")
bringer = pages.Bringer(KIT)
if req.get("tool"):
    macro, action, op = (str(req["tool"]).split("/") + ["", ""])[:3]
    bringer.saw("mcp__foundry-mcp__execute-macro", {"macroId": macro, "args": {"action": action, **({"op": op} if op else {})}})
    block, files = bringer.for_tool(macro, action, op)
else:
    block, files = bringer.block(req.get("texts") or [], first=True, session_start=bool(req.get("session_start")),
                                 events=req.get("events") or (), said=pages.said_by(req.get("said") or ""),
                                 pcs=req.get("pcs") or ())
print(json.dumps({"block": block, "files": files}))
