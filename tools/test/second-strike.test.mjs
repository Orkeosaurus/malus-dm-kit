// A player character's second blow in one turn (second practice night, 2026-12-30; brief project-files/briefs/second-night-slips.md):
//   #195  Dual Wielder: the turn was passed on right after a plain first hit, so the second strike came on a foe's turn. It
//         stays with the player until the strike is made or their turn is ended, and the DM hears that it is still to come.
//   #200  a second attack that no rule gives was fought in full. It is stopped before its dice now (Dustin, 2026-12-31).
import { test } from "node:test";
import assert from "node:assert/strict";
import { F, W, actor, said, world } from "./small-fight.mjs";

const MOD = "malus-narrator";
// a turn with Brakka (a player's), an Orc and a Wolf; told: what the bridge does with a routine blow
function yard({ dice = [20, 94], brakka = {}, told = true, order = ["Brakka", "Orc", "Wolf"] } = {}) {
  const a = { Brakka: actor("Brakka", { type: "character", owner: "p1", weapon: "Axe", offhand: "Dagger", talents: ["Dual Wielder"], ...brakka }), Orc: actor("Orc", { wounds: 30 }), Wolf: actor("Wolf", { wounds: 30 }) };
  world(order.map((n) => a[n]), { at: { Brakka: [0, 0], Orc: [1, 0], Wolf: [0, 1] }, foes: ["Orc", "Wolf"], dice });
  W.game.users.push({ id: "p1", name: "p1", isGM: false, active: true, targets: new Set() });
  globalThis.MalusHands = { turnOver: () => true };
  // (quiet keeps the lines here and asks no bridge; the bridge's answer to a routine blow is what moves the tracker on)
  globalThis.MalusFight.quiet = false;
  globalThis.fetch = async (url, o) => ({ json: async () => { const b = o?.body ? JSON.parse(o.body) : {}; return b.blow ? { blow: told && b.blow.routine ? "told" : "dm" } : {}; } });
  return a;
}
const now = () => W.combat.combatant.name;
const until = async (fn, ms = 6000) => { for (const end = Date.now() + ms; Date.now() < end && !fn();) await new Promise((r) => setTimeout(r, 25)); return fn(); };
const roll = async (who, on, { hand = "w1", ...ctx } = {}) => {
  const t = await who.setupWeapon(who.items.find((i) => i.id === hand), { targets: [W.tok(on)], ...ctx });
  await t.roll();
  return t;
};
const blows = () => globalThis.MalusFight.lines.filter((l) => l.blow);
const settled = (n = 1) => until(() => blows().length >= n);
const calm = () => new Promise((r) => setTimeout(r, 150));

