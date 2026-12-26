// The DM speaks in Foundry's chat and each listener plays the voice, Build 1 of issue #25 (2026-11-26): the real test
// in Foundry, for the PC step. Brief: project-files/briefs/dm-in-chat.md ("Build 1" and "PC step, Build 1").
//
//   node dm-kit/build-test/dm-in-chat/test-chat-voice.mjs              the code checks: no DM turn, no Claude usage
//   node dm-kit/build-test/dm-in-chat/test-chat-voice.mjs --dm         the same, then one real sandbox DM turn
//   add --player "<login>"   the first player login it logs in headless (default "Dustin (Player)")
//   add --joiner "<login>"   the second player login (default: the owner of the other sandbox copy)
//
// Needs: Foundry up with the Malus world, the hidden "Claude" login (Edge, debug port 9333), nobody but GMs logged in,
// the push taken in (the test reloads the Claude login itself), the DM bridge restarted on the push
// (dm-kit/build-test/resume-rule/restart-bridge.mjs) and, with the Gamemaster window open, that window reloaded on the
// push (dm-kit/build-test/reload-gm/reload-gm.mjs). Its made-up replies are whispered to the test's own logins and the
// GMs, so no other player's chat holds them (no build deletes chat: they stay in those logins' scrollback, each marked
// "Chat test"). Their voice clips are rendered first with voice.py (Data\malus-narrator\zzchat-*.mp3, pruned with the
// others). It logs the two players in from brand-new headless Edge profiles (deleted at the end) and clicks once in
// each, as a player would, so their sound is let out. Prints PASS / FAIL / INFO lines and exits 1 if a check failed.
// Self-contained: dm-kit is a link to the DM's folder, so this file imports nothing from tools/.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const CDP_PORT = 9333, PLAYER_PORT = 9341, FOUNDRY = "http://localhost:30000", BRIDGE = "http://127.0.0.1:30777";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const HERE = path.dirname(fileURLToPath(import.meta.url));
const KIT = path.resolve(HERE, "..", "..");
const VOICE_PY = path.join(KIT, "voice", "voice.py");
// The bridge's own Python: it has the voice's packages, which another Python on the PC may lack.
const PY = (() => { try { return JSON.parse(fs.readFileSync(path.join(KIT, "panel", "check-config.json"), "utf8")).python; } catch { return null; } })() ?? "python";
const CLIPS = path.join(process.env.LOCALAPPDATA ?? "", "FoundryVTT", "Data", "malus-narrator");
const argv = process.argv.slice(2);
const has = (f) => argv.includes(f);
const opt = (f, d) => (argv.includes(f) && argv[argv.indexOf(f) + 1] ? argv[argv.indexOf(f) + 1] : d);
const PLAYER = opt("--player", "Dustin (Player)");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const RUN = `zzchat-${Date.now().toString(36)}`;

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

// ---------- the voice clips the made-up replies name ----------
// each reply: [{speaker?, text, say?, para, rules?}], its clip <RUN>-<n>, the beat clips <clip>-b<i>
const REPLIES = {
  r1: [{ text: "Chat test. The bell tolls once.", para: 0 }, { text: "Rain runs off the slates.", para: 0 },
    { speaker: "Otto", text: "\"Who goes there?\"", say: "{Otto/m} \"Who goes there?\"", para: 1 },
    { text: "A dog barks.", para: 1, rules: "Test for Gundrik: Perception, Challenging\nCombat: start Bandit\nTable: huddle" }],
  r2: [{ text: "Chat test. One.", para: 0 }], r3: [{ text: "Chat test. Two.", para: 0 }], r4: [{ text: "Chat test. Three.", para: 0 }],
  r5: [{ text: "Chat test. A long one begins here, slowly.", para: 0 }, { text: "It goes on and on.", para: 1 }, { text: "And on.", para: 2 }],
  r6: [{ text: "Chat test. The newest.", para: 0 }],
  r7: [{ text: "Chat test. For both of you.", para: 0 }, { text: "Still going.", para: 1 }, { text: "Nearly done.", para: 2 }],
  r8: [{ text: "Chat test. Old news.", para: 0 }],
  wh: [{ text: "Chat test. A private word.", para: 0 }],
};
const clipOf = (k) => `${RUN}-${k}`;
const entry = (k) => ({ role: "dm", clip: clipOf(k), t: Date.now() / 1000, beats: REPLIES[k].map((b) => ({ speaker: null, say: b.text, ...b })),
  voiced: REPLIES[k].map((_, i) => i) });
const srcs = (k) => REPLIES[k].map((_, i) => `malus-narrator/${clipOf(k)}-b${i}.mp3`);

