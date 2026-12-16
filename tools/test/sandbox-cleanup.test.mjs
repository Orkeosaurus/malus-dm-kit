// Tests for what a sandbox build may delete (dm-kit/foundry/sandbox.js, sandboxLeftovers), thread "Finish the test
// sandbox in the repo", 2026-11-19. The second build on the PC matched "actors in the Tutorial folder" after that
// folder was gone (undefined === undefined) and deleted every actor outside a folder: the real PCs, an NPC and the
// item pile. Now only flagged documents go, and a flagged actor a player owns or plays stops the build.
// Run anywhere with Node 18+:  node --test tools/test/*.test.mjs
// The block is read out of sandbox.js (a macro body, not a module) and run against a mock world.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const SRC = readFileSync(path.join(ROOT, "dm-kit/foundry/sandbox.js"), "utf8");
const start = SRC.indexOf("// a copy points at a real PC");
const end = SRC.indexOf("// ---------- end of what a build may delete");
assert.ok(start > 0 && end > start, "the cleanup block is where the test expects it in sandbox.js");
const HELPER = "DM Helper (Sandbox)", LESSONS = "Tutorial: lessons";

class Coll extends Array {
  get contents() { return [...this]; }
  get(id) { return this.find((d) => d.id === id); }
  getName(n) { return this.find((d) => d.name === n); }
}
const doc = (id, name, { type = "npc", folder = null, flags = {}, owners = [] } = {}) => ({
  id, name, type, folder: folder ? { name: folder } : null, flags: { world: flags },
  getFlag(scope, k) { return this.flags[scope]?.[k]; },
  testUserPermission(u, level) { return level === "OWNER" && owners.includes(u.id); },
});

function world({ party = null } = {}) {
  const users = Coll.from([
    { id: "gm", isGM: true, character: null },
    { id: "u1", isGM: false, character: { id: "pc1" } },
    { id: "u2", isGM: false, character: { id: "pc2" } },
  ]);
  // as on the PC on 2026-11-19: the real party, an NPC and the item pile outside any folder, and no "Tutorial" folder
  const actors = Coll.from([
    doc("pc1", "First Player PC", { type: "character", owners: ["u1"] }),
    doc("pc2", "Second Player PC", { type: "character", owners: ["u2"] }),
    doc("pc3", "Unowned PC", { type: "character" }),
    doc("npc1", "Campaign NPC"),
    doc("pile", "Default Item Pile"),
    doc("hire", "Campaign hireling", { folder: "Hirelings" }),
    doc("c1", "First (Tutorial)", { type: "character", folder: "Sandbox", owners: ["u1"], flags: { tutorialCopy: true, tutorialOf: "pc1", sandbox: true } }),
    doc("c2", "Second (Tutorial)", { type: "character", folder: "Sandbox", owners: ["u2"], flags: { tutorialCopy: true, tutorialOf: "pc2", sandbox: true } }),
    doc("c3", "Unowned (Tutorial)", { type: "character", folder: "Sandbox", flags: { tutorialCopy: true, tutorialOf: "pc3", sandbox: true } }),
    doc("sbh", "Sandbox hireling", { folder: "Sandbox", flags: { sandbox: true } }),
    doc("old", "Old tutorial NPC", { flags: { tutorialNPC: true } }),
    doc("loose", "Unflagged in the sandbox folder", { folder: "Sandbox" }),
  ]);
  const journal = Coll.from([
    doc("j1", "DM Helper", { flags: { dmHelperConfig: {} } }),
    doc("j2", "Party ledger"),
    doc("j3", HELPER, { flags: { dmHelperConfig: {} } }),
    doc("j4", "Party ledger (Sandbox)", { folder: "Sandbox" }),
    doc("j5", "Sandbox test card", { folder: "Sandbox", flags: { sandboxCard: true, sandbox: true } }),
    doc("j6", LESSONS, { folder: "Tutorial" }),
    doc("j7", "Notice", { folder: "Sandbox handouts", flags: { handout: { id: "sandbox-notice" } } }),
    doc("j8", "Campaign notice", { flags: { handout: { id: "notice" } } }),
    doc("j9", "A note left in the sandbox folder", { folder: "Sandbox" }),
  ]);
  const scenes = Coll.from([doc("s1", "Hub", { flags: { tutorial: true } }), doc("s2", "Campaign road")]);
  const game = { users, actors, journal, scenes };
  const lc = (s) => String(s ?? "").trim().toLowerCase();
  const f = new Function("game", "PARTY", "lc", "HELPER", "LESSONS", `${SRC.slice(start, end)}\nreturn { sandboxLeftovers, isCopy, realPCs, binPatch, othersText };`);
  return { game, ...f(game, party, lc, HELPER, LESSONS) };
}
const ids = (list) => [...list].map((d) => d.id).sort();

