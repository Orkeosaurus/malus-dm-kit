// The gaps #110's first practice night showed (brief project-files/briefs/rule-zero-check-gaps.md, "How to check it
// worked"): a stand-in's attack from the sheet is its weapon's roll, which code fights, and the practice checks call
// neither that attack nor a sheet parry an unasked roll. Run from the clone's top folder with no player in the game,
// after the push is in:
//   node dm-kit/build-test/rule-zero-gaps/test-rule-zero-gaps.mjs             checks 1 to 4, then the sandbox reset
//   node dm-kit/build-test/rule-zero-gaps/test-rule-zero-gaps.mjs --keep      the same, without the reset at the end
//   node dm-kit/build-test/rule-zero-gaps/test-rule-zero-gaps.mjs --records   check 1 only (no Foundry)
//   1. Saved nights checked again by today's checks (practice_checks.py), no Foundry: night 2026-12-15_2354's two false
//      own-roll breaks are gone (Gundrik's Melee attack on Goblin 1 on his own turn, and his sheet parry), and that
//      attack is a sheet-attack note (code never fought it); every own-roll and sheet-attack row of 2354, 0051 and the
//      newest night is printed, to be read.
//   2. In Foundry, the sandbox fight of ../fight-engine (the hub, a sandbox copy, a "Test Bandit", both on the tracker),
//      the engine quiet (its lines kept, no DM turn), the copy's player window opened headless: on the copy's turn,
//      practice.js's own act() with {roll: "attack on Test Bandit", unasked: true} rolls the copy's weapon at the Bandit
//      ("rolled an attack with <weapon> at Test Bandit from the sheet"), and the engine's line says the copy attacked
//      the Bandit.
//   3. On the Bandit's turn the same act() is the skill as ever ("rolled attack on ... from the sheet", or refused, as
//      no skill has that name): no attack line.
//   4. On the copy's turn again, "Melee (Brawling) attack on Test Bandit" is bare hands: the system's Unarmed item, not
//      the weapon in hand. The dice are set (the blow 05, the Bandit's defence 98), so it lands and the line gives its
//      damage; nothing is put on the copy's sheet.
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MODULE = path.join(HERE, "..", "..", "voice", "foundry-module", "malus-narrator");
const PRACTICE = /export const BUILD = "([^"]+)"/.exec(fs.readFileSync(path.join(MODULE, "practice-engine.js"), "utf8"))?.[1] ?? null;
const KEEP = process.argv.includes("--keep");
const RECORDS = process.argv.includes("--records");
const KIT = path.resolve("dm-kit");
const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const PORT = 9345;
const J = (x) => { try { return JSON.stringify(x); } catch { return String(x); } };
const esc = (x) => String(x).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// ---------- 1. saved nights, by today's checks (its own helpers: fight-lib.mjs needs the hidden login at import) ----------
let fails1 = 0;
const out1 = (ok, what, got) => { if (!ok) fails1++; console.log(`${ok ? "PASS" : "FAIL"} ${what}${ok || got === undefined ? "" : `\n     got: ${typeof got === "string" ? got : J(got)}`}`); };
const night = (name) => path.join(KIT, "panel", "logs", "practice", name);
function recheck(dir) {
  const py = process.platform === "win32" ? "python" : "python3";
  const r = spawnSync(py, ["practice_checks.py", dir], { cwd: path.join(KIT, "panel"), encoding: "utf8", timeout: 120000 });
  if (r.status !== 0) return { error: String(r.stderr ?? "").slice(0, 400) };
  return { rows: String(r.stdout ?? "").split(/\r?\n/).filter(Boolean).map((l) => l.split("\t")) };
}
const hhmm = (t) => { const d = new Date(Number(String(t).replace("t=", "")) * 1000); return isNaN(d) ? "?" : d.toTimeString().slice(0, 8); };
{
  const d2354 = night("2026-12-15_2354");
  if (!fs.existsSync(d2354)) out1(false, "1. night 2026-12-15_2354's records are on the PC", d2354);
  else {
    const r = recheck(d2354);
    if (r.error) out1(false, "1. practice_checks.py ran on 2354", r.error);
    else {
      const rows = r.rows;
      for (const [label, chk, weight, what, line, t] of rows.filter((x) => ["own-roll", "sheet-attack"].includes(x[1])))
        console.log(`INFO 1. 2354 ${label}, ${hhmm(t)}: ${chk} ${weight}: ${what}${line ? ` | ${line}` : ""}`);
      const falseBreak = rows.filter(([, chk, weight, what]) => chk === "own-roll" && weight === "break" && /^Gundrik/.test(what) && /Melee \(Basic\)/.test(what));
      out1(!falseBreak.length, "1. 2354: no own-roll break on Gundrik's Melee attack on his turn or his sheet parry", falseBreak.map((x) => x[3]));
      const note = rows.find(([, chk, weight, what]) => chk === "sheet-attack" && weight === "note" && /^Gundrik/.test(what));
      out1(!!note, "1. 2354: Gundrik's attack on his own turn is a sheet-attack note (code never fought it)", rows.map((x) => `${x[1]} ${x[2]} ${x[3]}`));
    }
  }
  const logs = path.join(KIT, "panel", "logs", "practice");
  const newest = fs.existsSync(logs) ? fs.readdirSync(logs).filter((n) => /^\d{4}-\d\d-\d\d_\d{4}$/.test(n)).sort().at(-1) : null;
  for (const n of [...new Set(["2026-12-15_0051", newest].filter(Boolean))]) {
    if (!fs.existsSync(night(n))) { console.log(`INFO 1. no records of night ${n}`); continue; }
    const r = recheck(night(n));
    if (r.error) { out1(false, `1. practice_checks.py ran on ${n}`, r.error); continue; }
    const rows = r.rows.filter((x) => ["own-roll", "sheet-attack"].includes(x[1]));
    console.log(`INFO 1. ${n}: ${rows.length} own-roll or sheet-attack row(s)${rows.length ? ":" : ""}`);
    for (const [label, chk, weight, what, line, t] of rows) console.log(`INFO 1.   ${label}, ${hhmm(t)}: ${chk} ${weight}: ${what}${line ? ` | ${line}` : ""}`);
  }
}
if (RECORDS) { console.log(fails1 ? `${fails1} check(s) FAILED` : "all checks passed"); process.exit(fails1 ? 1 : 0); }

