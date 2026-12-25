// Driven vehicles #131, Build 3 (brief project-files/briefs/driven-vehicles.md, "Build 3's PC step"): river boats, the real test
// in Foundry, for the PC step. Run from the clone's top folder with Foundry up, no player in the game and no music, after the
// push is deployed (tools/deploy.ps1: scene-maker.js, dm-helper.js), every GM window reloaded (reload-gm.mjs --if-stale) and the
// bridge restarted (node dm-kit/build-test/resume-rule/restart-bridge.mjs: pages.py learned the two boat parts):
//   node dm-kit/build-test/vehicles/test-boats.mjs              every check, then the sandbox reset and the bin
//   node dm-kit/build-test/vehicles/test-boats.mjs --only 3,8   the set-up and those steps alone (step 1 buys the row boat the
//                                                              others use: without it one is cast)
//   node dm-kit/build-test/vehicles/test-boats.mjs --look       only how they are drawn: the three small boats turned all four ways
//                                                              on the river, and a barge's deck, with screenshots for a person
//   node dm-kit/build-test/vehicles/test-boats.mjs --keep       leaves the scenes and the copies as they end
//   node dm-kit/build-test/vehicles/test-boats.mjs --cleanup    bins the vehicles tests' scenes and what they bought (nothing deleted)
//   then, as they stood before this build: test-vehicles.mjs, test-wrecks.mjs, ../sailing/test-sailing.mjs,
//   ../sailing/test-big-ship.mjs and the Sandbox check
// It backs the world up first and works in the sandbox only: a river of its own, 60 by 40 squares with 16 of water that run east,
// and the ready map of a river barge; two sandbox copies, each played from its own headless Edge window logged in as its player:
// D buys a row boat and rows her, H goes along. The DM's skiff and her boatmen, a barge, a patrol boat, a goblin and an archer
// are cast. The dice are set where a roll decides a check: MalusFight's for an attack, MalusTests' for an NPC's Test, the
// player's own for an owed one, and the boats' own (hazards, wind, where a blow lands) in the window that throws them. The
// tests keep their lines to themselves (quiet), so no DM turn is spent on them. The campaign's PCs are compared before and
// after. Prints PASS / FAIL / INFO lines; exits 1 on a FAIL.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { sleep, fail, info, check, ev, inPage, giveRangedSkill } from "../fight-engine/fight-lib.mjs";
import { cdp, screenFor, SHOT_CSS, SHOT_CSS_LIST } from "../effects/fx-lib.mjs";
import { learn } from "../sailing/sea-lib.mjs";
import {
  argv, at, BE as E, begin, clearDigest, digestNow, doLine, drive, dropOwed, end, endFight, first, forceHere, forceTable, helper, J, look, MODE, moved,
  named, newDigest, nextTurnOf, purse, put, quiet, S, same, SM, sq, startFight, still, tableLine, tok, useMap, V, waitFor, wheels, whole, within
} from "./vehicle-lib.mjs";

const BY = "river boats test (#131)", KEY = "river", DECK = "barge", LOOK = argv.includes("--look");
const ONLY = argv.includes("--only") ? String(argv[argv.indexOf("--only") + 1] ?? "").split(",").map(Number) : null;
const SKIFF = "zz Test Skiff", MATE1 = "zz Test Boatman", MATE2 = "zz Test Deckhand", GOB = "zz Test River Goblin", ARCHER = "zz Test River Archer", PLACE = "zz Boats test barge";
const COLS = 60, ROWS = 40, NORTH = 12, SOUTH = 28;                 // the water is the rows from NORTH to SOUTH - 1
const WATER = [[[0, NORTH * S], [COLS * S, NORTH * S], [COLS * S, SOUTH * S], [0, SOUTH * S]]];

const T = await begin({ by: BY, D: [6, 11], H: [8, 11], scenes: [{ key: KEY, name: "zz Boats test river", cols: COLS, rows: ROWS, more: { sceneMaker: { water: WATER, current: "e" } } }] });
const { D, H, PD, PH } = T, DN = first(D.name), HN = first(H.name), ids = [D.id, H.id];
// boats' sheets that earlier casts left in the sandbox go to the bin, so that this run casts new ones by the code it tests
const older = await inPage(async (by) => { const out = []; for (const a of game.actors.filter((x) => x.type === "vehicle" && x.folder?.name === "Sandbox cast" && x.getFlag("world", "sandbox") && !x.getFlag("world", "buildBin") && !x.getFlag("world", "malusVehicle")?.owner && MalusBoat.engine.boatOf(x.name))) out.push(await window.__vt.binActor(a, by)); return out; }, BY);
info(`boats' cast sheets of earlier runs put in the bin: ${older.join(", ") || "none"}`);

