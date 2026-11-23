// Effects you can see, Build 1 (issue #50, brief project-files/briefs/effects-you-can-see.md, section 3 and check 2):
// switches Automated Animations off in the Malus world, after a world backup, and keeps it installed (Dustin,
// 2026-11-23: our own code plays the fight effects, so nothing plays twice).
// Why a script on the hidden Claude login and not a World CLI change file: a module switch is the core setting
// "core.moduleConfiguration", not a document, and World CLI changes documents only (repo CLAUDE.md, "Changing the
// world"). This is the route premium-module.mjs takes to switch modules on.
// Run from the clone's top folder, with no player in the game:
//   node dm-kit/build-test/effects/switch-off-aa.mjs           back up the world, switch it off, reload, check
//   node dm-kit/build-test/effects/switch-off-aa.mjs --undo    switch it back on (and Fight effects must then go off)
// What it does: tools/game-on.mjs must say "off"; prints what Automated Animations has (on or off, version, any world
// settings stored for it); if it is already as asked, says so and stops. Otherwise: a world backup (tools/world-cli/pc.mjs
// backupWorld, the copy World CLI's runs take), a reload of the hidden login with the console watched (the errors a
// load shows before the change), the switch, a second reload watched the same way, and the checks: the module is
// off and still installed, and the load after the switch shows no console error the load before it did not.
// Dustin's Gamemaster window is his to reload (F5): it keeps Automated Animations until then.
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";

// the clone's top folder is where this runs from: on the PC dm-kit/ is a junction, so this file's own path leads to
// the live Malus DM folder, not the clone (the first PC step, 2026-11-23)
const REPO = path.resolve(".");
if (!fs.existsSync(path.join(REPO, "tools", "claude-login.mjs"))) { console.log("FAIL run this from the clone's top folder (tools/claude-login.mjs not found)"); process.exit(1); }
const { findGamePage, evaluate } = await import(pathToFileURL(path.join(REPO, "tools", "claude-login.mjs")).href);
const UNDO = process.argv.includes("--undo");
const ID = "autoanimations";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const pass = (what, more) => console.log(`PASS ${what}${more ? `: ${more}` : ""}`);
const fail = (what, got) => { fails++; console.log(`FAIL ${what}${got !== undefined ? `\n     got: ${typeof got === "string" ? got : JSON.stringify(got)}` : ""}`); };
const info = (what) => console.log(`INFO ${what}`);
const check = (ok, what, got) => (ok ? pass(what) : fail(what, got));
const stop = (why) => { fail(why); console.log(`${fails} check(s) FAILED`); process.exit(1); };

const on = spawnSync(process.execPath, [path.join(REPO, "tools", "game-on.mjs")], { encoding: "utf8" }).stdout.trim();
if (on !== "off") stop(`players out of the game (tools/game-on.mjs says "${on}")`);
let page = (await findGamePage()).page;
if (!page) stop("the hidden Claude login in the Malus world");

const STATE = `(() => { const m = game.modules.get(${JSON.stringify(ID)});
  return { world: game.world?.id, ready: !!game.ready, installed: !!m, active: !!m?.active, version: m?.version ?? null,
    configured: game.settings.get("core", "moduleConfiguration")?.[${JSON.stringify(ID)}] ?? null,
    stored: (game.settings.storage.get("world")?.contents ?? []).filter((s) => String(s.key).startsWith(${JSON.stringify(ID + ".")})).map((s) => s.key),
    fightEffects: (() => { try { return game.settings.get("malus-narrator", "fightEffects"); } catch { return null; } })(),
    players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name) }; })()`;

