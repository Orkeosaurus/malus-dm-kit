// A foe's blow at a player character who lies Unconscious (#113, brief magi-vote.md parts H and I): held, voted on by the
// bridge, and a killing blow lands a Turn after its warning. Through npcAttack, the DM's own line, on a small Foundry; the
// bridge is a stand-in that answers as bridge_vote.magi_op does.
import { test } from "node:test";
import assert from "node:assert/strict";

globalThis.setInterval = () => ({ unref() {} });   // the engine's poll of the DM's replies is not wanted here
const F = await import("../../dm-kit/voice/foundry-module/malus-narrator/fight.js");

class Coll extends Map {
  get contents() { return [...this.values()]; }
  [Symbol.iterator]() { return this.values(); }
  find(fn) { return this.contents.find(fn); }
  filter(fn) { return this.contents.filter(fn); }
  some(fn) { return this.contents.some(fn); }
}
let W = null, seq = 0;

function actor(name, { type = "npc", wounds = 12, conds = [], player = null, ranged = false } = {}) {
  const item = { id: "w1", type: "weapon", name: ranged ? "Bow" : "Club", system: { isMelee: !ranged, isRanged: ranged, isEquipped: true, weaponGroup: { value: ranged ? "bow" : "basic" } } };
  const a = { id: `a-${name}`, uuid: `Actor.${name}`, name, type, conds: new Map(), itemTypes: { weapon: [item], trait: [], skill: ranged ? [{ name: "Ranged (Bow)", system: { advances: { value: 5 } } }] : [] },
    system: { status: { wounds: { value: wounds, max: 12 }, advantage: { value: 0 }, fate: { value: 2 } } }, flags: {}, getFlag: () => undefined, has: () => null,
    get effects() { return [...this.conds].map(([k, id]) => ({ id, isCondition: true, conditionId: k, name: k[0].toUpperCase() + k.slice(1) })); },
    hasCondition(k) { return this.effects.find((e) => e.conditionId === k); },
    testUserPermission: (u) => u.id === player,
    async setupWeapon() { W.rolls.push(name); return null; } };      // the engine's roll begins here: none is played out
  for (const c of conds) a.conds.set(c, `${c}${++seq}`);
  return a;
}
// engaged: pairs of names; far: yards between the foe and whoever lies there
function world({ answer = { ok: true, does: "finish", text: "It turns on Lambert." }, fight = true, away = false, engaged = [], far = 0, walk = 8, extra = [], ogre = {} } = {}) {
  const scene = { id: "s1", name: "The Yard", active: true, tokens: new Coll() };
  const people = [actor("Ogre", ogre), actor("Lambert (Tutorial)", { type: "character", wounds: 0, conds: ["unconscious", "prone"], player: "u1" }),
    actor("Miri", { type: "character", player: "u2" }), actor("Goblin"), ...extra];
  for (const a of people) {
    const id = `t-${a.name.split(" ")[0]}`;
    scene.tokens.set(id, { id, name: a.name, actor: a, actorId: a.id, parent: scene, hidden: false, flags: {}, getFlag(s, k) { return this.flags[k]; },
      async setFlag(s, k, v) { this.flags[k] = structuredClone(v); }, async unsetFlag(s, k) { delete this.flags[k]; } });
  }
  const tok = (n) => scene.tokens.get(`t-${n}`);
  const turns = ["Ogre", "Miri", "Goblin"].map((n) => ({ id: `cb-${n}`, tokenId: `t-${n}`, name: n, actor: tok(n).actor, isDefeated: false }));
  const combat = { id: "c1", started: true, scene, round: 2, turn: 0, turns, combatants: { find: (fn) => turns.find(fn), some: (fn) => turns.some(fn), [Symbol.iterator]: () => turns[Symbol.iterator]() },
    get combatant() { return this.turns[this.turn]; }, getFlag: () => undefined };
  W = { scene, combat, tok, rolls: [], asked: [], sent: [], hooks: [], pairs: engaged, answer };
  const gm = { id: "gm", name: "Gamemaster", isGM: true, active: true, isSelf: true, targets: new Set() };
  const users = [gm, { id: "u1", name: "Riki", isGM: false, active: !away }, { id: "u2", name: "Sable", isGM: false, active: true }];
  users.activeGM = gm;
  globalThis.Hooks = { on: () => {}, callAll: (n, x) => W.hooks.push([n, x]) };
  globalThis.fromUuidSync = (u) => people.find((a) => a.uuid === u) ?? null;
  globalThis.fetch = async (url, o) => {
    if (!String(url).endsWith("/magi")) return { json: async () => ({}) };
    const q = JSON.parse(o.body);
    if (q.warned != null) return { json: async () => ({ ok: true, heard: W.heard }) };
    W.asked.push(q);
    if (W.meanwhile) W.meanwhile();
    if (W.answer instanceof Error) throw W.answer;
    return { json: async () => W.answer };
  };
  globalThis.game = { user: gm, users, scenes: Object.assign(new Coll([["s1", scene]]), { active: scene }), combats: fight ? [combat] : [], messages: new Coll(), actors: new Coll(people.map((a) => [a.id, a])),
    settings: { get: (m, k) => (k === "fightEngine" ? true : undefined) }, socket: { on: () => {}, emit: (c, x) => W.sent.push(x) }, i18n: { localize: (k) => k } };
  globalThis.MalusNPC = { rules: { REACH_YARDS: 2 }, inReach: () => far === 0, gap: () => far + 2, sheetFacts: () => ({ allowance: { walk } }), sheetsFor: () => [],
    turnSheet: (t) => `${t.name}: Wounds 12/12.`, engagedWith: (t) => W.pairs.filter((p) => p.includes(t.name.split(" ")[0])).map((p) => tok(p.find((n) => n !== t.name.split(" ")[0]))),
    foes: (a, b) => a.actor.type !== b.actor.type, pcTokens: () => scene.tokens.filter((t) => t.actor.type === "character") };
  F.initFight();
  globalThis.MalusFight.quiet = true;
  globalThis.MalusFight.lines = [];
  return W;
}
const LINE = "> Attack: Ogre on Lambert (Tutorial)";
async function say(line = LINE) {
  const n = globalThis.MalusFight.lines.length;
  await F.npcAttack(F.parseAttackLine(line), "tutorial");
  return globalThis.MalusFight.lines.slice(n).map((l) => l.text).join("\n");
}
const sheet = () => globalThis.MalusFight.threatLine(W.tok("Ogre"));
const deaths = () => W.sent.filter((m) => m.optionsMoment?.kind === "death");

