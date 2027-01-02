// Practice nights: the windows (practice players, issue #100 Build 1; brief project-files/briefs/practice-players.md,
// sections 2, 3 and 6). The bridge starts this when the "Practice night" button or macro is pressed
// (POST /practice {start: true}); it runs with this folder as its working folder and logs to
// panel\logs\practice\windows.log. Everything in Foundry happens here; everything a model does happens in the bridge
// (panel\practice.py: the plan, each stand-in's turn, the checks, the judge, the report).
//
//   node windows.mjs [--only owed-fight,melee] [--cap 30]
//
// A night: the checks before the first run (nobody in but the game's owner, the hidden Claude login in, the practice
// logins exist), a note of the table's scene and each campaign PC, the table on the sandbox hub, the sound off in every
// window with a person's speakers (a Gamemaster's, the owner's seat; who.mjs). No Gamemaster window is needed: the
// hidden login is the table then (#135, #168) and carries the stand-ins' lines. Then run after run: a sandbox reset, each stand-in's practice login given its PC's
// sandbox copy, one headless Edge window per stand-in logged in as that login, the first stand-in saying the test
// card's line, then each stand-in's turns at its own pace until the bridge ends the run. After the last run (or a
// stop: the cap, 07:00, a real login, the button): the sandbox reset, the logins' copies taken back and the windows
// shut, the table back on its scene, the campaign PCs compared, the sound back, the report.
//
// A tutorial run (Build 4: kind "tutorial") plays the guided tutorial instead of a test card line: the tutorial
// started (it resets the sandbox to its own start set), each stand-in's login given the ready-made character the bridge
// drew for it (Sandbox setup tutorial claim), and at the run's end the tutorial ended with no journal page (its report is
// the night's). A night never starts while a tutorial runs: that may be a real table's.
//
// Self-contained on purpose: dm-kit is a link to the live folder on the PC, so nothing here imports from tools\.
// The practice logins' password is read from J:\Malus\MalusPractice\logins.json (made by
// tools\practice-logins.mjs) and never printed.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { FIGHT, turnCame, bannerNote } from "./banner.mjs";
import { goesOn, handsNow, hurried } from "./pace.mjs";
import { kitFn, diceFn, diceUsedFn } from "./kit.mjs";
import { notNow, notYet, foreign, soundWindows } from "./who.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));    // dm-kit\practice, whatever the working folder
const PANEL = path.join(HERE, "..", "panel");
const BRIDGE = "http://127.0.0.1:30777";
const FOUNDRY = "http://localhost:30000";
const CLAUDE_PORT = 9333;
const FIRST_PORT = 9351;
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const BUILD = "practice 2027-01-02 a fight out of an open round counter is seen (#235), a second strike's button is its striker's (#204), the owner's seat (#168), an empty pistol's reload test, what a run leaves open is let go (#204), a stopped second attack is said so (#200)";   // practice-engine.js BUILD: the hidden login must run this
// The logins file lives in J:\Malus\MalusPractice (off C: since 2026-12-25), not under AppData: the Claude desktop app is a packaged app,
// and Windows hands its processes a private copy of AppData, so a file made from inside the app is unseen by a bridge
// started outside it (PC step pass 6). Older copies are still found: the plain AppData one, then the app's own.
const LOGINS_HOME = "J:\\Malus\\MalusPractice\\logins.json";
function loginsFile() {
  const local = process.env.LOCALAPPDATA ?? path.join(os.homedir(), "AppData", "Local");
  const seen = [LOGINS_HOME, path.join(os.homedir(), "MalusPractice", "logins.json"), path.join(local, "MalusPractice", "logins.json")];
  try { for (const p of fs.readdirSync(path.join(local, "Packages")).filter((d) => /^Claude_/i.test(d)))
    seen.push(path.join(local, "Packages", p, "LocalCache", "Local", "MalusPractice", "logins.json")); } catch {}
  return seen.find((f) => fs.existsSync(f)) ?? LOGINS_HOME;
}
const LOGINS = loginsFile();
const POLL_MS = 2500, TICK_MS = 5000, IDLE_S = 120;

