// Private messages to the DM stay with their sender (thread "Keep private messages to the DM private", 2026-11-20;
// code: malus-narrator/private.js, panel.js, whispers.js, panel/bridge.py): the real test in Foundry, for the PC step.
// Run from the clone's top folder, after the push is in and the bridge restarted:
//   node dm-kit/build-test/private-whispers/test-private-whispers.mjs              (all checks)
//   node dm-kit/build-test/private-whispers/test-private-whispers.mjs --no-player  (no fresh-browser player check)
//   add --send to first send one test whisper to the SANDBOX DM as "Dustin (Player)" (one sandbox DM turn; its
//   private answer pops up for Gundrik's player). Without --send it checks the private messages already there.
// Needs: Foundry up with the Malus world, Dustin's Gamemaster window open and reloaded (F5) since the push (it relays
// the panel for players on their own computers), the hidden Claude login (Edge, CDP 9333), the bridge running.
// 1. reads both DM conversations straight from the bridge and counts their secret entries (never prints their text);
// 2. asks the Gamemaster window, over Foundry's socket as each player login would, for each conversation, and checks
//    that no other player's private message and no "sent <PC> a private note" line is in its answer;
// 3. (unless --no-player, or that player is logged in) logs "Dustin (Player)" in from a brand-new headless Edge and
//    checks his own panel shows none of the others' private messages. It changes nothing in the world.
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";

const { findGamePage, evaluate, FOUNDRY } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href)
  .catch(() => { console.log("FAIL run this from the clone's top folder (tools/claude-login.mjs not found)"); process.exit(1); });

const BRIDGE = "http://127.0.0.1:30777";
const PLAYER = "Dustin (Player)";
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const PLAYER_PORT = 9338;
const MODES = ["campaign", "tutorial"];
const NOTE = /^The DM sent .+ a private note\.$/;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const pass = (what) => console.log(`PASS ${what}`);
const fail = (what, got) => { fails++; console.log(`FAIL ${what}${got !== undefined ? `\n     got: ${typeof got === "string" ? got : JSON.stringify(got)}` : ""}`); };
const info = (what) => console.log(`INFO ${what}`);
const check = (ok, what, got) => (ok ? pass(what) : fail(what, got));
const state = async (mode) => (await fetch(`${BRIDGE}/state?since=0&mode=${mode}`, { signal: AbortSignal.timeout(5000) })).json();
// the secret entries of a conversation: a player's private message (with its sender, when recorded) and the note line
const secretsOf = (h) => h.map((e, i) => ({ e, i })).filter(({ e }) => e.private || (e.role === "note" && (e.secret || NOTE.test(e.text ?? ""))))
  .map(({ e, i }) => ({ i, text: String(e.text ?? ""), by: e.by ?? null, note: !e.private }));

const found = await findGamePage();
if (!found.page) { console.log(`FAIL ${found.why}`); process.exit(1); }
const users = await evaluate(found.page, `(() => ({ world: game.world?.id, list: game.users.map((u) => ({ id: u.id, name: u.name,
  gm: u.isGM, active: u.active, pc: u.character?.name?.split(/\\s+/)[0] ?? null })) }))()`, 10000);
if (users.world !== "malus") { console.log("FAIL the Malus world is not running"); process.exit(1); }
const players = users.list.filter((u) => !u.gm);
const tableGM = users.list.find((u) => u.gm && u.active && u.name !== "Claude");
info(`logins: ${users.list.map((u) => `${u.name}${u.gm ? " (GM)" : ""}${u.active ? " on" : ""}`).join(", ")}`);
check(players.length > 0, "0. the world has player logins to check", users.list);

// ---------- --send: one test whisper to the sandbox DM ----------
if (process.argv.includes("--send")) {
  const me = players.find((u) => u.name === PLAYER);
  if (!me) fail(`--send: there is a "${PLAYER}" login`);
  else {
    const before = (await state("tutorial")).count;
    await fetch(`${BRIDGE}/say`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
      mode: "tutorial", kind: "whisper", in_log: true, user_id: me.id, pc: me.pc ?? me.name, from: `${me.name} (${me.pc ?? me.name})`,
      text: "A test of a private message to the DM, from the PC step: answer me privately in one short line." }) });
    let st = null;
    for (let i = 0; i < 90; i++) { await sleep(2000); st = await state("tutorial"); if (!st.busy && st.count > before + 1) break; }
    const mine = st.history.slice(before).find((e) => e.private);
    check(mine?.by === me.id && !!mine?.who, "--send: the bridge records who sent the private message (bridge restarted since the push)", mine);
    const after = st.history.slice(before);
    check(after.some((e) => e.role === "note" && e.secret), "--send: the sandbox DM answered privately, and its note line is marked secret",
      after.map((e) => `${e.role}${e.secret ? " (secret)" : ""}`));
    info(`--send: public DM lines after the whisper: ${after.filter((e) => e.role === "dm").length} (the DM may say what the others notice)`);
  }
}