// ---------- 2 and 3: the sandbox ----------
const { sleep, fail, info, check, finish, ev, inPage, ready, setupFight, backToStart } = await import("../fight-engine/fight-lib.mjs");
const { evaluate, FOUNDRY } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href);
for (let i = 0; i < fails1; i++) fail("(check 1, above)");
const engine = () => ev(`MalusFight.ask("state")`, 15000);
const quiet = (on) => ev(`MalusFight.ask("quiet", ${on ? "true" : "false"})`, 15000);
const linesSince = async (t0) => ((await engine()).lines ?? []).filter((l) => l.at >= t0).map((l) => l.text);
const setTurn = (name) => inPage(async (name) => { const c = game.combats.find((x) => x.getFlag("world", "fightTest"));
  const i = c.turns.findIndex((t) => t.name === name); if (i < 0) return false; if (c.turn !== i) await c.update({ turn: i }); return true; }, name);

const { prevScene } = await ready();
const setup = await setupFight();
if (setup.error) { fail("set-up", setup.error); await backToStart(prevScene, { keep: true }); finish(); }
const C = setup.pc, FOE = setup.foe.name;
const first = C.name.replace(/\s*\(Tutorial\)\s*$/i, "").split(/\s+/)[0];
info(`the copy: ${C.name} (${C.token}, ${C.weaponName} in hand), played by ${C.player ?? "nobody"}; the foe: ${FOE} on ${setup.hub}`);

