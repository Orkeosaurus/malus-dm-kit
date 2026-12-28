// Tests for the Book of Grudges' Foundry half (malus-narrator/grudges.js) on a small Foundry (small-foundry.mjs): a dwarf's
// player starts the book, jots, inks and settles on their own sheet's flags; who may open it; a page shown; the DM's lines
// from the table's window; the Do line (a culprit met, the night's Grudges, a dead dwarf's legacy); XP marked given.
// Run: node --test tools/test/*.test.mjs. The real check is the PC step (dm-kit/build-test/grudges/).
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { actor, scene, token, load, as, gm, dustin, riki, fire, wait, given, handlers, emitted, sockets, reset } from "./small-foundry.mjs";

const sent = [], notes = [];
globalThis.fetch = async (url, o) => { sent.push({ url, ...JSON.parse(o.body) }); return { ok: true }; };
globalThis.ui.notifications = { info: (t) => notes.push(t), warn: (t) => notes.push(t) };
globalThis.CALENDARIA = { api: { getCurrentDateTime: () => ({}), formatDate: () => "12 Vorhexen 2511" } };
globalThis.MalusTests.windowOf = (a) => game.users.find((u) => u.active && !u.isGM && a.testUserPermission(u)) ?? null;
const SET = {};
game.settings.get = (m, k) => SET[k];
game.settings.set = async (m, k, v) => { SET[k] = v; };
const E = await load("grudges-engine.js"), M = await load("grudges.js");
(await load("ready.js")).initReady();                   // the Fortune at a session's start is its work
let sc, borin, miri;

// Foundry's actors have what this small one leaves out: isOwner, a uuid of their own, the hook after an update
function pc(name, u, o = {}) {
  const a = actor(name, { type: "character", owners: u ? [u.id] : [], species: "Human", ...o });
  Object.defineProperty(a, "isOwner", { get: () => game.user.isGM || a.testUserPermission(game.user) });
  a.system.details.experience = { total: 0, spent: 0, log: [] };
  a.system.status.fortune = { value: 0, max: 2 };
  const was = a.update.bind(a);
  a.update = async (p) => { await was(p); const ch = { flags: {} }; for (const k of Object.keys(p)) { const [f, s, n] = k.split("."); if (f === "flags") ((ch.flags[s] ??= {})[n] = true); } await fire("updateActor", a, ch, {}, game.user.id); };
  return a;
}
const book = (a) => E.readBook(E.bookOf(a));
const jot = async (o) => { await M.press("jot"); await M.press("write", {}, { offence: "Spilled my ale", culprit: "Otto", payment: "a new barrel", ...o }); };
M.initGrudges();
const K = globalThis.MalusGrudges;
K.settleMs = 10;

beforeEach(async () => {
  as(gm); reset(); sent.length = 0; notes.length = 0;
  game.actors.length = 0; game.scenes.length = 0;
  sc = scene("The Taproom");
  game.scenes.active = sc;
  dustin.character = borin = pc("Borin Example", dustin, { species: "Dwarf" });
  riki.character = miri = pc("Miri Example", riki);
  as(dustin);
  await M.press("close");
});

test("a dwarf's player starts the book: the trapping goes on the sheet once, and nothing else changes", async () => {
  assert.equal(await M.open(), "first");
  assert.equal(borin.items.length, 0, "asked first");
  await M.press("keep");
  assert.deepEqual([...borin.items].map((i) => [i.name, i.type]), [["Book of Grudges", "trapping"]]);
  assert.equal(K.view().view, "book");
  borin.items.length = 0;                               // lost in the river
  assert.equal(await M.open(), "book", "the Grudges are the dwarf's, not the paper's");
  assert.equal(borin.items.length, 0, "and no new book appears");
});

test("/grudges with words, the first time too: the note starts with them", async () => {
  await M.open(undefined, "he spilled my ale");
  assert.equal(K.view().view, "first");
  await M.press("keep");
  assert.deepEqual([K.view().view, K.view().note.offence], ["jot", "he spilled my ale"]);
});

