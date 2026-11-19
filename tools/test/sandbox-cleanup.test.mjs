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
  const f = new Function("game", "PARTY", "lc", "HELPER", "LESSONS", `${SRC.slice(start, end)}\nreturn { sandboxLeftovers, isCopy, realPCs };`);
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
  assert.deepEqual(ids(L.unflagged), ["j9", "loose"], "what sits in a sandbox folder without a flag is left and named");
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

test("the build deletes actors only through sandboxLeftovers, and stops on a blocked one before any change", () => {
  const build = SRC.slice(SRC.indexOf('case "build": {'), SRC.indexOf("// 2. the sandbox helper journal"));
  assert.match(build, /const \{ scenes: sbScenes, actors, journals, blocked, unflagged \} = sandboxLeftovers\(alsoIds\);/);
  const stop = build.indexOf("if (blocked.length) return `STOPPED before any change");
  assert.ok(stop > 0, "a blocked actor stops the build");
  for (const change of ["c.delete()", "Scene.deleteDocuments", "Actor.deleteDocuments", "JournalEntry.deleteDocuments"])
    assert.ok(build.indexOf(change) > stop, `${change} comes after the stop`);
  const all = [...SRC.matchAll(/Actor\.deleteDocuments\(([^)]*\))/g)].map((m) => m[1]);
  assert.deepEqual(all, ["actors.map(x => x.id)"], "the one actor delete in sandbox.js is the build's flagged list");
  assert.doesNotMatch(SRC, /folder\?\.id === \w+\?\.id/, "no folder match that undefined === undefined can pass");
});
