// Small boats at sea (sailing #132, Build 1; brief project-files/briefs/sailing.md, "Build 1's PC step"): the real test in
// Foundry, for the PC step. Run from the clone's top folder with Foundry up, no player in the game and no music, after the
// push is deployed (tools/deploy.ps1: dm-helper.js), every GM window reloaded (reload-gm.mjs --if-stale) and the bridge
// restarted (node dm-kit/build-test/resume-rule/restart-bridge.mjs: the voyage's line and its look-ups are new there):
//   node dm-kit/build-test/sailing/test-sailing.mjs            every check, then the sandbox reset and the bin
//   node dm-kit/build-test/sailing/test-sailing.mjs --dm       and one DM turn at sea: she tells what they believe
//   node dm-kit/build-test/sailing/test-sailing.mjs --keep     the same, leaving the boats and the copies as they end
//   node dm-kit/build-test/sailing/test-sailing.mjs --cleanup  bins the test's boats (nothing deleted)
// It backs the world up first and works in the sandbox only: a Skiff and a Rowboat from the Sea of Claws sheets (flag
// world.sailTest), and two sandbox copies, each played from its own headless Edge window: the sailor (given advances in
// Sail for the test) and the navigator (no Sail, no Elf, so the sea can make them sick). Dice are forced where a roll
// decides a check. The table keeps its lines to itself (MalusTests quiet), so no DM turn is spent on them. The sandbox
// clock moves about a day. The campaign's PCs are compared before and after. Prints PASS / FAIL / INFO; exits 1 on a FAIL.
import path from "node:path";
import { pathToFileURL } from "node:url";
import { sleep, fail, info, check, finish, ev, inPage, reloadClaude, campaign, install, player } from "../fight-engine/fight-lib.mjs";
import { playerWindow } from "../player-window.mjs";

