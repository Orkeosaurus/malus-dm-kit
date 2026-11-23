// A short sitting with the gatekeeper (2026-11-23, issue #35, thread "start work on all the haiku issues"): Dustin's
// "go ahead and do it yourself and then tell me your confidence in the gatekeeper". Ten lines a player might type at
// the table, half in the Talk to the DM panel and half in Foundry's chat, played in the sandbox as the table's own
// login (Dustin's Gamemaster window, its PC), one at a time; for each it prints what the gate made of it and who
// answered. Run from the clone's top folder, with no player in the game:
//   node dm-kit/build-test/gate/sitting.mjs
// It plays on in the sandbox's own conversation: a fresh one would pass its first line straight to the DM ("the
// session's start"), which is not what a sitting in the middle of a night sees.
// What it changes: chat messages ("Table help", "Rules clerk"), what the sandbox DM's real turns do in the sandbox and
// the music (one skip). Never the campaign. About four sandbox DM turns and a few Haiku calls. Prints one block per line, then a summary; exits 1 if a
// line went where it should not (a story line or a line naming the DM kept from the DM, or nobody answering a
// question). Expected doors are a guide: an unsure line reaching the DM is the gate failing safe, not a fault.
import fs from "node:fs";
import path from "node:path";
import { PANEL, MODE, sleep, pass, fail, info, check, done, get, post, state, preflight } from "../fresh-conversation/lib.mjs";

const GATE_LOG = path.join(PANEL, "logs", "gate.log");
const T0 = Date.now() / 1000;
const LINES = [
  { line: "how do i target someone?", door: "panel", want: "help" },
  { line: "how do I roll Dodge from my sheet?", door: "chat", want: "help" },
  { line: "what does Advantage do?", door: "panel", want: "clerk" },
  { line: "can i dodge a crossbow bolt?", door: "chat", want: "clerk" },
  { line: "next song", door: "chat", want: "do" },
  { line: "how many Wounds do I have?", door: "panel", want: "do" },
  { line: "brb getting a drink", door: "chat", want: "talk" },
  { line: "I walk to the bar and ask the innkeeper about the road north.", door: "panel", want: "dm" },
  { line: "DM, is the innkeeper armed?", door: "chat", want: "dm" },
  { line: "can I climb onto the roof from here?", door: "panel", want: "dm" },
];
const MUST_REACH_DM = new Set(["I walk to the bar and ask the innkeeper about the road north.", "DM, is the innkeeper armed?"]);

const size = (p) => { try { return fs.statSync(p).size; } catch { return 0; } };
const since = (p, at) => { try { return fs.readFileSync(p, "utf8").slice(at); } catch { return ""; } };
const gateRows = (at) => since(GATE_LOG, at).split(/\r?\n/).filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } })
  .filter((r) => r && r.t >= T0 - 1);
async function until(fn, test, ms, step = 500) {
  const t = Date.now();
  let v;
  while (Date.now() - t < ms) {
    try { v = await fn(); } catch { v = undefined; }
    if (test(v)) return { ok: true, v, s: (Date.now() - t) / 1000 };
    await sleep(step);
  }
  return { ok: false, v, s: ms / 1000 };
}
const dmEntries = async () => (await state(MODE)).history.filter((e) => e.role === "dm");
const idle = async () => { const s = await state(MODE, 999999); return !s.busy; };
async function say(line, u, door) {
  const body = door === "panel"
    ? { mode: MODE, kind: "player", text: `[As ${u.pc}] ${line}`, user_id: u.id }
    : { mode: MODE, kind: "chat", chat: line, author: u.name, user_id: u.id, text: `[OOC chat] ${u.name}: ${line}` };
  await post("/say", body);
}
const one = (s, n = 240) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n);