test("a page that arrives while the player writes waits until they are done", async () => {
  await M.open(); await M.press("keep"); await M.press("jot");
  const come = (m) => { for (const f of sockets) f({ grudges: { to: dustin.id, ...m } }); };
  come({ op: "tonight", actorId: borin.id });
  come({ op: "shown", name: "Durin Example", entry: { offence: "a" } });
  assert.equal(K.view().view, "jot");
  await M.press("write", {}, { offence: "Spilled my ale", culprit: "Otto", payment: "a new barrel" });
  assert.deepEqual([K.view().view, K.view().book.notes.length], ["tonight", 1]);
  await M.press("back");
  assert.equal(K.view().view, "shown");
  await M.press("close");
  assert.equal(K.view(), null);
});

test("a note begun on Tonight's Grudges goes back there, the ticks kept", async () => {
  await M.open(); await M.press("keep"); await jot();
  await M.press("tonight");
  M.pick(["n1"]);
  await jot({ offence: "Took my seat" });
  assert.deepEqual([K.view().view, K.view().picked, K.view().book.notes.length], ["tonight", ["n1"], 2]);
  await M.press("edit", { id: "n2" });
  await M.press("back");
  assert.deepEqual([K.view().view, K.view().picked], ["tonight", ["n1"]]);
});

test("jotted, inked, settled: on the Dwarf module's own list, with nothing of it touched", async () => {
  borin.flags["wfrp4e-dwarfs"] = { grudges: [{ offence: "a", perpetrator: "b", blood: true, resolved: false, odd: 1 }, { offence: "c", perpetrator: "d", resolved: true }, { offence: "e", perpetrator: "f" }] };
  await M.open();
  await M.press("jot");
  await M.press("write", {}, { offence: "", culprit: "Otto" });
  assert.match(K.view().error, /what was done/i);
  assert.equal(K.view().note.culprit, "Otto", "what was typed is still there");
  await jot();
  await jot({ offence: "Took my seat" });
  const [one, two] = book(borin).notes;
  await M.press("tonight");
  M.pick([one.id, two.id]);
  assert.equal(K.view().quote.cost, 1);
  await M.press("ink");
  assert.equal(borin.flags["wfrp4e-dwarfs"].grudges.length, 5);
  assert.equal(borin.flags["wfrp4e-dwarfs"].grudges[0].odd, 1);
  assert.equal(book(borin).owed, 1);
  await M.press("settle", { i: "3" });
  await M.press("strike", { i: "3" }, { paid: "" });
  assert.match(K.view().error, /what was paid/i);
  await M.press("strike", { i: "3" }, { paid: "two barrels" });
  assert.deepEqual([book(borin).entries[3].settled, book(borin).entries[3].settledDate], [true, "12 Vorhexen 2511"]);
});

// a row of the Dwarf module's sheet with its Restitution button, as the sheet draws it (dwarf-notes.hbs)
function dwarfSheet(index) {
  const heard = {}, b = { dataset: { action: "resolveGrudge" }, closest: () => ({ dataset: { index: String(index) } }), addEventListener: (k, f) => { heard[k] = f; } };
  const root = { querySelectorAll: (q) => (q.includes("resolveGrudge") && b.dataset.action === "resolveGrudge" ? [b] : []) };
  return { b, root, click: async () => { await heard.click?.({ preventDefault() {}, stopPropagation() {} }); await wait(5); } };
}
test("the Dwarf sheet's own Restitution button opens Settled in the book: no XP past the card, nothing in the chat", async () => {
  borin.flags["wfrp4e-dwarfs"] = { grudges: [null, { offence: "Spilled my ale", perpetrator: "Otto" }] };
  const s = dwarfSheet(1);
  await fire("renderStandardWFRP4eActorSheet", { actor: borin }, s.root);
  assert.equal(s.b.dataset.action, undefined, "the module's own press is off");
  await s.click();
  assert.deepEqual([K.view().view, K.view().i], ["settle", 1]);
  assert.equal(book(borin).entries[0].settled, false, "nothing is settled before the player writes what was paid");
  as(gm);
  const g = dwarfSheet(1);
  await fire("renderStandardWFRP4eActorSheet", { actor: borin }, g.root);
  assert.equal(g.b.dataset.action, "resolveGrudge", "a Gamemaster window keeps the module's own button");
});

