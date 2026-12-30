// Shared by quiz.mjs and test-fresh.mjs (the fresh conversations build, 2026-11-20, brief
// project-files/briefs/dm-fresh-conversations.md): the bridge's HTTP calls, waiting for a DM turn or a refresh,
// the token log, Claude Code's own transcripts, and the table's active scene through the hidden Claude login.
// Run from the clone's top folder (tools/claude-login.mjs is found from there).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const KIT = path.resolve(HERE, "..", "..");
export const PANEL = path.join(KIT, "panel");
export const USAGE = path.join(PANEL, "logs", "usage.jsonl");
export const NOTE = path.join(KIT, "sandbox", "handover.md");
export const BRIDGE = "http://127.0.0.1:30777";
export const MODE = "tutorial";                      // the sandbox's conversation
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let fails = 0;
export const pass = (what) => console.log(`PASS ${what}`);
export const fail = (what, got) => {
  fails++;
  console.log(`FAIL ${what}${got !== undefined ? `\n     got: ${typeof got === "string" ? got : JSON.stringify(got)}` : ""}`);
};
export const info = (what) => console.log(`INFO ${what}`);
export const check = (ok, what, got) => (ok ? pass(what) : fail(what, got));
export const failures = () => fails;
export function done() {
  console.log(fails ? `${fails} check(s) FAILED` : "all checks passed");
  process.exit(fails ? 1 : 0);
}

export async function get(p) {
  const r = await fetch(BRIDGE + p, { cache: "no-store", signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`${p}: HTTP ${r.status}`);
  return r.json();
}
export async function post(p, body) {
  const r = await fetch(BRIDGE + p, { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body), signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`${p}: HTTP ${r.status}`);
  return r.json();
}
export const state = (mode = MODE, since = 0) => get(`/state?since=${since}&mode=${mode}`);
export const refreshStatus = (mode = MODE) => get(`/refresh?mode=${mode}`);

// One message to the DM, as the panel sends it, and the turn it starts. Returns {ok, entries, text, why}:
// the history entries after it, and the DM's public text (dm entries joined).
export async function play(text, { kind = "player", who = null, user = null, userId = null, mode = MODE, timeoutMs = 6 * 60000 } = {}) {
  const before = (await state(mode)).count;
  const body = { mode, text, kind };
  if (kind === "player" && who) body.text = `[As ${who}${user ? `, played by ${user}` : ""}] ${text}`;
  if (kind === "whisper") Object.assign(body, { from: `${user} (${who})`, pc: who, in_log: true, user_id: userId });
  await post("/say", body);
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    await sleep(2500);
    let st, rs;
    try { [st, rs] = await Promise.all([state(mode, before), refreshStatus(mode)]); } catch { continue; }
    const after = st.history.slice(1);                 // the first entry is the message itself
    if (!rs.busy && !st.busy && after.some((e) => ["dm", "note", "error"].includes(e.role)))
      return { ok: true, entries: after, text: after.filter((e) => e.role === "dm").map((e) => e.text).join("\n\n") };
  }
  return { ok: false, why: `no answer within ${timeoutMs / 1000} s`, entries: [], text: "" };
}

// Wait for the next refresh record newer than t (GET /refresh "last"). Returns it, or null on a timeout.
export async function nextRefresh(t, { mode = MODE, timeoutMs = 15 * 60000, onTick = null } = {}) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    await sleep(3000);
    let rs;
    try { rs = await refreshStatus(mode); } catch { continue; }
    if (onTick) onTick(rs);
    if (rs.last && rs.last.t >= t - 1 && !rs.busy) return rs.last;
  }
  return null;
}

// The token log's lines, newest last; only those at or after t when given. file: another log (a test's).
export function usageLines(t = 0, file = USAGE) {
  let text = "";
  try { text = fs.readFileSync(file, "utf8"); } catch { return []; }
  return text.split(/\r?\n/).filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } })
    .filter((l) => l && typeof l.t === "number" && l.t >= t);
}

// Claude Code's project folder of the DM's own conversations ("J:\warhammer fantasy roleplay\Malus DM" becomes
// "J--warhammer-fantasy-roleplay-Malus-DM"), not the clone's ("...-repos-malus-dm-kit", where the PC step's session
// writes its own).
export const isDMProject = (name) => /Malus-DM$/i.test(name);

