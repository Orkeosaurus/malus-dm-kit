// Fight sounds, Build 2 of the background sounds (spec #174, brief project-files/briefs/background-sounds.md, "Build 2 as
// built"): the files, the channel and the switches, for the PC step. NOTHING is heard: "Fight sounds" is off for the run and
// put back as it was, and the one sound that is started (check 4) starts in the hidden Claude login, which runs muted
// (login-edge.mjs --mute-audio). Which attack, spell and prayer carries which sound is checked beside the pictures, by
// effects/test-effects.mjs and effects/test-magic.mjs with forced dice.
// Run from the clone's top folder with no player in the game, after the deploy, `node tools/fetch-sounds.mjs files` and an F5
// in every open Foundry window (the hidden login restarted: node dm-kit/panel/claude-login.mjs):
//   node dm-kit/build-test/background-sounds/test-fight-sounds.mjs               the checks
//   node dm-kit/build-test/background-sounds/test-fight-sounds.mjs --switch off   "Fight sounds" off, and nothing else
//   node dm-kit/build-test/background-sounds/test-fight-sounds.mjs --switch on    on again: the PC step's last command
// Prints PASS / FAIL / INFO lines; exits 1 if any check failed.
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const NARRATOR = path.join(HERE, "..", "..", "voice", "foundry-module", "malus-narrator");
const E = await import(pathToFileURL(path.join(NARRATOR, "effects.js")).href);
const { FILES } = await import(pathToFileURL(path.join(NARRATOR, "effects-sounds.js")).href);
const { findGamePage, evaluate } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href)
  .catch(() => { console.log("FAIL run this from the clone's top folder (tools/claude-login.mjs not found)"); process.exit(1); });

let fails = 0;
const pass = (what) => console.log(`PASS ${what}`);
const fail = (what, got) => { fails++; console.log(`FAIL ${what}${got !== undefined ? `\n     got: ${typeof got === "string" ? got : JSON.stringify(got)}` : ""}`); };
const info = (what) => console.log(`INFO ${what}`);
const check = (ok, what, got) => (ok ? pass(what) : fail(what, got));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const found = await findGamePage();
if (!found.page) { console.log(`FAIL ${found.why}`); process.exit(1); }
const ev = (expr, ms = 30000) => evaluate(found.page, expr, ms);
const inPage = (fn, arg = null, ms = 60000) => ev(`(${fn.toString()})(${JSON.stringify(arg)})`, ms);
const setSwitch = (on) => ev(`game.settings.set("malus-narrator", "fightSounds", ${on}).then(() => game.settings.get("malus-narrator", "fightSounds"))`).catch((e) => String(e?.message ?? e));

if (process.argv.includes("--switch")) {
  const to = process.argv[process.argv.indexOf("--switch") + 1];
  if (!["on", "off"].includes(to)) { console.log("FAIL --switch takes on or off"); process.exit(1); }
  const r = await setSwitch(to === "on"), ok = r === (to === "on");
  console.log(ok ? `PASS "Fight sounds" is ${to}` : `FAIL the setting could not be set (${r}): has this login been reloaded since the deploy?`);
  process.exit(ok ? 0 : 1);
}

// ---------- 0. what the build relies on ----------
const facts = await ev(`(() => ({ players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name), windows: game.users.filter((u) => u.active).map((u) => u.name),
  build: globalThis.MalusEffects?.build ?? null, on: globalThis.MalusEffects?.soundsOn?.() ?? null, pack: game.modules.get("wfrp4e-sounds")?.active ?? null, tools: !!game.modules.get("wfrp4e-tools") }))()`);
info(`windows in: ${facts.windows.join(", ")}`);
if (facts.players.length) { fail("0. no player is in the game", facts.players); process.exit(1); }
check(facts.build === E.BUILD, `0. this login runs ${E.BUILD}`, facts.build);
if (facts.build !== E.BUILD) process.exit(1);
let engine;
try { engine = await ev(`MalusEffects.ask("state")`, 20000); } catch (e) { engine = { error: e.message }; }
check(engine?.build === E.BUILD, `0. the engine's window (${engine?.user ?? "?"}) runs it too (else F5 it)`, engine?.build ?? engine);
check(facts.pack !== true && !facts.tools, "0. the sound pack's module is not switched on, and WFRP4e - Tools is not there", { pack: facts.pack, tools: facts.tools });
const pin = spawnSync(process.execPath, [path.resolve("tools/wfrp-sounds/install.mjs"), "check"], { encoding: "utf8", timeout: 60000, windowsHide: true });
check(/; as pinned/.test(pin.stdout) && /Tools is not installed/.test(pin.stdout), "0. install.mjs check: the pack is there as pinned, WFRP4e - Tools is not", `${pin.stdout}${pin.stderr}`.slice(0, 600));

