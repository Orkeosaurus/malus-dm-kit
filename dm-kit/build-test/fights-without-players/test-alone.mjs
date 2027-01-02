// A fight no player character stands in (#226): the PC step's test in Foundry, in the sandbox only, with no player in the game. On a bare
// field of its own (flag world.aloneTest, 50 yards by 24; binned at the end, never deleted) two Core "Human" soldiers and two Core "Goblin".
//   node dm-kit/build-test/fights-without-players/test-alone.mjs [--only engine,play,hold] [--minutes 20] [--own-talk] [--reset] [--keep] [--cleanup]
// Run from the clone's top folder, after the push is in and the table's window reloaded. play and hold use the real sandbox DM.
//   engine  no DM turn: the start's note, both sides' sheets, the next fighter after a turn with no blow, the stop after one idle Round
//   play    one line to the DM, and nobody types again: the fight goes on to its end
//   hold    both sides only hold their ground: it stops after one idle Round, with its line on the table, and the DM stays quiet
import path from "node:path";
import { pathToFileURL } from "node:url";
import { sleep, fail, info, check, finish, ev, inPage, ready, campaign } from "../fight-engine/fight-lib.mjs";
import { post, state } from "../fresh-conversation/lib.mjs";

const arg = (k, d = null) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] ?? d : d);
const only = arg("--only")?.split(",").map((s) => s.trim()) ?? null, want = (k) => !only || only.includes(k);
const MODE = "tutorial", KEEP = process.argv.includes("--keep"), MINUTES = Number(arg("--minutes", 20));
const SOLDIERS = ["Test Soldier 1", "Test Soldier 2"], GREEN = ["Test Greenskin 1", "Test Greenskin 2"], STILL = "The fight stands still";
const BT = "[Build test, from Claude's PC step, out of character: never mention this note in the story.]";

const cleanup = () => inPage(async () => {
  const mine = game.scenes.filter((x) => x.getFlag("world", "aloneTest") && !x.getFlag("world", "buildBin")), out = [];
  for (const c of [...game.combats].filter((c) => mine.some((s) => s.id === c.scene?.id))) await c.delete();
  const f = game.folders.find((x) => x.type === "Scene" && x.name === "Build bin") ?? await Folder.create({ name: "Build bin", type: "Scene" });
  for (const s of mine) {
    if (s.active) { out.push(`"${s.name}" is the active scene: activate another and run --cleanup again`); continue; }
    await s.update({ name: `(bin) ${s.name}`, folder: f.id, navigation: false, "flags.world.buildBin": { name: s.name, folder: s.folder?.id ?? null, by: "fights-without-players/test-alone.mjs", at: new Date().toISOString().slice(0, 10) } });
    out.push(`binned "${s.name}"`);
  }
  return out.length ? out : ["nothing to bin"];
});
if (process.argv.includes("--cleanup")) { for (const l of await cleanup()) info(l); process.exit(0); }

const { prevScene } = await ready();
try {
  const bk = (await import(pathToFileURL(path.resolve("tools/world-cli/pc.mjs")).href)).backupWorld();
  check(!!bk?.path, "0. the world is backed up before the test changes anything", bk);
} catch (e) { console.log(`FAIL world backup: ${e.message}`); process.exit(1); }
const before = await campaign();
const quiet = (on) => ev(`(async () => { if (globalThis.MalusRoundEnd) MalusRoundEnd.quiet = ${on}; if (globalThis.MalusRounds) MalusRounds.hold = true; return MalusFight.ask("quiet", ${on}); })()`, 20000);

