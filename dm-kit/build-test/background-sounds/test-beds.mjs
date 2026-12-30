// Background sounds, Build 1 (spec #174, brief project-files/briefs/background-sounds.md, "Build 1's PC step"): the real
// test, for the PC step. It plays NOTHING: the world setting "Background sounds" is switched off for the run and put
// back as it was at the end, the named sound is asked as a test (no window plays it), and files are only decoded.
// Run from the clone's top folder with no player in the game, after the deploy, a restart of the hidden login
// (`node dm-kit/panel/claude-login.mjs`: it must run the new module code), `node tools/wfrp-sounds/install.mjs files`
// (from PowerShell: Git Bash's tar cannot read a C: path), `node tools/fetch-sounds.mjs files` and an F5 in every
// open Foundry window:
//   node dm-kit/build-test/background-sounds/test-beds.mjs --switch off   first, once the hidden login runs the new code and before
//                                                                     any other window is reloaded: no window plays a bed in the test
//   node dm-kit/build-test/background-sounds/test-beds.mjs --switch on    last, after ALL PASS: the sounds are live for Dustin's ears
//   node dm-kit/build-test/background-sounds/test-beds.mjs            checks 1 to 6; changes one flag on one sandbox map and puts it back
//   node dm-kit/build-test/background-sounds/test-beds.mjs --doors    after those, the one-off change: a world backup, then every door
//                                                                     that has no sound gets one (Scene Maker door-sounds, all scenes)
// Why --doors is a script and not a world change file: a change file names each thing it changes, and which walls are
// doors without a sound is only known by reading every scene; nothing but a wall's doorSound is written.
// Not checked here, on purpose (PC tests play no sound): that a bed mood starts no YouTube track and a people place
// keeps its own (the node tests show it; Dustin's ears at a sandbox night are the last word).
// Prints PASS / FAIL / INFO lines; exits 1 if any check failed.
import path from "node:path";
import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const NARRATOR = path.join(HERE, "..", "..", "voice", "foundry-module", "malus-narrator");
const E = await import(pathToFileURL(path.join(NARRATOR, "beds-engine.js")).href);
const { findGamePage, evaluate } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href)
  .catch(() => { console.log("FAIL run this from the clone's top folder (tools/claude-login.mjs not found)"); process.exit(1); });
const DOORS = process.argv.includes("--doors");

let fails = 0;
const pass = (what) => console.log(`PASS ${what}`);
const fail = (what, got) => { fails++; console.log(`FAIL ${what}${got !== undefined ? `\n     got: ${typeof got === "string" ? got : JSON.stringify(got)}` : ""}`); };
const info = (what) => console.log(`INFO ${what}`);
const check = (ok, what, got) => (ok ? pass(what) : fail(what, got));

const found = await findGamePage();
if (!found.page) { console.log(`FAIL ${found.why}`); process.exit(1); }
const ev = (expr, ms = 30000) => evaluate(found.page, expr, ms);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function cdp(method, params = {}) {
  return new Promise((ok, no) => {
    const ws = new WebSocket(found.page.webSocketDebuggerUrl), t = setTimeout(() => { ws.close(); no(new Error(`${method}: no answer`)); }, 15000);
    ws.onopen = () => ws.send(JSON.stringify({ id: 1, method, params }));
    ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id !== 1) return; clearTimeout(t); ws.close(); if (m.error) no(new Error(m.error.message)); else ok(m.result); };
    ws.onerror = () => { clearTimeout(t); no(new Error(`${method}: no connection`)); };
  });
}

// --switch off | on: only sets the world setting and ends (off before the other windows reload, on after a PASS)
if (process.argv.includes("--switch")) {
  const to = process.argv[process.argv.indexOf("--switch") + 1];
  if (!["on", "off"].includes(to)) { console.log("FAIL --switch takes on or off"); process.exit(1); }
  const r = await ev(`game.settings.set("malus-narrator", "bedsOn", ${to === "on"}).then(() => game.settings.get("malus-narrator", "bedsOn"))`).catch((e) => String(e?.message ?? e));
  console.log(r === (to === "on") ? `PASS "Background sounds" is ${to}` : `FAIL the setting could not be set (${r}): has this login been reloaded since the deploy?`);
  process.exit(r === (to === "on") ? 0 : 1);
}

