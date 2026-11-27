// Tests for the DM Helper's record lists (issue #76, the record-keeping gaps): old closed accounts can be listed and
// searched, and finished offstage clocks no longer fill the after-session list. Runs dm-kit/foundry/dm-helper.js (a
// macro body) on a small mock of the Foundry globals it reads: no calendar (days are "day N"), one "DM Helper"
// journal holding the flags. Node 18+:  node --test tools/test/
// The real check is dm-kit/build-test/small-fixes/ in the PC step.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const SRC = readFileSync(path.join(ROOT, "dm-kit/foundry/dm-helper.js"), "utf8");
const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;
const macro = new AsyncFunction("args", "scope", SRC);
const deep = (o) => (o === undefined ? o : structuredClone(o));

function world(day) {
  const flags = {};
  const j = {
    name: "DM Helper", pages: [], getFlag: (s, k) => deep(flags[k]),
    async setFlag(s, k, v) { flags[k] = deep(v); }, async unsetFlag(s, k) { delete flags[k]; },
    async update(u) { for (const [k, v] of Object.entries(u)) { const m = k.match(/^flags\.world\.(\w+)$/); if (m) flags[m[1]] = deep(v); } },
  };
  const list = (xs) => Object.assign(xs, { get: (id) => xs.find((x) => x.id === id), getName: (n) => xs.find((x) => x.name === n), contents: xs });
  globalThis.game = {
    user: { isGM: true, id: "gm", name: "Gamemaster" }, users: list([]), actors: list([]), scenes: list([]),
    journal: list([j]), time: { worldTime: day * 86400 + 3600 * 12 }, i18n: { localize: (s) => s },
    settings: { get: () => null }, folders: list([]),
  };
  globalThis.foundry = { utils: { deepClone: deep, mergeObject: (a, b) => ({ ...a, ...b }), setProperty() {}, hasProperty: () => false } };
  globalThis.JournalEntry = { create: async () => j };
  return { flags, run: (args) => macro(args, args), at: (d) => { game.time.worldTime = d * 86400 + 3600 * 12; } };
}

test("accounts: a closed entry older than 30 days shows with closed: true and with search; list stays open-only", async () => {
  const w = world(100);
  await w.run({ action: "accounts", op: "add", kind: "debt", text: "Owes the smith for the horseshoes", who: "Smith Hanna", amount: "3 SS" });
  await w.run({ action: "accounts", op: "add", kind: "promise", text: "Promised to find the miller's dog", who: "The miller" });
  const ids = w.flags.dmHelperAccounts.list.map((e) => e.id);
  await w.run({ action: "accounts", op: "close", id: ids[0], outcome: "paid in full by the party" });
  w.at(200);                                                  // 100 game days later
  assert.doesNotMatch(await w.run({ action: "accounts", op: "list", all: true }), /smith/i, "past 30 days: all: true no longer shows it");
  const closed = await w.run({ action: "accounts", op: "list", closed: true });
  assert.match(closed, /^Closed entries, newest first \(1\):/);
  assert.match(closed, /Owes the smith for the horseshoes.*closed day 100: paid in full by the party/);
  assert.match(await w.run({ action: "accounts", op: "list", closed: true, search: "SMITH paid" }), /horseshoes/);
  assert.match(await w.run({ action: "accounts", op: "list", closed: true, search: "baker" }), /^no closed entries with "baker"/);
  const open = await w.run({ action: "accounts", op: "list", search: "dog" });
  assert.match(open, /miller's dog/);
  assert.doesNotMatch(open, /smith/i);
  assert.match(await w.run({ action: "accounts", op: "list", search: "smith" }), /^no open entries with "smith" \(closed ones: closed: true\)/);
  assert.match(await w.run({ action: "accounts", op: "list" }), /miller's dog/);
});

test("offstage: finished and settled clocks are only counted; a finished clock with an unfound trace is one line; all: true prints all", async () => {
  const w = world(10);
  const add = (name, steps) => w.run({ action: "offstage", op: "add", name, goal: `${name}'s goal`, source: "test", pace: "manual", steps });
  await add("The cult", [{ text: "burns the drop", trace: "ashes at the drop" }, { text: "posts bills", trace: "new posters" }]);
  await add("The smugglers", [{ text: "move the cargo", trace: "wet crates" }]);
  await add("The watch", [{ text: "doubles the guard" }, { text: "closes the gate" }]);
  const [cult, smug, watch] = w.flags.dmHelperClocks.map((c) => c.id);
  await w.run({ action: "offstage", op: "advance", id: cult, by: 2 });
  await w.run({ action: "offstage", op: "found", id: cult, step: 1 });
  await w.run({ action: "offstage", op: "advance", id: smug });
  await w.run({ action: "offstage", op: "advance", id: watch });
  assert.equal(w.flags.dmHelperClocks.find((c) => c.id === cult).finishedOn, 10);
  const l = await w.run({ action: "offstage", op: "list" });
  assert.match(l, new RegExp(`^${watch} "The watch" \\[running\\], 1 of 2 done`), "a running clock in full, first");
  assert.match(l, new RegExp(`${cult} "The cult" \\[FINISHED day 10\\]\\. Traces not yet found: step 2: new posters`));
  assert.doesNotMatch(l, /Goal: The cult/, "not in full");
  assert.match(l, new RegExp(`${smug} "The smugglers" \\[FINISHED day 10\\]\\. Traces not yet found: step 1: wet crates`));
  await w.run({ action: "offstage", op: "found", id: smug, step: 1 });
  const l2 = await w.run({ action: "offstage", op: "list" });
  assert.doesNotMatch(l2, /The smugglers" \[FINISHED/);
  assert.match(l2, new RegExp(`Finished and settled \\(every trace found, or none left\\): 1 \\(${smug} "The smugglers"\\); \\{op: "list", all: true\\} prints them in full\\.`));
  const all = await w.run({ action: "offstage", op: "list", all: true });
  assert.match(all, /"The smugglers" \[FINISHED\], 1 of 1 done\. Goal: The smugglers's goal/);
  assert.equal(await w.run({ action: "offstage", op: "list" }).then((x) => x.split("\n").length), l2.split("\n").length);
});
