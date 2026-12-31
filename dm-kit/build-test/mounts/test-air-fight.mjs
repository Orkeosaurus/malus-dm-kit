// Airship journeys #148, Build 2 (brief project-files/briefs/airship-journeys.md, "Build 2's PC step"): an airship in a
// fight, the real test in Foundry, for the PC step. Run from the clone's top folder with Foundry up, no player in the game
// and no music, after the push is deployed (tools/deploy.ps1: dm-helper.js), every GM window reloaded (reload-gm.mjs
// --if-stale) and the bridge restarted (node dm-kit/build-test/resume-rule/restart-bridge.mjs: pages.py learned the
// air_fight event):
//   node dm-kit/build-test/fight-rules/test-fight-rules.mjs       first, as they stood (the brief's last check), with
//   node dm-kit/build-test/vehicles/test-wrecks.mjs               and node dm-kit/build-test/mounts/test-skycraft.mjs
//   node dm-kit/build-test/mounts/test-air-fight.mjs              every check, then the sandbox reset and the bin
//   node dm-kit/build-test/mounts/test-air-fight.mjs --only 3,4   the set-up and those steps alone
//   node dm-kit/build-test/mounts/test-air-fight.mjs --keep       leaves the scene, the craft and the copies as they end
//   node dm-kit/build-test/mounts/test-air-fight.mjs --cleanup    bins the test's scene and its sheets (nothing deleted)
// It backs the world up first and works in the sandbox only: its own scene, an Airship (Medium) made from the pack's sheet
// (flagged the sandbox's and the test's own, binned at the end) with her token 33 yards up, the two sandbox copies and a
// cast deckhand on her deck (set there in code's own name: boarding is test-skycraft.mjs's check), a cast goblin with a Bow
// on the ground and a cast bomber on her deck. The dice are set where a roll decides a check: an attack's in the table's
// window (MalusFight's force list), the fires' and the cloths' where they are thrown (the table's window at a Round's end,
// this login for the DM Helper's calls), an owed test's in its player's own headless Edge window. The fight's lines are
// kept from the DM (quiet). The campaign's PCs are compared before and after. Prints PASS / FAIL / INFO lines; exits 1 on
// a FAIL.
// What only this run can tell (cloud tests use a stand-in Foundry), printed as INFO: whether the map shows her heading
// (her token's movement history after a move in code's name), what an arrow costs her, and the Bomb's own card.
import path from "node:path";
import { pathToFileURL } from "node:url";
import { sleep, fail, info, check, finish, ev, inPage, reloadClaude, giveRangedSkill, hushFights } from "../fight-engine/fight-lib.mjs";
import { argv, at, begin, digestNow, doLine, end, endFight, first, forceHere, forceTable, helper, J, newDigest, nextTurnOf, quiet, SM, startFight, tableLine, tok, waitFor, wheels } from "../vehicles/vehicle-lib.mjs";

const AF = await import(pathToFileURL(path.resolve("dm-kit/voice/foundry-module/malus-narrator/air-fight-engine.js")).href);
await hushFights();   // a PC test is silent (#174)
const BY = "air fight test (#148)", KEY = "airfight", ASKER = "air_sail", MODE = "tutorial";
const ONLY = argv.includes("--only") ? String(argv[argv.indexOf("--only") + 1] ?? "").split(",").map(Number) : null;
const SHIP = "zz Test Airship", GOB = "zz Air Goblin", HAND = "zz Air Deckhand", BOMBER = "zz Air Bomber";
const UP = 33;   // yards: 100 feet
const NONE = { hull: 0, deck: 0, engine: 0, balloon: 0 };

// this build in the hidden login, before begin() sets the page's helper (a reload wipes it: PC run 1, 2026-12-30)
let build = await ev("globalThis.MalusSky?.journey?.fight?.build ?? null").catch(() => null);
if (build !== AF.BUILD && !argv.includes("--cleanup")) {
  info(`this login runs air fights ${build ?? "none"}: reloading it`);
  if (!(await reloadClaude())) { fail("0. the Claude login came back after a reload"); finish(); }
  build = await ev("globalThis.MalusSky?.journey?.fight?.build ?? null").catch(() => null);
  check(build === AF.BUILD, `0. this login runs ${AF.BUILD}`, build);
  if (build !== AF.BUILD) finish();
}
const T = await begin({ by: BY, D: [11, 12], H: [12, 12], scenes: [{ key: KEY, name: "zz Air fight test", cols: 60, rows: 40 }] });
const { D, H, PD, PH } = T, DN = first(D.name), HN = first(H.name);

