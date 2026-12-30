// Tests for the Sandbox check (test sandbox Build 2, issue #36): the macro's pure helpers (dm-kit/foundry/sandbox-check.js,
// read out of the macro body as sandbox-restore.test.mjs does), that the macro and its loader compile, and a lint of
// what it fires (dm-kit/sandbox/check.json): every DM Helper and Scene Maker action is fired or named in notFired, every
// value a line needs is one the check has or an earlier line saves, every pattern compiles, every macro is a managed
// one, and every bridge endpoint is one the bridge serves. Run anywhere with Node 18+:  node --test tools/test/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const read = (p) => readFileSync(path.join(ROOT, p), "utf8");
const SRC = read("dm-kit/foundry/sandbox-check.js");
const C = JSON.parse(read("dm-kit/sandbox/check.json"));
const MACROS = JSON.parse(read("foundry-macros/macros.json"));
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;

const start = SRC.indexOf("// ---------- pure helpers");
const end = SRC.indexOf("// ---------- end of pure helpers");
assert.ok(start > 0 && end > start, "the pure helpers block is where the test expects it in sandbox-check.js");
const H = new Function("lc", `${SRC.slice(start, end)}\nreturn { PLACEHOLDER, escRe, fillText, fill, short, judge, saves, picked, refusal, diff, doFault, DOOR_STATES };`)(
  (s) => String(s ?? "").trim().toLowerCase());

// the values the macro gives every line (sandbox-check.js, "what the lines need" and the files op)
const BASE = new Set(["tag", "ready", "hub", "hubId", "copy", "copyFirst", "door", "hidden", "light", "card", "person", "paper", "recap"]);

test("the macro and its loader compile as macro bodies", () => {
  assert.doesNotThrow(() => new AsyncFunction("args", "scope", SRC));
  assert.doesNotThrow(() => new AsyncFunction("args", "scope", read("foundry-macros/sandbox-check.js")));
});

test("the macro's bug report carries the words the bridge takes out again", () => {
  const py = read("dm-kit/panel/sandbox_check.py");
  const js = /const BUG_MARK = "([^"]+)"/.exec(SRC)?.[1];
  assert.ok(js, "BUG_MARK in sandbox-check.js");
  assert.ok(py.includes(`BUG_MARK = "${js}"`), "the same BUG_MARK in sandbox_check.py");
});

test("fill puts values in, keeps what is missing, and escapes them in a pattern", () => {
  const missing = new Set();
  assert.deepEqual(H.fill({ a: "{hub} and {x}", b: ["{tag}"], n: 3, z: null }, { hub: "The Inn", tag: "zz" }, missing),
    { a: "The Inn and {x}", b: ["zz"], n: 3, z: null });
  assert.deepEqual([...missing], ["x"]);
  assert.equal(H.fillText("^{hub}\\.", { hub: "A (b)." }, new Set(), true), "^A \\(b\\)\\.\\.");
  assert.equal(H.fillText("{n}", { n: 0 }, new Set()), "0");
});

test("judge: green only for an answer that matches and says nothing bad", () => {
  const line = { macro: "DM Helper", expect: "^Moved \"{hub}\"" };
  assert.equal(H.judge('Moved "Inn (x)" to dawn', line, { hub: "Inn (x)" }).state, "ok");
  assert.equal(H.judge('Moved "Inn" to dawn', line, { hub: "Inn (x)" }).state, "fail");
  assert.match(H.judge("Moved", line, {}).detail, /needs \{hub\}/);
  assert.equal(H.judge("", line).state, "fail");
  assert.equal(H.judge("", { empty: true }).state, "ok");
  assert.equal(H.judge("DM Helper error: x is not defined", { macro: "DM Helper" }).state, "fail");
  assert.equal(H.judge("DM Helper file missing (404)", { macro: "DM Helper" }).state, "fail");
  assert.equal(H.judge("DM Helper threw: no answer in 60 s", { macro: "DM Helper" }).state, "fail");
  assert.equal(H.judge("done\nWARNING: the token is gone", {}).state, "fail");
  assert.equal(H.judge("Refused: not in the sandbox", {}).state, "fail");
  assert.equal(H.judge("GM only", {}).state, "fail");
  assert.equal(H.judge("all fine, no WARNINGs", {}).state, "ok");
  // a line's own bad pattern replaces the default one
  assert.equal(H.judge("Refused: none to remove", { bad: "no clock named" }).state, "ok");
  assert.equal(H.judge("there is no clock named zz", { bad: "no clock named" }).state, "fail");
  assert.equal(H.judge("Removed {x}", { bad: "{tag} clock" }, { tag: "a.b" }).state, "ok");
  assert.match(H.judge("anything", { bad: "No token for {person}" }, {}).detail, /needs \{person\}/);
});