// Claude Code's own transcripts changed since t: message id -> the largest usage seen for it (a request's content
// blocks each repeat its usage), from every project folder under ~/.claude/projects.
export function transcriptUsage(t) {
  const root = path.join(os.homedir(), ".claude", "projects");
  const out = new Map();
  let dirs = [];
  try { dirs = fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory()); } catch { return out; }
  for (const d of dirs) {
    const dir = path.join(root, d.name);
    let files = [];
    try { files = fs.readdirSync(dir).filter((f) => f.endsWith(".jsonl")); } catch { continue; }
    for (const f of files) {
      const p = path.join(dir, f);
      try { if (fs.statSync(p).mtimeMs < t * 1000 - 60000) continue; } catch { continue; }
      let text = "";
      try { text = fs.readFileSync(p, "utf8"); } catch { continue; }
      for (const line of text.split(/\r?\n/)) {
        if (!line.includes('"assistant"') || !line.includes('"usage"')) continue;
        let ev;
        try { ev = JSON.parse(line); } catch { continue; }
        const m = ev?.message;
        if (ev?.type !== "assistant" || !m?.id || !m.usage) continue;
        const u = m.usage, have = out.get(m.id) ?? { input: 0, cache_read: 0, cache_write: 0, output: 0, file: p };
        have.input = Math.max(have.input, u.input_tokens ?? 0);
        have.cache_read = Math.max(have.cache_read, u.cache_read_input_tokens ?? 0);
        have.cache_write = Math.max(have.cache_write, u.cache_creation_input_tokens ?? 0);
        have.output = Math.max(have.output, u.output_tokens ?? 0);
        out.set(m.id, have);
      }
    }
  }
  return out;
}

// Each usage line with request ids against the transcripts: [{line, ok, why}].
export function compareCounts(lines, byId) {
  return lines.filter((l) => Array.isArray(l.ids) && l.ids.length).map((l) => {
    const got = l.ids.map((id) => byId.get(id));
    if (got.some((g) => !g)) return { line: l, ok: false, why: `request(s) ${l.ids.filter((id, i) => !got[i]).join(", ")} in no transcript` };
    const sum = (k) => got.reduce((a, g) => a + g[k], 0);
    const want = { input: sum("input"), cache_read: sum("cache_read"), cache_write: sum("cache_write"), output: sum("output") };
    const out = l.output_requests ?? l.output;
    const bad = ["input", "cache_read", "cache_write"].filter((k) => want[k] !== l[k]);
    if (want.output !== out && !(want.output <= l.output)) bad.push("output");
    return { line: l, ok: !bad.length, why: bad.map((k) => `${k} ${l[k]} in the log, ${want[k]} in the transcript`).join("; ") };
  });
}

// ---------- the table, through the hidden Claude login ----------
export async function foundry() {
  const mod = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href).catch(() => null);
  if (!mod) return { why: "run this from the clone's top folder (tools/claude-login.mjs not found)" };
  const found = await mod.findGamePage();
  if (!found.page) return { why: found.why };
  const ev = (expr, ms = 20000) => mod.evaluate(found.page, expr, ms);
  return { page: found.page, ev, findGamePage: mod.findGamePage, evaluate: mod.evaluate };
}

export const TABLE = `(() => {
  const a = game.scenes.active;
  return { world: game.world?.id ?? null, ready: !!game.ready,
    players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name),
    gms: game.users.filter((u) => u.active && u.isGM).map((u) => u.name),
    active: a ? { id: a.id, name: a.name, sandbox: !!a.getFlag("world", "tutorial") } : null,
    hub: (game.scenes.find((s) => s.getFlag("world", "tutorial") && s.name === "The Old Toll Inn")
      ?? game.scenes.find((s) => s.getFlag("world", "tutorial")))?.id ?? null,
    party: game.users.filter((u) => !u.isGM && u.character).map((u) => ({ id: u.id, user: u.name, pc: u.character.name })) };
})()`;

// Bring the table to a sandbox scene (or another scene by id). Returns the scene that was active before.
export async function activate(f, id) {
  return f.ev(`(async () => { const s = game.scenes.get(${JSON.stringify(id)}); if (!s) return "no such scene";
    if (game.scenes.active?.id !== s.id) await s.activate(); return s.name; })()`);
}

// Preflight for every script: Foundry in the Malus world with no player in, the bridge running this build.
export async function preflight() {
  const f = await foundry();
  if (!f.ev) { fail("0. the hidden Claude login is in the Malus world", f.why); done(); }
  const t = await f.ev(TABLE);
  if (t.world !== "malus" || !t.ready) { fail("0. the Malus world is running", t); done(); }
  if (t.players.length) { fail("0. no player is in the game (the test plays real DM turns)", t.players); done(); }
  pass(`0. Malus is up with no player in (GM logins: ${t.gms.join(", ") || "none"})`);
  let rs = null;
  try { rs = await refreshStatus(MODE); } catch (e) { rs = { error: String(e?.message ?? e) }; }
  if (!rs || rs.error || !("growth" in rs)) {
    fail("0. the bridge runs this build (GET /refresh answers): restart it with node dm-kit/build-test/resume-rule/restart-bridge.mjs", rs);
    done();
  }
  pass("0. the bridge runs this build (GET /refresh answers)");
  return { f, table: t };
}

// The two PCs the rehearsal plays, from Foundry: Gundrik's and Miri's logins (the guide's party), else the first two.
export function cast(table) {
  const find = (re) => table.party.find((p) => re.test(p.pc));
  const g = find(/^Gundrik/i) ?? table.party[0], m = find(/^Miri/i) ?? table.party.find((p) => p !== g);
  const first = (n) => String(n ?? "").split(/\s+/)[0];
  return { a: g ? { pc: first(g.pc), user: g.user, id: g.id } : null, b: m ? { pc: first(m.pc), user: m.user, id: m.id } : null };
}
