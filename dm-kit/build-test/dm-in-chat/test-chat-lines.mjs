// Players type to the DM in Foundry's chat, the panel is a strip, the Roll buttons sit on the DM's message: Build 2 of
// issue #25 (2026-11-26), the real test in Foundry for the PC step. Brief: project-files/briefs/dm-in-chat.md ("Build 2"
// and "PC step, Build 2").
//
//   node dm-kit/build-test/dm-in-chat/test-chat-lines.mjs          the code checks: no DM turn, no Claude usage
//   node dm-kit/build-test/dm-in-chat/test-chat-lines.mjs --dm     the same, then two real sandbox DM turns: three lines
//                                                                  typed together, then a /w gm whisper
//   add --player "<login>"   the first player login it logs in headless (default "Dustin (Player)")
//   add --joiner "<login>"   the second player login (default: the owner of the other sandbox copy)
//
// Needs: Foundry up with the Malus world, the hidden "Claude" login (Edge, debug port 9333), nobody but GMs logged in,
// the push taken in, the DM bridge running, and the Gamemaster window reloaded on the push
// (dm-kit/build-test/reload-gm/reload-gm.mjs). It makes a sandbox scene the active one for the run and puts the old
// active scene back at the end, and puts "Play through" back on Foundry's chat, also when the run crashes (the world
// backup Start Malus takes covers these two changes). The players' typed lines are public chat messages that start "Chat test" (no build
// deletes chat); its made-up DM reply is whispered to the test logins and the GMs. It switches "Play through" to the
// old panel and back once, reloading only its own headless player window. Two headless player logins come from
// brand-new Edge profiles, deleted at the end. Prints PASS / FAIL / INFO lines and exits 1 if a check failed.
// Self-contained: dm-kit is a link to the DM's folder, so this file imports nothing from tools/.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const CDP_PORT = 9333, PLAYER_PORT = 9343, FOUNDRY = "http://localhost:30000", BRIDGE = "http://127.0.0.1:30777";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const HERE = path.dirname(fileURLToPath(import.meta.url));
const KIT = path.resolve(HERE, "..", "..");
const LOG = path.join(KIT, "panel", "logs", "bridge.log");
const argv = process.argv.slice(2);
const has = (f) => argv.includes(f);
const opt = (f, d) => (argv.includes(f) && argv[argv.indexOf(f) + 1] ? argv[argv.indexOf(f) + 1] : d);
const PLAYER = opt("--player", "Dustin (Player)");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const RUN = `zzlines-${Date.now().toString(36)}`;

let fails = 0;
const pass = (what) => console.log(`PASS ${what}`);
const fail = (what, got) => { fails++; console.log(`FAIL ${what}${got !== undefined ? `\n     got: ${typeof got === "string" ? got : JSON.stringify(got)}` : ""}`); };
const info = (what) => console.log(`INFO ${what}`);
const check = (ok, what, got) => (ok ? pass(what) : fail(what, got));