test("who may open it: not another player, not a Gamemaster window, never the hidden login; only a dwarf keeps one", async () => {
  await M.open(); await M.press("keep"); await M.press("close");
  as(riki);
  assert.equal(await M.open(borin), "not yours");
  assert.equal(await M.open(), "no dwarf");
  as(gm);
  assert.equal(await M.open(borin), "not yours");
  assert.equal(K.view(), null);
  const claude = { id: "c", name: "Claude", isGM: true, active: true };
  game.user = claude;
  assert.equal(await M.open(borin), "not here");
});

test("a page shown: that one entry reaches that one login", async () => {
  borin.flags["wfrp4e-dwarfs"] = { grudges: [{ offence: "a", perpetrator: "b" }, { offence: "secret", perpetrator: "x" }] };
  await M.open();
  await M.press("show", { i: "0" });
  assert.deepEqual(K.view().people.map((p) => p.name), ["Miri"], "the PCs at the table");
  await M.press("send", { to: riki.id });
  const m = emitted.at(-1);
  assert.equal(JSON.stringify(m).includes("secret"), false);
  await M.press("close");
  as(riki);
  for (const f of sockets) f(m);
  assert.deepEqual([K.view().view, K.view().entry.offence], ["shown", "a"]);
  await M.press("close");
  assert.equal(K.view(), null);
});

