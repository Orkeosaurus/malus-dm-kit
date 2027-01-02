// Tests for the NPC rules engine (issue #24, brief project-files/briefs/npc-state-movement.md, sections 5, 6, 8):
// malus-narrator/npc-rules.js, pure: plain facts in, plain answers out. Run anywhere with Node 18+:
//   node --test tools/test/
// The real check in Foundry is dm-kit/build-test/npc-movement/ in the PC step.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const R = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/npc-rules.js")).href);

// ---------- allowance (Core p. 165 Movement Table, pp. 167-169 Conditions, p. 342 Stride, p. 339 Flight)
test("allowance: Walk is 2 x Movement and Run 4 x, for Movement 0 to 10", () => {
  const table = [[0, 0, 0], [1, 2, 4], [3, 6, 12], [4, 8, 16], [5, 10, 20], [10, 20, 40]];
  for (const [m, walk, run] of table) {
    const a = R.allowance({ movement: m });
    assert.equal(a.walk, walk, `walk for M ${m}`);
    assert.equal(a.run, run, `run for M ${m}`);
    assert.equal(a.move, "normal");
    assert.equal(a.action, true);
  }
});

test("allowance: Stride makes Run 1.5 times; Flight N flies N yards", () => {
  assert.equal(R.allowance({ movement: 4, stride: true }).run, 24);
  assert.equal(R.allowance({ movement: 4, stride: true }).walk, 8);
  assert.equal(R.allowance({ movement: 4, flight: 60 }).fly, 60);
  assert.equal(R.allowance({ movement: 4 }).fly, 0);
});

test("allowance: what each Condition stops (Core pp. 167-169)", () => {
  const prone = R.allowance({ movement: 4, conditions: { prone: 1 } });
  assert.equal(prone.move, "stand"); assert.equal(prone.walk, 2); assert.equal(prone.run, 2); assert.equal(prone.action, true);
  const zero = R.allowance({ movement: 4, wounds: { value: 0, max: 12 }, conditions: ["prone"] });
  assert.equal(zero.move, "stand"); assert.equal(zero.walk, 2);
  assert.match(zero.notes.join(" "), /only crawl/);
  const stunned = R.allowance({ movement: 4, conditions: { stunned: 2 } });
  assert.equal(stunned.move, "half"); assert.equal(stunned.walk, 4); assert.equal(stunned.run, 8); assert.equal(stunned.action, false);
  for (const c of ["entangled", "surprised"]) {
    const a = R.allowance({ movement: 4, conditions: [c] });
    assert.equal(a.move, "none", c); assert.equal(a.walk, 0, c); assert.equal(a.run, 0, c);
  }
  assert.equal(R.allowance({ movement: 4, conditions: ["surprised"] }).action, false);
  assert.equal(R.allowance({ movement: 4, conditions: ["entangled"] }).action, true);
  const out = R.allowance({ movement: 4, conditions: ["unconscious"] });
  assert.equal(out.move, "none"); assert.equal(out.action, false);
  const broken = R.allowance({ movement: 4, conditions: ["broken"] });
  assert.equal(broken.move, "flee"); assert.equal(broken.run, 16);
  assert.match(broken.notes[0], /run away and hide/);
  assert.equal(R.allowance({ movement: 4, conditions: { prone: 0 } }).move, "normal", "a Condition at 0 is not there");
});

// ---------- what a move counts as, and the Turn's tally (section 5)
test("measureMove: Movement 4, moves of 6, 12 and 22 yards are a walk, a run, and stopped at 16 with 6 yd short", () => {
  const a = R.allowance({ movement: 4 });
  assert.deepEqual(R.measureMove({ yards: 6, allowance: a }), { as: "walk", allowed: 6, short: 0, limit: 8, total: 6 });
  assert.deepEqual(R.measureMove({ yards: 12, allowance: a }), { as: "run", allowed: 12, short: 0, limit: 16, total: 12 });
  assert.deepEqual(R.measureMove({ yards: 22, allowance: a }), { as: "run", allowed: 16, short: 6, limit: 16, total: 16 });
});

test("measureMove: two moves in one Turn share the allowance", () => {
  const a = R.allowance({ movement: 4 });
  const first = R.measureMove({ yards: 6, allowance: a });
  const second = R.measureMove({ yards: 12, allowance: a, used: first.total });
  assert.equal(second.as, "run"); assert.equal(second.allowed, 10); assert.equal(second.short, 2); assert.equal(second.total, 16);
  assert.equal(R.measureMove({ yards: 1, allowance: a, used: 16 }).allowed, 0);
});

test("measureMove: a flier off the ground goes by its Flight, whatever the word; walked and flown share the Move (#214)", () => {
  const a = R.allowance({ movement: 8, flight: 100 });
  assert.deepEqual(R.measureMove({ yards: 60, allowance: a, aloft: true }), { as: "fly", allowed: 60, short: 0, limit: 100, total: 60, flown: true });
  assert.equal(R.measureMove({ yards: 120, allowance: a, aloft: true, how: "run" }).short, 20);
  assert.equal(R.measureMove({ yards: 60, allowance: a, aloft: true, how: "charge" }).as, "charge");
  assert.equal(R.measureMove({ yards: 60, allowance: a }).limit, 32, "on the ground: its Run");
  assert.equal(R.usedFor({ moved: 16 }, a, true), 50, "half the Run walked is half the Flight");
  assert.equal(R.usedFor({ moved: 66, flew: 50 }, a, true), 100);
  assert.equal(R.usedFor({ moved: 50, flew: 50 }, a), 16, "and back on foot");
  assert.equal(R.usedFor({ moved: 12 }, a), 12);
  assert.equal(R.usedFor({ moved: 12, flew: 12 }, R.allowance({ movement: 8 })), 12, "its wings gone since: yards are yards");
});

test("chargeCheck: by air the Flight rating is its reach (Core p. 339, #214)", () => {
  const a = R.allowance({ movement: 8, flight: 100 });
  assert.deepEqual(R.chargeCheck({ yards: 80, movement: 8, allowance: a, flown: true }), { ok: true, advantage: true, reaches: true });
  assert.equal(R.chargeCheck({ yards: 80, movement: 8, allowance: a }).reaches, false);
  assert.equal(R.chargeCheck({ yards: 6, movement: 8, allowance: a, flown: true }).advantage, false, "under its Movement");
});

test("measureMove: a named walk stops at Walk; a fly uses Flight; no Move moves nothing; Prone only crawls", () => {
  const a = R.allowance({ movement: 4, flight: 30 });
  assert.equal(R.measureMove({ yards: 12, allowance: a, how: "walk" }).allowed, 8);
  assert.equal(R.measureMove({ yards: 40, allowance: a, how: "fly" }).allowed, 30);
  assert.equal(R.measureMove({ yards: 40, allowance: a, how: "fly" }).as, "fly");
  assert.equal(R.measureMove({ yards: 5, allowance: R.allowance({ movement: 4, conditions: ["entangled"] }) }).allowed, 0);
  const p = R.measureMove({ yards: 10, allowance: R.allowance({ movement: 4, conditions: ["prone"] }), how: "run" });
  assert.equal(p.allowed, 2); assert.equal(p.as, "crawl");
});

