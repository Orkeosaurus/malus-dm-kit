// Tests for scars that show (issue #181; brief project-files/briefs/scars-that-show.md): the pure half
// (malus-narrator/scars-engine.js): which injuries and mutations owe a scar, which kept picture fits the sheet as scars
// come and go, and the words: the prompt for the new pictures, the player's strip, the DM's line. The Foundry half is
// scars.test.mjs; the pictures themselves are proved in the PC step (dm-kit/build-test/scars/test-scars.mjs).
// Run anywhere with Node 18+:  node --test tools/test/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const E = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/scars-engine.js")).href);

const injury = (id, name, key = "", value = "") => ({ id, name, type: "injury", key, where: value });
const mutation = (id, name, { kind = "physical", shows } = {}) => ({ id, name, type: "mutation", mutation: kind, shows });
const words = (items) => E.scarsOf(items).map(E.scarWords);

// ---------------------------------------------------------------- what owes a scar
test("an eye, ear, nose, arm, hand or leg cut off owes a scar; a finger, toe, foot, teeth or tongue does not", () => {
  assert.deepEqual(words([injury("a", "Amputated Eye", "lEye", "Left Eye"), injury("b", "Amputated Ear", "rEar", "Right Ear"), injury("c", "Amputated Nose", "head", "Nose"),
    injury("d", "Amputated Arm", "rArm", "Right Arm"), injury("e", "Amputated Hand", "lHand", "Left Hand"), injury("f", "Amputated Leg", "lLeg", "Left Leg")]),
  ["left eye", "right ear", "nose", "right arm", "left hand", "left leg"]);
  for (const n of ["Amputated Finger", "Amputated Toe", "Amputated Foot", "Amputated Teeth", "Amputated Tongue"])
    assert.deepEqual(E.scarsOf([injury("x", n, "lArm", "Left Arm")]), [], n);
});

test("a broken or torn limb, a Critical Wound and everything else on the sheet owe nothing", () => {
  assert.deepEqual(E.scarsOf([injury("a", "Broken Arm (Major)", "lArm"), injury("b", "Torn Leg Muscle (Minor)", "rLeg"), { id: "c", name: "Severed Hand", type: "critical", key: "lArm" },
    { id: "d", name: "Glass Eye", type: "trapping" }, { id: "e", name: "Lost Hand of a Saint", type: "trapping" }]), []);
});

test("the side comes from the hit's place, else from the words on it; an eye from a blow to the head has none", () => {
  const side = (...a) => E.scarsOf([injury("x", ...a)])[0].side;
  assert.equal(side("Amputated Eye", "lEye", ""), "left");
  assert.equal(side("Amputated Hand", "rArm", "Right Arm"), "right");
  assert.equal(side("Amputated Eye", "head", "Right Eye"), "right");
  assert.equal(side("Amputated Eye (Left)", "head", "Head"), "left");
  assert.equal(side("Amputated Eye", "head", "Head"), null);
  assert.equal(side("Amputated Ear", "", ""), null, "a key that only starts with an r or l is no side");
  assert.equal(E.scarWords(E.scarsOf([injury("x", "Amputated Eye", "head", "Head")])[0]), "eye (which one is not on the sheet)");
  assert.equal(side("Amputated Nose", "rNose", "Right"), null, "a face has one nose");
});

test("a mutation of the body shows only once its player has said so; one of the mind never does", () => {
  const no = [mutation("a", "Goat Legs"), mutation("b", "Fur", { shows: false }), mutation("c", "Dreadful Nightmares", { kind: "mental", shows: true })];
  assert.deepEqual(E.scarsOf(no), []);
  assert.deepEqual(words([mutation("b", "Fur", { shows: true })]), ["Fur"]);
});

// ---------------------------------------------------------------- what stands on the character
const eye = injury("i1", "Amputated Eye", "lEye", "Left Eye"), arm = injury("i2", "Amputated Arm", "rArm", "Right Arm");
const base = { img: "p/a.webp", token: "p/a-token.webp", tokens: [] };
const settle = (st, items, t = 100) => E.settle(st, E.scarsOf(items), { t });

test("a new scar stands on the character with its part, side and cause, and is owed until a picture shows it", () => {
  const crit = { id: "c1", name: "Devastated Eye", type: "critical", made: 50_000 };
  const st = E.settle(null, E.scarsOf([crit, { ...eye, made: 50_400 }]), { t: 100 });
  assert.deepEqual(st.scars, [{ id: "i1", what: "lost", part: "eye", side: "left", name: "Amputated Eye", cause: "Devastated Eye", at: 100 }]);
  assert.deepEqual(E.owed(st).map((s) => s.id), ["i1"]);
  assert.equal(E.stripText(st), "Lost: left eye. Your picture changes once the new one is drawn.");
  // the Critical Wound of another day is no cause
  assert.equal(E.scarsOf([crit, { ...eye, made: 900_000 }])[0].cause, "");
});