// ---------- in the Claude login's page ----------
// her sheet, made from the pack's (one an earlier run left is used again), and her token on the test's scene
async function makeShip({ name, from, by, key, c, r, up }) {
  const vt = window.__vt, s = vt.scene(key), mine = { sandbox: true, vehiclesTest: "bought", airTest: true };
  let a = game.actors.find((x) => x.name === name && x.getFlag("world", "airTest") && !x.getFlag("world", "buildBin"));
  if (!a) {
    for (const p of game.packs.filter((p) => p.documentName === "Actor")) {
      const e = [...await p.getIndex({ fields: ["type"] })].find((x) => x.type === "vehicle" && x.name === from);
      if (!e) continue;
      const d = (await p.getDocument(e._id)).toObject();
      delete d._id; delete d.folder;
      Object.assign(d, { name, prototypeToken: { ...(d.prototypeToken ?? {}), name, actorLink: true }, flags: { ...(d.flags ?? {}), world: { ...(d.flags?.world ?? {}), ...mine, by, malusSky: { sheet: from } } } });
      foundry.utils.setProperty(d, "system.status.wounds.value", Number(d.system?.status?.wounds?.max) || 0);
      a = await Actor.create(d, { skipItems: true, skipSpecialisationChoice: true });   // no "Add Basic Skills?" box for the hidden login to hang on
      break;
    }
  }
  if (!a) return { error: `no vehicle sheet called "${from}" in the Actor packs` };
  let t = s.tokens.find((x) => x.actorId === a.id);
  if (!t) [t] = await s.createEmbeddedDocuments("Token", [{ ...(await a.getTokenDocument({ ...vt.px(s, c, r), hidden: false, elevation: up, actorLink: true }, { parent: s })).toObject(), name, actorLink: true }]);
  if (t.name !== name) await t.update({ name });
  else { await t.update({ hidden: false, elevation: up, name }, { malusMount: true, malusAboard: true }); await vt.put(t, c, r); }
  return { id: a.id, uuid: a.uuid, name: a.name, token: t.id, box: vt.box(s.tokens.get(t.id)) };
}
// someone set on her deck in code's own name: on her squares, at her height, flagged aboard her
const aboard = (id, craft, dc, dr) => inPage(async ({ key, id, craft, dc, dr, up }) => {
  const vt = window.__vt, s = vt.scene(key), t = s.tokens.get(id), v = s.tokens.get(craft);
  await t.update({ x: v._source.x + dc * 100, y: v._source.y + dr * 100, elevation: up, "flags.world.malusAboard": { craft, dx: dc * 100, dy: dr * 100 } }, { malusStack: true, malusMount: true, malusAboard: true, animate: false });
  await vt.sleep(500);
  return globalThis.MalusAboard.people(v).map((p) => p.name);
}, { key: KEY, id, craft, dc, dr, up: UP });
const named = (name) => inPage(({ key, name }) => { const t = window.__vt.tok(window.__vt.scene(key), name); return t ? { id: t.id, name: t.name, uuid: t.actor?.uuid, actor: t.actor?.id, x: t._source.x, y: t._source.y, elevation: t._source.elevation } : null; }, { key: KEY, name });
// an NPC's own gear from the Core items, by name; a ranged weapon is loaded with its ammunition
const give = (uuid, names) => inPage(async ({ uuid, names }) => {
  const a = fromUuidSync(uuid), p = game.packs.get("wfrp4e-core.items"), idx = [...await p.getIndex({ fields: ["type"] })], out = [];
  for (const n of names) {
    if (a.items.find((i) => i.name === n)) { out.push(`${n} (had)`); continue; }
    const e = idx.find((x) => x.name === n && ["weapon", "ammunition"].includes(x.type));
    if (!e) { out.push(`${n} NOT FOUND`); continue; }
    const d = (await p.getDocument(e._id)).toObject();
    delete d._id;
    if (d.type === "ammunition") foundry.utils.setProperty(d, "system.quantity.value", 20);
    else { foundry.utils.setProperty(d, "system.equipped.value", true); foundry.utils.setProperty(d, "system.quantity.value", 10); }
    await a.createEmbeddedDocuments("Item", [d]);
    out.push(n);
  }
  const ammo = a.items.find((i) => i.type === "ammunition"), bow = a.items.find((i) => i.type === "weapon" && i.name === "Bow");
  if (ammo && bow) await bow.update({ "system.currentAmmo.value": ammo.id, "system.equipped.value": true });
  await a.update({ "system.characteristics.bs.initial": 90, "system.characteristics.bs.advances": 0 });
  return { got: out, bs: Number(a.system.characteristics.bs.value), groups: a.items.filter((i) => i.type === "weapon").map((i) => `${i.name}: ${i.system.weaponGroup?.value}`) };
}, { uuid, names });
const ammoName = (uuid, name) => inPage(async ({ uuid, name }) => { const i = fromUuidSync(uuid).items.find((x) => x.type === "ammunition"); if (i) await i.update({ name }); return i?.name ?? null; }, { uuid, name });
const shipOf = () => inPage((id) => { const a = game.actors.get(id), f = MalusSky.journey; return { st: f.stateOf(a), coal: f.coalOn(a), w: Number(a.system.status.wounds.value), max: Number(a.system.status.wounds.max), ablaze: !!a.hasCondition?.("ablaze") }; }, ship.id);
const setShip = (flag, wounds = null) => inPage(async ({ id, flag, wounds }) => {
  const a = game.actors.get(id);
  await a.update({ "flags.world.-=malusAir": null });
  await a.update({ "flags.world.malusAir": flag, "system.status.wounds.value": wounds ?? Number(a.system.status.wounds.max) });
  if (a.hasCondition?.("ablaze")) await a.removeCondition("ablaze", Number(a.hasCondition("ablaze").conditionValue) || 1);
  await new Promise((r) => setTimeout(r, 500));
  return true;
}, { id: ship.id, flag, wounds });
const woundsOf = (uuid) => inPage((u) => Number(fromUuidSync(u).system.status.wounds.value), uuid);
const owedOf = (id) => inPage(({ id, asker }) => MalusTests.owedFor(game.actors.get(id)).filter((e) => e.asker === asker).map((e) => ({ id: e.id, skill: e.test?.skill ?? e.test?.characteristic, difficulty: e.test?.difficulty, why: e.test?.why ?? e.why })), { id, asker: ASKER });
const dropOwed = (ids) => inPage(async ({ ids, asker }) => { let n = 0; for (const id of ids) for (const e of MalusTests.owedFor(game.actors.get(id)).filter((e) => e.asker === asker)) { await MalusTests.dropOwed({ id: e.id }); n++; } return n; }, { ids, asker: ASKER });
const diceHere = (dice) => ev(`MalusVehicle.test.table({ dice: ${J(dice)} }).dice`);   // what this login throws in the open
const forceFight = (rolls) => ev(`MalusFight.ask("force", ${J(rolls)})`, 15000);
const engineLines = async (t0) => ((await ev(`MalusFight.ask("state")`, 15000).catch(() => null))?.lines ?? []).filter((l) => l.at >= t0).map((l) => String(l.text));

