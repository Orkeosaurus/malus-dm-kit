// Deathblow (Core p. 160) and Shooting into Melee (Core p. 162), ON at this table (Dustin, 2026-11-27; dm-kit/table-rules.md):
// the real test in Foundry of what fights by code (malus-narrator/fight.js) does with them, for the PC step.
// Run from the clone's top folder with no player in the game, after the push is in and every GM window reloaded:
//   node dm-kit/build-test/fight-engine/test-table-rules.mjs           the checks, then the sandbox reset
//   node dm-kit/build-test/fight-engine/test-table-rules.mjs --keep    the same, without the reset at the end
// Needs what test-fight.mjs needs (the Malus world, the test sandbox, Malus Narrator, the hidden Claude login, the Scene
// Maker). In the sandbox only: test-fight.mjs's fight on the hub (a sandbox copy against "Test Bandit"), and more Core
// "Human"s cast there by the Scene Maker (the reset takes every one of them away). The engine is set quiet (its lines
// stay in Foundry for these checks, no DM turn) and the dice of its rolls are set (MalusFight.ask("force")).
//   1. Deathblow. Victims with 3 Wounds (their sheet's auto-calculation off), so one blow fells them from all their
//      Wounds: the Bandit's kill offers a Deathblow with its Weapon Skill Bonus; a second kill counts one down; the same
//      victim again is said, and a miss ends the chain; a kill after that offers nothing; a kill of a wounded foe offers
//      nothing; a PC's kill is the player's choice.
//   2. Shooting into Melee. A Core Bow and arrows for "Test Archer", who shoots at targets 10 yards off (Short Range):
//      a lone target (no -20), a target Engaged with two others (-20, read where the system reads it), a miss the -20
//      alone made (it hits one of the two, picked at random, unopposed, no second arrow), a plain miss (no stray), a
//      "group" shot (no -20, +20 for 3, whom it is at rolled first), and a roll from the sheet (panel.js) with its -20.
// Each shot of part 2 prints first what the engine's window sees (MalusFight.ask("look"): its view of the archer, and who
// it counts as Engaged with the target, and why each token near is in or out), then the card's range band and modifiers.
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import { F, sleep, fail, info, check, finish, ev, inPage, ready, campaign, setupFight, backToStart, freeBlock, giveRangedSkill } from "./fight-lib.mjs";

const KEEP = process.argv.includes("--keep");
const { prevScene } = await ready();
const before = await campaign();
const setup = await setupFight();
if (setup.error) { fail("set-up", setup.error); await backToStart(prevScene, { keep: true }); finish(); }
info(`the fight: ${setup.pc.token} (${setup.pc.weaponName}) against ${setup.foe.name}, on ${setup.hub}`);