// the field with the four on it, each whole and where it began, no fight on the tracker
const set = () => inPage(async ({ SOLDIERS, GREEN }) => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const s = game.scenes.find((x) => x.getFlag("world", "aloneTest") && !x.getFlag("world", "buildBin"))
    ?? await Scene.create({ name: "zz Lonely field", width: 3400, height: 1200, padding: 0, backgroundColor: "#6f7a52", tokenVision: false, navigation: false,
      grid: { type: CONST.GRID_TYPES.SQUARE, size: 100, distance: 2, units: "yd" }, flags: { world: { tutorial: true, aloneTest: true, sceneMaker: { place: "zz Lonely field" } } } });
  if (!s.active) { await s.activate(); await sleep(3000); }
  if (game.paused) await game.togglePause(false, { broadcast: true });
  for (const c of game.combats.filter((c) => c.scene?.id === s.id)) await c.delete();
  const spots = Object.fromEntries([...SOLDIERS.map((n, i) => [n, { x: 300, y: 400 + 400 * i }]), ...GREEN.map((n, i) => [n, { x: 2900, y: 400 + 400 * i }])]);
  const out = {};
  for (const [name, at] of Object.entries(spots)) {
    const green = GREEN.includes(name);
    let t = s.tokens.find((x) => x.name === name);
    if (!t) {
      const said = String(await game.macros.getName("Scene Maker").execute({ args: { action: "cast", place: s.name, who: [{ name: green ? "Goblin" : "Human", as: name, at: "centre", hidden: true, side: green ? "hostile" : "friendly" }] } }));
      for (let i = 0; i < 20 && !(t = s.tokens.find((x) => x.name === name)); i++) await sleep(250);
      if (!t) return { error: `the Scene Maker put no "${name}" on the field: ${said}` };
    }
    await window.__ft.place(t, at.x, at.y);
    t = s.tokens.get(t.id);
    await t.update({ hidden: false });
    const a = t.actor, fx = a.effects.filter((e) => e.statuses?.size).map((e) => e.id), cr = (a.itemTypes?.critical ?? []).map((i) => i.id);
    if (fx.length) await a.deleteEmbeddedDocuments("ActiveEffect", fx);
    if (cr.length) await a.deleteEmbeddedDocuments("Item", cr);
    await a.update({ "system.status.wounds.value": a.system.status.wounds.max });
    out[name] = { x: t.x, side: t.disposition, wounds: a.system.status.wounds.max, weapon: a.itemTypes.weapon.find((w) => w.system.isEquipped)?.name ?? null };
  }
  return out;
}, { SOLDIERS, GREEN }, 120000);
const fightNow = () => inPage(() => {
  const s = game.scenes.find((x) => x.getFlag("world", "aloneTest") && !x.getFlag("world", "buildBin")), c = game.combats.find((c) => c.scene?.id === s?.id && c.started);
  return { on: !!c, round: c?.round ?? null, turn: c?.combatant?.name ?? null, wounds: Object.fromEntries((s?.tokens.contents ?? []).map((t) => [t.name, t.actor?.system?.status?.wounds?.value])), xs: Object.fromEntries((s?.tokens.contents ?? []).map((t) => [t.name, t.x])) };
});
const stillLines = (t0) => inPage(({ t0, STILL }) => game.messages.filter((m) => m.timestamp >= t0 && String(m.content).includes(STILL)).map((m) => ({ text: m.content, whisper: m.whisper.length })), { t0, STILL });
const fightLines = async (t0) => ((await ev(`MalusFight.ask("state")`, 15000)).lines ?? []).filter((l) => l.at >= t0).map((l) => l.text);
// lines of the DM's, played by the table's window as a reply's are, and waited for
async function run(...text) {
  const orders = text.map((line) => ({ k: line.match(/> (\w+)/)[1].toLowerCase(), line })), n = (await ev(`MalusFight.ask("runState")`, 15000)).done, t0 = Date.now();
  await ev(`MalusFight.ask("run", ${JSON.stringify({ mode: MODE, orders, beat: 0, wait: 45000 })})`, 15000);
  for (let i = 0; i < 90; i++) { await sleep(1000); if ((await ev(`MalusFight.ask("runState")`, 15000)).done > n) break; }
  await sleep(1500);
  return fightLines(t0);
}