// ---------- 0. what the build relies on ----------
const facts = await ev(`(async () => {
  const B = globalThis.MalusBeds, Sound = foundry.audio?.Sound;
  const data = await (await fetch("worlds/" + game.world.id + "/dm-helper/sound-beds.json?t=" + Date.now(), { cache: "no-store" })).json().catch(() => null);
  return { foundry: game.version, self: game.user.name, players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name),
    windows: game.users.filter((u) => u.active).map((u) => u.name), build: B?.build ?? null, on: game.settings.get("malus-narrator", "bedsOn"),
    api: { play: typeof foundry.audio?.AudioHelper?.play, load: typeof Sound?.prototype?.load, fade: typeof Sound?.prototype?.fade, stop: typeof Sound?.prototype?.stop,
      environment: !!game.audio?.environment },
    doorSounds: Object.keys(CONFIG.Wall?.doorSounds ?? {}), dataBad: data && B ? B.engine.check(data) : ["sound-beds.json did not load"],
    sandbox: game.scenes.filter((s) => s.getFlag("world", "tutorial") && !s.getFlag("world", "buildBin")).map((s) => ({ id: s.id, name: s.name, mood: s.getFlag("world", "soundscape")?.mood ?? null })),
    macro: !!game.macros.getName("Sounds") };
})()`);
info(`Foundry ${facts.foundry}, login ${facts.self}, windows in: ${facts.windows.join(", ")}`);
if (facts.players.length) { fail("0. no player is in the game", facts.players); process.exit(1); }
check(facts.build === E.BUILD, `0. this login runs ${E.BUILD} (else press F5 in it: node tools/start-foundry.mjs brings it back)`, facts.build);
if (facts.build !== E.BUILD) process.exit(1);
// Foundry keeps a window's sound locked until a key or a click: the hidden login gets none by itself, and a locked
// window has no environment channel and never finishes a decode (found on the PC, 2026-12-30). One key nobody has.
if (await ev("!!game.audio?.locked")) {
  for (const type of ["keyDown", "keyUp"]) await cdp("Input.dispatchKeyEvent", { type, key: "F24", code: "F24", windowsVirtualKeyCode: 135 }).catch(() => null);
  await sleep(1500);
  facts.api.environment = await ev("!!game.audio?.environment");
  info(`this login's sound was locked: one F24 key press sent, ${(await ev("!!game.audio?.locked")) ? "STILL locked" : "free now"}`);
}
check(facts.api.play === "function" && facts.api.load === "function" && facts.api.fade === "function" && facts.api.stop === "function" && facts.api.environment,
  "0. Foundry's sound calls the beds use are there (AudioHelper.play, Sound load, fade, stop, the environment channel)", facts.api);
const WANT_DOORS = ["woodBasic", "woodCreaky", "woodHeavy", "stoneBasic", "metal"];
check(WANT_DOORS.every((k) => facts.doorSounds.includes(k)), "0. Foundry has the five door sounds the Scene Maker gives", { missing: WANT_DOORS.filter((k) => !facts.doorSounds.includes(k)), has: facts.doorSounds });
check(!facts.dataBad.length, "0. sound-beds.json in the world folder is whole", facts.dataBad);
check(facts.macro, '0. the "Sounds" macro is in the world');
check(facts.sandbox.length > 0, "0. there are sandbox maps to test on", facts.sandbox);
if (!facts.sandbox.length) process.exit(1);