// ---------- page helpers ----------
// one Core "Human" on the hub as `as`, its centre at cx, cy; maxW: its Wounds (the sheet's auto-calculation off).
// Cast hidden, so the Scene Maker puts it straight down: one cast seen by a PC walks in from a way in (NPC movement,
// #24), and that walk went on playing in the Gamemaster's window after this test had put the token on its spot (the PC
// step at d723487: the engine saw the shooting range's tokens elsewhere, so its ranges and its melee were not the
// test's). Then put on its spot with no animation, as the Scene Maker's putToken does, and shown.
const cast = (as, cx, cy, maxW = null) => inPage(async ({ as, cx, cy, maxW }) => {
  const ft = window.__ft, hub = ft.hub();
  let t = hub.tokens.find((x) => x.name === as);
  if (!t) {
    const said = String(await game.macros.getName("Scene Maker").execute({ args: { action: "cast", place: hub.name, who: [{ name: "Human", as, at: "centre", hidden: true, side: "hostile" }] } }));
    for (let i = 0; i < 20 && !(t = hub.tokens.find((x) => x.name === as)); i++) await ft.sleep(250);
    if (!t) return { error: `the Scene Maker put no "${as}" on ${hub.name}: ${said}` };
  }
  const s = hub.grid?.size ?? 100, x = Math.round(cx - (t.width * s) / 2), y = Math.round(cy - (t.height * s) / 2);
  const there = () => { const n = hub.tokens.get(t.id); return n && Math.hypot(n.x - x, n.y - y) <= 2; };
  if (typeof t.move === "function") {
    try { await t.move([{ x, y }], { method: "api", autoRotate: false, showRuler: false, constrainOptions: { ignoreWalls: true, ignoreCost: true }, animate: false }); } catch {}
  }
  if (!there()) await (hub.tokens.get(t.id) ?? t).update({ x, y }, { animate: false });
  await (hub.tokens.get(t.id) ?? t).update({ hidden: false });
  const a = t.actor;
  if (maxW) await a.update({ "system.settings.autoCalc.wounds": false, "system.status.wounds.max": maxW, "system.status.wounds.value": maxW });
  return { id: t.id, uuid: a.uuid, name: t.name, wsb: Number(a.system?.characteristics?.ws?.bonus ?? 0), wounds: ft.W(a), max: Number(a.system?.status?.wounds?.max ?? 0) };
}, { as, cx, cy, maxW });
// an actor back on its feet: no Conditions, no Critical Wounds, Wounds w (or its max), no Advantage
const revive = (uuid, w = null) => inPage(async ({ uuid, w }) => {
  const a = fromUuidSync(uuid);
  const fx = a.effects.filter((e) => e.statuses?.size).map((e) => e.id);
  if (fx.length) await a.deleteEmbeddedDocuments("ActiveEffect", fx);
  const cr = (a.itemTypes?.critical ?? []).map((i) => i.id);
  if (cr.length) await a.deleteEmbeddedDocuments("Item", cr);
  await a.update({ "system.status.wounds.value": w ?? a.system.status.wounds.max });
  await a.setAdvantage?.(0);
  const cb = game.combats.find((c) => c.getFlag("world", "fightTest"))?.combatants.find((c) => c.actor?.uuid === uuid);
  if (cb?.isDefeated) await cb.update({ defeated: false });
  await window.__ft.sleep(300);
  return window.__ft.snap(uuid);
}, { uuid, w });
const snap = (uuid) => inPage((uuid) => window.__ft.snap(uuid), uuid);
const lines = async (t0) => ((await ev(`MalusFight.ask("state")`, 15000)).lines ?? []).filter((l) => l.at >= t0).map((l) => l.text);
const force = (list) => ev(`MalusFight.ask("force", ${JSON.stringify(list)})`, 15000);
// the engine's line for this attack (the handler settled), or, for a shot with no handler (a miss), the first new line
async function told(aid, t0, { want = null, ms = 90000 } = {}) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    await sleep(1000);
    const h = aid ? await inPage((aid) => window.__ft.handlerFor(aid), aid) : null;
    if (h?.state === "pending" && h.results) await ev(`MalusFight.choose(${JSON.stringify(h.id)}, "take")`).catch(() => {});
    const ls = await lines(t0);
    const hit = want ? ls.find((l) => want.test(l)) : (h && ["applied", "miss"].includes(h.state) ? ls.at(-1) : ls[0]);
    if (hit) { await sleep(1200); return { line: hit, lines: await lines(t0), h }; }
  }
  return { line: null, lines: await lines(t0), h: null };
}
const say = (label, r) => info(`${label}: ${String(r?.line ?? "(no line)").replace(F.TAG, "").trim()}`);
// an NPC's attack from its DM line, the dice set: [its roll, then its target's defence]
async function npcLine(line, dice) {
  await force(dice);
  const t0 = Date.now() - 500;
  const at = await ev(`MalusFight.ask("attack", ${JSON.stringify({ line, mode: "tutorial" })})`, 30000).catch((e) => ({ error: e.message }));
  return { at, t0 };
}
// the PC's attack as the panel's gold button makes it (MalusFight.prepare, then the system's own setup), dice set
async function pcLine(on, roll, defRoll) {
  await force([{ roll: defRoll }]);
  const t0 = Date.now() - 500;
  const a = await inPage(async ({ pc, on, roll }) => {
    const C = game.actors.get(pc.id), w = C.items.get(pc.weapon);
    await C.setAdvantage?.(0);
    const prep = await MalusFight.prepare(C, w, on, { button: true });
    if (prep.why) return { error: prep.why };
    const t = await C.setupWeapon(w, { skipDialog: true, targets: prep.targets, fields: { modifier: prep.modifier ?? 0, rollMode: "publicroll" } });
    t.preData.roll = roll;
    t.preData.hitloc = 50;
    await t.roll();
    return { aid: t.message?.id ?? t.context?.messageId };
  }, { pc: setup.pc, on, roll });
  return { a, t0 };
}
const DB = /Deathblow \(Core p\. 160/;

// ---------- 1. Deathblow (Core p. 160) ----------
async function deathblows() {
  const b = await inPage((foe) => {
    const t = window.__ft.hub().tokens.get(foe.token), s = window.__ft.hub().grid?.size ?? 100;
    return { cx: t.x + (t.width * s) / 2, cy: t.y + (t.height * s) / 2, wsb: Number(t.actor.system.characteristics.ws.bonus ?? 0) };
  }, setup.foe);
  const B = setup.foe.name;
  // the victims round the Bandit, each felled by one blow from all its Wounds (3)
  const V = [];
  for (const [n, dx, dy] of [["Test Victim A", 100, 0], ["Test Victim B", 100, 100], ["Test Victim C", 0, 100], ["Test Wounded", 0, -100]]) {
    const v = await cast(n, b.cx + dx, b.cy + dy, 3);
    if (v.error) { fail("1. set-up: the victims are cast", v.error); return; }
    V.push(v);
  }
  const [VA, VB, VC, VW] = V;
  const wsb = b.wsb;
  info(`1. ${B} has Weapon Skill Bonus ${wsb}; ${V.map((v) => `${v.name} ${v.wounds}/${v.max}`).join(", ")}`);
  if (wsb < 2) { fail("1. set-up: the Bandit's Weapon Skill Bonus is 2 or more (the chain needs two)", wsb); return; }

  // 1a. a kill in one blow: the offer, with WSB of WSB left, and the NPC's way of taking it
  let { at, t0 } = await npcLine(`> Attack: ${B} on ${VA.name}`, [{ roll: 4, hitloc: 50 }, { roll: 94 }]);
  if (!at?.messageId) { fail("1a. the Bandit's attack was rolled from its line", at); return; }
  let r = await told(at.messageId, t0);
  say("1a", r);
  let v = await snap(VA.uuid);
  check(v.wounds === 0 || v.dead, `1a. ${VA.name} fell to the one blow (3 Wounds to 0)`, v);
  check(r.line?.includes(`Deathblow (Core p. 160, on at this table): ${VA.name} fell to a single blow, so ${B} may step into ${VA.name}'s place and attack another foe within reach (${wsb} of ${wsb} left this Turn; never the same one twice).`),
    "1a. the line offers the Deathblow, with the Weapon Skill Bonus", r.line);
  check(r.line?.includes(`"> Move: ${B} to ${VA.name}, not engaged"`) && !/player's choice/.test(r.line ?? ""), "1a. an NPC's: the DM's next > Attack:, with the Move to step in", r.line);

  // 1b. the Deathblow's attack kills again: one fewer left
  ({ at, t0 } = await npcLine(`> Attack: ${B} on ${VB.name}`, [{ roll: 4, hitloc: 50 }, { roll: 94 }]));
  r = await told(at?.messageId, t0);
  say("1b", r);
  const left = wsb - 1;
  check(DB.test(r.line ?? "") && (left > 0 ? r.line.includes(`(${left} of ${wsb} left this Turn`) : r.line.includes(`has no Deathblow left this Turn`)),
    `1b. a second kill: ${left} of ${wsb} left`, r.line);

  // 1c. the first victim again (on its feet once more), and a miss: both said, and the chain ends
  await revive(VA.uuid, 3);
  ({ at, t0 } = await npcLine(`> Attack: ${B} on ${VA.name}`, [{ roll: 94, hitloc: 50 }, { roll: 20 }]));
  r = await told(at?.messageId, t0);
  say("1c", r);
  check(r.line?.includes(`${VA.name} was already attacked by ${B} this Turn: a Deathblow never takes the same one twice (Core p. 160).`), "1c. the same victim twice in a Turn is said", r.line);
  check(r.line?.includes(`That Deathblow attack did not kill: ${B}'s Deathblows end for this Turn.`), "1c. a Deathblow attack that did not kill ends the chain", r.line);
  // told() presses "take" on whatever it sees pending: one that comes after the miss was told must settle nothing again
  const miss = await ev(`MalusFight.ask("state")`, 15000), missRec = (miss.recs ?? []).find((x) => x.id === r.h?.id);
  info(`1c: a "take" reached this miss: ${missRec?.take ? "yes" : "no"}; state when read: ${r.h?.state}`);
  const twice = (miss.lines ?? []).filter((l) => l.at >= t0 && l.text.includes(`attacked ${VA.name}`)).map((l) => l.text);
  check(twice.length === 1, "1c. the miss is told once", twice);

  // 1d. a kill after the chain ended: nothing more this Turn
  ({ at, t0 } = await npcLine(`> Attack: ${B} on ${VC.name}`, [{ roll: 4, hitloc: 50 }, { roll: 94 }]));
  r = await told(at?.messageId, t0);
  say("1d", r);
  v = await snap(VC.uuid);
  check(v.wounds === 0 || v.dead, `1d. ${VC.name} fell`, v);
  check(r.line?.includes(`${VC.name} fell to a single blow, but ${B}'s Deathblows ended this Turn with the one that did not kill.`) && !/may step into/.test(r.line),
    "1d. after the chain ended, a kill offers no Deathblow this Turn, and says why", r.line);

  // 1e. a wounded foe (2 of 3 Wounds) felled by the PC: not a single blow, no Deathblow
  await revive(VW.uuid, 2);
  let p = await pcLine(VW.name, 4, 94);
  if (p.a?.error || !p.a?.aid) { fail("1e. the PC's attack was rolled", p.a); return; }
  r = await told(p.a.aid, p.t0);
  say("1e", r);
  v = await snap(VW.uuid);
  check(v.wounds === 0 || v.dead, `1e. ${VW.name} fell from 2 Wounds`, v);
  check(r.line && !DB.test(r.line), "1e. a foe already wounded, felled: no Deathblow (it was not a single blow)", r.line);

  // 1f. the PC's own kill in one blow (the Bandit cut to 3 Wounds): the player's choice
  const pcWsb = await inPage((pc) => Number(game.actors.get(pc.id).system.characteristics.ws.bonus ?? 0), setup.pc);
  await inPage(async (foe) => { const a = fromUuidSync(foe.uuid); await a.update({ "system.settings.autoCalc.wounds": false, "system.status.wounds.max": 3, "system.status.wounds.value": 3 }); return true; }, setup.foe);
  p = await pcLine(B, 4, 94);
  if (p.a?.error || !p.a?.aid) { fail("1f. the PC's attack was rolled", p.a); return; }
  r = await told(p.a.aid, p.t0);
  say("1f", r);
  const pcName = [setup.pc.token, setup.pc.name].find((n) => r.line?.includes(`so ${n} may`)) ?? setup.pc.token;   // the token's name, as the card has it
  if (pcWsb > 0) {
    check(r.line?.includes(`${B} fell to a single blow, so ${pcName} may step into ${B}'s place`) && r.line.includes(`(${pcWsb} of ${pcWsb} left this Turn`),
      `1f. a PC's kill in one blow offers the Deathblow (Weapon Skill Bonus ${pcWsb})`, r.line);
    check(r.line?.includes("That is the player's choice") && r.line.includes(`"> Test for ${pcName}: Attack on <token>"`), "1f. and it is the player's choice (Rule Zero)", r.line);
  } else info(`1f. ${pcName} has Weapon Skill Bonus 0: no Deathblow to offer`);
}

// ---------- 2. Shooting into Melee and into a Group (Core p. 162) ----------
async function shooting() {
  // the archer 10 yards from the target and from the loner, in the middle of a Bow's Short Range (6 to 25 yards): one
  // range band for both, so their targets compare. The brawlers stand either side of the target, one square off.
  // On free squares with no wall across (fight-lib freeBlock; 2026-12-14: a spot picked by pixels on the squared hub
  // put the brawlers a square away from the target).
  const blk = await freeBlock(8, 6);
  if (blk.error) { fail("2. set-up: the hub has room for the shooting range", blk.error); return; }
  const gs = blk.gs, D = 5 * gs, ax = blk.x + 5 * gs + gs / 2, ay = blk.y + 5 * gs + gs / 2;
  const A = await cast("Test Archer", ax, ay);
  const T = await cast("Test Target", ax, ay - D, 20);
  const R = await cast("Test Brawler", ax + gs, ay - D, 20);
  const R2 = await cast("Test Brawler 2", ax - gs, ay - D, 20);
  const L = await cast("Test Loner", ax - D, ay, 20);
  for (const x of [A, T, R, R2, L]) if (x.error) { fail("2. set-up: the shooting range is cast", x.error); return; }

  // a Core Bow and arrows in the archer's hands (its token's own items, as test-effects.mjs does)
  const bow = await inPage(async ({ A }) => {
    const a = fromUuidSync(A.uuid), pack = game.packs.get("wfrp4e-core.items");
    if (!pack) return { error: "no wfrp4e-core.items pack" };
    const idx = await pack.getIndex({ fields: ["type", "system.weaponGroup.value", "system.ammunitionType.value"] });
    let w = (a.itemTypes?.weapon ?? []).find((x) => x.name === "Bow");
    if (!w) {
      const e = idx.find((i) => i.type === "weapon" && i.name === "Bow") ?? idx.find((i) => i.type === "weapon" && i.system?.weaponGroup?.value === "bow");
      if (!e) return { error: "no Bow in the Core items" };
      const d = (await pack.getDocument(e._id)).toObject(); delete d._id;
      [w] = await a.createEmbeddedDocuments("Item", [d]);
    }
    const ag = w.system?.ammunitionGroup?.value;
    let ammo = (a.itemTypes?.ammunition ?? []).find((x) => x.system?.ammunitionType?.value === ag) ?? null;
    if (!ammo && ag && ag !== "none") {
      const ae = idx.find((i) => i.type === "ammunition" && i.system?.ammunitionType?.value === ag);
      if (!ae) return { error: `no ${ag} ammunition in the Core items` };
      const d = (await pack.getDocument(ae._id)).toObject(); delete d._id; d.system.quantity = { value: 20 };
      [ammo] = await a.createEmbeddedDocuments("Item", [d]);
    }
    await w.update({ "system.equipped.value": true, ...(ammo ? { "system.currentAmmo.value": ammo.id } : {}) });
    return { weapon: w.name, id: w.id, ammo: ammo?.id ?? null, ammoName: ammo?.name ?? null };
  }, { A });
  if (bow.error) { fail("2. set-up: the archer has a bow and arrows", bow.error); return; }
  info(`2. ${A.name} shoots a ${bow.weapon}${bow.ammoName ? ` with ${bow.ammoName}` : ""}`);
  info(`2. its Ranged (Bow) (#118, Core p. 297): ${JSON.stringify(await giveRangedSkill(A.uuid, "bow"))}`);
  const arrows = () => inPage(({ A, bow }) => Number(fromUuidSync(A.uuid).items.get(bow.ammo)?.system?.quantity?.value ?? NaN), { A, bow });

  // what the engine's window sees for a shot (fight.js TEST_RUNS.look): its view of the archer and of who is Engaged
  const look = (on) => ev(`MalusFight.ask("look", ${JSON.stringify({ shooter: A.name, target: on })})`, 15000).catch((e) => ({ error: e.message }));
  const lookLine = (l) => l?.error ? `no look (${l.error})` : `the engine's window: ${l.shooter?.name} ${l.shooter?.active} token(s) on its canvas`
    + `${l.shooter?.attacked ? ", defending an attack" : ""}${l.shooter?.statuses?.length ? ` [${l.shooter.statuses.join(", ")}]` : ""}, ${l.shooter?.yards ?? "?"} yd away;`
    + ` Engaged ${(l.engaged ?? []).join(", ") || "nobody"}; in the melee ${(l.others ?? []).join(", ") || "nobody"}; near: `
    + (l.near ?? []).map((o) => `${o.name} gap ${o.gap}${o.reach ? "" : " OUT OF REACH"}${o.gone ? " GONE" : ""}${o.down ? " DOWN" : ""} ${o.wounds} W at ${o.x},${o.y}`).join("; ")
    + `; Round ${l.round}, record ${JSON.stringify(l.record)}`;
  // the engine's window sees the range as it was put: the loner and the target 10 yards off (Short Range), the brawlers
  // beside the target (30 s at most)
  const short = (y) => Number.isFinite(y) && y >= 9 && y <= 11;
  let seenL = null, seenT = null;
  for (let i = 0; i < 30; i++) {
    seenL = await look(L.name);
    seenT = await look(T.name);
    const near = (n) => (seenT.near ?? []).some((o) => o.name === n && o.gap === 0 && o.reach);
    if (short(seenL.shooter?.yards) && short(seenT.shooter?.yards) && near(R.name) && near(R2.name)) break;
    await sleep(1000);
  }
  info(`2. set-up, the loner: ${lookLine(seenL)}`);
  info(`2. set-up, the target: ${lookLine(seenT)}`);
  const ok = short(seenL.shooter?.yards) && short(seenT.shooter?.yards) && [R.name, R2.name].every((n) => (seenT.near ?? []).some((o) => o.name === n && o.gap === 0 && o.reach));
  check(ok, `2. set-up: the engine's window sees ${L.name} and ${T.name} 10 yards from ${A.name}, and ${R.name} and ${R2.name} beside ${T.name}`,
    { loner: seenL.shooter?.yards, target: seenT.shooter?.yards, near: (seenT.near ?? []).filter((o) => /^Test /.test(o.name)) });
  if (!ok) return;

  // the Engaged record of this fight: only the target and the two brawlers (a melee attack between them this Round)
  const rec = await inPage(async ({ T, R, R2, L, A }) => {
    const hub = window.__ft.hub(), tk = (x) => hub.tokens.get(x.id);
    const c = game.combats.find((x) => x.getFlag("world", "fightTest"));
    await c.unsetFlag("world", "malusEngaged");
    await MalusNPC.noteMelee(tk(T), tk(R), null, c);
    await MalusNPC.noteMelee(tk(T), tk(R2), null, c);
    await window.__ft.sleep(400);
    return { t: MalusNPC.engagedWith(tk(T)).map((o) => o.name).sort(), l: MalusNPC.engagedWith(tk(L)).map((o) => o.name), a: MalusNPC.engagedWith(tk(A)).map((o) => o.name) };
  }, { T, R, R2, L, A });
  check(rec.t.join() === [R.name, R2.name].sort().join() && !rec.l.length && !rec.a.length, `2. set-up: ${T.name} is Engaged with ${R.name} and ${R2.name}, the loner and the archer with nobody`, rec);
  if (rec.t.length !== 2) return;

  // the archer's Advantage back to 0 before a shot (+10 a point would move its target), and a moment for the engine's
  // window to have it
  const fresh = () => inPage(async (u) => {
    const a = fromUuidSync(u), was = Number(a?.system?.status?.advantage?.value ?? 0);
    if (was) { await a.setAdvantage(0); await window.__ft.sleep(1000); }
    return was;
  }, A.uuid);
  const card = (aid) => inPage((aid) => {
    const t = game.messages.get(aid)?.system?.test;
    if (!t) return null;
    return { roll: t.result?.roll, target: Number(t.result?.target), outcome: t.result?.outcome, sl: Number(t.result?.SL ?? 0),
      engaged: t.preData?.options?.engagedModifier ?? null, group: t.preData?.options?.malusGroup ?? null,
      band: t.preData?.options?.rangeBand ?? null, mod: Number(t.preData?.testModifier ?? 0),
      mods: String(t.result?.breakdown?.modifiersBreakdown ?? "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 300),
      at: (t.context?.targets ?? []).map((sp) => game.scenes.get(sp.scene)?.tokens?.get(sp.token)?.name ?? null) };
  }, aid);
  const wounds = () => inPage((us) => us.map((u) => window.__ft.W(fromUuidSync(u))), [T.uuid, R.uuid, R2.uuid, L.uuid]);
  const shoot = async (on, roll, extra = "", label = "") => {
    const was = await fresh();
    if (label) info(`${label}. before the shot${was ? ` (${A.name}'s ${was} Advantage taken back first)` : ""}: ${lookLine(await look(on))}`);
    const { at, t0 } = await npcLine(`> Attack: ${A.name} on ${on}, ${bow.weapon}${extra}`, [{ roll, hitloc: 50 }]);
    const c = at?.messageId ? await card(at.messageId) : null;
    if (label && c) info(`${label}. the card: target ${c.target}, range band ${c.band ?? "none"}, modifier ${c.mod}, engaged ${c.engaged ?? "none"}; ${c.mods || "(no modifier list)"}`);
    return { at, t0, c };
  };
  // a roll with no double (no Critical or Fumble) and no units 0 (an arrow's Impale makes a hit on one a Critical)
  const plain = (n) => { n = Math.max(6, Math.min(95, Math.round(n))); while (n % 11 === 0 || n % 10 === 0) n += n < 95 ? 1 : -1; return n; };
  // who is in the melee round the target, and why one might not be (for the INFO lines)
  const melee = () => inPage(({ T, R, R2 }) => {
    const hub = window.__ft.hub(), c = game.combats.find((x) => x.getFlag("world", "fightTest"));
    const one = (x) => { const td = hub.tokens.get(x.id), a = td?.actor, cb = c?.combatants.find((k) => k.tokenId === x.id);
      return `${x.name} ${window.__ft.W(a)} Wounds${a?.statuses?.size ? ` [${[...a.statuses].join(", ")}]` : ""}${cb?.isDefeated ? ", defeated" : ""}${MalusNPC.stateOf(td)?.gone ? ", gone" : ""}`; };
    const mid = (x) => { const td = hub.tokens.get(x.id), s = hub.grid?.size ?? 100; return [td.x + (td.width * s) / 2, td.y + (td.height * s) / 2]; };
    const cross = ([ax, ay], [bx, by], [cx, cy, dx, dy]) => { const d = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx); if (!d) return false;
      const t = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / d, u = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / d; return t >= 0 && t <= 1 && u >= 0 && u <= 1; };
    const walls = [R, R2].map((x) => { const ws = hub.walls.filter((w) => w.move && cross(mid(T), mid(x), w.c));
      return `${x.name}: ${ws.length ? ws.map((w) => `${w.id}${w.door ? ` door ${["closed", "open", "locked"][w.ds] ?? w.ds}` : ""}`).join(", ") : "none"}`; }).join("; ");
    return { with: MalusNPC.engagedWith(hub.tokens.get(T.id)).map((o) => o.name).sort(), round: c?.round, record: c?.getFlag("world", "malusEngaged") ?? {}, who: [T, R, R2].map(one), walls };
  }, { T, R, R2 });

  // 2a. the loner: no -20
  let s = await shoot(L.name, 7, "", "2a");
  if (!s.c) { fail("2a. the shot at the loner was rolled", s.at); return; }
  let r = await told(s.at.messageId, s.t0);
  say("2a", r);
  const tL = s.c.target;
  check(!s.c.engaged, `2a. a shot at a target in no melee has no -20 (target ${tL})`, s.c);

  // 2b. the target in a melee: -20, kept where the system reads it
  let w0 = await wounds();
  s = await shoot(T.name, 7, "", "2b");
  if (!s.c) { fail("2b. the shot into the melee was rolled", s.at); return; }
  r = await told(s.at.messageId, s.t0);
  say("2b", r);
  // the rolls below are chosen from what the shot should have (the loner's target less 20), not from what 2b had
  const t20 = tL - 20;
  check(s.c.engaged === -20 && s.c.target === t20, `2b. a shot at ${T.name}, Engaged with two others: -20 (${s.c.target} against the loner's ${tL})`, s.c);
  let w1 = await wounds();
  check(w1[1] === w0[1] && w1[2] === w0[2], "2b. a hit on the one aimed at touches nobody else", { before: w0, after: w1 });

  // 2c. a miss the -20 alone made: it hits one of the two, at random, unopposed, with no second arrow
  const stray = plain(t20 + 10);
  if (!(stray > t20 && stray <= t20 + 20 && stray < 96)) { fail("2c. set-up: a roll that misses only by the -20", { t20, stray }); }
  else {
    const n0 = await arrows();
    w0 = await wounds();
    s = await shoot(T.name, stray, "", "2c");
    r = await told(null, s.t0, { want: /Shooting into Melee \(Core p\. 162/ });
    say("2c", r);
    check(s.c?.outcome === "failure", `2c. ${stray} against ${t20} missed ${T.name}`, s.c);
    check(r.line?.includes(`the shot was at ${T.name}, ${stray} against ${t20} with the -20 for a target in a melee, a miss; without it ${stray} against ${t20 + 20}, so it hit one of those Engaged with ${T.name} instead (picked at random, 1d2: `),
      "2c. the line says the -20 made it miss, and that the hit was rolled at random of the two", r.line);
    const who = [R.name, R2.name].find((n) => r.line?.includes(`shot at ${n} (`)) ?? null;   // "Test Brawler (" is not "Test Brawler 2 ("
    check(!!who && r.line.includes(`${who} did not defend (a stray shot: it was not aimed at them)`), "2c. the stray shot hits one of those Engaged with the target, unopposed", r.line);
    w1 = await wounds();
    check(w1[0] === w0[0], `2c. ${T.name} is untouched`, { before: w0, after: w1 });
    info(`2c. Wounds of ${R.name}, ${R2.name}: ${w0[1]}, ${w0[2]} -> ${w1[1]}, ${w1[2]}`);
    const m1 = await melee();
    info(`2c. after the stray hit: ${m1.who.join("; ")}; ${T.name} is Engaged with ${m1.with.join(", ") || "nobody"}; walls across: ${m1.walls}`);
    info(`2c. after the stray hit, ${lookLine(await look(T.name))}`);
    const n1 = await arrows();
    check(n0 - n1 === 1, "2c. one arrow spent for the shot and its stray hit together", { before: n0, after: n1 });
    const adv = await inPage((u) => Number(fromUuidSync(u).system.status.advantage.value ?? 0), A.uuid);
    check(adv === 0, `2c. ${A.name} gains no Advantage by a stray shot`, adv);
  }

  // 2d. a miss either way: no stray
  const wide = plain(t20 + 30);
  if (wide <= t20 + 20) info(`2d. no roll misses the unpenalised ${t20 + 20} under 96: left out`);
  else {
    w0 = await wounds();
    s = await shoot(T.name, wide, "", "2d");
    r = await told(null, s.t0);
    say("2d", r);
    await sleep(4000);
    const all = await lines(s.t0);
    check(r.line && !all.some((l) => /Shooting into Melee/.test(l)), `2d. ${wide} would miss without the -20 too: no stray hit`, all);
    w1 = await wounds();
    check(JSON.stringify(w1) === JSON.stringify(w0), "2d. and nobody's Wounds changed", { before: w0, after: w1 });
  }

  // 2e. the group: no -20, +20 for three, whom it is at rolled first; a hit only the +20 made is at +0 SL.
  // The three on their feet again first, and their melee noted again (a stray hit in 2c may have felled one).
  for (const x of [T, R, R2]) await revive(x.uuid);
  await inPage(async ({ T, R, R2 }) => {
    const hub = window.__ft.hub(), tk = (x) => hub.tokens.get(x.id), c = game.combats.find((x) => x.getFlag("world", "fightTest"));
    await MalusNPC.noteMelee(tk(T), tk(R), null, c);
    await MalusNPC.noteMelee(tk(T), tk(R2), null, c);
    await window.__ft.sleep(400);
    return true;
  }, { T, R, R2 });
  const m2 = await melee();
  info(`2e. before the group shot: ${m2.who.join("; ")}; ${T.name} is Engaged with ${m2.with.join(", ") || "nobody"} (Round ${m2.round}); walls across: ${m2.walls}`);
  if (m2.with.length !== 2) { fail(`2e. set-up: ${T.name} is Engaged with ${R.name} and ${R2.name} again`, m2); return; }
  const grpRoll = plain(tL + 10);
  w0 = await wounds();
  s = await shoot(T.name, grpRoll, ", group", "2e");
  if (!s.c) { fail("2e. the group shot was rolled", s.at); return; }
  r = s.c.outcome === "success" ? await told(s.at.messageId, s.t0) : await told(null, s.t0);
  say("2e", r);
  const g = s.c.group;
  check(!s.c.engaged && g?.n === 3 && g?.bonus === 20 && s.c.target === tL + 20, `2e. no -20, +20 for a group of 3 (target ${s.c.target}, the loner's ${tL})`, s.c);
  check(!!g && [T.name, R.name, R2.name].includes(g.pick) && s.c.at[0] === g.pick && /^1d3: [123]$/.test(String(g.die)), `2e. the shot is at the one the 1d3 picked (${g?.pick}, ${g?.die})`, s.c);
  check(r.line?.includes("Shooting into a Group (Core p. 162): the shooter did not care whom it hit, so no -20; +20 for a group of 3"), "2e. the line says so", r.line);
  if (s.c.outcome === "success" && s.c.sl > 0) check(r.line?.includes("Only the group bonus made it hit, so it is a hit at +0 SL"), `2e. ${grpRoll} hit only by the +20: +0 SL, ${s.c.sl} less damage`, r.line);
  w1 = await wounds();
  const hitIdx = [T.name, R.name, R2.name].indexOf(g?.pick);
  check(s.c.outcome !== "success" || w1.every((x, i) => (i === hitIdx ? x <= w0[i] : x === w0[i])), `2e. only ${g?.pick} can lose Wounds`, { before: w0, after: w1 });
  const lost = w0[hitIdx] - w1[hitIdx], m = /: (\d+) damage, (\d+) after armour and Toughness/.exec(r.line ?? "");
  if (m && hitIdx >= 0) check(lost === Math.min(w0[hitIdx], Number(m[2])), `2e. ${g.pick} lost what the line says (${lost} Wounds)`, { line: r.line, lost });

  // 2f. a roll from the sheet (the panel's wrapper of setupWeapon, in this window): its -20 too
  await fresh();
  const t0 = Date.now() - 500;
  const sh = await inPage(async ({ A, T, bow }) => {
    const a = fromUuidSync(A.uuid), td = window.__ft.hub().tokens.get(T.id);
    const t = await a.setupWeapon(a.items.get(bow.id), { skipDialog: true, targets: [td.object ?? { actor: td.actor, document: td, id: td.id, name: td.name }], fields: { rollMode: "publicroll" } });
    const mod = t?.preData?.options?.engagedModifier ?? null;
    t.preData.roll = 7;
    t.preData.hitloc = 50;
    await t.roll();
    return { aid: t.message?.id ?? t.context?.messageId, mod, target: t.result?.target };
  }, { A, T, bow });
  check(sh.mod === -20 && Number(sh.target) === t20, `2f. a roll from the sheet at ${T.name} gets the -20 before it is rolled (target ${sh.target})`, sh);
  r = await told(sh.aid, t0);
  say("2f", r);
}

await ev(`MalusFight.ask("quiet", true)`, 15000);
try {
  try { await deathblows(); } catch (e) { fail("1. the Deathblow checks ran to their end", e?.message ?? String(e)); }
  try { await shooting(); } catch (e) { fail("2. the Shooting into Melee checks ran to their end", e?.message ?? String(e)); }
} finally {   // the engine talks to the DM again, and no set dice are left for a roll in play
  await ev(`MalusFight.ask("quiet", false).then(() => MalusFight.ask("force", [])).then(() => MalusFight.forceHere([]))`, 15000)
    .catch(() => info("WARNING: the engine may still be quiet or hold set dice: reload its window (F5)"));
}

// ---------- 3. back to the start ----------
await backToStart(prevScene, { keep: KEEP });
if (!KEEP) {
  const left = await inPage(() => window.__ft.hub()?.tokens.filter((t) => /^Test (Victim|Wounded|Archer|Target|Brawler|Loner)/.test(t.name)).map((t) => t.name) ?? []);
  check(!left.length, "3. the reset took the cast tokens away", left);
}
const now = await campaign();
const moved = before.filter((b) => { const n = now.find((x) => x.id === b.id); return !n || n.wounds !== b.wounds || n.adv !== b.adv || n.items !== b.items; });
check(!moved.length, "3. the campaign's PCs are untouched (Wounds, Advantage, items as before)", moved.map((b) => b.name));
finish();