// A fresh sandbox conversation with nothing on its way: an order that came 5 seconds after the last fight's end, or together with a login and a
// change of map, was told as news and no fight was begun (the first run, 2027-01-02). fresh: also when the conversation is only this test's own.
async function settle(fresh) {
  if (fresh) await post("/new", { mode: MODE });
  let count = -1, since = Date.now();
  for (const end = Date.now() + 180000; Date.now() < end && Date.now() - since < 25000;) {
    await sleep(2500);
    const st = await state(MODE).catch(() => null);
    if (!st || st.busy || st.count !== count) { count = st?.count ?? -1; since = Date.now(); }
  }
  await post("/digest", { mode: MODE, clear: true });      // what the set-up did to the map is no news for the DM
}

// one fight with the real DM, from one line, watched with nobody typing. -> {ended, still, entries, gap}
async function watch(order, { minutes = MINUTES, until }) {
  const from = (await state(MODE)).count, t0 = Date.now(), end = t0 + minutes * 60000;
  await post("/say", { mode: MODE, kind: "player", text: `${BT} ${order}` });
  let count = from, last = Date.now(), gap = 0, began = false, st = null;
  while (Date.now() < end) {
    await sleep(2500);
    try { st = await state(MODE, from); } catch { continue; }
    if (st.count !== count || st.busy) { count = st.count; gap = Math.max(gap, began ? Date.now() - last : 0); last = Date.now(); }
    const now = await fightNow();
    began ||= now.on;
    if (began && await until(now, t0)) break;
    if (Date.now() - last > 4 * 60000) { info("nothing has happened for four minutes: the watch ends"); gap = Math.max(gap, Date.now() - last); break; }
  }
  const entries = (st?.history ?? []).slice(1);
  for (const e of entries) console.log(`   ${e.role}: ${String(e.text ?? "").split("\n[Turn sheets")[0].slice(0, 600)}`);
  return { began, now: await fightNow(), still: await stillLines(t0), entries, gap: Math.round(gap / 1000), minutes: Math.round((Date.now() - t0) / 6000) / 10 };
}

