// Airship journeys #148, Build 1 (brief project-files/briefs/airship-journeys.md, "Build 1's PC step"): journeys by air, the
// real test in Foundry, for the PC step. Run from the clone's top folder with Foundry up, no player in the game and no music,
// after the push is deployed (tools/deploy.ps1: dm-helper.js), every GM window reloaded (reload-gm.mjs --if-stale) and the
// bridge restarted (node dm-kit/build-test/resume-rule/restart-bridge.mjs: pages.py learned the air_journey event):
//   node dm-kit/build-test/mounts/test-skycraft.mjs                 first, as it stood (the brief's check 1)
//   node dm-kit/build-test/mounts/test-air-journey.mjs              every check, then the sandbox reset and the bin
//   node dm-kit/build-test/mounts/test-air-journey.mjs --only 7,8   the set-up and those steps alone
//   node dm-kit/build-test/mounts/test-air-journey.mjs --keep       leaves the scene, the craft and the copies as they end
//   node dm-kit/build-test/mounts/test-air-journey.mjs --cleanup    bins the test's scene and its sheets (nothing deleted)
// It backs the world up first and works in the sandbox only. A journey by air needs no map, so the craft are sheets, not
// tokens: an Airship (Medium), a Gyrocopter and a War Balloon made from the pack's sheets, and an NPC pilot, all flagged as
// the sandbox's and the test's own (binned at the end). One sandbox copy (D) is given Sail (Skycraft) in its own player's
// headless Edge window and flies her; its owed tests are rolled there with a forced die. The dice are set where a roll
// decides a check: the wind's in this login (the DM Helper's travel runs here), an NPC's test here too, what a failed owed
// test throws (the location chart, the feet lost) in the table's window. The game clock is never moved: each step starts
// her own clock (her flag's `at`) on a later day, at the hour the check needs. The tests keep their lines to themselves
// (quiet), so no DM turn is spent. The campaign's PCs are compared before and after. Prints PASS / FAIL / INFO lines; exits
// 1 on a FAIL.
// What only this run can tell (cloud tests use a stand-in Foundry), printed as INFO at the start: the sheet's own Move and
// motive power, whether the system counts her load (status.encumbrance), and that the Coal item is made and weighed.
import path from "node:path";
import { pathToFileURL } from "node:url";
import { sleep, fail, info, check, finish, ev, inPage, reloadClaude } from "../fight-engine/fight-lib.mjs";
import { learn } from "../sailing/sea-lib.mjs";
import { argv, begin, end, first, forceHere, forceTable, helper, J, quiet, tableLine, waitFor, wheels, whole } from "../vehicles/vehicle-lib.mjs";

const AE = await import(pathToFileURL(path.resolve("dm-kit/voice/foundry-module/malus-narrator/air-engine.js")).href);
const BY = "air journey test (#148)", KEY = "air", ASKER = "air_sail";
const ONLY = argv.includes("--only") ? String(argv[argv.indexOf("--only") + 1] ?? "").split(",").map(Number) : null;
const SHIP = "zz Test Airship", GYRO = "zz Test Gyrocopter", BALLOON = "zz Test War Balloon", PILOT = "zz Test Sky Pilot";
const DAWN = 6, MIDDAY = 12;
const NONE = { hull: 0, deck: 0, engine: 0, balloon: 0 };

const T = await begin({ by: BY, D: [6, 11], H: [8, 11], scenes: [{ key: KEY, name: "zz Air journey test", cols: 60, rows: 40 }] });
const { D, PD } = T, DN = first(D.name);

