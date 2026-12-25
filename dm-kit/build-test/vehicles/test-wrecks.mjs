// Driven vehicles #131, Build 2 (brief project-files/briefs/driven-vehicles.md, "Build 2's PC step"): fights and crashes on
// wheels, the real test in Foundry, for the PC step. Run from the clone's top folder with Foundry up, no player in the game and
// no music, after the push is deployed, every GM window reloaded (reload-gm.mjs --if-stale) and the bridge restarted (node
// dm-kit/build-test/resume-rule/restart-bridge.mjs: do_lines.py learned "in hand" and "crash", pages.py the wrecks part):
//   node dm-kit/build-test/vehicles/test-wrecks.mjs              every check, then the sandbox reset and the bin
//   node dm-kit/build-test/vehicles/test-wrecks.mjs --only 3,8   the set-up and those steps alone
//   node dm-kit/build-test/vehicles/test-wrecks.mjs --keep       leaves the scene and the copies as they end
//   node dm-kit/build-test/vehicles/test-wrecks.mjs --cleanup    bins the vehicles tests' scenes (nothing deleted)
//   then, as they stood before this build: test-vehicles.mjs, ../mounts/test-mounted-fights.mjs, ../mounts/test-skycraft.mjs,
//   ../fight-rules/test-fight-rules.mjs and the Sandbox check
// It backs the world up first and works in the sandbox only: one scene of its own, a highway of 90 by 40 squares, and two
// sandbox copies, each played from its own headless Edge window logged in as its player: D drives, H rides along. The DM's
// wagon, coach and cart are cast with their teams, a goblin to be run down and to swing an axe at the harness, an archer, a
// rider. Every step starts from a whole wagon, whole people and a new fight, so one that fails spoils no other. The dice are
// set where a roll decides a check: MalusFight's for an attack, MalusTests' for an NPC's Test, the player's own for an owed
// one, and the vehicles' own (a runaway's Rounds, a mishap, a crash) by the table's window (MalusTests.ask "vehicles"). The
// tests keep their lines to themselves (quiet), so no DM turn is spent on them. The campaign's PCs are compared before and
// after. Prints PASS / FAIL / INFO lines; exits 1 on a FAIL.
import { pathToFileURL } from "node:url";
import path from "node:path";
import { sleep, fail, info, check, ev, inPage, giveRangedSkill } from "../fight-engine/fight-lib.mjs";
import {
  argv, at, begin, behind, clearDigest, doLine, drive, drivePct, dropOwed, end, endFight, first, flanks, forceTable, inFront, J, lastTest, look, MODE, moved, named,
  nextTurnOf, put, quiet, S, same, seated, setDrive, SM, sq, startFight, still, tableLine, tok, waitFor, wheels, whole
} from "./vehicle-lib.mjs";

const W = await import(pathToFileURL(path.resolve("dm-kit/voice/foundry-module/malus-narrator/vehicle-wreck-engine.js")).href);
const { opposedOutcome } = await import(pathToFileURL(path.resolve("dm-kit/voice/foundry-module/malus-narrator/tests-engine.js")).href);
const BY = "vehicles wrecks test (#131)", KEY = "highway";
const ONLY = argv.includes("--only") ? String(argv[argv.indexOf("--only") + 1] ?? "").split(",").map(Number) : null;
const WAGON = "zz Test Wagon", COACH = "zz Test Coach", CART = "zz Test Cart", GOB = "zz Test Goblin", ARCHER = "zz Test Archer", RIDER = "zz Test Rider";
const CLEAR = "+40 a clear swing";   // so that an 11 hits, and is a Critical
const ROAD = 8;                      // the row the wagon runs along

const T = await begin({ by: BY, D: [4, 14], H: [6, 14], scenes: [{ key: KEY, name: "zz Vehicles test highway", cols: 90, rows: 40 }] });
const { D, H, PD, PH } = T, DN = first(D.name), HN = first(H.name), ids = [D.id, H.id];

// ---------- in the page, on the highway ----------
const onRoad = (fn, arg = {}, ms) => inPage(fn, { key: KEY, ...arg }, ms);
const tokActor = (id) => onRoad(({ key, id }) => window.__vt.scene(key).tokens.get(id).actor.id, { id });
// what a wreck leaves: on the vehicle's sheet, on its token, on those aboard
const wreckOf = (id) => onRoad(({ key, id }) => {
  const s = window.__vt.scene(key), v = s.tokens.get(id), w = v.actor.system.status.wounds;
  return { name: v.name, harm: v.actor.flags?.world?.malusVehicle?.harm ?? null, loose: v.flags?.world?.malusVehicle?.loose ?? null, w: Number(w.value), max: Number(w.max),
    tb: Number(v.actor.system.characteristics?.t?.bonus ?? 0), move: MalusVehicle.runOf(v) / 4, aboard: MalusAboard.people(v).map((t) => t.name), team: MalusVehicle.teamOf(v).map((t) => t.id) };
}, { id });
const bodyOf = (id) => onRoad(({ key, id }) => { const t = window.__vt.scene(key).tokens.get(id), a = t.actor; return { w: Number(a.system.status.wounds.value), max: Number(a.system.status.wounds.max), tb: Number(a.system.characteristics.t.bonus), aboard: t.flags?.world?.malusAboard?.craft ?? null,
  conds: ["prone", "entangled", "broken", "ablaze", "dead", "unconscious"].filter((c) => a.hasCondition?.(c)) }; }, { id });