if (facts.on) await setSwitch(false);
try {
  // Foundry keeps a window's sound locked until a key or a click, and a locked window has no environment channel and never
  // finishes a decode (the PC, 2026-12-30, test-beds.mjs). One key nobody has.
  if (await ev("!!game.audio?.locked")) {
    const { cdp } = await import("../effects/fx-lib.mjs");
    for (const type of ["keyDown", "keyUp"]) await cdp(found.page, "Input.dispatchKeyEvent", { type, key: "F24", code: "F24", windowsVirtualKeyCode: 135 }).catch(() => null);
    await sleep(1500);
    info(`this login's sound was locked: one F24 key press sent, ${(await ev("!!game.audio?.locked")) ? "STILL locked" : "free now"}`);
  }

  // ---------- 1. every file ----------
  const files = await ev("MalusEffects.decodeSounds()", 120000);
  check(files.length === Object.keys(FILES).length, `1. all ${Object.keys(FILES).length} files of the table were tried`, files.length);
  check(files.every((f) => f.ok), "1. each is on this PC and decodes in this login", files.filter((f) => !f.ok));
  check(files.every((f) => !f.ok || (f.seconds > 0 && f.seconds < 15)), "1. each is a short sound", files.filter((f) => f.ok && !(f.seconds > 0 && f.seconds < 15)));

  // ---------- 2. the world's switch ----------
  check(await ev("MalusEffects.soundsOn() === false"), '2. "Fight sounds" is off for this run, and the module reads it so');

  // ---------- 3. a player with their own switch off ----------
  const who = await inPage(async () => {
    const u = game.users.find((x) => !x.isGM && !x.active);
    if (!u) return { error: "no player login to try it on" };
    const was = u.getFlag("malus-narrator", "effects") ?? null, put = async (v) => { await u.unsetFlag("malus-narrator", "effects"); if (v) await u.setFlag("malus-narrator", "effects", v); };
    const at = () => { const a = MalusEffects.audience(); return { effects: a.effects.includes(u.id), sounds: a.sounds.includes(u.id) }; };
    const out = { user: u.name, before: was };
    try {
      await put({ off: false, noShake: false, noSound: false }); out.on = at();
      await put({ off: false, noShake: false, noSound: true }); out.mine = at();
      await put({ off: true, noShake: false, noSound: false }); out.off = at();
    } finally { await put(was); }
    out.after = u.getFlag("malus-narrator", "effects") ?? null;
    return out;
  });
  if (who.error) fail("3. a player login to switch", who.error);
  else {
    check(who.on.effects && who.on.sounds, "3. a player with both switches on sees and hears", who);
    check(who.mine.effects && !who.mine.sounds, '3. with "Play fight sounds on my screen" off they see and do not hear', who);
    check(!who.off.effects && !who.off.sounds, '3. with "Show effects on my screen" off they do neither', who);
    check(JSON.stringify(who.after) === JSON.stringify(who.before), `3. ${who.user}'s own switches are as they were`, { before: who.before, after: who.after });
  }

  // ---------- 4. one sound started, in this muted login: the Environment slider's channel, its level, its skipped start ----------
  const one = await inPage(async () => {
    const S = await import("/modules/malus-narrator/effects-sounds.js"), sound = Object.keys(S.FILES).find((k) => S.FILES[k].skip) ?? Object.keys(S.FILES)[0];
    const s = await S.loadSound(sound), want = S.levelOf(sound, "hit");
    await S.startSound(s, { sound, kind: "hit" });
    await new Promise((r) => setTimeout(r, 60));
    const out = { sound, want, playing: s.playing, volume: Math.round(s.volume * 100) / 100, environment: s.context === game.audio.environment, skip: S.FILES[sound].skip ?? 0, at: Math.round(1000 * s.currentTime) };
    await s.stop();
    return out;
  }).catch((e) => ({ error: e.message }));
  check(one.playing === true && Math.abs(one.volume - one.want) < 0.02, "4. a started sound plays at the level the table works out", one);
  check(one.environment === true, "4. it plays on the Environment channel, so each player's Environment slider rules it", one);
  info(`4. ${JSON.stringify(one)}`);
} finally {
  if (facts.on) { const r = await setSwitch(true); check(r === true, '"Fight sounds" is on again, as it was', r); }
  else info('"Fight sounds" was off before this run, and stays off: --switch on turns it on');
}
console.log(fails ? `FAILED: ${fails}` : "ALL PASS");
process.exit(fails ? 1 : 0);
