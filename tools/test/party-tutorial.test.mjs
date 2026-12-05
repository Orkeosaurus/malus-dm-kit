// Tests for the guided tutorial's claims in malus-narrator/party.js and the pick in pick.js (issue #101 Build 1):
// while a tutorial runs, a claimed play copy is the PC of the login that claimed it (the Gamemaster window too), an
// unclaimed one is nobody's, and a master is never a PC.  Node 18+:  node --test tools/test/
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MOD = path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator");
globalThis.Hooks = { on() {}, once() {} };
globalThis.foundry = { utils: { randomID: () => "r1" } };
const P = await import(pathToFileURL(path.join(MOD, "party.js")).href);
const K = await import(pathToFileURL(path.join(MOD, "pick.js")).href);

const coll = (list) => Object.assign(list, { get: (id) => list.find((x) => x.id === id) });
function actor(id, name, flags = {}, owners = []) {
  return { id, name, type: "character", flags: { world: flags }, getFlag: (s, k) => flags[k],
    testUserPermission: (u) => owners.includes(u.id) };
}
function world() {
  const gm = { id: "gm", name: "Gamemaster", isGM: true, active: true };
  const claude = { id: "cl", name: "Claude", isGM: true, active: true };
  const sable = { id: "s", name: "Sable", isGM: false, active: true };
  const riki = { id: "k", name: "Riki", isGM: false, active: false };
  const real = actor("real", "Miri Starling", {}, ["s"]);
  const copy = actor("copy", "Miri (Tutorial)", { tutorialCopy: true, tutorialOf: "real", sandbox: true }, ["s"]);
  const master = actor("m1", "Anke Hartmann", { tutorialMaster: true });
  const p1 = actor("p1", "Anke Hartmann", { tutorialCopy: true, tutorialOf: "m1", tutorialPlay: true, sandbox: true, tutorialClaim: "s" }, ["s"]);
  const p2 = actor("p2", "Otto Lindner", { tutorialCopy: true, tutorialOf: "m2", tutorialPlay: true, sandbox: true, tutorialClaim: "gm" });
  const p3 = actor("p3", "Faelan", { tutorialCopy: true, tutorialOf: "m3", tutorialPlay: true, sandbox: true });
  const p4 = actor("p4", "Lena Brauer", { tutorialCopy: true, tutorialOf: "m4", tutorialPlay: true, sandbox: true, tutorialClaim: "k" }, ["k"]);
  globalThis.game = { user: gm, users: coll([gm, claude, sable, riki]), actors: coll([real, copy, master, p1, p2, p3, p4]),
    settings: { get: () => "" } };
  return { gm, sable, riki, real, copy, master, p1, p2, p3, p4 };
}

test("a claimed play copy is its claimer's PC; an unclaimed one and a master are nobody's", () => {
  const w = world();
  assert.equal(P.tutorialRunning(), true);
  assert.equal(P.isPC(w.p1), true);
  assert.equal(P.isPC(w.p2), true, "the Gamemaster window's claim counts, though no player owns it");
  assert.equal(P.isPC(w.p3), false);
  assert.equal(P.isPC(w.master), false);
  assert.equal(P.inGame(w.p2), true);
  assert.equal(P.inGame(w.p4), false, "its claimer is not logged in");
  assert.deepEqual(P.claimedCopies().map((a) => a.id), ["p1", "p2", "p4"]);
});

test("each login's sandbox character is its claim while a tutorial runs, else its PC's copy", () => {
  const w = world();
  assert.equal(P.sandboxPCOf(w.sable).id, "p1");
  assert.equal(P.sandboxPCOf(w.gm).id, "p2");
  for (const id of ["p1", "p2", "p3", "p4"]) game.actors.splice(game.actors.findIndex((a) => a.id === id), 1);
  assert.equal(P.tutorialRunning(), false);
  assert.equal(P.sandboxPCOf(w.sable).id, "copy");
});

test("resolve: a claimed character's name reaches its claimer, the Gamemaster window's by viaGM", () => {
  world();
  const a = P.resolve("Anke");
  assert.equal(a.pc.id, "p1");
  assert.equal(a.user.id, "s");
  assert.equal(a.viaGM, false);
  const o = P.resolve("Otto Lindner");
  assert.equal(o.user.id, "gm");
  assert.equal(o.viaGM, true);
  assert.equal(P.resolve("Miri").pc.id, "real", "the campaign's PCs resolve as before");
});

test("a master is never resolved or listed as a character", () => {
  const w = world();
  game.actors.splice(game.actors.indexOf(w.p1), 1);   // no play copy named Anke: only the master has that name
  assert.equal(P.resolve("Anke").pc, null);
});

test("the pick lists every play copy, its own marked, others' taken", () => {
  world();
  for (const a of game.actors) if (a.flags.world.tutorialPlay) a.flags.world.tutorialAbout = { species: "Human", career: "Soldier", level: "Recruit", good: "standing in a fight" };
  const list = K.choices(P.playCopies(), "s", new Map([["gm", { name: "Gamemaster" }], ["k", { name: "Riki" }]]));
  assert.deepEqual(list.map((c) => c.name), ["Anke Hartmann", "Faelan", "Lena Brauer", "Otto Lindner"]);
  const by = Object.fromEntries(list.map((c) => [c.name, c]));
  assert.equal(by["Anke Hartmann"].mine, true);
  assert.equal(by["Faelan"].taken, false);
  assert.equal(by["Lena Brauer"].taken, true);
  assert.equal(by["Lena Brauer"].by, "Riki");
  assert.equal(by["Faelan"].about, "Human Soldier (Recruit)");
});
