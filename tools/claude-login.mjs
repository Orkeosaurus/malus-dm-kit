// Shared helper: talk to the Malus world through the hidden "Claude" Foundry login (headless Edge
// with --remote-debugging-port=9333, started by dm-kit\panel\claude-login.mjs). Used by
// export-macros.mjs, import-macros.mjs and game-on.mjs-style checks. Node 22 or later (global WebSocket).
export const CDP_PORT = 9333;
export const FOUNDRY = "http://localhost:30000";

// The Claude login's Foundry game page, or null with a reason.
export async function findGamePage() {
  let pages;
  try { pages = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json`, { signal: AbortSignal.timeout(4000) })).json(); }
  catch { return { page: null, why: "Claude login not running" }; }
  const page = pages.find((p) => p.type === "page" && p.url.startsWith(`${FOUNDRY}/game`));
  return page ? { page, why: "" } : { page: null, why: "Claude login not in the world" };
}

// Evaluate an expression in that page; awaits promises; returns the JSON-able value.
export function evaluate(page, expression, timeoutMs = 30000) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    const t = setTimeout(() => { ws.close(); reject(new Error("CDP timeout")); }, timeoutMs);
    ws.onopen = () => ws.send(JSON.stringify({ id: 1, method: "Runtime.evaluate",
      params: { expression, returnByValue: true, awaitPromise: true } }));
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id !== 1) return;
      clearTimeout(t); ws.close();
      if (m.result?.exceptionDetails) reject(new Error(m.result.exceptionDetails.exception?.description ?? "page error"));
      else resolve(m.result?.result?.value);
    };
    ws.onerror = () => { clearTimeout(t); reject(new Error("CDP connection failed")); };
  });
}

// A macro's command as the repo stores it: LF line ends, no trailing blank lines.
export const normalize = (s) => String(s ?? "").replace(/\r\n?/g, "\n").replace(/\n+$/, "");