// ---------- in the Claude login's page ----------
// a sheet of the test's own, made from a pack's (a craft) or bare (the pilot); one an earlier run left is used again
async function make({ name, from, by }) {
  const mine = { sandbox: true, vehiclesTest: "bought", airTest: true };
  let a = game.actors.find((x) => x.name === name && x.getFlag("world", "airTest") && !x.getFlag("world", "buildBin"));
  if (a) return { id: a.id, uuid: a.uuid, name: a.name, kept: true };
  if (!from) {
    const chars = Object.fromEntries(["ws", "bs", "s", "t", "i", "ag", "dex", "int", "wp", "fel"].map((k) => [k, { initial: 40 }]));
    a = await Actor.create({ name, type: "npc", system: { characteristics: chars }, flags: { world: { ...mine, by } } }, { skipItems: true, skipSpecialisationChoice: true });   // or WFRP4e asks "Add Basic Skills?" and waits
    return { id: a.id, uuid: a.uuid, name: a.name };
  }
  for (const p of game.packs.filter((p) => p.documentName === "Actor")) {
    const e = [...await p.getIndex({ fields: ["type"] })].find((x) => x.type === "vehicle" && x.name === from);
    if (!e) continue;
    const d = (await p.getDocument(e._id)).toObject();
    delete d._id; delete d.folder;
    Object.assign(d, { name, flags: { ...(d.flags ?? {}), world: { ...(d.flags?.world ?? {}), ...mine, by, malusSky: { sheet: from } } } });
    foundry.utils.setProperty(d, "system.status.wounds.value", Number(d.system?.status?.wounds?.max) || 0);
    a = await Actor.create(d);
    return { id: a.id, uuid: a.uuid, name: a.name, pack: p.collection };
  }
  return { error: `no vehicle sheet called "${from}" in the Actor packs` };
}
// how she stands: her journey's state, her coal, what her sheet itself says
const shipOf = (id) => inPage((id) => {
  const a = game.actors.get(id), s = a.system, coal = a.items.filter((i) => /^coal$/i.test(i.name));
  return { st: MalusSky.journey.stateOf(a), coal: MalusSky.journey.coalOn(a), takes: MalusSky.journey.takes(a.name, "sandbox"),
    sheet: { move: s.details?.move?.value ?? null, motive: s.details?.motivePower?.value ?? null, carries: s.status?.carries ?? null, enc: s.status?.encumbrance ?? null,
      wounds: [Number(s.status?.wounds?.value), Number(s.status?.wounds?.max)], items: a.items.map((i) => `${i.name} (${i.type}, ${i.system?.encumbrance?.value ?? "-"} Enc)`) },
    coalItems: coal.map((i) => ({ type: i.type, enc: i.system?.encumbrance?.value, n: i.system?.quantity?.value })) };
}, id);
const setFlag = (id, flag) => inPage(async ({ id, flag }) => {
  const a = game.actors.get(id);
  await a.update({ "flags.world.-=malusAir": null });
  await a.update({ "flags.world.malusAir": flag });
  return true;
}, { id, flag });
const clockNow = () => inPage(() => Number(game.time.worldTime) || 0);
const owedOf = (id) => inPage(({ id, asker }) => MalusTests.owedFor(game.actors.get(id)).filter((e) => e.asker === asker).map((e) => ({ id: e.id, skill: e.test?.skill, difficulty: e.test?.difficulty, sl: e.test?.slBonus ?? 0, why: e.test?.why ?? e.why })), { id, asker: ASKER });
const dropOwed = (id) => inPage(async ({ id, asker }) => { const out = []; for (const e of MalusTests.owedFor(game.actors.get(id)).filter((e) => e.asker === asker)) { await MalusTests.dropOwed({ id: e.id }); out.push(e.id); } return out.length; }, { id, asker: ASKER });
const fatigued = (id) => inPage((id) => !!game.actors.get(id).hasCondition?.("fatigued"), id);
const woundsOf = (id) => inPage((id) => Number(game.actors.get(id).system.status.wounds.value), id);
// dice for what the journey throws in this login (the wind, a carried-off side), and for an NPC's tests here
const diceHere = (dice) => ev(`MalusVehicle.test.table({ dice: ${J(dice)} }).dice`);

