// Tests for the players' guide journal (malus-narrator/guide-engine.js, 2026-11-28, thread "Write a players' guide to
// the DM"): dm-kit/players-guide.md becomes one Foundry journal, "Players' guide", one page per "## " part, kept in step
// with the file. Run anywhere with Node 18+:  node --test tools/test/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import { readFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const G = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/guide-engine.js")).href);
const GUIDE = readFileSync(path.join(ROOT, "dm-kit/players-guide.md"), "utf8");

test("inline: HTML is escaped, then bold, italic and code", () => {
  assert.equal(G.inline("a <b> & c"), "a &lt;b&gt; &amp; c");
  assert.equal(G.inline("**Fate** and *Die Another Day*"), "<b>Fate</b> and <i>Die Another Day</i>");
  assert.equal(G.inline("type `/bug <what>` now"), "type <code>/bug &lt;what&gt;</code> now");
  assert.equal(G.inline("`a *b* c`"), "<code>a *b* c</code>", "nothing is formatted inside code");
  assert.equal(G.inline("2 x 4 * 3 yards"), "2 x 4 * 3 yards", "a lone star is not italic");
});

test("blocks: headings, paragraphs joined, lists with continuation lines and nesting", () => {
  const md = "### Tests\nRoll d100. Equal or\nunder passes.\n\n- one\n  goes on\n- two:\n  - a\n  - b\n- three\n\nAfter.";
  assert.equal(G.mdToHtml(md),
    "<h3>Tests</h3><p>Roll d100. Equal or under passes.</p>" +
    "<ul><li>one goes on</li><li>two:<ul><li>a</li><li>b</li></ul></li><li>three</li></ul><p>After.</p>");
});

test("a list right under a paragraph line still starts a list", () => {
  assert.equal(G.mdToHtml("**How we play**\n- one\n- two"), "<p><b>How we play</b></p><ul><li>one</li><li>two</li></ul>");
});

test("tables: header, separator, body, inline formatting, a pipe inside code stays in its cell", () => {
  const md = "| You type | What it is |\n| --- | --- |\n| `/me x` | An **action** |\n| `a|b` | pipe |";
  assert.equal(G.mdToHtml(md),
    "<table><thead><tr><th>You type</th><th>What it is</th></tr></thead><tbody>" +
    "<tr><td><code>/me x</code></td><td>An <b>action</b></td></tr><tr><td><code>a|b</code></td><td>pipe</td></tr></tbody></table>");
});

test("pages: one per ## part, the title dropped, the text before the first part on the first page", () => {
  const md = "# A guide\n\nIntro line.\n\n## The short version\n\n- x\n\n## 1. How it works\n\nText.\n";
  const pages = G.guidePages(md);
  assert.deepEqual(pages.map((p) => [p.key, p.name]), [["the-short-version", "The short version"], ["how-it-works", "1. How it works"]]);
  assert.equal(pages[0].html, '<div class="malus-guide"><p>Intro line.</p><ul><li>x</li></ul></div>');
  assert.equal(pages[1].html, '<div class="malus-guide"><p>Text.</p></div>');
  assert.equal(G.guidePages("").length, 0);
});

test("page keys: the part number is not part of the key, and a key is never empty or used twice", () => {
  const k = (md) => G.guidePages(md).map((p) => p.key);
  assert.deepEqual(k("## 1. Fights\n\nx\n"), k("## 7. Fights\n\nx\n"), "renumbering a part keeps its page");
  assert.deepEqual(k("## Notes\n\nx\n## Notes\n\ny\n## ***\n\nz\n"), ["notes", "notes-2", "part"]);
});

test("plan: only what changed is written", () => {
  const want = G.guidePages("## A\n\none\n\n## B\n\ntwo\n\n## C\n\nthree\n");
  const have = [
    { id: "p1", key: "a", name: "A", sort: 100, hash: G.hash(want[0].html) },        // as it should be
    { id: "p2", key: "b", name: "B", sort: 200, hash: "stale" },                     // text changed
    { id: "p9", key: "gone", name: "Gone", sort: 300, hash: "x" },                   // part removed from the file
    { id: "p8", key: null, name: "Someone's own page", sort: 400, hash: null },      // a page code did not make: left alone
  ];
  const p = G.plan(have, want);
  assert.deepEqual(p.drop, ["p9"]);
  assert.deepEqual(p.update.map((u) => u._id), ["p2"]);
  assert.equal(p.update[0]["text.content"], want[1].html);
  assert.deepEqual(p.create.map((c) => c.name), ["C"]);
  assert.equal(p.create[0].sort, 300);
  assert.equal(p.create[0].flags.world.malusGuidePage, "c");
  assert.equal(G.plan(have.slice(0, 1), want.slice(0, 1)).update.length, 0);
  // a part moved: its sort changes, so it is updated
  const moved = G.plan([{ id: "p1", key: "a", name: "A", sort: 900, hash: G.hash(want[0].html) }], want.slice(0, 1));
  assert.deepEqual(moved.update.map((u) => [u._id, u.sort]), [["p1", 100]]);
});

