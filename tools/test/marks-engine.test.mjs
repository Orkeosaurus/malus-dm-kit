// Battlefields that remember (issue #189): the ageing rules on their own (malus-narrator/marks-engine.js). The Foundry half
// is marks.test.mjs. Run: node --test tools/test/*.test.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import * as E from "../../dm-kit/voice/foundry-module/malus-narrator/marks-engine.js";

const DAY = 86400;
const body = (o = {}) => ({ id: "b1", kind: "body", x: 100, y: 100, t: 0, stage: "fresh", token: "t1", name: "Orc", body: "flesh", size: 1, img: "orc.webp", ...o });
const mark = (kind, o = {}) => ({ id: `${kind}1`, kind, x: 0, y: 0, t: 0, stage: E.firstStage(kind), ...o });
const after = (marks, days, setting) => E.age(marks, { now: days * DAY, setting });
const stages = (r) => r.marks.map((m) => m.stage);

test("where the place is: a town cleans up, a cave has a roof, the road has neither; the DM's word wins", () => {
  assert.equal(E.settingOf({ tags: ["street", "town"] }), "peopled");
  assert.equal(E.settingOf({ tags: ["inn", "taproom"], indoor: true }), "peopled");
  assert.equal(E.settingOf({ tags: ["inn", "abandoned"], indoor: true }), "roof");
  assert.equal(E.settingOf({ tags: ["forest", "road"] }), "wild");
  assert.equal(E.settingOf({ tags: ["cave"], underground: true }), "roof");
  assert.equal(E.settingOf({ make: { kind: "village", state: "lived in" } }), "peopled");
  assert.equal(E.settingOf({ make: { kind: "village", state: "abandoned" } }), "wild");
  assert.equal(E.settingOf({ make: { kind: "dungeon", state: "held" }, indoor: true, underground: true }), "roof");
  assert.equal(E.settingOf({ tags: ["forest"] }, "peopled"), "peopled");
  assert.equal(E.settingOf({}), "wild");
});

test("in the wild: animals after a day, bones after three weeks, little after a year", () => {
  const b = [body()];
  assert.deepEqual(stages(after(b, 0.5, "wild")), ["fresh"]);
  assert.deepEqual(stages(after(b, 2, "wild")), ["torn"]);
  assert.deepEqual(stages(after(b, 20, "wild")), ["torn"]);
  assert.deepEqual(stages(after(b, 28, "wild")), ["bones"]);
  assert.deepEqual(stages(after(b, 400, "wild")), ["little"]);
  assert.equal(after(b, 4000, "wild").gone.length, 1);
  assert.deepEqual(after(b, 2, "wild").changed.map((c) => c.from), ["fresh"]);
});

test("the brief's PC check: 2 days, 4 weeks and a year, in the wild and in a town", () => {
  const all = [body(), mark("blood"), mark("scorch"), mark("door")];
  assert.deepEqual(stages(after(all, 2, "wild")), ["torn", "dried", "black", "splinters"]);
  assert.deepEqual(stages(after(all, 28, "wild")), ["bones", "faded", "splinters"]);
  assert.deepEqual(stages(after(all, 400, "wild")), ["little", "splinters"]);
  assert.deepEqual(stages(after(all, 2, "peopled")), ["stain", "faded"], "a town has cleaned up in a day: a stain for a week");
  assert.deepEqual(after(all, 2, "peopled").gone.map((m) => m.kind), ["body", "door"]);
  assert.deepEqual(stages(after(all, 8, "peopled")), []);
  assert.deepEqual(stages(after(all, 28, "roof")), ["bones", "stain", "black", "splinters"], "out of the rain a stain stays");
});

test("a skeleton put down is bones at once; a mark never grows younger", () => {
  assert.deepEqual(stages(after([body({ body: "bones" })], 2, "wild")), ["bones"]);
  assert.deepEqual(stages(after([mark("blood", { stage: "stain" })], 2, "wild")), ["stain"], "the DM's clean holds");
  assert.equal(after([mark("blood", { stage: "stain" })], 8, "wild").gone.length, 1);
  assert.deepEqual(stages(after([body({ stage: "bones" })], 2, "wild")), ["bones"]);
});

test("what a Reanimate may raise: flesh while torn, bones after, nothing of a few scattered bones", () => {
  assert.equal(E.raisedAs(body({ stage: "fresh" })), null, "the token itself is the body");
  assert.equal(E.raisedAs(body({ stage: "torn" })), "flesh");
  assert.equal(E.raisedAs(body({ stage: "bones" })), "bones");
  assert.equal(E.raisedAs(body({ stage: "little" })), null);
  assert.equal(E.raisedAs(mark("blood")), null);
});

