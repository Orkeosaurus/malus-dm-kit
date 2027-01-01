// Tests for drunk mode's rules (issue #182): malus-narrator/drunk-engine.js, pure. The book is Core p. 121 (Consume
// Alcohol): a Test after each drink, -10 a failed one to -30, Stinking Drunk at Toughness Bonus failures, a Test after an
// hour without drink, 10 - SL hours to wear off, a hangover of 5 - SL hours. Then the slur (names and numbers whole) and
// the sway (small, slow, from nothing).
// Run: node --test tools/test/drunk-engine.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const E = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/drunk-engine.js")).href);
const H = 3600, T0 = 1000 * H;
const dawnAfter = (t) => T0 + 9 * H > t ? T0 + 9 * H : null;
const clock = { sph: H, dawnAfter };

test("a drink's Test: Challenging, one step easier for a weak one, one harder for a strong one, or what the DM names", () => {
  assert.deepEqual(E.readDrink({ what: "ale" }), { what: "ale", difficulty: "challenging", tests: 1 });
  assert.equal(E.readDrink({ what: "small beer", strength: "weak" }).difficulty, "average");
  assert.equal(E.readDrink({ what: "Bretonnian brandy", strength: "strong" }).difficulty, "difficult");
  assert.equal(E.readDrink({ what: "troll spit", strength: "very hard" }).difficulty, "vhard");
  assert.deepEqual(E.readDrink({ what: "strong ale" }), { what: "strong ale", difficulty: "difficult", tests: 1 }, "the drink's own word counts");
  assert.equal(E.readDrink({ what: "a mug of Bugman's XXXXXX" }).tests, 4, "one mug counts as four (Core p. 302)");
  assert.match(E.readDrink({ what: "ale", strength: "lethal" }).error, /"lethal" is not a strength/);
  assert.match(E.readDrink({ what: " " }).error, /names no drink/);
});

test("failed Tests count, the penalty stops at -30, and Toughness Bonus failures are Stinking Drunk, once", () => {
  let st = E.drink(null, { what: "ale", tests: 1, difficulty: "challenging" }, T0).st;
  assert.equal(st.queue.length, 1);
  st = E.taken(st);
  let r = E.landDrink(st, true, 3);
  assert.equal(r.st.fails, 0); assert.equal(E.effectOf(r.st), null); assert.ok(E.isEmpty(r.st), "a Test passed by someone sober leaves nothing behind");
  r = E.landDrink(st, false, 3);
  assert.equal(r.st.fails, 1); assert.equal(E.effectOf(r.st), "consumealcohol1"); assert.equal(E.degreeOf(r.st), 1); assert.equal(r.stinking, false);
  r = E.landDrink(r.st, false, 3);
  assert.equal(E.effectOf(r.st), "consumealcohol2"); assert.equal(r.stinking, false);
  r = E.landDrink(r.st, false, 3);
  assert.equal(r.stinking, true, "the third failure at Toughness Bonus 3"); assert.equal(E.effectOf(r.st), "consumealcohol3"); assert.equal(E.degreeOf(r.st), 4);
  r = E.landDrink(r.st, false, 3);
  assert.equal(r.stinking, false, "the table is rolled once"); assert.equal(r.st.fails, 4); assert.equal(E.effectOf(r.st), "consumealcohol3", "never past -30");
  const tough = E.landDrink(E.norm({ fails: 2, last: T0 }), false, 5);
  assert.equal(tough.stinking, false); assert.equal(E.degreeOf(tough.st), 3);
  assert.equal(E.landDrink(E.norm({ last: T0 }), false, 0).stinking, true, "a Toughness Bonus of 0 is drunk at the first failure");
});

test("the table by the die: five results, two numbers each", () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((d) => E.stinkOf(d).key),
    ["courage", "courage", "mate", "mate", "wobble", "wobble", "brawl", "brawl", "blank", "blank"]);
  assert.equal(E.stinkOf(0), null); assert.equal(E.stinkOf(11), null);
  const owed = E.landDrink(E.norm({ last: T0 }), false, 1).st;
  const st = E.landDie(owed, 6, T0);
  assert.deepEqual(st.stink, { owed: false, die: 6, key: "wobble" }, "every key each time: Foundry merges a flag into the old one"); assert.equal(E.wobbles(st), true); assert.equal(st.blank, null);
  assert.equal(E.wobbles(E.landDie(owed, 2, T0)), false); assert.equal(E.coolEffect(E.landDie(owed, 2, T0)), true);
  assert.equal(E.landDie(owed, 9, T0).blank, T0, "the next morning's Test waits");
  assert.equal(E.landDie(st, 1, T0), st, "a second die changes nothing");
});

