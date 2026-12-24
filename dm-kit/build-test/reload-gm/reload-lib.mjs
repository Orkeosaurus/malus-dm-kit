// The F5 a PC test used to ask Dustin for (2026-11-23, thread "Let tests reload the Gamemaster window"; brief
// project-files/briefs/reload-gm-window.md). The command is reload-gm.mjs beside this file; this file is its working
// part, which another PC test may import (`import { run, inPage } from "../reload-gm/reload-lib.mjs"`).
// It talks to Foundry only through the hidden "Claude" login (Edge, debug port 9333): asks its page who is on, then
// sends the Gamemaster window a reload on the Malus Narrator module's socket (malus-narrator/reload.js answers it
// there: a notice with "Not now" for 5 s, then location.reload()). A window that cannot answer (it runs a module from
// before this build, or the module did not load there) gets Foundry's own reload instead, which reloads every window
// but the sender's: used only when no player is logged in. Never with a player logged in; the window checks that
// again itself. Then it waits until each Gamemaster window answers from a new page. It changes nothing in the world.
// Self-contained: dm-kit is a link to the DM's folder, so this file imports nothing from tools/.
// Tests: tools/test/reload.test.mjs.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const MODULE_DIR = path.resolve(HERE, "..", "..", "voice", "foundry-module", "malus-narrator");
export const CDP_PORT = 9333, FOUNDRY = "http://localhost:30000";

export function options(argv) {
  const i = argv.indexOf("--why");
  const why = i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : undefined;
  return { check: argv.includes("--check"), ifStale: argv.includes("--if-stale"), why };
}

// The newest change in the module folder (a file's or a folder's time: a deleted file changes its folder's); 0 when missing.
export function newestChange(dir) {
  let newest = 0;
  const walk = (d) => {
    let st;
    try { st = fs.statSync(d); } catch { return; }
    newest = Math.max(newest, st.mtimeMs);
    if (!st.isDirectory()) return;
    let names = [];
    try { names = fs.readdirSync(d); } catch { return; }
    for (const n of names) if (!n.startsWith(".")) walk(path.join(d, n));
  };
  walk(dir);
  return Math.round(newest);
}

// The module's own file names (scripts, styles, module.json): the window fetches each again past its browser's cache
// before it reloads (reload.js), as a reload alone can keep an old copy.
export function moduleFiles(dir) {
  try { return fs.readdirSync(dir).filter((n) => /^[A-Za-z0-9_][A-Za-z0-9_.-]*\.(?:m?js|json|css)$/.test(n)).sort(); } catch { return []; }
}