// ---------- in reach and Engaged (Core p. 159)
const tok = (id, x, y, more = {}) => ({ id, x, y, w: 100, h: 100, ...more });   // 100 px = 2 yd: one square
test("inReach: edges one square (2 yd) apart or less, and no wall between", () => {
  assert.equal(R.inReach(tok("a", 0, 0), tok("b", 100, 0)), true, "side by side");
  assert.equal(R.inReach(tok("a", 0, 0), tok("b", 200, 0)), true, "a square between");
  assert.equal(R.inReach(tok("a", 0, 0), tok("b", 260, 0)), false, "more than a square between");
  assert.equal(R.inReach(tok("a", 0, 0), tok("b", 100, 0), { wallBetween: true }), false);
});

test("inReach on a square scene (square grid build, part G): a neighbouring square, corners too; one empty square between is not", () => {
  const g = { grid: { square: true, size: 100 }, pxPerYard: 50 };
  assert.equal(R.inReach(tok("a", 0, 0), tok("b", 100, 0), g), true, "side by side");
  assert.equal(R.inReach(tok("a", 0, 0), tok("b", 100, 100), g), true, "corner square");
  assert.equal(R.inReach(tok("a", 0, 0), tok("b", 200, 0), g), false, "one empty square between");
  assert.equal(R.inReach(tok("a", 0, 0), tok("b", 200, 200), g), false, "one empty square between, on the diagonal");
  const big = tok("h", 100, 0, { w: 200, h: 200 });                  // a two-square token
  assert.equal(R.inReach(tok("a", 0, 0), big, g), true, "beside a two-square token");
  assert.equal(R.inReach(tok("a", 0, 200), big, g), true, "at its corner");
  assert.equal(R.inReach(tok("a", 0, 300), big, g), false, "a square below its corner");
  assert.equal(R.inReach(tok("a", 0, 0), tok("h2", 200, 0, { w: 200, h: 200 }), g), false, "a two-square token one square off");
  const g256 = { grid: { square: true, size: 256 } };                  // a ready map's own square size
  assert.equal(R.inReach(tok("a", 0, 0, { w: 256, h: 256 }), tok("b", 256, 256, { w: 256, h: 256 }), g256), true);
  assert.equal(R.inReach(tok("a", 0, 0, { w: 256, h: 256 }), tok("b", 512, 0, { w: 256, h: 256 }), g256), false);
  assert.equal(R.inReach(tok("a", 0, 0), tok("b", 100, 0), { ...g, wallBetween: true }), false);
  // judged on the squares the tokens stand on: a token a little off its square (a Shift-drag) still counts as its square
  assert.equal(R.inReach(tok("a", 0, 0), tok("b", 140, 30), g), true, "a foe pushed 40 px off the square beside");
  assert.equal(R.inReach(tok("a", 0, 0), tok("b", 240, 0), g), false, "a foe on the square past the empty one");
  // gridless stays as it was: 2 yards between edges in reach, 2.2 not
  assert.equal(R.inReach(tok("a", 0, 0), tok("b", 200, 0), { pxPerYard: 50 }), true);
  assert.equal(R.inReach(tok("a", 0, 0), tok("b", 210, 0), { pxPerYard: 50 }), false);
});

test("yardsToReach: how far to go to be in reach, 0 exactly where inReach says yes (#133)", () => {
  const g = { grid: { square: true, size: 100 }, pxPerYard: 50 };
  for (const [x, y, yards] of [[100, 0, 0], [100, 100, 0], [200, 0, 2], [300, 0, 4], [200, 100, 2], [140, 30, 0]]) {
    assert.equal(R.yardsToReach(tok("a", 0, 0), tok("b", x, y), g), yards, `squares, ${x},${y}`);
    assert.equal(R.inReach(tok("a", 0, 0), tok("b", x, y), g), yards === 0);
  }
  // a token smaller than a square (a rat, a halfling) counts as the square it stands in, on either side
  for (const w of [30, 50, 80]) for (const col of [-1, 1, 2]) {
    const small = tok("s", col * 100 + (100 - w) / 2, (100 - w) / 2, { w, h: w });
    assert.equal(R.yardsToReach(tok("a", 0, 0), small, g), col === 2 ? 2 : 0, `${w} px wide, column ${col}`);
    assert.equal(R.inReach(small, tok("a", 0, 0), g), col !== 2);
  }
  for (const [x, yards] of [[100, 0], [200, 0], [300, 2]]) assert.equal(R.yardsToReach(tok("a", 0, 0), tok("b", x, 0)), yards, `gridless, ${x}`);
});

test("engagedWith: a melee attack this Round or last, still in reach; standing beside a foe is not Engaged", () => {
  let rec = {};
  rec = R.noteMelee(rec, "bandit", "pc1", 2);
  assert.deepEqual(R.engagedWith(rec, "bandit", 2, ["pc1", "pc2"]), ["pc1"], "pc2 only stands beside it");
  assert.deepEqual(R.engagedWith(rec, "pc1", 2, ["bandit"]), ["bandit"], "both ways");
  assert.deepEqual(R.engagedWith(rec, "bandit", 3, ["pc1"]), ["pc1"], "the last Round still counts");
  assert.deepEqual(R.engagedWith(rec, "bandit", 4, ["pc1"]), [], "a full Round with no attack ends it");
  assert.deepEqual(R.engagedWith(rec, "bandit", 2, []), [], "out of reach");
  rec = R.noteMelee(rec, "pc1", "bandit", 4);
  assert.deepEqual(R.engagedWith(rec, "bandit", 4, ["pc1"]), ["pc1"], "a new attack renews it");
});

// ---------- Charge (Core p. 165)
test("chargeCheck: +1 Advantage only when the target began at least Movement yards away and within Run; refused when Engaged", () => {
  const a = R.allowance({ movement: 4 });
  assert.deepEqual(R.chargeCheck({ yards: 6, movement: 4, allowance: a, engaged: [] }), { ok: true, advantage: true, reaches: true });
  assert.deepEqual(R.chargeCheck({ yards: 3, movement: 4, allowance: a, engaged: [] }), { ok: true, advantage: false, reaches: true });
  assert.deepEqual(R.chargeCheck({ yards: 16, movement: 4, allowance: a, engaged: [] }), { ok: true, advantage: true, reaches: true });
  assert.deepEqual(R.chargeCheck({ yards: 20, movement: 4, allowance: a, engaged: [] }), { ok: true, advantage: false, reaches: false });
  const no = R.chargeCheck({ yards: 6, movement: 4, allowance: a, engaged: ["Gundrik"] });
  assert.equal(no.ok, false); assert.match(no.why, /Engaged with Gundrik/);
});

test("chargedThisTurn: true after a charge in this Turn, false on the next", () => {
  const turn = { combat: "c1", round: 2, turn: 3, moved: 6, how: "charge" };
  assert.equal(R.chargedThisTurn(turn, { combat: "c1", round: 2, turn: 3 }), true);
  assert.equal(R.chargedThisTurn(turn, { combat: "c1", round: 2, turn: 4 }), false);
  assert.equal(R.chargedThisTurn(turn, { combat: "c1", round: 3, turn: 3 }), false);
  assert.equal(R.chargedThisTurn({ ...turn, how: "run" }, { combat: "c1", round: 2, turn: 3 }), false);
  assert.equal(R.chargedThisTurn(null, { combat: "c1", round: 2, turn: 3 }), false);
});

