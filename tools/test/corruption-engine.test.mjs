// Tests for Corruption's pure half (issue #92; brief project-files/briefs/corruption.md, "How to check it worked"):
// the points by Core p. 182, the line read, who is tested and who is refused, the grouped result line (complete, part
// owed, away), the private line, the owed rule at the limit (over and not rolled since; cleared by a roll; raised again
// by a new gain), and the contact list from a fight's record (melee blows both ways, wounded in melee, ranged only,
// none). The Foundry half is tools/test/corruption-foundry.test.mjs; the real check is dm-kit/build-test/corruption/.
// Run anywhere with Node 18+:  node --test tools/test/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const E = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/corruption-engine.js")).href);

test("pointsFor: the book's table (Core p. 182), as the system's own test writes it", () => {
  assert.equal(E.pointsFor("minor", { ok: true, sl: 0 }), 0);
  assert.equal(E.pointsFor("minor", { ok: false, sl: -3 }), 1);
  assert.equal(E.pointsFor("moderate", { ok: false, sl: 0 }), 2);
  assert.equal(E.pointsFor("moderate", { ok: true, sl: 1 }), 1, "a bare pass");
  assert.equal(E.pointsFor("moderate", { ok: true, sl: 2 }), 0);
  assert.equal(E.pointsFor("major", { ok: false, sl: -1 }), 3);
  assert.equal(E.pointsFor("major", { ok: true, sl: 1 }), 2);
  assert.equal(E.pointsFor("major", { ok: true, sl: 3 }), 1);
  assert.equal(E.pointsFor("major", { ok: true, sl: 4 }), 0);
  assert.equal(E.pointsFor("dire", { ok: false, sl: -1 }), 0);
});

test("readLine: strength, skill, who, source; everyone; the refusals of a bad line", () => {
  assert.deepEqual(E.readLine({ strength: "Minor", skill: "endurance", who: "everyone", source: "the warpstone shard" }),
    { strength: "minor", skill: "Endurance", who: "everyone", source: "the warpstone shard" });
  assert.deepEqual(E.readLine({ strength: "moderate", skill: "Cool", who: ["Miri", "Lambert"], source: "the daemon's gaze" }).who, ["Miri", "Lambert"]);
  assert.match(E.readLine({ strength: "dire", skill: "cool", who: "everyone", source: "x" }).error, /minor, moderate or major/);
  assert.match(E.readLine({ strength: "minor", skill: "Willpower", who: "everyone", source: "x" }).error, /Endurance .* or Cool/);
  assert.match(E.readLine({ strength: "minor", skill: "cool", who: [], source: "x" }).error, /who/);
  assert.match(E.readLine({ strength: "minor", skill: "cool", who: "everyone", source: "" }).error, /source/);
  assert.equal(E.whyText("minor", "the warpstone shard"), "Corruption (Minor): the warpstone shard");
});

test("pickWho: PCs by full or first name; an NPC or hireling refused; an unknown name fails the line; twice is once", () => {
  const pcs = [{ id: "aM", name: "Miri Starling" }, { id: "aG", name: "Gundrik Gimlisnev" }, { id: "aL", name: "Lambert Georgroch" }];
  const others = [{ id: "aH", name: "Hans the Hireling" }, { id: "aB", name: "Test Bandit" }];
  const r = E.pickWho(["miri", "Gundrik Gimlisnev", "Miri", "Hans the Hireling"], pcs, others);
  assert.deepEqual(r.pcs.map((p) => p.id), ["aM", "aG"]);
  assert.deepEqual(r.refused, ["Hans the Hireling"]);
  assert.equal(r.error, undefined);
  assert.match(E.pickWho(["Zed"], pcs, others).error, /no PC "Zed".*Miri, Gundrik, Lambert/);
  assert.deepEqual(E.pickWho(["Test Bandit"], pcs, others).refused, ["Test Bandit"]);
  const twins = [{ id: "a1", name: "Ana One" }, { id: "a2", name: "Ana Two" }];
  assert.match(E.pickWho(["Ana"], twins, []).error, /2 PCs answer to "Ana"/);
});

const group = (members) => ({ id: "g1", strength: "minor", skill: "Endurance", source: "the warpstone shard", space: "sandbox", at: 1, members });
const owed = (id, name, before = 2) => ({ actorId: id, name, state: "owed", before });