// ---------- the run's own words ----------
let ship = null, gyro = null, balloon = null, pilot = null, day = 0, base = 0;
// her own clock on a new day at this hour: later than the game's and than anything she flew before
const at = (hour) => (base + (day += 2)) * 86400 + hour * 3600;
const wind = (strength, direction, secs) => ({ strength, direction, at: AE.watchAt(secs) });
// her state written whole for a step: in the air at 100 feet on fins, nothing broken, three repairs, unless `more` says
async function fresh(craft, hour, more = {}, blows = null) {
  const secs = at(hour);
  await dropOwed(D.id);
  await diceHere([]); await wheels({ dice: [] }); await forceHere([]); await forceTable([]);
  await setFlag(craft.id, { up: true, down: null, feet: 100, power: "fins", wind: blows ? wind(...blows, secs) : null, crits: { ...NONE }, left: null, off: null, kit: { ...AE.KIT }, burned: 0, at: secs,
    steamed: 0, said: null, night: null, pilot: null, crew: [], ...more });
  return secs;
}
const who = { driver: D.name, actors: [D.name] };
const travel = async (by, more, crew = who) => { const r = await helper({ action: "travel", by, ...crew, ...more }); info(`   travel ${J(more)} -> ${r.replace(/\n/g, " | ").slice(0, 1100)}`); return r; };
// D's owed test rolled in their own window, and the line the table's window made of it
const rolled = async (roll, re, { table = null } = {}) => {
  const t0 = Date.now() - 500;
  if (table) await wheels({ dice: table });
  const said = await PD.rollOwed(D.id, ASKER, roll);
  info(`   the roll (${roll}): ${said}`);
  const line = await tableLine(t0, re, 45000);
  info(`   ${line ?? "no such line from the table's window"}`);
  return { said, line: line ?? "" };
};
const step = async (n, what, fn) => {
  if (ONLY && !ONLY.includes(n)) return;
  info(`---------- ${n}. ${what} ----------`);
  try { await fn(); } catch (e) { fail(`${n}. the step stopped (${what})`, String(e?.stack ?? e).slice(0, 700)); }
};

