// The Do lines' count (issue #56): which of the DM's tool calls a "> Do:" line covers (dm-kit/build-test/do-lines/do-lib.mjs).
import test from "node:test";
import assert from "node:assert/strict";
import { classify, registry } from "../../dm-kit/build-test/do-lines/do-lib.mjs";

const F = (tool, input) => ({ name: `mcp__foundry-mcp__${tool}`, input });
const M = (macroId, args) => F("execute-macro", { macroId, args });

test("classify: the short forms, the registry's macro actions and what stays a call", () => {
  const reg = registry();
  assert.ok(reg["DM Helper"]?.accounts, "the registry is read from dm-kit/hand/do.json");
  const yes = [
    [F("toggle-token-condition", { tokenId: "t", conditionId: "bleeding", active: true }), "condition"],
    [F("set-door-state", { sceneIdentifier: "s", wallIds: ["w"], state: "open" }), "door"],
    [F("update-token", { tokenId: "t", updates: { hidden: true } }), "hide"],
    [F("update-canvas-elements", { elementType: "light", updates: [{ id: "l", changes: { hidden: true } }] }), "light"],
    [F("manage-actors", { action: "update", updates: [{ id: "Miri", system: { "status.fortune.value": 2 } }] }), "sheet"],
    [F("manage-actors", { action: "update", updates: [{ id: "Miri", system: { status: { corruption: { value: 1 } } } }] }), "sheet"],
    [F("manage-actors", { action: "update", updates: [{ id: "Miri", system: { "details.experience.total": 9, "details.experience.log": [] } }] }), "xp"],
    [M("DM Helper", { action: "accounts", op: "add", kind: "debt", text: "x" }), "macro DM Helper accounts add"],
    [M("Scene Maker", { action: "meet", who: "Hooded man" }), "macro Scene Maker meet"],
    [M("YouTube Music", { action: "score", cue: "dread" }), "macro YouTube Music score"],
    [M("DM Tools", { action: "card", title: "x" }), "macro DM Tools card"],
  ];
  for (const [call, form] of yes) assert.deepEqual(classify(call, reg), { covered: true, form }, JSON.stringify(call));
  const no = [
    F("toggle-token-condition", { conditionId: "dead" }),
    F("update-token", { updates: { x: 10, y: 20 } }),
    F("update-canvas-elements", { elementType: "light", updates: [{ id: "l", changes: { "config.dim": 4 } }] }),
    F("manage-actors", { action: "update", updates: [{ id: "Bandit", system: { "status.wounds.value": 3 } }] }),
    F("manage-actors", { action: "place", actorId: "x" }),
    F("move-token", { tokenId: "t" }),
    M("DM Helper", { action: "status" }),
    M("DM Helper", { action: "accounts", op: "list" }),
    M("DM Helper", { action: "accounts", op: "remove", id: "a1" }),
    M("DM Helper", { action: "pass", hours: 2 }),
    M("Scene Maker", { action: "cast", who: [] }),
    M("Scene Maker", { action: "meet", op: "sweep" }),
    M("YouTube Music", { action: "score" }),
    M("YouTube Music", { action: "score", hold: true }),
    { name: "Edit", input: {} },
  ];
  for (const call of no) assert.equal(classify(call, reg).covered, false, JSON.stringify(call));
});