// ---------- leaving while Engaged (Core p. 165, Relentless p. 142, Size p. 341, Swarm p. 342)
const pc = (name, advantage = 0, more = {}) => ({ id: name, name, advantage, pc: true, size: "avg", ...more });
test("leaveCheck: refused with no how, naming the ways", () => {
  const r = R.leaveCheck({ mover: { name: "Bandit 2", advantage: 1 }, foes: [pc("Gundrik", 0)], how: {} });
  assert.equal(r.ok, false);
  assert.match(r.why, /Engaged with Gundrik/); assert.match(r.why, /disengage/); assert.match(r.why, /flee/);
});

test("leaveCheck: disengage needs more Advantage than every foe, and drops it to 0", () => {
  const ok = R.leaveCheck({ mover: { name: "Bandit 2", advantage: 2 }, foes: [pc("Gundrik", 1), pc("Miri", 0)], how: { disengage: true } });
  assert.equal(ok.ok, true); assert.equal(ok.kind, "disengage"); assert.equal(ok.setAdvantage, 0);
  const tie = R.leaveCheck({ mover: { name: "Bandit 2", advantage: 1 }, foes: [pc("Gundrik", 1)], how: { disengage: true } });
  assert.equal(tie.ok, false); assert.match(tie.why, /Opposed Dodge\/Melee/); assert.match(tie.why, /has 1, Gundrik 1/);
});

test("leaveCheck: Relentless 2 keeps 2 Advantage and may Disengage with less than its foes", () => {
  const r = R.leaveCheck({ mover: { name: "Bandit 2", advantage: 3, relentless: 2 }, foes: [pc("Gundrik", 4)], how: { disengage: true } });
  assert.equal(r.ok, true); assert.equal(r.setAdvantage, 2);
  const low = R.leaveCheck({ mover: { name: "Bandit 2", advantage: 1, relentless: 2 }, foes: [pc("Gundrik", 4)], how: { disengage: true } });
  assert.equal(low.ok, true); assert.equal(low.setAdvantage, 1);
  const none = R.leaveCheck({ mover: { name: "Bandit 2", advantage: 0, relentless: 2 }, foes: [pc("Gundrik", 4)], how: { disengage: true } });
  assert.equal(none.ok, false);
});

test("leaveCheck: disengage, won leaves Advantage alone; disengage, charge counts as a charge", () => {
  const won = R.leaveCheck({ mover: { name: "Bandit 2", advantage: 0 }, foes: [pc("Gundrik", 3)], how: { disengage: true, won: true } });
  assert.equal(won.ok, true); assert.equal(won.kind, "won"); assert.equal(won.setAdvantage, undefined);
  const ch = R.leaveCheck({ mover: { name: "Bandit 2", advantage: 2 }, foes: [pc("Gundrik", 0)], how: { disengage: true, charge: true } });
  assert.equal(ch.ok, true); assert.equal(ch.pace, "charge"); assert.equal(ch.setAdvantage, 0);
});

test("leaveCheck: flee waits for every Engaged foe's free attack, or 'no free attack' gives that foe its +1 Advantage", () => {
  const foes = [pc("Gundrik", 0, { free: true }), { id: "wolf", name: "Wolf", advantage: 0, free: false, size: "avg" }];
  const wait = R.leaveCheck({ mover: { name: "Bandit 2", advantage: 0 }, foes, how: { flee: true } });
  assert.equal(wait.ok, false); assert.match(wait.why, /Wolf/); assert.match(wait.why, /> Attack: Wolf on Bandit 2, free/);
  assert.doesNotMatch(wait.why, /Attack: Gundrik|Test for Gundrik/, "Gundrik's free attack is on record");
  const pcWait = R.leaveCheck({ mover: { name: "Bandit 2" }, foes: [pc("Miri", 0)], how: { flee: true } });
  assert.match(pcWait.why, /> Test for Miri: Attack on Bandit 2, free/);
  const go = R.leaveCheck({ mover: { name: "Bandit 2", advantage: 0 }, foes, how: { flee: true, noFree: true } });
  assert.equal(go.ok, true); assert.equal(go.kind, "flee"); assert.deepEqual(go.foesGain, ["wolf"]);
  const all = R.leaveCheck({ mover: { name: "Bandit 2" }, foes: [pc("Gundrik", 0, { free: true })], how: { flee: true } });
  assert.equal(all.ok, true); assert.deepEqual(all.foesGain, []);
});

test("leaveCheck: a larger creature and a Swarm leave freely; nobody Engaged leaves freely", () => {
  assert.equal(R.leaveCheck({ mover: { name: "Troll", size: "lrg" }, foes: [pc("Gundrik")], how: {} }).kind, "size");
  assert.equal(R.leaveCheck({ mover: { name: "Troll", size: "lrg" }, foes: [pc("Gundrik"), { id: "o", name: "Ogre", size: "lrg" }], how: {} }).ok, false);
  assert.equal(R.leaveCheck({ mover: { name: "Rats", swarm: true }, foes: [pc("Gundrik")], how: {} }).kind, "swarm");
  assert.equal(R.leaveCheck({ mover: { name: "Bandit" }, foes: [], how: {} }).kind, "free");
});

// ---------- the turn sheet (section 6)
const banditFacts = () => ({
  name: "Bandit 2", wounds: { value: 9, max: 12 }, advantage: 1, movement: 4, allowance: R.allowance({ movement: 4 }),
  engaged: [], reach: [{ name: "Gundrik", yards: 6 }, { name: "Miri", yards: 14 }, { name: "Lambert", yards: 22 }],
  traits: [], next: "goes for the smallest; gives up when alone" });
test("turnSheet: a fixture foe's sheet has every part and stays under 320 characters", () => {
  const s = R.turnSheet(banditFacts());
  assert.ok(s.length < 320, `${s.length} chars: ${s}`);
  for (const part of ["Bandit 2:", "Wounds 9/12", "Adv 1", "Walk 8, Run 16 yd", "Engaged with: nobody", "Gundrik 6 yd (walk, or charge for +1 Adv)",
    "Miri 14 (run, or charge for +1 Adv)", "Lambert 22 (not this Turn)", "Plan: goes for the smallest; gives up when alone"]) {
    assert.ok(s.includes(part), `missing "${part}" in: ${s}`);
  }
  assert.doesNotMatch(s, /PAST HALF/);
});

test("turnSheet: a Bestial wolf past half Wounds says so; Prone and Engaged show what they stop and how to leave", () => {
  const s = R.turnSheet({ name: "Wolf", wounds: { value: 4, max: 10 }, advantage: 0, movement: 9,
    allowance: R.allowance({ movement: 9, conditions: ["prone"] }), engaged: [{ name: "Lambert", advantage: 1 }],
    reach: [{ name: "Lambert", yards: 0 }], traits: ["Bestial", "Night Vision"], next: "" });
  assert.match(s, /Wounds 4\/10, PAST HALF/);
  assert.match(s, /Bestial: flees below half Wounds/);
  assert.match(s, /Prone: its Move only stands it up/);
  assert.match(s, /Engaged with: Lambert/);
  assert.match(s, /To leave Lambert: Disengage needs more Advantage \(has 0, Lambert 1\)/);
  assert.match(s, /Night Vision/, "a trait not in the table is named only");
  assert.match(s, /Plan: none set/);
});

