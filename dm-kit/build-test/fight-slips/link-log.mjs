// The Foundry MCP server's log, read (link-heartbeat.mjs beside this file, issue #173 part 5). Pure.
// Test: tools/test/link-heartbeat.test.mjs.
// the log's links: [{conn, user, up, down (ms; null: no line of its end)}]. A connection's number starts again with the
// server, and a server that is stopped writes no end: only the last link of a window can be one that stands
export function linksOf(text) {
  const out = [], open = new Map();
  for (const l of String(text ?? "").split(/\r?\n/)) {
    const t = Date.parse(l.slice(0, 24)), conn = /"connection":"([^"]+)"/.exec(l)?.[1];
    if (!Number.isFinite(t) || !conn) continue;
    if (l.includes("Foundry connected")) { const x = { conn, user: null, up: t, down: null }; out.push(x); open.set(conn, x); }
    else if (l.includes("Module introduced itself") && open.has(conn)) open.get(conn).user = /"userName":"([^"]*)"/.exec(l)?.[1] ?? null;
    else if (l.includes("Foundry disconnected") && open.has(conn)) { open.get(conn).down = t; open.delete(conn); }
  }
  return out;
}