// ---------- 1. what the bridge holds ----------
const raw = {};
for (const mode of MODES) {
  try { raw[mode] = await state(mode); } catch (e) { fail(`1. the bridge answers /state for the ${mode} conversation`, String(e?.message ?? e)); continue; }
  const s = secretsOf(raw[mode].history);
  raw[mode].secrets = s;
  info(`1. ${mode}: ${raw[mode].count} entries, ${s.filter((x) => !x.note).length} private messages to the DM `
    + `(${s.filter((x) => !x.note && x.by).length} with their sender), ${s.filter((x) => x.note).length} private-note lines`);
}
const total = MODES.reduce((n, m) => n + (raw[m]?.secrets?.length ?? 0), 0);
if (!total) info("1. neither conversation has a secret entry yet, so checks 2 and 3 have nothing to catch: run again with --send");

// ---------- 2. the Gamemaster window's relay, asked as each player ----------
if (!tableGM) fail("2. Dustin's Gamemaster window is open (it relays the panel for players on their own computers)");
else {
  const asked = await evaluate(found.page, `(async () => {
    const CH = "module.malus-narrator", out = [];
    for (const from of ${JSON.stringify(players.map((p) => p.id))}) for (const mode of ${JSON.stringify(MODES)}) {
      const id = "pcstep" + foundry.utils.randomID();
      const a = await new Promise((resolve) => {
        const fn = (m) => { if (m?.malusApiReply?.id === id) { clearTimeout(t); game.socket.off?.(CH, fn); resolve(m.malusApiReply); } };
        const t = setTimeout(() => { game.socket.off?.(CH, fn); resolve(null); }, 10000);
        game.socket.on(CH, fn);
        game.socket.emit(CH, { malusApi: { id, to: ${JSON.stringify(tableGM.id)}, from, path: "/state?since=0&mode=" + mode } });
      });
      out.push({ from, mode, history: a?.result?.history ?? null, error: a ? (a.error ?? null) : "no answer in 10 s" });
    }
    return out;
  })()`, 15000 + players.length * MODES.length * 11000);
  for (const a of asked) {
    const p = players.find((x) => x.id === a.from), sec = raw[a.mode]?.secrets ?? [];
    if (!a.history) { fail(`2. ${p.name}, ${a.mode}: the Gamemaster window answered`, a.error); continue; }
    const blob = JSON.stringify(a.history);
    const others = sec.filter((x) => x.by !== p.id && x.text && x.i < a.history.length);
    const leaked = others.filter((x) => blob.includes(x.text) || a.history[x.i]?.role !== "hidden");
    check(!leaked.length, `2. ${p.name}, ${a.mode}: none of the ${others.length} secret entries that aren't theirs reached them`,
      leaked.length ? `${leaked.length} came through${a.history.some((e) => e.role === "hidden") ? "" : " (no placeholder at all: the Gamemaster window still runs the old panel, press F5 there)"}` : undefined);
    const own = sec.filter((x) => x.by === p.id && x.i < a.history.length);
    if (own.length) check(own.every((x) => a.history[x.i]?.text === x.text), `2. ${p.name}, ${a.mode}: their own ${own.length} private message(s) still show for them`);
  }
}

// ---------- 3. a player's own panel, in a brand-new browser ----------
const me = players.find((u) => u.name === PLAYER);
if (process.argv.includes("--no-player")) info("3. the fresh-browser player check was skipped (--no-player)");
else if (!me) info(`3. no "${PLAYER}" login: the fresh-browser check was skipped`);
else if (me.active) info(`3. ${PLAYER} is logged in already, so the fresh-browser check was skipped`);
else await freshPlayer(me).catch((e) => fail("3. the fresh-browser player check ran", String(e?.message ?? e)));