test("a blow at an unconscious character rolls nothing: the bridge is asked, with the table as it stands", async () => {
  world();
  const s = await say();
  assert.deepEqual(W.rolls, []);
  assert.deepEqual(W.asked, [{ mode: "tutorial", by: "code", foe: "Ogre", pc: "Lambert", standing: ["Miri"], facts: "Ogre: Wounds 12/12.",
    pcs: [{ name: "Lambert", wounds: "0/12", conditions: ["Unconscious", "Prone"] }, { name: "Miri", wounds: "12/12", conditions: [] }] }]);
  assert.match(s, /^\[Fight, from the DM Helper\..*"> Attack: Ogre on Lambert \(Tutorial\)" waits: the MAGI voted on it\. It turns on Lambert\. Round 2\. Next: Miri's turn\.$/);
  assert.match(sheet(), /Its killing blow at Lambert was announced: "> Attack: Ogre on Lambert \(Tutorial\)" lands it on its next Turn\./);
  assert.deepEqual(deaths(), []);
});

test("finish: not again this Round, not on somebody else's Turn, then on its own next Turn with no roll", async () => {
  world();
  await say();
  assert.match(await say(), /did nothing: Ogre's blow at Lambert lands on its next Turn\./);
  Object.assign(W.combat, { round: 3, turn: 1 });
  assert.match(await say(), /lands on its own Turn, and it is Miri's now\./);
  W.combat.turn = 0;
  const s = await say();
  assert.match(s, /Ogre's blow \(Club\) kills Lambert where they lie Unconscious, with no roll \(Core p\. 169\)\. It is Death, and nobody has chosen yet: .*"> Do: fate Lambert, another day".*"> Do: fate Lambert, missed".* Round 3\. Next: Miri's turn\./);
  assert.equal(W.asked.length, 1, "one vote for the whole of it");
  assert.deepEqual(W.rolls, []);
  assert.equal(deaths().length, 1, "their player's window has the Fate offer");
  const [, facts] = W.hooks.find(([n]) => n === "malusFightSettled");
  assert.deepEqual([facts.attacker.tokenId, facts.defender.tokenId, facts.crits], ["t-Ogre", "t-Lambert", [{ on: "defender", death: true }]]);
  assert.equal(sheet(), "");
});

test("a threatened blow is stopped by whoever engages the foe, and is over then", async () => {
  world();
  await say();
  Object.assign(W.combat, { round: 3 });
  W.pairs = [["Ogre", "Miri"]];
  assert.match(sheet(), /Its killing blow at Lambert is stopped: Ogre is Engaged with Miri\./);
  assert.match(await say(), /did nothing: Ogre is Engaged with Miri, so no blow at Lambert now, and any warning of it is over\./);
  W.pairs = [];
  await say();
  assert.equal(W.asked.length, 2, "free again: a new vote, and a new warning");
  assert.deepEqual(deaths(), []);
});

test("a foe that is Broken, or a character carried out of its reach, stops it too; one it can walk to does not", async () => {
  world();
  await say();
  W.combat.round = 3;
  W.tok("Ogre").actor.conds.set("broken", "b1");
  assert.match(await say(), /Ogre is Broken, so no blow/);
  world({ far: 5 });
  await say();
  W.combat.round = 3;
  assert.match(await say(), /Lambert is 5 yd out of reach\. Put Ogre next to them with a "> Move:" line/);
  assert.notEqual(sheet(), "", "the threat stands");
  world({ far: 12 });
  await say();
  W.combat.round = 3;
  assert.match(await say(), /Lambert is 12 yd out of Ogre's reach, further than it can walk this Turn, so no blow/);
  assert.equal(sheet(), "");
});

test("it is forgotten when the character wakes, when the fight ends, and when they fall again", async () => {
  world();
  await say();
  const l = W.tok("Lambert").actor;
  l.conds.delete("unconscious");
  assert.equal(sheet(), "");
  l.conds.set("unconscious", "another");
  assert.equal(sheet(), "", "a second fall is a new question");
  world();
  await say();
  globalThis.game.combats = [];
  assert.equal(sheet(), "");
});

test("the one it threatened is out by Die Another Day: the foe's sheet names no blow at them", async () => {
  world();
  await say();
  globalThis.MalusNPC.isOut = (t) => t?.name === "Lambert (Tutorial)";
  assert.equal(sheet(), "");
});

test("leave: nothing is rolled, the foe still has its Action, and the answer holds while nothing changes", async () => {
  world({ answer: { ok: true, does: "leave", text: "Ogre leaves Lambert lying." } });
  assert.match(await say(), /waits: the MAGI voted on it\. Ogre leaves Lambert lying\.$/);
  W.combat.round = 3;
  assert.match(await say(), /did nothing: the MAGI's answer holds: Ogre leaves Lambert lying\./);
  assert.equal(W.asked.length, 1);
  W.tok("Miri").actor.conds.set("unconscious", "m1");
  await say();
  assert.equal(W.asked.length, 2, "nobody is left standing: asked anew");
  assert.deepEqual(W.asked[1].standing, []);
  assert.deepEqual(W.rolls, []);
});

test("a character Unconscious with Wounds left is no opponent that holds the foe, and neither is another who lies there", async () => {
  world({ engaged: [["Ogre", "Lambert"]] });
  assert.match(await say(), /waits: the MAGI voted on it\./);
  assert.match(sheet(), /was announced/);
  W.combat.round = 3;
  W.pairs = [["Ogre", "Lambert"], ["Ogre", "Miri"]];
  W.tok("Miri").actor.conds.set("unconscious", "m1");
  assert.match(await say(), /kills Lambert where they lie/);
});

test("no vote held, none that had a quorum, no bridge, or a refusal: the blow is rolled as ever", async () => {
  for (const answer of [{ ok: true, does: null, text: "" }, new Error("down"), { ok: false, why: "another vote is still running" }]) {
    world({ answer });
    await say();
    assert.deepEqual(W.rolls, ["Ogre"]);
    assert.equal(sheet(), "");
  }
});

test("no vote for a character who is awake at 0 Wounds, a dead one, an NPC, or a shot into the group", async () => {
  world();
  W.tok("Lambert").actor.conds.delete("unconscious");
  await say();
  world();
  W.tok("Lambert").actor.conds.set("dead", "d1");
  await say();
  world();
  W.tok("Goblin").actor.conds.set("unconscious", "g1");
  await say("> Attack: Ogre on Goblin");
  assert.deepEqual([W.asked, W.rolls], [[], ["Ogre"]]);
});

test("an away player's character is never struck, and a held foe calls no vote", async () => {
  world({ away: true });
  assert.match(await say(), /did nothing: Lambert's player is not at the table/);
  assert.deepEqual([W.asked, W.rolls], [[], []]);
  world({ engaged: [["Ogre", "Miri"]], answer: { ok: true, does: "stopped", text: "" } });
  assert.match(await say(), /Ogre is Engaged with Miri, so no blow at Lambert now/);
  assert.deepEqual([W.asked[0].stopped, W.rolls], [true, []]);
  world({ engaged: [["Ogre", "Miri"]], answer: { ok: true, does: null, text: "" } });
  await say();
  assert.deepEqual(W.rolls, ["Ogre"], "votes are switched off: as ever");
});

test("healed while the MAGI voted: nothing is threatened", async () => {
  world();
  W.meanwhile = () => W.tok("Lambert").actor.conds.delete("unconscious");
  assert.match(await say(), /Lambert is not Unconscious any more, so no blow/);
  assert.equal(sheet(), "");
});

test("with no fight on: the warning first, and the blow only once a player has answered it", async () => {
  world({ fight: false });
  await say();
  assert.match(await say(), /lands only after the warning is told and a player has answered it\./);
  W.heard = true;
  assert.match(await say(), /kills Lambert where they lie Unconscious.*No fight on the combat tracker\./);
  assert.deepEqual([deaths().length, W.asked.length], [1, 1]);
});

test("a warning given before the fight goes into it: no second vote, and no blow before a player has answered", async () => {
  world({ fight: false });
  await say();
  globalThis.game.combats = [W.combat];
  assert.match(sheet(), /was announced/);
  assert.match(await say(), /only after the warning is told/);
  W.heard = true;
  W.combat.turn = 1;
  assert.match(await say(), /lands on its own Turn, and it is Miri's now\./);
  W.combat.turn = 0;
  assert.match(await say(), /kills Lambert where they lie/);
  assert.equal(W.asked.length, 1);
});

test("who may be named as a foe: every NPC of the scene who is not down", () => {
  world();
  assert.deepEqual(globalThis.MalusFight.foeNames(W.scene), ["Ogre", "Goblin"]);
  W.tok("Goblin").actor.system.status.wounds.value = 0;
  assert.deepEqual(globalThis.MalusFight.foeNames(W.scene), ["Ogre"]);
});

test("the dice kill with no vote: one line of the engine asks the MAGI, and only a foe's written attack comes to it", async () => {
  const { readdirSync, readFileSync } = await import("node:fs");
  const dir = new URL("../../dm-kit/voice/foundry-module/malus-narrator/", import.meta.url);
  const with_ = (re) => readdirSync(dir).filter((f) => f.endsWith(".js") && re.test(readFileSync(new URL(f, dir), "utf8")));
  assert.deepEqual(with_(/\/magi`/), ["fight-finish.js"]);
  assert.deepEqual(with_(/blowAtFallen\(/), ["fight-attack.js", "fight-finish.js", "fight-whirl.js"]);   // (a foe's written Whirlwind, #178)
});