test("nothing to keep: no record is made for a whole character", () => {
  assert.equal(settle(null, []), null);
});

test("a picture put on covers the scars of that day; the next one is owed again", () => {
  let st = E.wear(settle(null, [eye]), { img: "p/b.webp", token: "p/b-token.webp", now: base, t: 200 });
  assert.equal(st.worn, 1);
  assert.deepEqual(st.looks.map((l) => [l.img, l.token, l.scars]), [["p/a.webp", "p/a-token.webp", []], ["p/b.webp", "p/b-token.webp", ["i1"]]]);
  assert.deepEqual(E.owed(st), []);
  assert.equal(E.stripText(st), null);
  st = settle(st, [eye, arm]);
  assert.equal(st.worn, 1, "the picture with the lost eye stays on");
  assert.deepEqual(E.owed(st).map((s) => s.id), ["i2"]);
});

test("a wound undone puts the fitting kept picture back: the one before it, or the first of all", () => {
  let st = E.wear(settle(null, [eye]), { img: "b", token: "bt", now: base, t: 1 });
  st = E.wear(settle(st, [eye, arm]), { img: "c", token: "ct", now: null, t: 2 });
  assert.equal(st.worn, 2);
  assert.equal(E.look(settle(st, [eye])).img, "b", "the arm undone: the picture with the lost eye");
  assert.equal(E.look(settle(st, [arm])).img, "p/a.webp", "the eye undone: no picture shows the arm alone, so the first one");
  assert.deepEqual(E.owed(settle(st, [arm])).map((s) => s.id), ["i2"]);
  assert.equal(E.look(settle(st, [])).img, "p/a.webp");
  assert.equal(E.look(settle(settle(st, []), [eye, arm])).img, "c", "the wounds back on the sheet: their picture too");
});

test("a picture taken off by hand stays off, and the one before it goes back on", () => {
  let st = E.wear(settle(null, [eye]), { img: "b", token: "bt", now: base, t: 1 });
  st = E.wear(st, { img: "patch", token: "patcht", now: null, t: 2 });                // an eye patch: a further picture, same scar
  assert.equal(E.look(st).img, "patch");
  st = E.takeOff(st);
  assert.equal(E.look(st).img, "b");
  assert.equal(E.look(settle(st, [eye])).img, "b", "looking again does not bring the patch back");
  st = E.takeOff(st);
  assert.equal(E.look(st).img, "p/a.webp");
  assert.deepEqual(E.owed(st).map((s) => s.id), ["i1"]);
  assert.equal(E.takeOff(st), null, "nothing more to take off");
  st = E.wear(st, { img: "b", token: "bt", now: base, t: 3 });
  assert.equal(st.looks.length, 3, "the same pictures again are the same look, not a fourth");
  assert.equal(E.look(st).img, "b");
});

test("the same wounds under new ids (a sheet copied to another) keep their pictures", () => {
  const st = E.wear(settle(null, [eye]), { img: "b", token: "bt", now: base, t: 1 });
  const again = settle(st, [{ ...eye, id: "other" }]);
  assert.equal(E.look(again).img, "b");
  assert.deepEqual(E.owed(again), []);
  assert.equal(again.scars[0].at, st.scars[0].at);
});

test("a token that had a picture of its own gets that one back", () => {
  const st = E.wear(settle(null, [eye]), { img: "b", token: "bt", now: { ...base, tokens: [{ id: "t2", img: "own.webp" }] }, t: 1 });
  assert.equal(E.tokenPicture(st, "t2"), "bt");
  const back = E.takeOff(st);
  assert.equal(E.tokenPicture(back, "t2"), "own.webp");
  assert.equal(E.tokenPicture(back, "t1"), "p/a-token.webp");
  assert.deepEqual([...E.pictures(st)].sort(), ["bt", "own.webp", "p/a-token.webp"]);
});

test("the side said by hand stays while the sheet does not name one", () => {
  let st = settle(null, [injury("i1", "Amputated Eye", "head", "Head")]);
  st = E.setSide(st, "right");
  assert.equal(st.scars[0].side, "right");
  assert.equal(settle(st, [injury("i1", "Amputated Eye", "head", "Head")]).scars[0].side, "right");
  // said wrong, it is put right, also after the sheet was read again
  assert.equal(E.setSide(settle(st, [injury("i1", "Amputated Eye", "head", "Head")]), "left").scars[0].side, "left");
  // a side the sheet names is never changed by hand
  assert.equal(E.setSide(settle(null, [eye]), "right").scars[0].side, "left");
});