const argv = process.argv.slice(2);
const arg = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
const ONLY = (arg("--only") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
const CAP = Number(arg("--cap")) || null;
const SEED = arg("--seed") != null ? Number(arg("--seed")) : null;     // the first run's cast (the PC step's way)
// the PC step's made-up owners of the copies' real PCs, as JSON: {"<copy's name>": {"players": ["<login>"], "gm": false}}
let OWNERS = null;
try { OWNERS = arg("--owners") ? JSON.parse(arg("--owners")) : null; } catch { OWNERS = null; }

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const stamp = () => new Date().toISOString().slice(11, 19);
const log = (s) => console.log(`${stamp()} ${s}`);
const J = JSON.stringify;

// ---------- the bridge and the browsers ----------
async function bridge(body, route = "/practice") {
  const r = await fetch(`${BRIDGE}${route}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: J(body) });
  return r.json();
}

async function pages(port) {
  return (await fetch(`http://127.0.0.1:${port}/json`, { signal: AbortSignal.timeout(4000) })).json();
}
async function pageAt(port, prefix, tries = 60) {
  for (let i = 0; i < tries; i++) {
    try { const p = (await pages(port)).find((x) => x.type === "page" && x.url.startsWith(prefix)); if (p) return p; } catch {}
    await sleep(1000);
  }
  return null;
}
function evaluate(page, expression, timeoutMs = 30000) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    const t = setTimeout(() => { try { ws.close(); } catch {} reject(new Error("CDP timeout")); }, timeoutMs);
    ws.onopen = () => ws.send(J({ id: 1, method: "Runtime.evaluate", params: { expression, returnByValue: true, awaitPromise: true } }));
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

// the hidden Claude login's game page (found again each time: a reload makes a new one)
let claudePage = null;
async function claude(expr, ms = 30000) {
  if (!claudePage) claudePage = await pageAt(CLAUDE_PORT, `${FOUNDRY}/game`, 3);
  if (!claudePage) throw new Error("the hidden Claude login is not in the world");
  try { return await evaluate(claudePage, expr, ms); }
  catch (e) { claudePage = null; throw e; }
}
// run a function in the hidden login's page: fn is written out with its arguments as JSON
const inClaude = (fn, ...args) => claude(`(${fn})(...${J(args)})`);

// The hidden login logged in again as Start Malus does (panel\claude-login.mjs): for a page that froze or a reload that
// left it on the join page. Then waits until it answers with the pushed practice.js.
async function relogin() {
  log("the hidden Claude login is not answering: logging it in again (panel\\claude-login.mjs)");
  claudePage = null;
  try {
    await new Promise((res) => { const c = spawn(process.execPath, [path.join(PANEL, "claude-login.mjs")], { stdio: "ignore", cwd: PANEL });
      c.on("exit", res); c.on("error", res); setTimeout(res, 120000); });
  } catch {}
  for (let i = 0; i < 60; i++) { try { if ((await claude("globalThis.MalusPractice?.build ?? null", 5000)) === BUILD) return true; } catch {} await sleep(1500); }
  return false;
}
// a clean-up step: tried, and once more after a re-login if the hidden login did not answer
async function step(what, fn, ...args) {
  try { return await inClaude(fn, ...args); }
  catch (e) {
    log(`${what}: ${e.message}`);
    if (!(await relogin())) { log(`${what}: not done, the hidden login did not come back`); return null; }
    try { return await inClaude(fn, ...args); } catch (e2) { log(`${what}: ${e2.message}, not done`); return null; }
  }
}

// Foundry Tube's music and ambience stopped (the volumes do not reach it): before the night, after each reset, at the end
async function tubeFn() {
  const m = game.macros.getName("YouTube Music");
  if (!m) return "no YouTube Music macro";
  return String(await m.execute({ args: { action: "stop" } }) ?? "stopped");
}

// ---------- what the hidden login reads and does ----------
// The state before a night: who is in, the logins, the sandbox copies, the campaign PCs' note, the table's scene.
function stateFn() {
  const flag = (d, k) => d?.getFlag?.("world", k);
  const seat = (u) => !!globalThis.MalusPractice?.ownSeat?.(u.id);
  const practice = game.users.filter((u) => flag(u, "practice"));
  const isCopy = (a) => a.type === "character" && flag(a, "tutorialCopy") && !flag(a, "tutorialPlay") && !flag(a, "tutorialMaster");
  const campaign = game.actors.filter((a) => a.type === "character" && !flag(a, "tutorialCopy") && !flag(a, "tutorialMaster")
    && !flag(a, "sandbox") && game.users.some((u) => !u.isGM && a.testUserPermission(u, "OWNER")));
  const sum = (a) => { const o = a.toObject(); delete o._stats; delete o.ownership; return JSON.stringify(o); };
  const order = (a) => campaign.findIndex((c) => c.id === flag(a, "tutorialOf"));
  const copies = game.actors.filter(isCopy).sort((x, y) => (order(x) - order(y)) || x.name.localeCompare(y.name));
  const hub = game.scenes.find((s) => flag(s, "tutorial") && flag(s, "sandboxFixed") === "hub");
  return {
    ready: !!game.ready, self: game.user.name, build: globalThis.MalusPractice?.build ?? null, knowsSeat: !!globalThis.MalusPractice?.ownSeat,
    present: game.users.filter((u) => u.active && !u.isGM && !flag(u, "practice") && !seat(u)).map((u) => u.name),
    seats: game.users.filter((u) => u.active && seat(u)).map((u) => u.name),
    gms: game.users.filter((u) => u.active && u.isGM && u.name !== "Claude").map((u) => u.name),
    logins: practice.map((u) => ({ id: u.id, name: u.name, active: u.active, role: u.role, character: u.character?.id ?? null })),
    // who plays the real PC behind each copy (tastes in practice, Build 3): its player logins, and whether it is the
    // PC played from the Gamemaster window (then the Gamemaster logins too)
    copies: copies.map((a) => {
      const real = game.actors.get(flag(a, "tutorialOf"));
      let gmName = ""; try { gmName = String(game.settings.get("malus-narrator", "gmPlays") ?? "").trim(); } catch {}
      const lc = (x) => String(x ?? "").toLowerCase(), fw = (x) => lc(x).split(" ")[0];
      const gmChar = game.users.find((u) => u.isGM && u.name !== "Claude" && u.character)?.character;
      const gm = !!real && (gmName ? (real.id === gmName || lc(real.name) === lc(gmName) || fw(real.name) === fw(gmName)) : gmChar?.id === real.id);
      const players = real ? game.users.filter((u) => !u.isGM && !flag(u, "practice") && real.testUserPermission(u, "OWNER")).map((u) => u.name) : [];
      if (gm) players.push(...game.users.filter((u) => u.isGM && u.name !== "Claude").map((u) => u.name));
      return { id: a.id, name: a.name, players, gm };
    }),
    campaign: campaign.map((a) => ({ id: a.id, name: a.name, sum: sum(a) })),
    scene: game.scenes.active?.id ?? null, hub: hub?.id ?? null, macro: !!game.macros.getName("Sandbox setup"),
    tutorial: game.actors.some((a) => flag(a, "tutorialPlay")),
  };
}

// Who is in, for the ticks (light: the hidden login also serves the DM all night)
function whoFn() {
  const seat = (u) => !!globalThis.MalusPractice?.ownSeat?.(u.id);
  return { present: game.users.filter((u) => u.active && !u.isGM && !u.getFlag("world", "practice") && !seat(u)).map((u) => u.name),
    seats: game.users.filter((u) => u.active && seat(u)).map((u) => u.name),
    gms: game.users.filter((u) => u.active && u.isGM && u.name !== "Claude").map((u) => u.name) };
}

// Every ownership entry a practice login holds anywhere in the world (the walls: none outside a run's own copy)
function ownedFn(skip) {
  const ids = new Set(game.users.filter((u) => u.getFlag("world", "practice")).map((u) => u.id));
  const out = [];
  for (const c of [game.actors, game.journal, game.items, game.scenes, game.macros, game.playlists, game.tables, game.cards]) {
    for (const d of c ?? []) {
      if (skip.includes(d.id)) continue;
      for (const [uid, lvl] of Object.entries(d.ownership ?? {})) if (ids.has(uid) && lvl > 0) out.push(`${d.documentName} ${d.name}: ${game.users.get(uid)?.name}`);
      for (const pg of d.pages ?? []) for (const [uid, lvl] of Object.entries(pg.ownership ?? {})) if (ids.has(uid) && lvl > 0) out.push(`page ${d.name}/${pg.name}: ${game.users.get(uid)?.name}`);
    }
  }
  return out;
}

// Access a practice login was given to anything but a sandbox copy is taken back (the wall in practice.js keeps it from
// happening; this is the belt). It changes ownership only, never deletes a document.
async function unownFn() {
  const ids = new Set(game.users.filter((u) => u.getFlag("world", "practice")).map((u) => u.id));
  const out = [];
  for (const c of [game.actors, game.journal, game.items, game.scenes, game.macros, game.playlists, game.tables, game.cards]) {
    for (const d of c ?? []) {
      if (d.getFlag?.("world", "tutorialCopy")) continue;
      const take = Object.entries(d.ownership ?? {}).filter(([uid, lvl]) => ids.has(uid) && lvl > 0).map(([uid]) => uid);
      if (take.length) { await d.update(Object.fromEntries(take.map((uid) => [`ownership.-=${uid}`, null]))); out.push(`${d.documentName} ${d.name}`); }
      for (const pg of d.pages ?? []) {
        const tp = Object.entries(pg.ownership ?? {}).filter(([uid, lvl]) => ids.has(uid) && lvl > 0).map(([uid]) => uid);
        if (tp.length) { await pg.update(Object.fromEntries(tp.map((uid) => [`ownership.-=${uid}`, null]))); out.push(`page ${d.name}/${pg.name}`); }
      }
    }
  }
  return out;
}

async function seatFn(seats) {
  // seats: [{user, copy}] — the login owns the copy and plays it; copy null takes it all back
  const out = [];
  for (const s of seats) {
    const u = game.users.get(s.user);
    if (!u?.getFlag("world", "practice")) { out.push(`not a practice login: ${s.user}`); continue; }
    for (const a of game.actors.filter((x) => x.ownership?.[u.id] && x.getFlag("world", "tutorialCopy"))) {
      if (a.id !== s.copy) await a.update({ [`ownership.-=${u.id}`]: null });
    }
    if (s.copy) {
      const a = game.actors.get(s.copy);
      if (!a?.getFlag("world", "tutorialCopy")) { out.push(`not a sandbox copy: ${s.copy}`); continue; }
      await a.update({ [`ownership.${u.id}`]: CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER });
    }
    await u.update({ character: s.copy ?? null });
  }
  return out;
}

// The guided tutorial through the Sandbox setup macro (Build 4): start, claim {user, actor}, end {practice}
async function tutorialFn(op, args) {
  const m = game.macros.getName("Sandbox setup");
  if (!m) return "no Sandbox setup macro";
  return String(await m.execute({ args: { action: "tutorial", op, ...(args ?? {}) } }) ?? "");
}
const firstLine = (x) => String(x ?? "").split("\n").find((l) => l.trim()) ?? "";
// the night's own tutorial ended, if one runs (a "No tutorial is running" answer changes nothing)
async function endTutorial(why) {
  const r = await step(`the tutorial's end (${why})`, tutorialFn, "end", { practice: true });
  if (r && !/^No tutorial is running/.test(r)) log(`tutorial ended (${why}): ${/Tutorial ended/.test(r) ? "the sandbox is back at its stocked start" : firstLine(r)}`);
  return r;
}

async function resetFn() {
  const m = game.macros.getName("Sandbox setup");
  if (!m) return "no Sandbox setup macro";
  return String(await m.execute({ args: { action: "reset" } }) ?? "reset");
}

// Everybody starts a run with no Advantage: a blow of the run before that came in after the reset once gave it to a fresh copy (#204)
async function levelFn(ids) {
  const out = [];
  for (const id of ids) {
    const a = game.actors.get(id), n = Number(a?.system?.status?.advantage?.value ?? 0);
    if (!a?.getFlag("world", "tutorialCopy") || !n) continue;
    await a.update({ "system.status.advantage.value": 0 });
    out.push(`${a.name} had ${n}`);
  }
  return out;
}

async function sceneFn(id) {
  const s = game.scenes.get(id);
  if (!s) return `no scene ${id}`;
  if (!s.active) await s.activate();
  return "on " + s.name;
}

// ---------- the night ----------
let nextPort = 0;
const night = { begun: false, before: null, windows: new Map(), seats: [], muted: false, why: null };
const stopped = { why: null };

async function main() {
  if (!fs.existsSync(LOGINS)) return refuse(`no practice logins file at ${LOGINS} (tools\\practice-logins.mjs makes it)`);
  let secret;
  try { secret = JSON.parse(fs.readFileSync(LOGINS, "utf8")); } catch { return refuse("the practice logins file does not read"); }
  if (!fs.existsSync(EDGE)) return refuse(`no Edge at ${EDGE}`);

  let s;
  try { s = await inClaude(stateFn); } catch (e) {
    if (!(await relogin())) return refuse(`the hidden Claude login does not answer (${e.message})`);
    s = await inClaude(stateFn).catch(() => null);
  }
  if (!s?.ready) return refuse("the hidden Claude login is not in the world yet");
  if (s.build !== BUILD) {
    if (notYet(s)) return refuse(notYet(s));
    log(`the hidden Claude login runs ${s.build ?? "no practice.js"}: reloading it`);
    try { await claude("setTimeout(() => location.reload(), 100), 'reloading'", 5000); } catch {}
    claudePage = null;
    await sleep(15000);
    for (let i = 0; i < 20; i++) { try { s = await inClaude(stateFn); if (s?.build === BUILD) break; } catch {} await sleep(1500); }
    if (s?.build !== BUILD && await relogin()) s = await inClaude(stateFn).catch(() => s);
    if (s?.build !== BUILD) return refuse(`the hidden Claude login still runs ${s?.build ?? "no practice.js"} after a reload`);
  }
  if (notNow(s)) return refuse(notNow(s));                      // after the build check: an older practice.js knows no owner's seat
  if (!s.macro) return refuse("no Sandbox setup macro in the world");
  if (s.tutorial) return refuse("a tutorial is running (Sandbox setup tutorial end ends it): it may be a real table's");
  if (!s.hub) return refuse("no sandbox hub scene");
  if (s.logins.length < 2) return refuse(`${s.logins.length} practice logins in the world (tools\\practice-logins.mjs makes them)`);
  if (s.logins.some((l) => l.active)) {                         // a window an earlier night left open: ours to close
    log(`practice logins still in from before (${s.logins.filter((l) => l.active).map((l) => l.name).join(", ")}): closing stray windows`);
    await sweepStray();
    for (let i = 0; i < 10 && s.logins.some((l) => l.active); i++) { await sleep(1500); s = await inClaude(stateFn).catch(() => s); }
  }
  if (s.logins.some((l) => l.active)) return refuse(`a practice login is in already: ${s.logins.filter((l) => l.active).map((l) => l.name).join(", ")}`);
  const left = await inClaude(ownedFn, []);
  if (left.length) return refuse(`a practice login owns something before the night: ${left.join("; ")}`);

  // every window with a person's speakers answers and goes quiet; the hidden login holds Foundry Tube off with them
  const loud = soundWindows(s), quiet = await sound("mute", loud);
  night.muted = true;
  const silent = loud.filter((n) => !quiet.some((v) => v.by === n));
  if (silent.length) { await sound("unmute", loud); return refuse(`${silent.join(" and ")}'s window does not answer, so its sound can't be put off (press F5 there)`); }
  log(`${quiet.map((v) => `${v.by}'s window is muted: ${J(v.practiceVolumes)}`).join("; ") || "no window with speakers is open"}; Foundry Tube: ${await inClaude(tubeFn).catch((e) => e.message)}`);

  const begin = await bridge({ op: "begin", only: ONLY.length ? ONLY : undefined, cap: CAP ?? undefined,
    pcs: s.copies.map((c) => c.name), campaign: s.campaign.map((a) => a.name), present: s.present, login_ids: s.logins.map((l) => l.id),
    // a made-up owner is keyed by the copy's name or by its place ("1" is the first login's copy)
    owners: { ...Object.fromEntries(s.copies.map((c) => [c.name, { players: c.players, gm: c.gm }])),
      ...Object.fromEntries(Object.entries(OWNERS ?? {}).map(([k, v]) => [/^\d+$/.test(k) ? (s.copies[Number(k) - 1]?.name ?? k) : k, v])) },
    seed: SEED ?? undefined });
  if (!begin?.ok) { await sound("unmute", loud); return refuse(begin?.why ?? "the bridge would not begin"); }
  night.begun = true;
  night.before = s;
  log(`night ${begin.night}: plan ${begin.plan.join(", ")}, until ${new Date(begin.until * 1000).toLocaleTimeString()}`);
  await inClaude(sceneFn, s.hub);
  await claude("MalusPractice.record.start()");

  const byName = new Map(s.logins.map((l) => [l.name, l]));
  let seed = SEED;
  for (;;) {
    const rs = await bridge({ op: "run-start", seed });
    seed = null;
    if (!rs?.ok) { night.why = rs?.why ?? "run-start refused"; break; }
    if (rs.done) { night.why = rs.done; break; }
    log(`run ${rs.run}: seed ${rs.seed}, ${rs.cast.map((c) => `${c.login}=${c.pc} (${c.type}; ${c.traps.join(", ") || "no traps"})`).join("; ")}`);
    const out = await playRun(rs, byName, secret);
    if (out === "stop") break;
  }
  await finish();
}

// Between two runs: the blows the last one left open are let go in the window that runs the fights (practice.js, #204)
async function clearTable() {
  try {
    await claude("MalusPractice.clear()");
    for (let i = 0; i < 10; i++) {
      await sleep(500);
      const n = await claude("MalusPractice.cleared()");
      if (n !== null) { if (n) log(`${n} open blow(s) of this run let go`); return; }
    }
    log("the window that runs the fights did not say that its open blows are let go (is it on the pushed code? F5)");
  } catch (e) { log(`clearing the table: ${e.message}`); }
}

// said to every window with speakers, and the answers of those named (10 seconds at most) -> [{by, practiceVolumes}]
async function sound(what, names) {
  let h = [];
  try {
    await claude(`MalusPractice.sound(${J(what)})`);
    for (let i = 0; i < 20 && names.some((n) => !h.some((v) => v.by === n)); i++) {
      await sleep(500);
      h = (await claude("MalusPractice.heard()")) ?? [];
    }
  } catch (e) { log(`sound ${what}: ${e.message}`); }
  return h;
}

function refuse(why) {
  log(`REFUSED: ${why}`);
  process.exitCode = 1;
  return bridge({ op: "refused", why }).catch(() => {});
}

// ---------- a stand-in's window ----------
async function openWindow(login, i, secret) {
  if (night.windows.has(login.name)) {
    const w = night.windows.get(login.name);
    const page = await pageAt(w.port, `${FOUNDRY}/game`, 3);
    if (page) { w.page = page; return w; }
    await shut(w);
  }
  const port = FIRST_PORT + (nextPort++ % 40);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "malus-practice-"));
  const child = spawn(EDGE, ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, "--mute-audio",
    "--window-size=1280,900", "--no-first-run", "--no-default-browser-check", "--disable-sync", "--disable-features=msImplicitSignin,msEdgeSyncConsent",
    "--disk-cache-size=1", "--disable-component-update", "--disable-extensions",
    `${FOUNDRY}/join`], { stdio: "ignore" });
  const w = { login: login.name, id: login.id, port, dir, child, page: null };
  night.windows.set(login.name, w);
  try { return await logIn(w, login, secret); }
  catch (e) { await shut(w); throw e; }
}