// ---------- in the page ----------
const onMap = (key, fn, arg = {}, ms) => inPage(fn, { key, ...arg }, ms);
const onRiver = (fn, arg, ms) => onMap(KEY, fn, arg, ms);
// how a boat stands: her sheet's state and Wounds, who is aboard, what is on her sheet
const boatOf = (id, key = KEY) => onMap(key, ({ key, id }) => {
  const v = window.__vt.scene(key).tokens.get(id), a = v.actor, w = a.system.status.wounds;
  return { name: v.name, st: MalusBoat.stateOf(a), w: Number(w.value), max: Number(w.max), t: Number(a.system.characteristics.t.value), items: a.items.map((i) => i.name), ablaze: !!a.hasCondition?.("ablaze"),
    aboard: MalusBoat.aboard(v).map((t) => t.name), driver: MalusAboard.driver(v)?.id ?? null, gone: !!v.hidden && !!v.flags?.world?.malusState?.gone };
}, { id });
const bodyOf = (id, key = KEY) => onMap(key, ({ key, id }) => { const t = window.__vt.scene(key).tokens.get(id), a = t.actor; return { w: Number(a.system.status.wounds.value), tb: Number(a.system.characteristics.t.bonus), aboard: t.flags?.world?.malusAboard?.craft ?? null, swim: t.flags?.world?.malusSwim ?? null }; }, { id });
const afloat = (l) => E.afloat(l.v, WATER, S);
// the counter everyone sees for a boat that fills
const counter = (name) => inPage((n) => [...(globalThis.clockDatabase?.values?.() ?? [])].filter((c) => c.name.includes(n)).map((c) => ({ value: c.value, max: c.max }))[0] ?? null, `The boat is filling (${name})`);
// dice for what the DM Helper's travel throws, which runs in this login; wheels() sets the table's window's
const diceHere = (dice) => ev(`MalusVehicle.test.table({ dice: ${J(dice)} }).dice`);
const travel = async (more) => { const r = await helper({ action: "travel", ...more }); info(`   travel ${J(more)} -> ${r.replace(/\n/g, " | ").slice(0, 900)}`); return r; };
// what the boats told the DM since t0, from the table's window's own log of it (aboard.js tell)
const heard = (t0, re, ms = 30000) => waitFor(async () => ((await ev(`MalusTests.ask("state")`, 20000)).log ?? []).filter((x) => x.at >= t0 && /^aboard told /.test(x.what)).map((x) => String(x.what).slice(12)).find((x) => re.test(x)) ?? null, ms, 1000);
const engineLines = async (t0) => ((await ev(`MalusFight.ask("state")`, 15000)).lines ?? []).filter((l) => l.at >= t0).map((l) => String(l.text));
// an attack line in the table's window with its dice, and those of where the blow lands -> the engine's line
const strike = async (line, dice, lands = []) => {
  await sleep(500);
  const t0 = Date.now();
  await wheels({ dice: lands });
  await ev(`MalusFight.ask("force", ${J(dice.map((roll) => ({ roll })))})`, 15000);
  const r = await ev(`MalusFight.ask("attack", ${J({ line, mode: MODE })})`, 60000).catch((e) => ({ error: e.message }));
  const told = await waitFor(async () => (await engineLines(t0)).find((x) => / attacked | shot at |did nothing|could not/.test(x)) ?? null, 45000, 1000) ?? "";
  await ev(`MalusFight.ask("force", [])`, 15000);
  await wheels({ dice: [] });
  info(`   ${line} (${dice.join(", ")}; ${lands.join(", ")}) -> ${told || J(r)}`);
  return told;
};
// a boat whole and afloat again at this square of the river, facing east; those aboard come with her
const ready = async (id, c, r) => {
  await onRiver(async ({ key, id, c, r }) => {
    const s = window.__vt.scene(key), v = s.tokens.get(id), a = v.actor, code = () => ({ malusStack: true, malusMount: true, malusAboard: true, animate: false });   // new each time: Foundry writes a token's move on them, once
    if (a.hasCondition?.("ablaze")) await a.removeCondition("ablaze", a.hasCondition("ablaze").conditionValue ?? 1);
    const crits = a.items.filter((i) => ["critical", "injury"].includes(i.type)).map((i) => i.id);
    if (crits.length) await a.deleteEmbeddedDocuments("Item", crits);
    await a.update({ "system.status.wounds.value": Number(a.system.status.wounds.max), "flags.world.-=malusBoat": null });
    await v.update({ hidden: false, "flags.world.malusState.gone": false }, code());
    await v.update(window.__vt.px(s, c, r), code());
    await MalusVehicle.test.turn(s.id, id, "e");
    await v.update(window.__vt.px(s, c, r), code());
    for (const x of [...(globalThis.clockDatabase?.values?.() ?? [])].filter((x) => x.name === `Sandbox: The boat is filling (${v.name})`)) await globalThis.clockDatabase.delete(x.id);
    await window.__vt.sleep(800);
    return true;
  }, { id, c, r });
  const l = await still(id);
  if (l.face !== "e" || J(sq(l.v)) !== J([c, r])) throw new Error(`${l.v.name} could not be made ready at ${c}, ${r}: ${J(l)}`);
  return l;
};
// the copies aboard a boat by the bank, by their own players' buttons: D at the oars, H beside
const crewUp = async (id, { h = true, oars = true } = {}) => {
  for (const [X, P, wanted, c] of [[D, PD, true, 0], [H, PH, h, 2]]) {
    const l = await look(id), on = l.people.some((t) => t.id === X.token), [bc, br] = sq(l.v);
    if (on === wanted) continue;
    if (wanted) await put(X.token, bc + c, br - 1);
    await P.press(X.id, wanted ? "getin" : "getoff", id);
  }
  if (oars && (await look(id)).driver !== D.token) await waitFor(async () => { await PD.press(D.id, "boars", id); return (await look(id)).driver === D.token; }, 15000, 1000);
  const l = await waitFor(async () => { const x = await look(id); return x.people.some((t) => t.id === D.token) && x.people.some((t) => t.id === H.token) === h && (!oars || x.driver === D.token) ? x : null; }, 15000);
  if (!l) throw new Error(`the copies are not in their seats: ${J(await look(id))}`);
  await waitFor(() => PD.owns(id), 10000);
  return still(id);
};
const refusedOf = async (P) => (await P.refused())?.line ?? "";

let boat = null, skiff = null, gob = null, archer = null, mates = [], bought = null;
const everyone = () => [D.token, H.token, gob?.id, archer?.id, ...mates.map((m) => m.id)].filter(Boolean);
// everything set back before a step: nothing owed, no dice waiting, nobody hurt or in the water, no fight on
const calm = async () => {
  await endFight();
  await wheels({ dice: [], mishaps: [] });
  await diceHere([]);
  await forceTable([]);
  await forceHere([]);
  await ev(`MalusFight.ask("force", [])`, 15000);
  const owed = await dropOwed(ids), mended = await whole(everyone());
  await onRiver(async ({ key, ids }) => { for (const t of ids.map((id) => window.__vt.scene(key).tokens.get(id)).filter((t) => t?.flags?.world?.malusSwim)) await t.update({ "flags.world.-=malusSwim": null }, { malusMount: true }); return true; }, { ids: everyone() });
  if (owed.length || mended.length) info(`   set back: ${[...mended, ...owed.map((x) => `${x} dropped`)].join("; ")}`);
};
const step = async (n, what, fn) => {
  if (ONLY && !ONLY.includes(n)) return;
  info(`---------- ${n}. ${what} ----------`);
  try { await calm(); await fn(); } catch (e) { fail(`${n}. the step stopped (${what})`, String(e?.stack ?? e).slice(0, 700)); }
};
const cast = async (who) => { const r = await SM({ action: "cast", who: [{ hidden: false, ...who }] }); info(`   cast: ${r.split("\n")[0].slice(0, 400)}`); return waitFor(() => named(who.as), 10000); };
// a skill of the Core items on an NPC's sheet, so that they can do the work
const teach = (id, skills) => onRiver(async ({ key, id, skills }) => {
  const a = window.__vt.scene(key).tokens.get(id).actor, p = game.packs.get("wfrp4e-core.items"), idx = [...await p.getIndex({ fields: ["type"] })], out = [];
  for (const [name, n] of Object.entries(skills)) {
    let i = a.itemTypes.skill.find((x) => x.name.toLowerCase().split(" (")[0] === name.toLowerCase());
    if (!i) {
      const e = idx.find((x) => x.type === "skill" && x.name.toLowerCase().split(" (")[0].trim() === name.toLowerCase());
      if (!e) return { error: `no ${name} in the Core items` };
      const d = (await p.getDocument(e._id)).toObject();
      delete d._id; d.name = name; foundry.utils.setProperty(d, "system.advances.value", n);
      [i] = await a.createEmbeddedDocuments("Item", [d], { skipSpecialisationChoice: true });
    } else await i.update({ "system.advances.value": n }, { skipExperienceChecks: true });
    out.push(`${name} +${n}`);
  }
  return out;
}, { id, skills });

