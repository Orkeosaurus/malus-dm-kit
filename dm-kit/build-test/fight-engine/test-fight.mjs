// Fights by code (issue #32, brief project-files/briefs/fights-by-code.md, "How to check it worked", checks 2, 3, 4
// and 6; check 1 is probe.mjs beside this file, check 5 is play-fight.mjs): the real test in Foundry, for the PC step.
// Run from the clone's top folder with no player in the game, after the push is in and every GM window reloaded (F5):
//   node dm-kit/build-test/fight-engine/test-fight.mjs           the scripted fight, then the sandbox reset
//   node dm-kit/build-test/fight-engine/test-fight.mjs --keep    the same, without the reset at the end
// Needs: Foundry up with the Malus world and the test sandbox, Malus Narrator active, the hidden Claude login (Edge, CDP
// 9333), the Scene Maker macro. The engine runs in the table GM's window (Dustin's Gamemaster login) when that is open,
// else in the hidden Claude login; this test reaches it either way (MalusFight.ask) and sets it quiet, so its result
// lines stay in Foundry for these checks and no DM turn is spent.
// What it does, in the sandbox only: brings the table to the sandbox hub, puts a Core "Human" there as "Test Bandit"
// (the Scene Maker's cast, the DM's own route), starts a fight between it and one sandbox copy, and plays six attacks
// with the dice set (a test's preData.roll, the system's own way of re-rolling a card): a PC hit, a PC miss, the
// Bandit's hit on the PC defended by Dodge rolled as from the sheet, one defended by a Melee skill through the Defend
// button's call, a PC Critical, and hits until the Bandit is at 0 Wounds. After each: Wounds changed exactly once and
// by what the system's opposed card says, Advantage moved by the rules, the engine's line matches the sheet. Then it
// presses Apply Damage on a card the engine applied (the 2026-11-20 double damage) and checks nothing changes. Last
// the sandbox reset (Sandbox setup, reset) and a look at the campaign's PCs: Wounds as before.
// Prints PASS / FAIL / INFO lines and exits 1 if any check failed.
import { F, FOE, sleep, fail, info, check, finish, ev, inPage, ready, campaign, setupFight, backToStart } from "./fight-lib.mjs";

const KEEP = process.argv.includes("--keep");
const { prevScene } = await ready();
const before = await campaign();
const setup = await setupFight();
if (setup.error) { fail("set-up", setup.error); await backToStart(prevScene, { keep: true }); finish(); }
info(`the fight: ${setup.pc.token} (${setup.pc.weaponName}) against ${setup.foe.name}, on ${setup.hub}`);

// the targets the rolls are set against, read live (skill + Advantage; Foundry may add more, the cases allow for it)
const targets = () => inPage(({ pc, foe }) => {
  const C = game.actors.get(pc.id), B = fromUuidSync(foe.uuid), w = C.items.get(pc.weapon);
  const best = (a) => Math.max(0, ...MalusFight.defenceOptions(a).map((o) => Number(o.target) || 0));
  const bw = (B.itemTypes?.weapon ?? []).find((x) => x.system?.isMelee && x.system?.isEquipped) ?? (B.itemTypes?.weapon ?? [])[0];
  const adv = (a) => 10 * Number(a.system?.status?.advantage?.value ?? 0);
  return { pcAttack: Number(w.system?.skillToUse?.system?.total?.value ?? C.system.characteristics.ws.value) + adv(C),
    pcDodge: Number((C.itemTypes.skill ?? []).find((x) => x.name === "Dodge")?.system?.total?.value ?? C.system.characteristics.ag.value) + adv(C),
    pcMelee: Number(w.system?.skillToUse?.system?.total?.value ?? C.system.characteristics.ws.value) + adv(C),
    foeAttack: Number(bw?.system?.skillToUse?.system?.total?.value ?? B.system.characteristics.ws.value) + adv(B),
    foeDefence: best(B) + adv(B) };
}, setup);
// a roll that is not a double (a double is a Critical or a Fumble) and is not 01-05 or 96-00 unless asked for
const plain = (n) => { n = Math.max(6, Math.min(95, Math.round(n))); return n % 11 === 0 ? (n < 95 ? n + 1 : n - 1) : n; };
const hitRoll = (t) => plain(t - 12);         // a success by a little
const missRoll = (t) => plain(t + 8);         // a failure by a little
const lowDouble = (t) => [88, 77, 66, 55, 44, 33, 22, 11].find((d) => d <= t - 2) ?? 11;