test("saves keeps the first group and names what it could not read", () => {
  assert.deepEqual(H.saves("built X as Actor.abc123", { id: "Actor\\.(\\w+)", other: "^nothing (\\d+)" }), { got: { id: "abc123" }, lost: ["other"] });
  assert.deepEqual(H.saves("x", undefined), { got: {}, lost: [] });
});

test("picked: by id or group, any case; nothing picked means every line", () => {
  const l = { id: "dh-status", group: "DM Helper" };
  assert.ok(H.picked(l, []));
  assert.ok(H.picked(l, undefined));
  assert.ok(H.picked(l, ["DH-STATUS"]));
  assert.ok(H.picked(l, ["dm helper"]));
  assert.ok(!H.picked(l, ["Scene Maker"]));
});

test("refusal: never with a player in, not while the campaign is being played unless forced", () => {
  assert.match(H.refusal({ players: ["A"] }), /^Refused: A is logged in/);
  assert.match(H.refusal({ players: ["A", "B"], force: true }), /A, B are logged in/);
  assert.equal(H.refusal({ campaignActive: false, combat: true, playerSeconds: 5 }), null);
  assert.match(H.refusal({ campaignActive: true, combat: true }), /a fight is running/);
  assert.match(H.refusal({ campaignActive: true, playerSeconds: 600 }), /10 min ago/);
  assert.equal(H.refusal({ campaignActive: true, playerSeconds: 4000 }), null);
  assert.equal(H.refusal({ campaignActive: true, playerSeconds: null }), null);
  assert.equal(H.refusal({ campaignActive: true, combat: true, playerSeconds: 1, force: true }), null);
  // the bridge did not say whether the campaign is being played: refused on a campaign scene, not in the sandbox
  assert.match(H.refusal({ campaignActive: true, unknown: "HTTP 404" }), /did not say .*HTTP 404/);
  assert.equal(H.refusal({ campaignActive: false, unknown: "HTTP 404" }), null);
  assert.equal(H.refusal({ campaignActive: true, unknown: "HTTP 404", force: true }), null);
});

test("diff names each path that changed, and nothing when the same", () => {
  const a = { t: 1, pcs: { x: { system: 5, items: 1 } }, j: { L: 2 } };
  assert.deepEqual(H.diff(a, structuredClone(a)), []);
  const b = structuredClone(a); b.pcs.x.items = 2; b.t = 9; b.j.N = 1;
  assert.deepEqual(H.diff(a, b).map((s) => s.split(":")[0]).sort(), ["j.N", "pcs.x.items", "t"]);
  assert.deepEqual(H.diff([1], [2]), ["(all): [1] -> [2]"]);
});

// ---------- the lint of check.json ----------
const placeholders = (v) => [...JSON.stringify(v ?? null).matchAll(new RegExp(H.PLACEHOLDER.source, "g"))].map((m) => m[1]);
const cases = (file) => {
  const src = read(file);
  const from = src.indexOf("\nswitch (act) {");
  assert.ok(from > 0, `${file} has its switch (act)`);
  return [...src.slice(from).matchAll(/^ {2}case "([a-z-]+)":/gm)].map((m) => m[1]);
};

test("check.json: ids unique, each line one kind, every macro a managed one", () => {
  const ids = [...C.lines.map((l) => l.id), ...C.bridge.map((b) => b.id)];
  assert.equal(new Set(ids).size, ids.length, `duplicate ids: ${ids.filter((x, i) => ids.indexOf(x) !== i)}`);
  const managed = new Set(MACROS.managed.map((m) => m.name));
  assert.ok(managed.has("Sandbox check") && managed.has("Sandbox setup"));
  for (const l of C.lines) {
    assert.match(l.id, /^[a-z0-9]+(-[a-z0-9]+)*$/, l.id);
    assert.ok(l.group && l.name, `${l.id} has a group and a name`);
    assert.ok(!!l.macro !== !!l.do, `${l.id}: a macro or Do lines, not both`);
    if (l.macro) assert.ok(managed.has(l.macro), `${l.id}: "${l.macro}" is a managed macro`);
    if (l.do) assert.ok(Array.isArray(l.do) && l.do.every((x) => /^> Do: /.test(x)), `${l.id}: Do lines start "> Do: "`);
    if (l.state) assert.ok(["door", "light", "token"].includes(Object.keys(l.state)[0]), `${l.id}: a known state`);
    for (const k of Object.keys(l)) assert.ok(k in C.keys || ["group", "name"].includes(k), `${l.id}: "${k}" is a key check.json explains`);
  }
});

test("check.json: every value a line needs is the check's own or saved by an earlier line", () => {
  const have = new Set(BASE);
  for (const l of C.lines) {
    const need = placeholders([l.args, l.do, l.state, l.made, l.expect, l.bad]);
    for (const k of need) assert.ok(have.has(k), `${l.id} needs {${k}}, which no earlier line saves`);
    for (const k of Object.keys(l.save ?? {})) have.add(k);
    for (const k of placeholders(l.temp)) assert.ok(have.has(k), `${l.id}'s temp needs {${k}}, which neither it nor an earlier line saves`);
  }
});