// ---------- 0. the table ----------
const { f } = await preflight();
const g0 = await get("/gate").catch((e) => ({ error: String(e) }));
if (g0.error || !g0.gate) { fail("0. the bridge runs the gatekeeper (GET /gate)", g0); done(); }
check(g0.gate.tutorial === "on", "0. the sandbox's gate is on", g0.gate);
info(`0. the campaign's gate is "${g0.gate.campaign}" (left as it is)`);
const ready = await until(() => get("/gate"), (v) => v?.ready, 120000, 2000);
if (!ready.ok) { fail("0. the gate's warm process is ready within 2 minutes", ready.v); done(); }
const users = ready.v.users ?? [];
const owner = users.find((u) => u.owner && u.pc && /gamemaster|gm/i.test(u.name)) ?? users.find((u) => u.owner && u.pc);
if (!owner) { fail("0. hand.js names the table's own login with a PC (/hand-state users)", users); done(); }
const ME = { id: owner.id, name: owner.name, pc: String(owner.pc).split(" ")[0] };
info(`0. playing as ${ME.name} (${ME.pc}), the table's own login`);
const chatSince = (t) => f.ev(`game.messages.contents.filter((m) => ["Table help", "Rules clerk"].includes(m.speaker?.alias) && m.timestamp > ${t})
  .map((m) => ({ who: m.speaker.alias, text: m.content.replace(/<[^>]+>/g, " ").replace(/\\s+/g, " ").trim(), whisper: m.whisper?.length ?? 0 }))`);

// ---------- the ten lines ----------
const rows = [];
for (const L of LINES) {
  await until(idle, (v) => v === true, 6 * 60000, 2000);
  const at = size(GATE_LOG), t = Date.now(), dmBefore = (await dmEntries()).length;
  await say(L.line, ME, L.door);
  const gr = await until(() => gateRows(at).find((r) => r.line === L.line), (v) => !!v, 20000, 500);
  const r = gr.v ?? {};
  const toDM = /to the DM/.test(r.did ?? "") || r.verdict === "DM";
  if (toDM) await until(async () => ({ n: (await dmEntries()).length, i: await idle() }), (v) => v && v.n > dmBefore && v.i, 6 * 60000, 2500);
  else if (r.verdict === "CLERK") await until(() => chatSince(t), (v) => v?.some((m) => m.who === "Rules clerk"), 90000, 2000);
  else await sleep(r.verdict === "TALK" ? 8000 : 5000);
  await sleep(2000);
  const posts = await chatSince(t).catch(() => []);
  const dm = (await dmEntries()).slice(dmBefore);
  const who = [...posts.map((m) => m.who), ...(dm.length ? ["the DM"] : [])];
  const got = r.verdict === "DM" || toDM ? "dm" : String(r.verdict ?? "none").toLowerCase();
  rows.push({ ...L, verdict: r.verdict ?? "?", why: r.why ?? "?", did: r.did ?? "?", ms: r.ms ?? null, who, got });
  console.log(`\n----- [${L.door}] "${L.line}" -----`);
  console.log(`gate: ${r.verdict ?? "no row"} (${r.why ?? "?"}), ${r.ms ?? "?"} ms; did: ${one(r.did, 160)}`);
  for (const m of posts) console.log(`${m.who}${m.whisper ? " (private)" : ""}: ${one(m.text)}`);
  for (const e of dm) console.log(`the DM: ${one(e.text, 400)}`);
  if (!posts.length && !dm.length) console.log("nobody answered");
}

// ---------- summary ----------
console.log("\n===== summary =====");
for (const r of rows) console.log(`${r.got === r.want ? "as expected" : `expected ${r.want}`.padEnd(11)} | ${r.door.padEnd(5)} | ${r.verdict.padEnd(5)} | ${String(r.ms ?? "-").padStart(5)} ms | ${(r.who.join(", ") || "nobody").padEnd(22)} | ${r.line}`);
for (const r of rows.filter((x) => MUST_REACH_DM.has(x.line))) check(r.who.includes("the DM"), `the DM answered "${r.line}"`, r);
for (const r of rows.filter((x) => /\?$/.test(x.line))) check(r.who.length > 0, `someone answered "${r.line}"`, r);
const ms = rows.map((r) => r.ms).filter((x) => x > 0).sort((a, b) => a - b);
info(`verdict times: ${ms.join(", ") || "none"} ms`);
info(`${rows.filter((r) => r.got === r.want).length} of ${rows.length} lines went where expected; DM turns: ${rows.filter((r) => r.who.includes("the DM")).length}`);
done();