const fresh = (who = [setup.pc.uuid, setup.foe.uuid]) => inPage(async ({ who, foe }) => {
  for (const u of who) { const a = fromUuidSync(u); await a.setAdvantage?.(0); }
  const B = fromUuidSync(foe.uuid);
  if (B.hasCondition?.("prone")) await B.removeCondition("prone");
  await B.update({ "system.status.wounds.value": B.system.status.wounds.max });
  await window.__ft.sleep(400);
  window.__ft.track(who);
  return who.map((u) => window.__ft.snap(u));
}, { who, foe: setup.foe });
const snapBoth = () => inPage(({ a, b }) => [window.__ft.snap(a), window.__ft.snap(b)], { a: setup.pc.uuid, b: setup.foe.uuid });
const lines = async (t0) => ((await ev(`MalusFight.ask("state")`, 15000)).lines ?? []).filter((l) => l.at >= t0).map((l) => l.text);

// wait until the engine has told this attack (its line), pressing "take it now" for a held PC hit
async function settled(aid, t0, { take = false } = {}) {
  const end = Date.now() + 60000;
  let h = null, pressed = false;
  while (Date.now() < end) {
    await sleep(1000);
    h = await inPage((aid) => window.__ft.handlerFor(aid), aid);
    if (h?.state === "pending" && take && !pressed && h.results) { pressed = true; await sleep(1500); await ev(`MalusFight.choose(${JSON.stringify(h.id)}, "take")`); }
    if (h && ["applied", "miss"].includes(h.state)) {
      await sleep(1500);
      const ls = await lines(t0);
      if (ls.length) return { h: await inPage((aid) => window.__ft.handlerFor(aid), aid), line: ls.at(-1), lines: ls };
    }
  }
  return { h, line: null, lines: await lines(t0) };
}

// the checks after one attack: Wounds once and by the card, Advantage by the rules, the line as the sheet
function after(label, { atk, def, b4, now, r, opposed = true }) {
  const [A0, D0] = b4, [A1, D1] = now;
  check(r.line, `${label}: the engine told it`, r.lines);
  if (!r.line) return;
  check(r.h.results === 1, `${label}: one result for the attack`, r.h.results);
  const hit = r.h.winner === "attacker" && /\bHit\b/.test(r.line);
  const lost = F.parseApplied(r.h.confirmation).lost;
  if (hit) {
    // a Critical Wound put on the sheet may cost Wounds of its own (its table entry): one more change for each
    const crits = Math.max(0, D1.crits - D0.crits);
    check(crits ? D1.changes >= 1 && D1.changes <= 1 + crits : D1.changes === 1, `${label}: ${D1.name}'s Wounds changed exactly once${crits ? `, and once for each of ${crits} Critical Wound(s)` : ""}`, D1.changes);
    const diff = D0.wounds - D1.wounds, card = lost === null ? null : Math.min(lost, D0.wounds);
    check(card === null || (crits ? diff >= card : diff === card), `${label}: by what the card shows (${lost} Wounds)`, { before: D0.wounds, after: D1.wounds, card: r.h.confirmation });
    check(r.line.includes(`${D1.name} Wounds ${D0.wounds} -> ${D1.wounds}`), `${label}: the line has the sheet's Wounds`, r.line);
  } else {
    check(D1.changes === 0 && A1.changes === 0, `${label}: no Wounds changed on a miss`, { atk: A1.changes, def: D1.changes });
  }
  // Advantage from 0 each (fresh()): the winner of an opposed test +1, the loser 0; an unopposed hit that wounds +1
  const moves = F.advantageMoves({ opposed, winner: r.h.winner, wounded: hit && D0.wounds > D1.wounds });
  const want = { attacker: 0, defender: 0 };
  for (const m of moves) want[m.who] = m.op === "add" ? m.n : 0;
  if (D1.wounds === 0 || D1.crits > D0.crits) want.defender = 0;
  const gotA = A1.adv, gotD = D1.adv;
  check(gotA === want.attacker && gotD === want.defender, `${label}: Advantage ${atk} ${want.attacker}, ${def} ${want.defender}`, { [atk]: gotA, [def]: gotD });
  check(r.line.includes(`Advantage: ${A1.name} has ${gotA}, ${D1.name} ${gotD}`), `${label}: the line has the sheet's Advantage`, r.line);
  check(/Round \d+\./.test(r.line), `${label}: the line carries the tracker's round`, r.line);
  info(`${label}: ${r.line.replace(F.TAG, "").trim()}`);
}

