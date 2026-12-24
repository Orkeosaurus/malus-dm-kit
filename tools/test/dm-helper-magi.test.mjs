// Tests for the DM Helper's "magi" action (MAGI vote #113; brief project-files/briefs/magi-vote.md): what it hands the
// bridge, and what the DM reads back when the vote is over, refused, or the bridge does not answer. dm-helper.js is a macro
// body: it runs here as an async function on a small Foundry mock. Run anywhere with Node 18+:  node --test tools/test/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const CODE = readFileSync(path.join(ROOT, "dm-kit/foundry/dm-helper.js"), "utf8");
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
const CALL = { action: "magi", kind: "ruling", question: "Does the rope hold?", options: ["It holds", "It snaps"], pick: 2, why: "a better scene" };

// answer: what the bridge says to POST /magi (a function may throw). -> {out: what the DM reads, sent: the calls to /magi}
async function call(answer, args = CALL) {
  const sent = [];
  const journal = { name: "DM Helper", pages: [], getFlag: () => undefined, async update() {} };
  const list = (xs) => Object.assign([...xs], { contents: xs, get: () => null, getName: () => null });
  const game = { user: { isGM: true }, time: { worldTime: 0 }, scenes: { active: null, filter: () => [], get: () => null, find: () => null }, journal: { getName: (n) => (n === "DM Helper" ? journal : null) },
    actors: list([]), users: list([]), combats: [], tables: list([]), packs: Object.assign([], { get: () => null, filter: () => [] }), settings: { get: () => null } };
  const foundry = { utils: { deepClone: (v) => (v === undefined ? undefined : structuredClone(v)) } };
  const fetch = async (url, opts) => {
    if (!String(url).endsWith("/magi")) return { ok: true, json: async () => ({ packs: [], state: {} }) };
    sent.push(JSON.parse(opts.body));
    return { ok: true, json: async () => answer() };
  };
  const out = await new AsyncFunction("args", "scope", "game", "foundry", "fetch", "JournalEntry", "ui", "CONFIG", "Hooks", "ChatMessage", "canvas", CODE)(
    args, {}, game, foundry, fetch, { create: async () => journal }, { notifications: { info() {}, warn() {} } }, {}, { on() {}, once() {} },
    { create: () => { throw new Error("nothing may go to chat"); } }, {});
  return { out, sent };
}

test("the DM's call goes to the bridge with the party beside it, and its answer comes back word for word", async () => {
  globalThis.MalusFight = { partyFacts: () => [{ name: "Anna", wounds: "3/12" }], foeNames: () => ["Wolf 2"] };
  try {
    const { out, sent } = await call(() => ({ ok: true, text: "MAGI: option 1, 2 to 1." }));
    assert.equal(out, "MAGI: option 1, 2 to 1.");
    const { action, ...said } = CALL;
    assert.deepEqual(sent, [{ ...said, mode: "campaign", pcs: [{ name: "Anna", wounds: "3/12" }], foes: ["Wolf 2"] }]);
  } finally { delete globalThis.MalusFight; }
});

test("a call that is none is refused with the reason; the party that cannot be read stops no vote", async () => {
  globalThis.MalusFight = { partyFacts: () => { throw new Error("no scene"); } };
  try {
    const { out, sent } = await call(() => ({ ok: false, why: "kind is death, ruling or plot" }));
    assert.equal(out, "refused: kind is death, ruling or plot");
    assert.deepEqual([sent[0].pcs, sent[0].foes], [[], []]);
  } finally { delete globalThis.MalusFight; }
});

test("no answer from the bridge: the DM's own pick stands", async () => {
  const { out } = await call(() => { throw new Error("down"); });
  assert.match(out, /^MAGI: no vote \(the bridge did not answer \(down\)\), so your own pick stands\. Do not mention a vote\.$/);
});