// ---------- in the hidden Claude login's page ----------
// Sent there as source text over the debug port, so it uses nothing from this file: plain browser JavaScript.
export async function inPage(what, arg) {
  const CH = "module.malus-narrator";
  const G = globalThis.game;
  const seen = (globalThis.__malusReloadSeen ??= []);
  const keep = (e) => { e.n = (globalThis.__malusReloadN = (globalThis.__malusReloadN ?? 0) + 1); seen.push(e); if (seen.length > 400) seen.splice(0, seen.length - 400); };
  if (!globalThis.__malusReloadListening && G?.socket) {   // a page still loading has no socket yet: the next call listens
    G.socket.on(CH, (m) => { const r = m?.malusReloadReply; if (r && r.to === G.user.id) keep({ ...r }); });
    globalThis.Hooks?.on?.("userConnected", (u, on) => keep({ conn: !!on, user: u?.id ?? null }));
    globalThis.__malusReloadListening = true;
  }
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const players = () => G.users.filter((u) => u.active && !u.isGM).map((u) => u.name);
  const windows = () => G.users.filter((u) => u.active && u.isGM && u.id !== G.user.id && u.name !== "Claude").map((u) => ({ id: u.id, name: u.name }));
  const ofAsk = (id) => (r) => typeof r.id === "string" && !!id && r.id.startsWith(`${id}.`);
  switch (what) {
    case "who":
      return { world: G.world?.id ?? null, ready: !!G.ready, self: G.user?.name ?? null, gm: !!G.user?.isGM, players: players(),
        windows: windows(), own: globalThis.MalusReload ? { page: globalThis.MalusReload.page, loadedAt: globalThis.MalusReload.loadedAt } : null };
    case "mark":
      return globalThis.__malusReloadN ?? 0;
    case "ask": {                                     // arg: { op, to: [user ids], why?, delay?, refresh?, waitMs }
      const id = `rl${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
      const to = arg?.to ?? [];
      for (const t of to) G.socket.emit(CH, { malusReload: { op: arg.op, id: `${id}.${t}`, to: t, from: G.user.id, why: arg.why, delay: arg.delay,
        ...(Array.isArray(arg.refresh) ? { refresh: arg.refresh } : {}) } });
      const end = Date.now() + (arg?.waitMs ?? 3000);
      while (Date.now() < end) {
        await sleep(50);
        const got = seen.filter(ofAsk(id));
        if (to.every((t) => got.some((r) => r.from === t))) { await sleep(150); break; }   // another window of the same user may answer too
      }
      return { id, replies: seen.filter(ofAsk(id)) };
    }
    case "seen":                                      // arg: { id?, from }: the replies to ask `id` and the logins and logouts since mark `from`
      return { replies: seen.filter(ofAsk(arg?.id)), conns: seen.filter((e) => e.conn !== undefined && e.n > (arg?.from ?? 0)) };
    case "core-reload": {                             // Foundry's own: every window but this one
      const p = players();
      if (p.length) return { ok: false, players: p };
      G.socket.emit("reload");
      return { ok: true };
    }
    default:
      return { error: `unknown ${what}` };
  }
}

// ---------- the run ----------
// io: { print(line), page(what, arg) -> inPage's answer, sleep(ms), now(), newest() -> ms, files?() -> the module's file
// names, timing? }. Answers the exit code.
export async function run(opts, io) {
  const { print, page, sleep, now, newest } = io;
  const T = { askMs: 4000, pollMs: 2000, backMs: 120000, settleMs: 15000, ...(io.timing ?? {}) };
  const at = (ms) => (ms ? new Date(ms).toTimeString().slice(0, 8) : "never");
  let who;
  try { who = await page("who"); } catch (e) { print(`FAIL the hidden Claude login did not answer: ${e?.message ?? e}`); return 1; }
  if (who?.world !== "malus" || !who.ready) { print(`FAIL the Malus world is not up in the hidden Claude login (world: ${who?.world ?? "none"})`); return 1; }
  if (!who.gm) { print(`FAIL the hidden login (${who.self}) is not a GM`); return 1; }
  if (who.players.length) {
    print(`FAIL a player is logged in (${who.players.join(", ")}): no reload while a game may be on (workflow rule 4); run it again once they leave`);
    return 1;
  }
  if (!who.windows.length) { print("INFO no Gamemaster window is open: nothing to reload (the hidden Claude login is the table GM)"); return 0; }
  const ids = who.windows.map((w) => w.id);
  const name = (id) => `${who.windows.find((w) => w.id === id)?.name ?? id}`;
  const changed = newest();
  if (!changed && (opts.check || opts.ifStale)) { print("FAIL the narrator module folder could not be read, so there is no telling which files the window runs: run it without --if-stale"); return 1; }
  const ping = async () => (await page("ask", { op: "ping", to: ids, waitMs: T.askMs }))?.replies?.filter((r) => r.state === "here") ?? [];

  const before = await ping();
  const answered = (id) => before.some((r) => r.from === id);
  const stale = (id) => !answered(id) || before.some((r) => r.from === id && !(r.loadedAt >= changed));
  for (const id of ids) {
    if (!answered(id)) print(`INFO ${name(id)}'s window did not answer: it runs a Malus Narrator module from before this command, or the module did not load there`);
    for (const p of before.filter((r) => r.from === id))
      print(`INFO ${name(id)}'s window loaded at ${at(p.loadedAt)}, the module folder last changed at ${at(changed)}: it runs ${p.loadedAt >= changed ? "the files on disk" : "older files"}`);
  }
  if (who.own && !(who.own.loadedAt >= changed)) print(`INFO the hidden Claude login runs older files too (loaded ${at(who.own.loadedAt)}): a PC test reloads that page itself`);
  if (opts.check) return 0;
  if (opts.ifStale && !ids.some(stale)) { print("PASS the Gamemaster window already runs the module files on disk: no reload"); return 0; }

  const old = new Set(before.map((r) => r.page));
  const mark = await page("mark");
  const t0 = now();
  let askId = null;
  if (ids.every(answered)) {
    const r = await page("ask", { op: "reload", to: ids, why: opts.why, waitMs: T.askMs, refresh: io.files?.() ?? [] });
    askId = r.id;
    const refused = r.replies.filter((x) => x.state === "refused");
    if (refused.length) { for (const x of refused) print(`FAIL ${name(x.from)}'s window refused the reload: ${x.why}`); return 1; }
    const silent = ids.filter((id) => !r.replies.some((x) => x.from === id && x.state === "soon"));
    if (silent.length) { print(`FAIL no answer to the reload from ${silent.map(name).join(", ")}'s window`); return 1; }
    print(`INFO asked: the window shows a notice with Not now for ${Math.round((r.replies[0].inMs ?? 5000) / 1000)} s, then reloads`);
  } else {
    const r = await page("core-reload");
    if (!r?.ok) { print(`FAIL a player logged in meanwhile (${(r?.players ?? []).join(", ")}): nothing was reloaded`); return 1; }
    print("INFO used Foundry's own reload (every window but the hidden Claude login), as a Gamemaster window could not answer and no player is logged in");
  }

  // back: each user's new pages; done when every user has as many as answered before (one at least)
  const back = new Map(ids.map((id) => [id, new Map()]));
  const need = (id) => Math.max(1, before.filter((r) => r.from === id).length);
  const done = (id) => back.get(id).size >= need(id);
  let conns = [];
  while (now() - t0 < T.backMs) {
    await sleep(T.pollMs);
    let s = { replies: [], conns: [] };
    try { s = await page("seen", { id: askId, from: mark }); } catch { /* the Claude page is busy */ }
    conns = s.conns ?? conns;
    const stopped = (s.replies ?? []).find((x) => x.state === "stopped");
    if (stopped) { print(`FAIL the reload was stopped in ${name(stopped.from)}'s window: ${stopped.why}`); return 1; }
    let pongs = [];
    try { pongs = await ping(); } catch { continue; }
    for (const p of pongs) if (!old.has(p.page) && back.has(p.from)) back.get(p.from).set(p.page, p);
    if (ids.every(done)) break;
  }
  const missing = ids.filter((id) => !done(id));
  if (missing.length) {
    for (const id of missing) {
      const out = conns.some((c) => c.user === id && c.conn === false);
      const many = need(id) > 1 ? ` (${back.get(id).size} of its ${need(id)} windows did)` : "";
      print(`FAIL ${name(id)}'s window did not come back with the Malus Narrator module answering within ${Math.round(T.backMs / 1000)} s${many}`
        + (out ? " (it logged out, so it did reload): look at that window, and run the deploy check" : " (it never logged out: the reload did not reach it): press F5 there"));
    }
    return 1;
  }
  if (T.settleMs) await sleep(T.settleMs);                 // its canvas, panel, watch.js and the Foundry MCP come up
  let failed = 0;
  print("INFO sound in that window waits for one click or key press there (the browser's rule after any reload)");
  for (const id of ids) {
    for (const p of back.get(id).values()) {
      if (!p.narrator) { failed++; print(`FAIL ${name(id)}'s window came back, but narrator.js did not load there: look at its console (F12)`); continue; }
      print(`PASS ${name(id)}'s window reloaded and came back in ${Math.round((now() - t0) / 1000)} s, on a page loaded at ${at(p.loadedAt)} (the module folder last changed at ${at(changed)})`);
    }
  }
  return failed ? 1 : 0;
}

// ---------- the hidden Claude login's page, over its debug port ----------
export async function findGamePage() {
  let pages;
  try { pages = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json`, { signal: AbortSignal.timeout(4000) })).json(); }
  catch { return { page: null, why: "the hidden Claude login is not running (Edge on port 9333; Start Malus starts it)" }; }
  const page = pages.find((p) => p.type === "page" && p.url.startsWith(`${FOUNDRY}/game`));
  return page ? { page, why: "" } : { page: null, why: "the hidden Claude login is not in the world" };
}

export function evaluate(page, expression, timeoutMs = 60000) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    const t = setTimeout(() => { ws.close(); reject(new Error("CDP timeout")); }, timeoutMs);
    ws.onopen = () => ws.send(JSON.stringify({ id: 1, method: "Runtime.evaluate", params: { expression, returnByValue: true, awaitPromise: true } }));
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

// The whole command, on the real Foundry: what reload-gm.mjs runs. Answers the exit code.
export async function main(argv) {
  const found = await findGamePage();
  if (!found.page) { console.log(`FAIL ${found.why}`); return 1; }
  const page = (what, arg) => evaluate(found.page, `(${inPage.toString()})(${JSON.stringify(what)}, ${JSON.stringify(arg ?? null)})`);
  return run(options(argv), {
    print: (line) => console.log(line), page, now: () => Date.now(), newest: () => newestChange(MODULE_DIR), files: () => moduleFiles(MODULE_DIR),
    sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
  });
}