async function pcAttack(label, roll, defRoll, { hitloc = 50 } = {}) {
  const b4 = await fresh();
  await ev(`MalusFight.ask("force", ${JSON.stringify([{ roll: defRoll }])})`, 15000);
  const t0 = Date.now() - 500;
  const a = await inPage(async ({ pc, foe, roll, hitloc }) => {
    const C = game.actors.get(pc.id), w = C.items.get(pc.weapon);
    const prep = await MalusFight.prepare(C, w, foe.name, { button: true });
    if (prep.why) return { error: prep.why };
    const t = await C.setupWeapon(w, { skipDialog: true, targets: prep.targets, fields: { modifier: prep.modifier ?? 0, rollMode: "publicroll" } });
    t.preData.roll = roll;
    t.preData.hitloc = hitloc;
    await t.roll();
    return { aid: t.message?.id ?? t.context?.messageId, roll: t.result?.roll, target: t.result?.target, sl: t.result?.SL, critical: !!t.result?.critical };
  }, { pc: setup.pc, foe: setup.foe, roll, hitloc });
  if (a.error || !a.aid) { fail(`${label}: the attack was rolled`, a); return null; }
  const r = await settled(a.aid, t0);
  const now = await snapBoth();
  after(label, { atk: setup.pc.token, def: setup.foe.name, b4, now, r });
  return { a, r, b4, now };
}

async function foeAttack(label, roll, defend) {
  const b4 = await fresh();
  await ev(`MalusFight.ask("force", ${JSON.stringify([{ roll, hitloc: 50 }])})`, 15000);
  const t0 = Date.now() - 500;
  const at = await ev(`MalusFight.ask("attack", ${JSON.stringify({ line: `> Attack: ${setup.foe.name} on ${setup.pc.token}`, mode: "tutorial" })})`, 30000);
  if (!at?.ok || !at.messageId) { fail(`${label}: the Bandit's attack was rolled from its line`, { at, lines: await lines(t0) }); return null; }
  // the PC's player defends: from the sheet (a plain test of the skill: the system takes it as the defence), or the button's call
  let h = null;
  for (let i = 0; i < 20 && !(h = await inPage((aid) => window.__ft.handlerFor(aid), at.messageId)); i++) await sleep(500);
  if (!h) { fail(`${label}: the attack card is there`); return null; }
  const d = await inPage(async ({ pc, hid, defend }) => {
    const C = game.actors.get(pc.id);
    for (let i = 0; i < 30 && C.flags?.oppose?.opposeMessageId !== hid; i++) await window.__ft.sleep(200);
    let t;
    if (defend.how === "sheet") {
      t = await C.setupSkill("Dodge", { skipDialog: true });
      t.preData.roll = defend.roll;
      await t.roll();
    } else {
      MalusFight.forceHere([{ roll: defend.roll }]);
      t = await MalusFight.defend(C, pc.weapon, hid);
    }
    return { roll: t?.result?.roll, target: t?.result?.target, sl: t?.result?.SL, flagWas: hid };
  }, { pc: setup.pc, hid: h.id, defend });
  const r = await settled(at.messageId, t0, { take: true });
  const [P, B] = await snapBoth();
  after(label, { atk: setup.foe.name, def: setup.pc.token, b4: [b4[1], b4[0]], now: [B, P], r });
  return { d, r };
}

