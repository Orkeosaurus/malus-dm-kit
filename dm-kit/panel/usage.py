"""What each DM turn really costs, read from Claude Code's own stream (2026-11-20, brief
project-files/briefs/dm-fresh-conversations.md, section 1).

The bridge runs Claude Code with --output-format stream-json. Every request Claude Code makes for
the DM shows up as one or more "assistant" events with the same message id and that request's
`usage`; the turn ends with a "result" event that carries the turn's totals. TurnMeter reads both:

    m = TurnMeter()
    for ev in events_of_one_turn: m.feed(ev)
    rec = m.finish(result_event)        # a dict: one line of panel\\logs\\usage.jsonl

The context size after the turn (what the next request will re-read) is the newest request's
input + cache read + cache written + its output. The line also counts the DM's tool calls by name
("tools": {"Read": 1, ...}) and, for execute-macro, the macro and its args.action ("macros":
{"DM Helper/status": 1}). The paths its Read calls opened stay on the meter (reads), not the line: the bridge
writes the guide's parts among them as "parts_read", and the parts it brought as "parts_brought" (pages.py). Other kinds of line (a later build's "hand:quiet", "gate") share the format:
`kind`, `mode`, `model` and the same token fields. Pure: no Claude, no files except log_line().
Test: python -m unittest test_usage -v   (in the panel folder)
"""
import json
import os
import queue
import threading
import time

FIELDS = ("input_tokens", "cache_read_input_tokens", "cache_creation_input_tokens", "output_tokens")


def _n(v):
    return int(v) if isinstance(v, (int, float)) and not isinstance(v, bool) and v >= 0 else 0


def context_of(u):
    """The size of the conversation a request saw, plus what it wrote: the next request re-reads it all."""
    return sum(_n((u or {}).get(k)) for k in FIELDS)


def _ttl(u):
    """(written for one hour, written for five minutes) when the stream says which, else (None, None)."""
    cc = (u or {}).get("cache_creation")
    if isinstance(cc, dict):
        return _n(cc.get("ephemeral_1h_input_tokens")), _n(cc.get("ephemeral_5m_input_tokens"))
    return None, None


class TurnMeter:
    """The usage of one DM turn. Only the DM's own requests count (no parent_tool_use_id)."""

    def __init__(self):
        self.reqs = {}          # message id -> {field: largest value seen}
        self.order = []         # message ids, oldest first
        self.model = None
        self.ttl = {}           # message id -> (1h, 5m)
        self.tools = {}         # tool name -> calls this turn
        self.macros = {}        # "<macro>/<action>" -> calls (execute-macro only)
        self.seen_tools = set() # tool_use ids already counted (a block can come twice)
        self.reads = []         # the file_path of each Read call (the bridge names the guide's parts among them)

    def _count_tools(self, msg):
        for c in msg.get("content") or []:
            if not isinstance(c, dict) or c.get("type") != "tool_use":
                continue
            tid = c.get("id")
            if tid and tid in self.seen_tools:
                continue
            if tid:
                self.seen_tools.add(tid)
            name = str(c.get("name") or "?")
            self.tools[name] = self.tools.get(name, 0) + 1
            inp = c.get("input") if isinstance(c.get("input"), dict) else {}
            if name == "Read" and inp.get("file_path"):
                self.reads.append(str(inp["file_path"]))
            if name.endswith("execute-macro") and inp.get("macroId"):
                args = inp.get("args") if isinstance(inp.get("args"), dict) else {}
                key = str(inp["macroId"]) + (f"/{args['action']}" if args.get("action") else "")
                self.macros[key] = self.macros.get(key, 0) + 1

    def feed(self, ev):
        if not isinstance(ev, dict) or ev.get("type") != "assistant" or ev.get("parent_tool_use_id"):
            return
        msg = ev.get("message") or {}
        self._count_tools(msg)
        u = msg.get("usage")
        if not isinstance(u, dict):
            return
        mid = msg.get("id") or f"no-id-{len(self.order)}"
        if mid not in self.reqs:
            self.reqs[mid] = {k: 0 for k in FIELDS}
            self.order.append(mid)
        r = self.reqs[mid]
        for k in FIELDS:                        # one request's content blocks repeat its usage: keep the largest
            r[k] = max(r[k], _n(u.get(k)))
        h, m = _ttl(u)
        if h is not None:
            ph, pm = self.ttl.get(mid, (0, 0))
            self.ttl[mid] = (max(ph, h), max(pm, m))
        if msg.get("model"):
            self.model = msg["model"]

    def finish(self, result=None):
        """The turn's line for usage.jsonl. `source` says where the numbers came from: "requests" (each
        request's own usage, the normal case) or "result" (only the result event's totals: then the
        context size is unknown)."""
        result = result if isinstance(result, dict) else {}
        ru = result.get("usage") if isinstance(result.get("usage"), dict) else {}
        rec = {"requests": len(self.order), "model": self.model}
        if self.order:
            tot = {k: sum(self.reqs[i][k] for i in self.order) for k in FIELDS}
            last = self.reqs[self.order[-1]]
            rec.update(source="requests", input=tot["input_tokens"], cache_read=tot["cache_read_input_tokens"],
                       cache_write=tot["cache_creation_input_tokens"], output=tot["output_tokens"],
                       ctx=context_of(last), ids=list(self.order))
            if self.ttl:
                rec["cache_write_1h"] = sum(h for h, _ in self.ttl.values())
                rec["cache_write_5m"] = sum(m for _, m in self.ttl.values())
            # a request's streamed output count can lag; the result's total is the better figure for output
            if ru and _n(ru.get("output_tokens")) > rec["output"]:
                rec["output_requests"] = rec["output"]
                rec["output"] = _n(ru.get("output_tokens"))
        elif ru:
            rec.update(source="result", input=_n(ru.get("input_tokens")), cache_read=_n(ru.get("cache_read_input_tokens")),
                       cache_write=_n(ru.get("cache_creation_input_tokens")), output=_n(ru.get("output_tokens")), ctx=None)
            h, m = _ttl(ru)
            if h is not None:
                rec["cache_write_1h"], rec["cache_write_5m"] = h, m
        else:
            rec.update(source="none", input=0, cache_read=0, cache_write=0, output=0, ctx=None)
        if self.tools:
            rec["tools"] = dict(self.tools)
        if self.macros:
            rec["macros"] = dict(self.macros)
        if ru:
            rec["result_usage"] = {k: _n(ru.get(k)) for k in FIELDS}
        if isinstance(result.get("total_cost_usd"), (int, float)):
            rec["total_cost_usd"] = result["total_cost_usd"]
        if isinstance(result.get("num_turns"), int):
            rec["num_turns"] = result["num_turns"]
        if result.get("is_error"):
            rec["error"] = True
        return rec