// ---------- how they are drawn (--look) ----------
// The Sea of Claws sheets' own pictures: taken to lie bow up (boat.js dress). A person looks at the screenshots: does each bow
// point the way her line says?
async function looks() {
  const { findGamePage } = await import(pathToFileURL(path.resolve("tools/claude-login.mjs")).href), page = (await findGamePage()).page;
  const shot = async (what, x, y, scale) => {
    await inPage(async ({ x, y, scale }) => { canvas.tokens.releaseAll(); await canvas.animatePan({ x, y, scale, duration: 0 }); await window.__vt.sleep(1000); return true; }, { x, y, scale });
    try {
      const got = await cdp(page, "Page.captureScreenshot", { format: "png" }), file = path.join(os.tmpdir(), `malus-boats-${what}.png`);
      fs.writeFileSync(file, Buffer.from(got.data, "base64"));
      info(`look: a picture of it: ${file}`);
    } catch (e) { info(`look: no screenshot (${e.message})`); }
  };
  await put(D.token, 1, 2); await put(H.token, 3, 2);
  await cdp(page, "Page.bringToFront").catch((e) => info(`could not bring the hidden login to the front (${e.message})`));
  await inPage(screenFor, { on: true, css: SHOT_CSS, list: SHOT_CSS_LIST });
  const row = [];
  for (const [i, name] of ["Coracle", "Row Boat", "Fishing Skiff"].entries()) {
    const as = `zz Look ${name}`, t = await cast({ name, as, at: at(19 + 10 * i, 20) });
    if (!t) { fail(`look: ${name} is on the river`); continue; }
    row.push({ name, id: t.id, spec: E.boatNamed(name) });
  }
  for (const face of ["n", "e", "s", "w"]) {
    for (const x of row) {
      await onRiver(async ({ key, id, face }) => { await MalusVehicle.test.turn(window.__vt.scene(key).id, id, face); return true; }, { id: x.id, face });
      const l = await still(x.id), z = V.sizeFor(x.spec, face), drawn = await inPage((id) => { const t = canvas.tokens.get(id), m = t?.mesh; return m ? { w: Math.round(m.width), h: Math.round(m.height), turn: Math.round(m.angle), src: t.document.texture.src } : null; }, x.id);
      check(l.face === face && l.v.w === z.width * S && l.v.h === z.height * S, `look: ${x.name} facing ${face} takes ${z.width} by ${z.height} squares`, l.v);
      const pic = drawn && V.pictureAt(drawn.src, "none"), turn = ((drawn?.turn ?? 0) % 360 + 360) % 360, long = Math.max(z.width, z.height) * S;
      check(!!drawn && turn === V.artFor(x.spec, face, pic).rotation, `look: ${x.name} facing ${face}: her picture is ${pic?.at ? "turned that way" : "a badge, and stays upright"}`, drawn);
      if (!pic?.at) check(!!drawn && drawn.w <= z.width * S + 2 && drawn.h <= z.height * S + 2, `look: ${x.name} facing ${face}: the badge lies inside her squares`, drawn);
      else info(`look: ${x.name} facing ${face}: ${J(drawn)}, her length ${long}`);
    }
    await shot(`river-${face}`, (COLS / 2) * S, 20 * S, 0.45);
  }
  if (await openDeck("Typical Barge")) { const m = await marker("Barge"); if (m) { await shot("deck", m.x, m.y, 0.6); await shot("deck-whole", m.x, m.y, 0.2); } }
}

// ---------- the barge's deck ----------
// the ready map of a river barge as this boat's deck, shown to the table, the copies on it
async function openDeck(name) {
  const said = await inPage(async (args) => String(await game.macros.getName("Scene Maker").execute({ args })), { space: "sandbox", action: "open", place: PLACE, map: "river-barge", boat: name, card: false, mood: false }, 120000);
  info(`   open: ${said.replace(/\n/g, " | ").slice(0, 700)}`);
  const got = await inPage(async ({ place, key }) => { const s = game.scenes.find((x) => x.name === place && !x.getFlag("world", "buildBin")); if (!s) return null; await s.setFlag("world", "vehiclesTest", key); await window.__vt.sleep(1500); return { active: s.active, water: s.flags.world.sceneMaker?.water?.length ?? 0 }; }, { place: PLACE, key: DECK });
  if (!got) { fail("10. the barge's map opens", said); return null; }
  return { said, ...got };
}
const marker = (name) => onMap(DECK, ({ key, name }) => { const s = window.__vt.scene(key), v = s.tokens.find((t) => MalusVehicle.isDeck(t) && !t.hidden && t.name.includes(name)), a = v?.actor, st = a?.system.status, mv = a?.system.details.move; return v ? { id: v.id, name: v.name, x: v._source.x, y: v._source.y, gs: s.grid.size, w: v._source.width, h: v._source.height,
  sheet: { t: Number(a.system.characteristics.t.value), wounds: Number(st.wounds.max), now: Number(st.wounds.value), carries: Number(st.carries.max), sail: Number(mv.sail?.value), gc: Number(a.system.details.price?.gc) } } : null; }, { name });
// a token of this deck set down so many squares from the marker
const byTiller = (m, id, dc, dr) => onMap(DECK, async ({ key, id, x, y }) => { const t = window.__vt.scene(key).tokens.get(id); await t.update({ x, y }, { malusStack: true, malusMount: true, malusAboard: true, animate: false }); await window.__vt.sleep(800); return { x: t._source.x, y: t._source.y }; }, { id, x: m.x + dc * m.gs, y: m.y + dr * m.gs });
const onDeck = (id) => onMap(DECK, ({ key, id }) => window.__vt.box(window.__vt.of(window.__vt.scene(key), id)), { id });

if (LOOK) {
  try { await looks(); } catch (e) { fail("look: the test ran to its end", String(e?.stack ?? e).slice(0, 700)); } finally {
    await inPage(screenFor, { on: false }).catch(() => null);
    await end({ by: BY, ...T, reset: false });
  }
}

