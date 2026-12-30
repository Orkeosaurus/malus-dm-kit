// Tests for dispelling and the same-Lore Advantage (issue #93 Build 2, step 2b): malus-narrator/magic-dispel.js on the
// mocked table of magic-table.mjs, through magic.js and magic-pc.js as the module loads them. An NPC's cast waits for the
// PCs who may dispel it (their two buttons, a win, a loss, Fortune, a player away, the Gamemaster window reloaded); an
// NPC target dispels by itself; what a dispel leaves of the cast's SL and its card; the Round's record. And two faults of
// step 2a's overcasting. Run: node --test tools/test/*.test.mjs. The real check is the PC step (dm-kit/build-test/magic/).
import { test } from "node:test";
import assert from "node:assert/strict";
import { PC, MOD, world, spell, magick, token, actor, castCard, asPlayer, asTable, last, flagOn, SAID, HARM, SETUPS, USED, POSTS, HOLDS, WARNS, HOOKS, NEXT, RENDERS } from "./magic-table.mjs";

const D = await import(MOD("magic-dispel.js"));   // the one magic.js loads
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
async function until(f, ms = 1000) { for (let i = 0; i < ms / 5; i++) { if (f()) return true; await tick(5); } return false; }
const offerOn = () => game.messages.map((m) => m.flags?.["malus-narrator"]?.magicDispel).filter(Boolean).at(-1);
const dispels = () => SETUPS.filter((s) => s.kind === "skill");
// a cast's result: SL over its Casting Number to overcast with, as the system works it out by Winds of Magic
const cast = (sl, cn, o = {}) => ({ roll: 31, target: 55, SL: `+${sl}`, slOver: sl - cn, castOutcome: sl >= cn ? "success" : "failure", outcome: "success",
  overcast: { total: Math.max(0, sl - cn), available: Math.max(0, sl - cn), originalSL: sl, usage: { range: { count: 0, initial: 4, current: 4, available: sl > cn }, damage: { count: 0, initial: 4, current: 4, available: sl > cn } } }, ...o });
const skillRoll = (sl, o = {}) => ({ roll: sl >= 0 ? 21 : 71, target: 45, SL: `${sl >= 0 ? "+" : ""}${sl}`, outcome: sl >= 0 ? "success" : "failure", ...o });
const buttons = (id = "uR") => { asPlayer(id); try { return globalThis.MalusMagic.offers(); } finally { asTable(); } };
const press = async (label, id = "uR") => {   // the player's window asks the table's: the mock is both, one after the other
  const b = buttons(id).find((x) => x.label.startsWith(label));
  assert.ok(b, `${label}: no such button among ${buttons(id).map((x) => x.label).join(", ")}`);
  return b.run();
};