test("the DM hears of ink and of a settled Grudge once, from the book or the Dwarf sheet; never of pencil", async () => {
  as(gm);
  borin.flags["wfrp4e-dwarfs"] = { grudges: [] };
  await borin.update({ "flags.world.malusGrudges": { notes: [{ id: "n1", offence: "psst" }] } });
  await wait(30);
  assert.deepEqual(sent, []);
  // the module's sheet writes field by field: told once it rests
  await borin.update({ "flags.wfrp4e-dwarfs.grudges": [{ offence: "Spilled my ale" }] });
  await borin.update({ "flags.wfrp4e-dwarfs.grudges": [{ offence: "Spilled my ale", perpetrator: "Otto" }] });
  await wait(30);
  assert.equal(sent.length, 1);
  assert.match(sent[0].text, /^\[Book of Grudges, from the DM Helper: Borin's player wrote a new Grudge: against Otto, "Spilled my ale"\. Yours alone/);
  assert.deepEqual([sent[0].mode, sent[0].now], ["campaign", false]);
  await borin.update({ "flags.wfrp4e-dwarfs.grudges": [{ offence: "Spilled my ale", perpetrator: "Otto", resolved: true }] });
  await wait(30);
  assert.match(sent[1].text, /settled the Grudge against Otto/);
  as(dustin);
  await borin.update({ "flags.wfrp4e-dwarfs.grudges": [{ offence: "again", perpetrator: "Otto" }] });
  await wait(30);
  assert.equal(sent.length, 2, "a player's window tells nobody");
});

test("a sheet made again under the same id, as a sandbox reset does it: its old book is forgotten", async () => {
  as(gm);
  borin.flags["wfrp4e-dwarfs"] = { grudges: [] };
  await borin.update({ "flags.wfrp4e-dwarfs.grudges": [{ offence: "from the last test night", perpetrator: "Otto" }] });
  await wait(30);
  assert.equal(sent.length, 1);
  borin.flags = {};
  await fire("createActor", borin, {}, game.user.id);
  await borin.update({ "flags.wfrp4e-dwarfs.grudges": [{ offence: "Spilled my ale", perpetrator: "Rolf" }] });
  await wait(30);
  assert.match(sent[1].text, /wrote a new Grudge: against Rolf/);
});

test("the PC step looks into the table's window, and can keep the DM's lines there", () => {
  as(gm);
  const seen = K.test({ quiet: true });
  assert.deepEqual([seen.build, seen.table, seen.quiet], [M.BUILD, true, true]);
  assert.equal(K.test({ quiet: false, forget: true }).lines.length, 0);
});

test("a culprit in sight on the players' map: one line to the DM, and whether the dwarf knows them", async () => {
  as(gm);
  borin.flags["wfrp4e-dwarfs"] = { grudges: [{ offence: "Spilled my ale", perpetrator: "Otto" }] };
  token(sc, borin, 0, 0);
  const t = token(sc, actor("Otto"), 100, 0, { name: "Hooded man" });
  t.hidden = true;
  await fire("createToken", t);
  assert.deepEqual(sent, []);
  await t.update({ hidden: false });
  await t.update({ hidden: false });
  assert.equal(sent.length, 1);
  assert.match(sent[0].text, /Borin bears a Grudge against Otto \(Animosity\), and "Hooded man" on this map answers to that name \(Otto by its sheet: Borin may not know\)/);
  assert.match(sent[0].text, /> Do: grudge Borin, Otto/);
});

test("a culprit who stood there already is told too: when the Grudge goes in ink, and when the dwarf's player comes in", async () => {
  as(gm);
  borin.flags["wfrp4e-dwarfs"] = { grudges: [] };
  token(sc, borin, 0, 0);
  token(sc, actor("Otto"), 100, 0, { name: "Otto" });
  token(sc, actor("Rolf"), 200, 0, { name: "Rolf" });
  await borin.update({ "flags.wfrp4e-dwarfs.grudges": [{ offence: "Spilled my ale", perpetrator: "Otto" }] });
  await wait(30);
  assert.deepEqual(sent.map((s) => /wrote a new Grudge|on this map answers to that name/.exec(s.text)?.[0]), ["wrote a new Grudge", "on this map answers to that name"]);
  await borin.update({ "flags.wfrp4e-dwarfs.grudges": [{ offence: "Spilled my ale", perpetrator: "Rolf" }] });
  await wait(30);
  assert.match(sent.at(-1).text, /"Rolf" on this map/, "another name in its place is another culprit");
  K.test({ forget: true }); sent.length = 0;
  await fire("userConnected", dustin, true);
  assert.equal(sent.length, 1);
  await fire("userConnected", dustin, true);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].private, true, "its words stay out of the bridge's log");
});