test("turnSheet: a PC no yards off but not in reach is said with what is between, never as in reach (#133)", () => {
  const s = R.turnSheet({ ...banditFacts(), reach: [{ name: "Gundrik", yards: 0, apart: "a wall between" }, { name: "Miri", yards: 0, apart: "" }] });
  assert.match(s, /Reaches: Gundrik 0 yd \(a wall between\), Miri 0 \(in reach\)\./);
});

test("turnSheet: a foe with no traits prints none; Flight and a larger size are shown when they bind", () => {
  assert.doesNotMatch(R.turnSheet(banditFacts()), /Traits/);
  const s = R.turnSheet({ ...banditFacts(), name: "Harpy", traits: ["Flight (60)"], allowance: R.allowance({ movement: 4, flight: 60 }) });
  assert.match(s, /Fly 60/); assert.match(s, /Flight/);
  const t = R.turnSheet({ ...banditFacts(), name: "Troll", traits: ["Size (Large)"], engaged: [{ name: "Gundrik", advantage: 0 }], larger: true });
  assert.match(t, /larger than Gundrik/);
  assert.doesNotMatch(t, /To leave Gundrik/);
});

// ---------- "when": a next's trigger -> a DM Helper watch, or words (section 8)
test("turnSheet: a foe past a flier's Run but within its Flight is reached by air (#214)", () => {
  const f = { name: "Griffon", wounds: { value: 76, max: 76 }, advantage: 0, movement: 6, allowance: R.allowance({ movement: 6, flight: 80 }), engaged: [],
    reach: [{ name: "Ada", yards: 20 }, { name: "Bren", yards: 60 }, { name: "Cole", yards: 90 }], traits: [] };
  assert.match(R.turnSheet(f), /Ada 20 yd \(run, or charge for \+1 Adv\), Bren 60 \(by air: ", fly" or ", charge, fly" for \+1 Adv\), Cole 90 \(not this Turn\)/);
});

test("answersTo: the start of a name, never its owner's beast", () => {
  assert.deepEqual([R.answersTo("Mina Rider", "mina"), R.answersTo("The Griffon", "griffon"), R.answersTo("Mina's Pegasus", "mina"), R.answersTo("Mina\u2019s Pegasus", "mina"),
    R.answersTo("Mina's Pegasus", "mina's"), R.answersTo("Mina", "")], [true, true, false, false, true, false]);
});

test("parseWhen: each row of the table maps onto a watch kind", () => {
  assert.deepEqual(R.parseWhen("when a PC comes within 5 yards"), { kind: "near", within: 5, who: "pcs", los: false });
  assert.deepEqual(R.parseWhen("a PC comes within 8 yards of Marta Holz"), { kind: "near", within: 8, who: "pcs", los: false, target: "Marta Holz" });
  assert.deepEqual(R.parseWhen("when a PC sees her"), { kind: "near", within: 40, who: "pcs", los: true });
  assert.deepEqual(R.parseWhen("when someone comes within 3 yards and sees him"), { kind: "near", within: 3, who: "anyone", los: true });
  assert.deepEqual(R.parseWhen("when someone enters the cellar"), { kind: "area", place: "cellar", who: "anyone" });
  assert.deepEqual(R.parseWhen("when a PC enters the stable yard"), { kind: "area", place: "stable yard", who: "pcs" });
  assert.deepEqual(R.parseWhen("when the cellar door opens"), { kind: "door", door: "cellar door", on: "open" });
  assert.deepEqual(R.parseWhen("when the yard gate opens"), { kind: "door", door: "yard gate", on: "open" });
  assert.deepEqual(R.parseWhen("when someone opens the yard gate"), { kind: "door", door: "yard gate", on: "open" });
  assert.deepEqual(R.parseWhen("when hurt"), { kind: "vital", field: "wounds", below: "hurt" });
  assert.deepEqual(R.parseWhen("when below half Wounds"), { kind: "vital", field: "wounds", below: "half" });
  assert.deepEqual(R.parseWhen("when at 0 Wounds"), { kind: "vital", field: "wounds", atOrBelow: 0 });
  assert.deepEqual(R.parseWhen("when Broken"), { kind: "condition", name: "broken" });
  assert.deepEqual(R.parseWhen("when it is knocked Prone"), { kind: "condition", name: "prone" });
});

test("parseWhen: anything else is kept as words, not watched", () => {
  assert.deepEqual(R.parseWhen("when the moon rises"), { kind: "words", words: "the moon rises" });
  assert.deepEqual(R.parseWhen("if a blade is drawn"), { kind: "words", words: "a blade is drawn" });
  assert.equal(R.parseWhen(""), null);
});

// ---------- the DM's lines (sections 2 and 4)
test("parseNpcLine: who, doing, next and when; 'next -' clears; doing alone keeps the old next", () => {
  assert.deepEqual(R.parseNpcLine("> NPC: Marta Holz, doing counting the takings; next goes up to bed at midnight"),
    { who: "Marta Holz", doing: "counting the takings", next: "goes up to bed at midnight" });
  assert.deepEqual(R.parseNpcLine("> NPC: Bandit, doing lying in wait behind the wall; next rush whoever opens the gate; when the yard gate opens"),
    { who: "Bandit", doing: "lying in wait behind the wall", next: "rush whoever opens the gate", when: "the yard gate opens" });
  assert.deepEqual(R.parseNpcLine("> NPC: Marta Holz, doing wiping the bar"), { who: "Marta Holz", doing: "wiping the bar" });
  assert.deepEqual(R.parseNpcLine("> NPC: Marta Holz, next -"), { who: "Marta Holz", next: null });
  assert.deepEqual(R.parseNpcLine("**> NPC: Old Jakob, doing dozing by the fire**"), { who: "Old Jakob", doing: "dozing by the fire" });
  assert.equal(R.parseNpcLine("> NPC: Marta Holz"), null, "a line with nothing to set is no line");
  assert.equal(R.parseNpcLine("> Move: Marta to the bar"), null);
});

test("parseMoveLine: a vehicle's trot (#131)", () => {
  assert.deepEqual(R.parseMoveLine("> Move: Coach to the bridge, trot"), { who: "Coach", to: "the bridge", how: { trot: true }, key: false, shut: false, then: null });
});

test("parseMoveLine: a skycraft's or a flier's height, landing and the DM's ruling (mounts #111 Build 3)", () => {
  assert.deepEqual(R.parseMoveLine("> Move: Gyrocopter to the tower, fly, 20 yards up").how, { fly: true, up: 20 });
  assert.deepEqual(R.parseMoveLine("> Move: Griffon to here, up 15 yd").how, { up: 15 });
  assert.equal(R.parseMoveLine("> Move: Gyrocopter to here, 30 yards up, no test").how.noTest, true);
  assert.deepEqual(R.parseMoveLine("> Move: War Balloon to the meadow, land").how, { land: true });
  assert.deepEqual(R.parseMoveLine("> Move: Gyrocopter to here, land, no test").how, { land: true, noTest: true });
  assert.equal(R.parseMoveLine("> Move: Gyrocopter to here, land").to, "here");
  assert.deepEqual(R.parseMoveLine("> Move: Bandit 2 to the yard, 20 yards").how, {}, "a number with no 'up' is no height");
});