# ---------- the wait a player feels (project review 2027-01-02, finding 12) ----------
# A DM turn's line in usage.jsonl carries no duration, so the wait at the table was never measured. The bridge's inbox
# stamps each item as it arrives (Inbox); the turn notes when its first words reached the table; at the turn's end
# wait_record makes one line of logs\waits.jsonl, and usage_report.py prints the night's waits.
class Inbox(queue.Queue):
    """The DM's inbox, which remembers when each item arrived. arrived(item) gives that moment once (None for an item it
    never saw). Items that leave another way (gather's riders, taken out of .queue) are forgotten after an hour."""
    KEEP = 3600

    def _init(self, maxsize):
        super()._init(maxsize)
        self.at = {}

    def _put(self, item):
        now = time.time()
        if len(self.at) > 200:
            self.at = {k: t for k, t in self.at.items() if now - t < self.KEEP}
        self.at[id(item)] = now
        super()._put(item)

    def arrived(self, item):
        return self.at.pop(id(item), None)


def _ms(seconds):
    return int(round(max(0.0, seconds) * 1000))


def wait_record(kind, mode, began, end, shown=0.0, line_at=None, lines=0, outcome=None):
    """One turn's line for waits.jsonl, or None for a turn that never began. turn_ms: the whole turn. first_ms: from the
    turn's start to its first words at the table (absent: it showed nothing). For a turn that answers typed lines or
    rolls (lines > 0) whose arrival is known: queued_ms, from the first line's arrival (the hold included) to the
    turn's start, and wait_ms, from that arrival to the first words: the wait its player felt."""
    if not began or end < began:
        return None
    rec = {"mode": mode, "turn": kind, "lines": int(lines or 0), "turn_ms": _ms(end - began)}
    if shown and shown >= began:
        rec["first_ms"] = _ms(shown - began)
    if line_at and rec["lines"] > 0 and line_at <= began + 1:
        rec["queued_ms"] = _ms(began - line_at)
        if "first_ms" in rec:
            rec["wait_ms"] = _ms(shown - line_at)
    if outcome:
        rec["outcome"] = str(outcome)
    return rec


_WRITING = threading.Lock()      # two of the MAGI vote's minds end at once: on Windows one line landed on the other (#113)


def log_line(path, rec):
    """Append one JSON line (with the time) to usage.jsonl, one writer at a time. Never raises."""
    try:
        os.makedirs(os.path.dirname(path), exist_ok=True)
        line = {"t": round(time.time(), 1), "at": time.strftime("%Y-%m-%d %H:%M:%S"), **rec}
        with _WRITING, open(path, "a", encoding="utf-8") as f:
            f.write(json.dumps(line) + "\n")
    except Exception:
        pass
