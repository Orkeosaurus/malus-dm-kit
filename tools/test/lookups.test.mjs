// Tests for the guide's look-ups on a helper's answer (malus-narrator/lookups.js, guide look-ups #89 Build 2): the DM
// Helper's and the Scene Maker's loaders add the part the bridge hands for that call, and any failure leaves the
// answer as it was. Run anywhere with Node 18+:  node --test tools/test/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import { readFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const L = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/lookups.js")).href);

const scene = (tutorial) => ({ scenes: { active: { getFlag: (s, k) => (s === "world" && k === "tutorial" ? tutorial : undefined) } } });
const reply = (body, ok = true) => async (url) => { reply.last = url; return { ok, json: async () => body }; };

test("the part comes under the answer", async () => {
  const f = reply({ text: "[Look-up ...]\nRecord them.", files: ["guide/hirelings/hiring.md"] });
  const out = await L.withLookUp("DM Helper", { action: "Hire", place: "Altdorf" }, "Hired: Hans.", { fetchFn: f, g: scene(false) });
  assert.equal(out, "Hired: Hans.\n\n[Look-up ...]\nRecord them.");
  const u = new URL(reply.last);
  assert.equal(u.pathname, "/part");
  assert.deepEqual(Object.fromEntries(u.searchParams), { mode: "campaign", macro: "DM Helper", action: "hire", op: "" });
});

test("the sandbox asks for the sandbox DM's part; args.space wins over the scene", async () => {
  const f = reply({ text: "" });
  await L.withLookUp("Scene Maker", { action: "cast", op: "X" }, "ok", { fetchFn: f, g: scene(true) });
  assert.equal(new URL(reply.last).searchParams.get("mode"), "tutorial");
  assert.equal(new URL(reply.last).searchParams.get("op"), "x");
  await L.withLookUp("Scene Maker", { action: "cast", space: "campaign" }, "ok", { fetchFn: f, g: scene(true) });
  assert.equal(new URL(reply.last).searchParams.get("mode"), "campaign");
});

test("nothing to bring, a refusal, a throw or no bridge: the answer as it was", async () => {
  const g = scene(false);
  assert.equal(await L.withLookUp("DM Helper", { action: "status" }, "a", { fetchFn: reply({ text: "", files: [] }), g }), "a");
  assert.equal(await L.withLookUp("DM Helper", { action: "status" }, "a", { fetchFn: reply({ text: "x" }, false), g }), "a");
  assert.equal(await L.withLookUp("DM Helper", { action: "status" }, "a", { fetchFn: async () => { throw new Error("refused"); }, g }), "a");
  assert.equal(await L.withLookUp("DM Helper", { action: "status" }, "a", { fetchFn: undefined, g }), "a");
});

test("a bridge that does not answer in time: the answer as it was", async () => {
  const hang = (url, { signal }) => new Promise((_, rej) => signal.addEventListener("abort", () => rej(new Error("aborted"))));
  assert.equal(await L.withLookUp("DM Helper", { action: "pass" }, "a", { fetchFn: hang, g: scene(false), ms: 20 }), "a");
});

test("no action, or an answer that is not text: not asked", async () => {
  let asked = 0;
  const f = async () => { asked++; return { ok: true, json: async () => ({ text: "x" }) }; };
  assert.equal(await L.withLookUp("DM Helper", {}, "a", { fetchFn: f, g: scene(false) }), "a");
  const obj = { a: 1 };
  assert.equal(await L.withLookUp("DM Helper", { action: "x" }, obj, { fetchFn: f, g: scene(false) }), obj);
  assert.equal(asked, 0);
});

test("both loaders pass their answer through it, and keep their own error line", () => {
  for (const [file, name] of [["foundry-macros/dm-helper.js", "DM Helper"], ["dm-kit/foundry/scene-maker-macro.js", "Scene Maker"]]) {
    const src = readFileSync(path.join(ROOT, file), "utf8");
    assert.match(src, new RegExp(`withLookUp\\("${name}", _args, _out\\)`), file);
    assert.match(src, new RegExp(`return \`${name} error: `), file);
    assert.match(src, /catch \(e\) \{\n  return _out;\n\}/, `${file}: a failed import leaves the answer`);
  }
});