test("parseMoveLine: who, where, the pace words, the key, shut, and then", () => {
  assert.deepEqual(R.parseMoveLine("> Move: Wilma Rook to the stable door"),
    { who: "Wilma Rook", to: "the stable door", how: {}, key: false, shut: false, then: null });
  assert.deepEqual(R.parseMoveLine("> Move: Bandit 2 to Gundrik, charge"),
    { who: "Bandit 2", to: "Gundrik", how: { charge: true }, key: false, shut: false, then: null });
  assert.deepEqual(R.parseMoveLine("> Move: Bandit 2 to Miri, disengage, charge").how, { disengage: true, charge: true });
  assert.deepEqual(R.parseMoveLine("> Move: Bandit 2 to the yard gate, disengage, won").how, { disengage: true, won: true });
  assert.deepEqual(R.parseMoveLine("> Move: Wolf to the trees, flee, no free attack").how, { flee: true, noFree: true });
  assert.deepEqual(R.parseMoveLine("> Move: Bandit 1 to the bar, run, not engaged").how, { run: true, notEngaged: true });
  const k = R.parseMoveLine("> Move: Marta Holz to the store room, with the key, shut, then counting sacks, slowly");
  assert.equal(k.key, true); assert.equal(k.shut, true); assert.equal(k.then, "counting sacks, slowly");
  assert.deepEqual(R.parseMoveLine("> Move: Harpy to the roof, fly").how, { fly: true });
  assert.deepEqual(R.parseMoveLine("> Move: Wilma Rook out"), { who: "Wilma Rook", to: "out", by: null, how: {}, key: false, shut: false, then: null });
  assert.equal(R.parseMoveLine("> Move: Wilma Rook out by the yard gate").by, "the yard gate");
  assert.equal(R.parseMoveLine("> Move: Wilma Rook to out by the yard gate").by, "the yard gate");
  assert.equal(R.parseMoveLine("> NPC: Marta, doing x"), null);
  assert.equal(R.parseMoveLine("> Move: nobody"), null);
});

// ---------- the "Who is here" lines (section 3)
test("rosterLine: place, the nearest PC, doing, next and whether it is watched, in plain words under 160 characters", () => {
  const l = R.rosterLine({ name: "Marta Holz", place: "behind the bar, taproom", nearest: { name: "Gundrik", yards: 6 },
    doing: "serving", next: "bars the door if a blade is drawn", watched: true });
  assert.equal(l, "Marta Holz: behind the bar, taproom, 6 yd from Gundrik. Doing: serving. Next: bars the door if a blade is drawn (watched).");
  assert.equal(R.rosterLine({ name: "Bandit 1 to 3", hidden: true, place: "behind the yard wall", nearest: { name: "Miri", yards: 14.4 },
    doing: "lying in wait", next: "rush whoever opens the gate", watched: false }),
  "Bandit 1 to 3 (hidden): behind the yard wall, 14 yd from Miri. Doing: lying in wait. Next: rush whoever opens the gate.");
  assert.equal(R.rosterLine({ name: "Wilma Rook", place: "stable yard", doing: "", next: "" }), "Wilma Rook: stable yard. No state yet.");
  const long = R.rosterLine({ name: "Marta Holz", place: "behind the bar, taproom", nearest: { name: "Gundrik", yards: 6 },
    doing: "x".repeat(120), next: "y".repeat(120) });
  assert.ok(long.length <= 200, long.length);
});

test("foldRoster: members of one group with the same doing and next share a line; one that differs gets its own; nearest first", () => {
  const e = (name, yards, more = {}) => ({ id: name, name, group: "Bandit", place: "yard", nearest: { name: "Miri", yards }, doing: "waiting", next: "rush", ...more });
  const out = R.foldRoster([e("Bandit 3", 9), e("Bandit 1", 12), e("Bandit 2", 10), e("Bandit 4", 3, { doing: "climbing the wall" }),
    { id: "m", name: "Marta Holz", place: "bar", nearest: { name: "Gundrik", yards: 5 }, doing: "serving", next: "" }]);
  assert.deepEqual(out.map((x) => x.name), ["Bandit 4", "Marta Holz", "Bandit 1 to 3"]);
  assert.deepEqual(out[2].ids.sort(), ["Bandit 1", "Bandit 2", "Bandit 3"]);
  assert.equal(out[2].nearest.yards, 9);
  const gap = R.foldRoster([e("Bandit 1", 4), e("Bandit 3", 5), e("Bandit 4", 6)]);
  assert.equal(gap[0].name, "Bandit 1, 3 and 4");
});

// ---------- the state record (section 1) and who a line names (sections 1, 2)
test("mergeState: doing sets since; doing alone keeps next; a changed next drops its watch and its when", () => {
  const a = R.mergeState(null, { doing: "serving", next: "bars the door", when: "a blade is drawn" }, { now: 100, by: "dm" });
  assert.deepEqual(a.state, { doing: "serving", next: "bars the door", when: "a blade is drawn", since: 100, by: "dm" });
  assert.equal(a.nextChanged, true);
  const withWatch = { ...a.state, watch: "w12" };
  const b = R.mergeState(withWatch, { doing: "wiping the bar" }, { now: 200, by: "dm" });
  assert.equal(b.state.next, "bars the door"); assert.equal(b.state.watch, "w12"); assert.equal(b.state.since, 200);
  assert.equal(b.nextChanged, false); assert.equal(b.dropWatch, null);
  const c = R.mergeState(withWatch, { next: null }, { now: 300, by: "gm" });
  assert.equal(c.state.next, undefined); assert.equal(c.state.when, undefined); assert.equal(c.state.watch, undefined);
  assert.equal(c.dropWatch, "w12"); assert.equal(c.state.by, "gm"); assert.equal(c.state.since, 100, "doing not changed");
});

test("pickTokens: a group name sets every member that still carries it; an exact name one token (and clears its group); a prefix several", () => {
  const ts = [{ id: "1", name: "Bandit 1", state: { group: "Bandit" } }, { id: "2", name: "Bandit 2", state: { group: "Bandit" } },
    { id: "3", name: "Bandit 3", state: {} }, { id: "m", name: "Marta Holz", state: {} }];
  assert.deepEqual(R.pickTokens(ts, "Bandit").map((t) => t.id), ["1", "2"]);
  assert.deepEqual(R.pickTokens(ts, "bandit 2").map((t) => t.id), ["2"]);
  assert.equal(R.pickTokens(ts, "bandit 2")[0].ownName, true);
  assert.deepEqual(R.pickTokens(ts, "Marta").map((t) => t.id), ["m"]);
  assert.deepEqual(R.pickTokens(ts, "Bandi").map((t) => t.id), ["1", "2", "3"]);
  assert.deepEqual(R.pickTokens(ts, "Nobody"), []);
  const gs = [{ id: "g1", name: "Guard 1", state: { group: "the gate guards" } }, { id: "g2", name: "Guard 2", state: { group: "Gate guards" } }];
  assert.deepEqual(R.pickTokens(gs, "the gate guards").map((t) => t.id), ["g1", "g2"], "'the' is no part of a group's name");
  assert.deepEqual(R.pickTokens(gs, "gate guards").map((t) => t.id), ["g1", "g2"]);
});