console.log(fails ? `${fails} check${fails === 1 ? "" : "s"} FAILED` : "All checks passed.");
process.exit(fails ? 1 : 0);

async function freshPlayer(user) {
  if (!fs.existsSync(EDGE)) throw new Error(`no Edge at ${EDGE}`);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "malus-private-test-"));
  const child = spawn(EDGE, ["--headless=new", `--remote-debugging-port=${PLAYER_PORT}`, `--user-data-dir=${dir}`, "--mute-audio",
    "--window-size=1280,800", "--no-first-run", "--no-default-browser-check", `${FOUNDRY}/join`], { stdio: "ignore", detached: false });
  try {
    const pageAt = async (prefix) => {
      for (let i = 0; i < 60; i++) {
        try { const ps = await (await fetch(`http://127.0.0.1:${PLAYER_PORT}/json`)).json(); const p = ps.find((x) => x.type === "page" && x.url.startsWith(prefix)); if (p) return p; } catch {}
        await sleep(1000);
      }
      throw new Error(`the headless Edge has no page at ${prefix}`);
    };
    const join = await pageAt(`${FOUNDRY}/join`);
    await sleep(2000);
    // Foundry v14's join form, filled as dm-kit/build-test/common-tongue/test-common-tongue.mjs does
    const joined = await evaluate(join, `(async () => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      for (let i = 0; i < 30 && !document.querySelector("select[name=userid], select"); i++) await sleep(500);
      const s = document.querySelector("select[name=userid]") ?? document.querySelector("select");
      if (!s) return "no join form at " + location.pathname;
      const o = [...s.options].find((o) => o.value === ${JSON.stringify(user.id)} || o.textContent.trim() === ${JSON.stringify(PLAYER)});
      if (!o) return "no ${PLAYER} on the join form";
      if (o.disabled) return "${PLAYER} is already logged in";
      s.value = o.value; s.dispatchEvent(new Event("change", { bubbles: true }));
      await sleep(300);
      (document.querySelector("button[name=join]") ?? document.querySelector('button[type="submit"]')).click();
      return "joining";
    })()`, 30000).catch(() => "");                       // the click can take the page away before it answers
    // nothing back means the same: Join was clicked and the page went on to /game (the wait below proves it)
    if (joined && joined !== "joining") throw new Error(joined);
    const page = await pageAt(`${FOUNDRY}/game`);
    let ready = false;
    for (let i = 0; i < 90 && !ready; i++) { ready = await evaluate(page, "!!globalThis.game?.ready", 5000).catch(() => false); if (!ready) await sleep(1000); }
    if (!ready) throw new Error(`${PLAYER} did not reach the game within 90 s`);
    await sleep(8000);                                        // the panel polls every 1.5 s; give it a few rounds
    const others = MODES.flatMap((m) => (raw[m]?.secrets ?? []).filter((x) => x.by !== user.id && x.text).map((x) => x.text));
    const r = await evaluate(page, `(() => {
      const log = document.querySelector("#malus-dm .mdm-log");
      const text = log?.innerText ?? null, secrets = ${JSON.stringify(others)};
      return { self: game.user?.name, gm: game.user?.isGM, entries: log?.children.length ?? null, panel: text !== null,
        leaked: text === null ? null : secrets.filter((s) => text.includes(s)).length };
    })()`, 15000);
    check(r.self === PLAYER && !r.gm, `3. a brand-new headless Edge is in the game as ${PLAYER}`, r.self);
    check(r.panel && r.entries > 0, `3. his Talk to the DM panel drew the conversation (${r.entries ?? 0} entries)`, r);
    check(r.leaked === 0, `3. his panel shows none of the ${others.length} secret entries that aren't his`, `${r.leaked} shown`);
  } finally {
    try {
      const v = await (await fetch(`http://127.0.0.1:${PLAYER_PORT}/json/version`)).json();
      const ws = new WebSocket(v.webSocketDebuggerUrl);
      await new Promise((r) => { ws.onopen = () => { ws.send(JSON.stringify({ id: 1, method: "Browser.close" })); setTimeout(r, 1500); }; ws.onerror = r; });
    } catch { /* already gone */ }
    try { child.kill(); } catch {}
    await sleep(2000);
    try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 1000 }); info("3. the headless player browser is closed and its profile folder deleted"); }
    catch { info(`3. the headless player browser is closed; its profile folder stays in the temp folder: ${dir}`); }
  }
}