test("a PC may dispel an NPC's cast at them: two buttons, and nothing lands before they pick; let it come: it lands", async () => {
  const w = await world();
  magick(w.lambert);
  NEXT.push(cast(3, 0, { damage: 3 }));
  const run = w.M.line("> Cast: Cult Magus, Dart on Lambert", "tutorial");
  assert.ok(await until(() => offerOn()?.state === "open"));
  assert.deepEqual([USED.length, HARM.length, SAID.length], [0, 0, 0]);
  assert.deepEqual(buttons().map((b) => b.label), ["Dispel Dart (Language (Magick) against +3 SL)", "Dart: let it come"]);
  assert.deepEqual(buttons("uS"), [], "another player's window shows none");
  assert.match(w.M.statusLine(), /Cult Magus's Dart waits on Lambert: dispel it, or let it come/);
  assert.match(HOLDS.at(-1).line, /^\[Magic, from the DM Helper: a dispel waits\.\] Cult Magus's Dart is cast, and Lambert may dispel it/);
  assert.match(POSTS.at(-1), /Cult Magus casts Dart\. Lambert may dispel it or let it come, on their gold buttons/);
  await press("Dart: let it come");
  await run;
  assert.deepEqual(HARM, [{ on: "Lambert", amount: 3 }]);
  assert.equal(SAID.length, 1, "one answer");
  assert.match(last(), /It is cast\. Lambert let it come \(their player's choice\)\. /);
  assert.equal(HOLDS.at(-1).done, true);
  assert.deepEqual([offerOn().state, buttons().length, /Dart/.test(w.M.statusLine())], ["done", 0, false]);
  assert.equal(dispels().length, 0, "code rolled nothing for them");
});

test("the player's Dispel is their own Language (Magick) Test: won, nothing lands; it is the cast's, not a turn of its own", async () => {
  const w = await world();
  magick(w.lambert);
  NEXT.push(cast(3, 0, { damage: 3 }), skillRoll(4));
  const run = w.M.line("> Cast: Cult Magus, Dart on Lambert", "tutorial");
  await until(() => offerOn()?.state === "open");
  await press("Dispel Dart");
  await run;
  const s = dispels()[0];
  assert.deepEqual([s.who, s.item, s.ctx.skipTargets, s.ctx.appendTitle, s.ctx.dispel], ["Lambert Georgroch", "Language (Magick)", true, " - Dispel Dart", undefined]);
  assert.ok(s.ctx.malusOwed, "never taken for a test the DM set");
  assert.notEqual(s.ctx.skipDialog, true, "their own dialog");
  assert.equal(s.ctx.fields.difficulty, "challenging", "an Opposed Test is Challenging, whatever the world's default outside a fight");
  assert.deepEqual([USED.length, HARM.length, SAID.length], [0, 0, 1]);
  assert.match(last(), /It was cast, and dispelled: nothing happens\. Lambert dispelled it \(Opposed Language \(Magick\) Test: 21 against 45, \+4 SL, against its \+3 SL\)\./);
  const t = game.messages.find((m) => m.flags?.["malus-narrator"]?.magicDispel).system.test;
  assert.deepEqual([t.result.SL, t.result.castOutcome, t.result.description], ["-1", "failure", "Dispelled"]);
  assert.ok(RENDERS.includes("Dart"), "the cast's card is drawn again");
  const roll = game.messages.at(-1).system.test;
  assert.equal(globalThis.MalusMagic.takes(roll), true, "panel.js sends no roll turn for it");
});

test("a dispel that loses takes its SL off the cast: less to overcast with, and short of its number it fails", async () => {
  const w = await world();
  magick(w.lambert);
  w.magus.items.push(spell("Blast", { cn: 2, damage: "4", missile: true }));
  w.magus.itemTypes.spell.push(w.magus.items.at(-1));
  NEXT.push(cast(6, 2, { damage: 4 }), skillRoll(1));
  let run = w.M.line("> Cast: Cult Magus, Blast on Lambert", "tutorial");
  await until(() => offerOn()?.state === "open");
  await press("Dispel Blast");
  await run;
  assert.match(last(), /Lambert tried to dispel it .*: it stands, at \+5 SL\./);
  const t = game.messages.find((m) => m.system.test.item.name === "Blast").system.test;
  assert.deepEqual([t.result.SL, t.result.overcast.originalSL, t.result.overcast.total], ["+5", 5, 3]);
  assert.equal(HARM.length, 1);
  w.combat.round = 3;
  NEXT.push(cast(3, 2, { damage: 4 }), skillRoll(2));
  run = w.M.line("> Cast: Cult Magus, Blast on Lambert", "tutorial");
  await until(() => offerOn()?.state === "open");
  await press("Dispel Blast");
  await run;
  assert.match(last(), /dispelled: nothing happens\. .*: \+1 SL is left, short of its Casting Number\./);
  assert.equal(HARM.length, 1);
});

test("the dialog closed leaves the offer; a waiting defence is not answered by the dispel", async () => {
  const w = await world();
  magick(w.lambert);
  NEXT.push(cast(3, 0, { damage: 3 }), "closed");
  const run = w.M.line("> Cast: Cult Magus, Dart on Lambert", "tutorial");
  await until(() => offerOn()?.state === "open");
  await press("Dispel Dart");
  assert.equal(offerOn().state, "open");
  assert.equal(buttons().length, 2, "still theirs");
  w.lambert.flags.oppose = { opposeMessageId: "x" };
  await press("Dispel Dart");
  assert.match(WARNS.at(-1), /Defend against the attack on you first/);
  assert.equal(dispels().length, 1);
  delete w.lambert.flags.oppose;
  await press("Dart: let it come");
  await run;
});

test("who is offered: the skill, on their feet, near enough and in sight, one a Round, their player in; never against Unstoppable Force", async () => {
  const line = async (w, r, text = "> Cast: Cult Magus, Dart on Goblin, unwilling") => { NEXT.push(r); await w.M.line(text, "tutorial"); };
  let w = await world();
  await line(w, cast(2, 0, { damage: 2 }));
  assert.equal(offerOn(), undefined, "nobody has the skill");
  w = await world(); magick(w.lambert, 45, 0);
  await line(w, cast(2, 0, { damage: 2 }));
  assert.equal(offerOn(), undefined, "Language (Magick) untrained");
  w = await world(); magick(w.lambert); w.lambert.statuses.add("stunned");
  await line(w, cast(2, 0, { damage: 2 }));
  assert.equal(offerOn(), undefined, "Stunned");
  w = await world(); magick(w.lambert); w.scene.tokens.get("tG").x = 1600;   // 32 yards; Willpower 30
  await line(w, cast(2, 0, { damage: 2 }));
  assert.equal(offerOn(), undefined, "too far");
  w = await world(); magick(w.lambert); globalThis.DMHelperWatch.clearSight = () => false;
  await line(w, cast(2, 0, { damage: 2 }));
  assert.equal(offerOn(), undefined, "out of sight");
  w = await world(); magick(w.lambert); w.users.get("uR").active = false;
  await line(w, cast(2, 0, { damage: 2 }), "> Cast: Cult Magus, Dart on Lambert");
  assert.equal(offerOn(), undefined);
  assert.match(last(), /Lambert could have dispelled it, but their player is away\./);
  w = await world(); magick(w.lambert);
  await line(w, cast(6, 0, { damage: 2, critical: "Critical Cast" }), "> Cast: Cult Magus, Dart on Lambert, boon unstoppable");
  assert.equal(offerOn(), undefined, "Unstoppable Force");
  w = await world(); magick(w.lambert);
  await line(w, cast(0, 4, { castOutcome: "failure" }));
  assert.equal(offerOn(), undefined, "the cast failed");
  // near a target they see: offered though the spell is not on them; and once a Round
  w = await world(); magick(w.lambert); w.scene.tokens.get("tG").x = 1500;
  NEXT.push(cast(2, 0, { damage: 2 }), skillRoll(0));
  const run = w.M.line("> Cast: Cult Magus, Dart on Goblin", "tutorial");
  assert.ok(await until(() => offerOn()?.state === "open"));
  await press("Dispel Dart");
  await run;
  const n = game.messages.length;
  await line(w, cast(2, 0, { damage: 2 }));
  assert.equal(game.messages.slice(n).some((m) => m.flags["malus-narrator"]?.magicDispel), false, "spent for this Round");
  w.combat.round = 3;
  NEXT.push(cast(2, 0, { damage: 2 }));
  const next = w.M.line("> Cast: Cult Magus, Dart on Goblin", "tutorial");
  assert.ok(await until(() => offerOn()?.state === "open"), "the next Round");
  await press("Dart: let it come");
  await next;
});

test("two who may: the first win ends it and takes the other's buttons away; a roll after that changes nothing", async () => {
  const w = await world();
  magick(w.lambert); magick(w.anna);
  NEXT.push(cast(3, 0, { damage: 3 }), skillRoll(-1));
  const run = w.M.line("> Cast: Cult Magus, Dart on Lambert", "tutorial");
  await until(() => offerOn()?.state === "open");
  assert.match(w.M.statusLine(), /waits on Lambert and Sister Anna/);
  await press("Dispel Dart", "uS");
  await until(() => offerOn().sl === 4);
  assert.deepEqual(buttons("uS"), []);
  assert.deepEqual(buttons().map((b) => b.label)[0], "Dispel Dart (Language (Magick) against +4 SL)", "a poor dispel adds to it: the opposed SL");
  await tick(20);
  assert.equal(SAID.length, 0, "Lambert has not picked yet");
  await press("Dart: let it come");
  await run;
  assert.match(last(), /Sister Anna tried to dispel it .* it stands, at \+4 SL\. Lambert let it come/);
  w.combat.round = 3;
  NEXT.push(cast(3, 0, { damage: 3 }), skillRoll(9), skillRoll(2));
  const two = w.M.line("> Cast: Cult Magus, Dart on Lambert", "tutorial");
  await until(() => offerOn()?.state === "open");
  const late = buttons("uS")[0];
  await press("Dispel Dart");
  await two;
  assert.deepEqual([buttons().length, buttons("uS").length, HARM.length], [0, 0, 1]);
  await late.run();   // their dialog was open already
  await tick(5);
  assert.match(POSTS.at(-1), /Dart is settled already: Sister Anna's dispel roll changes nothing/);
  assert.equal(SAID.length, 2);
});

test("a dispel that falls short waits for their Fortune: a reroll stands in its place, and +1 SL on its card counts", async () => {
  const w = await world();
  magick(w.anna); w.anna.system.status.fortune.value = 1;
  globalThis.MalusMagic.dispelMs = 300;
  NEXT.push(cast(3, 0, { damage: 3 }), skillRoll(-2));
  let run = w.M.line("> Cast: Cult Magus, Dart on Sister Anna", "tutorial");
  await until(() => offerOn()?.state === "open");
  await press("Dispel Dart", "uS");
  await until(() => /may spend Fortune/.test(POSTS.at(-1)));
  const first = game.messages.at(-1);
  NEXT.push(skillRoll(5));
  const again = await w.anna.setupSkill("Language (Magick)", { ...first.system.test.preData.options });
  again.context.previousMessage = first.id;
  await again.roll();
  await run;
  assert.match(last(), /Sister Anna dispelled it \(Opposed Language \(Magick\) Test: 21 against 45, \+5 SL, against its \+3 SL\)/);
  w.combat.round = 3;
  NEXT.push(cast(3, 0, { damage: 3 }), skillRoll(3));   // a tie, lost on the skill (the caster's 45 below; theirs 45)
  magick(w.magus, 60);
  run = w.M.line("> Cast: Cult Magus, Dart on Sister Anna", "tutorial");
  await until(() => offerOn()?.state === "open");
  await press("Dispel Dart", "uS");
  await until(() => POSTS.filter((p) => /may spend Fortune/.test(p)).length === 2);
  const card = game.messages.at(-1);
  card.system.test.result.SL = "+4";
  for (const f of HOOKS.updateChatMessage) f(card, { system: {} });
  await run;
  assert.match(last(), /Sister Anna dispelled it \(.*\+4 SL, against its \+3 SL\)/);
  w.combat.round = 4;
  NEXT.push(cast(3, 0, { damage: 3 }), skillRoll(-2));
  run = w.M.line("> Cast: Cult Magus, Dart on Sister Anna", "tutorial");
  await until(() => offerOn()?.state === "open");
  await press("Dispel Dart", "uS");
  await run;   // nobody spent: it stands at the wait's end
  assert.match(last(), /it stands, at \+5 SL/);
});

test("the system's own Dispel button while the offer stands is the same dispel: once, by code's rule", async () => {
  const w = await world();
  magick(w.lambert);
  let theirs = 0;
  class SkillTest { handleDispel() { theirs++; } }
  game.wfrp4e.rolls = { SkillTest };
  D.patchSystem();
  NEXT.push(cast(3, 0, { damage: 3 }), skillRoll(4));
  const run = w.M.line("> Cast: Cult Magus, Dart on Lambert", "tutorial");
  await until(() => offerOn()?.state === "open");
  const card = game.messages.find((m) => m.flags["malus-narrator"]?.magicDispel);
  const st = Object.assign(new SkillTest(), { context: { dispel: card.id } });
  st.handleDispel();
  assert.equal(theirs, 0, "the system leaves the card to code");
  const t = await w.lambert.setupSkill("Language (Magick)", { dispel: card.id });
  assert.equal(globalThis.MalusMagic.takes(t), true);
  await t.roll();
  await run;
  assert.match(last(), /Lambert dispelled it/);
  st.handleDispel();
  assert.equal(theirs, 1, "its own way on a card with no offer open");
});

test("a run waits its five minutes for them, then the DM is told; the pick still lands the spell later", async () => {
  const w = await world();
  magick(w.lambert);
  globalThis.MalusMagic.runWaitMs = 40;
  NEXT.push(cast(3, 0, { damage: 3 }));
  await w.M.line("> Cast: Cult Magus, Dart on Lambert", "tutorial");
  assert.equal(SAID.length, 1);
  assert.match(last(), /"> Cast: Cult Magus, Dart on Lambert" still waits on Lambert after .* never send the line again\./);
  assert.equal(HARM.length, 0);
  await press("Dart: let it come");
  assert.ok(await until(() => SAID.length === 2));
  assert.deepEqual(HARM, [{ on: "Lambert", amount: 3 }]);
  assert.match(last(), /Lambert let it come/);
});

test("the Gamemaster window reloaded while an offer stands: it goes on; their player gone for a minute: it goes on without them", async () => {
  const w = await world();
  magick(w.lambert);
  globalThis.MalusMagic.runWaitMs = 30;   // the run of before the reload ends soon (a real one goes with its window)
  const told = () => SAID.filter((x) => !/still waits/.test(x));
  NEXT.push(cast(3, 0, { damage: 3 }));
  w.M.line("> Cast: Cult Magus, Dart on Lambert", "tutorial");
  await until(() => offerOn()?.state === "open");
  assert.equal(globalThis.MalusTable.state().held, "a dispel", "the table does not change hands meanwhile (#135)");
  D.reset();   // what a reload loses: this window's own memory of it
  assert.equal(await D.resume(), 1);
  await press("Dart: let it come");
  assert.ok(await until(() => told().length === 1));
  assert.match(told()[0], /Cult Magus cast Dart: .* It is cast\. Lambert let it come .*Lambert: 3 damage/);
  globalThis.MalusMagic.runWaitMs = 1000;
  // away
  w.combat.round = 3;
  NEXT.push(cast(3, 0, { damage: 3 }));
  const run = w.M.line("> Cast: Cult Magus, Dart on Lambert", "tutorial");
  await until(() => offerOn()?.state === "open");
  globalThis.MalusMagic.dispelAwayMs = 20;
  w.users.get("uR").active = false;
  for (const f of HOOKS.userConnected) f(w.users.get("uR"), false);
  await run;
  assert.match(last(), /Lambert could have dispelled it, but their player is away\./);
  assert.equal(HARM.length, 2);
});

test("an NPC target dispels by itself, in the open, before the spell is used; once a Round; the DM's switch", async () => {
  const w = await world();
  magick(w.magus, 50);
  const bolt = w.lambert.items.find((i) => i.name === "Bolt");
  NEXT.push(skillRoll(6));
  const m = castCard(w.lambert, bolt, cast(5, 4, { damage: 4 }), { targets: ["tC"] });
  await PC.onCard(m);
  const s = dispels()[0];
  assert.deepEqual([s.who, s.item, s.ctx.skipDialog, s.ctx.skipTargets, s.ctx.fields.rollMode], ["Cult Magus", "Language (Magick)", true, true, "publicroll"]);
  assert.deepEqual([USED.length, HARM.length, SAID.length], [0, 0, 1]);
  assert.match(last(), /a player's cast\..*It was cast, and dispelled: nothing happens\. Cult Magus dispelled it \(.*\+6 SL, against its \+5 SL\)\./);
  assert.deepEqual([flagOn(m).state, m.system.test.result.castOutcome], ["told", "failure"]);
  // a second spell the same Round: no dispel left
  const m2 = castCard(w.lambert, bolt, cast(4, 4, { damage: 4 }), { targets: ["tC"] });
  await PC.onCard(m2);
  assert.deepEqual([dispels().length, HARM.length], [1, 1]);
  w.combat.round = 3;
  assert.match(await globalThis.MalusMagic.dispelSwitch(w.scene.tokens.get("tC"), false), /^ok: Cult Magus dispels nothing by itself now/);
  await PC.onCard(castCard(w.lambert, bolt, cast(4, 4, { damage: 4 }), { targets: ["tC"] }));
  assert.deepEqual([dispels().length, HARM.length], [1, 2]);
  assert.match(await globalThis.MalusMagic.dispelSwitch(w.scene.tokens.get("tC"), true), /^ok: Cult Magus dispels .* again/);
  NEXT.push(skillRoll(1));
  const m4 = castCard(w.lambert, bolt, cast(7, 4, { damage: 4 }), { targets: ["tC"] });
  await PC.onCard(m4);
  assert.equal(dispels().length, 2);
  assert.deepEqual([flagOn(m4).state, flagOn(m4).waits, m4.system.test.result.overcast.available, m4.system.test.result.SL], ["owed", ["overcast"], 2, "+6"], "2 SL left to overcast with, not 3");
  assert.match(await globalThis.MalusMagic.dispelSwitch(w.scene.tokens.get("tG"), false), /^refused: Goblin has no Language \(Magick\)/);
  assert.match(await globalThis.MalusMagic.dispelSwitch(w.scene.tokens.get("tL"), false), /^refused: Lambert is a PC/);
});

test("an NPC's own side's spell is not dispelled; an NPC target of another NPC's hostile line is asked by the word", async () => {
  const w = await world();
  magick(w.goblin, 40);
  NEXT.push(cast(2, 0, { damage: 2 }));
  await w.M.line("> Cast: Cult Magus, Dart on Goblin", "tutorial");
  assert.equal(dispels().length, 0, "the same side");
  NEXT.push(cast(2, 0, { damage: 2 }), skillRoll(3));
  await w.M.line("> Cast: Cult Magus, Dart on Goblin, unwilling", "tutorial");
  assert.equal(dispels().length, 1);
  assert.match(last(), /dispelled: nothing happens\. Goblin dispelled it/);
});

test("a Critical Casting: the boon first (Unstoppable Force stops the dispel), Total Power's tens after it", async () => {
  const w = await world();
  magick(w.magus, 50);
  const bolt = w.lambert.items.find((i) => i.name === "Bolt");
  const crit = () => cast(5, 4, { roll: 33, damage: 4, critical: "Critical Cast" });
  let m = castCard(w.lambert, bolt, crit(), { targets: ["tC"] });
  await PC.onCard(m);
  assert.deepEqual([flagOn(m).waits, dispels().length], [["boon", "overcast"], 0], "nothing is rolled before the pick");
  await PC.onOp({ op: "boon", id: m.id, boon: "unstoppable", from: "uR" });
  await PC.onOp({ op: "apply", id: m.id, targets: ["tC"], from: "uR" });
  assert.deepEqual([dispels().length, HARM.length], [0, 1]);
  w.combat.round = 3;
  m = castCard(w.lambert, bolt, crit(), { targets: ["tC"] });
  await PC.onCard(m);
  NEXT.push(skillRoll(2));
  await PC.onOp({ op: "boon", id: m.id, boon: "power", from: "uR" });
  assert.equal(dispels().length, 1);
  assert.equal(m.system.test.result.overcast.available, 3, "3 SL left is under its number: Total Power casts it, with the tens die (3) alone");
  assert.deepEqual([flagOn(m).state, flagOn(m).waits], ["owed", ["overcast"]]);
  assert.match(flagOn(m).f.dispels[0], /Cult Magus tried to dispel it .* it stands, at \+3 SL/);
  await PC.onOp({ op: "apply", id: m.id, targets: ["tC"], from: "uR" });
  assert.equal(dispels().length, 1, "tried already");
  assert.match(last(), /Cult Magus tried to dispel it .*Total Power: \+3 SL/);
});

test("the caster's +1 SL after a dispel is weighed against the same dispel; the system's own answer does not count", async () => {
  const w = await world();
  magick(w.magus, 50);
  const bolt = w.lambert.items.find((i) => i.name === "Bolt");
  NEXT.push(skillRoll(1));
  const m = castCard(w.lambert, bolt, cast(4, 4, { damage: 4 }), { targets: ["tC"] });
  await PC.onCard(m);
  assert.match(last(), /\+3 SL is left, short of its Casting Number/);
  assert.equal(HARM.length, 0);
  Object.assign(m.system.test.result, cast(4, 4, { damage: 4 }));   // the system rolls the card again: +3 SL and one more
  await PC.onCardChanged(m);
  assert.equal(dispels().length, 1, "no second dispel");
  assert.equal(HARM.length, 1);
  assert.match(last(), /The roll changed after you had its result: \+3 SL before, \+4 SL now/);
  assert.match(last(), /Cult Magus tried to dispel it .* against its \+5 SL\): it stands, at \+4 SL/);
  // a double the system would cast by itself (its Total Power) though the dispel won
  w.combat.round = 3;
  NEXT.push(skillRoll(9));
  const d = castCard(w.lambert, bolt, cast(4, 4, { damage: 4 }), { targets: ["tC"] });
  await PC.onCard(d);
  assert.match(last(), /Cult Magus dispelled it/);
  Object.assign(d.system.test.result, cast(4, 4, { SL: "-4", castOutcome: "success", totalPower: true, damage: 4, overcast: { total: 2, available: 2, originalSL: -4, usage: {} } }));
  await PC.onCardChanged(d);
  assert.equal(HARM.length, 1, "still dispelled");
  assert.match(last(), /dispelled: nothing happens/);
});

test("a dispel first rolled at the apply click gives back what the player had bought: they buy again, then press again", async () => {
  const w = await world();
  magick(w.magus, 50);
  const bolt = w.lambert.items.find((i) => i.name === "Bolt");
  const bought = async () => {   // cast at the goblin with 3 SL to spare, one step of range bought for 1
    const m = castCard(w.lambert, bolt, cast(7, 4, { damage: 4 }), { targets: ["tG"] }), r = m.system.test.result;
    await PC.onCard(m);
    Object.assign(r, { SL: "+6" }); r.overcast.available = 2; r.overcast.usage.range.count = 1;
    await PC.onCardChanged(m);
    return m;
  };
  let m = await bought();
  NEXT.push(skillRoll(1));
  const a = await PC.onOp({ op: "apply", id: m.id, targets: ["tG", "tC"], from: "uR" });   // the mage added as they press
  const oc = m.system.test.result.overcast;
  assert.deepEqual([HARM.length, SAID.length, flagOn(m).state, flagOn(m).waits], [0, 0, "owed", ["overcast"]]);
  assert.deepEqual([oc.available, oc.usage.range.count], [2, 0]);
  assert.match(a.text, /^Bolt: a dispel took SL off it, so what you bought is given back\. Buy again from the 2 SL left on its card, then press the button again\./);
  await PC.onOp({ op: "apply", id: m.id, targets: ["tG", "tC"], from: "uR" });
  assert.deepEqual([HARM.length, dispels().length], [2, 1]);
  // nothing bought: the click stands, and the SL left stays spare
  w.combat.round = 3;
  m = castCard(w.lambert, bolt, cast(7, 4, { damage: 4 }), { targets: ["tG"] });
  await PC.onCard(m);
  NEXT.push(skillRoll(1));
  await PC.onOp({ op: "apply", id: m.id, targets: ["tC"], from: "uR" });
  assert.equal(HARM.length, 3);
  assert.match(last(), /it stands, at \+6 SL\. 2 SL spare, not overcast \(the player's choice\)\./);
});

test("one dispel a Round, with two spells waiting on the same PC: the second offers no Dispel until the next Round", async () => {
  const w = await world();
  magick(w.lambert);
  const lets = [];
  for (let i = 0; i < 2; i++) { NEXT.push(cast(3, 0, { damage: 3 })); lets.push(w.M.line("> Cast: Cult Magus, Dart on Lambert", "tutorial")); await until(() => buttons().length === 2 * (i + 1)); }
  NEXT.push(skillRoll(1));
  await press("Dispel Dart");
  await lets[0];
  assert.deepEqual(buttons().map((b) => b.label), ["Dart: let it come"]);
  // the system's own button is no way round it
  const second = game.messages.filter((m) => m.flags["malus-narrator"]?.magicDispel).at(-1);
  NEXT.push(skillRoll(9));
  await (await w.lambert.setupSkill("Language (Magick)", { dispel: second.id })).roll();
  await until(() => /this Round/.test(POSTS.at(-1)));
  assert.match(POSTS.at(-1), /Lambert has tried a dispel this Round already: this roll changes nothing for Dart\./);
  assert.equal(offerOn().state, "open");
  w.combat.round = 3;
  assert.equal(buttons().length, 2, "a new Round, a new dispel");
  await press("Dart: let it come");
  await lets[1];
  assert.equal(HARM.length, 2);
});

test("the Gamemaster window reloaded when their player has left: the minute starts again there", async () => {
  const w = await world();
  magick(w.lambert);
  globalThis.MalusMagic.runWaitMs = 10;
  globalThis.MalusMagic.dispelAwayMs = 20;
  NEXT.push(cast(3, 0, { damage: 3 }));
  await w.M.line("> Cast: Cult Magus, Dart on Lambert", "tutorial");
  w.users.get("uR").active = false;   // they left as the window was reloading: nobody heard it
  D.reset();
  await D.resume();
  assert.ok(await until(() => HARM.length === 1));
  assert.match(last(), /Lambert could have dispelled it, but their player is away\./);
});

test("the Gamemaster window reloaded while a dispel that fell short waits for Fortune: the roll counts, and there is no second", async () => {
  const w = await world();
  magick(w.lambert);
  Object.assign(globalThis.MalusMagic, { runWaitMs: 10, dispelMs: 200 });
  NEXT.push(cast(3, 0, { damage: 3 }), skillRoll(-2));
  await w.M.line("> Cast: Cult Magus, Dart on Lambert", "tutorial");
  await press("Dispel Dart");
  await until(() => /may spend Fortune/.test(POSTS.at(-1)));
  assert.deepEqual(buttons(), [], "their pick is made");
  assert.match(w.M.statusLine(), /Dart waits on Lambert/);
  const told = SAID.length;
  D.reset();
  await D.resume();
  assert.ok(await until(() => SAID.length > told, 150));
  assert.match(last(), /Lambert tried to dispel it \(.*-2 SL, against its \+3 SL\): it stands, at \+5 SL/);
  assert.equal(dispels().length, 1);
  await tick(250);   // the wait of before the reload, still running in this mock, ends in this test's own table
});

test("the same Lore on one target in a Round: +1 Advantage for the second caster, in the roll and after it; not the next Round", async () => {
  const w = await world();
  const adv = (a) => a.system.status.advantage.value;
  NEXT.push(cast(2, 0, { damage: 2 }));
  await w.M.line("> Cast: Cult Magus, Dart on Goblin", "tutorial");
  assert.equal(adv(w.magus), 0);
  const dart = w.lambert.items.find((i) => i.name === "Dart");
  game.user = { ...game.users.get("uR"), targets: new Set([{ id: "tG", document: w.scene.tokens.get("tG") }]) };
  const t = await w.lambert.setupCast(dart, {});
  asTable();
  assert.equal(adv(w.lambert), 1);
  assert.deepEqual([t.preData.testModifier, t.preData.target], [10, 65]);
  assert.match(t.context.breakdown.modifiersBreakdown, /Advantage \(\+10 Modifier\)/, "a line of its own: outside the +60 limit (limits.js)");
  assert.ok(t.preData.options.malusFill.notes.some((x) => /^\+1 Advantage: Goblin already had a spell of the same Lore \(fire\) cast on it this Round/.test(x)), t.preData.options.malusFill.notes.join(" | "));
  NEXT.push(cast(2, 0, { damage: 2 }));
  await w.M.line("> Cast: Cult Magus, Dart on Goblin", "tutorial");
  assert.equal(adv(w.magus), 1, "an NPC's line the same");
  assert.equal(SETUPS.at(-1).ctx.fields.modifier, 0, "it goes on after the setup, on a line of its own");
  assert.match(last(), /\+1 Advantage: Goblin already had a spell of the same Lore \(fire\)/);
  w.combat.round = 3;
  NEXT.push(cast(2, 0, { damage: 2 }));
  await w.M.line("> Cast: Cult Magus, Dart on Goblin", "tutorial");
  assert.equal(adv(w.magus), 1, "a new Round");
  // the player's own cast is on the record too, a dispelled one is not, and outside a fight there are no Rounds
  w.combat.round = 4;
  await PC.onCard(castCard(w.lambert, dart, cast(0, 0, { damage: 2 }), { targets: ["tG"] }));
  NEXT.push(cast(2, 0, { damage: 2 }));
  await w.M.line("> Cast: Cult Magus, Dart on Goblin", "tutorial");
  assert.equal(adv(w.magus), 2);
  // one still to be applied counts from when it was cast, in that Round alone
  w.combat.round = 5;
  const m = castCard(w.lambert, dart, cast(2, 0, { damage: 2 }), { targets: ["tG"] });
  await PC.onCard(m);
  assert.equal(flagOn(m).state, "owed");
  NEXT.push(cast(2, 0, { damage: 2 }));
  await w.M.line("> Cast: Cult Magus, Dart on Goblin", "tutorial");
  assert.equal(adv(w.magus), 3);
  w.combat.round = 6;
  await PC.onOp({ op: "apply", id: m.id, targets: ["tG"], from: "uR" });
  NEXT.push(cast(2, 0, { damage: 2 }));
  await w.M.line("> Cast: Cult Magus, Dart on Goblin", "tutorial");
  assert.equal(adv(w.magus), 3);
  w.combat.started = false;
  NEXT.push(cast(2, 0, { damage: 2 }));
  await w.M.line("> Cast: Cult Magus, Dart on Goblin", "tutorial");
  assert.equal(adv(w.magus), 3);
});

test("a dialog closed gives no Advantage; a Petty spell and another Lore bring none", async () => {
  const w = await world();
  w.magus.items.push(spell("Spark", { lore: "petty", cn: 0 }), spell("Thorn", { lore: "life", cn: 0 }));
  w.magus.itemTypes.spell.push(...w.magus.items.slice(-2));
  for (const s of ["Dart", "Spark", "Thorn"]) { NEXT.push(cast(2, 0, { damage: 2 })); await w.M.line(`> Cast: Cult Magus, ${s} on Goblin`, "tutorial"); }
  assert.equal(w.magus.system.status.advantage.value, 0);
  const dart = w.lambert.items.find((i) => i.name === "Dart"), proto = Object.getPrototypeOf(w.lambert);
  assert.ok(proto.setupCast);
  NEXT.push("closed");
  game.user = { ...game.users.get("uR"), targets: new Set([{ id: "tG", document: w.scene.tokens.get("tG") }]) };
  assert.equal(await w.lambert.setupCast(dart, {}), null);
  asTable();
  assert.equal(w.lambert.system.status.advantage.value, 0);
});

// ---- step 2a's overcasting: by Winds of Magic the system lowers the card's SL by what an overcast costs (its _overcast)
test("an overcast the player buys lowers the SL on the card: that is no new roll, and Total Power is not added twice", async () => {
  const w = await world();
  const bolt = w.lambert.items.find((i) => i.name === "Bolt");
  const m = castCard(w.lambert, bolt, cast(6, 4, { roll: 33, damage: 4, critical: "Critical Cast" }), { targets: ["tG"] });
  await PC.onCard(m);
  await PC.onOp({ op: "boon", id: m.id, boon: "power", from: "uR" });
  const r = m.system.test.result;
  assert.equal(r.overcast.available, 5, "2 and the tens die's 3");
  r.overcast.available = 3; r.SL = "+4"; r.overcast.usage.range.count = 1;   // the system's overcast: 2 SL for a step
  await PC.onCardChanged(m);
  assert.equal(r.overcast.available, 3, "the tens die is not added again");
  assert.equal(SAID.length, 0);
  await PC.onOp({ op: "apply", id: m.id, targets: ["tG"], from: "uR" });
  assert.match(last(), /\+6 SL/, "the DM reads the roll's own SL");
  assert.doesNotMatch(last(), /The roll changed/);
});

test("Fortune's +1 SL after an overcast starts from the whole SL, and a card rolled again uses no second ingredient", async () => {
  const w = await world();
  const seen = [];
  class CastTest { addSL(n) { seen.push([this.result.SL, n]); } }
  game.wfrp4e.rolls = { CastTest };
  D.patchSystem();
  const mine = Object.assign(new CastTest(), { actor: w.lambert, preData: { rollClass: "WomCastTest" }, result: { SL: "+4", overcast: { originalSL: 6 } } });
  mine.addSL(1);
  assert.deepEqual(seen, [["+6", 1]]);
  let used = 0;
  class Cast { constructor(context) { Object.assign(this, { actor: w.lambert, preData: { rollClass: "WomCastTest" }, context }); } async postTest() { if (!this.context.edited && !this.context.reroll) used++; } }
  const again = new Cast({ previousResult: { SL: "+4" } });
  for (const f of HOOKS["wfrp4e:rollCastTest"]) f(again);
  await again.postTest();
  assert.deepEqual([used, again.context.edited], [0, undefined]);
  const first = new Cast({});
  for (const f of HOOKS["wfrp4e:rollCastTest"]) f(first);
  await first.postTest();
  assert.equal(used, 1);
});

test("a player's card the Gamemaster window draws again still shows them their roll", async () => {
  const w = await world();
  magick(w.magus, 50);
  const bolt = w.lambert.items.find((i) => i.name === "Bolt");
  NEXT.push(skillRoll(1));
  const m = castCard(w.lambert, bolt, cast(6, 4, { damage: 4 }), { targets: ["tC"] });
  m.content = `<div data-hide="false">31 against 55</div>`;
  m.system.test.renderRollCard = async () => { m.content = m.content.replace(`data-hide="false"`, `data-hide="true"`); };
  m.update = async (d) => { Object.assign(m, d); };
  await PC.onCard(m);
  assert.match(m.content, /data-hide="false"/);
});