// ---------- the walk: a route cut at the allowance, the doors before the cut, the pace (Build 1 walk, 2026-11-26)
test("cutPath stops a route part way along a leg; alongPath says how far along a point lies", () => {
  const path = [{ x: 0, y: 0 }, { x: 300, y: 0 }, { x: 300, y: 400 }];
  const c = R.cutPath(path, 500);
  assert.deepEqual(c.path, [{ x: 0, y: 0 }, { x: 300, y: 0 }, { x: 300, y: 200 }]);
  assert.equal(c.len, 500);
  assert.deepEqual(R.cutPath(path, 900).path, path, "no cut when the route is shorter");
  assert.equal(R.alongPath(path, { x: 310, y: 100 }), 400);
  assert.equal(R.alongPath(path, { x: 150, y: -20 }), 150);
});
test("paceSpeed: walk 4 squares a second, run, charge and flee 8; a walk over six seconds is sped up to six", () => {
  assert.equal(R.paceSpeed("walk", 8), 4);
  assert.equal(R.paceSpeed("run", 16), 8);
  assert.equal(R.paceSpeed("charge", 10), 8);
  assert.equal(R.paceSpeed(null, 4), 4);
  assert.equal(R.paceSpeed("walk", 60), 5, "30 squares at 4 a second is 7.5 s: 5 a second takes 6");
  assert.equal(R.paceSpeed("walk", 60, 1), 10, "1 yard squares");
});

// ---------- Build 2: routines, the hireling's "wait here", ages (brief "Build 2")
test("parseTime: 24-hour, am and pm, midnight and noon; nonsense is null", () => {
  assert.deepEqual(R.parseTime("23:00"), { hour: 23, minute: 0 });
  assert.deepEqual(R.parseTime("7:30 am"), { hour: 7, minute: 30 });
  assert.deepEqual(R.parseTime("11 pm"), { hour: 23, minute: 0 });
  assert.deepEqual(R.parseTime("12 am"), { hour: 0, minute: 0 });
  assert.deepEqual(R.parseTime("midnight"), { hour: 0, minute: 0 });
  assert.deepEqual(R.parseTime("noon"), { hour: 12, minute: 0 });
  for (const bad of ["25:00", "13 pm", "dusk", "7:75", ""]) assert.equal(R.parseTime(bad), null, bad);
});

test("parseRoutine: follows, a beat of two spots or more, a timed step to a place or out, stop; other parts are no routine", () => {
  assert.deepEqual(R.parseRoutine("follows the Hooded man"), { kind: "follow", who: "Hooded man" });
  assert.deepEqual(R.parseRoutine("following Gundrik."), { kind: "follow", who: "Gundrik" });
  assert.deepEqual(R.parseRoutine("beat the gate, the well and the stables"), { kind: "beat", spots: ["the gate", "the well", "the stables"] });
  assert.equal(R.parseRoutine("beat the gate").kind, "bad");
  assert.deepEqual(R.parseRoutine("at 23:00 to the bedroom, then sleeping"), { kind: "at", hour: 23, minute: 0, to: "the bedroom", then: "sleeping" });
  assert.deepEqual(R.parseRoutine("at 6 am goes to the kitchen"), { kind: "at", hour: 6, minute: 0, to: "the kitchen" });
  assert.deepEqual(R.parseRoutine("at midnight out by the back door"), { kind: "at", hour: 0, minute: 0, to: "out", by: "the back door" });
  assert.deepEqual(R.parseRoutine("at 20:15 out"), { kind: "at", hour: 20, minute: 15, to: "out" });
  assert.match(R.parseRoutine("at dusk to the bar").why, /"dusk" is not a time of day/, "the DM is told, nothing is set");
  assert.equal(R.parseRoutine("at 25:00 to the bar").kind, "bad");
  assert.equal(R.parseRoutine("at 23:00 sleeps").kind, "bad");
  assert.equal(R.parseRoutine("stop"), null);
  assert.equal(R.parseRoutine("stops."), null);
  assert.equal(R.parseRoutine("doing sweeping"), undefined);
});

test("parseNpcLine: a routine part alone or beside doing and next", () => {
  assert.deepEqual(R.parseNpcLine("> NPC: Watchman, beat the gate, the well"), { who: "Watchman", routine: { kind: "beat", spots: ["the gate", "the well"] } });
  assert.deepEqual(R.parseNpcLine("> NPC: Marta Holz, at 23:00 to the bedroom, then sleeping"),
    { who: "Marta Holz", routine: { kind: "at", hour: 23, minute: 0, to: "the bedroom", then: "sleeping" } });
  assert.deepEqual(R.parseNpcLine("> NPC: Hired sword, doing keeping watch; follows Gundrik"),
    { who: "Hired sword", doing: "keeping watch", routine: { kind: "follow", who: "Gundrik" } });
  assert.deepEqual(R.parseNpcLine("> NPC: Watchman, stop"), { who: "Watchman", routine: null });
  assert.equal(R.parseNpcLine("> NPC: Watchman, later"), null);
});

test("routineWords: each kind in a few words", () => {
  assert.equal(R.routineWords({ kind: "follow", who: "t1", name: "Miri" }), "follows Miri");
  assert.equal(R.routineWords({ kind: "follow", who: "t1", name: "Gundrik", hire: true }), "follows Gundrik (hireling)");
  assert.equal(R.routineWords({ kind: "beat", spots: ["the gate", "the well"] }), "walks a beat: the gate, the well");
  assert.equal(R.routineWords({ kind: "at", hour: 7, minute: 5, to: "the kitchen", then: "baking" }), "at 07:05 goes to the kitchen, then baking");
  assert.equal(R.routineWords({ kind: "at", hour: 0, minute: 0, to: "out", by: "the gate" }), "at 00:00 goes out by the gate");
  assert.equal(R.routineWords(null), "");
});

test("dueAt: the next such hour strictly after now, on any length of day", () => {
  const H = 3600;
  assert.equal(R.dueAt(1000, 22 * H, 23, 0), 1000 + H, "22:00 now: in an hour");
  assert.equal(R.dueAt(1000, 23 * H + 60, 23, 0), 1000 + 24 * H - 60, "just past: tomorrow");
  assert.equal(R.dueAt(1000, 23 * H, 23, 0), 1000 + 24 * H, "now exactly: tomorrow, never at once");
  assert.equal(R.dueAt(0, 10 * H, 2, 0, 20 * H), 12 * H, "a 20-hour day");
});

test("agoWords and spanWords: just now, minutes, hours, days", () => {
  assert.equal(R.agoWords(30), "just now");
  assert.equal(R.agoWords(60), "1 minute ago");
  assert.equal(R.agoWords(2 * 3600), "2 hours ago");
  assert.equal(R.agoWords(3 * 86400 + 100), "3 days ago");
  assert.equal(R.spanWords(90 * 60), "2 hours");
});

test("mergeState: a routine replaces the old, null stops it; the DM's own doing ends a follow or a beat, never a timed step", () => {
  let m = R.mergeState({}, { routine: { kind: "beat", spots: ["a", "b"] } }, { now: 50 });
  assert.deepEqual(m.state.routine, { kind: "beat", spots: ["a", "b"], set: 50 });
  m = R.mergeState(m.state, { doing: "arguing with the smith" }, { now: 60 });
  assert.equal(m.state.routine, undefined);
  assert.deepEqual(m.routineEnded.spots, ["a", "b"]);
  m = R.mergeState({ routine: { kind: "at", hour: 23, minute: 0, to: "bed" } }, { doing: "counting coin" }, { now: 70 });
  assert.equal(m.state.routine.kind, "at", "an appointment stays");
  m = R.mergeState({ routine: { kind: "follow", who: "t1" } }, { doing: "following on" }, { now: 80, by: "routine" });
  assert.equal(m.state.routine.kind, "follow", "a routine's own doing ends nothing");
  m = R.mergeState({ stopped: "follows Miri", doing: "x" }, { routine: { kind: "follow", who: "t1" } }, { now: 90 });
  assert.equal(m.state.stopped, undefined, "a new routine clears the fight's stop note");
  m = R.mergeState({ routine: { kind: "follow", who: "t1" } }, { routine: null });
  assert.equal(m.state.routine, undefined);
  assert.equal(m.routineEnded.kind, "follow");
  assert.equal(R.mergeState({}, { stay: true }).state.stay, true);
  assert.equal(R.mergeState({ stay: true }, { stay: false }).state.stay, undefined);
});