// the sandbox DM's conversation was empty, or --own-talk says that what is in it is an earlier run's: a new one may be begun, and is at the end
const ownTalk = process.argv.includes("--own-talk") || (await state(MODE)).count === 0;
try {
  const put = await set();
  if (put.error) throw new Error(put.error);
  info(`on the field: ${JSON.stringify(put)}`);

  if (want("engine")) {
    await quiet(true);
    const t0 = Date.now(), start = (await run("> Combat: start")).join("\n");
    check(/No player character is in this fight, so nobody is waited for/.test(start), "engine: the start's note says that nobody is waited for", start);
    const sheetOf = (text, n) => text.split("\n").find((l) => l.startsWith(`${n}:`)) ?? "";
    for (const [n, foes] of [[SOLDIERS[0], GREEN], [GREEN[0], SOLDIERS]]) check(foes.every((x) => sheetOf(start, n).split("Reaches:")[1]?.includes(x)), `engine: ${n}'s sheet names both of the other side, with the yards`, sheetOf(start, n) || start);
    const was = (await fightNow()).turn, one = (await run("> Combat: next")).join("\n"), now = await fightNow();
    check(now.turn !== was && one.includes(`It is ${now.turn}'s turn: play it.`), `engine: a turn with no blow, and the DM goes on with ${now.turn}`, one);
    let turns = 1, more = [one];
    while (turns < 8 && more.length && !(await stillLines(t0)).length) { more = await run("> Combat: next"); turns++; }
    const still = await stillLines(t0);
    check(still.length === 1 && still[0].whisper === 0, `engine: nobody did a thing for a Round: one line on the table (after ${turns} turns)`, still);
    check(turns === 4 && !more.length, "engine: ... after the fourth fighter's turn, and no turn for the DM with it", { turns, more });
    await quiet(false);
  }
  if (want("play")) {
    const field = await set();
    if (field.error) throw new Error(field.error);
    await settle(false);
    const r = await watch(`${SOLDIERS.join(" and ")} meet ${GREEN.join(" and ")} on the open field, both sides on the map already. No player's character is here. Play this fight out to its end.`,
      { until: async (now, t0) => !now.on || (await stillLines(t0)).length > 0 });
    const down = (side) => side.every((n) => !(r.now.wounds[n] > 0));
    info(`play: ${r.minutes} minutes, ${r.entries.filter((e) => e.role === "dm").length} DM turns, the longest wait ${r.gap} s; ${JSON.stringify(r.now)}`);
    check(r.began, "play: the DM started the fight");
    check(Object.entries(r.now.wounds).some(([n, w]) => w < field[n].wounds), "play: blows fell", r.now.wounds);
    check(!r.now.on || down(SOLDIERS) || down(GREEN), "play: it came to its end with nobody typing", r.now);
    check(r.entries.every((e) => e.role !== "player"), "play: (nobody typed)", r.entries.filter((e) => e.role === "player").map((e) => e.text));
    check(r.gap < 120, "play: no wait of two minutes or more in it", r.gap);
  }
  if (want("hold")) {
    const field = await set();
    if (field.error) throw new Error(field.error);
    await settle(ownTalk);
    const r = await watch(`${SOLDIERS.join(" and ")} face ${GREEN.join(" and ")} across the open field, both sides on the map already. No player's character is here. Start the fight, `
      + `but both sides have orders to hold where they are: nobody moves, shoots or strikes, each only lets the turn pass.`, { minutes: 8, until: async (_now, t0) => (await stillLines(t0)).length > 0 });
    check(r.began, "hold: the DM started the fight");
    check(r.still.length === 1, "hold: one idle Round, and the table reads that the fight stands still", r.still);
    const n = (await state(MODE)).count;
    await sleep(90000);
    const more = (await state(MODE, n)).history.filter((e) => e.role === "dm" && Number(e.t ?? 0) * 1000 > Date.now() - 80000);
    check(!more.length, "hold: and the DM is given no more turns (watched 90 seconds)", more.map((e) => e.text));
  }
} catch (e) { fail("the test ran to its end", e?.stack ?? String(e)); }

await quiet(false).catch(() => null);
if (ownTalk && (want("play") || want("hold"))) { await post("/new", { mode: MODE }); info("the sandbox DM's conversation is empty again"); }
if (!KEEP) {
  // off the tracker first, so nothing of it reaches the sandbox DM
  await inPage(async () => { for (const c of game.combats.filter((c) => c.scene?.getFlag("world", "aloneTest"))) await c.delete(); return true; });
  if (process.argv.includes("--reset")) {     // not by itself: a reset clears what Dustin left in the sandbox (as-it-was.mjs)
    const rs = await inPage(async () => String(await game.macros.getName("Sandbox setup").execute({ args: { action: "reset" } })), null, 180000).catch((e) => `failed: ${e.message}`);
    info(`sandbox reset: ${rs.split("\n")[0]}`);
  }
  const back = prevScene?.id ?? null;
  await inPage(async (id) => { const s = game.scenes.get(id); if (s && !s.active && !s.getFlag("world", "aloneTest")) { await s.activate(); return s.name; }
    const hub = window.__ft.hub(); if (game.scenes.active?.getFlag("world", "aloneTest") && hub) await hub.activate(); return hub?.name; }, back);
  await sleep(2000);
  for (const l of await cleanup()) info(l);
}
await inPage(() => { if (globalThis.MalusRounds) MalusRounds.hold = false; return true; });
check(JSON.stringify(await campaign()) === JSON.stringify(before), "the campaign's characters are as they were");
finish();