// ---------- the browser pages ----------
async function pageOn(port, prefix) {
  try {
    const ps = await (await fetch(`http://127.0.0.1:${port}/json`, { signal: AbortSignal.timeout(4000) })).json();
    return ps.find((p) => p.type === "page" && p.url.startsWith(prefix)) ?? null;
  } catch { return null; }
}
function cdp(page, method, params, timeoutMs = 120000) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    const t = setTimeout(() => { ws.close(); reject(new Error("CDP timeout")); }, timeoutMs);
    ws.onopen = () => ws.send(JSON.stringify({ id: 1, method, params }));
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id !== 1) return;
      clearTimeout(t); ws.close();
      if (m.result?.exceptionDetails) reject(new Error(m.result.exceptionDetails.exception?.description ?? "page error"));
      else resolve(m.result);
    };
    ws.onerror = () => { clearTimeout(t); reject(new Error("CDP connection failed")); };
  });
}
const evaluate = async (page, expression, ms) => (await cdp(page, "Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }, ms))?.result?.value;
const run = (page, fn, arg = null, ms) => evaluate(page, `(${fn.toString()})(${JSON.stringify(arg)})`, ms);
async function click(page) {                               // a real click in the page, as a player's first one
  for (const type of ["mousePressed", "mouseReleased"])
    await cdp(page, "Input.dispatchMouseEvent", { type, x: 640, y: 300, button: "left", clickCount: 1 });
}

async function bridge(p, body) {
  const r = await fetch(BRIDGE + p, body === undefined ? { cache: "no-store", signal: AbortSignal.timeout(8000) }
    : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`${p}: HTTP ${r.status}`);
  return r.json();
}

// ---------- in a page ----------
function env() {
  const copies = game.actors.filter((a) => a.getFlag("world", "tutorialCopy") && a.getFlag("world", "tutorialOf") !== a.id);
  const owners = (a) => game.users.filter((u) => !u.isGM && a.testUserPermission(u, "OWNER")).map((u) => u.name);
  let through = null;
  try { through = game.settings.get("malus-narrator", "playThrough"); } catch { /* not registered: an old module */ }
  return { ready: !!game.ready, gm: game.user.isGM, lines: globalThis.MalusChatLines?.build ?? null, through,
    players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name),
    owners: copies.flatMap(owners), active: game.scenes.active?.id ?? null, activeName: game.scenes.active?.name ?? null };
}
async function toSandbox() {
  const ok = (s) => s.getFlag("world", "tutorial") && !s.getFlag("world", "buildBin") && !s.getFlag("world", "inViewTest");
  const copies = new Set(game.actors.filter((a) => a.getFlag("world", "tutorialCopy")).map((a) => a.id));
  const s = game.scenes.active && ok(game.scenes.active) ? game.scenes.active
    : game.scenes.find((x) => ok(x) && x.tokens.some((t) => copies.has(t.actorId))) ?? game.scenes.find(ok);
  if (!s) return { error: "no sandbox scene" };
  if (!s.active) await s.activate();
  return { id: s.id, name: s.name };
}
async function sceneBack({ id }) {
  const s = game.scenes.get(id);
  if (s && !s.active) { await s.activate(); return `active scene back to "${s.name}"`; }
  return s ? `"${s.name}" is still the active scene` : "the old active scene is gone: left as it is";
}
async function setThrough({ v }) { await game.settings.set("malus-narrator", "playThrough", v); return game.settings.get("malus-narrator", "playThrough"); }
const userIds = ({ names }) => names.map((n) => game.users.getName(n)?.id).filter(Boolean).concat(game.users.filter((u) => u.isGM).map((u) => u.id));
async function post({ e, index, whisper }) { await globalThis.MalusVoice.postEntry(e, index, "tutorial", whisper); return true; }
// in a player's page
function look() {
  const el = document.querySelector("#malus-dm");
  const shown = (q) => { const n = el?.querySelector(q); return !!n && n.offsetParent !== null && getComputedStyle(n).display !== "none"; };
  return { panel: !!el, strip: !!el?.classList.contains("mdm-asstrip"), log: shown(".mdm-log"), input: shown(".mdm-input"),
    rolls: shown(".mdm-rolls"), status: el?.querySelector(".mdm-status")?.textContent ?? null,
    buttons: [...(el?.querySelectorAll("header button, .mdm-stripbar button") ?? [])].map((b) => b.textContent.trim()),
    lines: globalThis.MalusChatLines?.through ?? null, pc: globalThis.MalusOffers?.pc?.() ?? null, mode: canvas?.scene?.getFlag?.("world", "tutorial") ? "tutorial" : "campaign" };
}
const dry = ({ on }) => globalThis.MalusChatLines.dry(on);
const sent = () => globalThis.MalusChatLines.sent;
async function type({ text }) { await ui.chat.processMessage(text); await new Promise((r) => setTimeout(r, 800)); return true; }
async function typeMany({ texts }) { for (const t of texts) await ui.chat.processMessage(t); await new Promise((r) => setTimeout(r, 800)); return true; }
// this login's own chat messages since t (ms)
function mine({ since }) {
  return game.messages.filter((m) => m.timestamp >= since && (m.author?.id ?? m.user?.id) === game.user.id)
    .map((m) => ({ alias: m.speaker?.alias ?? null, actor: m.speaker?.actor ?? null, style: m.style, whisper: m.whisper?.length ?? 0,
      line: m.flags?.world?.malusLine ?? null, text: m.content }));
}
const feed = ({ e }) => globalThis.MalusOffers.feed(e);
// the speech bubbles and foot-of-screen lines this window shows in the next `ms`
async function bubbles({ ms }) {
  const seen = new Set();
  const end = Date.now() + ms;
  while (Date.now() < end) {
    for (const n of document.querySelectorAll(".chat-bubble .bubble-content, #malus-lines div")) seen.add(n.textContent.trim());
    await new Promise((r) => setTimeout(r, 100));
  }
  return [...seen];
}
function chatButtons() {
  return [...document.querySelectorAll(".mdm-chat-preset")].map((d) => ({
    on: d.closest(".chat-message")?.dataset?.messageId ?? null, buttons: [...d.querySelectorAll("button")].map((b) => b.textContent.trim()) }));
}
const messageIdsOf = ({ clip }) => game.messages.filter((m) => m.flags?.world?.malusDM?.clip === clip).sort((a, b) => a.timestamp - b.timestamp).map((m) => m.id);
async function freshPlayer(name, port) {
  if (!fs.existsSync(EDGE)) throw new Error(`no Edge at ${EDGE}`);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "malus-chatlines-test-"));
  const child = spawn(EDGE, ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, "--mute-audio",
    "--window-size=1280,800", "--no-first-run", "--no-default-browser-check", `${FOUNDRY}/join`], { stdio: "ignore", detached: false });
  const close = async () => {
    try {
      const v = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
      const ws = new WebSocket(v.webSocketDebuggerUrl);
      await new Promise((r) => { ws.onopen = () => { ws.send(JSON.stringify({ id: 1, method: "Browser.close" })); setTimeout(r, 1500); }; ws.onerror = r; });
    } catch { /* already gone */ }
    try { child.kill(); } catch {}
    await sleep(2000);
    try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 1000 }); } catch { info(`a profile folder stays in the temp folder: ${dir}`); }
  };
  try {
    let join = null;
    for (let i = 0; i < 60 && !join; i++) { join = await pageOn(port, `${FOUNDRY}/join`); if (!join) await sleep(1000); }
    if (!join) throw new Error("the headless Edge has no join page");
    await sleep(2000);
    const joined = await evaluate(join, `(async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      for (let i = 0; i < 30 && !document.querySelector("select[name=userid], select"); i++) await sleep(500);
      const s = document.querySelector("select[name=userid]") ?? document.querySelector("select");
      if (!s) return "no join form at " + location.pathname;
      const o = [...s.options].find((o) => o.textContent.trim() === ${JSON.stringify(name)});
      if (!o) return "no ${name} on the join form";
      if (o.disabled) return "${name} is already logged in";
      s.value = o.value; s.dispatchEvent(new Event("change", { bubbles: true }));
      await sleep(300);
      (document.querySelector("button[name=join]") ?? document.querySelector('button[type="submit"]')).click();
      return "joining";
    })()`, 30000).catch(() => "");
    if (joined && joined !== "joining") throw new Error(joined);
    let page = null;
    for (let i = 0; i < 60 && !page; i++) { page = await pageOn(port, `${FOUNDRY}/game`); if (!page) await sleep(1000); }
    if (!page) throw new Error(`${name} did not reach /game (a password on that login?)`);
    let ready = false;
    for (let i = 0; i < 90 && !ready; i++) { ready = await evaluate(page, "!!globalThis.game?.ready && !!globalThis.MalusVoice", 5000).catch(() => false); if (!ready) await sleep(1000); }
    if (!ready) throw new Error(`${name} did not reach the game within 90 s`);
    await sleep(4000);
    return { name, page: () => pageOn(port, `${FOUNDRY}/game`), close };
  } catch (e) { await close(); throw e; }
}
async function login(name, port) {
  try { return await freshPlayer(name, port); } catch (e) { fail(`log in ${name} headless`, String(e.message ?? e)); return null; }
}