// a reload of the hidden login, its console watched over CDP until the world is ready and a few seconds more:
// the errors and uncaught exceptions it showed, as text
function watchedReload(target, settleMs = 8000) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(target.webSocketDebuggerUrl);
    const errors = [];
    let id = 0, done = false;
    const send = (method, params = {}) => ws.send(JSON.stringify({ id: ++id, method, params }));
    const end = (v) => { if (done) return; done = true; clearTimeout(cap); try { ws.close(); } catch {} resolve(v); };
    const cap = setTimeout(() => end({ errors, ready: false }), 120000);
    ws.onopen = () => { send("Runtime.enable"); send("Log.enable"); setTimeout(() => send("Page.reload", { ignoreCache: false }), 300); };
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.method === "Runtime.exceptionThrown") errors.push(String(m.params?.exceptionDetails?.exception?.description ?? m.params?.exceptionDetails?.text ?? "exception").split("\n")[0]);
      if (m.method === "Runtime.consoleAPICalled" && m.params?.type === "error") errors.push((m.params.args ?? []).map((a) => a.value ?? a.description ?? "").join(" ").split("\n")[0]);
      if (m.method === "Log.entryAdded" && m.params?.entry?.level === "error") errors.push(String(m.params.entry.text ?? "").split("\n")[0]);
    };
    ws.onerror = () => reject(new Error("CDP connection failed"));
    // ready: poll on a second connection until game.ready, then let the late modules settle
    (async () => {
      await sleep(4000);
      const t = Date.now() + 110000;
      while (Date.now() < t && !done) {
        const p = (await findGamePage()).page;
        try { if (p && (await evaluate(p, "!!globalThis.game?.ready", 4000))) { page = p; await sleep(settleMs); return end({ errors, ready: true }); } } catch {}
        await sleep(1500);
      }
    })();
  });
}
const short = (list) => [...new Set(list.map((e) => e.replace(/\d{2,}/g, "#").slice(0, 200)))];

let s = await evaluate(page, STATE, 15000);
if (s.world !== "malus") stop(`the Malus world is running (got ${s.world})`);
if (!s.installed) stop("Automated Animations is installed");
info(`Automated Animations ${s.version}: ${s.active ? "on" : "off"}; world settings stored for it: ${s.stored.join(", ") || "none (never set up)"}; Fight effects ${s.fightEffects}`);
const want = UNDO;   // on with --undo, else off
if (s.active === want) { pass(`Automated Animations is already ${want ? "on" : "off"}: nothing to do`); process.exit(0); }

try {
  const pc = await import(pathToFileURL(path.join(REPO, "tools", "world-cli", "pc.mjs")).href);
  const b = pc.backupWorld();
  pass("world backed up", `${b.path} (${b.files} files)`);
} catch (e) { stop(`world backup: ${e.message}`); }

const before = await watchedReload(page);
if (!before.ready) stop("the hidden login came back from the first reload");
info(`console errors on a load before the change: ${before.errors.length}${before.errors.length ? `\n     ${short(before.errors).join("\n     ")}` : ""}`);

const set = await evaluate(page, `(async () => { const c = foundry.utils.deepClone(game.settings.get("core", "moduleConfiguration"));
  c[${JSON.stringify(ID)}] = ${JSON.stringify(want)}; await game.settings.set("core", "moduleConfiguration", c); return c[${JSON.stringify(ID)}]; })()`, 30000);
check(set === want, `core.moduleConfiguration now has ${ID}: ${want}`, set);

const after = await watchedReload(page);
if (!after.ready) stop("the hidden login came back from the reload after the switch");
s = await evaluate(page, STATE, 15000);
check(s.installed && s.active === want, `Automated Animations is ${want ? "on" : "off"} after the reload, and still installed`, s);
const was = new Set(short(before.errors));
const fresh = short(after.errors).filter((e) => !was.has(e));
check(!fresh.length, "the world loads with no new console error", fresh);
info(`console errors on the load after the change: ${after.errors.length}`);
if (want && s.fightEffects !== false) info("WARNING: Automated Animations is back on while Fight effects is on: an attack can show twice. Switch one off.");
info("Dustin's Gamemaster window keeps the old module list until it is reloaded (F5).");
console.log(fails ? `${fails} check(s) FAILED` : "all checks passed");
process.exit(fails ? 1 : 0);
