// The disease and healing tests' clean-up puts their throwaway people INTO the Build bin folder (issue #134's PC step,
// 2026-12-25: 13 of them were renamed and flagged but lay in no folder, so "Sandbox setup" build took them for another
// build's running test and refused). Run anywhere with Node 18+:  node --test tools/test/*.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { binSick } from "../../dm-kit/build-test/disease-and-healing/bin-sick.mjs";

function world({ folders = [{ id: "bin", type: "Actor", name: "Build bin" }], actors }) {
  const made = [];
  const doc = (a) => ({ ...a, flags: { world: a.flags ?? {} }, updates: 0,
    getFlag(scope, k) { return this.flags[scope]?.[k]; },
    async update(p) {
      if (a.refuses) throw new Error("refused");
      this.updates++;
      if ("name" in p) this.name = p.name;
      if ("folder" in p) this.folder = folders.find((f) => f.id === p.folder) ?? null;
      if (p["flags.world.buildBin"]) this.flags.world.buildBin = p["flags.world.buildBin"];
    } });
  globalThis.game = { folders, actors: actors.map(doc) };
  globalThis.Folder = { create: async (d) => { const f = { id: `new${made.length}`, ...d }; made.push(f); folders.push(f); return f; } };
  return { actors: globalThis.game.actors, made };
}
// what the sandbox build counts as binned (sandbox.js `binned`)
const binned = (d) => !!d.getFlag("world", "buildBin") && d.folder?.name === "Build bin";

test("a test person goes into the Build bin folder, renamed and flagged", async () => {
  const { actors: [a] } = world({ actors: [{ id: "a", name: "zz Sick Test NPC", folder: null, flags: { sickTest: true } }] });
  const said = await binSick({ by: "a test" });
  assert.ok(binned(a));
  assert.equal(a.name, "(bin) zz Sick Test NPC");
  assert.equal(a.getFlag("world", "buildBin").name, "zz Sick Test NPC");
  assert.match(said.join(), /binned 1 /);
});

test("one an earlier run flagged but left in no folder is moved in, its old name and date kept", async () => {
  const was = { name: "zz Sick Test NPC", folder: null, by: "disease and healing PC step", at: "2026-12-15T22:00:00.000Z" };
  const { actors: [a] } = world({ actors: [{ id: "a", name: "(bin) zz Sick Test NPC", folder: null, flags: { sickTest: true, buildBin: was } }] });
  await binSick({ by: "a test" });
  assert.ok(binned(a));
  assert.equal(a.name, "(bin) zz Sick Test NPC");
  assert.deepEqual(a.getFlag("world", "buildBin"), was);
});

test("one in the bin already, and anybody else's actor, are left alone", async () => {
  const bin = { id: "bin", type: "Actor", name: "Build bin" };
  const { actors } = world({ folders: [bin], actors: [
    { id: "a", name: "(bin) zz Sick Test NPC", folder: bin, flags: { sickTest: true, buildBin: { name: "zz Sick Test NPC" } } },
    { id: "b", name: "Marta Holz", folder: null, flags: { sandbox: true } },
    { id: "c", name: "zz Bandit", folder: null, flags: { movementTest: true } }] });
  assert.deepEqual(await binSick({ by: "a test" }), ["nothing of the disease tests to bin"]);
  assert.deepEqual(actors.map((a) => a.updates), [0, 0, 0]);
});

test("the folder is made when the world has none, and one that will not move is named", async () => {
  const { actors: [a], made } = world({ folders: [], actors: [
    { id: "a", name: "zz Sick Test NPC", folder: null, flags: { sickTest: true } },
    { id: "b", name: "zz Sick Test NPC", folder: null, flags: { sickTest: true }, refuses: true }] });
  const said = await binSick({ by: "a test" });
  assert.equal(made.length, 1);
  assert.ok(binned(a));
  assert.match(said.join("\n"), /NOT binned: "zz Sick Test NPC" \(b\): refused/);
});

test("run alone through a link to dm-kit, as on the PC, it starts (from another folder, so it finds no Foundry and says so)", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "sick-bin-"));
  try {
    fs.symlinkSync(path.resolve(import.meta.dirname, "..", "..", "dm-kit"), path.join(tmp, "dm-kit"), "junction");
    const r = spawnSync(process.execPath, ["dm-kit/build-test/disease-and-healing/bin-sick.mjs"], { cwd: tmp, encoding: "utf8" });
    assert.match(r.stdout, /FAIL run this from the clone's top folder/);
    assert.equal(r.status, 1);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});