let child = null, dir = null, P = null;
const pv = (expr, ms = 30000) => evaluate(P, expr, ms);
const inPlayer = (fn, arg = null, ms = 60000) => pv(`(${fn.toString()})(${JSON.stringify(arg)})`, ms);
async function openPlayer(name) {
  if (!fs.existsSync(EDGE)) throw new Error(`no Edge at ${EDGE}`);
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "malus-gaps-test-"));
  child = spawn(EDGE, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${dir}`, "--mute-audio",
    "--window-size=1400,900", "--no-first-run", "--no-default-browser-check", `${FOUNDRY}/join`], { stdio: "ignore" });
  const pageAt = async (prefix) => {
    for (let i = 0; i < 60; i++) {
      try { const ps = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); const p = ps.find((x) => x.type === "page" && x.url.startsWith(prefix)); if (p) return p; } catch {}
      await sleep(1000);
    }
    throw new Error(`the headless Edge has no page at ${prefix}`);
  };
  const join = await pageAt(`${FOUNDRY}/join`);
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
  P = await pageAt(`${FOUNDRY}/game`);
  let ok = false;
  for (let i = 0; i < 90 && !ok; i++) { ok = await pv("!!globalThis.game?.ready && !!globalThis.canvas?.ready && !!globalThis.MalusOffers", 5000).catch(() => false); if (!ok) await sleep(1000); }
  if (!ok) throw new Error(`${name} did not reach the game (with the panel loaded) within 90 s`);
  await sleep(4000);
}
async function closePlayer() {
  try {
    const v = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json();
    const ws = new WebSocket(v.webSocketDebuggerUrl);
    await new Promise((r) => { ws.onopen = () => { ws.send(JSON.stringify({ id: 1, method: "Browser.close" })); setTimeout(r, 1500); }; ws.onerror = r; });
  } catch {}
  try { child?.kill(); } catch {}
  child = null;
  await sleep(3000);
  try { if (dir) fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 1000 }); } catch {}
}
// practice.js's own hands, in the player's window (as ../open-tests does for moves)
const act = (a) => inPlayer(async (a) => String(await (await import("/modules/malus-narrator/practice.js"))._test.act(a)), a, 60000);
// fight.js resultLine, after its "[Fight, from the DM Helper ...]" tag: "<copy> attacked <foe> (...)" or "shot at"
const ATTACKED = new RegExp(`\\b${esc(first)}\\b[^.]*? (?:attacked|shot at) ${esc(FOE)}\\b`);

try {
  if (!C.player) throw new Error("the sandbox copy has no player login");
  await quiet(true);
  await openPlayer(C.player);
  info(`${C.player} is in the game from a headless Edge`);
  const build = await inPlayer(async () => (await import("/modules/malus-narrator/practice-engine.js")).BUILD);
  check(build === PRACTICE, `0. the player's window runs the pushed practice engine (${PRACTICE})`, build);
  // the player's typed lines reach no DM (no line is typed here, but a roll's own message must not wake one either)
  await pv("globalThis.MalusChatLines?.dry?.(true) ?? null").catch(() => null);

  // ---------- 2. on the copy's turn: the weapon at the Bandit, fought by code ----------
  await setTurn(C.token);
  await sleep(3000);
  let t0 = Date.now();
  const word = await act({ roll: `attack on ${FOE}`, unasked: true });
  // the weapon is practice-engine.js sheetAttack's pick (the first melee weapon in hand, a shield last), so any name
  check(new RegExp(`^rolled an attack with .+ at ${esc(FOE)} from the sheet$`).test(word),
    `2. on the copy's turn its stand-in's attack is a weapon's roll at the Bandit (${C.weaponName} in hand): "${word}"`, word);
  let line = null;
  for (let i = 0; i < 30 && !line; i++) { await sleep(1000); line = (await linesSince(t0)).find((l) => ATTACKED.test(l)) ?? null; }
  check(!!line, "2. the engine fought it: its line says the copy attacked the Bandit", await linesSince(t0));
  if (line) info(`2. ${line.split("\n")[0].slice(0, 300)}`);

  // ---------- 3. on the Bandit's turn: the skill as ever, no attack ----------
  await sleep(2000);
  await setTurn(FOE);
  await sleep(3000);
  t0 = Date.now();
  const word3 = await act({ roll: `attack on ${FOE}`, unasked: true });
  check(/^rolled attack on /i.test(word3) || /^refused/.test(word3), `3. off its turn the same words roll no weapon: "${word3}"`, word3);
  await sleep(10000);
  const after = (await linesSince(t0)).filter((l) => ATTACKED.test(l));
  check(!after.length, "3. and the engine fought nothing", after);

  // ---------- 4. bare hands (night 2354's Lambert, who has no weapon) ----------
  await setTurn(C.token);
  await sleep(3000);
  const gear = () => inPlayer((id) => game.actors.get(id)?.itemTypes?.weapon?.map((w) => w.name).sort() ?? null, C.id);
  const before = await gear();
  await ev(`MalusFight.ask("force", ${J([{ roll: 98 }])})`, 15000);
  // the stand-in's own die, in its window: act() asks the actor for the test, and the dice go on it before it is rolled
  await inPlayer((id) => {
    const a = game.actors.get(id), was = a.setupWeapon;
    a.setupWeapon = async function (...x) { delete a.setupWeapon; const t = await was.apply(a, x); MalusFight.forcedRoll(t); return t; };
    return MalusFight.forceHere([{ roll: 5, hitloc: 50 }]);
  }, C.id);
  t0 = Date.now();
  const word4 = await act({ roll: `Melee (Brawling) attack on ${FOE}`, unasked: true });
  check(new RegExp(`^rolled an attack with Unarmed at ${esc(FOE)} from the sheet$`).test(word4),
    `4. a Brawling attack is bare hands, not the ${C.weaponName} in hand: "${word4}"`, word4);
  line = null;
  for (let i = 0; i < 30 && !line; i++) { await sleep(1000); line = (await linesSince(t0)).find((l) => ATTACKED.test(l)) ?? null; }
  check(!!line && /\(Unarmed\)/.test(line), "4. the engine fought it: its line says the copy attacked the Bandit (Unarmed)", line ?? await linesSince(t0));
  check(!!line && /Hit, [^:]+: \d+ damage/.test(line), "4. the blow landed and its damage was worked out", line);
  if (line) info(`4. ${line.split("\n")[0].slice(0, 500)}`);
  const now = await gear();
  check(!!before && J(before) === J(now), "4. no weapon was added to the copy's sheet", { before, now });
} catch (e) {
  fail("the test ran to its end", String(e?.stack ?? e?.message ?? e));
} finally {
  if (child) { await closePlayer(); info("the headless player browser is closed"); }
  await ev(`MalusFight.ask("force", [])`, 15000).catch(() => {});
  await quiet(false).catch(() => {});
  await backToStart(prevScene, { keep: KEEP });
}
finish();