try {
  // ---------- 0. this build in both windows, the sheets, the pilot ----------
  let build = await ev("globalThis.MalusSky?.journey?.build ?? null");
  if (build !== AE.BUILD) {
    info(`this login runs air journeys ${build ?? "none"}: reloading it`);
    if (!(await reloadClaude())) throw new Error("the Claude login did not come back after a reload");
    build = await ev("globalThis.MalusSky?.journey?.build ?? null");
  }
  check(build === AE.BUILD, `0. this login runs ${AE.BUILD}`, build);
  if (build !== AE.BUILD) throw new Error("the air journeys' code is not loaded here");
  const handlers = (await ev(`MalusTests.ask("state")`, 20000))?.handlers ?? [];
  check(handlers.includes(ASKER), "0. the table's window takes the journey's owed tests (reload it if not)", handlers);
  await quiet(true);
  base = Math.floor((await clockNow()) / 86400) + 2;
  ship = await inPage(make, { name: SHIP, from: "Airship (Medium)", by: BY });
  gyro = await inPage(make, { name: GYRO, from: "Gyrocopter", by: BY });
  balloon = await inPage(make, { name: BALLOON, from: "War Balloon", by: BY });
  pilot = await inPage(make, { name: PILOT, from: null, by: BY });
  for (const x of [ship, gyro, balloon, pilot]) if (x.error) throw new Error(x.error);
  const s0 = await shipOf(ship.id);
  info(`0. the Airship (Medium) sheet (${ship.pack ?? "kept from an earlier run"}): ${J(s0.sheet)}`);
  check(s0.takes && (await shipOf(gyro.id)).takes && (await shipOf(balloon.id)).takes, "0. the three sheets are skycraft a journey takes, with no token on a map", { ship: s0.takes });
  // the Dwarfs pack leaves the sheet's motive power blank (seen 2026-12-30): the code takes the book's word, and steps 3 to 7 prove the wind
  info(`0. her sheet's motive power: "${s0.sheet.motive ?? ""}" (blank = the code takes the book's word for the wind)`);
  await PD.open(D.player);
  const sail = await learn(PD, D.id, { "Sail (Skycraft)": 10 });
  info(`0. ${DN}'s Sail (Skycraft): ${J(sail)}`);
  const taught = await inPage(async (id) => {
    const a = game.actors.get(id), p = game.packs.get("wfrp4e-core.items"), e = [...await p.getIndex({ fields: ["type"] })].find((x) => x.type === "skill" && x.name.toLowerCase().split(" (")[0].trim() === "sail");
    if (!a.itemTypes.skill.some((i) => /^sail\s*\(\s*skycraft/i.test(i.name))) {
      if (!e) return { error: "no Sail skill in the Core items" };
      const d = (await p.getDocument(e._id)).toObject();
      delete d._id; d.name = "Sail (Skycraft)"; foundry.utils.setProperty(d, "system.advances.value", 10);
      await a.createEmbeddedDocuments("Item", [d], { skipSpecialisationChoice: true });
    }
    return a.itemTypes.skill.filter((i) => /^sail\s*\(\s*skycraft/i.test(i.name)).map((i) => ({ adv: i.system.advances.value, total: i.system.total?.value }));
  }, pilot.id);
  info(`0. ${PILOT}'s Sail (Skycraft): ${J(taught)}`);

  // ---------- 2. coal on her sheet, her load, the plan ----------
  await step(2, "90 Enc of Coal: her load shows it, and the plan for 80 miles", async () => {
    await fresh(ship, DAWN, { up: false });
    const c = await travel(SHIP, { coal: 90 }), s = await shipOf(ship.id), m = c.match(/carries 90 Enc of coal now\. Load: (\d+(?:\.\d+)?) of (\d+) Enc/);
    info(`2. her Coal on the sheet: ${J(s.coalItems)}; the system's own count of her load: ${J(s.sheet.enc)}`);
    check(s.coal === 90 && s.coalItems.length === 1, "2. Coal is one item on her sheet, 90 Enc", s.coalItems);
    check(!!m && Number(m[1]) >= 90 && Number(m[2]) > 0, "2. her load counts the coal against her Carries", c);
    const p = await travel(SHIP, { miles: 80 });
    check(/On vanes and fins: 2 miles an hour[^\n]*80 miles in 40 hours[^\n]*no coal/.test(p), "2. the plan on fins: Move 2, 40 hours, no coal", p);
    check(/On steam: 6 miles an hour[^\n]*80 miles in 13\.3 hours[^\n]*coal 22\.2 Enc/.test(p), "2. the plan on steam: Move 6, 13.3 hours, 22.2 Enc", p);
    check(/Coal aboard: 90 Enc, 54 hours of steam/.test(p) && new RegExp(`At the controls: ${DN}`).test(p), "2. the coal aboard in hours of steam, and who has the controls", p);
  });

  // ---------- 3. a Stage on fins, then on steam ----------
  await step(3, "the take-off owed; fins with a light tail wind burn no coal; steam burns 10 Enc in six hours", async () => {
    await fresh(ship, DAWN, { up: false });
    await travel(SHIP, { coal: 90 });
    const up = await travel(SHIP, { hours: 6, power: "fins", takeoff: true });
    check(/owes an Average \(\+20\) Sail \(Skycraft\) Test to take off/.test(up) && !/flies/.test(up), "3. the take-off is the pilot's own Average test, owed: nothing flown yet", up);
    const r = await rolled(5, /took .+ up: 100 feet/);
    check(!!r.line && (await shipOf(ship.id)).st.up, "3. passed in their own window: she is up at 100 feet", r);
    await diceHere([3, 1]);
    const f = await travel(SHIP, { hours: 6, power: "fins" }), s1 = await shipOf(ship.id);
    check(/The wind \(3, 1\): a light tail wind\./.test(f), "3. the wind is rolled at the start, both dice shown", f);
    check(/flies 6 hours on vanes and fins at 100 feet: 2\.1 miles an hour \(a light tail wind: \+5% for the wind\), 12\.6 miles\. No coal burned\./.test(f) && s1.coal === 90, "3. on fins: 12.6 miles in six hours, no coal burned", { f, coal: s1.coal });
    await diceHere([5]);
    const g = await travel(SHIP, { hours: 6, power: "steam" }), s2 = await shipOf(ship.id);
    check(/Midday: the wind is checked \(5\): it holds/.test(g), "3. at midday the wind is checked by one d10", g);
    check(/flies 6 hours on steam at 100 feet: 6\.3 miles an hour[^\n]*37\.8 miles\. Coal burned: 10 Enc, 80 Enc left\./.test(g) && s2.coal === 80, "3. on steam: 10 Enc for six hours, off her sheet", { g, coal: s2.coal });
  });

  // ---------- 4. a Bracing side wind: the tack ----------
  await step(4, "a Bracing side wind: the tack test is the pilot's own; passed +5%, failed nothing", async () => {
    await fresh(ship, DAWN, {}, ["bracing", "side"]);
    const a = await travel(SHIP, { hours: 6, power: "fins" }), owed = await owedOf(D.id);
    check(/owes a Challenging \(\+0\) Sail \(Skycraft\) to tack across the wind/.test(a) && owed.length === 1 && !/flies/.test(a), "4. the tack is owed in their player's window, and the flight waits", { a, owed });
    const r = await rolled(5, /tacked her across the wind/);
    check(/2\.1 miles an hour \(a bracing side wind: \+5% for the wind\), 12\.6 miles/.test(r.line), "4. passed: +5%", r);
    await fresh(ship, DAWN, {}, ["bracing", "side"]);
    await travel(SHIP, { hours: 6, power: "fins" });
    const q = await rolled(99, /could not tack her/);
    check(/2 miles an hour \(a bracing side wind: the wind gives nothing\), 12 miles/.test(q.line), "4. failed: the side wind gives nothing", q);
  });

  // ---------- 5. twelve hours across dusk ----------
  await step(5, "twelve hours across dusk: one wind check, and the night watch with one pilot and with two", async () => {
    await fresh(ship, MIDDAY, {}, ["light", "tail"]);
    await diceHere([5]);
    const a = await travel(SHIP, { hours: 12, power: "fins" }), checks = a.match(/wind is checked/g) ?? [];
    check(checks.length === 1 && /Dusk: the wind is checked \(5\)/.test(a), "5. the wind check comes at dusk only", a);
    check(/nobody aboard can relieve them/.test(a) && /Flown in this call: 6 hours\. `pass` them, then call again with hours: 6/.test(a), "5. one pilot: the flight stops at the night watch, six hours flown", a);
    const b = await travel(SHIP, { hours: 6, power: "fins", night: "on" });
    check(/owes a Challenging \(\+0\) Endurance Test for the night watch/.test(b) && /flies 6 hours/.test(b), "5. flying on is their choice in the call: an Endurance test owed, and she flies", b);
    const r = await rolled(99, /failed the Endurance Test for the night watch: Fatigued/);
    const tired = await waitFor(() => fatigued(D.id), 10000);
    check(!!r.line && !!tired, "5. failed: Fatigued on their sheet", { r, tired });
    info(`5. ${J(await whole([D.token]))}`);
    await fresh(ship, MIDDAY, {}, ["light", "tail"]);
    await diceHere([5]);
    const c = await travel(SHIP, { hours: 12, power: "fins" }, { driver: D.name, actors: [D.name], aboard: `${D.name}, ${PILOT}` });
    check(/Flown in this call: 12 hours/.test(c) && !/relieve them/.test(c) && (await owedOf(D.id)).length === 0, "5. a second pilot aboard: the night watch is flown, nothing owed", c);
  });

  // ---------- 6. height, and coal out ----------
  await step(6, "at 800 and 1,600 feet: 2 and 6 Enc an hour; coal out on steam", async () => {
    await fresh(ship, DAWN, {}, ["calm", "tail"]);
    await travel(SHIP, { coal: 90 });
    const a = await travel(SHIP, { hours: 1, power: "fins", feet: 800 });
    check(/at 800 feet: 2 miles an hour[^\n]*Coal burned: 2 Enc, 88 Enc left/.test(a), "6. at 800 feet on fins: 2 Enc an hour", a);
    const b = await travel(SHIP, { hours: 1, power: "fins", feet: 1600 });
    check(/at 1,600 feet[^\n]*Coal burned: 6 Enc, 82 Enc left/.test(b) && (await shipOf(ship.id)).coal === 82, "6. at 1,600 feet: 6 Enc an hour", b);
    await travel(SHIP, { coal: 5 });
    const c = await travel(SHIP, { hours: 5, power: "steam", feet: 100 }), s = await shipOf(ship.id);
    check(/is out of coal[^\n]*comes down to 100 feet and flies on vanes and fins alone/.test(c) && s.coal === 0 && s.st.power === "fins" && s.st.feet === 100, "6. coal out on steam: on fins at 100 feet, and the line says so", { c, st: s.st, coal: s.coal });
    const d = await travel(SHIP, { hours: 1, power: "fins", feet: 800 });
    check(/has no coal to heat her gas: she stays at 100 feet/.test(d), "6. with no coal she cannot climb", d);
  });

  // ---------- 7. a gale ----------
  await step(7, "a Very Strong head wind: the flight stops for three choices; land, ride, run", async () => {
    const gale = ["very strong", "head"];
    await fresh(ship, DAWN, { left: 80 });
    await travel(SHIP, { coal: 90 });
    await diceHere([9, 8]);
    const a = await travel(SHIP, { hours: 6, power: "fins" });
    check(/A gale: a very strong head wind/.test(a) && ['gale: "land"', 'gale: "ride"', 'gale: "run"'].every((w) => a.includes(w)) && !/Flown in this call/.test(a), "7. the gale stops the flight and names the three choices", a);
    check(new RegExp(`the choice is ${DN}'s player's alone`).test(a), "7. the choice is named as the pilot's player's", a);
    const l = await travel(SHIP, { gale: "land" });
    check(/owes a Challenging \(\+0\) Sail \(Skycraft\) to land before the gale harms her/.test(l), "7. land: a Challenging test owed", l);
    const r1 = await rolled(5, /brought .+ down and struck her fragile parts/), s1 = await shipOf(ship.id);
    check(!!r1.line && !s1.st.up && s1.st.down === "gale", "7. land, passed: she waits on the ground", { r1, st: s1.st });
    await diceHere([5]);
    const w = await travel(SHIP, { hours: 6 });
    check(/waits on the ground for 6 hours; the wind is still a very strong head wind/.test(w), "7. waiting: the wind is checked watch by watch", w);
    await fresh(ship, DAWN, { left: 80 }, gale);
    await travel(SHIP, { gale: "land" });
    const r2 = await rolled(99, /could not bring .+ down in this wind/);
    check(/owes a Difficult \(-10\) Sail \(Skycraft\) to steer her through the gale/.test(r2.line), "7. land, failed: she rides this watch out, a Difficult test owed", r2);
    const r3 = await rolled(99, /lost her to the gale/, { table: [55, 11] }), s3 = await shipOf(ship.id);
    check(/a Critical on .+'s deck \(55 on the location chart\) and 11 feet of height gone, 89 feet now/.test(r3.line) && s3.st.crits.deck === 1 && s3.st.feet === 89, "7. ride, failed: a Critical on the rolled part and 2d10 feet lost", { r3, st: s3.st });
    await fresh(ship, DAWN, { left: 80 }, gale);
    const run = await travel(SHIP, { gale: "run", hours: 6, power: "fins" }), s4 = await shipOf(ship.id);
    check(/runs before the gale for 6 hours: 15 miles back the way she came, 95 miles now lie between/.test(run) && s4.st.left === 95, "7. run: carried back, the way left grows from 80 to 95 miles", { run, left: s4.st.left });
  });

  // ---------- 8. Criticals by part, and a repair ----------
  await step(8, "each part's Critical: the spill, the splinters, the slower Engine, the lower ceiling, the fourth Balloon Critical; a repair", async () => {
    await fresh(ship, DAWN, { crits: { ...NONE, hull: 1 } }, ["calm", "tail"]);
    await travel(SHIP, { coal: 90 });
    const sp = await travel(SHIP, { spill: 90 }), m = sp.match(/holed hull spilled (\d+(?:\.\d+)?) Enc in 90 Rounds: (\d+(?:\.\d+)?) Enc of coal/), s = await shipOf(ship.id);
    check(!!m && Number(m[1]) <= 90 && Math.abs(90 - Number(m[2]) - s.coal) <= 1, "8. Hull: 1 Enc a Round for 90 Rounds, the coal's share off her sheet", { sp, coal: s.coal });
    await fresh(ship, DAWN, { crits: { ...NONE, deck: 1 } }, ["calm", "tail"]);
    const dk = await travel(SHIP, { deck: D.name });
    check(/owes a Challenging \(\+0\) Athletics Test on the deck/.test(dk), "8. Deck: the Athletics test is owed to the one on deck", dk);
    const ok = await rolled(5, /keeps clear of the splinters/);
    check(!!ok.line, "8. Deck, passed: clear", ok);
    await travel(SHIP, { deck: D.name });
    const w0 = await woundsOf(D.id), hit = await rolled(99, /is struck by splinters/);
    check(!!hit.line, "8. Deck, failed: a Strength 5 hit from splinters, by the ordinary damage path", hit);
    info(`8. ${DN}'s Wounds: ${w0} before, ${await woundsOf(D.id)} after; ${J(await whole([D.token]))}`);
    await fresh(ship, DAWN, { crits: { ...NONE, engine: 1 } }, ["calm", "tail"]);
    await travel(SHIP, { coal: 90 });
    const en = await travel(SHIP, { hours: 6, power: "steam" });
    check(/4\.5 miles an hour \([^)]*1 Engine Critical\), 27 miles/.test(en), "8. Engine: a quarter slower", en);
    await fresh(ship, DAWN, { crits: { ...NONE, engine: 1 } }, ["bracing", "side"]);
    await travel(SHIP, { hours: 6, power: "fins" });
    const sl = await owedOf(D.id);
    check(sl.length === 1 && Number(sl[0].sl) === -1, "8. Engine: -1 SL on the Sail test it is owed with", sl);
    await fresh(ship, DAWN, { crits: { ...NONE, balloon: 1 } }, ["calm", "tail"]);
    await travel(SHIP, { coal: 90 });
    const ba = await travel(SHIP, { hours: 1, power: "fins", feet: 2000 });
    check(/cannot pass 1,500 feet with 1 Balloon Critical/.test(ba), "8. Balloon: her ceiling is 500 feet lower", ba);
    await fresh(ship, DAWN, { crits: { ...NONE, balloon: 3 } }, ["very strong", "head"]);
    await travel(SHIP, { gale: "ride" });
    const b4 = await rolled(99, /lost her to the gale/, { table: [80, 5] }), s4 = await shipOf(ship.id);
    check(/Balloon \(4 now\): she can hold no height and sinks to the ground/.test(b4.line) && !s4.st.up && s4.st.down === "sunk", "8. the fourth Balloon Critical: she sinks", { b4, st: s4.st });
    // the mender is an NPC, rolled by code; Dexterity stands in for a Trade the bare sheet has not (the mending reads the
    // test's words, not its skill)
    await fresh(ship, DAWN, { up: false, crits: { ...NONE, engine: 1 } });
    await forceHere([{ roll: 5 }]);
    const md = await helper({ action: "roll", who: PILOT, test: "Dexterity", why: `mending ${SHIP}, engine` }), s5 = await shipOf(ship.id);
    info(`   ${md}`);
    check(/mended .+'s engine in 15 minutes/.test(md) && /Material for 2 more repairs aboard/.test(md) && s5.st.crits.engine === 0 && s5.st.kit.repairs === 2, "8. a repair: 15 minutes, one of her three, the Critical's effect undone", { md, st: s5.st });
  });

  // ---------- 9. the other craft ----------
  await step(9, "a Gyrocopter's hops; a War Balloon's Move and wind", async () => {
    const g = await travel(GYRO, { miles: 200 });
    check(/20 miles an hour/.test(g) && /2 hops for this way/.test(g) && /No wind table for her/.test(g), "9. a Gyrocopter for 200 miles: two hops of eight hours, no wind", g);
    await fresh(balloon, DAWN, {}, ["strong", "head"]);
    const b = await travel(BALLOON, { hours: 6 });
    check(/under her engine[^\n]*3\.2 miles an hour \(a strong head wind: -20% for the wind\), 19\.2 miles/.test(b), "9. a War Balloon into a strong head wind: Move 4 less 20%", b);
  });

  // ---------- 10. an NPC pilot, and a load past her Carries ----------
  await step(10, "an NPC pilot: every test rolled by code; a load past Carries shows its SL once", async () => {
    const crew = { driver: PILOT, aboard: PILOT, actors: [D.name] };
    await fresh(ship, DAWN, { up: false });
    await travel(SHIP, { coal: 90 }, crew);
    await forceHere([{ roll: 5 }, { roll: 5 }]);
    await diceHere([5, 5]);
    const a = await travel(SHIP, { hours: 6, power: "fins", takeoff: true }, crew), s = await shipOf(ship.id);
    check(new RegExp(`${PILOT} took .+ up`).test(a) && new RegExp(`${PILOT} tacked her across the wind`).test(a) && /flies 6 hours/.test(a) && !/ owes /.test(a) && s.st.up, "10. the take-off and the tack are rolled now, and she flies", a);
    check((await owedOf(D.id)).length === 0, "10. nothing is owed to a player");
    const over = await inPage(async (id) => {
      const a = game.actors.get(id), c = a.system.status?.carries, carries = Number(c?.max ?? c?.value ?? c) || 120;
      if (!a.items.some((i) => i.name === "zz Test Ballast")) await a.createEmbeddedDocuments("Item", [{ name: "zz Test Ballast", type: "trapping", system: { encumbrance: { value: carries }, quantity: { value: 1 }, trappingType: { value: "misc" } } }]);
      return { carries, enc: a.system.status?.encumbrance ?? null };
    }, ship.id);
    info(`10. ballast of her whole Carries put on her sheet: ${J(over)}`);
    const p = await travel(SHIP, { miles: 10 }, crew), said = p.match(/SL on every Sail \(Skycraft\) Test/g) ?? [];
    check(said.length === 1 && /Load: \d+(?:\.\d+)? of \d+ Enc, -\d+ SL on every Sail \(Skycraft\) Test \(each 10% over Carries is -1 SL\)/.test(p), "10. past her Carries: the SL on every Sail test is told once", p.split("\n")[0]);
  });
} catch (e) {
  fail("the run stopped", String(e?.stack ?? e).slice(0, 700));
} finally {
  await diceHere([]).catch((e) => info(`tidying up: ${e.message}`));
  await dropOwed(D.id).catch((e) => info(`tidying up: ${e.message}`));
  // 11. the sandbox reset, the bin, and the campaign's PCs as they were; then the Sandbox check
  await end({ by: BY, ...T });
}
finish();
await sleep(0);