test("at most 30 a map: the oldest small ones go first, a body only when nothing small is left", () => {
  const marks = [body({ t: 0 }), ...Array.from({ length: 32 }, (_, i) => mark("blood", { id: `k${i}`, t: i + 1 }))];
  const r = E.trim(marks);
  assert.equal(r.keep.length, 30);
  assert.deepEqual(r.drop.map((m) => m.id), ["k0", "k1", "k2"]);
  assert.ok(r.keep.some((m) => m.kind === "body"));
  const bodies = Array.from({ length: 31 }, (_, i) => body({ id: `b${i}`, t: i }));
  assert.deepEqual(E.trim(bodies).drop.map((m) => m.id), ["b0"]);
});

test("two Criticals on one square are one pool", () => {
  const ms = [mark("blood", { x: 100, y: 100 })];
  assert.ok(E.near(ms, "blood", { x: 130, y: 100 }, 50));
  assert.equal(E.near(ms, "blood", { x: 300, y: 100 }, 50), null);
  assert.equal(E.near(ms, "scorch", { x: 100, y: 100 }, 50), null);
});

test("the looks: Foundry's own icons and the packs' bones; the same mark lies the same way every time", () => {
  const torn = E.lookOf(body({ stage: "torn" }));
  assert.match(torn.src[0], /art\/body\.svg$/, "a lying body, not the token's portrait");
  assert.ok(!torn.tint && torn.h > torn.w);
  const beast = E.lookOf(body({ stage: "torn", beast: true }));
  assert.equal(beast.src[0], "orc.webp", "a beast keeps its own picture, darkened");
  assert.ok(beast.tint);
  const bones = E.lookOf(body({ stage: "bones", size: 2 }));
  assert.match(bones.src[0], /Skeleton_Humanoid/);
  assert.equal(bones.src.at(-1), "icons/svg/bones.svg");
  assert.equal(bones.h, 2.2, "a Large creature's bones are larger");
  assert.match(E.lookOf(body({ stage: "bones", beast: true })).src[0], /Bones_Yellowed_Arranged/);
  assert.equal(E.lookOf(body({ stage: "fresh" })), null, "while it is fresh the token lies there");
  assert.equal(E.lookOf(mark("scorch", { r: 3 })).w, 3);
  assert.deepEqual(E.lookOf(mark("blood")), E.lookOf(mark("blood")));
  assert.ok(E.pictures().includes("icons/svg/blood.svg") && !E.pictures().includes("token"));
});

test("the DM's line: what lies there and how old it looks, and nothing a character feels", () => {
  const wild = after([body(), body({ id: "b2", name: "Orc 2" }), mark("blood"), mark("door")], 28, "wild");
  const said = E.lineFor(wild.marks, { now: 28 * DAY, setting: "wild", gone: wild.gone, put: 2, place: "The ford" });
  assert.match(said, /^What the fight left on "The ford" \(about four weeks ago; it looks weeks old\): the bones of two, picked clean and the splinters of a broken door\./);
  assert.match(said, /Gone since: the blood\./);
  assert.match(said, /Code took two dead tokens off the map and laid what is left in its place; what was still on them is gone, unless you say it lies there still\./);
  assert.match(said, /A Reanimate can still raise the two, as Skeletons\./);
  assert.doesNotMatch(said, /smell|stench|fear|dread|you feel/i);

  const town = after([body(), mark("blood")], 2, "peopled");
  const t = E.lineFor(town.marks, { now: 2 * DAY, setting: "peopled", gone: town.gone, put: 1 });
  assert.match(t, /What the fight left \(two days ago; it looks days old\): an old bloodstain\. Somebody has cleaned up: one body is gone\./);

  const fresh = E.lineFor([body()], { now: 3600, setting: "wild" });
  assert.match(fresh, /less than a day ago; it looks fresh\): one body where it fell \(Orc\)\./);
  const none = after([mark("blood")], 30, "wild");
  assert.match(E.lineFor(none.marks, { now: 30 * DAY, gone: none.gone }), /^Nothing is left of the fight about four weeks ago\. Gone since: the blood\./);
  assert.equal(E.lineFor([], { now: 0 }), "");
  assert.match(E.lineFor([body()], { now: 9 * DAY, kept: "the duke's order" }), /You said they stay as they are \(the duke's order\)/);
});