const wasOn = facts.on;
await ev(`game.settings.set("malus-narrator", "bedsOn", false).then(() => true)`);
info(`"Background sounds" was ${wasOn ? "on" : "off"}: off for the run`);
try {
  // ---------- 2. the same plan in every window ----------
  const list = [];
  for (const s of facts.sandbox) for (const hour of [12, 0]) for (const weather of [null, "rain"]) list.push({ sceneId: s.id, over: { hour, weather } });
  const mine = await ev(`(async () => { const out = []; for (const x of ${JSON.stringify(list)}) out.push((await MalusBeds.planFor(x.over, x.sceneId)).words); return out; })()`);
  const others = await ev(`MalusBeds.ask(${JSON.stringify(list)}, 5000)`, 20000);
  for (const s of facts.sandbox) {
    const i = list.findIndex((x) => x.sceneId === s.id);
    info(`${s.name} (mood ${s.mood ?? "none"}): noon ${mine[i]} | noon, rain ${mine[i + 1]} | midnight ${mine[i + 2]} | midnight, rain ${mine[i + 3]}`);
  }
  check(mine.length === list.length && mine.every((w) => typeof w === "string"), `2. this window has a plan for each of the ${facts.sandbox.length} sandbox maps at noon and midnight, dry and in rain`);
  if (!others.length) info("2. no other window is in the game: nothing to compare the plans with");
  for (const o of others) check(o.build === E.BUILD && JSON.stringify(o.plans) === JSON.stringify(mine), `2. ${o.user}'s window would play the same on every map`, o.build !== E.BUILD ? `it runs ${o.build}: press F5 there` : o.plans.filter((w, i) => w !== mine[i]));
  const bedded = facts.sandbox.filter((s, n) => mine[n * 4] !== "none" && !mine[n * 4].startsWith("the place"));
  if (!bedded.length) info("2. no sandbox map has a mood with a bed: the plans above are all people places or silent");

  // ---------- 2b. the game's own pick, for places no sandbox map is: each bed by day, by night and in rain ----------
  const DATA = JSON.parse(readFileSync(path.join(HERE, "..", "..", "foundry", "sound-beds.json"), "utf8"));
  const MOODS = JSON.parse(readFileSync(path.join(HERE, "..", "..", "foundry", "soundscape-moods.json"), "utf8"));
  const cases = [];
  for (const [mood, m] of Object.entries(MOODS.moods)) for (const hour of [12, 23]) for (const weather of [null, "rain"]) {
    cases.push({ mood, over: { mood, bed: m.bed ?? null, people: !m.bed, indoor: !!m.indoor, underground: !!m.underground, shots: m.shots ?? [], hour, weather, travel: null, override: null } });
  }
  const here = await ev(`(async () => { const out = []; for (const x of ${JSON.stringify(cases)}) { const p = await MalusBeds.planFor(x.over, ${JSON.stringify(facts.sandbox[0].id)}); out.push({ words: p.words, shots: p.shots }); } return out; })()`, 60000);
  const want = cases.map((x) => { const p = E.plan(x.over, DATA); return { words: E.words(p), shots: p.shots }; });
  const off = cases.map((x, i) => (JSON.stringify(here[i]) === JSON.stringify(want[i]) ? null : `${x.mood} at ${x.over.hour}${x.over.weather ? " in rain" : ""}: here "${here[i]?.words}", the repo's table "${want[i].words}"`)).filter(Boolean);
  check(!off.length, `2b. for each of the ${Object.keys(MOODS.moods).length} moods, at noon and at night, dry and in rain, this window picks what the repo's table says (the data in the world folder is the repo's)`, off.slice(0, 6));
  for (const mood of ["forest by day", "river", "tavern"]) { const i = cases.findIndex((x) => x.mood === mood); info(`2b. ${mood}: noon ${here[i].words} | noon, rain ${here[i + 1].words} | night ${here[i + 2].words}${here[i].shots.length ? ` | small sounds: ${here[i].shots.join(", ")}` : ""}`); }

  // ---------- 3. the DM's line, a named sound ----------
  const sc = facts.sandbox[0];
  const lines = await ev(`(async () => {
    const s = game.scenes.get(${JSON.stringify(sc.id)}), was = s.getFlag("world", "soundBed") ?? null, o = { sceneId: s.id, test: true }, out = {};
    out.cave = await MalusBeds.line("cave", o); out.flagCave = s.getFlag("world", "soundBed") ?? null; out.planCave = (await MalusBeds.planFor({}, s.id)).words;
    out.cart = await MalusBeds.line("cart", o); out.flagCart = s.getFlag("world", "soundBed") ?? null;
    out.bad = await MalusBeds.line("kazoo", o);
    out.resume = await MalusBeds.line("resume", o); out.flagEnd = s.getFlag("world", "soundBed") ?? null;
    if (was) await s.setFlag("world", "soundBed", was);
    const before = MalusBeds.state().heard.length;
    out.named = await MalusBeds.line("bell", o);
    await new Promise((r) => setTimeout(r, 1500));
    out.heardHere = MalusBeds.state().heard.slice(before);
    out.asked = await MalusBeds.ask([], 4000);
    return out;
  })()`, 40000);
  check(/^ok/.test(lines.cave) && lines.flagCave?.bed === "cave" && /^cave/.test(lines.planCave), `3. "sound cave" switches ${sc.name}'s bed`, lines);
  check(/^ok/.test(lines.cart) && lines.flagCart?.travel === "cart" && lines.flagCart?.bed === "cave", '3. "sound cart" adds the cart to it', lines.flagCart);
  check(/^failed: no sound "kazoo"/.test(lines.bad), "3. a word that is no sound fails with the names", lines.bad);
  check(/^ok/.test(lines.resume) && lines.flagEnd === null, '3. "sound resume" gives the bed back to the game', lines.flagEnd);
  check(/^ok/.test(lines.named) && lines.heardHere.length === 1 && lines.heardHere[0].name === "bell" && !lines.heardHere[0].played, "3. a named sound is asked of this window once, and nothing is played", lines.heardHere);
  for (const o of lines.asked) { const n = (o.heard ?? []).filter((h) => h.id === lines.heardHere[0]?.id); check(n.length === 1 && !n[0].played, `3. ${o.user}'s window was asked for it once, and played nothing`, n); }

  // ---------- 6. every file decodes ----------
  const files = await ev("MalusBeds.decode()", 180000);
  for (const f of files) info(`${f.file}: ${f.wanted ? "not picked yet" : f.ok ? `${f.seconds} s` : `DOES NOT DECODE (${f.why ?? "no reason given"})`}`);
  const picked = files.filter((f) => !f.wanted);
  check(picked.every((f) => f.ok), `6. each of the ${picked.length} picked files loads and decodes in this login`, picked.filter((f) => !f.ok).map((f) => f.file));
  const waiting = files.filter((f) => f.wanted).map((f) => f.file);
  if (waiting.length) info(`6. ${waiting.length} files are not picked yet in sound-beds.json (the DM tells those sounds in words): ${waiting.join(", ")}`);

  // ---------- 5. doors ----------
  const sm = (args) => ev(`(async () => String(await game.macros.getName("Scene Maker").execute({ args: ${JSON.stringify(args)} })))()`, 120000);
  const SNAP = `JSON.stringify(game.scenes.map((s) => [s.id, s.walls.map((w) => [w.id, w.c, w.door, w.ds, w.move, w.sight, w.light, w.sound])]))`;
  const bare = () => ev(`game.scenes.reduce((n, s) => n + s.walls.filter((w) => w.door && !w.doorSound).length, 0)`);
  info(`5. ${await sm({ action: "door-sounds", all: true, dry: true })}`);
  if (DOORS) {
    const pc = await import(pathToFileURL(path.resolve("tools/world-cli/pc.mjs")).href);
    const b = pc.backupWorld();
    info(`5. world backup: ${JSON.stringify(b).slice(0, 200)}`);
    const before = await ev(SNAP, 60000);
    const said = await sm({ action: "door-sounds", all: true });
    info(`5. ${said}`);
    check(/^door-sounds: \d+ doors? got a sound/.test(said) && (await bare()) === 0, "5. every door in the world has a door sound now");
    check((await ev(SNAP, 60000)) === before, "5. nothing else on any wall changed (place, door kind, open or shut, what it blocks)");
  } else info("5. the old doors are untouched: run again with --doors for the one-off change (it backs the world up first)");
} finally {
  await ev(`game.settings.set("malus-narrator", "bedsOn", ${wasOn ? "true" : "false"}).then(() => true)`).catch(() => fail('putting "Background sounds" back'));
  info(`"Background sounds" is ${wasOn ? "on" : "off"} again, as it was`);
}
console.log(fails ? `FAILED: ${fails}` : "ALL PASS");
process.exit(fails ? 1 : 0);