test("the hours: a Test an hour after the last drink, 10 - SL to wear off, then the hangover's Test and its 5 - SL hours", () => {
  let st = E.norm({ fails: 2, last: T0 });
  assert.equal(E.next(st, T0 + H - 1, clock), null, "not within the hour");
  assert.deepEqual(E.next(st, T0 + 20 * H, clock), { at: T0 + H, do: "test", kind: "sober" }, "due at its own time, however late it is looked at");
  st = E.landSober(st, 2, T0 + H, H);
  assert.equal(st.off, T0 + 9 * H, "10 - 2 hours from that Test");
  assert.equal(E.next(st, T0 + 9 * H - 1, clock), null);
  assert.deepEqual(E.next(st, T0 + 9 * H, clock), { at: T0 + 9 * H, do: "off" });
  st = E.wearOff(st, T0 + 9 * H);
  assert.equal(E.effectOf(st), null); assert.equal(E.degreeOf(st), 0); assert.equal(st.stink, null);
  assert.deepEqual(E.next(st, T0 + 9 * H, clock), { at: T0 + 9 * H, do: "test", kind: "hangover" });
  const bad = E.landHangover(st, -2, T0 + 9 * H, H);
  assert.equal(bad.hours, 7, "5 - (-2)"); assert.equal(bad.st.hang, T0 + 16 * H);
  assert.equal(E.next(bad.st, T0 + 16 * H - 1, clock), null);
  assert.deepEqual(E.next(bad.st, T0 + 16 * H, clock), { at: T0 + 16 * H, do: "hangEnd" });
  assert.ok(E.isEmpty(E.hangEnd(bad.st)), "nothing is left of the night");
  const good = E.landHangover(st, 6, T0 + 9 * H, H);
  assert.equal(good.hours, 0); assert.ok(E.isEmpty(good.st), "no hangover at SL 5 or more");
  assert.equal(E.landSober(E.norm({ fails: 1, last: T0 }), 12, T0 + H, H).off, T0 + H, "never before the Test itself");
  assert.equal(E.landSober(E.norm({ fails: 1, last: T0 }), -4, T0 + H, H).off, T0 + 15 * H, "a failed Test makes it longer");
});

test("an owed Test holds the clock's next step; another drink starts the hour again and drops the sobering Test", () => {
  const owing = E.norm({ fails: 1, last: T0, owe: { kind: "sober", id: "o1", at: T0 + H } });
  assert.equal(E.next(owing, T0 + 50 * H, clock), null);
  const r = E.drink(owing, { what: "ale", tests: 1, difficulty: "challenging" }, T0 + 2 * H);
  assert.deepEqual(r.drop, "o1"); assert.equal(r.st.owe, null); assert.equal(r.st.last, T0 + 2 * H); assert.equal(r.st.fails, 1);
  const wearing = E.drink(E.norm({ fails: 1, last: T0, off: T0 + 8 * H }), { what: "ale", tests: 1, difficulty: "challenging" }, T0 + 3 * H);
  assert.equal(wearing.st.off, null, "it no longer wears off"); assert.equal(wearing.drop, null);
  const tested = E.drink(E.norm({ fails: 1, last: T0, owe: { kind: "drink", id: "o2", at: T0 } }), { what: "wine", tests: 1, difficulty: "challenging" }, T0);
  assert.equal(tested.drop, null, "a drink's own Test stays owed"); assert.equal(tested.st.queue.length, 1);
});

test("one mug of Bugman's: four Tests, one after another", () => {
  let { st } = E.drink(null, { what: "Bugman's", tests: 4, difficulty: "challenging" }, T0);
  const seen = [];
  for (let i = 0; i < 9; i++) {
    const n = E.next(st, T0, clock);
    if (!n) break;
    seen.push(n.kind);
    st = E.landDrink(E.taken(st), false, 9).st;
  }
  assert.deepEqual(seen, ["drink", "drink", "drink", "drink"]); assert.equal(st.fails, 4);
});