// ---------- the run's own words ----------
let ship = null, gob = null, hand = null, bomber = null;
// her state written whole for a step: in the air at 100 feet, nothing broken or burning, her kit full, unless `more` says
async function fresh(more = {}, { wounds = null, coal = 30 } = {}) {
  await dropOwed([D.id, H.id]);
  await diceHere([]); await wheels({ dice: [] }); await forceHere([]); await forceTable([]); await forceFight([]);
  await setShip({ up: true, down: null, feet: 100, power: "steam", wind: null, crits: { ...NONE }, fires: { hull: 0, deck: 0, balloon: 0 }, rigging: [], kit: { canisters: 2, cloths: 2, repairs: 3, used: 0 }, burned: 0,
    at: 0, steamed: 0, pilot: D.id, crew: [], ...more }, wounds);
  const c = await helper({ action: "travel", by: SHIP, driver: D.name, actors: [D.name, H.name], coal });
  if (!/coal/i.test(c)) info(`   setting her coal to ${coal}: ${c.slice(0, 300)}`);
}
const travel = async (more) => { const r = await helper({ action: "travel", by: SHIP, driver: D.name, actors: [D.name, H.name], ...more }); info(`   travel ${J(more)} -> ${r.replace(/\n/g, " | ").slice(0, 900)}`); return r; };
// an attack line played in the table's window with its dice set -> the engine's line for it
async function attack(line, dice) {
  const t0 = Date.now();
  await inPage(async (us) => { for (const u of us) { const a = fromUuidSync(u); if (Number(a?.system?.status?.advantage?.value ?? 0)) await a.update({ "system.status.advantage.value": 0 }); } return true; }, [gob.uuid, bomber.uuid]);
  await sleep(50);
  await forceFight(dice);
  const r = await ev(`MalusFight.ask("attack", ${J({ line, mode: MODE })})`, 60000).catch((e) => ({ error: e.message }));
  const told = await waitFor(async () => (await engineLines(t0)).find((x) => / attacked | shot at |could not be finished|did nothing/.test(x)) ?? null, 45000, 1000) ?? "";
  await sleep(1000);
  await forceFight([]);
  info(`   ${line} -> ${told.replace(/^\[Fight[^\]]*\]\s*/, "").slice(0, 1200) || J(r)}`);
  return told;
}
// a copy's owed test rolled in its own player's window, and the line the table's window made of it
const rolled = async (P, X, roll, re) => {
  const t0 = Date.now() - 500, said = await P.rollOwed(X.id, ASKER, roll);
  info(`   ${first(X.name)}'s roll (${roll}): ${said}`);
  const line = await tableLine(t0, re, 45000);
  info(`   ${line ?? "no such line from the table's window"}`);
  return line ?? "";
};
// an NPC's test by the DM Helper's roll, the reason deciding what it does aboard (Dexterity stands in for a skill the cast
// sheet has not: the work reads the test's words, not its skill)
const npcTest = async (why, roll) => { await forceHere([{ roll }]); const r = await helper({ action: "roll", who: HAND, test: "Dexterity", why }); info(`   roll "${why}" (${roll}) -> ${r.replace(/\n/g, " | ").slice(0, 600)}`); return r; };
const step = async (n, what, fn) => {
  if (ONLY && !ONLY.includes(n)) return;
  info(`---------- ${n}. ${what} ----------`);
  try { await fn(); } catch (e) { fail(`${n}. the step stopped (${what})`, String(e?.stack ?? e).slice(0, 700)); }
};
const shot = `> Attack: ${GOB} on ${SHIP}, Bow`;
const struck = (part, d100, from) => new RegExp(`It strikes ${SHIP}'s ${part} \\(the dice reversed, ${d100}, from the ${from}\\)`);

