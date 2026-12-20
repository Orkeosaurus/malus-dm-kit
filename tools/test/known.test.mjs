// Tests for the players' "What we know" journal (malus-narrator/known-engine.js and known.js, world cards #114 Build 2,
// decision 6): the "Players know" of the world cards the DM marked known, one page per group, kept in step with the
// bridge's GET /known. Run anywhere with Node 18+:  node --test tools/test/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MOD = path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator");
const K = await import(pathToFileURL(path.join(MOD, "known-engine.js")).href);

const DATA = {
  rev: "r1",
  groups: [
    { key: "places", name: "Places", entries: [{ name: "The Old Toll Inn", text: "- An inn by the old toll gate\n- Marta keeps it" }] },
    { key: "lore", name: "Lore", entries: [{ name: "The Miller's Debt", text: "The miller owes **someone** a year's flour." },
                                           { name: "<script>", text: "a <b>tag</b> & more" }] },
    { key: "things", name: "Things", entries: [] },
  ],
};

test("pages: one per group with entries, in the bridge's order, each entry a heading and its text", () => {
  const pages = K.knownPages(DATA);
  assert.deepEqual(pages.map((p) => [p.key, p.name]), [["places", "Places"], ["lore", "Lore"]]);
  assert.equal(pages[0].html, '<div class="malus-handout malus-known"><h2>The Old Toll Inn</h2>' +
    "<ul><li>An inn by the old toll gate</li><li>Marta keeps it</li></ul></div>");
  assert.match(pages[1].html, /<h2>The Miller's Debt<\/h2><p>The miller owes <b>someone<\/b> a year's flour.<\/p>/);
  assert.match(pages[1].html, /<h2>&lt;script&gt;<\/h2><p>a &lt;b&gt;tag&lt;\/b&gt; &amp; more<\/p>/, "names and text are escaped");
  assert.ok(!/<img/.test(pages.map((p) => p.html).join("")), "no picture");
  assert.deepEqual(K.knownPages({ groups: [] }), []);
  assert.deepEqual(K.knownPages(null), []);
  assert.deepEqual(K.knownPages({ groups: [{ key: "lore", name: "Lore", entries: [{ name: "X", text: "  " }] }] }), [],
    "an entry with no text is no entry");
});

test("plan: only what changed is written, a page not ours is left alone", () => {
  const want = K.knownPages(DATA);
  const have = [
    { id: "p1", key: "places", name: "Places", sort: 100, hash: K.hash(want[0].html) },
    { id: "p2", key: "lore", name: "Lore", sort: 200, hash: "stale" },
    { id: "p3", key: "groups", name: "Groups", sort: 300, hash: "x" },
    { id: "p4", key: null, name: "Dustin's own page", sort: 50, hash: null },
  ];
  const t = K.plan(have, want, 1);
  assert.deepEqual(t.drop, ["p3"]);
  assert.deepEqual(t.update.map((u) => u._id), ["p2"]);
  assert.equal(t.update[0]["flags.world.malusKnownHash"], K.hash(want[1].html));
  assert.deepEqual(t.create, []);
  const fresh = K.plan([], want, 1);
  assert.deepEqual(fresh.create.map((c) => [c.name, c.sort, c.flags.world.malusKnownPage]), [["Places", 100, "places"], ["Lore", 200, "lore"]]);
});

// ---------- known.js on a made-up Foundry ----------
const setPath = (o, k, v) => { const ks = k.split("."); let t = o; for (const x of ks.slice(0, -1)) t = t[x] ??= {}; t[ks.at(-1)] = v; };
const flagOf = (d) => (scope, k) => d.flags?.[scope]?.[k];
let nextId = 1;
class FakePage {
  constructor(d, parent) { Object.assign(this, structuredClone(d)); this.id = `pg${nextId++}`; this.parent = parent; this.getFlag = flagOf(this); }
}
class FakeJournal {
  constructor(d) { Object.assign(this, structuredClone(d)); this.id = `j${nextId++}`; this.pages = []; this.getFlag = flagOf(this); this.writes = []; }
  async createEmbeddedDocuments(type, list, opts) { this.writes.push(["create", list.length, opts]); for (const d of list) this.pages.push(new FakePage(d, this)); }
  async updateEmbeddedDocuments(type, list, opts) {
    this.writes.push(["update", list.length, opts]);
    for (const u of list) { const p = this.pages.find((x) => x.id === u._id); for (const [k, v] of Object.entries(u)) if (k !== "_id") setPath(p, k, v); }
  }
  async deleteEmbeddedDocuments(type, ids, opts) { this.writes.push(["delete", ids.length, opts]); this.pages = this.pages.filter((p) => !ids.includes(p.id)); }
  async update(ch) { for (const [k, v] of Object.entries(ch)) setPath(this, k, v); }
}
const hooks = {};
const me = { id: "uDustin", name: "Dustin", isGM: true, active: true, isSelf: true };
globalThis.CONST = { DOCUMENT_OWNERSHIP_LEVELS: { OBSERVER: 2 }, JOURNAL_ENTRY_PAGE_FORMATS: { HTML: 1 } };
globalThis.game = { journal: [], user: me, world: { id: "malus" }, users: [me, { id: "uClaude", name: "Claude", isGM: true, active: true, isSelf: false }] };
game.users.activeGM = me;
globalThis.JournalEntry = { create: async (d) => { const j = new FakeJournal(d); game.journal.push(j); return j; } };
globalThis.Hooks = { on: (name, fn) => { (hooks[name] ??= []).push(fn); } };
const S = await import(pathToFileURL(path.join(MOD, "known.js")).href);
const folders = [];
const folder = async (name) => { folders.push(name); return { id: name ? "fSandboxHandouts" : "fHandouts" }; };