test("> Do: grudge <PC>, <culprit>: the Cool Test in the player's window, and what its result means", async () => {
  as(gm);
  borin.flags["wfrp4e-dwarfs"] = { grudges: [{ offence: "Burned the forge", perpetrator: "Snikrat", blood: true }] };
  assert.match(await M.line({ op: "meet", culprit: "Snikrat", difficulty: "hard" }, { actor: borin }), /^ok: the Cool Test is open for Borin \(Hatred.*never quote or name the book/i);
  assert.deepEqual([given[0].who, given[0].skill, given[0].difficulty, given[0].asker], ["Borin Example", "Cool", "hard", "grudge"]);
  assert.doesNotMatch(given[0].title, /Snikrat|Blood/, "the card everyone sees names nobody in the book");
  const out = await handlers.grudge({ entry: { name: borin.name, data: given[0].data }, actor: borin, result: { ok: false } });
  assert.match(out.text, /Hatred.*Snikrat/);
  assert.equal(out.left, true, "what it does to the scene is the DM's to play");
  assert.match(await M.line({ op: "meet", culprit: "Marta" }, { actor: borin }), /^failed: Borin has no open Grudge against "Marta"/);
  assert.match(await M.line({ op: "meet", culprit: "Marta" }, { actor: actor("Durak") }), /^refused: Durak is no player's character/);
});

test("> Do: grudge tonight: each keeper's own window opens the page, nobody else's", async () => {
  as(gm);
  assert.match(await M.line({ op: "tonight" }), /^failed: nobody in the game keeps a Book of Grudges/);
  borin.flags["wfrp4e-dwarfs"] = { grudges: [{ offence: "x", perpetrator: "y" }] };
  assert.match(await M.line({ op: "tonight" }), /^ok: Borin has "Tonight's Grudges" open/);
  const m = emitted.at(-1);
  as(riki); for (const f of sockets) f(m);
  assert.equal(K.view(), null);
  as(dustin); for (const f of sockets) f(m);
  assert.equal(K.view().view, "tonight");
});

test("> Do: grudge legacy: the sum and the xp line to write, nothing given; kin take the open Grudges only on the player's yes", async () => {
  as(gm);
  borin.flags["wfrp4e-dwarfs"] = { grudges: [{ offence: "x", perpetrator: "y" }, { offence: "z", perpetrator: "w", resolved: true }] };
  borin.system.details.experience = { total: 400, log: [{ amount: 400, reason: "the session", type: "total" }] };
  const heir = riki.character = pc("Thorin Example", riki, { species: "Dwarf" });
  const t = await M.line({ op: "legacy" }, { actor: borin, heir });
  assert.match(t, /^ok: Borin earned 400 XP in play; half of it, less 25 for 1 open Grudge and 0 open Blood Grudges, rounded down to 5, is 175 for Thorin Example\. Nothing is given yet, write: > Do: xp Thorin Example, \+175, Borin's legacy/);
  assert.match(t, /Thorin's player is asked whether Borin was kin/);
  assert.equal(heir.system.details.experience.total, 0);
  assert.equal(E.keepsBook(heir), false);
  as(riki); for (const f of sockets) f(emitted.at(-1));
  assert.deepEqual([K.view().view, K.view().count], ["kin", 1]);
  await M.press("inherit");
  assert.deepEqual(book(heir).open.map((e) => e.offence), ["x"]);
  assert.match(await M.line({ op: "legacy" }, { actor: borin, heir: miri }), /^ok: (?!.*kin)/, "a human keeps no book");
  borin.system.details.experience = { total: 100, log: [] };
  assert.match(await M.line({ op: "legacy" }, { actor: borin, heir: miri }), /^ok: Borin earned 0 XP in play \(nothing in the sheet's XP log: its 100 XP came with the character\)/);
});

test("the status line reads the keepers in the game; an XP award marks the settled Grudge paid", async () => {
  as(gm);
  borin.flags["wfrp4e-dwarfs"] = { grudges: [{ offence: "x", perpetrator: "Otto" }] };
  assert.match(K.statusLine("campaign"), /^Book of Grudges \(yours alone\): Borin bears 1: against Otto, "x"\./);
  assert.equal(K.statusLine("sandbox"), null);
  await borin.update(E.writeOf(E.settle(E.bookOf(borin), 0, { paid: "coin" }, {}).raw));
  assert.match(K.unpaidLine(borin), /against Otto \(25\)/);
  assert.equal(await K.xpGiven(borin, "the session, good"), false);
  assert.equal(await K.xpGiven(borin, "a Grudge settled: Otto"), true);
  assert.equal(K.unpaidLine(borin), null);
});

test("the next session starts with a Fortune less for each extra Grudge, once, and the DM's line says so", async () => {
  await borin.update({ "flags.wfrp4e-dwarfs.grudges": [{ offence: "x", perpetrator: "y" }], "flags.world.malusGrudges": { owed: 1, made: true } });
  as(gm);
  const check = (id) => globalThis.MalusReady.fortune.step({ id, open: false, closed: "ready", reason: "the session starts" });
  await check("rc1");
  assert.deepEqual([borin.system.status.fortune.value, miri.system.status.fortune.value], [1, 2]);
  assert.match(globalThis.MalusReady.fortune.last.line, /Borin 1 \(1 less, for extra Grudges\)/);
  await check("rc2");
  assert.equal(borin.system.status.fortune.value, 2, "once");
});
