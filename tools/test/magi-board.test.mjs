// Dustin's MAGI board (project-files/magi/magi-system.html): what its page makes of usage.jsonl and of the bridge's
// feed, logs\magi.json (dm-kit/panel/magi.py; spec #112 Build 2). The page is one inline script, so the parts that
// read are cut out of it and run here; the page itself is looked at in a browser.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const page = fs.readFileSync(path.join(ROOT, "project-files/magi/magi-system.html"), "utf8");
const { lines } = JSON.parse(fs.readFileSync(path.join(ROOT, "dm-kit/panel/tests/magi-lines.json"), "utf8"));

function cut(from, to) {
  assert.equal(page.split(from).length, 2, `once in the page: ${from}`);
  const a = page.indexOf(from), b = page.indexOf(to, a);
  assert.ok(b > a, `after it: ${to}`);
  return page.slice(a, b);
}
const board = new Function(`${cut("const KEYS = [", "const COL = {")}
${cut("function compute(", "async function sh(")}
${cut("// A job's verdict shows on its block", "// What counts as an emergency")}
return { parseUsage, look: (sc, st, gate, feed, recent = []) => { S.recent = recent; return compute(sc, st, gate, feed); } };`)();

test("a usage line is the same job on the page as in the bridge's feed", () => {
  for (const { line, is } of lines) assert.deepEqual(board.parseUsage(JSON.stringify(line)), is ? [is] : [], JSON.stringify(line));
});

const idle = { busy: false, status: "ready", local: { state: "unavailable", reason: "KoboldCpp not found" } };
const feed = (minds = {}) => ({ t: Date.now() / 1000, recent: [], emergencies: [], minds: {
  melchior: { state: "off", doing: "Not available: KoboldCpp not found", standin: null },
  balthasar: { state: "ready", doing: "Gatekeeper warm", standin: null },
  casper: { state: "ready", doing: "Waiting for the table", standin: null }, ...minds } });

test("the feed's own words show, for each mind", () => {
  const M = board.look(idle, idle, null, feed({ balthasar: { state: "working", doing: "telling Miri's roll", standin: null } }));
  assert.deepEqual([M.balthasar.s, M.balthasar.doing], ["working", "telling Miri's roll"]);
  assert.deepEqual([M.casper.s, M.casper.doing], ["ready", "Waiting for the table"]);
  assert.deepEqual([M.melchior.s, M.melchior.doing], ["off", "Not available: KoboldCpp not found"]);
});

test("the feed says who stands in for whom: a silent Melchior alone is no stand-in", () => {
  const quiet = board.look(idle, idle, null, feed());
  assert.deepEqual([quiet.melchior.chip || "", quiet.balthasar.chip || ""], ["", ""]);
  const M = board.look(idle, idle, null, feed({ balthasar: { state: "working", doing: "writing the night's notes", standin: "melchior" } }));
  assert.deepEqual([M.melchior.chip, M.balthasar.chip], ["Balthasar standing in", "Standing in for Melchior"]);
});

test("with no feed the page still guesses from the bridge's own state", () => {
  const M = board.look({ ...idle, busy: true, status: "thinking" }, idle, { ready: true }, null);
  assert.deepEqual([M.casper.s, M.casper.doing], ["working", "thinking · campaign"]);
  assert.deepEqual([M.balthasar.doing, M.balthasar.chip], ["Gatekeeper warm", "Standing in for Melchior"]);
  assert.equal(board.look(null, null, null, null).casper.s, "off");
});

test("a job just finished flashes its verdict, also with the feed", () => {
  const done = { t: Date.now() / 1000 - 1, mind: "balthasar", job: "handed a roll back", mode: "sandbox", v: "discussion", w: "casper" };
  const M = board.look(idle, idle, null, feed(), [done]);
  assert.deepEqual([M.balthasar.s, M.balthasar.doing], ["discussion", "handed a roll back"]);
  assert.deepEqual([M.casper.s, M.casper.doing], ["discussion", "taking it from Balthasar"]);
});