test("syncKnown: no journal until something is known, then one per mode, kept in step", async () => {
  assert.equal(await S.syncKnown({ rev: "r0", groups: [] }, "campaign", { folder }), null);
  assert.equal(S.knownJournal("campaign"), null, "nothing known: no empty journal");
  assert.deepEqual(await S.syncKnown(DATA, "campaign", { folder }), { create: 2, update: 0, drop: 0 });
  const j = S.knownJournal("campaign");
  assert.equal(j.name, "What we know");
  assert.equal(j.folder, "fHandouts");
  assert.equal(j.ownership.default, 2, "every player can read it");
  assert.deepEqual(j.pages.map((p) => [p.name, p.sort]), [["Places", 100], ["Lore", 200]]);
  assert.ok(j.writes.every(([, , o]) => o?.malusKnown), "its own writes are tagged");
  assert.equal(await S.syncKnown(DATA, "campaign", { folder }), null, "the same rev: nothing looked at");
  const less = { rev: "r2", groups: [DATA.groups[1]] };
  assert.deepEqual(await S.syncKnown(less, "campaign", { folder }), { create: 0, update: 1, drop: 1 },
    "a group with nothing known loses its page");
  assert.deepEqual(await S.syncKnown({ rev: "r3", groups: [] }, "campaign", { folder }), { create: 0, update: 0, drop: 1 });
  assert.equal(j.pages.length, 0);
  assert.equal(await S.syncKnown({ error: "x" }, "campaign", { folder }), null, "a bridge error changes nothing");

  assert.deepEqual(await S.syncKnown(DATA, "tutorial", { folder }), { create: 2, update: 0, drop: 0 });
  const t = S.knownJournal("tutorial");
  assert.equal(t.name, "What we know (Sandbox)");
  assert.equal(t.folder, "fSandboxHandouts");
  assert.deepEqual(folders, [undefined, "Sandbox handouts"]);
  assert.equal(game.journal.length, 2, "one journal a mode, ever");
});

test("initKnown: a hand edit is put back, its own writes are not; tick asks the bridge for each mode", async () => {
  const [st, si] = [globalThis.setTimeout, globalThis.setInterval];
  globalThis.setTimeout = globalThis.setInterval = () => ({ unref() {} });
  try { S.initKnown(); } finally { globalThis.setTimeout = st; globalThis.setInterval = si; }
  const j = S.knownJournal("tutorial");
  const page = j.pages[0];
  const good = page.text.content;
  for (const fn of hooks.updateJournalEntryPage) fn(page, {}, { malusKnown: true }, me.id);
  assert.equal(await S.syncKnown(DATA, "tutorial", { folder }), null, "its own write is not a hand edit");
  page.text.content = "<p>scribbled</p>";
  for (const fn of hooks.updateJournalEntryPage) fn(page, { text: {} }, {}, me.id);
  assert.deepEqual(await S.syncKnown(DATA, "tutorial", { folder }), { create: 0, update: 1, drop: 0 });
  assert.equal(page.text.content, good);
  const asked = [];
  globalThis.fetch = async (u) => { asked.push(u); return { ok: true, json: async () => ({ ...DATA, rev: "r9" }) }; };
  await globalThis.MalusKnown.sync();
  assert.deepEqual(asked, ["http://127.0.0.1:30777/known?mode=campaign", "http://127.0.0.1:30777/known?mode=tutorial"]);
  assert.equal(S.knownJournal("campaign").pages.length, 2, "the campaign's journal filled again");
  me.isSelf = false; game.users[0].isSelf = false;     // another window: the table GM's is the one that writes
  asked.length = 0;
  await globalThis.MalusKnown.sync();
  assert.deepEqual(asked, [], "not the table GM's window: nothing fetched");
});