test("a plain first hit of a Dual Wielder's keeps the turn, and the DM's line says that the second strike is to come (#195)", async () => {
  const a = yard();
  await roll(a.Brakka, "Orc");
  assert.ok(await settled(), said().join("\n"));
  await calm();
  assert.equal(now(), "Brakka", "nobody passes their turn on");
  const b = blows()[0];
  assert.equal(b.blow.routine, false);
  assert.match(b.text, /Dual Wielder \(Core p\. 136\): Brakka's player may strike again with the Dagger/);
  assert.match(b.text, /Brakka's Turn is not over: wait for that strike/);
  assert.doesNotMatch(b.text, /> Attack: Brakka/, "never a line the DM would roll for them (Rule Zero)");
  assert.equal(globalThis.MalusFight.strikeToCome(W.combat, "t-Brakka"), "second");
});

test("... until it is made, hit or miss; the next turn's plain blow goes on as ever", async () => {
  const a = yard({ dice: [20, 94, 2, 94] });
  await roll(a.Brakka, "Orc");
  await settled();
  await roll(a.Brakka, "Wolf", { hand: "w2", dualWieldOffhand: true });
  assert.ok(await settled(2), said().join("\n"));
  await calm();
  assert.equal(globalThis.MalusFight.strikeToCome(W.combat, "t-Brakka"), null);
  assert.match(blows()[1].text, /Dual Wielder's second strike/);
});

test("... a pistol in the other hand that misses has made it too, and the first strike's Advantage goes", async () => {
  const a = yard({ dice: [20, 94, 90] });
  Object.assign(a.Brakka.items.find((i) => i.id === "w2").system, { isMelee: false, isRanged: true, weaponGroup: { value: "blackpowder" } });
  await roll(a.Brakka, "Orc");
  await settled();
  const adv = () => a.Brakka.system.status.advantage.value;
  assert.ok(adv() > 0, "the first strike gave Advantage");
  await roll(a.Brakka, "Wolf", { hand: "w2", dualWieldOffhand: true });
  assert.ok(await settled(2), said().join("\n"));
  assert.equal(globalThis.MalusFight.strikeToCome(W.combat, "t-Brakka"), null);
  assert.match(blows()[1].text, /It missed, so the 1 Advantage the first strike gave goes too/);
  assert.equal(adv(), 0);
});

test("a hit without the talent, or a miss with it, opens none: the tracker goes on", async () => {
  let a = yard({ brakka: { talents: [] } });
  await roll(a.Brakka, "Orc");
  await settled();
  assert.ok(await until(() => now() === "Orc"));
  assert.equal(blows()[0].blow.routine, true);
  a = yard({ dice: [94, 20] });
  await roll(a.Brakka, "Orc");
  await settled();
  assert.ok(await until(() => now() === "Orc"));
  assert.equal(globalThis.MalusFight.strikeToCome(W.combat, "t-Brakka"), null);
});

test("a foe's hit that opens one says what it said before, with the DM's own line", async () => {
  yard({ order: ["Orc", "Brakka", "Wolf"], dice: [94, 20] });
  const orc = W.tok("Orc").actor;
  orc.has = (n) => (n === "Dual Wielder" ? { name: n } : null);
  orc.itemTypes.weapon.push({ ...orc.itemTypes.weapon[0], id: "w2", name: "Knife", system: { ...orc.itemTypes.weapon[0].system, offhand: { value: true } } });
  const t = await orc.setupWeapon(orc.itemTypes.weapon[0], { targets: [W.tok("Wolf")] });
  t.preData.roll = 20;
  await t.roll();
  assert.ok(await settled(), said().join("\n"));
  assert.match(blows()[0].text, /"> Attack: Orc on <token>, second strike"/);
});

// ---------------------------------------------------------------- a second attack no rule gives (#200)
const flag = () => W.combat.combatants.get("cb-t-Brakka").flags[MOD] ?? {};
const stopped = (a, item = "w1", more = {}) => F.ownSecond(a.Brakka, a.Brakka.items.find((i) => i.id === item), more);
const plain = { brakka: { offhand: null, talents: [] } };

test("a player's first attack is theirs; a second one in the same turn is stopped before the dice, and both are told why (#200)", async () => {
  const a = yard({ ...plain, dice: [94, 20], told: false });
  assert.equal(stopped(a), null);
  await roll(a.Brakka, "Orc");
  await settled();
  await calm();
  assert.equal(flag().acted, 2, "kept on the tracker, where their own window reads it");
  const no = stopped(a);
  assert.match(no.player, /Brakka's Action this Round is made, and it has only the one, so no dice were rolled/);
  assert.match(no.player, /End my turn/);
  assert.match(no.dm, /Code stopped a second attack of Brakka's \(Axe\) before the dice: their Action this Round is made/);
  assert.match(no.dm, /"> Test for Brakka: Attack on <token>, free".*", extra"/);
  assert.match(no.key, /:2:t-Brakka$/);
});

test("a Stunned character's first attack is stopped too; what a rule gives beside their Action is not (fifth practice night, #235)", () => {
  const a = yard({ ...plain, told: false });
  a.Brakka.conds.add("stunned");
  const no = stopped(a);
  assert.match(no.player, /Brakka is Stunned: no Action on their Turn \(Core p\. 169\), so no dice were rolled/);
  assert.match(no.player, /End my turn/);
  assert.match(no.dm, /Code stopped an attack of Brakka's \(Axe\) before the dice: they are Stunned, no Action on their Turn \(Core p\. 169\)/);
  assert.match(no.key, /:2:t-Brakka:stunned$/);
  assert.equal(stopped(a, "w1", { offer: { free: true } }), null);
  assert.equal(stopped(a, "w1", { touch: true }), null);
  W.combat.scene = { id: "elsewhere" };
  assert.equal(stopped(a), null, "outside a fight the DM has the say");
});

test("... the window that rolls it needs nothing but the tracker: a player's own, or the table's after a reload", async () => {
  const a = yard({ ...plain, told: false });
  await W.combat.combatants.get("cb-t-Brakka").setFlag(MOD, "acted", 2);
  assert.ok(stopped(a));
  W.combat.round = 3;
  assert.equal(stopped(a), null, "a new Round, a new Action");
});

test("... while a misfire still waits on the player's Fortune, too", async () => {
  const a = yard({ ...plain, dice: [88], told: false });
  Object.assign(a.Brakka.items[0].system, { isMelee: false, isRanged: true, weaponGroup: { value: "blackpowder" } });
  a.Brakka.system.status.fortune.value = 1;
  const rolled = W.rolled;
  W.rolled = (t) => { Object.assign(t.result, { fumble: "Fumble", misfire: "Misfire", misfireDamage: 9 }); return rolled(t); };
  await roll(a.Brakka, "Orc");
  await calm();
  assert.equal(blows().length, 0, "the misfire has not landed yet");
  assert.ok(stopped(a), "its Action is made all the same");
  await globalThis.MalusFight.ask("dropHolds");
});

test("... an attack at one who is out of the encounter was played on nobody: it is no Action (#138)", async () => {
  const a = yard({ ...plain, dice: [20], told: false });
  const npc = globalThis.MalusNPC;
  globalThis.MalusNPC = { ...npc, isOut: (td) => td?.id === "t-Orc" };
  try {
    await roll(a.Brakka, "Orc");
    assert.ok(await until(() => /did nothing/i.test(said().at(-1) ?? "")), said().join("\n"));
    assert.equal(stopped(a), null);
  } finally { globalThis.MalusNPC = npc; }
});

test("... and after the tracker has gone on to the foe, too", async () => {
  const a = yard({ ...plain });
  await roll(a.Brakka, "Orc");
  await settled();
  assert.ok(await until(() => now() === "Orc"));
  assert.ok(stopped(a));
});

test("what a rule gives goes through: the DM's free or extra, the second strike, a touch, a defence, a Deathblow still open", async () => {
  const a = yard({ told: false });
  const cb = W.combat.combatants.get("cb-t-Brakka");
  await cb.setFlag(MOD, "acted", 2);
  assert.ok(stopped(a));
  assert.equal(stopped(a, "w1", { offer: { free: true } }), null);
  assert.equal(stopped(a, "w1", { offer: { extra: true } }), null);
  assert.ok(stopped(a, "w1", { offer: { on: "Orc" } }), "the DM's plain offer gives no second Action");
  assert.equal(stopped(a, "w2", { second: true }), null);
  assert.equal(stopped(a, "w1", { touch: true }), null);
  a.Brakka.flags.oppose = { opposeMessageId: "x" };
  W.game.messages.set("x", { id: "x", type: "handler", system: { opposedData: {} } });
  assert.equal(stopped(a), null, "a parry");
  a.Brakka.flags.oppose = { opposeMessageId: "gone" };
  assert.ok(stopped(a), "a mark left by a finished attack is no defence");
  await cb.setFlag(MOD, "deathblow", 2);
  assert.equal(stopped(a), null);
  await cb.setFlag(MOD, "deathblow", 1);
  assert.ok(stopped(a), "last Round's");
});

test("... an empty pistol's click is its reload, no attack; Frenzy is the DM's to judge, in melee", async () => {
  const a = yard({ ...plain, told: false });
  const cb = W.combat.combatants.get("cb-t-Brakka"), axe = a.Brakka.items[0];
  await cb.setFlag(MOD, "acted", 2);
  axe.system.loading = true;
  axe.system.loaded = { value: false };
  assert.equal(stopped(a), null);
  axe.system.loaded.value = true;
  assert.ok(stopped(a));
  a.Brakka.itemTypes.talent = [{ type: "talent", name: "Frenzy", system: {} }];
  assert.equal(stopped(a), null);
  Object.assign(axe.system, { isMelee: false, isRanged: true });
  assert.ok(stopped(a), "a shot is no Free Attack of it");
});

// ---------------------------------------------------------------- Furious Assault (Core p. 138, #179) beside #195 and #200
const furious = { brakka: { offhand: null, talents: ["Furious Assault"] } };
test("a hit that opens a Furious Assault keeps the turn until it is made; from the sheet, unpaid, it is stopped and shown its button", async () => {
  const a = yard({ ...furious, dice: [24, 94, 24, 94] });
  await roll(a.Brakka, "Orc");
  await settled();
  await calm();
  assert.equal(now(), "Brakka");
  assert.equal(globalThis.MalusFight.strikeToCome(W.combat, "t-Brakka"), "furious");
  assert.match(stopped(a).player, /Your Furious Assault goes by its button on the note in the chat/);
  assert.equal(stopped(a, "w1", { second: true }), null, "by its button, or the DM's line");
  await a.Brakka.setFlag(MOD, "furious", { ...a.Brakka.flags[MOD].furious, used: true });
  assert.equal(globalThis.MalusFight.strikeToCome(W.combat, "t-Brakka"), null);
  assert.doesNotMatch(stopped(a).player, /Furious Assault/);
});

test("a Move lost to an Oops! cannot pay for a Furious Assault (#199)", async () => {
  const L = await import("../../dm-kit/voice/foundry-module/malus-narrator/move-limit.js"), hooks = globalThis.Hooks;
  yard({ ...furious });
  L.initMoveLimit({ on() {} });
  globalThis.Hooks = hooks;
  assert.equal(globalThis.MalusMoveLimit.whole(W.tok("Brakka")), true);
  await W.combat.combatants.get("cb-t-Brakka").setFlag(MOD, "oops", { move: 2 });
  assert.equal(globalThis.MalusMoveLimit.whole(W.tok("Brakka")), false);
});

test("nothing is stopped outside a fight, for a foe, or with the fight engine off", async () => {
  const a = yard({ ...plain, told: false });
  await W.combat.combatants.get("cb-t-Brakka").setFlag(MOD, "acted", 2);
  assert.equal(F.ownSecond(W.tok("Orc").actor, W.tok("Orc").actor.items[0]), null);
  const get = W.game.settings.get;
  W.game.settings.get = (m, k) => (k === "fightEngine" ? false : get(m, k));
  assert.equal(stopped(a), null);
  W.game.settings.get = get;
  W.game.user.name = "Claude";
  assert.equal(stopped(a), null, "the hidden login's build tests");
  W.game.user.name = "Gamemaster";
  assert.ok(stopped(a));
  W.game.combats.length = 0;
  assert.equal(stopped(a), null);
});

test("an Action lost to an Oops! stops the first attack as well, with its own reason (#199)", async () => {
  const a = yard({ ...plain, told: false });
  await W.combat.combatants.get("cb-t-Brakka").setFlag(MOD, "oops", { action: 2 });
  const no = stopped(a);
  assert.match(no.player, /Brakka lost this Round's Action to an Oops! \(Core p\. 160\)/);
  assert.match(no.dm, /their Action this Round is lost to an Oops!/);
});

test("the DM hears of it once a turn, from the table's window", async () => {
  const a = yard({ ...plain, told: false }), lines = [];
  globalThis.DMHelperWatch = { say: (line, mode) => lines.push([line, mode]) };
  await W.combat.combatants.get("cb-t-Brakka").setFlag(MOD, "acted", 2);
  F.tellStopped(stopped(a), W.scene);
  F.tellStopped(stopped(a), W.scene);
  await calm();
  assert.equal(lines.length, 1);
  assert.match(lines[0][0], /Code stopped a second attack/);
});

test("a kill that opens a Deathblow says so on the tracker, and the blow that does not kill ends it", async () => {
  const a = yard({ ...plain, dice: [20, 94], told: false });
  W.tok("Orc").actor.system.status.wounds = { value: 12, max: 12 };
  a.Brakka.items[0].Damage = 30;
  a.Brakka.system.characteristics.ws.bonus = 4;
  await roll(a.Brakka, "Orc");
  await settled();
  await calm();
  assert.equal(flag().deathblow, 2, said().join("\n"));
  assert.equal(stopped(a), null);
  W.dice.push(94, 20);
  await roll(a.Brakka, "Wolf");
  await settled(2);
  await calm();
  assert.ok(stopped(a), "its Deathblows are over");
});

test("the DM's line for a player's attack knows \"extra\"", () => {
  assert.deepEqual(F.fightPart("extra"), { extra: true });
  assert.deepEqual(F.fightPart("one more attack"), { extra: true });
});