try {
  // ---------- 0. this build in both windows; her sheet and token, the people on her deck, the goblin below ----------
  await quiet(true);
  await ev(`MalusFight.ask("quiet", true)`, 15000);
  ship = await inPage(makeShip, { name: SHIP, from: "Airship (Medium)", by: BY, key: KEY, c: 10, r: 11, up: UP });
  if (ship.error) throw new Error(ship.error);
  info(`0. ${SHIP}'s token: ${J(ship.box)}`);
  check(ship.box?.name === SHIP, "0. her token wears her sheet's name", ship.box?.name);
  if (ship.box?.name !== SHIP) throw new Error("her token has another name: the lines could not find her");
  const cast = await SM({ action: "cast", who: [{ name: "Goblin", as: GOB, at: at(40, 12), hidden: false }, { name: "Goblin", as: HAND, at: at(13, 12), hidden: false }, { name: "Goblin", as: BOMBER, at: at(20, 12), hidden: false }] });
  info(`0. the cast: ${cast.replace(/\n/g, " | ").slice(0, 500)}`);
  gob = await waitFor(() => named(GOB), 10000); hand = await named(HAND); bomber = await named(BOMBER);
  if (!gob || !hand || !bomber) throw new Error(`the cast is not on the map: ${J({ gob, hand, bomber })}`);
  await aboard(D.token, ship.token, 1, 1); await aboard(H.token, ship.token, 2, 1); await aboard(hand.id, ship.token, 0, 1);   // within the Bomb's 5 yards (at 3, 1 the deckhand stood 6.3 yards off: PC run 3)
  const people = await aboard(bomber.id, ship.token, 9, 1);
  check([D.name, H.name, HAND, BOMBER].every((n) => people.includes(n)), "0. the two copies, the deckhand and the bomber are aboard her", people);
  const armed = await give(gob.uuid, ["Arrow", "Bow"]), skill = await giveRangedSkill(gob.uuid, "bow", 10);
  info(`0. ${GOB}: ${J(armed)}, ${J(skill)}`);
  const takes = await inPage((id) => MalusSky.journey.fight.takes(game.actors.get(id)), ship.id);
  check(takes === true, "0. her sheet is one an air fight takes", takes);
  await PD.open(D.player);
  await PH.open(H.player);

  // ---------- 1. where a hit lands ----------
  await step(1, "a shot from the front, the side and the rear lands on that column's part (dice 03, reversed 30)", async () => {
    for (const [word, part] of [["front", "hull"], ["side", "balloon"], ["rear", "engine"]]) {
      await fresh();
      const w0 = (await shipOf()).w, told = await attack(`${shot}, from the ${word}`, [{ roll: 3 }]), s = await shipOf();
      check(struck(part, 30, word).test(told), `1. from the ${word}: her ${part}`, told);
      check(!/A Critical on/.test(told), `1. from the ${word}: 03 is no double, no Critical`, told);
      if (word === "front") info(`1. an arrow cost her ${w0 - s.w} of ${s.max} Wounds`);
    }
    await fresh();
    const moved = await inPage(async ({ key, id }) => { const t = window.__vt.scene(key).tokens.get(id); await t.update({ x: t._source.x + 200 }, { malusStack: true, malusMount: true, malusAboard: true, animate: false }); await window.__vt.sleep(1500); const h = t.movementHistory ?? t._source?._movementHistory ?? []; return { x: t._source.x, history: h.length }; }, { key: KEY, id: ship.token });
    const told = await attack(shot, [{ roll: 3 }]);
    info(`1. by the map alone (she moved 2 squares east in code's name, towards the goblin; her token keeps ${moved.history} steps of it): ${(told.match(/It strikes[^.]*\./) ?? ["no such line"])[0]} (front if the map shows her heading, else the side)`);
    check(/It strikes .+ from the (?:front|side)\)/.test(told), "1. with no word from the DM the part is still found", told);
  });

  // ---------- 2. Criticals ----------
  await step(2, "a double is a Critical on the part; at 0 Wounds every hit is one", async () => {
    await fresh();
    const e = await attack(`${shot}, from the rear`, [{ roll: 22 }]), s1 = await shipOf();
    check(/A Critical on .+'s Engine \(1 now\): she is a quarter slower/.test(e) && s1.st.crits.engine === 1, "2. dice 22 from the rear: a Critical on her Engine, kept on her sheet", { e, crits: s1.st.crits });
    check(/Trade \(Engineering\), Difficult, mending/.test(e), "2. the line says how to mend it", e);
    await fresh();
    const d0 = await digestNow();
    const k = await attack(`${shot}, from the front`, [{ roll: 55 }]);
    check(/A Critical on .+'s Deck: splinters fly/.test(k), "2. dice 55 from the front: a Critical on her Deck", k);
    const owed = await waitFor(async () => { const o = await owedOf(D.id); return o.length ? o : null; }, 15000) ?? [];
    check(owed.length === 1 && /Athletics/.test(String(owed[0].skill)), `2. Deck: ${DN} on her token owes the splinter Test in their own window`, owed);
    info(`2. ${J(await newDigest(d0, /splinters/, 5000).catch(() => null))}`);
    await dropOwed([D.id, H.id]);
    await fresh({}, { wounds: 0 });
    const z = await attack(`${shot}, from the side`, [{ roll: 3 }]), s3 = await shipOf();
    check(/A Critical on .+'s Balloon \(1 now\): she can reach no more than 1,500 feet/.test(z) && s3.st.crits.balloon === 1, "2. at 0 Wounds a hit with no double is a Critical on the part it strikes", { z, crits: s3.st.crits });
    check(!/is destroyed|is wrecked/i.test(z), "2. at 0 Wounds she is not called destroyed", z);
  });

  // ---------- 3. fire ----------
  await step(3, "a flaming arrow at the Hull lights her coal; with no coal none starts; the fire burns and grows by forced d10s", async () => {
    await fresh({}, { coal: 0 });
    info(`3. the goblin's ammunition is now "${await ammoName(gob.uuid, "Fire Arrow")}"`);
    const dry = await attack(`${shot}, from the front`, [{ roll: 3 }]);
    check(/has no coal in her hull to catch/.test(dry) && (await shipOf()).st.fires.hull === 0, "3. no coal aboard: no fire starts", dry);
    await fresh();
    const w0 = (await shipOf()).w, lit = await attack(`${shot}, from the front`, [{ roll: 3 }]), s = await shipOf(), lost = w0 - s.w;
    check(/sets the coal in .+'s hull alight: \d+ Ablaze/.test(lit) && s.st.fires.hull === lost && lost > 0, `3. with coal: a hull fire as strong as the ${lost} Wounds it cost her`, { lit, fires: s.st.fires, lost });
    check(!s.ablaze, "3. no Ablaze Condition is left on her (the Round's end would burn her twice)", s);
    const side = await attack(`${shot}, from the side`, [{ roll: 3 }]);
    check(!/alight/.test(side) && (await shipOf()).st.fires.hull === lost, "3. a flaming hit on her balloon starts nothing by the book", side);
    await ammoName(gob.uuid, "Arrow");
    // the Round's end, in the fight: 4 Ablaze in the hull, a d10 of 6 (hotter) and its d10 of 3
    await fresh({ fires: { hull: 4, deck: 0, balloon: 0 } });
    await startFight([ship.token, gob.id]);
    await wheels({ dice: [6, 3] });
    const d0 = await digestNow(), turn = await nextTurnOf(ship.token);
    const burn = await newDigest(d0, /burns: 4 Wounds off her/, 30000), s2 = await waitFor(async () => { const x = await shipOf(); return x.st.fires.hull === 7 ? x : null; }, 15000) ?? await shipOf();
    info(`3. Round ${turn.round}: ${burn}`);
    check(!!burn && /4 Enc of coal gone \(26 left\)/.test(burn) && s2.w === s2.max - 4 && s2.coal === 26, "3. the Round's end: 4 Wounds off her and 4 Enc of her coal", { burn, w: s2.w, coal: s2.coal });
    check(/Fire Intensity, hull \(6\): it burns hotter by 3, 7 Ablaze now/.test(burn ?? "") && s2.st.fires.hull === 7, "3. Fire Intensity 6: hotter by its d10", { burn, fires: s2.st.fires });
    await wheels({ dice: [9, 5, 3] });   // the hull's: steady and spreads to the deck with 5; nothing more this Round
    const d1 = await digestNow();
    await nextTurnOf(ship.token);
    const spread = await newDigest(d1, /spreads to the deck/, 30000), s3 = await waitFor(async () => { const x = await shipOf(); return x.st.fires.deck === 5 ? x : null; }, 15000) ?? await shipOf();
    check(!!spread && s3.st.fires.deck === 5 && s3.st.fires.hull === 7, "3. Fire Intensity 9: it holds and spreads to the deck with a d10", { spread, fires: s3.st.fires });
    await wheels({ dice: [1, 9, 2, 9] });   // the hull's dies down by 9 (out); the deck's 2 - 1 = 1 dies down by 9 (out)
    const d2 = await digestNow();
    await nextTurnOf(ship.token);
    const out = await newDigest(d2, /Fire Intensity, deck \(2 - 1 = 1\)/, 30000), s4 = await waitFor(async () => { const x = await shipOf(); return !x.st.fires.hull && !x.st.fires.deck ? x : null; }, 15000) ?? await shipOf();
    check(!!out && !s4.st.fires.hull && !s4.st.fires.deck && !s4.ablaze, "3. Fire Intensity 1: both die down and are out (the deck's rolls at -1)", { out, fires: s4.st.fires, ablaze: s4.ablaze });
    await endFight();
  });

  // ---------- 4. fighting a fire ----------
  await step(4, "a canister and a cloth; a balloon fire needs the climb", async () => {
    await fresh({ fires: { hull: 15, deck: 0, balloon: 0 } });
    const bad = await npcTest("the canister", 99);
    check(/could not bring the canister to bear/.test(bad) && (await shipOf()).st.kit.canisters === 2, "4. a failed canister Test uses nothing up", bad);
    await diceHere([11]);
    const can = await npcTest("the canister", 5), s1 = await shipOf();
    check(/empties a canister on the fire in .+'s hull \(2d10 = 11\): 4 Ablaze left\. 1 canister left/.test(can) && s1.st.fires.hull === 4 && s1.st.kit.canisters === 1, "4. a canister: 2d10 off the blaze, and it is empty", { can, st: s1.st });
    await diceHere([3]);
    const cl = await npcTest("the cloth", 5), s2 = await shipOf();
    check(/with a damp cloth \(1d10 = 3\): 1 Ablaze left\. The cloths are good for 5 more uses/.test(cl) && s2.st.fires.hull === 1, "4. a cloth: 1d10 off, five uses left of six", { cl, st: s2.st });
    await fresh({ fires: { hull: 0, deck: 0, balloon: 3 } });
    const no = await npcTest("the cloth", 5);
    check(/is not up in .+'s rigging/.test(no) && (await shipOf()).st.kit.used === 0, "4. a balloon fire cannot be fought from the deck", no);
    const up = await npcTest("climbing the rigging", 5);
    check(/is up in .+'s rigging/.test(up), "4. the climb: Athletics, and they are up", up);
    await diceHere([7]);
    const done = await npcTest("the cloth", 5), s3 = await shipOf();
    check(/fire in .+'s balloon with a damp cloth \(1d10 = 7\): it is out/.test(done) && s3.st.fires.balloon === 0, "4. from the rigging the cloth puts it out", { done, st: s3.st });
    const fire = await travel({ fire: "deck 3" });
    check(/'s deck burns: 3 Ablaze/.test(fire) && (await shipOf()).st.fires.deck === 3, "4. the DM's own word sets a fire", fire);
    await diceHere([3]);
    const rounds = await travel({ rounds: 1 });
    check(/burns: 3 Wounds off her/.test(rounds) && /Fire Intensity, deck \(3 - 1 = 2\): it holds at 3 Ablaze/.test(rounds), "4. with no fight on, the DM counts a Round: the same harm and dice", rounds);
    const off = await travel({ fire: "deck 0" });
    check(/The fire in .+'s deck is out/.test(off) && (await shipOf()).st.fires.deck === 0, "4. and puts it out", off);
  });

  // ---------- 5. an evasive manoeuvre ----------
  await step(5, "an evasive Round burns 1 Enc", async () => {
    await fresh();
    const a = await npcTest("evasive manoeuvre", 5), s = await shipOf();
    check(/An evasive manoeuvre forces .+'s engine: 1 Enc of coal burned this Round, 29 left/.test(a) && s.coal === 29, "5. passed: 1 Enc of coal gone", { a, coal: s.coal });
    const b = await npcTest("evasive manoeuvre", 99);
    check(/1 Enc of coal burned this Round, 28 left/.test(b) && (await shipOf()).coal === 28, "5. failed: the forced engine burns it all the same", b);
  });

  // ---------- 6. a Blast on her deck ----------
  await step(6, "a Bomb on her deck: the deckhand's Dodge is rolled, each copy's is owed; one dodges, one does not", async () => {
    await fresh();
    const g = await give(bomber.uuid, ["Bomb"]), sk = await giveRangedSkill(bomber.uuid, "explosives", 10);
    info(`6. ${BOMBER}: ${J(g)}, ${J(sk)}`);
    if (g.got.some((x) => /NOT FOUND/.test(x))) { fail("6. set-up: a Bomb from the Core items", g); return; }
    const w0 = { d: await woundsOf(D.uuid ?? `Actor.${D.id}`), h: await woundsOf(H.uuid ?? `Actor.${H.id}`), hand: await woundsOf(hand.uuid) };
    await forceTable([5, 99]);   // NPCs' Dodges in the table's window, in the order they are caught: one passes, one fails
    // from her own deck the column is the side: dice 15, reversed 51, is her deck
    const told = await attack(`> Attack: ${BOMBER} on ${SHIP}, Bomb`, [{ roll: 15, hitloc: 50, blastLoc: 50 }]);
    check(struck("deck", 51, "side").test(told), "6. the Bomb strikes her deck", told);
    check(new RegExp(`${DN}[^.]*on the deck, owes [^.]*Dodge Test to get clear of the Blast`).test(told) && new RegExp(`${HN}[^.]*owes [^.]*Dodge`).test(told), "6. each copy's Dodge is owed, named in the line", told);
    const od = await owedOf(D.id), oh = await owedOf(H.id);
    check(od.length === 1 && oh.length === 1 && /Dodge/.test(String(od[0].skill)) && od[0].difficulty === "difficult", "6. a Bomb's Blast 5: a Difficult (-10) Dodge, in each player's own window", { od, oh });
    check(await woundsOf(D.uuid ?? `Actor.${D.id}`) === w0.d && await woundsOf(H.uuid ?? `Actor.${H.id}`) === w0.h, "6. no harm to a copy before their roll");
    info(`6. the NPCs: ${(told.match(/[^.]*(?:throws themselves clear|could not get clear|dodged|Dodge)[^.]*\./g) ?? []).join(" ").slice(0, 600)}; ${HAND}'s Wounds ${w0.hand} before, ${await woundsOf(hand.uuid)} after`);
    { const w1 = await woundsOf(hand.uuid), clear = new RegExp(`${HAND}, on the deck, got clear of the Blast`).test(told), hurt = new RegExp(`${HAND}, [^:]*on the deck \\([^)]*Dodge Test failed\\)`).test(told);
      check((clear && w1 === w0.hand) || (hurt && w1 < w0.hand), "6. the deckhand's Dodge is rolled by code: clear and unhurt, or failed and hurt", { clear, hurt, before: w0.hand, after: w1 }); }
    const a = await rolled(PD, D, 5, /clear of the Blast/);
    check(/throws themselves clear of the Blast on the deck: no harm/.test(a) && await woundsOf(D.uuid ?? `Actor.${D.id}`) === w0.d, `6. ${DN} passes: no harm`, a);
    const b = await rolled(PH, H, 99, /clear of the Blast/), wh = await waitFor(async () => { const w = await woundsOf(H.uuid ?? `Actor.${H.id}`); return w < w0.h ? w : null; }, 10000);
    check(/could not get clear of the Blast on the deck/.test(b) && wh !== null && wh !== undefined, `6. ${HN} fails: the Blast's harm lands by code`, { b, before: w0.h, after: wh });
  });

  // ---------- 7. a crash ----------
  await step(7, "a crash: one copy keeps aboard, one fails and their player chooses, the deckhand falls", async () => {
    await fresh();
    const p0 = [await tok(D.token), await tok(H.token)], w0 = { h: await woundsOf(H.uuid ?? `Actor.${H.id}`), hand: await woundsOf(hand.uuid) };
    await forceTable([99, 5]);   // the deckhand fails; the bomber keeps aboard
    const c = await doLine(`> Do: crash ${SHIP}`);
    info(`   > Do: crash ${SHIP} -> ${c.replace(/\n/g, " | ").slice(0, 1200)}`);
    check(/strikes: everyone aboard takes a Challenging \(\+0\) Dexterity Test or goes overboard, a fall of 20 yards/.test(c), "7. the crash's line names the Test and the fall", c);
    check(new RegExp(`${DN} owes the Dexterity Test`).test(c) && new RegExp(`${HN} owes the Dexterity Test`).test(c), "7. each copy's Test is owed in their own window", c);
    check(/goes overboard:/.test(c) && await woundsOf(hand.uuid) < w0.hand, "7. an NPC who fails falls 20 yards by code", { c: c.slice(0, 600), before: w0.hand, after: await woundsOf(hand.uuid) });
    const a = await rolled(PD, D, 5, /keeps aboard/);
    check(new RegExp(`${DN} keeps aboard`).test(a), `7. ${DN} passes: aboard`, a);
    const b = await rolled(PH, H, 99, /failed and goes overboard/);
    check(/Their player chooses, never you: the fall \("> Damage: .+, fall of 20 yards"\), or a Fate point/.test(b), `7. ${HN} fails: the choice is their player's, both lines given`, b);
    const p1 = [await tok(D.token), await tok(H.token)];
    check(J(p0.map((p) => [p.x, p.y])) === J(p1.map((p) => [p.x, p.y])) && await woundsOf(H.uuid ?? `Actor.${H.id}`) === w0.h, "7. code moved and hurt no copy (Rule Zero)", { p0, p1 });
    const f = await doLine(`> Do: fate ${H.name}, missed`);
    info(`   > Do: fate ${H.name}, missed -> ${f.replace(/\n/g, " | ").slice(0, 400)}`);
    check(!/^(?:failed|refused|error)/i.test(f), "7. the Fate point line the crash gave is one the Do lines take", f);
    const s7 = await shipOf(), box = await tok(ship.token);
    info(`7. after the crash: ${J({ up: s7.st.up, down: s7.st.down, token: box })}`);
    check(!s7.st.up && s7.st.down === "crashed", "7. the crash set her down", s7.st);
    const g = await doLine(`> Do: crash ${SHIP}`);
    check(/^refused: .+ is not in the air/.test(g), "7. on the ground there is nothing to crash", g);
  });
} catch (e) {
  fail("the run stopped", String(e?.stack ?? e).slice(0, 700));
} finally {
  for (const f of [() => diceHere([]), () => forceFight([]), () => ev(`MalusFight.ask("quiet", false)`, 15000), () => dropOwed([D.id, H.id]), () => (gob ? ammoName(gob.uuid, "Arrow") : null)]) await Promise.resolve().then(f).catch((e) => info(`tidying up: ${e.message}`));
  // the sandbox reset, the bin, and the campaign's PCs as they were; then the Sandbox check
  await end({ by: BY, ...T });
}
finish();
await sleep(0);