test("check.json: every pattern compiles, and each save has one group", () => {
  const vals = Object.fromEntries([...BASE, ...C.lines.flatMap((l) => Object.keys(l.save ?? {}))].map((k) => [k, "x.y"]));
  for (const l of C.lines) {
    for (const k of ["expect", "bad"]) if (l[k]) assert.doesNotThrow(() => new RegExp(H.fillText(l[k], vals, new Set(), true), "im"), `${l.id} ${k}`);
    for (const [k, re] of Object.entries(l.save ?? {})) {
      assert.doesNotThrow(() => new RegExp(re, "m"), `${l.id} save ${k}`);
      assert.equal(new RegExp(`${re}|`).exec("").length - 1, 1, `${l.id} save ${k} has one group`);
    }
  }
});

test("check.json: every DM Helper and Scene Maker action is fired, or named in notFired with its reason", () => {
  for (const [macro, file] of [["DM Helper", "dm-kit/foundry/dm-helper.js"], ["Scene Maker", "dm-kit/foundry/scene-maker.js"]]) {
    const fired = new Set(C.lines.filter((l) => l.macro === macro).map((l) => l.args?.action));
    const skipped = C.notFired?.[macro] ?? {};
    for (const act of cases(file)) assert.ok(fired.has(act) || skipped[act], `${macro} ${act} is not fired and not in notFired`);
    for (const act of fired) assert.ok(cases(file).includes(act), `${macro} has no action "${act}"`);
  }
});

test("check.json: every line that makes a scene names it with the check's tag", () => {
  for (const l of C.lines.filter((x) => x.args?.action && ["make", "build", "open"].includes(x.args.action) && x.macro === "Scene Maker"))
    assert.ok(l.made, `${l.id} makes a scene, so it says which (made), and the check removes it`);
  for (const l of C.lines.filter((x) => x.made)) assert.ok(/^\{(tag|ready)\}/.test(l.made), `${l.id}: its scene's name starts with the check's tag`);
});

test("check.json: every bridge endpoint is one the bridge serves", () => {
  const py = read("dm-kit/panel/bridge_routes.py");
  const gets = py.slice(py.indexOf("def do_GET"), py.indexOf("def do_POST"));
  const posts = py.slice(py.indexOf("def do_POST"));
  for (const b of C.bridge) {
    const p = b.path.split("?")[0];
    if (b.post) assert.ok(posts.includes(`self.path == "${p}"`), `POST ${p}`);
    else assert.ok(gets.includes(`self.path.startswith("${p}")`), `GET ${p}`);
  }
});

test("check.json: a line that expects a capital Refused has its own bad, or judge takes the refusal for a fault", () => {
  const wants = C.lines.filter((l) => l.macro && /^\^Refused/.test(l.expect ?? ""));
  assert.ok(wants.length >= 2, "the lines are read");
  assert.deepEqual(wants.filter((l) => !l.bad || new RegExp(l.bad, "im").test("Refused: no")).map((l) => l.id), []);
});

// review item 28 (2026-12-25): the check runs with no player in the game, so the spend note's own answer there
// ("failed: ...'s player is not in the game") is the line working, and was 37 of 61 findings
test("a Do line's failed or refused answer is a fault only where the line does not mean to be refused", () => {
  const res = (result) => [{ text: "> Do: x", result }];
  assert.equal(H.doFault([], {}), true, "no result at all");
  assert.equal(H.doFault(res("failed: no such door"), {}), true);
  assert.equal(H.doFault(res("Refused: not now"), {}), true);
  assert.equal(H.doFault(res("failed: no such door"), { refusal: true }), false);
  assert.equal(H.doFault(res("the door is closed"), {}), false);
});

test("check.json: the spend note's line is green with nobody playing the copy, and with someone", () => {
  const line = C.lines.find((l) => l.id === "do-options");
  const vals = { copy: "Gundrik (Tutorial)" };
  const run = (result) => {
    const res = [{ text: "> Do: options Gundrik (Tutorial)", result }];
    if (H.doFault(res, line)) return "fail";
    return H.judge(res.map((x) => `${x.text}: ${x.result}`).join("\n"), line, vals).state;
  };
  assert.equal(run("failed: Gundrik (Tutorial)'s player is not in the game: nothing was shown, and nothing is spent for them"), "ok");
  assert.equal(run("Gundrik (Tutorial)'s player was shown the full note"), "ok");
  assert.equal(run("Gundrik (Tutorial) holds nothing to spend"), "ok");
  assert.equal(run("failed: the options note is not loaded in the table's window (press F5 there)"), "fail");
  assert.equal(run("failed: no such form"), "fail");
});