const cond = (id, c, on = true) => onRoad(async ({ key, id, c, on }) => { const a = window.__vt.scene(key).tokens.get(id).actor; await (on ? a.addCondition(c) : a.removeCondition(c)); await window.__vt.sleep(1500); return !!a.hasCondition(c); }, { id, c, on });
// a vehicle whole again at this square, facing east, its team in harness, no runaway; those aboard come with it
const ready = async (v, c, r) => {
  const said = await onRoad(async ({ key, id, team, c, r }) => {
    const s = window.__vt.scene(key), v = s.tokens.get(id), a = v.actor, f = "flags.world.malusVehicle", code = { malusStack: true, malusMount: true, malusAboard: true, animate: false };
    await a.update({ "system.status.wounds.value": Number(a.system.status.wounds.max), [`${f}.harm`]: null });
    if (a.hasCondition("ablaze")) await a.removeCondition("ablaze", a.hasCondition("ablaze").conditionValue ?? 1);
    await MalusVehicle.test.turn(s.id, v.id, "e");
    await v.update({ ...window.__vt.px(s, c, r), [`${f}.-=loose`]: null, [`${f}.-=walks`]: null, [`${f}.-=tried`]: null, [`${f}.-=rammed`]: null }, code);
    const off = team.filter((id) => !MalusVehicle.teamOf(s.tokens.get(v.id)).some((t) => t.id === id));
    const said = await MalusVehicle.team(s.id, v.id, off);
    await window.__vt.sleep(800);
    return said.error ?? "";
  }, { id: v.id, team: v.team, c, r });
  const l = await still(v.id);
  if (said || l.face !== "e" || l.team.length !== v.team.length || !inFront(l)) throw new Error(`${v.name} could not be made ready: ${said || J(l)}`);
  return l;
};
// the copies on the wagon by their own players' buttons, the first of them at the reins
const crewUp = async (v, { h = true } = {}) => {
  let l = await still(v.id);
  for (const [X, P, wanted] of [[D, PD, true], [H, PH, h]]) {
    const on = l.people.some((t) => t.id === X.token);
    if (on && !wanted) await P.press(X.id, "getoff", v.id);
    if (!on && wanted) { await put(X.token, ...behind(l)[X === D ? 0 : 1]); await P.press(X.id, "getin", v.id); }
    if (X === D && l.driver !== D.token) await waitFor(async () => { await PD.press(D.id, "reins", v.id); return (await look(v.id)).driver === D.token; }, 15000, 1000);
  }
  l = await waitFor(async () => { const x = await look(v.id); return x.driver === D.token && x.people.some((t) => t.id === H.token) === h ? x : null; }, 15000);
  if (!l) throw new Error(`the copies are not in their seats: ${J(await look(v.id))}`);
  if (!h) await put(H.token, 6, 34);
  await waitFor(() => PD.owns(v.id), 10000);
  return still(v.id);
};
const walkSquares = (l) => Math.floor(l.paces.walk / 2), runSquares = (l) => Math.floor(l.paces.run / 2);