test("How Did I Get Here: the Test at the next dawn, in its place among the hours", () => {
  const st = E.norm({ fails: 3, last: T0, blank: T0, stink: { die: 9, key: "blank" } });
  assert.equal(E.next(st, T0 + 30 * H, clock).kind, "sober", "the hour after the last drink comes first");
  const later = E.landSober(st, -3, T0 + H, H);                       // wears off 13 hours on, past dawn
  assert.deepEqual(E.next(later, T0 + 30 * H, clock), { at: T0 + 9 * H, do: "test", kind: "dawn" });
  assert.equal(E.next(E.landDawn(later), T0 + 30 * H, clock).do, "off");
});

test("a Fortune reroll takes the first result back: a drink's failure, the table it opened, the hours", () => {
  const one = E.landDrink(E.norm({ fails: 2, last: T0 }), false, 3);
  const back = E.again(one.st, { kind: "drink", ok: false, sl: -1 }, { ok: true, sl: 1 }, { sph: H, tb: 3 });
  assert.equal(back.fails, 2); assert.equal(back.stink, null);
  const same = E.again(one.st, { kind: "drink", ok: false, sl: -4 }, { ok: false, sl: -1 }, { sph: H, tb: 3 });
  assert.deepEqual(same, one.st, "failed again: nothing changes");
  const sober = E.landSober(E.norm({ fails: 1, last: T0 }), -2, T0 + H, H);
  assert.equal(E.again(sober, { kind: "sober", ok: false, sl: -2, at: T0 + H }, { ok: true, sl: 3 }, { sph: H }).off, T0 + 8 * H);
  const gone = E.wearOff(sober, sober.off);
  assert.equal(E.again(gone, { kind: "sober", ok: false, sl: -2, at: T0 + H }, { ok: true, sl: 3 }, { sph: H }), null, "too late: it has worn off since");
  const hung = E.landHangover(E.wearOff(sober, T0 + 9 * H), -1, T0 + 9 * H, H).st;
  assert.equal(E.again(hung, { kind: "hangover", ok: false, sl: -1, at: T0 + 9 * H, until: hung.hang }, { ok: true, sl: 2 }, { sph: H }).hang, T0 + 12 * H);
});

test("rolled again: which Test it was, a pass that fails after all, and nobody left to sober up", () => {
  const list = [{ kind: "drink", ok: false, sl: -3, at: 1 }, { kind: "drink", ok: true, sl: 1, at: 2 }, { kind: "sober", ok: false, sl: -3, at: 3 }];
  assert.equal(E.sameTest(list, { kind: "drink", ok: false, sl: -3 }).at, 1, "not the newest: the one with that result");
  assert.equal(E.sameTest(list, { kind: "drink", ok: false, sl: -1 }), null); assert.equal(E.sameTest(undefined, { kind: "drink" }), null);
  const worse = E.again(E.norm({ fails: 2, last: T0 }), { kind: "drink", ok: true, sl: 0, at: T0 }, { ok: false, sl: -2 }, { sph: H, tb: 3 });
  assert.equal(worse.fails, 3); assert.deepEqual(worse.stink, { owed: true, die: null, key: null });
  const never = E.again(E.norm({ fails: 1, last: T0, owe: { kind: "sober", id: "x", at: T0 + H } }), { kind: "drink", ok: false, sl: -1, at: T0 }, { ok: true, sl: 1 }, { sph: H, tb: 3 });
  assert.equal(E.isEmpty(never), true, "never drunk: no sobering Test, no hangover");
  assert.equal(E.kindOf("Consume Alcohol Test - A drink: ale"), "drink"); assert.equal(E.kindOf("Consume Alcohol Test - The morning after"), "hangover");
  assert.equal(E.kindOf("Consume Alcohol Test"), null); assert.equal(E.kindOf(undefined), null);
  for (const kind of ["drink", "sober", "hangover", "dawn"]) assert.equal(E.kindOf(`Consume Alcohol Test - ${E.whyText({ kind, what: "ale" })}`), kind);
});