test("a build with no Tutorial folder deletes only the sandbox's own: the real PCs, NPCs and item pile stay", () => {
  const W = world();
  const L = W.sandboxLeftovers(["pc3"]);
  assert.deepEqual(ids(L.actors), ["c1", "c2", "c3", "old", "sbh"]);
  for (const id of ["pc1", "pc2", "pc3", "npc1", "pile", "hire"]) assert.ok(!ids(L.actors).includes(id), `${id} is never deleted`);
  assert.deepEqual(ids(L.blocked), [], "the copies are their players' by design and do not stop the build");
  assert.deepEqual(ids(L.journals), ["j3", "j4", "j5", "j7"], "campaign journals, the lessons and a campaign handout stay");
  assert.deepEqual(ids(L.scenes), ["s1"]);
  assert.deepEqual(ids(L.unflagged), ["j6", "j9", "loose"], "what sits in a sandbox folder without a flag is left and named (the old lesson journal too, since #101 Build 2 binned it)");
});

test("a flagged actor that a player owns or plays, or that is a party PC, stops the build", () => {
  const W = world();
  W.game.actors.get("pc1").flags.world.sandbox = true;                                   // a stray flag on a real sheet
  W.game.actors.get("pc2").flags.world = { tutorialCopy: true, tutorialOf: "pc2" };      // a "copy" of itself is no copy
  W.game.actors.get("pc3").flags.world.tutorialNPC = true;                               // unowned, but remembered from also
  const L = W.sandboxLeftovers(["pc3"]);
  assert.deepEqual(ids(L.blocked), ["pc1", "pc2", "pc3"]);
  assert.equal(W.isCopy(W.game.actors.get("pc2")), false);
});

test("an animal bought in the sandbox is binned with it, though its buyer's player owns it (mounts #111)", () => {
  const W = world();
  W.game.actors.push(doc("horse", "First's Riding Horse", { type: "creature", folder: "Sandbox", owners: ["u1"], flags: { sandbox: true, malusMount: { owner: "c1", state: "led" } } }));
  W.game.actors.push(doc("stray", "A player's own creature", { type: "creature", owners: ["u1"], flags: { sandbox: true } }));
  const L = W.sandboxLeftovers([]);
  assert.ok(ids(L.actors).includes("horse"));
  assert.deepEqual(ids(L.blocked), ["stray"], "only a bought animal goes; any other owned sheet still stops the build");
  W.game.actors.push(doc("pc4", "A PC with the flag", { type: "character", owners: ["u2"], flags: { sandbox: true, malusMount: { owner: "x" } } }));
  assert.ok(ids(W.sandboxLeftovers([]).blocked).includes("pc4"), "a character is never let by");
});

test("a copy a user plays as their character stops the build too", () => {
  const W = world();
  W.game.users.get("u1").character = { id: "c1" };
  assert.deepEqual(ids(W.sandboxLeftovers([]).blocked), ["c1"]);
});

test("the party from party.js counts as well as the owned sheets", () => {
  const W = world({ party: { isPC: (x) => x.id === "pc3" } });
  W.game.actors.get("pc3").flags.world.sandbox = true;
  assert.deepEqual(ids(W.sandboxLeftovers([]).blocked), ["pc3"], "a PC played from the GM login, not in also, is still protected");
});

test("another build's test pieces in the sandbox are named, and stop the build before any change", () => {
  // 2026-11-28: token placement Build 2's test ran a build, which deleted NPC movement Build 2's "zz Movement test"
  // scene (tutorial + movementTest) and its actor "zz Hand" (sandbox + movementTest)
  const W = world();
  W.game.scenes.push(doc("s3", "zz Movement test", { flags: { tutorial: true, movementTest: true } }));
  W.game.actors.push(doc("hand", "zz Hand", { flags: { sandbox: true, movementTest: { by: "routines" } } }));
  W.game.journal.push(doc("j10", "Lights test notes", { flags: { sandbox: true, lightsTest: true } }));
  W.game.actors.push(doc("off", "A test actor outside the sandbox", { flags: { placementTest: true } }));
  const L = W.sandboxLeftovers([]);
  assert.deepEqual(L.others.map((o) => o.doc.id).sort(), ["hand", "j10", "s3"]);
  assert.deepEqual(L.others.find((o) => o.doc.id === "hand").flags, ["movementTest"]);
  assert.match(W.othersText(L.others), /zz Movement test.*movementTest/);
  assert.match(W.othersText(L.others), /actor "zz Hand"/);
  assert.equal(W.othersText([]), "");
  const flagOff = W.sandboxLeftovers([]);
  W.game.scenes.get("s3").flags.world.movementTest = false;               // a flag set false marks nothing
  assert.ok(!W.sandboxLeftovers([]).others.some((o) => o.doc.id === "s3"));
  assert.ok(flagOff.others.length === 3);
});

test("a binned copy, still owned by its player, is no real PC and no name for also (PC step 2, 2026-11-28)", () => {
  const W = world();
  const c = W.game.actors.get("c1");
  c.flags.world = { buildBin: { name: "First (Tutorial)", world: { tutorialCopy: true, tutorialOf: "pc1", sandbox: true } } };
  c.name = "(bin) First (Tutorial)";
  assert.ok(!W.realPCs([]).includes(c), "a binned copy is not copied again");
  assert.ok(!W.realPCs(["c1"]).includes(c), "not even when remembered from also");
  assert.ok(W.realPCs([]).some((x) => x.id === "pc1"), "the real PC still is");
});