test("the grouped result line: complete, part owed, away; a member over the limit", () => {
  let g = group([owed("aM", "Miri Starling"), owed("aG", "Gundrik Gimlisnev"), { actorId: "aL", name: "Lambert Georgroch", state: "away" }]);
  assert.equal(E.pending(g).length, 2);
  g = E.landed(g, "aM", { result: { roll: 22, target: 35, sl: 1, ok: true }, gain: 0, now: 2, max: 6 });
  assert.equal(E.pending(g).length, 1);
  const part = E.groupLine(g);
  assert.match(part, /^\[Corruption so far, from the DM Helper: Minor, the warpstone shard \(Endurance\): Miri passed \(\+1 SL\), none\./);
  assert.match(part, /Gundrik has not rolled yet \(owed: never narrate a result, never roll it\)/);
  assert.match(part, /Lambert is away: not tested\./);
  assert.match(part, /the whole line comes again when the last has rolled/i);
  g = E.landed(g, "aG", { result: { roll: 71, target: 45, sl: -2, ok: false }, gain: 1, now: 3, max: 6 });
  const all = E.groupLine(g);
  assert.match(all, /^\[Corruption, from the DM Helper: Minor, the warpstone shard \(Endurance\): Miri passed \(\+1 SL\), none\. Gundrik failed \(-2 SL\), \+1, now 3 of 6\. Lambert is away: not tested\./);
  assert.match(all, /Code wrote the points and told each player privately: don't set Corruption or whisper the count\. Nobody typed this\.\]$/);
  assert.equal(E.landed(g, "aG", { result: { roll: 1, target: 45, sl: 4, ok: true }, gain: 0, now: 3, max: 6 }), g, "a member lands once");
  const over = E.landed(group([owed("aG", "Gundrik Gimlisnev", 6)]), "aG", { result: { roll: 90, target: 45, sl: -5, ok: false }, gain: 1, now: 7, max: 6 });
  assert.match(E.groupLine(over), /Gundrik failed \(-5 SL\), \+1, now 7 of 6: over the limit, the test for mutation opens for their player\./);
  assert.match(E.groupLine(E.landed(group([owed("aM", "Miri Starling")]), "aM", { result: { roll: 40, target: 40, sl: 0, ok: true }, gain: 0, now: 2, max: 6 })), /Miri passed \(\+0 SL\), none/);
});

test("a member whose test was dropped unrolled: no longer pending, named in the line", () => {
  let g = group([{ ...owed("aM", "Miri Starling"), entryId: "o1" }, { ...owed("aG", "Gundrik Gimlisnev"), entryId: "o2" }]);
  g = E.landed(g, "aM", { result: { roll: 22, target: 35, sl: 1, ok: true }, gain: 0, now: 2, max: 6 });
  assert.equal(E.dropped(g, ["o9"]), g, "an entry of no member changes nothing");
  assert.equal(E.dropped(g, ["o1"]), g, "a member who rolled is not dropped");
  const d = E.dropped(g, ["o2"]);
  assert.equal(E.pending(d).length, 0);
  assert.match(E.groupLine(d), /^\[Corruption, from the DM Helper: .*Miri passed \(\+1 SL\), none\. Gundrik's test was dropped unrolled: no result\. Code wrote/);
});

test("doAnswer: who opened, who is away, who was refused; nobody tested", () => {
  const g = group([owed("aM", "Miri Starling"), owed("aG", "Gundrik Gimlisnev"), { actorId: "aL", name: "Lambert Georgroch", state: "away" }]);
  const a = E.doAnswer(g, ["Hans"]);
  assert.match(a, /^ok: Corruption tests open for Miri and Gundrik \(owed until rolled\)/);
  assert.match(a, /Lambert is away: not tested/);
  assert.match(a, /Hans refused: not a player's character \(NPC Corruption is not tracked\)/);
  assert.match(a, /one line comes when the last has rolled/);
  assert.ok(a.length <= 600);
  assert.match(E.doAnswer(group([{ actorId: "aL", name: "Lambert Georgroch", state: "away" }]), []), /^ok: nobody was tested: Lambert is away/);
  assert.match(E.doAnswer(group([]), ["Hans", "Test Bandit"]), /^refused: Hans and Test Bandit are not player's characters: NPC Corruption is not tracked/);
  assert.match(E.doAnswer(group([]), ["Hans"]), /^refused: Hans is not a player's character/);
});

test("the private line: how many more before the test for mutation", () => {
  assert.equal(E.privateLine({ value: 3, max: 6 }), "Corruption 3 of 6: 3 more before the test for mutation.");
  assert.equal(E.privateLine({ value: 6, max: 6 }), "Corruption 6 of 6: the next point brings the test for mutation.");
  assert.match(E.privateLine({ value: 7, max: 6 }), /^Corruption 7 of 6: over the limit, the test for mutation is yours to roll now\./);
});

test("the owed rule at the limit: over and not rolled since; cleared by a roll; raised again by a new gain", () => {
  assert.equal(E.mutateOwed({ value: 6, max: 6, mark: null }), false, "at the limit is not over it");
  assert.equal(E.mutateOwed({ value: 7, max: 6, mark: null }), true, "over and never rolled");
  assert.equal(E.mutateOwed({ value: 7, max: 6, mark: 7 }), false, "rolled at 7: nothing owed");
  assert.equal(E.mutateOwed({ value: 8, max: 6, mark: 7 }), true, "a new gain brings it again");
  assert.equal(E.mutateOwed({ value: 0, max: 0, mark: null }), false, "no limit read: nothing");
  assert.equal(E.markAfter({ value: 5, max: 6, mark: 7 }), null, "back under the limit: the mark goes");
  assert.equal(E.markAfter({ value: 8, max: 6, mark: 7 }), 7);
  assert.match(E.mutateText({ ok: false, value: 5, max: 6, wpb: 3 }), /Willpower Bonus \(3\) came off: Corruption now 5 of 6\. The mutation card went to their player: wait for their choice \(guide\/corruption\/mutation\.md\)/);
  assert.match(E.mutateText({ ok: true, value: 8, max: 6 }), /Held off: Corruption stays 8 of 6, over the limit; the next gain brings the test again \(Core p\. 183\)/);
  assert.equal(E.mutateWhy({ value: 7, max: 6 }), "Corruption over the limit: 7 of 6");
});

test("strengthOf: the Corruption trait's own strength", () => {
  assert.equal(E.strengthOf({ name: "Corruption", system: { specification: { value: "Minor" } } }), "minor");
  assert.equal(E.strengthOf({ name: "Corruption (Moderate)", system: { specification: { value: "" } } }), "moderate");
  assert.equal(E.strengthOf({ name: "Corruption", system: { specification: { value: "" } } }), null);
  assert.equal(E.isTaint({ type: "trait", name: "Corruption", system: {} }), true);
  assert.equal(E.isTaint({ type: "trait", name: "Corruption", system: { disabled: true } }), false);
  assert.equal(E.isTaint({ type: "talent", name: "Corruption" }), false);
  assert.equal(E.isTaint({ type: "trait", name: "Corrosive Blood" }), false);
});

const info = (a, d, more = {}) => ({ attacker: { tokenId: a }, defender: { tokenId: d }, item: { ranged: false }, winner: "attacker", wounds: 0, crits: [], ...more });
test("blowOf: a blow's who and how from the fight engine's settled facts; a > Damage: line is none", () => {
  assert.deepEqual(E.blowOf(info("tG", "tM1", { wounds: 4 })), { a: "tG", d: "tM1", ranged: false, wounds: 4, atkWounded: false });
  assert.equal(E.blowOf(info("tL", "tM2", { item: { ranged: true } })).ranged, true);
  assert.equal(E.blowOf(info("tL", "tM2", { crits: [{ on: "attacker" }] })).atkWounded, true);
  assert.equal(E.blowOf({ attacker: { tokenId: null }, defender: { tokenId: "tM" }, item: null }), null);
});

test("the contact list from a fight's record: melee both ways, wounded in melee, ranged only, none", () => {
  const pcs = [{ id: "tG", name: "Gundrik Gimlisnev" }, { id: "tM", name: "Miri Starling" }, { id: "tL", name: "Lambert Georgroch" }, { id: "tS", name: "Sigrid Holt" }];
  const tainted = [{ id: "tX1", name: "Mutant 1", strength: "minor" }, { id: "tX2", name: "Mutant 2", strength: "minor" }];
  const blows = [
    E.blowOf(info("tG", "tX1")), E.blowOf(info("tX1", "tG", { winner: "defender" })),     // Gundrik and Mutant 1, both ways
    E.blowOf(info("tX2", "tM", { wounds: 3 })),                                           // Mutant 2 wounded Miri in melee
    E.blowOf(info("tL", "tX2", { item: { ranged: true }, wounds: 5 })),                   // Lambert shot Mutant 2
    E.blowOf(info("tS", "tX1")),                                                          // Sigrid struck at Mutant 1
  ];
  const f = E.contactFacts({ pcs, tainted, blows });
  assert.deepEqual(f.find((p) => p.id === "tG").melee, [{ name: "Mutant 1", how: "traded" }]);
  assert.deepEqual(f.find((p) => p.id === "tM").melee, [{ name: "Mutant 2", how: "wounded" }]);
  assert.deepEqual(f.find((p) => p.id === "tL").melee, []);
  assert.deepEqual(f.find((p) => p.id === "tL").ranged, ["Mutant 2"]);
  const line = E.taintedLine({ tainted, facts: f });
  assert.match(line, /^\[Fight's end, from the DM Helper: Tainted: Mutant 1 and Mutant 2 \(Corruption, Minor\)\./);
  assert.match(line, /Gundrik traded melee blows with Mutant 1\./);
  assert.match(line, /Miri was wounded by Mutant 2 in melee\./);
  assert.match(line, /Lambert: no contact \(only at range, with Mutant 2\)\./);
  assert.match(line, /Sigrid struck at Mutant 1 in melee\./);
  assert.match(line, /A test is for real contact only \(Enemy in Shadows, How Much Corruption\?\): `> Do: corruption minor, endurance, Gundrik and Miri and Sigrid, contact with Mutant 1 and Mutant 2`/);
  assert.match(line, /Nothing was started by code\. Nobody typed this\.\]$/);
  // attacked but not wounded; nobody touched anything
  const g2 = E.contactFacts({ pcs: pcs.slice(0, 1), tainted, blows: [E.blowOf(info("tX1", "tG", { winner: "defender" }))] });
  assert.match(E.taintedLine({ tainted, facts: g2 }), /Gundrik was attacked by Mutant 1 in melee\./);
  const none = E.taintedLine({ tainted, facts: E.contactFacts({ pcs: pcs.slice(2, 3), tainted, blows: [] }) });
  assert.match(none, /Lambert: no contact\./);
  assert.match(none, /Nobody had real contact: no test now \(searching the bodies after would be\)/);
  assert.doesNotMatch(none, /> Do: corruption/);
  // strengths: the strongest among those touched; none tainted or no PCs: no line
  const mixed = [{ id: "tX1", name: "Mutant 1", strength: "minor" }, { id: "tD", name: "Daemonette", strength: "moderate" }];
  const fm = E.contactFacts({ pcs: pcs.slice(0, 1), tainted: mixed, blows: [E.blowOf(info("tG", "tD"))] });
  const lm = E.taintedLine({ tainted: mixed, facts: fm });
  assert.match(lm, /Tainted: Mutant 1 \(Corruption, Minor\); Daemonette \(Corruption, Moderate\)\./);
  assert.match(lm, /`> Do: corruption moderate, endurance, Gundrik, contact with Daemonette`/);
  // each PC at the strongest they touched themselves: one line per strength, the strongest first
  const f2 = E.contactFacts({ pcs: pcs.slice(0, 2), tainted: mixed, blows: [E.blowOf(info("tG", "tD")), E.blowOf(info("tM", "tX1"))] });
  assert.match(E.taintedLine({ tainted: mixed, facts: f2 }),
    /: `> Do: corruption moderate, endurance, Gundrik, contact with Daemonette` and `> Do: corruption minor, endurance, Miri, contact with Mutant 1`, if you judge it so/);
  assert.equal(E.taintedLine({ tainted: [], facts: fm }), null);
  assert.equal(E.taintedLine({ tainted, facts: [] }), null);
});