test("the slur: by degree, the same every time, names and numbers whole", () => {
  const line = "Gundrik says this is the last of seven silver shillings, 12 pence short, so sit still and listen";
  const names = ["Gundrik Gimlisnev", "Hans the Porter"];
  assert.equal(E.slur(line, 0, { seed: "a", names }), line);
  const by = [1, 2, 3, 4].map((d) => E.slur(line, d, { seed: "a", names }));
  for (const [i, s] of by.entries()) {
    assert.equal(s, E.slur(line, i + 1, { seed: "a", names }), "the same words each time it is drawn");
    assert.match(s, /^Gundrik /); assert.match(s, /\bseven\b/); assert.match(s, / 12 /);
    assert.equal(s.split(" ").length, line.split(" ").length, "no word is added or lost");
  }
  const changed = (s) => s.split(" ").filter((w, i) => w !== line.split(" ")[i]).length;
  assert.ok(changed(by[0]) >= 1 && changed(by[0]) < changed(by[2]), `more with each failed Test (${by.map(changed)})`);
  assert.ok(changed(by[3]) >= changed(by[2]));
  assert.match(by[3], /thish|ish /, "the shape of it");
  assert.equal(E.slur("ask hans about Sigmar and Josef Schmidt", 4, { seed: "b", names }).match(/hans|Sigmar|Josef Schmidt/g).length, 3,
    "a name from the table in small letters, and any name with its capital");
  assert.notEqual(E.slur("So this is it", 4, { seed: "c" }).split(" ")[0], "So", "a line's first word is no name");
  assert.equal(E.slur("see @UUID[x.s] s/s 3rd 1st", 4, { seed: "d" }).split(" ").slice(1).join(" "), "@UUID[x.s] s/s 3rd 1st", "links and figures stay");
  assert.equal(E.slur("  spaces  stay\n here ", 4, { seed: "e" }).replace(/\S+/g, "w"), "  w  w\n w ");
});

test("the sway: small, slow, from nothing, more with each degree", () => {
  const worst = (d) => { let turn = 0, off = 0, step = 0, was = E.swayAt(0, d);
    for (let t = 0; t <= 120000; t += 100) { const s = E.swayAt(t, d); turn = Math.max(turn, Math.abs(s.turn)); off = Math.max(off, Math.abs(s.x), Math.abs(s.y)); step = Math.max(step, Math.abs(s.turn - was.turn)); was = s; }
    return { turn: turn * 180 / Math.PI, off, step: step * 180 / Math.PI * 10 }; };
  assert.deepEqual(E.swayAt(0, 4), { turn: 0, x: 0, y: 0 }); assert.deepEqual(E.swayAt(5000, 0), { turn: 0, x: 0, y: 0 });
  const w = [1, 2, 3, 4].map(worst);
  for (let i = 1; i < 4; i++) { assert.ok(w[i].turn > w[i - 1].turn); assert.ok(w[i].off > w[i - 1].off); }
  assert.ok(w[3].turn <= 2 && w[3].off <= 20, "a small turn and drift, even Stinking Drunk");
  assert.ok(w[3].step < 1.5, `under 1.5 degrees a second (${w[3].step})`);
  assert.ok(w[0].turn > 0.1, "and one you can see at the first");
  const between = Math.abs(E.swayAt(3000, 1.5).turn);
  assert.ok(between > Math.abs(E.swayAt(3000, 1).turn) && between < Math.abs(E.swayAt(3000, 2).turn), "it grows from one degree to the next, never jumps");
});

test("what the table is told", () => {
  const c = { now: 5 * 86400 + 20 * H, into: 20 * H, day: 86400 };
  assert.deepEqual([c.now + H + 600, c.now + 11 * H + 600, c.now + 52 * H, c.now - 21 * H].map((t) => E.whenText(t, c)), ["21:10", "07:10 tomorrow", "00:00 in 3 days", "23:00 yesterday"]);
  assert.equal(E.penaltyText(1), "-10 to WS, BS, Ag, Dex and Int"); assert.equal(E.penaltyText(7), "-30 to WS, BS, Ag, Dex and Int");
  const due = E.dueText(E.norm({ fails: 2, last: T0, off: null }), { sph: H, when: (t) => `${t / H}h` });
  assert.match(due, /^Drunk: 2 failed Consume Alcohol Tests, -20 to WS, BS, Ag, Dex and Int; the sobering Test is due at 1001h/);
  assert.match(E.dueText(E.norm({ hang: T0 }), { sph: H, when: () => "noon" }), /^Hungover until noon: Fatigued/);
  assert.equal(E.dueText(E.norm(null), { sph: H, when: () => "" }), "");
  assert.match(E.turnNote("The Smith"), /^The Smith is Stinking Drunk: a Move or an Action on their Turn, not both \(Core p\. 121\)/);
});