// ---------- what the table's window said and did ----------
// a line of the vehicles' own in the table's window since t0 (vehicle-wreck.js tell)
const told = (t0, re, ms = 30000) => waitFor(async () => ((await wheels()).log ?? []).filter((x) => x.at >= t0 && x.what === "told").map((x) => x.line).find((x) => re.test(x)) ?? null, ms, 1000);
const engineLines = async (t0) => ((await ev(`MalusFight.ask("state")`, 15000)).lines ?? []).filter((l) => l.at >= t0).map((l) => String(l.text));
// an attack line in the table's window with its dice -> {told: the engine's line, target, mods: as the card counted it}
const strike = async (line, dice, re = / attacked | shot at |did nothing|could not/) => {
  await sleep(500);                                                  // the last one's lines are in by now
  const t0 = Date.now();
  await ev(`MalusFight.ask("force", ${J(dice.map((roll) => ({ roll })))})`, 15000);
  const r = await ev(`MalusFight.ask("attack", ${J({ line, mode: MODE })})`, 60000).catch((e) => ({ error: e.message }));
  const said = await waitFor(async () => (await engineLines(t0)).find((x) => re.test(x)) ?? null, 45000, 1000) ?? "";
  await ev(`MalusFight.ask("force", [])`, 15000);
  const card = r?.messageId ? await inPage((id) => { const t = game.messages.get(id)?.system?.test, b = t?.result?.breakdown ?? {}; return { target: Number(t?.result?.target), mods: String(b.modifiersBreakdown ?? "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim() }; }, r.messageId) : {};
  info(`   ${line} (${dice.join(", ")}) -> ${said || J(r)}${card.target ? ` [target ${card.target}: ${card.mods}]` : ""}`);
  return { t0, told: said, ...card, ...(r?.error ? { error: r.error } : {}) };
};
const harm = (line) => ev(`MalusFight.ask("damage", ${J({ line, mode: MODE })})`, 60000);
const cardsSince = (t0, re) => inPage(({ t0, src }) => { const re = new RegExp(src); return game.messages.filter((m) => m.timestamp >= t0 && re.test(`${m.flavor ?? ""}`)).map((m) => ({ who: m.speaker?.alias ?? "", n: Number(m.rolls?.[0]?.total ?? NaN), open: !m.whisper.length })); }, { t0, src: re.source });
// a player's targets, as they click them on their map
const target = (P, id) => P.run(async (id) => { for (const t of [...game.user.targets]) t.setTarget(false, { releaseOthers: false }); canvas.tokens.get(id)?.setTarget(true, { releaseOthers: true }); await new Promise((r) => setTimeout(r, 1200)); return [...game.user.targets].map((t) => t.name); }, id);
// their Run's Drive Test failed by 6: the row of the Vehicle Mishap table comes from here, and the dice after it
const failRun = async (row, dice = []) => {
  const l0 = await still(wagon.id), t0 = Date.now(), n = runSquares(l0);
  await wheels({ mishaps: [row], dice });
  await forceTable([5, 5]);                                          // the team's own Endurance
  const l = await drive(PD, wagon.id, n, 0);
  if (moved(l0, l)[0] !== n) throw new Error(`the Run did not happen: ${(await PD.refused())?.line ?? (await PD.overLimit())?.line ?? J(moved(l0, l))}`);
  info(`   the Run's Drive Test: ${await PD.rollOwed(D.id, "vehicle_drive", 100)}`);
  const line = await tableLine(t0, /Vehicle Mishap \(rolled/);
  info(`   ${line}`);
  return { t0, l, line: line ?? "" };
};

let wagon = null, coach = null, cart = null, gob = null, archer = null, rider = null;
const everyone = () => [D.token, H.token, ...[gob, archer, rider, coach?.man].filter(Boolean).map((t) => t.id ?? t), ...[wagon, coach, cart].filter(Boolean).flatMap((v) => v.team)];
// everything set back before a step, and once more at the end: nothing owed, no dice waiting, nobody hurt, no fight on
const calm = async () => {
  await endFight();
  await wheels({ dice: [], mishaps: [] });
  await forceTable([]);
  await ev(`MalusFight.ask("force", [])`, 15000);
  const owed = await dropOwed(ids), mended = await whole(everyone());
  await onRoad(async ({ key }) => { const s = window.__vt.scene(key), l = s.walls.map((w) => w.id); if (l.length) await s.deleteEmbeddedDocuments("Wall", l); return l.length; });   // the test's own walls
  if (gob) { await put(gob.id, 60, 34); await put(archer.id, 64, 34); }
  if (rider) { if ((await bodyOf(rider.id)).aboard) await doLine(`> Do: dismount ${RIDER}`); await put(rider.id, 68, 34); }
  if (owed.length || mended.length) info(`   set back: ${[...mended, ...owed.map((x) => `${x} dropped`)].join("; ")}`);
};
const step = async (n, what, fn) => {
  if (ONLY && !ONLY.includes(n)) return;
  info(`---------- ${n}. ${what} ----------`);
  try { await calm(); await fn(); } catch (e) { fail(`${n}. the step stopped (${what})`, String(e?.stack ?? e).slice(0, 700)); }
};

try {
  await quiet(true);
  await clearDigest();
  await PD.open(D.player);
  await PH.open(H.player);
  await dropOwed(ids);
  // D's Drive between 40 and 49: a 100 then fails by 6 SL, and a 5 passes; H has none
  const base = await drivePct(D.id), adv = Math.max(1, 45 - (base.total - base.adv));
  info(`${DN}: ${await setDrive(PD, D.id, adv)}; ${HN}: ${await setDrive(PH, H.id, 0)}`);
  const pct = await drivePct(D.id);
  check(pct?.total >= 40 && pct.total <= 49, "0. the driver's Drive is in the forties, for the test", pct);
  // the cast: a wagon and two horses, a coach with its coachman and four, a cart and one
  const cast = async (who) => { const r = await SM({ action: "cast", who: [{ hidden: false, ...who }] }); info(`0. cast: ${r.split("\n")[0].slice(0, 400)}`); return waitFor(() => named(who.as), 10000); };
  const wheeled = async (who) => {
    const t = await cast(who);
    if (!t) throw new Error(`no ${who.as} on the highway`);
    const l = await still(t.id);
    return { id: t.id, name: who.as, team: l.team.map((x) => x.id), man: l.driver };
  };
  wagon = await wheeled({ name: "Light Wagon", as: WAGON, at: at(12, ROAD), team: "2 Draught Horse" });
  coach = await wheeled({ name: "Coach", as: COACH, at: at(12, 22), crew: "Human", team: "4 Draught Horse" });
  cart = await wheeled({ name: "Cart", as: CART, at: at(12, 30), team: "1 Draught Horse" });
  gob = await cast({ name: "Goblin", as: GOB, at: at(60, 34) });
  archer = await cast({ name: "Human", as: ARCHER, at: at(64, 34) });
  rider = await cast({ name: "Human", as: RIDER, at: at(68, 34) });
  if (!gob || !archer || !rider) throw new Error("the goblin, the archer or the rider is not on the highway");
  check(wagon.team.length === 2 && coach.team.length === 4 && !!coach.man && cart.team.length === 1, "0. the wagon, the coach and the cart are there with their teams, a coachman at the reins", { wagon, coach, cart });
  // the archer's bow, and the skill an NPC needs to shoot one (Core p. 297); and a piece of the Engineering group
  const armed = await onRoad(async ({ key, id }) => {
    const t = window.__vt.scene(key).tokens.get(id), a = t.actor, pack = game.packs.get("wfrp4e-core.items"), idx = await pack.getIndex({ fields: ["type", "system.ammunitionType.value"] });
    const of = async (type, f) => { const e = idx.find((i) => i.type === type && f(i)), d = e && (await pack.getDocument(e._id)).toObject(); if (d) delete d._id; return d; };
    const bow = await of("weapon", (i) => i.name === "Bow"), arrows = await of("ammunition", (i) => i.system?.ammunitionType?.value === "bow");
    if (!bow || !arrows) return { error: "no Bow or no arrows in the Core items" };
    arrows.system.quantity = { value: 30 };
    const gun = foundry.utils.deepClone(bow);
    gun.name = "zz Test Cannon";
    gun.system.weaponGroup.value = "engineering";
    const made = await a.createEmbeddedDocuments("Item", [bow, gun, arrows]);   // not always in the order they were asked for
    const w = made.find((i) => i.type === "weapon" && i.name === bow.name), g = made.find((i) => i.name === gun.name), x = made.find((i) => i.type === "ammunition");
    for (const i of [w, g]) await i.update({ "system.equipped.value": true, "system.currentAmmo.value": x.id });
    return { uuid: a.uuid, bow: a.items.get(w.id).name, gun: a.items.get(g.id).name, group: a.items.get(g.id).system.weaponGroup.value, damage: a.items.get(g.id).system.Damage };
  }, { id: archer.id });
  if (armed.error) throw new Error(armed.error);
  check(armed.bow === "Bow" && armed.gun === "zz Test Cannon" && armed.group === "engineering", "0. the archer has a bow and a cannon", armed);
  info(`0. the archer: ${J(armed)}; ${J(await giveRangedSkill(armed.uuid, "bow", 20))}; ${J(await giveRangedSkill(armed.uuid, "engineering", 20))}`);
  const axe = await onRoad(({ key, id }) => { const a = window.__vt.scene(key).tokens.get(id).actor; return a.itemTypes.weapon.find((w) => w.system.isMelee)?.name ?? a.itemTypes.trait.find((t) => t.system.rollable?.damage && t.system.isMelee)?.name ?? null; }, { id: gob.id });
  const swing = (v, words) => `> Attack: ${GOB} on ${v}${axe ? `, ${axe}` : ""}, ${CLEAR}, ${words}`;
  await ready(wagon, 6, ROAD);
  await crewUp(wagon);
  await ready(coach, 6, 22);
  await ready(cart, 6, 30);
  const beside = async (v) => { const l = await still(v), g = await tok(gob.id); await put(gob.id, ...flanks(l, g)[1]); return l; };

  // ---------------------------------------------------------------------------------------------------------------------
  await step(1, "the tracker", async () => {
    await startFight([D.token, H.token, gob.id]);
    const lines = await onRoad(async ({ key, add }) => {
      const s = window.__vt.scene(key), c = game.combats.find((x) => x.getFlag("world", "fightTest"));
      try { await c.createEmbeddedDocuments("Combatant", add.map((id) => ({ tokenId: id, sceneId: s.id, actorId: s.tokens.get(id).actorId }))); } catch { /* read below */ }
      await window.__vt.sleep(1000);
      return c.combatants.map((x) => x.token?.name);
    }, { add: [wagon.id, wagon.team[0], archer.id] });
    check(lines.length === 4 && lines.includes(ARCHER) && !lines.some((n) => n === WAGON || /Horse/.test(n)), "1. a wagon and a horse in harness take no line on the tracker, an archer does", lines);
  });

  await step(2, "a Run failed by 6 SL: Damaged, then a Crash", async () => {
    await ready(wagon, 6, ROAD); await crewUp(wagon);
    await startFight([D.token, H.token, gob.id]);
    const { line, l } = await failRun({ roll: 60, text: "Damaged" });
    check(/failed the Drive Test for a Run \(-[6-9] SL\): the team drops to a Walk, and zz Test Wagon goes no further this Round/.test(line) && (line.match(/Endurance/g) ?? []).length === 2, "2. the team drops to a Walk, and each horse tests its Endurance", line);
    const w = await wreckOf(wagon.id), now = await look(wagon.id);
    check(/Vehicle Mishap \(rolled 60\): Damaged\. .*a walk at most/.test(line) && w.harm === "damaged" && now.paces.walk > 0 && !now.paces.trot && !now.paces.run, "2. the table's row is done: Damaged on its sheet, a walk at most", { harm: w.harm, paces: now.paces });
    await drive(PD, wagon.id, 1, 0);
    check(same((await look(wagon.id)).v, l.v), "2. and no yard more this Round", (await PD.overLimit())?.line ?? (await PD.refused())?.line);
    await calm(); await ready(wagon, 6, ROAD); await crewUp(wagon);
    await startFight([D.token, H.token, gob.id]);
    const c = await failRun({ roll: 97, text: "Crash" }, [6, 5, 5]), w2 = await wreckOf(wagon.id);
    check(/Vehicle Mishap \(rolled 97\): Crash\. zz Test Wagon Crashes/.test(c.line) && w2.harm === "crashed" && !w2.aboard.length, "2. the row Crash: done at once, everyone set down", w2);
  });

  await step(3, "Out of Control: three Rounds, Jump off, Get it in hand", async () => {
    await ready(wagon, 4, ROAD); await crewUp(wagon);
    await startFight([D.token, H.token, gob.id]);
    const { l, line } = await failRun({ roll: 20, text: "Out of Control" }, [3]);
    const w = await wreckOf(wagon.id);
    check(/Out of Control \(a mishap\).*It strikes something in 3 Rounds/.test(line) && w.loose?.n === 3 && w.loose.pace === "run", "3. the row Out of Control: a runaway at a Run, with 3 Rounds to go that only the DM is told", w.loose);
    const whisper = await waitFor(() => PH.run(() => [...game.messages.contents].reverse().slice(0, 15).map((m) => m.content ?? "").find((c) => /is out of control! Your panel has/.test(c)) ?? null), 10000);
    check(!!whisper && !/3 Round/.test(whisper), "3. the players aboard are told it is out of control, not for how long", whisper);
    const ops = await waitFor(async () => { const o = await PH.ops(); return o.includes(`vjump:${wagon.id}`) ? o : null; }, 10000) ?? await PH.ops();
    check(ops.includes(`vjump:${wagon.id}`) && !ops.includes(`vhand:${wagon.id}`) && !ops.includes(`getoff:${wagon.id}`), "3. a passenger has Jump off, no Get off, and no Get it in hand while the driver has the reins", ops);
    let t0 = Date.now();
    await nextTurnOf(D.token);
    check(!!(await told(t0, new RegExp(`${DN} has a moment with the reins`))) && same((await still(wagon.id)).v, l.v), "3. on the driver's Turn it waits for what they do");
    await drive(PD, wagon.id, 2, 0);
    check(same((await look(wagon.id)).v, l.v) && /Out of Control/.test((await PD.refused())?.line ?? ""), "3. nobody steers it: the driver's own drag is refused", (await PD.refused())?.line);
    t0 = Date.now();
    info(`3. ${HN} jumps: ${await PH.press(H.id, "vjump", wagon.id)}; ${await PH.rollOwed(H.id, "vehicle_jump", 5)}`);
    const jumped = await tableLine(t0, /is off zz Test Wagon/), out = await bodyOf(H.token);
    check(!!jumped && !out.aboard, "3. Jump off: an Athletics Test, a fall of 2 yards, and they are off it", { jumped, out });
    t0 = Date.now();
    await nextTurnOf(gob.id);
    const l2 = await still(wagon.id), far = runSquares(l);
    check(moved(l, l2)[0] === far && moved(l, l2)[1] === 0 && inFront(l2) && seated(l2, 1), `3. that Turn over, it runs straight on, ${far} squares, its team in front and the driver aboard`, { moved: moved(l, l2), team: l2.team, people: l2.people });
    check(!!(await told(t0, /runs on, \d+ yards east\. 2 Rounds left/)), "3. the DM hears how far, and what is left");
    await nextTurnOf(D.token);
    t0 = Date.now();
    info(`3. ${DN}: ${await PD.press(D.id, "vhand", wagon.id)}; ${await PD.rollOwed(D.id, "vehicle_hand", 99)}`);
    const lost = await tableLine(t0, /cannot get zz Test Wagon in hand/), l3 = await still(wagon.id);
    check(!!lost && moved(l2, l3)[0] === far, "3. Get it in hand failed: it goes on at once", { lost, moved: moved(l2, l3) });
    check(/has tried/.test(await PD.press(D.id, "vhand", wagon.id)), "3. once a Turn");
    await nextTurnOf(D.token);
    t0 = Date.now();
    info(`3. ${DN}: ${await PD.press(D.id, "vhand", wagon.id)}; ${await PD.rollOwed(D.id, "vehicle_hand", 5)}`);
    const got = await tableLine(t0, /has zz Test Wagon in hand again/);
    check(!!got && !(await wreckOf(wagon.id)).loose && same((await still(wagon.id)).v, l3.v), "3. passed: it is in hand again and stands", got);
  });

  await step(4, "into a wall: a Crash", async () => {
    await ready(wagon, 4, ROAD); await crewUp(wagon);
    await startFight([D.token, H.token, gob.id]);
    const { l } = await failRun({ roll: 20, text: "Out of Control" }, [9]);
    const front = Math.max(...l.team.map((t) => t.x + t.w)), x = front + 4 * S;
    await onRoad(async ({ key, x }) => { await window.__vt.scene(key).createEmbeddedDocuments("Wall", [{ c: [x, 0, x, 2000] }]); await window.__vt.sleep(800); return true; }, { x });
    await nextTurnOf(D.token);
    const was = { d: await bodyOf(D.token), h: await bodyOf(H.token) }, t0 = Date.now();
    await nextTurnOf(H.token);
    const line = await told(t0, /Crashes/, 45000);
    info(`4. ${line}`);
    const w = await wreckOf(wagon.id), l2 = await still(wagon.id), now = { d: await bodyOf(D.token), h: await bodyOf(H.token) };
    check(/strikes a wall/.test(line ?? "") && moved(l, l2)[0] === 4 && w.harm === "crashed" && !w.loose, "4. it stops at the wall and Crashes: it goes nowhere until mended", { moved: moved(l, l2), w });
    const cards = await cardsSince(t0, /^Crash! 2d10/);
    check(cards.length === 3 && cards.every((c) => c.open && c.n >= 2 && c.n <= 20) && new Set(cards.map((c) => c.who)).size === 3, "4. 2d10 in the open for the wagon and for each of the two aboard, one by one", cards);
    const spots = [await tok(D.token), await tok(H.token)], clear = (p) => ![l2.v, ...l2.team].some((b) => p.x < b.x + b.w - 1 && b.x < p.x + p.w - 1 && p.y < b.y + b.h - 1 && b.y < p.y + p.h - 1);
    check(!l2.people.length && spots.every(clear), "4. everyone is set down beside it, on free ground", { spots, wagon: l2.v });
    check(now.d.w <= was.d.w && now.h.w <= was.h.w && w.w < w.max, "4. and the harm is on the sheets", { was, now, wagon: [w.w, w.max] });
  });

  await step(5, "a Critical at the harness, and '> Do: in hand'", async () => {
    await ready(wagon, 6, ROAD); await crewUp(wagon);
    await startFight([D.token, H.token, gob.id]);
    const l0 = await still(wagon.id);
    await drive(PD, wagon.id, walkSquares(l0), 0);
    const drives = await onRoad(({ key, d, h }) => { const s = window.__vt.scene(key), f = MalusVehicle.wreck.driveOf; return [f(s.tokens.get(d))?.name ?? null, f(s.tokens.get(h))?.name ?? null]; }, { d: D.token, h: H.token });
    check(!!drives[0] && !drives[1], "5. as it moves, its driver may meet a blow with Drive, a passenger may not", drives);
    await beside(wagon.id);
    await nextTurnOf(gob.id);
    await wheels({ dice: [2] });
    const own = await onRoad(({ key, ids }) => ids.map((id) => window.__vt.scene(key).tokens.get(id).flags.world.malusTeam.own), { ids: wagon.team });
    const a = await strike(swing(WAGON, "called shot at the harness"), [11]), w = await wreckOf(wagon.id), beasts = [];
    for (const id of wagon.team) beasts.push(await tok(id));
    check(/The harness of zz Test Wagon is cut through/.test(a.told) && /Out of Control \(its harness is cut\)/.test(a.told) && !w.team.length && w.loose?.n === 2, "5. a Critical at the harness cuts the team loose, and the wagon rolls on without it", { told: a.told, w });
    check(beasts.every((b, i) => !b.team && b.w === own[i].width * S && b.h === own[i].height * S), "5. each horse is its own size again, off its square in harness", { beasts, own });
    const r = await doLine(`> Do: in hand ${WAGON}`), again = await doLine(`> Do: in hand ${WAGON}`);
    check(/^ok: zz Test Wagon is in hand again\. With nothing in harness it rolls to a stop/.test(r) && !(await wreckOf(wagon.id)).loose, "5. '> Do: in hand' stops it, by the DM's word", r);
    check(/^refused: zz Test Wagon is not Out of Control/.test(again), "5. and is refused for one that is no runaway", again);
  });

  await step(6, "a Critical at the seats, the driver's Hard Drive Test, Broken, dragged by the reins", async () => {
    await ready(wagon, 6, ROAD); await crewUp(wagon);
    await startFight([D.token, H.token, gob.id]);
    const l0 = await still(wagon.id);
    await drive(PD, wagon.id, walkSquares(l0), 0);
    await beside(wagon.id);
    await nextTurnOf(gob.id);
    await wheels({ dice: [1] });
    const a = await strike(swing(WAGON, "called shot at the seats"), [11]);
    check(/Half the Damage \(\d+\) goes on to .* aboard/.test(a.told), "6. a Critical at the seats sends half its Damage on to one of those aboard", a.told);
    check(a.told.includes("owes a Hard (-20) Drive Test to keep zz Test Wagon on the road"), "6. hurt as it moved: the driver owes a Hard Drive Test", a.told);
    await wheels({ mishaps: [{ roll: 85, text: "Broken" }], dice: [4] });
    let t0 = Date.now();
    info(`6. ${await PD.rollOwed(D.id, "vehicle_steady", 100)}`);
    const line = await tableLine(t0, /Vehicle Mishap \(rolled 85\)/), w = await wreckOf(wagon.id);
    info(`6. ${line}`);
    check(/Broken\. zz Test Wagon is Broken: it goes nowhere until it is mended/.test(line ?? "") && /owes a Challenging \(\+0\) Athletics Test to let go of the reins/.test(line ?? "") && w.harm === "broken", "6. failed at a walk, the row Broken: on its sheet, and the driver has the reins to let go of", { line, harm: w.harm });
    t0 = Date.now();
    info(`6. ${await PD.rollOwed(D.id, "vehicle_hold", 100)}`);
    const pulled = await tableLine(t0, /pulled off by the reins/), d = await bodyOf(D.token);
    check(!!pulled && !d.aboard && d.conds.includes("prone") && d.conds.includes("entangled") && (await wreckOf(wagon.id)).aboard.includes((await tok(H.token)).name), "6. failed: the driver is pulled off by the reins, Prone and Entangled (Enemy in Shadows); the passenger stays aboard", { pulled, d });
  });

  await step(7, "shots: cover, an arrow in the wood, a wheel, a cannon", async () => {
    await ready(wagon, 20, ROAD);
    await crewUp(wagon, { h: false });
    await put(rider.id, ...behind(await still(wagon.id))[1]);
    info(`7. ${await doLine(`> Do: mount ${RIDER} on ${WAGON}`)}`);
    await put(archer.id, 21, ROAD + 9);
    await startFight([archer.id, D.token]);
    const shoot = (who, dice, more = "") => strike(`> Attack: ${ARCHER} on ${who}, Bow${more}`, dice);
    const c1 = await shoot(RIDER, [97, 97]);
    check(/Cover aboard zz Test Wagon/.test(c1.mods ?? ""), "7. a shot at a passenger counts the light wagon's sides, -10", { mods: c1.mods, target: c1.target });
    const near = Math.min(95, Math.floor((c1.target ?? 40) / 10) * 10 + 19);
    const c2 = await shoot(RIDER, [near % 11 ? near : near - 1, 97]);
    check(/it strikes zz Test Wagon, their cover/.test(c2.told) && /no appreciable Damage/.test(c2.told), "7. a near miss strikes the wagon, and an arrow does the wood nothing", c2.told);
    const w0 = await wreckOf(wagon.id), s1 = await shoot(WAGON, [12]), w1 = await wreckOf(wagon.id);
    check(/does no appreciable Damage to zz Test Wagon/.test(s1.told) && w1.w === w0.w, "7. an arrow at the wagon itself: a hit, and no Damage", { told: s1.told, w: [w0.w, w1.w] });
    const s2 = await shoot(WAGON, [11], ", called shot at the wheels"), w2 = await wreckOf(wagon.id);
    check(s2.target === s1.target - 20, "7. a called shot at the wheels counts its -20 in the roll (the DM's words reach a bow's odds)", { plain: s1.target, called: s2.target, mods: s2.mods });
    check(/A wheel of zz Test Wagon breaks/.test(s2.told) && w2.harm === "broken" && w2.w === w0.w, "7. its Critical breaks a wheel: it goes nowhere, its Wounds untouched", { told: s2.told, w2 });
    const g = await strike(`> Attack: ${ARCHER} on ${WAGON}, zz Test Cannon`, [12]), w3 = await wreckOf(wagon.id);
    check(w3.w < w2.w && !/no appreciable/.test(g.told), "7. a piece of the Engineering group does its full Damage", { told: g.told, w: [w2.w, w3.w] });
    await endFight();
    info(`7. ${await doLine(`> Do: dismount ${RIDER}`)}`);
  });

  await step(8, "running a goblin down, and a leap aboard", async () => {
    await ready(wagon, 6, ROAD); await crewUp(wagon, { h: false });
    const l0 = await still(wagon.id), nose = Math.max(...l0.team.map((t) => t.x + t.w)) / S;
    await put(gob.id, nose + 4, ROAD);
    await put(H.token, 11, ROAD + 2);                                // beside where it will stand
    await startFight([D.token, H.token, gob.id]);
    info(`8. ${DN} targets ${(await target(PD, gob.id)).join()}`);
    const ops = await waitFor(async () => { const o = await PD.ops(); return o.includes(`vram:${wagon.id}:${gob.id}`) ? o : null; }, 10000) ?? await PD.ops();
    check(ops.includes(`vram:${wagon.id}:${gob.id}`), "8. the driver's panel offers to run down whoever they target straight ahead", ops);
    const g0 = await bodyOf(gob.id), w = await wreckOf(wagon.id), t0 = Date.now();
    await forceTable([95]);
    info(`8. ${await PD.press(D.id, "vram", wagon.id, { with: gob.id })}; ${await PD.rollOwed(D.id, "vehicle_ram", 5)}`);
    const line = await tableLine(t0, /runs zz Test Goblin down/), l1 = await still(wagon.id), g1 = await bodyOf(gob.id);
    info(`8. ${line}`);
    const n = W.ramDamage({ rating: W.ratingOf({ tb: w.tb, wounds: w.w }), move: Math.round(w.move) });
    check(moved(l0, l1)[0] === 4, "8. their own window drives it up to the goblin", moved(l0, l1));
    check(Number(line?.match(/down for (\d+) Damage/)?.[1]) === n && g1.w < g0.w && g1.w >= g0.w - n + g0.tb, `8. ${n} Damage: its Toughness Bonus, the tens of its Wounds and its Move, less the goblin's own Toughness Bonus and armour`, { line, g0, g1 });
    const twice = await PD.press(D.id, "vram", wagon.id, { with: gob.id });
    check(/has run at someone this turn already|not in the path/.test(twice), "8. once a Turn", twice);
    const no = await strike(`> Attack: ${WAGON} on ${GOB}, ram`, [], /did nothing/);
    check(/their player runs someone down with their own button \(Rule Zero\)/.test(no.told), "8. the DM's line is refused for a player's vehicle", no.told);
    await target(PD, "none");
    await nextTurnOf(H.token);
    const t1 = Date.now();
    info(`8. ${HN}: ${await PH.press(H.id, "getin", wagon.id)}; ${await PH.rollOwed(H.id, "vehicle_leap", 5)}`);
    const leapt = await tableLine(t1, /leaps onto zz Test Wagon/);
    check(!!leapt && (await wreckOf(wagon.id)).aboard.includes((await tok(H.token)).name), "8. Board beside it as it moves: a leap, an Athletics Test first", leapt);
  });

  await step(9, "the coach at a copy, who dodges and picks the square", async () => {
    await ready(wagon, 6, ROAD);
    await crewUp(wagon, { h: false });
    // the coach driven at the copy, the coachman's d100 and the player's own given -> what became of it. The coachman has no
    // Drive on their sheet, so their Turn's Test for that comes too, and takes a die of its own
    const meet = async (drives, dodges) => {
      const l0 = await ready(coach, 6, 22), nose = Math.max(...l0.team.map((t) => t.x + t.w)) / S;
      await put(H.token, nose + 3, 22);
      await startFight([coach.man, H.token, D.token]);
      await forceTable([drives, drives]);
      const a = await strike(`> Attack: ${COACH} on ${H.name}, ram`, [], /Dodge Test|did nothing|run into/), l1 = await still(coach.id), by = await lastTest((await tokActor(coach.man)));
      const t0 = Date.now(), h0 = await tok(H.token), b0 = await bodyOf(H.token);
      info(`9. ${await PH.rollOwed(H.id, "vehicle_dodge", dodges)}`);
      const line = await tableLine(t0, /jumps clear of zz Test Coach|zz Test Coach runs .* down/), own = await lastTest(H.id);
      info(`9. the coachman's Drive: ${J(by)}; the Dodge: ${J(own)}; ${line}`);
      return { a, line, by, own, h0, b0, b1: await bodyOf(H.token), squares: moved(l0, l1)[0] };
    };
    const x = await meet(5, 99);
    check(x.squares === 3 && /Dodge Test is in their player's window/.test(x.a.told), "9. the coach is driven up to the copy, whose Dodge is their player's own", { told: x.a.told, squares: x.squares });
    check(x.by?.roll === 5 && opposedOutcome(x.by, x.own).winner === "a" && / down for /.test(x.line ?? "") && x.b1.w < x.b0.w, "9. a Dodge that fails against a Drive that does not: run down", { by: x.by, own: x.own, line: x.line, w: [x.b0.w, x.b1.w] });
    await whole([H.token]);
    const y = await meet(60, 1);
    check(y.by?.roll === 60 && /jumps clear/.test(y.line ?? "") && same(await tok(H.token), y.h0) && y.b1.w === y.b0.w, "9. dodged: unhurt, and code moves no player's character", { line: y.line, by: y.by, own: y.own, w: [y.b0.w, y.b1.w] });
    const whisper = await waitFor(() => PH.run(() => [...game.messages.contents].reverse().slice(0, 10).map((m) => m.content ?? "").find((c) => /move your token out of its way/.test(c)) ?? null), 10000);
    check(!!whisper, "9. their player is told to pick the square", whisper);
    await PH.drag(H.token, y.h0.x, y.h0.y + 2 * S);
    check((await tok(H.token)).y === y.h0.y + 2 * S, "9. and moves there themselves, though it is the coachman's Turn", (await PH.overLimit())?.line);
  });

  await step(10, "the driver killed, and '> Do: crash' once the fight is over", async () => {
    const l0 = await ready(coach, 6, 22);
    await put(H.token, 6, 34);
    await startFight([coach.man, D.token, gob.id]);
    info(`10. ${await doLine(`> Move: ${COACH} to ${GOB}, trot`)}`);
    const l1 = await still(coach.id, 40000);
    check(Math.hypot(...moved(l0, l1)) >= 2, "10. the coach is on the move", moved(l0, l1));
    await wheels({ dice: [6] });
    let t0 = Date.now();
    const man = (await tok(coach.man)).name;
    await harm(`> Damage: ${man}, 90, ignores armour and toughness, the test`);
    const line = await told(t0, /is down\)/, 45000), w = await wreckOf(coach.id);
    check(!!line && w.loose?.n === 6, "10. its driver is down: Out of Control, with nobody at the reins", { line, loose: w.loose });
    t0 = Date.now();
    await endFight();
    const over = await told(t0, /The fight is over and zz Test Coach is still Out of Control/);
    check(!!over && over.includes(`> Do: crash ${COACH}`), "10. the fight ends: the DM is told it still runs, and the line that ends it", over);
    await wheels({ dice: [7, 6] });
    const r = await doLine(`> Do: crash ${COACH}`), w2 = await wreckOf(coach.id), want = w.loose?.pace === "walk" ? "damaged" : "crashed";
    check(/^ok: /.test(r) && w2.harm === want && !w2.loose, `10. '> Do: crash' after a ${w.loose?.pace}: ${want}`, { r, w2 });
  });

  await step(11, "a horse given Broken, then calmed", async () => {
    await ready(wagon, 6, ROAD); await crewUp(wagon);
    await startFight([D.token, H.token, gob.id]);
    await wheels({ dice: [8] });
    let t0 = Date.now();
    await cond(wagon.team[0], "broken");
    const line = await told(t0, /is Broken and bolts in harness/), w = await wreckOf(wagon.id);
    check(!!line && w.loose?.pace === "run", "11. a Broken horse in harness bolts, the wagon with it, from standing", { line, loose: w.loose });
    t0 = Date.now();
    info(`11. ${await PD.press(D.id, "vhand", wagon.id)}; ${await PD.rollOwed(D.id, "vehicle_hand", 5)}`);
    const got = await tableLine(t0, /in hand again\. .* is Broken no more/);
    check(!!got && !(await bodyOf(wagon.team[0])).conds.includes("broken"), "11. in hand again: the horse is calm", got);
    await sleep(3000);
    const w2 = await wreckOf(wagon.id), since = ((await wheels()).log ?? []).filter((x) => x.at >= t0 && x.what === "told").map((x) => x.line);
    check(!w2.loose && !since.some((l) => /bolts/.test(l)), "11. and it stays in hand: Broken coming off does not frighten it again", { loose: w2.loose, since });
  });

  await step(12, "a cart's wheel: everyone tipped out", async () => {
    await ready(cart, 6, 30);
    if ((await bodyOf(H.token)).aboard) {   // on the wagon since step 11: down first, and only then set beside the cart
      info(`12. ${await PH.press(H.id, "getoff", wagon.id)}`);
      if (!(await waitFor(async () => !(await bodyOf(H.token)).aboard, 15000))) throw new Error(`${HN} did not get off ${WAGON}: ${(await PH.refused())?.line ?? "no refusal seen"}`);
      await still(wagon.id);
    }
    const l = await still(cart.id), [one, two] = behind(l);
    await put(H.token, ...one); await put(rider.id, ...two);
    info(`12. ${await PH.press(H.id, "getin", cart.id)}; ${await doLine(`> Do: mount ${RIDER} on ${CART}`)}`);
    if (!(await waitFor(async () => (await look(cart.id)).people.length === 2, 10000))) throw new Error(`not both aboard the cart: ${J((await look(cart.id)).people)}`);
    await beside(cart.id);
    await startFight([gob.id, H.token]);
    const a = await strike(swing(CART, "standing still, called shot at the wheels"), [11]), w = await wreckOf(cart.id), l2 = await look(cart.id);
    check(/loses a wheel, tips over and sheds its load/.test(a.told) && /a fall of 1 yard/.test(a.told) && w.harm === "broken" && !l2.people.length, "12. a two-wheeler that loses a wheel tips over: both are out, a fall of 1 yard each", { told: a.told, w });
  });

  await step(13, "a fire", async () => {
    await ready(wagon, 6, ROAD);
    await startFight([D.token, gob.id]);
    const w0 = await wreckOf(wagon.id), t0 = Date.now();
    await cond(wagon.id, "ablaze");
    await wheels({ dice: [6] });
    await nextTurnOf(D.token);
    const line = await told(t0, /zz Test Wagon burns: 6 Damage/), w1 = await wreckOf(wagon.id);
    check(!!line && w0.w - w1.w === 6, "13. Ablaze, it burns as the Round ends: 1d10, and nothing taken off", { line, w: [w0.w, w1.w] });
    check(!(w1.loose), "13. its own fire is no fire on its horses", w1.loose);
  });

  await step(14, "no lines of the vehicles' code failed in the table's window", async () => {
    const bad = ((await wheels()).log ?? []).filter((x) => x.what === "failed");
    check(!bad.length, "14. nothing threw there", bad);
  });
  await calm();
} catch (e) {
  fail("the run stopped", String(e?.stack ?? e).slice(0, 700));
} finally {
  await end({ by: BY, ...T });
}