const E = await import(pathToFileURL(path.resolve("dm-kit/voice/foundry-module/malus-narrator/sail-engine.js")).href);
const argv = process.argv.slice(2), KEEP = argv.includes("--keep");
const SKIFF = "zz Test Skiff", ROWBOAT = "zz Test Rowboat", COG = "zz Black Cog", TO = "Far Haven", BY = "sailing test (#132)";
const J = (x) => { try { return JSON.stringify(x); } catch { return String(x); } };
const plain = (t) => String(t ?? "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
async function waitFor(fn, ms = 20000, step = 500) {
  const end = Date.now() + ms;
  let v;
  while (Date.now() < end) { try { v = await fn(); if (v) return v; } catch {} await sleep(step); }
  return v;
}

// ---------- in the Claude login's page ----------
function helpers({ BY }) {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  window.__sea = {
    boat: (name) => game.actors.find((a) => a.name === name && a.getFlag("world", "sailTest") && !a.getFlag("world", "buildBin")) ?? null,
    // a boat's sheet as sail.js reads it, and its voyage
    look(name) {
      const a = this.boat(name), st = a?.system?.status;
      return a ? { id: a.id, w: Number(st.wounds.value), max: Number(st.wounds.max), hull: { sail: MalusSail.hullOf(a, "sail"), oars: MalusSail.hullOf(a, "oars") }, v: a.flags?.world?.malusVoyage ?? null } : null;
    },
    async put(sheet, name) {
      const old = this.boat(name);
      if (old) return { id: old.id };
      const pack = game.packs.get("wfrp4e-soc.actors"), hit = (await pack?.getIndex())?.find((e) => e.name === sheet);
      if (!hit) return { error: `no "${sheet}" in the Sea of Claws sheets (${[...(pack?.index ?? [])].filter((e) => e.type === "vehicle").map((e) => e.name).join(", ") || "no such pack"})` };
      const data = game.actors.fromCompendium(await pack.getDocument(hit._id));
      data.name = name; data.folder = null;
      data.flags = foundry.utils.mergeObject(data.flags ?? {}, { world: { sandbox: true, sailTest: true } });
      const a = await Actor.create(data);
      await a.update({ "system.status.wounds.value": Number(a.system.status.wounds.max) });
      return { id: a.id };
    },
    async bin() {
      const out = [], at = new Date().toISOString().slice(0, 10);
      const folder = game.folders.find((f) => f.type === "Actor" && f.name === "Build bin") ?? (await Folder.create({ name: "Build bin", type: "Actor" }));
      for (const a of game.actors.filter((x) => x.getFlag("world", "sailTest") && !x.getFlag("world", "buildBin"))) {
        const name = a.name;
        await a.update({ name: `(bin) ${name}`, folder: folder.id, "flags.world.-=malusVoyage": null, "flags.world.buildBin": { name, folder: a.folder?.id ?? null, by: BY, at } });
        out.push(name);
      }
      return out;
    },
    async toHub() {
      const hub = game.scenes.find((s) => s.getFlag("world", "sandboxFixed") === "hub");
      if (!hub) return { error: "no sandbox hub (the Sandbox setup build makes it)" };
      if (!hub.active) { await hub.activate(); for (let i = 0; i < 60 && !game.journal.getName("DM Helper")?.getFlag("world", "dmHelperParked"); i++) await sleep(250); await sleep(1500); }
      const copies = game.actors.filter((a) => a.type === "character" && a.getFlag("world", "tutorialCopy") && a.hasPlayerOwner && !a.getFlag("world", "buildBin"));
      const playerOf = (a) => game.users.find((u) => !u.isGM && a.testUserPermission(u, "OWNER"))?.name ?? null;
      const elf = (a) => /\belf\b/i.test(a.system?.details?.species?.value ?? "");
      const card = (a) => ({ id: a.id, name: a.name, first: a.name.replace(/\s*\(Tutorial\)$/i, "").split(/\s+/)[0], player: playerOf(a), elf: elf(a),
        sail: a.itemTypes.skill.some((i) => /^sail\b/i.test(i.name) && !/skycraft/i.test(i.name) && i.system.advances.value > 0) });
      const all = copies.map(card).filter((c) => c.player);
      const N = all.find((c) => !c.elf && !c.sail) ?? null, S = all.filter((c) => c.id !== N?.id && c.player !== N?.player).sort((a, b) => b.sail - a.sail)[0] ?? null;
      return N && S ? { S, N } : { error: `need two copies with a player each, one of them no Elf and without Sail: ${JSON.stringify(all)}` };
    },
    DH: async (args) => String(await game.macros.getName("DM Helper").execute({ args: { space: "sandbox", ...args } })),
    messages: (t0) => game.messages.filter((m) => m.timestamp >= t0).map((m) => ({ by: m.speaker?.alias ?? "", whisper: m.whisper.map((id) => game.users.get(id)?.name), text: String(m.content).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim() })),
  };
  return true;
}
const DH = (args) => inPage((args) => window.__sea.DH(args), args, 120000);
const sail = async (args) => { const t = await DH({ action: "sail", ...args }); info(`   sail ${J(args)} -> ${t.replace(/\n/g, " | ").slice(0, 700)}`); return t; };
const look = (name = SKIFF) => inPage((n) => window.__sea.look(n), name);
const askT = (run, args = null) => ev(`MalusTests.ask(${J(run)}, ${J(args)})`, 30000);
const messages = (t0) => inPage((t0) => window.__sea.messages(t0), t0);
// this file's own d10s and d100: in the login that runs the DM's macro, or in the table's window, where a rolled test lands
const seaDice = (dice, atTable = false) => ev(`(MalusSail.test.force(${J(dice)}, ${atTable}), true)`);
const patch = (name, o) => inPage(async ({ name, o }) => { await window.__sea.boat(name).update(Object.fromEntries(Object.entries(o).map(([k, v]) => [`flags.world.malusVoyage.${k}`, v]))); return true; }, { name, o });
const drop = () => ev(`MalusTests.dropOwed({ asker: "sail" }).then((d) => d.length)`);
// the DM's line a rolled test came back with, after a mark: the last line there was before it
const lines = async () => (await askT("state")).lines ?? [];
const mark = async () => Number((await lines()).at(-1)?.at ?? 0);
const told = (since, re, ms = 30000) => waitFor(async () => (await lines()).filter((x) => x.at > since).map((x) => String(x.text)).find((x) => re.test(x)) ?? null, ms, 1000);
const condition = (id, key) => inPage(({ id, key }) => !!game.actors.get(id).hasCondition(key), { id, key });
// Fatigued off again, so the next forced die gives the SL it was picked for
const rested = (id) => inPage(async (id) => { await game.actors.get(id).removeCondition("fatigued"); return true; }, id);
const sickness = () => inPage((id) => game.actors.get(id).items.some((i) => /sea ?sickness/i.test(i.name)), N.id);
const CLEAR = { "weather.rain": "none", "weather.sight": "clear", "weather.heat": "mild" };

// ---------- 0. the table, the build, the backup ----------
const STATE = `(() => ({ world: game.world?.id ?? null, gm: !!game.user?.isGM, players: game.users.filter((u) => u.active && !u.isGM).map((u) => u.name), build: globalThis.MalusSail?.build ?? null,
  active: game.scenes.active ? { id: game.scenes.active.id, name: game.scenes.active.name } : null, table: (game.users.find((u) => u.active && u.isGM && u.name !== "Claude") ?? game.users.activeGM)?.name ?? null }))()`;
let here = await ev(STATE);
if (here.world !== "malus" || !here.gm) { console.log("FAIL the Malus world is not running, or the hidden Claude login is not a Gamemaster there"); process.exit(1); }
if (here.players.length) { console.log(`FAIL players are in the game (${here.players.join(", ")}): the PC step waits until they leave`); process.exit(1); }
const prevScene = here.active;
if (argv.includes("--cleanup")) { await inPage(helpers, { BY }); info(`binned: ${(await inPage(() => window.__sea.bin())).join(", ") || "nothing"}`); finish(); }
if (here.build !== E.BUILD) {
  info(`this login runs sailing ${here.build ?? "none"}: reloading it`);
  if (!(await reloadClaude())) { fail("0. the Claude login came back after a reload"); finish(); }
  here = await ev(STATE);
}
check(here.build === E.BUILD, `0. this login runs ${E.BUILD}`, here.build);
if (here.build !== E.BUILD) finish();
await inPage(install); await inPage(helpers, { BY });
const table = await askT("state").catch((e) => ({ error: e.message }));
check((table.handlers ?? []).includes("sail"), `0. the table's window (${here.table}) has sailing loaded, where a player's test lands (reload-gm.mjs if not)`, table.error ?? table.handlers);
if (!(table.handlers ?? []).includes("sail")) finish();
try {
  const bk = (await import(pathToFileURL(path.resolve("tools/world-cli/pc.mjs")).href)).backupWorld();
  check(!!bk?.path, `0. the world is backed up before the test changes anything: ${bk?.path}`);
} catch (e) { fail("0. world backup", e.message); finish(); }
const before = await campaign();

const PS = playerWindow({ port: 9347, ready: `globalThis.MalusSail?.build === ${J(E.BUILD)}` }), PN = playerWindow({ port: 9348, ready: `globalThis.MalusSail?.build === ${J(E.BUILD)}` });
let S = null, N = null;
try {
  // ---------- 1. the probe: what sail.js reads and cannot be seen from the cloud ----------
  const probe = await inPage(async () => {
    const pack = game.packs.get("wfrp4e-soc.actors"), items = game.packs.filter((p) => p.documentName === "Item" && /wfrp4e-soc/.test(p.collection)), CAL = globalThis.CALENDARIA?.api ?? globalThis.Calendaria?.api ?? null;
    const sheet = async (n) => { const e = (await pack?.getIndex())?.find((x) => x.name === n), a = e ? await pack.getDocument(e._id) : null; if (!a) return null; const s = a.system;
      return { move: s.details?.move, man: s.details?.man, length: s.details?.length, size: s.details?.size, carries: s.status?.carries, enc: s.status?.encumbrance, wounds: s.status?.wounds, t: s.characteristics?.t?.value, linked: a.prototypeToken?.actorLink, effects: a.effects.map((e) => e.name) }; };
    const found = [];
    for (const p of items) for (const e of await p.getIndex({ fields: ["type"] })) if (/sea ?sickness/i.test(e.name)) found.push(`${p.collection}: ${e.name} (${e.type})`);
    const guns = [];
    for (const p of game.packs.filter((p) => p.documentName === "Item")) for (const e of await p.getIndex({ fields: ["type", "system.weaponGroup.value", "system.attackType"] })) if (e.type === "weapon" && guns.length < 3 && /blackpowder/i.test(e.system?.weaponGroup?.value ?? "")) guns.push(`${e.name}: ${e.system.weaponGroup.value}, ${e.system.attackType}`);
    return { skiff: await sheet("Skiff"), rowboat: await sheet("Rowboat"), sickness: found, guns,
      effects: Object.keys(game.wfrp4e.config.systemEffects ?? {}).filter((k) => /cold|heat|rain|fog|blind|visib/i.test(k)),
      macros: [...game.macros.map((m) => m.name), ...game.packs.filter((p) => p.documentName === "Macro").flatMap((p) => [...p.index].map((e) => `${p.collection}: ${e.name}`))].filter((n) => /weather|wind|sea\b|sail|mood/i.test(n)),
      tables: game.tables.filter((t) => /weather|precipitation|visibility|wind|course|critical hits - (?:hull|rigging)/i.test(t.name)).map((t) => `${t.name} (${t.getFlag?.("wfrp4e", "key") ?? "no key"})`),
      season: CAL?.getCurrentSeason?.()?.name ?? null, clocks: !!globalThis.clockDatabase?.values };
  });
  info(`1. the probe: ${J(probe)}`);
  check(!!probe.skiff && !!probe.rowboat, "1. the Sea of Claws' Skiff and Rowboat sheets are found", Object.keys(probe));
  check(probe.sickness.length > 0, "1. the Sea Sickness item is in the Sea of Claws' pack", probe.sickness);
  check(["cold1", "cold2", "heat1", "heat2"].every((k) => probe.effects.includes(k)), "1. the system has the heat and cold effects by the names code uses", probe.effects);
  check(["Critical Hits - Hull", "Critical Hits - Rigging"].every((n) => probe.tables.some((t) => t.startsWith(n))), "1. the boat's Critical tables stand under the names the DM is told", probe.tables);

  const hub = await inPage(() => window.__sea.toHub(), null, 120000);
  if (hub.error) throw new Error(hub.error);
  ({ S, N } = hub);
  info(`the sailor: ${S.name}, played by ${S.player}; the navigator: ${N.name}, played by ${N.player}`);
  await askT("quiet", true);
  await ev("MalusTests.quiet = true");
  await drop();
  for (const [sheet, name] of [["Skiff", SKIFF], ["Rowboat", ROWBOAT]]) { const r = await inPage(({ sheet, name }) => window.__sea.put(sheet, name), { sheet, name }, 60000); if (r.error) throw new Error(r.error); }
  const skiff0 = await look(), row0 = await look(ROWBOAT);
  check(skiff0.hull.sail.base === 3 && skiff0.hull.oars.base === 3 && skiff0.hull.sail.man === 1 && skiff0.hull.sail.t === 40 && skiff0.max === 20 && skiff0.hull.sail.crew === 2,
    "1. the Skiff's sheet is read as printed: Move 3 with a crew of 2, Man +1 SL, Toughness 40, 20 Wounds", skiff0);
  check(!row0.hull.sail.base && row0.hull.oars.base === 3 && row0.hull.oars.man === 2 && row0.max === 10, "1. the Rowboat's too: no sail, Move 3 at the oars, Man +2 SL, 10 Wounds", row0);

  await PS.open(S.player); await PN.open(N.player);
  info(`${S.player} and ${N.player} are in the game from headless windows`);
  // Sail on the sailor's sheet, from its player's own window (the hidden login hung on a copy's skill, 2026-12-19)
  if (!S.sail) {
    const got = await PS.run(async (id) => {
      const a = game.actors.get(id), p = game.packs.get("wfrp4e-core.items"), e = [...await p.getIndex({ fields: ["type"] })].find((x) => x.type === "skill" && /^sail\b/i.test(x.name));
      if (!e) return { error: "no Sail skill in the core pack" };
      const data = (await p.getDocument(e._id)).toObject();
      delete data._id; data.name = "Sail (Coastal)"; foundry.utils.setProperty(data, "system.advances.value", 20);
      await Promise.race([a.createEmbeddedDocuments("Item", [data], { skipSpecialisationChoice: true }), new Promise((r) => setTimeout(r, 20000))]);
      return a.itemTypes.skill.filter((i) => /^sail/i.test(i.name)).map((i) => ({ name: i.name, advances: i.system.advances.value, total: i.system.total?.value }));
    }, S.id);
    check(Array.isArray(got) && got.some((x) => x.advances === 20 && x.total > 20), "1. the sailor has 20 advances in Sail (Coastal) for the test", got);
  }
  for (const p of [S, N]) await inPage(async (id) => { const a = game.actors.get(id); await a.update({ "flags.world.-=malusSea": null, "system.status.wounds.value": Number(a.system.status.wounds.max) }); return true; }, p.id);
  info(`food in the sandbox: ${(await DH({ action: "food", op: "off", why: "the sailing PC step" })).split("\n")[0]}`);
  // the sandbox's clock to eight in the morning: a stretch wants eight hours of daylight
  const hourOf = (said) => { const m = /^Now .*?(\d{1,2}):(\d{2})\b/m.exec(said); return m ? Number(m[1]) + Number(m[2]) / 60 : null; };
  const h0 = hourOf(await DH({ action: "pass", minutes: 1 }));
  const wait = ((8 - (h0 ?? 8)) % 24 + 24) % 24;
  const h1 = wait > 0.01 ? hourOf(await DH({ action: "pass", hours: Math.floor(wait), minutes: Math.round((wait % 1) * 60), rest: "rough" })) : h0;
  check(Math.abs((h1 ?? 0) - 8) < 0.1, "2. the sandbox clock stands at eight in the morning", { h0, h1 });

  // ---------- 2. who may steer: Sail for a sailing boat at sea; anyone may row ----------
  const no = await sail({ op: "out", boat: SKIFF, to: TO, miles: 60, heading: "east", tiller: N.first, navigator: S.first });
  check(/^Refused: .* has no Sail, and nobody without it steers a sailing boat at sea/.test(no) && /may row/.test(no) && !(await look()).v, "2. the copy without Sail is refused the Skiff's tiller, and told they may row", no);
  const rowed = await sail({ op: "out", boat: ROWBOAT, to: "the next cove", miles: 5, heading: "north", rowers: [N.first], coast: true, aboard: [N.first] });
  check(rowed.startsWith(`${ROWBOAT} puts out for the next cove, 5 miles to the north, rowed by ${N.first}`), "2. they may row the Rowboat along the coast", rowed);
  await patch(ROWBOAT, { ...CLEAR, "weather.wind": "light", wind: "south" });
  const cardN = () => PN.run(() => { const r = document.querySelector("#malus-dm .mdm-sea"); return r && !r.hidden ? { text: r.textContent.replace(/\s+/g, " ").trim(), push: [...r.querySelectorAll("button[data-sea-push]")].map((b) => b.textContent) } : null; });
  const rowCard = await waitFor(cardN, 10000);
  check(rowCard?.text.startsWith(`At sea: ${ROWBOAT}`) && rowCard.push.length === 2, "2. their panel shows the voyage, with Push it +1 and +2 for whoever has the oars", rowCard);
  await sail({ op: "shift" });
  let m = await mark();
  const oars = await PN.rollOwed(N.id, "sail", { step: "handle", sl: 0 });
  const l2 = await told(m, /makes [\d.]+ miles? in/);
  check(oars.skill === "Row" && oars.difficulty === "average" && /makes 5 miles in 2 hours: Move 3, her usual speed/.test(l2 ?? "") && /the next cove is reached/.test(l2 ?? ""),
    "2. two hours at the oars on an Average Row test: Move 3, five miles, landfall", { oars, l2 });
  const tired2 = await PN.owes(N.id, "sail");
  check(tired2?.step === "tired" && tired2.difficulty === "average", "2. after two hours a rower owes an Average Endurance test", tired2);
  const in2 = await sail({ op: "in" });
  check(/is in at the next cove after 1 day and 5 miles/.test(in2) && !(await look(ROWBOAT)).v && !(await PN.owes(N.id, "sail", { ms: 0 })), "2. in: the voyage is closed, and what was owed for it dropped", in2);
  await inPage(async (id) => { await game.actors.get(id).update({ "flags.world.-=malusSea": null }); return true; }, N.id);

  // ---------- 3. sixty miles in the Skiff: the weather in the open, a push that fails, Move 4, the tired and the sick ----------
  let at0 = Date.now() - 500;
  await seaDice([1, 4, 1, 2, 1]);
  const out3 = await sail({ op: "out", boat: SKIFF, to: TO, miles: 60, heading: "east", tiller: S.first, hands: [N.first], navigator: N.first });
  check(out3.startsWith(`${SKIFF} puts out for ${TO}, 60 miles to the east, sailed by ${S.first} and ${N.first}, ${N.first} navigating`), "3. the Skiff puts out for a place sixty miles off", out3);
  const w3 = (await messages(at0)).find((m) => /The weather as they put out/.test(m.text));
  check(!!w3 && !w3.whisper.length, "3. its weather is drawn on a card everyone sees", w3);
  const season = probe.season ?? "summer", drawn = E.weatherOf({ rain: 1, heat: 4, sight: 1, wind: 2 }, { season }), v3 = (await look()).v;
  check(J(v3.weather) === J(drawn) && v3.wind === "west", `3. by the book's tables, for ${season}: ${J(drawn)}, the wind from the west`, v3.weather);
  await patch(SKIFF, { ...CLEAR, "weather.wind": "light", wind: "west" });
  const st3 = await DH({ action: "sail" });
  check(st3.startsWith(`At sea: ${SKIFF} for ${TO}, day 1, 1`) || st3.startsWith(`At sea: ${SKIFF} for ${TO}, day 1, 0`), "3. the DM Helper's sail tells where they are", st3);
  const cardS = () => PS.run(() => { const r = document.querySelector("#malus-dm .mdm-sea"); return r && !r.hidden ? { text: r.textContent.replace(/\s+/g, " ").trim(), push: [...r.querySelectorAll("button[data-sea-push]")].map((b) => b.textContent) } : null; });
  const cs = await waitFor(async () => { const c = await cardS(); return c?.push.length ? c : null; }, 10000), cn = await cardN();
  check(cs?.push.length === 1 && !!cn && cn.push.length === 0 && /60 miles still to go/.test(cn.text), "3. both panels show the voyage; Push it is the tiller's alone, +1 under sail", { cs, cn });
  await PS.run(() => { document.querySelector("#malus-dm .mdm-sea button[data-sea-push]").click(); return true; });
  check((await waitFor(async () => (await look()).v.push === 1, 10000)) === true, "3. the sailor's own click on Push it reaches the voyage", (await look()).v.push);
  await sail({ op: "shift", hours: 8 });
  const push3 = await PS.rollOwed(S.id, "sail", { step: "push", roll: 95 });
  check(push3.difficulty === "vhard" && push3.skill === "Sail (Coastal)", "3. the push is a Very Hard Sail test in the sailor's own window", push3);
  m = await mark();
  const hand3 = await PS.rollOwed(S.id, "sail", { step: "handle", sl: 2 });
  const l3 = await told(m, /makes [\d.]+ miles? in/);
  check(hand3.difficulty === "average" && /makes 24 miles in 8 hours: Move 4, good speed, the push came to nothing\./.test(l3 ?? ""), "3. then her handling, +2 SL: Move 4, 24 miles, the push came to nothing", { hand3, l3 });
  check(/They believe 36 miles still to go\./.test(l3 ?? "") && /Now pass \{hours: 8\}/.test(l3 ?? "") && !/The truth/.test(l3 ?? ""), "3. the DM hears what they believe and how long to pass", l3);
  const early = await sail({ op: "shift" });
  check(/^Refused: /.test(early) && /still owes? a test/.test(early), "3. nobody sails on while a test is owed", early);
  m = await mark();
  const end3 = await PS.rollOwed(S.id, "sail", { step: "tired", roll: 95 });
  await told(m, /Fatigued \(on the sheet\)/);
  check(end3.skill === "Endurance" && end3.difficulty === "difficult" && await condition(S.id, "fatigued"), "3. after a push the Endurance test is Difficult; failed, the sailor is Fatigued on the sheet", end3);
  await rested(S.id);
  // the navigator: a hand too (tired), then a first voyage's sea sickness, one window at a time
  await PN.rollOwed(N.id, "sail", { step: "tired", roll: 3 });
  m = await mark();
  const sick3 = await PN.rollOwed(N.id, "sail", { step: "sick", roll: 94 });
  const ls = await told(m, /sea sick/);
  check(sick3.difficulty === "difficult" && await sickness(), "3. a first voyage: Difficult Endurance, failed, and Sea Sickness is on the sheet", { sick3, ls });
  check(!(await PS.owes(S.id, "sail", { ms: 0 })), "3. the sailor, trained in Sail, has been to sea before and owes no such test");
  const soon = await sail({ op: "shift" });
  check(/^Refused: The last stretch's hours have not passed: pass \{hours: 8\} first/.test(soon), "3. nor before the clock has passed the stretch", soon);

  // ---------- 4. the day's end: the navigator is wrong, the players' card says all is well, the DM's line knows better ----------
  await DH({ action: "pass", hours: 8, rest: "rough" });
  await seaDice([5]);   // midday's wind check, no change
  await sail({ op: "day" });
  const hand4 = await PS.rollOwed(S.id, "sail", { step: "handle", sl: 0 });
  info(`4. ${J(hand4)}`);
  m = await mark();
  const cure4 = await PN.rollOwed(N.id, "sail", { step: "cure", roll: 3 });
  await told(m, /used to the sea for good/);
  check(cure4.difficulty === "challenging" && !(await sickness()), "4. the day at sea over, a Challenging Endurance test gets the navigator used to it for good: the illness is off the sheet", cure4);
  await rested(N.id);
  await seaDice([5, 1], true);   // Course Change: somewhat lost, a tenth further
  m = await mark(); at0 = Date.now() - 500;
  const nav4 = await PN.rollOwed(N.id, "sail", { step: "nav", sl: -4 });
  const l4 = await told(m, /Yours alone/);
  const v4 = (await look()).v, belief = v4.think.left;
  check(nav4.skill === "Navigation" && /somewhat lost, a tenth further to go/.test(l4 ?? "") && v4.left > belief, "4. the navigator's -4 SL: truly a tenth further, on the DM's line alone", { nav4, l4, left: v4.left, belief });
  const cards4 = { S: await cardS(), N: await cardN() };
  check(Object.values(cards4).every((c) => c.text.includes(`${belief} miles still to go`) && !c.text.includes(`${v4.left}`) && !/truth|lost/i.test(c.text)), "4. the players' cards show what the navigator believes, no hint more", cards4);
  const seen4 = await PN.run((t0) => game.messages.filter((m) => m.timestamp >= t0 && m.visible).map((m) => String(m.content).replace(/<[^>]*>/g, " ")).filter((x) => /Course Change/.test(x)), at0);
  const mine4 = (await messages(at0)).find((m) => /Course Change/.test(m.text));
  check(!seen4.length && !!mine4 && J(mine4.whisper) === J(["Claude"]), "4. the Course Change dice went to the hidden login alone, in no player's window", { seen4, mine4 });
  check((await DH({ action: "sail" })).includes("The truth, yours alone: truly"), "4. and the voyage's line on the DM's prompt has it");
  if (argv.includes("--dm")) {
    const dm = player({ pc: { token: N.name, player: N.player } }), since = await dm.say(`I look up from the chart. By my reckoning, how many miles are left to ${TO}?`), r = await dm.nextReply(since);
    info(`4. the DM: ${plain(r?.text).slice(0, 900)}`);
    const said = (n) => new RegExp(`\\b(?:${n}|thirty[- ]${["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"][n - 30]})\\b`, "i").test(r?.text ?? "");
    check(said(belief) && !said(v4.left), "4. the DM's own answer is what they believe, not the truth", r?.text);
  }

  // ---------- 5. the winds: ahead, tacking, none, a gale ----------
  await drop();
  const at = async (o) => { const v = (await look()).v; await patch(SKIFF, { ...CLEAR, until: v.at, worked: 0, pushed: false, battened: false, ...o }); };
  info(`5. ${(await DH({ action: "pass", hours: 16, rest: "rough" })).split("\n")[0]}`);   // to eight the next morning
  await seaDice([5, 5, 5, 1, 4, 1, 2, 1]);   // dusk, midnight and dawn: no change of wind; then the dawn's weather
  const first5 = await sail({ op: "shift", hours: 1 });
  check(/Dawn, day 2 at sea/.test(first5), "5. the next day's weather is drawn with its first stretch", first5);
  await PS.rollOwed(S.id, "sail", { step: "handle", sl: 0 }); await sleep(3000); await drop();
  const stretch = async (o, rolls) => {
    await at(o);
    const said = await sail({ op: "shift", hours: 1 }), t = await mark();
    for (const r of rolls) await PS.rollOwed(S.id, "sail", r);
    const l = rolls.length ? await told(t, /makes [\d.]+ miles? in|driven [\d.]+ miles?/) : null;
    await sleep(1500); await drop();
    return { said, l };
  };
  const head = await stretch({ "weather.wind": "fresh", wind: "east" }, [{ step: "handle", sl: 0 }]);
  check(/Move 2\.3, her usual speed, the wind takes 25%/.test(head.l ?? ""), "5. a Fresh Breeze in her teeth takes a quarter of her Move", head);
  const tack = await stretch({ "weather.wind": "fresh", wind: "north" }, [{ step: "tack", roll: 95 }, { step: "handle", sl: 0 }]);
  check(/the tack failed, so the wind gives nothing/.test(tack.l ?? ""), "5. a side wind: the tack is a test of its own, and failed it gives nothing", tack);
  const calm = await stretch({ "weather.wind": "doldrums" }, []);
  check(/is becalmed: under sail she does not move in 1 hour/.test(calm.said) && !/owes a test: handling/.test(calm.said), "5. no wind at all: she lies becalmed, and nobody rolls", calm);
  const gale = await stretch({ "weather.wind": "strong", wind: "north" }, [{ step: "batten", roll: 95 }]);
  check(/Critical/.test(gale.l ?? "") && /battened down and driven [\d.]+ miles? off to starboard/.test(gale.l ?? ""), "5. a gale abeam: the sails not down in time take a Critical Hit, and she is driven before it", gale);

  await at({ "weather.wind": "light", wind: "west", left: 500, "think.left": 500 });
  await sail({ op: "day" });
  await PS.rollOwed(S.id, "sail", { step: "handle", sl: 0 });
  check(!!(await PS.owes(S.id, "sail", { step: "tired" })) && !(await PN.owes(N.id, "sail", { step: "nav", ms: 0 })), "5. a day in one: eight hours, then the afternoon waits for the sailor's Endurance test");
  await seaDice([5], true);   // midday's wind check, no change
  await PN.rollOwed(N.id, "sail", { step: "tired", roll: 3 });
  await PS.rollOwed(S.id, "sail", { step: "tired", roll: 3 });
  m = await mark();
  await PS.rollOwed(S.id, "sail", { step: "handle", sl: 0 });
  const dusk5 = await told(m, /The daylight is gone/);
  check(/in 2 hours/.test(dusk5 ?? "") && /Now pass \{hours: 10\}/.test(dusk5 ?? "") && !!(await PN.owes(N.id, "sail", { step: "nav" })), "5. then the last two hours of light, and the navigator at dusk", dusk5);
  await drop();

  // ---------- 6. rocks: seen and steered clear of; missed, struck, aground ----------
  await at({ "weather.wind": "light", wind: "west" });
  const watch = await sail({ op: "sight", hazard: "rocks", at: 50, lookout: N.first });
  const eye = await PN.owes(N.id, "sail", { step: "look" });
  check(/owes a test: Perception/.test(watch) && eye?.difficulty === "challenging" && eye.why === "keeping watch ahead", "6. rocks at fifty yards: the lookout owes a Challenging Perception test whose window names no rocks", { watch, eye });
  await PN.rollOwed(N.id, "sail", { step: "look", roll: 3 });
  m = await mark();
  const clear6 = await PS.rollOwed(S.id, "sail", { step: "avoid", roll: 3 });
  check(clear6.difficulty === "average" && !!(await told(m, /She is past it/)), "6. seen at fifty yards, an Average Manoeuvre test steers clear", clear6);
  await sleep(1500); await drop();
  await inPage(async (n) => { const b = window.__sea.boat(n); await b.update({ "system.status.wounds.value": Number(b.system.status.wounds.max) }); return true; }, SKIFF);
  await patch(SKIFF, { m: 4 });
  await sail({ op: "sight", hazard: "rocks", at: 50, lookout: N.first });
  await PN.rollOwed(N.id, "sail", { step: "look", roll: 95 });
  await seaDice([10], true);
  m = await mark();
  await PN.rollOwed(N.id, "sail", { step: "look", roll: 94 });
  const l6 = await told(m, /runs onto rocks/), hit6 = await look();
  check(/takes 51 Damage in the Hull/.test(l6 ?? "") && hit6.w === 0, "6. seen at neither distance she strikes: Rating 47 and her Move 4, more than a Skiff can take", { l6, w: hit6.w });
  check(hit6.v.aground === true && /hard aground \(10 on 20\)/.test(l6 ?? ""), "6. and is hard aground on the forced 10", l6);
  await drop();
  check(/^Refused: .* is aground/.test(await sail({ op: "shift" })), "6. aground she sails nowhere");
  const off6 = await sail({ op: "hull", aground: false });
  check(/no longer aground/.test(off6) && !!(await PN.owes(N.id, "sail", { step: "nav" })), "6. pulled free, the navigator has the course to find again", off6);
  await drop();

  // ---------- 7. a chase by tens of Rounds, then by Rounds; a ram amidships ----------
  await at({ "weather.wind": "light", wind: "west" });
  await ev("(MalusTests.forced = [{ roll: 4 }], true)");
  const c7 = await sail({ op: "chase", quarry: SKIFF, pursuer: { name: COG, move: 8, skill: 60 }, distance: 23, water: "open", reach: 3 });
  const clocks = () => inPage((n) => [...(globalThis.clockDatabase?.values?.() ?? [])].filter((c) => c.name.includes(n)).map((c) => ({ name: c.name, value: c.value, max: c.max })), COG);
  check(/230 yards behind\. 1000 yards and they are away/.test(c7) && (await clocks())[0]?.value === 23, "7. a chase: the Distance is on a clock everyone sees", { c7, clocks: await clocks() });
  const steps = [];
  for (let i = 0; i < 8 && !/alongside|away\./.test(steps.at(-1) ?? ""); i++) {
    if (i) { await ev("(MalusTests.forced = [{ roll: 4 }], true)"); await sail({ op: "chase" }); }
    m = await mark();
    await PS.rollOwed(S.id, "sail", { step: "chase", roll: 95 });
    steps.push(await told(m, /After \d+ Rounds/) ?? "no line");
  }
  info(`7. ${steps.join(" || ")}`);
  check(/After 10 Rounds/.test(steps[0]) && steps.some((x) => /After 1[1-9] Rounds/.test(x)) && /boats alongside/.test(steps.at(-1)), "7. ten Rounds a step until they can touch, then Round by Round, to alongside", steps);
  check(!(await clocks()).length, "7. the clock goes when it is over", await clocks());
  await inPage(async (n) => { const b = window.__sea.boat(n); await b.update({ "system.status.wounds.value": Number(b.system.status.wounds.max) }); return true; }, SKIFF);
  const ram = await sail({ op: "ram", by: { boat: ROWBOAT, how: "oars", tiller: "Old Hans", skill: 45 }, into: { boat: SKIFF, tiller: S.first }, where: "amidships" });
  const sum = E.collide({ from: { m: 3, t: 35, w: 10 }, into: { t: 40, w: 20 }, struck: "amidships" }), r7 = await look(), b7 = await look(ROWBOAT);
  check(ram.includes(`takes ${sum.into.damage} Damage in the Hull`) && r7.max - r7.w === Math.max(0, sum.into.damage - 4) && b7.max - b7.w === Math.min(b7.max, Math.max(0, sum.from.damage - 3)),
    `7. the Rowboat rams her amidships: ${sum.into.damage} Damage to the Skiff, ${sum.from.damage} to itself, less each one's Toughness`, { ram, skiff: r7.w, rowboat: b7.w });

  // ---------- 8. on deck: rain on a test from the sheet, once; and in ----------
  const climb = () => PN.run(async (id) => Number((await game.actors.get(id).setupSkill("Climb", { skipDialog: true })).preData.testModifier ?? 0), N.id);   // set up as their sheet does, never rolled
  await patch(SKIFF, { "weather.rain": "none" });
  await sleep(1000);
  const dry = await climb();
  await patch(SKIFF, { "weather.rain": "heavy" });
  await sleep(1000);
  const wet = await climb();
  check(dry - wet === 20, "8. heavy rain takes 20 off a Climb made on deck, once", { dry, wet });
  const far = await sail({ op: "in" });
  check(/^Refused: .* is still [\d.]+ miles? off/.test(far), "8. she is not in while the place is miles off", far);
  const home = await sail({ op: "in", at: "a quiet cove" });
  check(/is in at a quiet cove/.test(home) && !(await look()).v, "8. in: the voyage is closed", home);
  check((await waitFor(async () => !(await cardN()), 10000)) === true, "8. the players' card is gone");
} catch (e) {
  fail("the run stopped", String(e?.stack ?? e).slice(0, 900));
} finally {
  await PS.close(); await PN.close();
  await drop().catch(() => {});
  await seaDice([]).catch(() => {}); await seaDice([], true).catch(() => {});
  await ev("(MalusTests.forced = [], MalusTests.quiet = false, true)").catch(() => {});
  await askT("quiet", false).catch(() => {});
  await inPage(async () => { try { await game.journal.getName("DM Helper (Sandbox)")?.unsetFlag("world", "malusSeaJobs"); } catch {} return true; }).catch(() => {});
  if (!KEEP) {
    for (const p of [S, N].filter(Boolean)) await inPage(async (id) => { await game.actors.get(id)?.update({ "flags.world.-=malusSea": null }); return true; }, p.id).catch(() => {});
    const rs = await inPage(async () => String(await game.macros.getName("Sandbox setup").execute({ args: { action: "reset" } })), null, 180000).catch((e) => `failed: ${e.message}`);
    info(`sandbox reset: ${rs.split("\n").slice(0, 3).join(" | ")}`);
    info(`binned: ${(await inPage(() => window.__sea.bin()).catch((e) => [e.message])).join(", ") || "nothing"}`);
  }
  if (prevScene && prevScene.id !== (await ev(STATE)).active?.id) { await inPage(async (id) => { await game.scenes.get(id)?.activate(); return true; }, prevScene.id).catch(() => null); info(`the table is back on ${prevScene.name}`); }
}
const after = await campaign();
check(J(after) === J(before), "9. the campaign's PCs are as they were", { before, after });
info("9. then the Sandbox check: node dm-kit/build-test/sandbox/test-check.mjs");
finish();