async function renderClips() {
  const job = path.join(os.tmpdir(), `${RUN}-job.json`);
  fs.writeFileSync(job, JSON.stringify(Object.keys(REPLIES).flatMap((k) => REPLIES[k].map((b, i) => ({ clip: `${clipOf(k)}-b${i}`, say: b.say ?? b.text })))));
  await new Promise((res) => { const p = spawn(PY, [VOICE_PY, "--render-beats", job], { cwd: path.dirname(VOICE_PY), stdio: "ignore" }); p.on("exit", res); p.on("error", res); });
  const all = Object.keys(REPLIES).flatMap((k) => REPLIES[k].map((_, i) => `${clipOf(k)}-b${i}.mp3`));
  const made = all.filter((f) => fs.existsSync(path.join(CLIPS, f)));
  return { all: all.length, made: made.length };
}

// ---------- in a page ----------
function env() {
  const copies = game.actors.filter((a) => a.getFlag("world", "tutorialCopy") && a.getFlag("world", "tutorialOf") !== a.id);
  const owners = (a) => game.users.filter((u) => !u.isGM && a.testUserPermission(u, "OWNER")).map((u) => u.name);
  return { ready: !!game.ready, gm: game.user.isGM, self: game.user.name, voice: globalThis.MalusVoice?.build ?? null,
    players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name),
    tableGM: game.users.find((u) => u.active && u.isGM && u.name !== "Claude")?.name ?? "Claude",
    owners: copies.flatMap(owners) };
}
const userIds = ({ names }) => names.map((n) => game.users.getName(n)?.id).filter(Boolean).concat(game.users.filter((u) => u.isGM).map((u) => u.id));
async function post({ e, index, whisper }) { await globalThis.MalusVoice.postEntry(e, index, "tutorial", whisper); return true; }
function sendWhisperVoice({ to, id, clips }) { game.socket.emit("module.malus-narrator", { whisperVoice: true, to, id, clips, t: Date.now() }); return true; }
async function sounds() { globalThis.MalusVoice.ask(); await new Promise((r) => setTimeout(r, 1500)); return globalThis.MalusVoice.sounds(); }
// in a player's page: the chat messages of one made-up reply, as this login got them
function got({ clip }) {
  return game.messages.filter((m) => m.flags?.world?.malusDM?.clip === clip).map((m) => ({ alias: m.speaker?.alias, part: m.flags.world.malusDM.part,
    html: m.content, t: m.timestamp, clips: m.flags.world.malusDM.clips }));
}
// record what this login plays for `ms`: each clip once, in order
async function listen({ ms }) {
  const seen = [];
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const p = globalThis.MalusVoice.status().playing;
    if (p && seen[seen.length - 1] !== p) seen.push(p);
    await new Promise((r) => setTimeout(r, 120));
  }
  return seen;
}
function voiceDo({ what }) { globalThis.MalusVoice[what](); return globalThis.MalusVoice.status(); }
const status = () => globalThis.MalusVoice.status();
const banner = () => ({ banner: !!document.querySelector("#malus-sound-banner"), locked: !!game.audio?.locked, bar: !!document.querySelector("#malus-voicebar") });
function pressPlay({ clip }) {
  const m = game.messages.find((x) => x.flags?.world?.malusDM?.clip === clip);
  const a = m && document.querySelector(`.chat-message[data-message-id="${m.id}"] .mdm-hear`);
  if (!a) return "no play button";
  a.click();
  return "pressed";
}
async function sayFromPanel({ text }) {   // the old panel's box, else Foundry's chat (Build 2 plays through chat)
  const ta = document.querySelector("#malus-dm .mdm-input textarea"), go = document.querySelector("#malus-dm .mdm-send");
  if (ta && go && ta.offsetParent) { ta.value = text; go.click(); return "sent"; }
  if (!ui.chat?.processMessage) return "no Talk to the DM panel and no chat";
  await ui.chat.processMessage(text);
  return "sent";
}

async function freshPlayer(name, port) {
  if (!fs.existsSync(EDGE)) throw new Error(`no Edge at ${EDGE}`);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "malus-chatvoice-test-"));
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
let page = await pageOn(CDP_PORT, `${FOUNDRY}/game`);
if (!page) { console.log("FAIL the hidden Claude login is not in the world (Edge on port 9333)"); process.exit(1); }
await cdp(page, "Page.reload", { ignoreCache: true });
let e = {};
for (let i = 0; i < 45; i++) {
  await sleep(1000);
  page = await pageOn(CDP_PORT, `${FOUNDRY}/game`);
  if (!page) continue;
  try { e = await run(page, env); if (e.ready && e.voice) break; } catch { /* loading */ }
}
check(e.ready && e.gm && /^dm-in-chat B1/.test(e.voice ?? ""), "the Claude login is a GM in the world with chat-story.js loaded", e);
if (e.players?.length) { console.log(`FAIL players are logged in (${e.players.join(", ")}): the PC step waits until they leave`); process.exit(1); }
info(`table GM: ${e.tableGM}`);