test("a copy never carries a bin flag", () => {
  assert.match(SRC.slice(SRC.indexOf("async function makeCopy"), SRC.indexOf("async function matchReal")), /delete d\.flags\.world\.buildBin;/);
});

test("what is in the Build bin already is no leftover and no other build's piece", () => {
  const W = world();
  W.game.scenes.push(doc("s4", "(bin) zz Movement test", { folder: "Build bin", flags: { tutorial: true, movementTest: true, buildBin: { name: "zz Movement test" } } }));
  W.game.actors.get("sbh").flags.world.buildBin = { name: "Sandbox hireling" };
  W.game.actors.get("sbh").folder = { name: "Build bin" };
  // a copy of a binned copy, made by the first fixed build: the bin flag came along, but it sits in the Sandbox folder
  W.game.actors.push(doc("bogus", "(bin) (Tutorial)", { type: "character", folder: "Sandbox", owners: ["u1"],
    flags: { tutorialCopy: true, tutorialOf: "c1", sandbox: true, buildBin: { name: "First (Tutorial)" } } }));
  const L = W.sandboxLeftovers([]);
  assert.ok(ids(L.actors).includes("bogus"), "a bin flag outside the Build bin folder is binned with the rest");
  assert.ok(!ids(L.scenes).includes("s4") && !ids(L.actors).includes("sbh"));
  assert.deepEqual(L.others, []);
});

test("a bin patch renames, files and strips the sandbox flags, and keeps them all in the bin flag", () => {
  const W = world();
  const s = W.game.scenes.get("s1");
  s.navigation = true;
  const p = W.binPatch(s, { by: "Sandbox setup build", at: "2026-11-28", folder: "binS" });
  assert.equal(p.name, "(bin) Hub");
  assert.equal(p.folder, "binS");
  assert.equal(p.navigation, false);
  assert.equal(p["flags.world.-=tutorial"], null, "a binned scene is no sandbox scene any more");
  assert.deepEqual(p["flags.world.buildBin"], { name: "Hub", folder: null, by: "Sandbox setup build", at: "2026-11-28", navigation: true, world: { tutorial: true }, ownership: {} });
  const c = W.binPatch(W.game.actors.get("c1"), { by: "x", at: "d", folder: "binA" });
  for (const k of ["tutorialCopy", "tutorialOf", "sandbox"]) assert.equal(c[`flags.world.-=${k}`], null);
  assert.equal(c.navigation, undefined, "only a scene has navigation");
  W.game.actors.get("c1").ownership = { default: 0, u1: 3, gm: 3 };
  const o = W.binPatch(W.game.actors.get("c1"), { by: "x", at: "d", folder: "binA" });
  assert.deepEqual(o.ownership, { default: 0, u1: 0, gm: 0 }, "the player loses sight of a binned copy");
  assert.ok(!Object.keys(o).some((k) => k.startsWith("ownership.")), "no ownership.-= keys: v14 refuses them and drops the whole update");
  assert.deepEqual(o["flags.world.buildBin"].ownership, { default: 0, u1: 3, gm: 3 }, "the old owners are kept");
  assert.equal(W.isCopy({ ...W.game.actors.get("c1"), flags: { world: {} }, getFlag() { return undefined; } }), false);
});

test("the build bins, never deletes: it goes through sandboxLeftovers and binDocs, and stops first on a blocked actor or another build's pieces", () => {
  const build = SRC.slice(SRC.indexOf('case "build": {'), SRC.indexOf("// 2. the sandbox helper journal"));
  assert.match(build, /const \{ scenes: sbScenes, actors, journals, blocked, unflagged, others \} = sandboxLeftovers\(alsoIds\);/);
  const stop = build.indexOf("if (blocked.length) return `STOPPED before any change");
  const stop2 = build.indexOf("if (others.length) return `STOPPED before any change");
  assert.ok(stop > 0 && stop2 > 0, "a blocked actor and another build's pieces stop the build");
  const first = build.indexOf("binDocs(");
  assert.match(build, /if \(notBinned\.length\) return/, "a piece that could not be binned stops the build before anything new is made");
  assert.ok(first > stop && first > stop2, "binning comes after both stops");
  for (const del of ["Scene.deleteDocuments", "Actor.deleteDocuments", "JournalEntry.deleteDocuments"])
    assert.ok(!build.includes(del), `the build has no ${del}`);
  assert.doesNotMatch(SRC, /Actor\.deleteDocuments/, "sandbox.js deletes no actor anywhere");
  assert.doesNotMatch(SRC, /Scene\.deleteDocuments/, "sandbox.js deletes no scene anywhere");
  assert.doesNotMatch(SRC, /folder\?\.id === \w+\?\.id/, "no folder match that undefined === undefined can pass");
});