try {
  await quiet(true);
  await clearDigest();
  await PD.open(D.player);
  await PH.open(H.player);
  await dropOwed(ids);
  info(`${DN}: ${J(await learn(PD, D.id, { "Row": 15, "Swim": 15, "Sail (Coastal)": 15 }))}`);
  const knows = await onRiver(({ key, d, h }) => { const s = window.__vt.scene(key), of = (id) => ["Row", "Swim", "Sail"].map((k) => MalusBoat.trainedIn(s.tokens.get(id).actor, k)); return { d: of(d), h: of(h) }; }, { d: D.token, h: H.token });
  check(knows.d.every(Boolean), `0. ${DN} has Row, Swim and Sail for the test`, knows);
  info(`0. ${HN} has Row, Swim, Sail: ${knows.h.join(", ")}`);
  const hSwims = knows.h[1];
  gob = await cast({ name: "Goblin", as: GOB, at: at(30, 5) });
  archer = await cast({ name: "Human", as: ARCHER, at: at(34, 5) });
  for (const as of [MATE1, MATE2]) mates.push(await cast({ name: "Human", as, at: at(38 + 2 * mates.length, 5) }));
  if (!gob || !archer || mates.some((m) => !m)) throw new Error("the goblin, the archer or the boatmen are not on the river's bank");
  info(`0. the boatmen: ${J(await teach(mates[0].id, { Row: 20, Sail: 20 }))}; ${J(await teach(mates[1].id, { Row: 10 }))}`);

  // ---------------------------------------------------------------------------------------------------------------------
  await step(1, "a Row Boat, bought", async () => {
    const dialogs = () => [...(foundry.applications.instances?.values?.() ?? []), ...Object.values(ui.windows ?? {})].filter((a) => /dialog/i.test(a?.constructor?.name ?? "") || /\brole|\bcrew\b/i.test(String(a?.title ?? ""))).map((a) => `${a.constructor.name}: ${a.title ?? ""}`);
    const windows = [["the hidden login", (f) => inPage(f)], [`${DN}'s window`, (f) => PD.run(f)]], open0 = [];
    for (const [, run] of windows) open0.push(await run(dialogs));
    check(/^ok/.test(await doLine(`> Do: coin ${D.name}, +10gc, the PC step's row boat`)), "1. coin for the row boat");
    await sleep(2000);
    const coin0 = await purse(D.id), d0 = await digestNow(), t0 = Date.now(), r = await helper({ action: "shop", op: "offer", to: D.name, items: [{ item: "Row Boat" }] });
    info(`1. offer: ${r}`);
    check(r.includes(`${DN}'s pay card: Row Boat for 6 GC`), "1. a pay card at the Death on the Reik Companion's price, 6 GC", r);
    await pay(PD, t0);
    bought = await waitFor(() => inPage(({ id, t0 }) => { const a = game.actors.find((x) => x.type === "vehicle" && x.getFlag("world", "malusVehicle")?.owner === id && (x.getFlag("world", "malusVehicle")?.made ?? 0) >= t0 && !x.getFlag("world", "buildBin")), st = a?.system.status;
      return a ? { id: a.id, name: a.name, sheet: a.flags.world.malusVehicle.sheet, sandbox: !!a.flags.world.sandbox, t: Number(a.system.characteristics.t.value), wounds: [Number(st.wounds.value), Number(st.wounds.max)], carries: Number(st.carries.max), oars: Number(a.system.details.move.oars?.value), roles: a.items.filter((i) => i.type === "vehicleRole").length,
        owners: game.users.filter((u) => !u.isGM && a.testUserPermission(u, "OWNER")).map((u) => u.name) } : null; }, { id: D.id, t0: t0 - 5000 }), 30000);
    if (!bought) throw new Error("Pay made no boat");
    await inPage(async (id) => { await game.actors.get(id).setFlag("world", "vehiclesTest", "bought"); return true; }, bought.id);
    info(`1. her sheet: ${J(bought)}`);
    check(bought.name === V.ownName(D.name, "Row Boat") && J(bought.owners) === J([D.player]) && bought.sandbox, "1. she is her player's own, in the sandbox", bought);
    check(bought.t === 35 && J(bought.wounds) === "[10,10]" && bought.carries === 60 && bought.oars === 4 && bought.roles >= 1, "1. the Sea of Claws sheet with DotR's numbers: T 35, 10 Wounds, Carries 60, Move 4 by oars, its roles on it", bought);
    check(coin0 - (await purse(D.id)) === 6 * 240, "1. 6 GC left the purse", { coin0, now: await purse(D.id) });
    check(!!(await newDigest(d0, ["Row Boat is theirs", "nearest water"])), "1. the DM's digest says so");
    await sleep(3000);
    for (const [i, [who, run]] of windows.entries()) { const now = (await run(dialogs)).filter((x) => !open0[i].includes(x)); check(!now.length, `1. no dialog opened in ${who} (Sea of Claws asks for roles and tests)`, now); }
    boat = await waitFor(() => onRiver(({ key, id }) => window.__vt.box(window.__vt.of(window.__vt.scene(key), id)), { id: bought.id }), 15000);
    if (!boat) throw new Error("she has no token on the river");
    const l = await still(boat.id);
    check(l.v.w * l.v.h === 10 * S * S && afloat(l), "1. two squares by five, on the water beside her buyer", l.v);
  });
  if (!boat) boat = await cast({ name: "Row Boat", as: "zz Test Row Boat", at: at(6, 14) });
  skiff = await cast({ name: "Fishing Skiff", as: SKIFF, at: at(36, 20) });
  if (!boat || !skiff) throw new Error("no row boat or no skiff on the river");
  const BOAT = (await tok(boat.id)).name;

  await step(2, "at the oars: the river's way, a Round's yards, dry land", async () => {
    await ready(boat.id, 10, NORTH);
    const t0 = Date.now(), l0 = await crewUp(boat.id);
    check(!!(await heard(t0, new RegExp(`${DN} took the oars of `))), "2. Take the oars, on the player's own panel, and the DM hears it");
    const ops = await waitFor(async () => { const o = await PH.ops(); return o.includes(`brow:${boat.id}`) ? o : null; }, 10000) ?? await PH.ops();
    check(ops.includes(`brow:${boat.id}`) && !ops.includes(`boars:${boat.id}`) && ops.includes(`getoff:${boat.id}`), "2. the other one aboard has Take an oar, and Get off by the bank", ops);
    info(`2. ${HN}: ${await PH.press(H.id, "brow", boat.id)}`);
    check(!!(await heard(t0, new RegExp(`${HN} took an oar of .* \\(2 at the oars\\)`))), "2. two at the oars");
    await startFight([D.token, H.token, gob.id]);
    await drive(PD, boat.id, 0, -4);
    check(same((await look(boat.id)).v, l0.v) && /no way there: that is dry land/.test(await refusedOf(PD)), "2. she does not go on land", await refusedOf(PD));
    await drive(PD, boat.id, 6, 0);
    check(same((await look(boat.id)).v, l0.v), "2. twelve yards down the river are over a Round's 10.4", (await PD.overLimit())?.line);
    const l1 = await drive(PD, boat.id, 5, 0);
    check(J(moved(l0, l1)) === "[5,0]" && l1.people.length === 2 && l1.people.every((p) => within(p, l1.v)), "2. ten yards are not: she goes, both aboard with her", { moved: moved(l0, l1), people: l1.people });
    check(!!(await heard(t0, new RegExp(`${DN} rowed .* yards: their Move for the Round`))), "2. the DM hears it was their Move");
    await nextTurnOf(D.token);
    await drive(PD, boat.id, -3, 0);
    check(same((await look(boat.id)).v, l1.v), "2. six yards against the river are over a Round's 5.6", (await PD.overLimit())?.line);
    const l2 = await drive(PD, boat.id, -2, 0);
    check(J(moved(l1, l2)) === "[-2,0]", "2. four are not", moved(l1, l2));
    check(!(await PD.run((id) => MalusTests.owedFor(game.actors.get(id)).filter((e) => /^boat_/.test(e.asker ?? "")).length, D.id)), "2. a trained rower owes no Test for it");
  });

  await step(3, "nobody trained at the oars; ashore and over the side", async () => {
    await ready(boat.id, 10, 18);
    await crewUp(boat.id, { oars: false }).catch(() => null);        // aboard already from step 2; alone, from the bank below
    let l = await still(boat.id);
    if (l.people.length < 2) { await ready(boat.id, 10, NORTH); await crewUp(boat.id, { oars: false }); await ready(boat.id, 10, 18); l = await still(boat.id); }
    const mid = await waitFor(async () => { const o = await PH.ops(); return o.includes(`bjump:${boat.id}`) ? o : null; }, 10000) ?? await PH.ops();
    check(mid.includes(`bjump:${boat.id}`) && !mid.includes(`getoff:${boat.id}`), "3. in midstream: Jump in the water, and no Get off", mid);
    const seat = await tok(H.token), why = await PH.run((id) => { const t = game.scenes.active.tokens.get(id); return MalusAboard.mayStand(t, { x: t.x, y: t.y - 400 }); }, H.token);
    await PH.drag(H.token, seat.x, seat.y - 4 * S);
    await sleep(1500);
    check(/There is water there/.test(why) && same(await tok(H.token), seat) && (await bodyOf(H.token)).aboard === boat.id, "3. nor off her by a drag over the water", { why, was: sq(seat), now: sq(await tok(H.token)) });
    if ((await look(boat.id)).driver === D.token) info(`3. ${DN}: ${await PD.press(D.id, "letgo", boat.id)}`);
    await waitFor(async () => !(await look(boat.id)).driver, 10000);
    await waitFor(async () => { await PH.press(H.id, "boars", boat.id); return (await look(boat.id)).driver === H.token; }, 15000, 1000);
    if (!knows.h[0]) {
      await startFight([H.token, D.token]);
      const t0 = Date.now();
      await waitFor(() => PH.owns(boat.id), 10000);
      await drive(PH, boat.id, 2, 0);
      info(`3. ${HN}'s Row: ${await PH.rollOwed(H.id, "boat_handling", 100)}`);
      const line = await tableLine(t0, /Boat Handling Test/);
      check(/failed the Boat Handling Test \(-\d+ SL\)/.test(line ?? ""), "3. rowing without Row in a fight: one Test for the Round, and a failure is the DM's to word", line);
      await endFight();
    }
    await ready(boat.id, 10, NORTH);
    const off = await waitFor(async () => { const o = await PH.ops(); return o.includes(`getoff:${boat.id}`) ? o : null; }, 10000);
    info(`3. by the bank: ${await PH.press(H.id, "getoff", boat.id)}`);
    const out = await waitFor(async () => { const b = await bodyOf(H.token); return b.aboard ? null : b; }, 10000), t = await tok(H.token);
    check(!!off && !!out && !E.wet(t, WATER, S), "3. by the bank Get off sets them on dry ground", { off, at: sq(t) });
  });

  await step(4, "Leave, and Bring", async () => {
    if (!bought) { info("4. only for the boat step 1 bought"); return; }
    await ready(boat.id, 10, NORTH);
    for (const [X, P] of [[D, PD], [H, PH]]) if ((await bodyOf(X.token)).aboard) await P.press(X.id, "getoff", boat.id);
    await waitFor(async () => !(await look(boat.id)).people.length, 10000);
    info(`4. ${await PD.press(D.id, "vleave", boat.id, { place: "the old mill" })}`);
    const gone = await waitFor(() => inPage(({ id }) => { const f = game.actors.get(id).flags.world.malusVehicle; return f.state === "left" ? f.place : null; }, { id: bought.id }), 10000);
    check(/old mill/.test(gone ?? "") && !(await onRiver(({ key, id }) => !!window.__vt.of(window.__vt.scene(key), id), { id: bought.id })), "4. Leave: moored where the player says, off the map", gone);
    info(`4. ${await PD.press(D.id, "vbring", bought.id)}`);
    const back = await waitFor(() => onRiver(({ key, id }) => window.__vt.box(window.__vt.of(window.__vt.scene(key), id)), { id: bought.id }), 15000);
    if (!back) throw new Error("Bring brought nothing");
    boat = back;
    const l = await still(boat.id);
    check(afloat(l) && l.v.w * l.v.h === 10 * S * S, "4. Bring: she is on the water by her player again", l.v);
  });

  await step(5, "the DM's skiff: her boatmen, and '> Move:'", async () => {
    const l0 = await ready(skiff.id, 30, 18);
    for (const [i, m] of mates.entries()) { await put(m.id, 30 + 3 * i, 17); const r = await doLine(`> Do: mount ${[MATE1, MATE2][i]} on ${SKIFF}`); check(/^ok/.test(r), `5. '> Do: mount ${[MATE1, MATE2][i]} on' the skiff`, r); }
    const l1 = await waitFor(async () => { const x = await look(skiff.id); return x.people.length === 2 && x.driver ? x : null; }, 10000) ?? await look(skiff.id);
    check(l1.driver === mates[0].id && l1.paces.walk === 12, "5. the first of them with Sail has the tiller: Move 6, 12 yards a Round", { driver: l1.driver, paces: l1.paces });
    await put(gob.id, 44, 11);
    const r = await doLine(`> Move: ${SKIFF} to ${GOB}`), l2 = await still(skiff.id);
    info(`5. ${r}`);
    check(/^ok/.test(r) && moved(l0, l2)[0] > 0 && afloat(l2) && l2.people.length === 2, "5. she sails toward it with both aboard, and stays on the water", { r, at: sq(l2.v), moved: moved(l0, l2) });
  });

  await step(6, "rocks that ground her and hole her; hauled off; the water rises; bailed; patched", async () => {
    await ready(skiff.id, 30, NORTH);
    for (const [i, m] of mates.entries()) if (!(await bodyOf(m.id)).aboard) { await put(m.id, 30 + 3 * i, 11); await doLine(`> Do: mount ${[MATE1, MATE2][i]} on ${SKIFF}`); }
    await put(H.token, 37, 11);
    info(`6. ${HN} boards: ${await PH.press(H.id, "getin", skiff.id)}`);
    await waitFor(async () => (await bodyOf(H.token)).aboard === skiff.id, 10000);
    await diceHere([20, 50]);
    const r = await travel({ hazard: "rocks", by: SKIFF }), b1 = await boatOf(skiff.id);
    check(/takes 15 Damage to her hull, 11 Wounds: 9 of 20 left/.test(r) && /Aground on 01-20: 20\./.test(r) && /Holed on 01-50: 50\./.test(r), "6. the rocks: 15 Damage less her Toughness, aground on 20, holed on 50", r);
    check(b1.w === 1 && b1.st.aground && J(b1.st.holes) === "[1]", "6. it is on her sheet: aground (12 more), one hole", b1);
    await helper({ action: "pass", minutes: 2 });
    await sleep(3000);
    check((await boatOf(skiff.id)).st.fill === 0, "6. hard aground she ships no water");
    const mud = await waitFor(async () => { const x = await PH.ops(); return x.includes(`bpull:${skiff.id}`) ? x : null; }, 10000) ?? await PH.ops();
    check(mud.includes(`bhaul:${skiff.id}`), "6. aground, a player's panel has Pull her off and Help pull", mud);
    let t0 = Date.now();
    info(`6. ${await PH.press(H.id, "bpull", skiff.id)}; ${await PH.rollOwed(H.id, "boat_pull", 5)}`);
    const free = await tableLine(t0, /hauls .* free/);
    check(!!free && /hole is still open/.test(free) && !(await boatOf(skiff.id)).st.aground, "6. Pull her off: free, and she fills now", free);
    await helper({ action: "pass", minutes: 5 });
    const b2 = await waitFor(async () => { const b = await boatOf(skiff.id); return b.st.fill > 0 ? b : null; }, 15000) ?? await boatOf(skiff.id), c2 = await counter(SKIFF);
    check(b2.st.fill === 5 && c2?.value === 5 && c2?.max === 40, "6. five minutes, five of her Toughness 40, on a counter everyone sees", { fill: b2.st.fill, counter: c2 });
    await waitFor(async () => (await PH.ops()).includes(`bbail:${skiff.id}`), 10000);
    t0 = Date.now();
    info(`6. ${await PH.press(H.id, "bbail", skiff.id)}; ${await PH.rollOwed(H.id, "boat_bail", 5)}`);
    const baled = await tableLine(t0, /bails \d+ out of/), b3 = await boatOf(skiff.id);
    check(!!baled && b3.st.fill < 5, "6. Bail: each SL takes one off", { baled, fill: b3.st.fill });
    await forceHere([{ roll: 5 }]);
    const p = await helper({ action: "roll", who: MATE1, test: "Dexterity", why: `patching ${SKIFF}` }), b4 = await boatOf(skiff.id);
    info(`6. ${p}`);
    check(/patched .* in 20 minutes/.test(p) && !b4.st.holes.length && b4.st.patched && b4.w > b1.w && b4.st.fill === b3.st.fill + 20, "6. a patch: the hole is shut, 1d10 Wounds back, and twenty minutes of water came in while they worked", { p, b4 });
    await helper({ action: "pass", minutes: 25 });
    await sleep(3000);
    check((await boatOf(skiff.id)).st.fill === b4.st.fill, "6. and she ships no more", (await boatOf(skiff.id)).st);
    await PH.press(H.id, "getoff", skiff.id);
  });

  await step(7, "going down with two aboard: warned once, Jump, the water", async () => {
    await ready(boat.id, 10, NORTH);
    await crewUp(boat.id);
    await ready(boat.id, 10, 19);
    await startFight([D.token, H.token, gob.id]);
    const line = await onRiver(async ({ key, id }) => MalusBoat.hole(window.__vt.scene(key).tokens.get(id).actor, 12), { id: boat.id });
    check(/each Round adds to the clock/.test(line), "7. holed in a fight: she fills by the Round", line);
    let t0 = Date.now();
    await nextTurnOf(D.token);
    check(!!(await heard(t0, /has shipped 12 of 35/)), "7. a Round, a hole of 12: the DM hears what is in her", (await boatOf(boat.id)).st);
    t0 = Date.now();
    await nextTurnOf(D.token);
    const last = await heard(t0, /going down \(24 of 35\): at this Round's end/), b = await boatOf(boat.id);
    check(!!last && !b.gone && b.st.warned, "7. the Round before the one that sinks her, the DM is warned", { last, st: b.st });
    const whisper = await waitFor(() => PH.run(() => [...game.messages.contents].reverse().slice(0, 15).map((m) => m.content ?? "").find((c) => /is going down: .*Jump in the water/.test(c)) ?? null), 10000);
    check(!!whisper, "7. and each player aboard is told to jump or go down with her", whisper);
    t0 = Date.now();
    info(`7. ${DN} jumps: ${await PD.press(D.id, "bjump", boat.id)}; ${await PD.rollOwed(D.id, "boat_swim", 5)}`);
    const swims = await tableLine(t0, /keeps their head above water/), d1 = await bodyOf(D.token), td = await tok(D.token);
    check(!!swims && !d1.aboard && d1.swim && !d1.swim.under && E.wet(td, WATER, S), "7. Jump: in the river beside her, and a Swim Test passed keeps them up", { swims, d1, at: sq(td) });
    t0 = Date.now();
    await nextTurnOf(D.token);
    const down = await heard(t0, /goes down\. In the water:/), b2 = await boatOf(boat.id), h1 = await bodyOf(H.token), th = await tok(H.token);
    info(`7. ${down}`);
    check(!!down && b2.gone && b2.st.sunk && !(await counter(BOAT)), "7. a Round later she goes down: off the map, the counter with her", { gone: b2.gone, st: b2.st });
    check(!h1.aboard && !!h1.swim && E.wet(th, WATER, S), "7. who was still aboard is in the water (Dustin's one exception)", { h1, at: sq(th) });
    if (!hSwims) {
      check(h1.swim?.under && h1.swim.air === h1.tb && new RegExp(`cannot swim: ${h1.tb} Rounds? on the breath`).test(down ?? ""), "7. they cannot swim: under water, on the breath they took in time", { swim: h1.swim, tb: h1.tb });
      for (let i = 0; i < h1.tb; i++) await nextTurnOf(D.token);
      const h2 = await waitFor(async () => { const x = await bodyOf(H.token); return x.swim?.air === 0 ? x : null; }, 10000) ?? await bodyOf(H.token);
      check(h2.swim?.air === 0 && h2.w === h1.w, "7. a Round for each Toughness Bonus costs them nothing", h2);
      t0 = Date.now();
      await nextTurnOf(D.token);
      const drowns = await heard(t0, /is under water:/, 45000), h3 = await bodyOf(H.token);
      check(!!drowns && h3.w === h2.w - 1, "7. then a Wound a Round", { drowns, w: [h2.w, h3.w] });
    }
    await endFight();
    t0 = Date.now();
    await PH.drag(H.token, th.x, (NORTH - 2) * S);
    const dry = await heard(t0, new RegExp(`${HN} is out of the water`));
    check(!!dry && !(await bodyOf(H.token)).swim, "7. on dry ground they are out of it", { dry, at: sq(await tok(H.token)) });
  });

  await step(8, "blows, a Critical, a bolt, a fire", async () => {
    await ready(boat.id, 10, NORTH);
    await crewUp(boat.id, { h: false });
    await put(gob.id, 12, 11);
    await put(archer.id, 16, 6);
    const armed = await onRiver(async ({ key, id }) => {
      const a = window.__vt.scene(key).tokens.get(id).actor, pack = game.packs.get("wfrp4e-core.items"), idx = await pack.getIndex({ fields: ["type", "system.ammunitionType.value"] });
      if (a.itemTypes.weapon.some((w) => w.name === "Bow")) return { uuid: a.uuid };
      const of = async (type, f) => { const e = idx.find((i) => i.type === type && f(i)), d = e && (await pack.getDocument(e._id)).toObject(); if (d) delete d._id; return d; };
      const bow = await of("weapon", (i) => i.name === "Bow"), arrows = await of("ammunition", (i) => i.system?.ammunitionType?.value === "bow");
      if (!bow || !arrows) return { error: "no Bow or no arrows in the Core items" };
      arrows.system.quantity = { value: 30 };
      // Foundry can hand them back in another order than asked.
      const made = await a.createEmbeddedDocuments("Item", [bow, arrows]), w = made.find((i) => i.type === "weapon"), x = made.find((i) => i.type === "ammunition");
      await w.update({ "system.equipped.value": true, "system.currentAmmo.value": x.id });
      return { uuid: a.uuid };
    }, { id: archer.id });
    if (armed.error) throw new Error(armed.error);
    info(`8. ${J(await giveRangedSkill(armed.uuid, "bow", 30))}`);
    await startFight([D.token, gob.id, archer.id]);
    const b0 = await boatOf(boat.id), a1 = await strike(`> Attack: ${ARCHER} on ${BOAT}, Bow, +40 a clear shot`, [12], [50]), b1 = await boatOf(boat.id);
    check(/does the timbers of .* no harm \(Sea of Claws, small arms\)/.test(a1) && b1.w === b0.w, "8. an arrow at her hull: a hit, and no harm", a1);
    const w0 = await bodyOf(D.token), a2 = await strike(`> Attack: ${ARCHER} on ${BOAT}, Bow, +40 a clear shot`, [12], [5, 1]);
    check(new RegExp(`It strikes ${DN} instead`).test(a2), "8. one that finds her crew strikes who is aboard", { a2, was: w0, now: await bodyOf(D.token) });
    await calm();
    await startFight([D.token, gob.id, archer.id]);
    const n0 = (await boatOf(boat.id)).items, a3 = await strike(`> Attack: ${GOB} on ${BOAT}, +40 a clear swing`, [11], [50, 1]), b3 = await boatOf(boat.id);
    check(/A Critical on .*, hull: .+\. It is on her sheet with its own words/.test(a3) && b3.items.length > n0.length, "8. a Critical with a blade: drawn from the owned Sea of Claws table, its item on her sheet", { a3, now: b3.items.filter((x) => !n0.includes(x)) });
    await ready(boat.id, 10, NORTH);
    let t0 = Date.now();
    const lit = await doLine(`> Do: condition ${BOAT}, Ablaze`);
    check(!!(await heard(t0, /burns: 1 Ablaze in the hull/)) && (await boatOf(boat.id)).st.fires.hull === 1, "8. set alight by the DM's line: a fire in the hull", lit);
    await wheels({ dice: [7, 2] });                                  // it blazes up, by 2
    t0 = Date.now();
    await nextTurnOf(D.token);
    const burns = await heard(t0, /The fire takes 1 Wound from .*blazes up \(3 Ablaze\)/), b4 = await boatOf(boat.id);
    check(!!burns && b4.w === b4.max - 1 && b4.st.fires.hull === 3, "8. the Round's end: a Wound for each Ablaze, and the fire's own d10", { burns, w: [b4.w, b4.max], fires: b4.st.fires });
    t0 = Date.now();
    const out = await doLine(`> Do: condition ${BOAT}, Ablaze, off`), dead = await heard(t0, /The fire on .* is out/), b5 = await boatOf(boat.id);
    check(!!dead && !b5.st.fires.hull && !b5.ablaze, "8. put out by the DM's line", { out, fires: b5.st.fires, ablaze: b5.ablaze });
  });

  await step(9, "journeys: a hired barge and her fare, a calm, a tacked wind, a storm that has her over", async () => {
    const hired = await travel({ miles: 52, by: "barge", river: "down" });
    check(/Move 8, Core p\. 262/.test(hired) && /10\.4 miles an hour down the river, so 52 miles take 5 hours/.test(hired), "9. a hired barge: Move 8 and the river's 30%, no Test of the party's", hired.split("\n")[0]);
    check(/^ok/.test(await doLine(`> Do: coin ${H.name}, +2gc, the PC step's fare`)), "9. coin for the fare");
    await sleep(2000);
    const c0 = await purse(H.id), t1 = Date.now(), bill = await helper({ action: "shop", op: "bill", to: H.name, fare: { by: "barge cabin", miles: 52 } });
    info(`9. ${bill}`);
    await pay(PH, t1);
    check(c0 - (await purse(H.id)) === 260, "9. a cabin at 5d a mile: 260 pence, paid by its own player", { c0, now: await purse(H.id) });
    await ready(skiff.id, 30, 18);
    const by = { by: SKIFF, driver: D.name, way: "sail", actors: [D.name, H.name] }, plan = await travel({ miles: 39, river: "down", ...by });
    check(new RegExp(`By ${SKIFF}, under sail: Move 6, 7\\.8 miles an hour down the river before the wind, so 39 miles are about 5 hours`).test(plan) && new RegExp(`${DN} has her in hand`).test(plan), "9. the plan: her Move and the river's 30%, who steers, who is aboard", plan.split("\n")[0]);
    const stage = async (dice, roll, more) => { await sleep(500); await diceHere(dice); const t0 = Date.now(), said = await travel({ stage: 1, of: 2, hours: 8, ...by, ...more }); info(`   the roll: ${await PD.rollOwed(D.id, "boat_stage", roll)}`); const line = await tableLine(t0, /miles an hour|only drifts/); info(`   ${line}`); return { said, line: line ?? "", t0 }; };
    const s1 = await stage([1, 5], 5, { river: "down" });
    check(/The wind: a calm\./.test(s1.said) && /only drifts, 1\.5 miles an hour, 12 miles in 8 hours/.test(s1.line), "9. a calm: she only drifts, a quarter of her speed", s1);
    const s2 = await stage([5, 5], 5, { river: "up" });
    check(/a bracing side wind/.test(s2.said) && /makes 4\.5 miles an hour, 36 miles in 8 hours under way \(-30% for the river, \+5% for the wind, tacked\)/.test(s2.line), "9. up the river with a side wind, tacked: 30% off, 5% on", s2);
    const s3 = await stage([10, 5], 100, { river: "down" });
    check(/a very strong side wind/.test(s3.said) && /tears the sail and rigging off/.test(s3.line) && /heels over and takes on water/.test(s3.line), "9. a very strong one, the Test failed: her rig is gone and she heels over", s3);
    info(`9. righting her: ${await PD.rollOwed(D.id, "boat_right", 5)}`);
    const up = await tableLine(s3.t0, /brings .* upright again/);
    check(!!up && (await boatOf(skiff.id)).st.torn, "9. righted by a Test of its own; the sail stays torn on her sheet", up);
    await forceHere([{ roll: 5 }]);
    const m = await helper({ action: "roll", who: MATE1, test: "Dexterity", why: `mending ${SKIFF}` });
    check(/mended the sail and rigging of .* hours?:/.test(m) && !(await boatOf(skiff.id)).st.torn, "9. mended: the sail first, a Test of its own, 1d10 hours", m);
    const mend = async (where) => { await forceHere([{ roll: 5 }]); return helper({ action: "roll", who: MATE1, test: "Dexterity", why: `mending ${SKIFF}${where}` }); }, wet = await mend("");
    await onRiver(({ key, id }) => window.__vt.scene(key).tokens.get(id).actor.update({ "system.status.wounds.value": 5 }), { id: skiff.id });
    const dry = await mend(" on the slipway"), w9 = (await boatOf(skiff.id)).w;
    check(/cannot mend the hull/.test(wet) && /Wounds? back/.test(dry) && w9 > 5 && w9 <= 15, "9. her hull only on the slipway: 1d10 Wounds back", { wet, dry, w9 });
    const s4 = await stage([10, 5], 100, { river: "down" });
    for (let i = 1; i <= 4; i++) info(`9. righting her, ${i} of 4: ${await PD.rollOwed(D.id, "boat_right", 100)}`);
    const past = await tableLine(s4.t0, /is past righting/), b9 = await boatOf(skiff.id);
    check(!!past && !b9.st.sunk && b9.st.heeled, "9. never righted: everyone aboard is told to jump, and she is not down yet", { past, st: b9.st });
    const t9 = Date.now();
    await helper({ action: "pass", minutes: 1 });
    const down = await heard(t9, /goes down\. In the water/);
    check(!!down && down.includes(DN) && down.includes(HN) && (await boatOf(skiff.id)).st.sunk, "9. the next minute she goes, with both travellers named in the water", down);
    const next = await cast({ name: "Fishing Skiff", as: "zz Next Skiff", at: at(46, 20) }), n9 = next && await boatOf(next.id);
    check(!!n9 && !n9.st.sunk && !n9.st.torn && n9.w === 20, "9. the DM's next skiff is another boat, whole and afloat", n9);
  });

  // ---------------------------------------------------------------------------------------------------------------------
  await step(10, "a barge is a map of her own", async () => {
    const no = await SM({ action: "cast", who: [{ name: "Typical Barge", at: at(30, 20) }] });
    check(/is a map of her own, not a token on another/.test(no), "10. cast on another map she is refused, and the DM told how", no);
    await ready(boat.id, 10, NORTH);                                 // ashore first: whoever sits in a boat of theirs sits in her on the next map
    for (const [X, P] of [[D, PD], [H, PH]]) if ((await bodyOf(X.token)).aboard === boat.id) await P.press(X.id, "getoff", boat.id);
    await waitFor(async () => !(await look(boat.id)).people.length, 10000);
    const o = await openDeck("Typical Barge");
    if (!o) return;
    check(o.active && o.water > 0 && /is the deck of/.test(o.said), "10. open {boat}: the river barge's map is her deck, its water marked", o);
    const m = await marker("Barge");
    if (!m) throw new Error("no marker on the deck");
    check(m.w === 1 && m.h === 1 && m.sheet.t === 45 && m.sheet.wounds === 60 && m.sheet.carries === 300 && m.sheet.sail === 8 && m.sheet.gc === 225, "10. her marker is one square, her numbers DotR's: T 45, 60 Wounds, Carries 300, Move 8 by sail, 225 GC", m);
    const dt = await onDeck(D.id), ht = await onDeck(H.id);
    check(!!dt && !!ht, "10. the party is on the map", { dt, ht });
    if (!dt || !ht) throw new Error("the copies are not on the barge's map");
    if (bought) {
      const own = await waitFor(() => onDeck(bought.id), 10000), dry = own && await onMap(DECK, ({ key, id }) => { const s = window.__vt.scene(key), t = s.tokens.get(id), g = s.grid.size; return !MalusBoat.engine.afloat({ x: t._source.x, y: t._source.y, w: t._source.width * g, h: t._source.height * g }, s.flags.world.sceneMaker.water, g); }, { id: own.id });
      check(!!own && dry === false, "10. the player's own row boat came along, onto this map's water", { own, dry });
    }
    useMap(DECK);
    await PD.run(() => new Promise((r) => { const end = Date.now() + 20000, go = () => (canvas?.ready && canvas.scene?.active ? setTimeout(() => r(true), 1500) : Date.now() > end ? r(false) : setTimeout(go, 400)); go(); }));
    await byTiller(m, dt.id, -1, 0);
    const ops = await waitFor(async () => { const x = await PD.ops(); return x.includes(`btiller:${m.id}`) ? x : null; }, 15000) ?? await PD.ops();
    let t0 = Date.now();
    info(`10. ${await PD.press(D.id, "btiller", m.id)}`);
    check(ops.includes(`btiller:${m.id}`) && !!(await heard(t0, new RegExp(`${DN} took the tiller of`))), "10. beside the marker: Take the tiller", ops);
    const foe = await SM({ action: "cast", who: [{ name: "Goblin", as: `${GOB} 9`, at: "the aft deck", hidden: false }, { name: "Human", as: `${ARCHER} 9`, at: "the aft deck", hidden: false }] });
    info(`10. ${foe.split("\n").slice(0, 2).join(" | ")}`);
    const g2 = await waitFor(() => named(`${GOB} 9`), 10000);
    if (!g2) throw new Error("no goblin on the deck");
    await byTiller(m, g2.id, 0, 1);
    const b0 = await boatOf(m.id, DECK);
    await startFight([dt.id, g2.id]);
    const hit = await strike(`> Attack: ${GOB} 9 on ${m.name}, +40 a clear swing`, [12], [50]), b1 = await boatOf(m.id, DECK);
    check(b1.w < b0.w, "10. a blow at the marker lands on her sheet", { hit, w: [b0.w, b1.w] });
    check(b1.aboard.includes(dt.name) && b1.aboard.includes(`${GOB} 9`), "10. whoever stands on the deck is aboard", b1.aboard);
    await endFight();
    const more = await onMap(DECK, async ({ key, id, pc, who }) => {
      const s = window.__vt.scene(key), v = s.tokens.get(id), t = s.tokens.get(pc), was = [v._source.x, v._source.y], cover = MalusVehicle.wreck.coverFor(t);
      await v.actor.update({ "flags.world.malusVehicle.owner": who });
      await MalusVehicle.arrive(t);
      const now = s.tokens.get(id)._source;
      await v.actor.update({ "flags.world.malusVehicle.owner": null });
      return { cover: cover?.mod ?? 0, stays: now.x === was[0] && now.y === was[1] };
    }, { id: m.id, pc: dt.id, who: D.id });
    check(more.cover === -10 && more.stays, "10. her sides are cover for those on deck (-10), and a player's own barge keeps her marker by the tiller when they arrive", more);
    t0 = Date.now();
    await PD.drag(dt.id, m.x - 4 * m.gs, m.y);
    check(!!(await heard(t0, new RegExp(`${DN} let go of`))) && !(await boatOf(m.id, DECK)).driver, "10. walking away leaves the tiller");
  });

  await step(11, "the patrol boat's numbers", async () => {
    const o = await openDeck("Patrol Boat");
    const m = o && await marker("Patrol Boat");
    check(!!m && m.sheet.t === 60 && m.sheet.wounds === 120 && m.sheet.now === 120 && m.sheet.carries === 80 && m.sheet.sail === 9 && m.sheet.gc === 655, "11. DotR's: T 60, 120 Wounds, Carries 80, Move 9 by sail, 655 GC", m);
  });

  await step(12, "nothing of the boats' code failed in the table's window", async () => {
    const bad = [...((await wheels()).log ?? []).filter((x) => x.what === "failed"), ...((await ev(`MalusTests.ask("state")`, 20000)).log ?? []).filter((x) => /failed|threw/i.test(x.what) && /boat/i.test(x.what) && !/Test/.test(x.what))];
    check(!bad.length, "12. nothing threw there", bad);
  });
} catch (e) {
  fail("the run stopped", String(e?.stack ?? e).slice(0, 700));
} finally {
  await end({ by: BY, ...T });
}

// the pay card of ours in a player's own window since t0, Pay pressed there
async function pay(W, t0) {
  const card = await waitFor(() => W.run((t) => [...game.messages.contents].reverse().find((m) => m.timestamp >= t - 5000 && (m.flags?.world?.malusOfferCard || m.flags?.world?.malusBill))?.id ?? null, t0), 20000);
  const did = card ? await W.run((id) => { const el = document.querySelector(`[data-message-id="${id}"]`), b = el && [...el.querySelectorAll("button, a[data-action], [data-action]")].find((x) => /pay/i.test(`${x.dataset?.action ?? ""} ${x.textContent}`)); if (!b) return "no Pay button"; b.click(); return "clicked"; }, card) : "no card came";
  info(`   Pay: ${did}`);
  await sleep(4000);
}