// the bridge: GET /events is there and the old voice routes are gone
try {
  const r = await fetch(BRIDGE + "/events", { signal: AbortSignal.timeout(4000) });
  check(r.ok && /event-stream/.test(r.headers.get("content-type") ?? ""), "the bridge serves GET /events", r.status);
  r.body?.cancel?.().catch(() => {});
} catch (err) { fail("the bridge serves GET /events", String(err)); }
try { const r = await fetch(BRIDGE + "/play-beat", { method: "POST", body: "{}", signal: AbortSignal.timeout(4000) }); check(r.status === 404, "the bridge's /play-beat is gone", r.status); }
catch (err) { fail("the bridge's /play-beat is gone", String(err)); }

const clips = await renderClips();
check(clips.made === clips.all, `voice.py rendered the test's ${clips.all} clips`, clips);

const p1 = await login(PLAYER, PLAYER_PORT);
const JOINER = opt("--joiner", e.owners?.find((n) => n !== PLAYER) ?? null);
const p2 = JOINER ? await login(JOINER, PLAYER_PORT + 1) : null;
if (!JOINER) info("no second player login owns a sandbox copy: the two-login checks are skipped (--joiner \"<login>\")");
if (!p1) { console.log("FAIL no player login: stopping"); process.exit(1); }
const pg1 = await p1.page();
const whisper = await run(page, userIds, { names: [PLAYER, JOINER].filter(Boolean) });

// 1. a fresh window: the banner, and Check Malus is told
let b1 = await run(pg1, banner);
check(b1.locked && b1.banner && b1.bar, `1. ${PLAYER}: a fresh window shows "Click anywhere to hear the DM" and the voice bar`, b1);
let snd = await run(page, sounds, null, 10000);
check(snd.some((s) => s.name === PLAYER && s.locked === true), `1. the GM window is told ${PLAYER}'s sound waits for a click`, snd);
await click(pg1);
await sleep(1500);
b1 = await run(pg1, banner);
check(!b1.locked && !b1.banner, `1. after one click ${PLAYER}'s sound is on and the banner is gone`, b1);
snd = await run(page, sounds, null, 10000);
check(snd.some((s) => s.name === PLAYER && s.locked === false), "1. the GM window is told it is on now", snd);
const gmRow = snd.find((s) => s.name === e.tableGM);
if (e.tableGM !== "Claude") check(gmRow?.quiet === true, `1. with ${PLAYER} on, the ${e.tableGM} window stays quiet (the voice is heard once)`, gmRow);

// 2. a reply becomes chat messages within 2 s, the NPC line under the NPC's name; each login plays it whole, in order
const t0 = Date.now();
await run(page, post, { e: entry("r1"), index: 9001, whisper });
let m1 = [];
for (let i = 0; i < 20 && m1.length < 3; i++) { await sleep(100); m1 = await run(pg1, got, { clip: clipOf("r1") }); }
check(m1.length === 3 && Date.now() - t0 < 2000 + 600, `2. the reply reached ${PLAYER}'s chat as 3 messages within 2 s`, { n: m1.length, ms: Date.now() - t0 });
check(m1.map((m) => m.alias).join("|") === "The DM (Sandbox)|Otto|The DM (Sandbox)", "2. narration from The DM (Sandbox), the NPC line under its name", m1.map((m) => m.alias));
check(/Test for Gundrik/.test(m1[2]?.html ?? "") && !/Combat:|Table:/.test(m1.map((m) => m.html).join("")), "2. the test line sits small under its paragraph; machine lines are not shown", m1.map((m) => m.html));
const heard1 = await run(pg1, listen, { ms: 14000 }, 30000);
check(JSON.stringify(heard1) === JSON.stringify(srcs("r1")), `2. ${PLAYER} heard the whole reply, in order, with no click`, heard1);

// 3. three quick replies are read in order
for (const [i, k] of ["r2", "r3", "r4"].entries()) await run(page, post, { e: entry(k), index: 9002 + i, whisper });
const heard3 = await run(pg1, listen, { ms: 9000 }, 30000);
check(JSON.stringify(heard3) === JSON.stringify([...srcs("r2"), ...srcs("r3"), ...srcs("r4")]), "3. three quick replies are read in order", heard3);