async function logIn(w, login, secret) {
  const port = w.port;
  const join = await pageAt(port, `${FOUNDRY}/join`);
  if (!join) throw new Error(`${login.name}'s window has no join page`);
  await sleep(1500);
  const pw = secret.password ?? secret.logins?.[login.name] ?? "";
  const joined = await evaluate(join, `(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const sel = () => document.querySelector("select[name=userid]") ?? document.querySelector("select");
    for (let i = 0; i < 40 && !sel(); i++) await sleep(500);
    const s = sel();
    if (!s) return "no join form at " + location.pathname + ": " + (document.body?.innerText ?? "").replace(/\s+/g, " ").slice(0, 160);
    const o = [...s.options].find((o) => o.value === ${J(login.id)});
    if (!o) return "not on the join form";
    if (o.disabled) return "already logged in";
    s.value = o.value; s.dispatchEvent(new Event("change", { bubbles: true }));
    const p = document.querySelector("input[name=password]");
    if (p) { p.value = ${J(pw)}; p.dispatchEvent(new Event("input", { bubbles: true })); }
    await sleep(300);
    (document.querySelector("button[name=join]") ?? document.querySelector('button[type="submit"]')).click();
    return "joining";
  })()`, 30000);
  if (joined !== "joining") throw new Error(`${login.name}: ${joined}`);
  w.page = await pageAt(port, `${FOUNDRY}/game`);
  if (!w.page) throw new Error(`${login.name} did not reach the game (wrong password?)`);
  for (let k = 0; k < 90; k++) {
    const ok = await evaluate(w.page, "!!globalThis.game?.ready && globalThis.MalusPractice?.role === 'stand-in'", 5000).catch(() => false);
    if (ok) break;
    await sleep(1000);
  }
  const role = await evaluate(w.page, "globalThis.MalusPractice?.role ?? null", 5000).catch(() => null);
  if (role !== "stand-in") throw new Error(`${login.name}'s window has no practice hands`);
  log(`${login.name} is in (port ${port})`);
  return w;
}

