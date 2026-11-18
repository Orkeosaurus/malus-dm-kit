// Is a game on in the Malus world? Prints "on", "off" or "unknown" (the sync job treats unknown as on).
//   on       at least one non-GM user is active in the Malus world
//   off      no non-GM user is active, or Foundry is not listening on port 30000
//   unknown  Foundry is up but the answer can't be read (hidden Claude login down, not in the world,
//            another world running, a timeout)
// Read-only. Asks the hidden "Claude" Foundry login (Edge, debug port 9333, started by
// dm-kit\panel\claude-login.mjs) the same way tools\export-macros.mjs does.
// Usage: node tools\game-on.mjs   (exit code 0 in every case; read the printed word)
import net from "node:net";

const FOUNDRY_PORT = 30000;
const CDP_PORT = 9333;
const ASK = `JSON.stringify(game.ready && game.world.id === "malus"
  ? game.users.filter((u) => u.active && !u.isGM).length : null)`;

function listening(port) {
  return new Promise((resolve) => {
    const s = net.connect({ host: "127.0.0.1", port });
    const done = (v) => { s.destroy(); resolve(v); };
    s.setTimeout(2000, () => done(null));
    s.once("connect", () => done(true));
    s.once("error", (e) => done(e.code === "ECONNREFUSED" ? false : null));
  });
}

function evaluate(wsUrl, expression) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    const t = setTimeout(() => { ws.close(); reject(new Error("timeout")); }, 8000);
    ws.onopen = () => ws.send(JSON.stringify({ id: 1, method: "Runtime.evaluate",
      params: { expression, returnByValue: true } }));
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id === 1) { clearTimeout(t); ws.close(); resolve(m.result?.result?.value); }
    };
    ws.onerror = () => { clearTimeout(t); reject(new Error("CDP connection failed")); };
  });
}

async function main() {
  const up = await listening(FOUNDRY_PORT);
  if (up === false) return "off";
  if (up === null) return "unknown";
  let pages;
  try { pages = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json`, { signal: AbortSignal.timeout(4000) })).json(); }
  catch { return "unknown"; }
  const page = pages.find((p) => p.type === "page" && p.url.startsWith(`http://localhost:${FOUNDRY_PORT}/game`));
  if (!page) return "unknown";
  const raw = await evaluate(page.webSocketDebuggerUrl, ASK);
  const n = raw ? JSON.parse(raw) : null;
  if (typeof n !== "number") return "unknown";
  return n > 0 ? "on" : "off";
}

main().then((w) => console.log(w), () => console.log("unknown"));