// 4. Skip jumps to the newest
await run(page, post, { e: entry("r5"), index: 9005, whisper });
await run(page, post, { e: entry("r6"), index: 9006, whisper });
await sleep(700);
await run(pg1, voiceDo, { what: "skip" });
const heard4 = await run(pg1, listen, { ms: 5000 }, 30000);
check(heard4[0] === srcs("r6")[0] && !heard4.some((s) => srcs("r5").slice(1).includes(s)), "4. Skip jumps that login to the newest reply", heard4);

if (p2) {
  const pg2 = await p2.page();
  // 5. a reply posted while the second login's sound waits is not played late after the click
  check((await run(pg2, banner)).banner, `5. ${JOINER}: the banner shows`);
  await run(page, post, { e: entry("r8"), index: 9008, whisper });
  await sleep(22000);
  await click(pg2);
  const heard5 = await run(pg2, listen, { ms: 4000 }, 30000);
  check(!heard5.some((s) => srcs("r8").includes(s)), `5. after the click ${JOINER} plays nothing more than 20 s old`, heard5);
  // 6. Hush on one login leaves the other playing
  await run(page, post, { e: entry("r7"), index: 9007, whisper });
  await sleep(700);
  await run(pg1, voiceDo, { what: "hush" });
  const [h1, h2] = await Promise.all([run(pg1, listen, { ms: 6000 }, 30000), run(pg2, listen, { ms: 6000 }, 30000)]);
  check(!h1.some((s) => srcs("r7").slice(1).includes(s)) && srcs("r7").slice(1).every((s) => h2.includes(s)),
    `6. Hush on ${PLAYER} stops theirs; ${JOINER} hears the reply to its end`, { [PLAYER]: h1, [JOINER]: h2 });
  // 7. the play button plays on that login only
  const pressed = await run(pg1, pressPlay, { clip: clipOf("r2") });
  const [a1, a2] = await Promise.all([run(pg1, listen, { ms: 3500 }, 30000), run(pg2, listen, { ms: 3500 }, 30000)]);
  check(pressed === "pressed" && a1.includes(srcs("r2")[0]) && !a2.includes(srcs("r2")[0]), `7. the play button plays on ${PLAYER}'s computer only`, { pressed, a1, a2 });
  // 8. a whisper's clip plays only for its player
  const to = await run(pg1, () => game.user.id);
  await run(page, sendWhisperVoice, { to, id: `${RUN}-wh`, clips: srcs("wh") });
  const [w1, w2] = await Promise.all([run(pg1, listen, { ms: 3500 }, 30000), run(pg2, listen, { ms: 3500 }, 30000)]);
  check(w1.includes(srcs("wh")[0]) && !w2.includes(srcs("wh")[0]), `8. a whisper's voice plays for ${PLAYER} alone`, { w1, w2 });
}

// 9. --dm: one real sandbox turn, typed in the player's panel; the reply reaches the chat within 2 s of the history
if (has("--dm")) {
  const before = (await bridge("/state?since=999999&mode=tutorial")).count;
  check((await run(pg1, sayFromPanel, { text: "I look around the room. What do I see?" })) === "sent", "9. a line sent from the player's panel or chat");
  let st = null;
  for (let i = 0; i < 150; i++) { await sleep(2000); st = await bridge(`/state?since=${before}&mode=tutorial`); if (!st.busy && st.history.some((x) => x.role === "dm")) break; }
  const reply = st?.history.find((x) => x.role === "dm");
  check(!!reply, "9. the sandbox DM answered", st?.history?.map((x) => x.role));
  if (reply) {
    let m = [];
    for (let i = 0; i < 30 && !m.length; i++) { await sleep(200); m = await run(pg1, got, { clip: reply.clip }); }
    const lag = m.length ? m[0].t - reply.t * 1000 : null;
    check(m.length && lag < 2000, `9. the DM's reply was in ${PLAYER}'s chat ${lag} ms after the bridge had it`, { n: m.length, lag });
    info(`9. the reply: ${reply.text}`);
    const heard = await run(pg1, listen, { ms: 20000 }, 40000);
    check(heard.length && heard.every((s) => s.includes(reply.clip)), `9. ${PLAYER} heard it`, heard);
  }
}

if (p2) await p2.close();
await p1.close();
info(`the test's chat messages are whispers to the test logins and the GMs, marked "Chat test" (no build deletes chat)`);
console.log(fails ? `${fails} check${fails === 1 ? "" : "s"} FAILED` : "All checks passed.");
process.exit(fails ? 1 : 0);