// A window's throwaway Edge profile goes with it (about 90 MB each: a night's worth once filled the C: drive).
// Killing the spawned pid is not enough: when the bridge runs inside the Claude app, Windows starts the real Edge
// outside it and the pid we hold is only a launcher (PC step pass 6: two stand-ins stayed logged in). So: ask the
// browser itself to close over its debug port, kill any msedge.exe still using the profile, wait for the port to go
// quiet, then delete the profile before we return.
async function browserClose(port) {
  try {
    const v = await (await fetch(`http://127.0.0.1:${port}/json/version`, { signal: AbortSignal.timeout(3000) })).json();
    await new Promise((res) => {
      const ws = new WebSocket(v.webSocketDebuggerUrl);
      const t = setTimeout(() => { try { ws.close(); } catch {} res(); }, 4000);
      ws.onopen = () => ws.send(J({ id: 1, method: "Browser.close" }));
      ws.onmessage = ws.onclose = ws.onerror = () => { clearTimeout(t); res(); };
    });
  } catch {}
}
async function portQuiet(port, ms = 10000) {
  for (let t = 0; t < ms; t += 500) {
    try { await fetch(`http://127.0.0.1:${port}/json/version`, { signal: AbortSignal.timeout(1000) }); } catch { return true; }
    await sleep(500);
  }
  return false;
}
// every msedge.exe whose command line holds `needle` (a profile folder), stopped; Windows only
function killEdgeWith(needle) {
  if (process.platform !== "win32") return;
  const q = needle.replace(/'/g, "''");
  spawnSync("powershell", ["-NoProfile", "-Command",
    `Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" | Where-Object { $_.CommandLine -like '*${q}*' } | ` +
    `ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }`], { stdio: "ignore", timeout: 30000 });
}
async function removeDir(dir) {
  for (let i = 0; i < 10; i++) {
    try { fs.rmSync(dir, { recursive: true, force: true }); if (!fs.existsSync(dir)) return true; } catch {}
    await sleep(1000);
  }
  log(`the profile ${dir} could not be deleted`);
  return false;
}
async function shut(w) {
  night.windows.delete(w.login);
  await browserClose(w.port);
  try { w.child.kill(); } catch {}
  if (!(await portQuiet(w.port, 8000))) { killEdgeWith(w.dir); await portQuiet(w.port, 8000); }
  else killEdgeWith(w.dir);                                     // a child process may outlive the browser's own close
  await removeDir(w.dir);
}
// what an earlier night left behind: any Edge on a practice profile, and the profiles themselves
async function sweepStray() {
  killEdgeWith("malus-practice-");
  let n = 0;
  for (const d of fs.readdirSync(os.tmpdir()).filter((x) => x.startsWith("malus-practice-")))
    if (await removeDir(path.join(os.tmpdir(), d))) n++;
  return n;
}

const inWindow = (w, expr, ms = 30000) => evaluate(w.page, expr, ms);

// ---------- a run ----------
async function playRun(rs, byName, secret) {
  let failed = null;
  const cast = rs.cast.map((c) => ({ ...c, user: byName.get(c.login) }));
  const tut = !!rs.tutorial;
  await endTutorial("before the run");                 // a tutorial run before this one: its end is the stocked start
  if (tut) {
    // the tutorial's start resets the sandbox to its own start set; its answer's first line only (the rest may name
    // its maps, which are its story's: kept from Dustin)
    const st = await inClaude(tutorialFn, "start", {}).catch((e) => `failed: ${e.message}`);
    log(`tutorial: ${firstLine(st)}`);
    if (!/^Tutorial (started|reset)/.test(st)) failed = `the tutorial did not start: ${firstLine(st)}`;
    for (const c of failed ? [] : cast) {
      if (!c.user) { failed = `no practice login ${c.login}`; break; }
      const res = await inClaude(tutorialFn, "claim", { user: c.user.id, actor: c.pc }).catch((e) => `failed: ${e.message}`);
      if (!/ plays /.test(res)) { failed = `${c.login} could not take ${c.pc}: ${firstLine(res)}`; break; }
      log(`tutorial: ${c.login} plays ${c.pc}`);
    }
    await inClaude(tubeFn).catch(() => null);
  } else {
    const r = await inClaude(resetFn).catch((e) => `reset failed: ${e.message}`);
    log(`sandbox: ${r}`);
    await inClaude(tubeFn).catch(() => null);
    const s = await inClaude(stateFn);
    await inClaude(sceneFn, s.hub);
    const copyOf = new Map(s.copies.map((c) => [c.name, c.id]));
    const seats = cast.map((c) => ({ user: c.user?.id, copy: copyOf.get(c.pc) ?? null }));
    if (seats.some((x) => !x.user || !x.copy)) failed = "a stand-in's login or sandbox copy is missing";
    // what the scenario says its PCs have, put on their fresh copies (kit.mjs); the next reset takes it away again
    for (const [i, c] of failed ? [] : [...cast.entries()]) {
      const kit = rs.kit?.[c.login];
      if (!kit) continue;
      const got = await claude(`(${kitFn})(...${J([seats[i].copy, kit])})`, 90000).catch((e) => ({ error: e.message }));
      log(`${c.pc} ${got.error ? `could not be set up: ${got.error}` : `is given ${got.given.join(", ")}`}`);
      if (got.error) { failed = `${c.pc}'s set-up: ${got.error}`; break; }
    }
    if (!failed) {
      const bad = await inClaude(seatFn, seats);
      if (bad.length) failed = bad.join("; ");
      night.seats = seats;
    }
  }
  const hands = [];
  if (!failed) {
    try {
      for (const [i, c] of cast.entries()) hands.push({ ...c, w: await openWindow(c.user, [...byName.keys()].indexOf(c.login), secret) });
      for (const h of hands) {
        let pc = null;
        for (let k = 0; k < 20 && !pc; k++) { pc = await inWindow(h.w, "MalusPractice.pc()", 5000).catch(() => null); if (!pc) await sleep(1000); }
        if (pc !== h.pc) throw new Error(`${h.login}'s window plays ${pc ?? "nobody"}, not ${h.pc}`);
        await inWindow(h.w, "MalusPractice.take().length", 5000);          // what came before the run is not news
        // the dice the scenario sets for this player (none: an earlier run's are taken off this window)
        const dice = rs.dice?.[h.login] ?? [], heeded = await inWindow(h.w, `(${diceFn})(${J(dice)})`, 10000);
        if (dice.length && !heeded) throw new Error(`no roll in ${h.login}'s window heeds a set die (kit.mjs diceFn)`);
      }
    } catch (e) { failed = String(e.message ?? e); }
  }
  await claude("MalusPractice.record.start()").catch(() => null);            // each run's record starts clean, after the reset
  const events = [];
  let fightOver = false, overSince = null, why = "", cut = false, stop = false;

  if (!failed) {
    if (!tut) for (const x of await inClaude(levelFn, night.seats.map((s) => s.copy)).catch(() => [])) log(`Advantage taken off before the first line: ${x}`);
    await bridge({ op: "run-open" });                                        // from here on the DM hears the table again
    if (rs.quiz) await quiz(hands, rs.quiz).catch((e) => log(`the quiz: ${e.message}`));
    const first = hands.find((h) => h.login === rs.first.login) ?? hands[0];
    for (const line of rs.first.lines) {
      const res = await inWindow(first.w, `MalusPractice.act(${J({ say: line })})`).catch((e) => `refused: ${e.message}`);
      await bridge({ op: "did", login: first.login, action: { say: line }, result: res });
      await sleep(3000);
    }
    const t0 = Date.now() / 1000;
    for (const h of hands) {
      const [lo, hi] = rs.delays?.[h.login] ?? rs.pace ?? [8, 40];
      h.lo = lo; h.hi = hi; h.seen = []; h.note = ""; h.busy = false; h.lastNew = t0;
      h.next = null; h.notBefore = 0; h.fight = null; h.hands = 0; h.buttons = [];
    }
    let lastTick = 0;
    for (;;) {
      const now = Date.now() / 1000;
      // what each window saw since the last look
      for (const h of hands) {
        if (h.busy) continue;
        const look = await inWindow(h.w, `({ got: MalusPractice.take(), fight: ${FIGHT}, buttons: MalusPractice.buttons() })`, 10000).catch(() => null);
        if (!look?.got) { failed = failed ?? `${h.login}'s window stopped answering`; continue; }
        const got = look.got, mine = turnCame(h.fight, look.fight), hurry = hurried(got, look.buttons, h.buttons);
        h.fight = look.fight; h.buttons = look.buttons ?? [];
        if (mine) { got.push(mine); h.notBefore = 0; }          // their turn ends a wait they asked for
        if (got.length) { h.seen.push(...got); h.lastNew = now; if (h.next === null) h.next = Math.max(now + h.lo + Math.random() * (h.hi - h.lo), h.notBefore); }
        if (hurry) { h.next = now; h.notBefore = 0; }           // a hit that lands in seconds: no time to be slow in
        else if (!got.length && h.next === null && now - h.lastNew > IDLE_S && now >= h.notBefore) { h.note = `${h.note} Nothing new for ${Math.round(now - h.lastNew)} seconds.`.trim(); h.next = now; }
      }
      if (failed) break;
      for (const h of hands) if (!h.busy && h.next !== null && now >= h.next) turn(h);
      const rec = await claude("MalusPractice.record.take(false)", 10000).catch(() => null);
      if (rec) {
        events.push(...rec.events);
        // over only when the fight has been gone 30 s (a desk or the DM ends and starts a combat within a moment)
        if (rec.fightOver || (overSince && !rec.fight)) overSince = overSince ?? Date.now(); else overSince = null;
        fightOver = !!overSince && Date.now() - overSince >= 30000;
      }
      if (Date.now() - lastTick >= TICK_MS) {
        lastTick = Date.now();
        const st = await inClaude(whoFn).catch(() => null);
        const others = st ? foreign(st, night.before) : [];
        const gmActs = events.filter((e) => e.gm && e.kind !== "chat").length;
        const tk = await bridge({ op: "tick", foundry: { foreign: others, fight_over: fightOver, gm_acts: gmActs } });
        if (tk.stop) { why = "stopped"; cut = true; stop = true; stopped.why = tk.stop; log(`stop: ${tk.stop}`); break; }
        if (tk.end_run) { why = tk.end_run; cut = !!tk.cut; if (tk.failed) failed = tk.failed; break; }
      }
      await sleep(POLL_MS);
    }
    for (let k = 0; k < 30 && hands.some((h) => h.busy); k++) await sleep(1000);
  }
  if (!tut) await clearTable();
  const last = await claude("MalusPractice.record.take(false)", 10000).catch(() => null);
  if (last) events.push(...last.events);
  const dice = [];
  for (const h of hands) for (const d of await inWindow(h.w, `(${diceUsedFn})()`, 5000).catch(() => null) ?? []) dice.push({ ...d, login: h.login });
  const end = await bridge({ op: "run-end", records: { events, dice }, why: why || (failed ? "failed" : ""), cut, failed });
  log(`run ${rs.run} ended (${why || failed}): ${end.findings ?? "?"} code finding(s)`);
  if (tut) await endTutorial("the run is over");      // after run-end: the bridge read the tutorial's record first
  else await inClaude(seatFn, night.seats.map((x) => ({ user: x.user, copy: null }))).catch(() => {});
  night.seats = [];
  return stop ? "stop" : "next";

  async function turn(h) {
    h.busy = true;
    const seen = h.seen.splice(0);
    const note = h.note; h.note = ""; h.next = null;
    try {
      const look = await inWindow(h.w, `({ sheet: MalusPractice.sheet(), buttons: MalusPractice.buttons(), cards: MalusPractice.cards(), fight: ${FIGHT} })`, 10000);
      const cards = look.cards?.length ? ` Buttons on cards in your chat (press one with {"answer": "<its label>"}): ${look.cards.join(", ")}.` : "";
      const t = await bridge({ op: "turn", login: h.login, seen, sheet: look.sheet, buttons: look.buttons, note: `${note}${cards}${bannerNote(look.fight)}`.trim() });
      if (!t?.ok) { h.note = `(${t?.why ?? "no answer"})`; return; }
      const a = t.action ?? { wait: 20 };
      const res = await inWindow(h.w, `MalusPractice.act(${J(a)})`, 30000).catch((e) => `refused: ${/timeout/i.test(e.message) ? "nothing came of it in 30 seconds, so do something else" : e.message}`);
      await bridge({ op: "did", login: h.login, action: a, result: res });
      h.note = `Your last action (${Object.keys(a)[0]}): ${res}.`;
      const now = Date.now() / 1000, refused = /^refused/.test(res);
      if ("wait" in a) h.notBefore = now + Math.min(Number(a.wait) || 20, 300);
      else if (refused || goesOn(a, h.hands)) h.next = now + (t.delay ?? h.lo);   // a refusal is news to answer
      h.hands = handsNow(a, h.hands, refused);
      h.lastNew = now;
    } catch (e) { log(`${h.login}'s turn: ${e.message}`); }
    finally { h.busy = false; }
  }
}

// A free session opens as a first night does, with the quiz (tastes in practice, Build 3): the table's quiz is
// started as the GM's /quiz would, and each stand-in's window answers its form from the night's draw: its card's
// marks and line saved ("said"), or Not now ("seems"). A stand-in whose note already has a quiz is not asked.
async function quiz(hands, answers) {
  const st = await bridge({ op: "start", kind: "quiz", by: "the GM", mode: "tutorial" }, "/tastes");
  if (!st?.ok) { log(`the quiz did not start: ${st?.error ?? "no answer"}`); return; }
  const todo = new Map(hands.filter((h) => answers[h.login]).map((h) => [h.login, h]));
  for (let k = 0; k < 60 && todo.size; k++) {
    await sleep(1500);
    for (const [login, h] of [...todo]) {
      const v = await inWindow(h.w, "globalThis.MalusTastes?.view?.() ?? null", 5000).catch(() => null);
      if (v?.kind !== "quiz") continue;
      const a = answers[login];
      const res = await inWindow(h.w, `(async (a) => {
        if (a.how !== "save") { await MalusTastes.act("notnow"); return "answered Not now"; }
        for (const [k, m] of Object.entries(a.marks ?? {})) MalusTastes.mark(k, m);
        MalusTastes.fill(a.words ?? "", null);
        await MalusTastes.act("save");
        return "filled in the form and saved it";
      })(${J(a)})`, 20000).catch((e) => `refused: ${e.message}`);
      log(`${login}: the quiz: ${res}`);
      await bridge({ op: "did", login, action: { answer: "What do you enjoy? (the table's quiz)" }, result: res });
      todo.delete(login);
    }
    // closed for everyone (all answered, or nobody left to ask): no form will open any more
    const open = await fetch(`${BRIDGE}/state?mode=tutorial`, { cache: "no-store" }).then((r) => r.json()).then((s) => !!s?.tastes?.open).catch(() => true);
    if (!open && k > 3) break;
  }
  if (todo.size) log(`the quiz: no form opened for ${[...todo.keys()].join(", ")} (a note with a quiz is not asked again)`);
  await sleep(5000);                                             // the DM hears who answered before the first line
}

// ---------- the night's end ----------
async function finish() {
  log(`clean-up (${stopped.why ?? night.why ?? "the plan ran out"})`);
  for (const w of [...night.windows.values()]) await shut(w);
  await endTutorial("the night is over");
  const r = await step("sandbox reset", resetFn);
  if (r) log(`sandbox: ${r}`);
  await step("Foundry Tube", tubeFn);
  const logins = night.before?.logins ?? (await step("logins", stateFn))?.logins ?? [];
  await step("seats", seatFn, logins.map((l) => ({ user: l.id, copy: null })));
  const taken = await step("access taken back", unownFn);
  if (taken?.length) log(`access taken back from the practice logins: ${taken.join("; ")}`);
  if (night.before?.scene) { const t = await step("the table's scene", sceneFn, night.before.scene); if (t) log(`table ${t}`); }
  const after = await step("the state after", stateFn);
  const differences = [];
  if (after) {
    const now = new Map(after.campaign.map((a) => [a.id, a]));
    for (const a of night.before?.campaign ?? []) {
      const b = now.get(a.id);
      if (!b) differences.push(`${a.name} is gone`);
      else if (b.sum !== a.sum) differences.push(`${a.name}'s sheet changed`);
    }
  } else differences.push("the campaign PCs could not be read after the night");
  const owners = (await step("owners", ownedFn, [])) ?? ["could not be read: the hidden login did not answer"];
  const stillIn = (after?.logins ?? []).filter((l) => l.active).map((l) => l.name);
  if (stillIn.length) owners.push(`still logged in: ${stillIn.join(", ")}`);
  await claude("MalusPractice.record.take(true)").catch(() => {});
  const loud = soundWindows(night.before ?? {}), back = night.muted ? await sound("unmute", loud) : [];
  const volumes = !night.muted ? "never muted" : !loud.length ? "no window with speakers was open"
    : loud.map((n) => { const v = back.find((x) => x.by === n); return v ? `${n}: back to ${J(v.practiceVolumes)}` : `${n}: NOT confirmed back, that window did not answer (its sound comes back when it loads again)`; }).join("; ");
  // the bridge waits for the judges before it writes the report: a long wait is no failure here
  const end = await bridge({ op: "end", final: { differences, owners_left: owners, volumes, why: stopped.why ?? night.why } })
    .catch((e) => ({ report: `still being written by the bridge (${e.message})` }));
  log(`report: ${end?.report ?? J(end)}`);
}

// node windows.mjs --cleanup [--scene "<scene name>"] [--tutorial]: what a night's end does, for a night whose end
// could not (the logins' seats taken back, the sandbox reset, Foundry Tube stopped, the table on that scene; with
// --tutorial a running tutorial ended first). The sound stays off.
async function cleanup() {
  const want = arg("--scene");
  const s = await step("the state", stateFn);
  if (!s) { log("FAIL the hidden Claude login does not answer"); process.exitCode = 1; return; }
  if (notNow(s)) { log(`FAIL ${notNow(s)}`); process.exitCode = 1; return; }
  log(`stray practice windows closed, ${await sweepStray()} old profile(s) deleted`);
  if (s.tutorial && argv.includes("--tutorial")) await endTutorial("clean-up");   // only on the word: it may be a real table's
  else if (s.tutorial) log("a tutorial is running: left alone (--tutorial ends it); the sandbox reset is refused while it runs");
  log(`sandbox: ${await step("sandbox reset", resetFn)}`);
  log(`Foundry Tube: ${await step("Foundry Tube", tubeFn)}`);
  const bad = await step("seats", seatFn, s.logins.map((l) => ({ user: l.id, copy: null })));
  log(`seats taken back${bad?.length ? `, except: ${bad.join("; ")}` : ""}`);
  const taken = await step("access taken back", unownFn);
  if (taken?.length) log(`access taken back from the practice logins: ${taken.join("; ")}`);
  if (want) {
    const id = await step("scene", (n) => game.scenes.getName(n)?.id ?? null, want);
    log(id ? `table ${await step("the table's scene", sceneFn, id)}` : `FAIL no scene "${want}"`);
    if (!id) process.exitCode = 1;
  }
  const left = await step("owners", ownedFn, []);
  log(left?.length ? `FAIL a practice login still owns: ${left.join("; ")}` : "PASS the practice logins own nothing");
  if (left?.length) process.exitCode = 1;
}

if (argv.includes("--cleanup")) cleanup().catch((e) => { log(`ERROR ${e.stack ?? e}`); process.exitCode = 1; });
else main().catch(async (e) => {
  log(`ERROR ${e.stack ?? e}`);
  if (night.begun) { stopped.why = stopped.why ?? `windows.mjs failed: ${e.message}`; await finish().catch((x) => log(`clean-up failed: ${x.message}`)); }
  else if (night.muted) await sound("unmute", []);
  process.exitCode = 1;
});