test("rosterLine: the routine, a fight's stop and the age of a state", () => {
  const base = { name: "Watchman", place: "the yard", nearest: { name: "Miri", yards: 9 } };
  assert.equal(R.rosterLine({ ...base, doing: "", next: "", routine: "walks a beat: the gate, the well" }),
    "Watchman: the yard, 9 yd from Miri. Routine: walks a beat: the gate, the well. No state yet.");
  assert.equal(R.rosterLine({ ...base, doing: "leaning on his spear", next: "", stopped: "walks a beat: the gate, the well", age: "2 days ago" }),
    "Watchman: the yard, 9 yd from Miri. Doing: leaning on his spear. Routine stopped by the fight (was: walks a beat: the gate, the well). Set 2 days ago.");
});

test("a name with ', at 3' in it is not a timed step; a timed step is 'at <time> to|out'", () => {
  assert.equal(R.parseNpcLine("> NPC: Bandit, at 2 o'clock of the cart, doing waiting").who, "Bandit, at 2 o'clock of the cart");
  assert.equal(R.parseNpcLine("> NPC: Guard, at 3 yards from the gate"), null);
  assert.equal(R.parseNpcLine("> NPC: Marta, at 23:00 to the cellar").routine.kind, "at");
  assert.equal(R.parseNpcLine("> NPC: Marta, at 7 am, to the kitchen").routine.hour, 7);
  assert.equal(R.parseNpcLine("> NPC: Marta, at midnight out by the back door").routine.by, "the back door");
});

test("the age words round up into the next unit, never '60 minutes' or '24 hours'", () => {
  assert.equal(R.spanWords(3570), "1 hour");
  assert.equal(R.spanWords(86000), "1 day");
  assert.equal(R.spanWords(3 * 3600 + 100), "3 hours");
  assert.equal(R.spanWords(90), "2 minutes");
});

// ---------- the Engaged set (issue #85 Build 1, brief project-files/briefs/engaged-status.md)
const SQ = { square: true, size: 100 };
const at = (id, x, y) => ({ id, x, y, w: 100, h: 100 });
const reachOf = (boxes, grid) => (a, b) => R.inReach(boxes[a], boxes[b], grid ? { grid, pxPerYard: 50 } : { pxPerYard: 50 });

test("engagedPairs: a pair that only stands beside each other is not Engaged; a melee attack makes it so", () => {
  const boxes = { a: at("a", 0, 0), b: at("b", 100, 0) };
  assert.deepEqual(R.engagedPairs({ record: {}, round: 2, inReach: reachOf(boxes, SQ) }), []);
  const rec = R.noteMelee({}, "b", "a", 2);
  assert.deepEqual(R.engagedPairs({ record: rec, round: 2, inReach: reachOf(boxes, SQ) }), [["a", "b"]]);
  assert.deepEqual(R.engagedSet(R.engagedPairs({ record: rec, round: 2, inReach: reachOf(boxes, SQ) })), ["a", "b"]);
});

test("engagedPairs: a pair lapses after a full Round without an attack", () => {
  const boxes = { a: at("a", 0, 0), b: at("b", 100, 0) }, rec = R.noteMelee({}, "a", "b", 2), near = reachOf(boxes, SQ);
  assert.equal(R.engagedPairs({ record: rec, round: 3, inReach: near }).length, 1, "the Round after: still Engaged");
  assert.equal(R.engagedPairs({ record: rec, round: 4, inReach: near }).length, 0, "a full Round with no attack: no longer");
  assert.equal(R.engagedPairs({ record: rec, round: 1, inReach: near }).length, 0, "a record from a later Round counts for nothing");
});

test("engagedPairs: a fighter who is down drops out and takes its pairs with it", () => {
  const boxes = { a: at("a", 100, 100), b: at("b", 200, 100), c: at("c", 0, 100) };
  let rec = R.noteMelee({}, "a", "b", 2);
  rec = R.noteMelee(rec, "a", "c", 2);
  const near = reachOf(boxes, SQ);
  assert.deepEqual(R.engagedSet(R.engagedPairs({ record: rec, round: 2, inReach: near })), ["a", "b", "c"]);
  assert.deepEqual(R.engagedSet(R.engagedPairs({ record: rec, round: 2, inReach: near, down: ["a"] })), [], "a is down: b and c are Engaged with nobody");
  assert.deepEqual(R.engagedPairs({ record: rec, round: 2, inReach: near, down: ["c"] }), [["a", "b"]]);
});

test("engagedPairs: reach on a gridless map is 2 yards between edges; on squares a neighbouring square, corners included", () => {
  const rec = R.noteMelee({}, "a", "b", 1);
  const pairs = (boxes, grid) => R.engagedPairs({ record: rec, round: 1, inReach: reachOf(boxes, grid) }).length;
  assert.equal(pairs({ a: at("a", 0, 0), b: at("b", 200, 0) }, null), 1, "gridless: 2 yards between the edges");
  assert.equal(pairs({ a: at("a", 0, 0), b: at("b", 260, 0) }, null), 0, "gridless: 3.2 yards between the edges");
  assert.equal(pairs({ a: at("a", 0, 0), b: at("b", 100, 100) }, SQ), 1, "squares: a corner neighbour");
  assert.equal(pairs({ a: at("a", 0, 0), b: at("b", 200, 0) }, SQ), 0, "squares: one empty square between");
});

test("statusDiff: only the difference is changed", () => {
  assert.deepEqual(R.statusDiff(["a", "b"], ["b", "c"]), { add: ["a"], remove: ["c"] });
  assert.deepEqual(R.statusDiff(["a"], ["a"]), { add: [], remove: [] });
  assert.deepEqual(R.statusDiff([], ["x", "y"]), { add: [], remove: ["x", "y"] });
});

test("forgetPairs: the DM's ruling takes A's pairs, or one pair, out of the record", () => {
  let rec = R.noteMelee({}, "a", "b", 2);
  rec = R.noteMelee(rec, "c", "a", 2);
  rec = R.noteMelee(rec, "b", "c", 2);
  assert.deepEqual(R.forgetPairs(rec, "a"), { record: { "b|c": 2 }, gone: 2 });
  assert.deepEqual(R.forgetPairs(rec, "c", "a"), { record: { "a|b": 2, "b|c": 2 }, gone: 1 });
  assert.deepEqual(R.forgetPairs(rec, "z"), { record: rec, gone: 0 });
});

test("engagedWords: who is Engaged with whom, by name", () => {
  const name = (id) => ({ a: "Ada", b: "Bandit 1", c: "Bandit 2" })[id];
  assert.equal(R.engagedWords([["a", "b"], ["a", "c"]], name), "Ada with Bandit 1; Ada with Bandit 2");
  assert.equal(R.engagedWords([], name), "nobody");
});