// ---------- the run ----------
const STYLE = { OOC: 1, IC: 2, EMOTE: 3 };
async function gmPage({ reload = true } = {}) {
  let page = await pageOn(CDP_PORT, `${FOUNDRY}/game`);
  if (!page) return null;
  if (reload) await cdp(page, "Page.reload", { ignoreCache: true });
  for (let i = 0; i < 45; i++) {
    await sleep(1000);
    page = await pageOn(CDP_PORT, `${FOUNDRY}/game`);
    if (!page) continue;
    try { const e = await run(page, env); if (e.ready && e.lines) return { page, e }; } catch { /* loading */ }
  }
  return { page, e: page ? await run(page, env).catch(() => ({})) : {} };
}
let g = await gmPage();
if (!g?.page) { console.log("FAIL the hidden Claude login is not in the world (Edge on port 9333)"); process.exit(1); }
let { page, e } = g;
check(e.ready && e.gm && /^dm-in-chat B2/.test(e.lines ?? ""), "the Claude login is a GM in the world with chat-lines.js loaded", e);
check(e.through === "chat", `the setting "Play through" is Foundry's chat`, e.through);
if (e.players?.length) { console.log(`FAIL players are logged in (${e.players.join(", ")}): the PC step waits until they leave`); process.exit(1); }
const scene = await run(page, toSandbox);
if (scene?.error) { console.log(`FAIL ${scene.error}`); process.exit(1); }
info(`the sandbox scene "${scene.name}" is the active one for the run`);