test("a side is said for one part: an eye and an ear are asked apart, two eyes are one of each", () => {
  const both = settle(null, [injury("i1", "Amputated Eye", "head", "Head"), injury("i2", "Amputated Ear", "head", "Head")]);
  assert.equal(E.setSide(both, "left"), null);
  const one = E.setSide(both, "left", "eye");
  assert.deepEqual(one.scars.map((s) => s.side), ["left", null]);
  assert.deepEqual(E.setSide(one, "right").scars.map((s) => s.side), ["left", "right"], "only the ear still waits");
  const eyes = settle(null, [injury("i1", "Amputated Eye", "head", "Head"), injury("i2", "Amputated Eye", "head", "Head")]);
  assert.deepEqual(E.setSide(eyes, "right").scars.map((s) => s.side), ["right", "left"]);
});

// ---------------------------------------------------------------- the prompt
const facts = { name: "Testa Probe", species: "Human (Reiklander)", gender: "female", age: "31", hair: "red", eyes: "green", career: "Hunter", marks: "a broken nose", gear: ["Bow", "Leather Jack"],
  img: "worlds/w/a.webp", token: "worlds/w/a-token.webp" };
const made = (items) => settle(null, items);

test("the prompt: one for the portrait and one for the token, the sheet's facts, the woodcut look, and change only this", () => {
  const p = E.promptText(facts, made([eye]));
  assert.match(p, /PORTRAIT/);
  assert.match(p, /TOKEN/);
  for (const part of p.split(/TOKEN\b/).slice(0, 2)) {
    assert.match(part, /Change only this/);
    assert.match(part, /left eye/);
    assert.match(part, /right-hand side of the picture/, "whose left is said, so the right eye is not taken");
    assert.match(part, /woodcut/);
    assert.match(part, /Human \(Reiklander\), Hunter, female, age 31, red hair, green eyes/);
    assert.match(part, /Bow, Leather Jack/);
  }
  assert.match(p, /worlds\/w\/a\.webp/);
  assert.match(p, /worlds\/w\/a-token\.webp/);
  assert.doesNotMatch(p, /undefined|null|NaN/);
});

test("the prompt never guesses a side: it says to ask the player first", () => {
  const st = made([injury("i1", "Amputated Eye", "head", "Head")]);
  assert.match(E.promptText(facts, st), /^ASK FIRST: which eye.*Testa/);
  assert.doesNotMatch(E.promptText(facts, E.setSide(st, "right")), /ASK FIRST/);
  assert.match(E.promptText(facts, E.setSide(st, "right")), /left-hand side of the picture/);
});

test("a lost hand or arm holds nothing; a lost arm swallows the hand on it", () => {
  const hand = injury("h", "Amputated Hand", "rHand", "Right Hand");
  assert.match(E.promptText(facts, made([hand])), /right hand.*holds nothing/s);
  const both = E.promptText(facts, made([hand, arm]));
  assert.match(both, /right arm/);
  assert.doesNotMatch(both, /right hand/);
});

test("scars the picture already shows are kept, and only the new one is the change", () => {
  const st = settle(E.wear(made([eye]), { img: "b", token: "bt", now: base, t: 1 }), [eye, arm]);
  const p = E.promptText({ ...facts, img: "b", token: "bt" }, st);
  assert.match(p, /Change only this: [^\n]*right arm/);
  assert.match(p, /Already in the picture, leave it so: [^\n]*left eye/);
});

test("an aid is asked for the same way, on a picture that owes nothing", () => {
  const st = E.wear(made([eye]), { img: "b", token: "bt", now: base, t: 1 });
  assert.match(E.promptText(facts, st), /^Nothing is owed for Testa Probe/);
  assert.match(E.promptText(facts, st, { aid: "a black leather patch over the left eye" }), /Change only this: add a black leather patch over the left eye/);
});

test("Inhuman Beauty: the part is gone, and healed without a scar", () => {
  const p = E.promptText({ ...facts, beauty: true }, made([eye]));
  assert.match(p, /left eye/);
  assert.match(p, /no scar/i);
  assert.doesNotMatch(E.promptText(facts, made([eye])), /no scar/i);
});

test("a mutation in the open is described by its own name and words", () => {
  const p = E.promptText({ ...facts, looks: { m1: "Thick fur covers the body." } }, made([mutation("m1", "Fur", { shows: true })]));
  assert.match(p, /Change only this: [^\n]*Fur[^\n]*Thick fur covers the body/);
});

// ---------------------------------------------------------------- the strip and the DM's line
test("the strip: what is lost, what shows, nothing when nothing is owed", () => {
  assert.match(E.stripText(made([eye, arm, mutation("m", "Fur", { shows: true })])), /^Lost: left eye, right arm\. Shows: Fur\./);
  assert.equal(E.stripText(null), null);
});

test("the DM's line on a mutation shown or hidden", () => {
  const on = E.dmShows("Testa Probe", "Fur", true), off = E.dmShows("Testa Probe", "Fur", false);
  assert.match(on, /^\[Mutation, from the DM Helper\.\] Testa Probe's player lets Fur show/);
  assert.match(on, /portrait and token/);
  assert.match(off, /hides Fur/);
  assert.match(off, /the other characters too\. Never bring it up/);
});
