// Summoned creatures on a mocked Foundry (issue #176 Build 1): a cast calls them up, whose they are, what they obey and when
// they go. The table of spells on its own: summon-engine.test.mjs. Their turns in a fight: summon-turns.test.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import * as A from "./summon-table.mjs";
import { raising, calm, flag, cast, passed, failed, last, PC, castCard, flagOn, at } from "./summon-table.mjs";

const line = async (w, text, r = {}) => { A.NEXT.push(cast(r)); await w.M.line(text, "tutorial"); await calm(); return last(); };
const doit = (a) => globalThis.MalusSummon.doSummon(a);
const buttons = (id = "uR") => { A.asPlayer(id); try { return globalThis.MalusMagic.offers(); } finally { A.asTable(); } };
const card = async (w, item, r = {}, o = {}) => { const m = castCard(w.lambert, item, { SL: "+3", ...r }, o); await PC.onCard(m); await calm(); return m; };
const send = async (m, q) => { const r = await PC.onOp({ op: "apply", id: m.id, from: "uR", ...q }); await calm(); return r; };
const told = () => A.S.lines.map((l) => l.text).join("\n");

test("an NPC's Raise Dead with no fight: SL + 1 Skeletons at the place named, Prone, on their caster's side, the DM's to play", async () => {
  const w = await raising();
  w.learn(w.magus, "Raise Dead");
  const said = await line(w, "> Cast: Cult Magus, Raise Dead at the well", { SL: "+3" });
  assert.match(said, /The summoning: Four Skeletons are here now, at the well, Prone, until sunrise\. They are yours to play, on Cult Magus's side\./);
  assert.doesNotMatch(said, /No scripted effect|No target was named/);
  assert.deepEqual(w.up().map((t) => [t.name, t.disposition, !!t.actor.conds.prone, flag(t).lent]), [1, 2, 3, 4].map((i) => [`Skeleton ${i}`, -1, true, false]));
  assert.equal(w.rec().ends.time, 30 * 3600, "the next six in the morning");
  assert.match(globalThis.MalusMagic.statusLine(w.scene), /Four Skeletons of Cult Magus, until sunrise/);
});

test("in a fight they rise at the end of the Round, join on one Initiative and act from the next", async () => {
  const w = await raising({ fight: true });
  w.learn(w.magus, "Raise Dead");
  const said = await line(w, "> Cast: Cult Magus, Raise Dead", { SL: "+1" });
  assert.match(said, /Two Skeletons rise at the end of this Round around Cult Magus, Prone, until sunrise\./);
  assert.equal(w.up().length, 0);
  w.combat.round = 3;                                      // the tracker is on the next Round as the last one is settled
  w.ends(2);
  await calm(20);
  assert.equal(w.up().length, 2);
  assert.deepEqual(A.JOINED[0][0], ["Skeleton 1", "Skeleton 2"]);
  assert.deepEqual(w.rec().from, { fight: w.combat.id, round: 3 });
  assert.match(told(), /End of Round 2, Raise Dead \(Cult Magus\): Two Skeletons are here now.*They are on the tracker at Initiative 35, all on one turn, and act this Round\./);
});

test("the caster killed before they rise: nobody comes", async () => {
  const w = await raising({ fight: true });
  w.learn(w.magus, "Raise Dead");
  await line(w, "> Cast: Cult Magus, Raise Dead", { SL: "+1" });
  w.magus.system.status.wounds.value = 0;
  w.ends(2);
  await calm(20);
  assert.equal(w.up().length, 0);
  assert.match(told(), /Raise Dead \(Cult Magus\) is over before anything came: Cult Magus is down\./);
});

test("the extra column is bought once: one more batch, and a second step brings no more", async () => {
  const w = await raising();
  w.learn(w.magus, "Raise Dead");
  const said = await line(w, "> Cast: Cult Magus, Raise Dead", { SL: "+4", overcast: { originalSL: 4, usage: { other: { count: 2, current: 8 } } } });
  assert.equal(w.up().length, 9, "4 + 1, and 4 more");
  assert.match(said, /One extra batch at most/);
});

test("a player's Raise Dead waits for their click, not for a target; what rises is lent to them and the DM is told to leave it be", async () => {
  const w = await raising(), item = w.learn(w.lambert, "Raise Dead");
  const m = await card(w, item, {}, { targets: ["tG"] });
  assert.deepEqual(flagOn(m).waits, ["point"], "whoever they had targeted is no part of it");
  const [b] = buttons();
  assert.equal(b.label, "Raise Dead: click where they rise (4)");
  assert.match(globalThis.MalusMagic.statusLine(w.scene), /Lambert's Raise Dead is cast, not yet applied \(waits for their click on the map\)/);
  assert.match((await send(m, {})).text, /no spot on the map/);
  assert.match((await send(m, { point: { x: 95 * 50, y: 500 } })).text, /out of range: it reaches 50 yards/);
  await send(m, { point: { x: 42 * 50, y: 500 } });
  assert.equal(flagOn(m).state, "applied");
  assert.equal(w.up().length, 4);
  for (const t of w.up()) { assert.deepEqual(t.actor.ownership, { default: 0, uR: 3 }); assert.equal(flag(t).lent, true); assert.equal(t.disposition, 1); }
  assert.match(last(), /Four Skeletons are here now, where they clicked.*They are Lambert's player's to move and roll: never write "> Move:" or "> Attack:" for them\./);
  assert.equal(buttons().filter((x) => /click where/.test(x.label)).length, 0);
});

test("their player can tell them to wait and to come along; another player cannot", async () => {
  const w = await raising(), m = await card(w, w.learn(w.lambert, "Raise Dead"), { SL: "+1" });
  await send(m, { point: { x: 42 * 50, y: 500 } });
  const follows = () => w.up().map((t) => globalThis.MalusSummon.followsOf(t)?.name ?? null);
  assert.deepEqual(follows(), ["Lambert", "Lambert"]);
  const b = buttons().find((x) => /wait here/.test(x.label));
  assert.equal(b.label, "Two Skeletons: wait here");
  assert.deepEqual(buttons("uS"), []);
  const q = { do: "stay", rec: w.rec().id, tokens: [w.up()[0].id] };
  assert.match((await PC.onOp({ op: "summon", from: "uS", ...q })).text, /not your spell/);
  await PC.onOp({ op: "summon", from: "uR", ...q });
  assert.equal(globalThis.MalusNPC.stateOf(w.up()[0]).stay, true);
  await PC.onOp({ op: "summon", from: "uR", ...q, do: "come" });
  assert.equal(globalThis.MalusNPC.stateOf(w.up()[0]).stay, undefined);
});

test("the caster down: they fall and stay as remains, their player's hold on them goes, and a mended caster has none", async () => {
  const w = await raising(), m = await card(w, w.learn(w.lambert, "Raise Dead"), { SL: "+1" });
  await send(m, { point: { x: 42 * 50, y: 500 } });
  A.S.fallMs = 1;
  w.lambert.conds.unconscious = 1;
  for (const f of A.HOOKS.createActiveEffect) f({ parent: w.lambert, statuses: new Set(["unconscious"]) });
  await calm(30);
  assert.equal(w.rec(), undefined);
  assert.equal(w.up().length, 2, "their bones stay on the map");
  for (const t of w.up()) { assert.ok(t.actor.conds.dead && t.actor.conds.prone); assert.equal(t.actor.ownership.uR, 0); assert.equal(flag(t).remains, true); }
  assert.match(told(), /Raise Dead \(Lambert\) is over: Lambert is down\. Two Skeletons fall and stay as remains\./);
});

test("sunrise ends it, and a line of the DM's ends it before that", async () => {
  const w = await raising();
  w.learn(w.magus, "Raise Dead");
  await line(w, "> Cast: Cult Magus, Raise Dead", { SL: "+1" });
  game.time.worldTime = 29.9 * 3600;
  for (const f of A.HOOKS.updateWorldTime) f();
  await calm();
  assert.ok(w.rec());
  game.time.worldTime = 30 * 3600;
  for (const f of A.HOOKS.updateWorldTime) f();
  await calm();
  assert.equal(w.rec(), undefined);
  assert.match(told(), /is over: the sun is up\./);
  await line(w, "> Cast: Cult Magus, Raise Dead", { SL: "+0" });
  assert.match(await doit({ op: "end", who: "Cult Magus", spell: "Raise Dead", dispelled: true }), /^ok: Raise Dead \(Cult Magus\) is over: it was dispelled\. One Skeleton falls and stays as remains\./);
  assert.match(await doit({ op: "end", who: "Cult Magus" }), /^failed: Cult Magus has no such spell standing/);
});

test("Reanimate raises the nearest dead where they lie, flesh as Zombies and bones as Skeletons; rites and a dead PC are left", async () => {
  const w = await raising();
  w.learn(w.magus, "Reanimate");                           // Willpower Bonus 4 + SL
  Object.assign(w.tok("tZ"), at(30, 10));
  w.goblin.conds.dead = 1; w.orc.conds.dead = 1; w.ghoul.conds.dead = 1; w.lambert.conds.dead = 1;
  assert.match(await doit({ op: "rites", who: "Orc" }), /^ok: Orc is laid to rest/);
  assert.match(await doit({ op: "bodies", n: 2, bones: true, at: "the well" }), /^ok: 2 skeletons noted at the well/);
  const said = await line(w, "> Cast: Cult Magus, Reanimate", { SL: "+2" });
  assert.deepEqual(w.up().map((t) => t.name).sort(), ["Skeleton 1", "Skeleton 2", "Skeleton Skeleton", "Zombie Goblin"].sort());
  assert.deepEqual(A.AWAY.map((x) => x[0]).sort(), ["Goblin", "Skeleton"], "their own tokens are put away, not deleted");
  assert.match(said, /Four Undead are here now, Prone, until sunrise/);
  assert.match(said, /Lambert lies dead in its range too, a player's character: not raised\. Warn the table first; "> Do: summon raise Lambert"/);
  assert.equal(w.scene.flags["malus-narrator"].bodies.length, 0, "used up");
  assert.match(await doit({ op: "raise", who: "Lambert" }), /^ok: Zombie Lambert rises, Prone.*Their own sheet is not touched\./);
  assert.equal(w.up().length, 5);
  assert.match(await doit({ op: "raise", who: "Lambert" }), /^failed: no Reanimate/);
});

test("Reanimate with no body near says so", async () => {
  const w = await raising();
  w.learn(w.magus, "Reanimate");
  assert.match(await line(w, "> Cast: Cult Magus, Reanimate", { SL: "+0" }), /It could raise 4; there were 0 bodies in range/);
  assert.equal(w.rec(), undefined);
});

test("a daemon must be named; controlled it takes one command and goes back", async () => {
  const w = await raising();
  w.learn(w.magus, "Manifest Lesser Daemon", { lore: "daemonology" });
  assert.match(await line(w, "> Cast: Cult Magus, Manifest Lesser Daemon"), /can call Bloodletter of Khorne and Chaos Fury: write .*bring <one of them>.*Nothing was rolled/);
  A.NEXT.length = 0;
  A.TESTS.push(failed(-1), passed(3));                     // the daemon's Willpower first, then the caster's Channelling
  const said = await line(w, "> Cast: Cult Magus, Manifest Lesser Daemon, bring Bloodletter");
  assert.deepEqual(A.GIVEN.map((g) => [g.who, g.skill ?? g.characteristic]), [["Bloodletter of Khorne", "wp"], ["Cult Magus", "Channelling (Dhar)"]]);
  assert.match(said, /One Bloodletter of Khorne is here now.*Opposed Channelling \(Dhar\) .*it obeys\. Give it one command/);
  assert.match(await doit({ op: "order", who: "Bloodletter of Khorne", order: "burn the mill" }), /^ok: .*one command: "burn the mill"/);
  assert.match(globalThis.MalusMagic.statusLine(w.scene), /its one command: "burn the mill"/);
  assert.match(await doit({ op: "done", who: "Bloodletter of Khorne" }), /^ok: Manifest Lesser Daemon \(Cult Magus\) is over: its command is carried out\. One Bloodletter of Khorne is gone\./);
  assert.equal(w.up().length, 0);
});

test("control lost: it goes for its summoner first and is nobody's ally", async () => {
  const w = await raising();
  w.learn(w.magus, "Manifest Lesser Daemon", { lore: "daemonology" });
  A.TESTS.push(passed(2), passed(2));                      // even, and the same number to roll under: nobody won it
  const said = await line(w, "> Cast: Cult Magus, Manifest Lesser Daemon, bring Chaos Fury");
  assert.match(said, /control is lost\. It attacks Cult Magus first, then whoever is nearest/);
  assert.equal(w.up()[0].disposition, -1, "the party's foe, and by its flag everyone's (npc.js foes)");
  assert.equal(flag(w.up()[0]).hold, "feral");
  assert.match(await doit({ op: "done", who: "Chaos Fury" }), /^refused: Chaos Fury is under no one command \(it is out of control/);
});

test("a player's daemon: one button for each they may call; it does nothing until their own Test is rolled", async () => {
  const w = await raising(), m = await card(w, w.learn(w.lambert, "Manifest Lesser Daemon", { lore: "daemonology" }));
  assert.deepEqual(buttons().map((b) => b.label), ["Manifest Lesser Daemon: Bloodletter of Khorne", "Manifest Lesser Daemon: Chaos Fury"]);
  assert.match((await send(m, {})).text, /pick one first/);
  A.TESTS.push(failed(-1));
  await send(m, { pick: "Chaos Fury" });
  assert.match(last(), /the caster's Opposed Channelling \(Dhar\) Test is owed on their player's gold button: until it is rolled it does nothing/);
  assert.equal(w.rec().state, "control");
  const owed = A.GIVEN.at(-1);
  assert.equal(owed.asker, "summon");
  const words = await A.HANDLERS.summon({ entry: { data: owed.data }, result: passed(1) });
  assert.match(words, /it obeys\. The next words Lambert's player says to it are its one command/);
  assert.equal(w.rec().hold, "order");
  assert.equal(flag(w.up()[0]).lent, false, "the DM plays it out");
});

test("a spell that ends takes its own owed Test off, no other spell's", async () => {
  const w = await raising(), m = await card(w, w.learn(w.lambert, "Manifest Lesser Daemon", { lore: "daemonology" }));
  A.TESTS.push(failed(-1));
  await send(m, { pick: "Chaos Fury" });
  const daemon = w.rec(), gone = [];
  Object.assign(globalThis.MalusTests, { owed: (o) => (o?.asker === "summon" ? [{ id: "o1", asker: "summon", data: { kind: "control", id: daemon.id } }] : []), dropOwed: async (o) => { gone.push(o); return []; } });
  const dead = await card(w, w.learn(w.lambert, "Raise Dead"), { SL: "+0" });
  await send(dead, { point: { x: 42 * 50, y: 500 } });
  await doit({ op: "end", who: "Lambert", spell: "Raise Dead" });
  assert.deepEqual(gone, []);
  await doit({ op: "end", who: "Lambert", spell: "Manifest" });
  assert.deepEqual(gone, [{ id: "o1" }]);
});

test("King of the Wild waits for the DM's animal, then it is the player's; it goes when its Rounds are over", async () => {
  const w = await raising({ fight: true });
  const m = castCard(w.anna, w.learn(w.anna, "King of the Wild", { prayer: true, lore: "", target: "1" }), { outcome: "success", castOutcome: undefined }, { rollClass: "PrayerTest", token: "tA" });
  await PC.onCard(m); await calm();
  assert.equal(flagOn(m).state, "applied", "nothing for the player to pick: no button to be stuck on");
  assert.match(last(), /Which one is yours to say: "> Do: summon animal Sister Anna, <creature>".*Wolf, Bear, Snake, Giant Rat and Giant Spider/);
  assert.match(await doit({ op: "animal", who: "Sister Anna", creature: "Dragon" }), /^refused: no owned sheet "Dragon"/);
  assert.match(await doit({ op: "animal", who: "Sister Anna", creature: "a Wolf" }), /^ok: One Wolf is here now.*for 5 Rounds|^ok: One Wolf is here now.*5 Rounds/);
  assert.equal(w.up()[0].actor.ownership.uS, 3);
  const until = w.rec().ends.last;
  w.combat.round = until + 1; w.ends(until - 1); await calm(20);
  assert.equal(w.up().length, 1);
  w.ends(until); await calm(20);
  assert.equal(w.up().length, 0);
  assert.match(told(), /King of the Wild \(Sister Anna\) is over: it has run its time\. One Wolf is gone\./);
});

test("Creeping Menace: a swarm beside each target, Engaged at once, code's to play", async () => {
  const w = await raising({ fight: true });
  w.learn(w.magus, "Creeping Menace", { target: "1", lore: "witchcraft" });
  A.NEXT.length = 0;
  assert.match(await line(w, "> Cast: Cult Magus, Creeping Menace, bring Giant Rat"), /goes at somebody/);
  A.NEXT.length = 0;
  const said = await line(w, "> Cast: Cult Magus, Creeping Menace on Lambert and Sister Anna, bring Giant Rat");
  assert.match(said, /Two swarms are here now, beside Lambert and Sister Anna/i);
  assert.match(said, /Code attacks with them on their own turn.*Each is Engaged with its target at once/);
  assert.equal(said.match(/Code attacks with/g).length, 1, "said once");
  assert.deepEqual(w.rec().tokens.map((t) => t.target), ["tL", "tA"]);
  assert.equal(A.MADE.at(-1).sheet.name, "Giant Rat Swarm");
});

test("Vanhel's Call: the nearest Undead of the caster's side, a choice that must be made, and nothing by the numbers outside a fight", async () => {
  const w = await raising();
  w.learn(w.magus, "Vanhel's Call");
  Object.assign(w.tok("tZ"), at(12, 10));
  assert.match(await line(w, "> Cast: Cult Magus, Vanhel's Call"), /gives each of them one thing: write .*move" or/);
  A.NEXT.length = 0;
  assert.match(await line(w, "> Cast: Cult Magus, Vanhel's Call, action"), /One of up to 3 Undead get a free Action now, in range of Cult Magus: Skeleton\. No fight is running/);
});

test("their caster on a new map: they come along beside them, one told to wait stays, and all still end on time", async () => {
  const w = await raising(), m = await card(w, w.learn(w.lambert, "Raise Dead"), { SL: "+1" });
  await send(m, { point: { x: 42 * 50, y: 500 } });
  const [first] = w.up();
  first.flags.world = { malusState: { stay: true } };
  const next = A.flagged({ id: "s2", name: "Road", flags: {}, grid: { size: 100, distance: 2, units: "yd" }, walls: [], dimensions: w.scene.dimensions });
  next.tokens = new A.Coll();
  next.createEmbeddedDocuments = async (_k, docs) => docs.map((d) => { const src = w.up().find((t) => t.name === d.name), t = A.token({ ...d, id: `r${d.name}`, actor: src.actor, parent: next }); t.update = async (u) => Object.assign(t, u); next.tokens.push(t); return t; });
  game.scenes.push(next);
  const td = A.token({ id: "tL2", name: "Lambert", actor: w.lambert, parent: next, x: 300, y: 300 });
  next.tokens.push(td);
  await globalThis.MalusSummon.arrive(td);
  assert.deepEqual([...next.tokens].map((t) => t.name), ["Lambert", "Skeleton 2"]);
  assert.deepEqual(w.rec().tokens.map((t) => t.sceneId), ["s1", "s2"]);
  assert.match(await doit({ op: "end", who: "Lambert" }), /Two Skeletons fall/);
});

test("a caster with no token, or no sheet for it, is told as it is", async () => {
  const w = await raising(), item = w.learn(w.magus, "Howl of the Wolf", { prayer: true, lore: "" });
  assert.match(await line(w, "> Pray: Cult Magus, Howl of the Wolf"), /One White Wolf is here now/);
  A.OWNED.splice(A.OWNED.indexOf("Wolf"), 1);
  try { assert.match(await line(w, "> Pray: Cult Magus, Howl of the Wolf"), /no owned sheet for it \(White Wolf and Wolf\).*Nothing was rolled/); } finally { A.OWNED.push("Wolf"); A.NEXT.length = 0; }
  assert.ok(item);
});