let p1 = null, p2 = null, switched = false;
const JOINER = opt("--joiner", e.owners?.find((n) => n !== PLAYER) ?? null);
const finish = async () => {   // the normal end and a crash alike: the setting, the scene, the headless windows
  if (switched) { try { info(`"Play through" put back on ${await run(page, setThrough, { v: "chat" })}`); } catch (err) { fail(`put "Play through" back on Foundry's chat`, String(err)); } }
  for (const p of [p2, p1]) { try { if (p) await p.close(); } catch { /* already gone */ } }
  try { info(await run(page, sceneBack, { id: e.active })); } catch (err) { fail("put the old active scene back", String(err)); }
  info(`the players' typed lines are public chat messages starting "Chat test"; the made-up reply is whispered (no build deletes chat)`);
  console.log(fails ? `${fails} check${fails === 1 ? "" : "s"} FAILED` : "All checks passed.");
  process.exit(fails ? 1 : 0);
};
try {
p1 = await login(PLAYER, PLAYER_PORT);
p2 = JOINER ? await login(JOINER, PLAYER_PORT + 1) : null;
if (!JOINER) info("no second player login owns a sandbox copy: the second-player checks are skipped (--joiner \"<login>\")");
if (!p1) { console.log("FAIL no player login: stopping"); await finish(); }
let pg1 = await p1.page();
const pg2 = p2 ? await p2.page() : null;
await click(pg1);
if (pg2) await click(pg2);
await sleep(1500);

// 1. the strip
const l1 = await run(pg1, look);
check(l1.strip && !l1.log && !l1.input && !l1.rolls, `1. ${PLAYER}: the panel is a strip (no log, no typing box, no roll row)`, l1);
check(["New session", "Hush", "Replay", "Map"].every((b) => l1.buttons.includes(b)) && !!l1.status,
  "1. the strip has the busy line, New session, Hush, Replay and Map", l1);
check(l1.mode === "tutorial" && !!l1.pc, `1. ${PLAYER} is on the sandbox scene and plays ${l1.pc}`, l1);
const first = String(l1.pc ?? "").replace(/\s*\(Tutorial\)$/, "").split(/\s+/)[0];

// 2. a plain line and /me, dry: posted under the character, and the line the DM would get (no turn)
await run(pg1, dry, { on: true });
let t = Date.now();
const [, seen2] = await Promise.all([run(pg1, type, { text: "Chat test: I check the door." }), run(pg1, bubbles, { ms: 2500 }, 10000)]);
await run(pg1, type, { text: "/me Chat test: spits on the floor" });
const m2 = await run(pg1, mine, { since: t });
const s2 = await run(pg1, sent);
check(m2.length === 2 && m2.every((m) => m.line && m.actor && m.whisper === 0) && m2[0].style === STYLE.IC && m2[1].style === STYLE.EMOTE,
  "2. a plain line and a /me are posted under the character (in character, an emote), marked as the character's line", m2);
check(s2[0]?.line === `[As ${l1.pc.replace(/\s*\(Tutorial\)$/, "")}, played by ${PLAYER}] Chat test: I check the door.` && s2[0]?.mode === "tutorial",
  "2. the DM would get the plain line as [As <PC>, played by <player>] ...", s2);
check(s2[1]?.line?.endsWith(`] ${first} Chat test: spits on the floor`), "2. the DM would get the /me as an action with the character's name", s2[1]);
check(seen2.some((x) => /Chat test: I check the door/.test(x)), "2. the line shows as a speech bubble over the token (or a line at the foot of the screen)", seen2);

// 3. (brackets) is table talk: posted out of character, and the chatter costs no turn
const before3 = (await bridge("/state?since=999999&mode=tutorial")).count;
t = Date.now();
await run(pg1, type, { text: "(Chat test, brb)" });
await run(pg1, type, { text: "/ooc Chat test, back in a sec" });
await sleep(9000);
const m3 = await run(pg1, mine, { since: t });
const st3 = await bridge(`/state?since=${before3}&mode=tutorial`);
check(m3.length === 2 && m3.every((m) => m.style === STYLE.OOC && !m.line), "3. a line in brackets and an /ooc line are posted out of character", m3);
check(!(await run(pg1, sent)).some((x) => /brb/.test(x.line)), "3. it never goes to the DM as the character");
// whether table talk costs a turn is the gatekeeper's call (gate.py), not this build's: it holds chatter, but sends the
// first line of a player the DM's last reply asked by name. What this build owes: it goes as table talk, never as the PC.
const talk3 = st3.history.filter((x) => x.role === "player" && /Chat test/.test(x.text ?? ""));
check(talk3.every((x) => /^\[OOC chat\]/.test(x.text ?? "")), "3. what of it reached the DM came as table talk ([OOC chat]), never as the character",
  st3.history.map((x) => [x.role, String(x.text ?? "").slice(0, 60)]));
info(st3.history.some((x) => x.role === "dm") ? `3. the gatekeeper sent ${talk3.length} of the two lines to the DM (it answered on a > (OOC) line)`
  : "3. the gatekeeper held both lines: no DM turn");
await run(pg1, dry, { on: false });

// 4. the Roll button is on the DM's newest chat message, for the player it names
const reply = { role: "dm", clip: `${RUN}-r1`, t: Date.now() / 1000, voiced: [],
  text: `Chat test. The guard squints at you.\n> Test for ${first}: Perception, Challenging`,
  beats: [{ speaker: null, text: "Chat test. The guard squints at you.", say: "", para: 0, rules: `Test for ${first}: Perception, Challenging` }] };
const whisper = await run(page, userIds, { names: [PLAYER, JOINER].filter(Boolean) });
await run(page, post, { e: reply, index: 9101, whisper });
await sleep(2500);
await run(pg1, feed, { e: reply });
if (pg2) await run(pg2, feed, { e: reply });
await sleep(800);
const ids = await run(pg1, messageIdsOf, { clip: reply.clip });
const b1 = await run(pg1, chatButtons);
check(b1.length >= 1 && b1.every((x) => x.on === ids[ids.length - 1]) && b1[0].buttons.some((x) => /^Roll Perception/.test(x)),
  `4. ${PLAYER} has the gold "Roll Perception" button on the DM's newest chat message`, { b1, ids });
if (pg2) {
  const b2 = await run(pg2, chatButtons);
  check(!b2.some((x) => x.buttons.some((y) => /Perception/.test(y))), `4. ${JOINER} has no button for a test named for ${first}`, b2);
}

// 5. the way back: "Play through: the old panel" brings the panel back, and chat is table talk again
switched = true;
check((await run(page, setThrough, { v: "panel" })) === "panel", "5. the setting switched to the old panel");
await cdp(pg1, "Page.reload", { ignoreCache: true });
await sleep(4000);
for (let i = 0; i < 60; i++) { pg1 = await p1.page(); if (pg1 && (await evaluate(pg1, "!!globalThis.game?.ready && !!globalThis.MalusChatLines", 5000).catch(() => false))) break; await sleep(1000); }
await sleep(3000);
const l5 = await run(pg1, look);
check(!l5.strip && l5.log && l5.input && l5.lines === "panel", `5. ${PLAYER}: the old panel is back (log and typing box)`, l5);
t = Date.now();
await run(pg1, type, { text: "Chat test: old panel, plain chat" });
const m5 = await run(pg1, mine, { since: t });
check(m5.length === 1 && !m5[0].line, "5. a plain chat line is table talk again, not the character's line", m5);
check((await run(page, setThrough, { v: "chat" })) === "chat", "5. the setting is back on Foundry's chat");
switched = false;
await cdp(pg1, "Page.reload", { ignoreCache: true });
await sleep(4000);
for (let i = 0; i < 60; i++) { pg1 = await p1.page(); if (pg1 && (await evaluate(pg1, "!!globalThis.game?.ready && !!globalThis.MalusChatLines", 5000).catch(() => false))) break; await sleep(1000); }
await sleep(3000);
check((await run(pg1, look)).strip, `5. ${PLAYER} is back on the strip`);

// 6. --dm: three lines typed together make one turn; a /w gm whisper makes its own
if (has("--dm")) {
  await click(pg1);
  const before = (await bridge("/state?since=999999&mode=tutorial")).count;
  // the two players at once, the first with a line and a /me back to back: the hold lets go as soon as everyone has a
  // line in (gather.py), so the /me must not lag behind
  await Promise.all([
    run(pg1, typeMany, { texts: ["Chat test: I warm my hands at the fire.", "/me Chat test: looks at the door"] }),
    pg2 ? run(pg2, type, { text: "Chat test: I ask the innkeeper for a room." }) : Promise.resolve(),
  ]);
  let busyLine = null;
  for (let i = 0; i < 20 && !busyLine; i++) { const s = (await run(pg1, look)).status ?? ""; if (/^The DM is /.test(s)) busyLine = s; else await sleep(500); }
  check(!!busyLine, "6. the strip shows the busy line while the DM works", busyLine);
  let st = null;
  for (let i = 0; i < 150; i++) { await sleep(2000); st = await bridge(`/state?since=${before}&mode=tutorial`); if (!st.busy && st.history.some((x) => x.role === "dm")) break; }
  const h = st?.history ?? [];
  const firstDm = h.findIndex((x) => x.role === "dm");
  const lines = h.slice(0, firstDm < 0 ? h.length : firstDm).filter((x) => x.role === "player" && /\[As [^\]]+\] .*Chat test/.test(x.text ?? ""));
  check(lines.length === (pg2 ? 3 : 2), `6. the typed lines reached the sandbox DM as [As <PC>, played by <player>] ...`, h.map((x) => [x.role, String(x.text ?? "").slice(0, 90)]));
  // a reply that calls a tool goes out in two parts, the early beat and the rest ("follows"): one turn all the same
  check(firstDm >= 0 && h.filter((x) => x.role === "dm" && !x.follows).length === 1, "6. they made one DM turn, answered in one reply",
    h.map((x) => x.role + (x.follows ? " (follows)" : "")));
  try { const log = fs.readFileSync(LOG, "utf8").slice(-20000); info(`bridge.log, the turn's lines: ${log.split("\n").filter((l) => /gather|together|player turn|early beat|starting/.test(l)).slice(-10).map((l) => l.slice(0, 160)).join(" | ")}`); } catch { info("no bridge.log to read"); }
  // a whisper typed in Foundry's chat is a Foundry whisper to the GMs (whispers.js forwards it); it stays out of the
  // conversation's history, and the DM's answer is a private note back: bridge.log and that note are the evidence
  const before6 = (await bridge("/state?since=999999&mode=tutorial")).count;
  const logAt = (() => { try { return fs.statSync(LOG).size; } catch { return 0; } })();
  await run(pg1, type, { text: "/w gm Chat test: a private word. Is the innkeeper armed?" });
  const private6 = (x) => x.role === "dm" || (x.role === "note" && /private note/.test(x.text ?? ""));
  let sw = null;
  for (let i = 0; i < 150; i++) { await sleep(2000); sw = await bridge(`/state?since=${before6}&mode=tutorial`); if (!sw.busy && sw.history.some(private6)) break; }
  const hw = sw?.history ?? [];
  let logW = "";
  try { const b = fs.readFileSync(LOG); logW = b.subarray(Math.min(logAt, b.length)).toString("utf8"); } catch { /* no log */ }
  check(new RegExp(`whisper to the DM from ${PLAYER.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(logW),
    "6. the /w gm whisper reached the DM as a private whisper", logW.split("\n").filter((l) => /whisper/.test(l)).slice(-4));
  check(!hw.some((x) => x.role === "player" && !x.private && /a private word/.test(x.text ?? "")), "6. it never went to the table's conversation in the open",
    hw.map((x) => [x.role, !!x.private]));
  check(hw.some(private6), "6. the DM answered it with a turn of its own", hw.map((x) => [x.role, String(x.text ?? "").slice(0, 60)]));
}
} catch (err) {
  fail("the run stopped on an error", String(err?.stack ?? err));
} finally {
  await finish();
}