// ---------- outnumbering (issue #85 Build 2, brief engaged-status.md part 7; Core pp. 162, 164)
const P = (...xs) => xs.map((s) => s.split("-").sort());
test("outnumbering: two on one is +20, three on one +40, one on one nothing", () => {
  assert.deepEqual(R.outnumbering({ pairs: P("g1-pc"), target: "pc" }), { f: ["g1"], a: ["pc"], ratio: 0, bonus: 0 });
  const two = R.outnumbering({ pairs: P("g1-pc", "g2-pc"), target: "pc" });
  assert.deepEqual([two.f, two.a, two.ratio, two.bonus], [["g1", "g2"], ["pc"], 2, 20]);
  assert.equal(R.outnumbering({ pairs: P("g1-pc", "g2-pc", "g3-pc"), target: "pc" }).bonus, 40);
  assert.equal(R.outnumbering({ pairs: P("g1-pc", "g2-pc", "g3-pc", "g4-pc", "g5-pc"), target: "pc" }).bonus, 40, "five goblins on one PC");
  assert.equal(R.outnumbering({ pairs: P("g1-pc", "g2-pc"), target: "g1" }).bonus, 0, "the PC's own blow at one of two gets nothing");
});

test("outnumbering: the target's friends who fight any of those same foes count on its side", () => {
  // a second PC fights one of the five: 5 against 2, +20
  const five = P("g1-pc", "g2-pc", "g3-pc", "g4-pc", "g5-pc", "g5-pc2");
  const r = R.outnumbering({ pairs: five, target: "pc" });
  assert.deepEqual([r.f.length, r.a, r.bonus], [5, ["pc", "pc2"], 20]);
  // two PCs on one orc while a second orc fights one of those PCs: 2 against 2, nothing for anyone
  const sq = P("o1-p1", "o1-p2", "o2-p1");
  for (const t of ["o1", "p1", "p2", "o2"]) assert.equal(R.outnumbering({ pairs: sq, target: t }).bonus, 0, t);
});

test("outnumbering: an attacker who is just joining counts itself; the down are not in the pairs", () => {
  assert.equal(R.outnumbering({ pairs: P("g1-pc"), target: "pc", attacker: "g2" }).bonus, 20, "the second goblin's first blow");
  assert.equal(R.outnumbering({ pairs: P("g1-pc"), target: "pc", attacker: "g1" }).bonus, 0, "already counted");
  assert.equal(R.outnumbering({ pairs: [], target: "pc", attacker: "g1" }).bonus, 0, "the first blow of a fight");
  assert.equal(R.outnumbering({ pairs: P("g1-pc", "g2-pc"), target: "pc", attacker: "g3" }).bonus, 40);
  assert.equal(R.outnumbering({ pairs: P("g1-pc"), target: "pc", attacker: "pc" }).bonus, 0, "nobody outnumbers itself");
});

test("outnumberedAll: who ends the Round outnumbered, with the ratio and by whom", () => {
  assert.deepEqual(R.outnumberedAll(P("g1-pc", "g2-pc", "g3-x")), [{ id: "pc", ratio: 2, f: ["g1", "g2"], a: ["pc"] }]);
  assert.deepEqual(R.outnumberedAll(P("o1-p1", "o1-p2", "o2-p1")), []);
  assert.deepEqual(R.outnumberedAll([]), []);
});

test("outnumberWord: the DM's word on the line replaces code's count", () => {
  assert.deepEqual(R.outnumberWord("outnumbering 2 to 1"), { bonus: 20, ratio: 2 });
  assert.deepEqual(R.outnumberWord("Outnumbering 3 to 1"), { bonus: 40, ratio: 3 });
  assert.deepEqual(R.outnumberWord("outnumbers 4 to 1"), { bonus: 40, ratio: 3 });
  assert.deepEqual(R.outnumberWord("+20 outnumbering 2 to 1"), { bonus: 20, ratio: 2 });
  assert.deepEqual(R.outnumberWord("+40 outnumbering"), { bonus: 40, ratio: 3 });
  assert.deepEqual(R.outnumberWord("not outnumbered"), { bonus: 0, ratio: 0 });
  assert.deepEqual(R.outnumberWord("no outnumbering"), { bonus: 0, ratio: 0 });
  assert.equal(R.outnumberWord("+10 good light"), null);
  assert.equal(R.outnumberWord("Hand Weapon"), null);
  assert.equal(R.outnumberText({ ratio: 2 }), "2 to 1");
  assert.equal(R.outnumberText({ ratio: 3 }), "3 to 1");
});

test("turnSheet: says who outnumbers whom for the NPC whose Turn it is", () => {
  const base = { name: "Goblin 1", wounds: { value: 9, max: 9 }, advantage: 0, movement: 4, engaged: [{ name: "Ada", advantage: 1 }], reach: [], traits: [] };
  assert.match(R.turnSheet({ ...base, outnumbers: [{ name: "Ada", ratio: 2 }] }), /Outnumbers Ada 2 to 1: code adds \+20 to its attacks on them\./);
  assert.match(R.turnSheet({ ...base, outnumbers: [{ name: "Ada", ratio: 3 }] }), /3 to 1: code adds \+40/);
  assert.match(R.turnSheet({ ...base, outnumbered: { ratio: 2, by: ["Ada", "Bruno"] } }), /Outnumbered 2 to 1 by Ada, Bruno: they get \+20 to hit it, and it loses 1 Advantage at the Round's end\./);
  assert.doesNotMatch(R.turnSheet(base), /utnumber/);
});

// ---------- Swarm and Unstable at the Round's end (part 8; Core pp. 342, 343)
test("swarmLosses: everyone Engaged with a Swarm loses 1 Wound for each Swarm", () => {
  assert.deepEqual(R.swarmLosses({ pairs: P("pc-s1", "pc2-s1", "g-pc"), swarms: ["s1"] }), [{ id: "pc", n: 1 }, { id: "pc2", n: 1 }]);
  assert.deepEqual(R.swarmLosses({ pairs: P("pc-s1", "pc-s2"), swarms: ["s1", "s2"] }), [{ id: "pc", n: 2 }]);
  assert.deepEqual(R.swarmLosses({ pairs: P("s1-s2"), swarms: ["s1", "s2"] }), [{ id: "s1", n: 1 }, { id: "s2", n: 1 }], "a Swarm is an opponent too");
  assert.deepEqual(R.swarmLosses({ pairs: P("g-pc"), swarms: ["s1"] }), []);
});

test("unstableLosses: the difference to the highest Advantage Engaged with it, when that is higher", () => {
  const adv = { u: 1, pc: 4, pc2: 2, g: 9 };
  assert.deepEqual(R.unstableLosses({ pairs: P("pc-u", "pc2-u", "g-x"), unstable: ["u"], advantage: adv }), [{ id: "u", n: 3, of: "pc" }]);
  assert.deepEqual(R.unstableLosses({ pairs: P("pc2-u"), unstable: ["u"], advantage: { u: 2, pc2: 2 } }), [], "equal Advantage: nothing");
  assert.deepEqual(R.unstableLosses({ pairs: [], unstable: ["u"], advantage: adv }), [], "Engaged with nobody");
});