// ---------- 2. the scripted fight ----------
let hit = null, dodge = null;
async function fight() {
let T = await targets();
info(`targets: ${JSON.stringify(T)}`);
hit = await pcAttack("2a. a PC hit", hitRoll(T.pcAttack), missRoll(T.foeDefence));
if (hit?.r?.h?.winner !== "attacker") info("2a. the dice gave no hit (Foundry added a modifier the test did not know): see the line above");
await pcAttack("2b. a PC miss", missRoll(T.pcAttack), hitRoll(T.foeDefence));
T = await targets();
dodge = await foeAttack("2c. the Bandit hits the PC, Dodge rolled from the sheet", hitRoll(T.foeAttack), { how: "sheet", roll: missRoll(T.pcDodge) });
await foeAttack("2d. the Bandit hits the PC, a Melee defence through the Defend button's call", hitRoll(T.foeAttack), { how: "button", roll: missRoll(T.pcMelee) });
T = await targets();
const crit = await pcAttack("2e. a PC Critical", lowDouble(T.pcAttack), missRoll(T.foeDefence));
if (crit?.r?.line) {
  check(crit.a.critical, "2e. the roll was a Critical", crit.a);
  check(crit.now[1].crits >= crit.b4[1].crits + 1 || /deflect/i.test(crit.r.line), "2e. the Critical Wound is on the Bandit's sheet", { before: crit.b4[1].crits, after: crit.now[1].crits });
  check(/Critical Wound to .+, rolled \d+/.test(crit.r.line), "2e. the line names the Critical Wound and its roll", crit.r.line);
}

// to 0 Wounds: the best roll there is, against a failed defence, until the Bandit is down (at most five swings)
{
  const b4 = await fresh();
  let last = null;
  for (let i = 0; i < 5; i++) {
    T = await targets();
    await ev(`MalusFight.ask("force", ${JSON.stringify([{ roll: 94 }])})`, 15000);
    const t0 = Date.now() - 500;
    const a = await inPage(async ({ pc, foe }) => {
      const C = game.actors.get(pc.id), w = C.items.get(pc.weapon);
      await C.setAdvantage?.(0);
      const prep = await MalusFight.prepare(C, w, foe.name, { button: true });
      const t = await C.setupWeapon(w, { skipDialog: true, targets: prep.targets, fields: { rollMode: "publicroll" } });
      t.preData.roll = 4;
      t.preData.hitloc = 50;
      await t.roll();
      return { aid: t.message?.id ?? t.context?.messageId };
    }, { pc: setup.pc, foe: setup.foe });
    last = await settled(a.aid, t0);
    const [, B] = await snapBoth();
    if (B.wounds === 0) break;
  }
  const [, B] = await snapBoth();
  check(B.wounds === 0, "2f. the Bandit went to 0 Wounds", B);
  check(B.prone, "2f. at 0 Wounds it is Prone (Core p. 172)", B);
  const down = await inPage((foe) => game.combats.active?.combatants.find((c) => c.tokenId === foe.token)?.isDefeated ?? null, setup.foe);
  check(down === true, "2f. and marked defeated on the tracker", down);
  check(last?.line && /0 Wounds: Prone, and marked defeated/.test(last.line), "2f. the line says so", last?.line);
  info(`2f. ${String(last?.line ?? "").replace(F.TAG, "").trim()}`);
  hit = hit?.r?.h?.winner === "attacker" ? hit : null;
  if (!hit && last?.h?.winner === "attacker") hit = { r: last };
}

// ---------- 2g, 2h. a Critical Wound that rolls its own test as it lands (PC step 2026-11-23: Broken Nose on a PC
// hung the engine, its Endurance dialog open in the Gamemaster window). Broken Nose, put on by the engine's own call.
const BROKEN_NOSE = "Compendium.wfrp4e-core.items.fIjnRUF4xplU2mhP";   // Head Critical Wounds (Up In Arms) 51-55
{
  await fresh();
  const t0 = Date.now();
  const n = await ev(`MalusFight.ask("crit", ${JSON.stringify({ actorUuid: setup.foe.uuid, itemUuid: BROKEN_NOSE })})`, 20000).catch((e) => ({ error: e.message }));
  const ms = Date.now() - t0;
  check(n?.landed === true && n?.autoRolled === true, "2g. an NPC's Critical Wound with its own test lands, its test rolled by code", n);
  check(ms < 8000, "2g. and the engine did not wait on it", ms);
  const has = await inPage((foe) => (fromUuidSync(foe.uuid)?.items ?? []).some((i) => i.type === "critical" && /broken nose/i.test(i.name)), setup.foe);
  check(has, "2g. the Critical Wound is on its sheet", has);
  const t1 = Date.now();
  const p = await ev(`MalusFight.ask("crit", ${JSON.stringify({ actorUuid: setup.pc.uuid, itemUuid: BROKEN_NOSE })})`, 20000).catch((e) => ({ error: e.message }));
  const ms2 = Date.now() - t1;
  check(ms2 < 10000 && !p?.error && !p?.autoRolled, "2h. a PC's Critical Wound with its own test: the engine answers at once and never rolls the test itself (Rule Zero)", { ...p, ms: ms2 });
  info(`2h. ${p?.waits ? `its test waits in ${p.waits}` : p?.landed ? "it landed (someone rolled the test)" : JSON.stringify(p)}`);
  const closed = await ev(`MalusFight.ask("closeTests", ${JSON.stringify({ actorUuid: setup.pc.uuid })})`, 15000).catch(() => 0);
  info(`2h. test dialogs closed in the engine's window: ${closed} (a player's window closes its own; the sandbox reset takes the wound off)`);
}

// ---------- 3. the double damage of 2026-11-20: Apply Damage pressed on a card the engine applied ----------
const card = hit?.r?.h?.result ?? dodge?.r?.h?.result;
if (!card) fail("3. there is an applied card to press Apply Damage on");
else {
  const r3 = await inPage(async (id) => {
    const m = game.messages.get(id), ot = m.system.opposedTest, def = ot.defenderTest.actor;
    const w0 = window.__ft.W(def);
    const ways = {};
    try { await m.system.constructor.onApplyDamage.call(m.system, new Event("click")); ways.button = "pressed"; } catch (e) { ways.button = "error: " + e.message; }
    // whole answers: the note comes after the applied card's own text, which runs long (PC step 2026-11-23: a cut at 160
    // and 300 characters hid it)
    try { ways.direct = String(await def.applyDamage(ot.result.damage.value, { opposedTest: ot })); } catch (e) { ways.direct = "error: " + e.message; }
    try { ways.menu = String(await def.applyDamage(null, { opposedTest: ot, damageType: game.wfrp4e.config.DAMAGE_TYPE.NORMAL })); } catch (e) { ways.menu = "error: " + e.message; }
    await window.__ft.sleep(1000);   // the button's card update is not awaited by the system
    return { before: w0, after: window.__ft.W(def), ways, card: String(game.messages.get(id).system.opposedTestData.opposeResult.confirmation ?? "") };
  }, card);
  check(r3.before === r3.after, "3. Apply Damage (the card's button, the call, the right-click route) changed no Wounds", r3);
  const tail = (t) => (t.length > 400 ? `... ${t.slice(-400)}` : t);
  check(/Applied once, by the DM Helper/.test(r3.ways.direct) && /Applied once, by the DM Helper/.test(r3.ways.menu), "3. the system was told why",
    { direct: tail(r3.ways.direct), menu: tail(r3.ways.menu) });
  check(/Applied once, by the DM Helper/.test(r3.card) && /Damage Applied/i.test(r3.card), "3. the card says it was applied once, and keeps what was applied", tail(r3.card));
}

// ---------- 4. the defence rolled from the sheet resolved once (2c) ----------
if (dodge?.r?.h) {
  check(dodge.r.h.results === 1, "4. a Dodge rolled from the sheet made one result, no second resolve", dodge.r.h.results);
  check(dodge.r.lines.length === 1, "4. and one line for it", dodge.r.lines);
}

}
await ev(`MalusFight.ask("quiet", true)`, 15000);
try { await fight(); } catch (e) { fail("the scripted fight ran to its end", e?.message ?? String(e)); }
finally {   // the engine talks to the DM again, and no set dice are left for a roll in play
  await ev(`MalusFight.ask("quiet", false).then(() => MalusFight.ask("force", [])).then(() => MalusFight.forceHere([]))`, 15000)
    .catch(() => info("WARNING: the engine may still be quiet or hold set dice: reload its window (F5)"));
}

// ---------- 6. back to the start ----------
await backToStart(prevScene, { keep: KEEP });
const now = await campaign();
const moved = before.filter((b) => { const n = now.find((x) => x.id === b.id); return !n || n.wounds !== b.wounds || n.adv !== b.adv || n.items !== b.items; });
check(!moved.length, "6. the campaign's PCs are untouched (Wounds, Advantage, items as before)", moved.map((b) => b.name));
finish();