test("the real guide: every part is a page, and nothing of the markdown is left showing", () => {
  const parts = GUIDE.split("\n").filter((l) => /^## /.test(l)).length;
  const pages = G.guidePages(GUIDE);
  assert.equal(pages.length, parts);
  assert.ok(parts >= 10);
  assert.equal(new Set(pages.map((p) => p.key)).size, pages.length, "page keys are unique");
  const tables = GUIDE.split("\n").filter((l) => /^\| *-{3}/.test(l)).length;
  const all = pages.map((p) => p.html).join("");
  assert.equal((all.match(/<table>/g) ?? []).length, tables);
  for (const p of pages) {
    assert.ok(p.html.length > 80, `${p.name} has text`);
    const text = p.html.replace(/<code>.*?<\/code>/g, "");
    assert.doesNotMatch(text, /\*\*|^#|\n#|\| *---|<script/i, p.name);
    assert.doesNotMatch(text, /<p>- |<li>- /, `${p.name}: a list item left as text`);
    // markdown guide-engine.js does not turn into HTML: a link, a numbered list, a quote. Write the guide without them.
    assert.doesNotMatch(text, /\]\(|<p>\d+\. |<li>\d+\. |<p>&gt; /, `${p.name}: a link, numbered list or quote`);
  }
});

// ---------- guide.js on a made-up Foundry ----------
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
const S = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/guide.js")).href);
const folder = async () => ({ id: "fHandouts" });
const MD = "# T\n\nHello.\n\n## A\n\none\n\n## B\n\ntwo\n\n## C\n\nthree\n";

test("syncGuide: builds the journal once, then writes only what changed, and never empties it", async () => {
  assert.deepEqual(await S.syncGuide(MD, { folder }), { create: 3, update: 0, drop: 0 });
  const j = S.guideJournal();
  assert.equal(j.name, "Players' guide");
  assert.equal(j.folder, "fHandouts");
  assert.equal(j.ownership.default, 2, "every player can read it");
  assert.deepEqual(j.pages.map((p) => [p.name, p.sort, p.text.format]), [["A", 100, 1], ["B", 200, 1], ["C", 300, 1]]);
  assert.ok(j.writes.every(([, , o]) => o?.malusGuide), "its own writes are tagged");
  assert.equal(await S.syncGuide(MD, { folder }), null, "the same file again: nothing looked at");
  assert.deepEqual(await S.syncGuide(MD.replace("two", "two, now longer"), { folder }), { create: 0, update: 1, drop: 0 });
  assert.match(j.pages[1].text.content, /two, now longer/);
  assert.deepEqual(await S.syncGuide(MD.replace("two", "two, now longer").replace("## C\n\nthree\n", ""), { folder }),
    { create: 0, update: 0, drop: 1 }, "a part gone loses its page, the rest is left alone");
  assert.equal(await S.syncGuide("", { folder }), null);
  assert.equal(j.pages.length, 2, "an empty file leaves the journal as it was");
  j.ownership.default = 0;
  assert.deepEqual(await S.syncGuide(MD, { folder }), { create: 1, update: 1, drop: 0 });
  assert.equal(j.ownership.default, 2, "ownership put back on the next write");
  assert.equal(game.journal.length, 1, "one journal, ever");
});

test("initGuide: a hand edit is put back, its own writes are not taken for one; tick fetches the deployed file", async () => {
  const [st, si] = [globalThis.setTimeout, globalThis.setInterval];
  globalThis.setTimeout = globalThis.setInterval = () => ({ unref() {} });
  try { S.initGuide(); } finally { globalThis.setTimeout = st; globalThis.setInterval = si; }
  const j = S.guideJournal();
  const page = j.pages[0];
  const good = page.text.content;
  for (const fn of hooks.updateJournalEntryPage) fn(page, {}, { malusGuide: true }, me.id);
  assert.equal(await S.syncGuide(MD, { folder }), null, "its own write is not a hand edit");
  page.text.content = "<p>scribbled</p>";
  for (const fn of hooks.updateJournalEntryPage) fn(page, { text: {} }, {}, me.id);
  assert.deepEqual(await S.syncGuide(MD, { folder }), { create: 0, update: 1, drop: 0 }, "the table GM's own hand edit too");
  assert.equal(page.text.content, good);
  let asked = null;
  globalThis.fetch = async (u) => { asked = u; return { ok: true, text: async () => MD.replace("one", "uno") }; };
  await globalThis.MalusGuide.sync();
  assert.equal(asked, "worlds/malus/dm-helper/players-guide.md");
  assert.match(page.text.content, /uno/);
  me.isSelf = false; game.users[0].isSelf = false;     // another window: the table GM's is the one that writes
  asked = null;
  await globalThis.MalusGuide.sync();
  assert.equal(asked, null, "not the table GM's window: nothing fetched");
});
