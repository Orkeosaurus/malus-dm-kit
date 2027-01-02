// Tests for shopping and coin's Foundry half (issue #95, 2026-12-15; brief project-files/briefs/shopping.md):
// malus-narrator/shop.js on a mocked Foundry (find in the owned item packs, a stock roll that stands, the offered item
// card with its price and mark, the paid notice, a bill and its settling, a sale pressed by its seller, the coin line,
// the Haggle and Roll Availability buttons taken off) and do.js's "coin" form. Run: node --test tools/test/*.test.mjs
// The real check is the PC step (dm-kit/build-test/shopping/).
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MOD = (f) => pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator", f)).href;
const D = await import(MOD("do.js"));

let HOOKS, CHAT, ROLLS, POSTED, PAYS, SAID, CREDITS;
class Coll extends Array { get(id) { return this.find((x) => x.id === id); } getName(n) { return this.find((x) => x.name === n); } }
const setPath = (o, k, v) => { const p = k.split("."); let x = o; for (const s of p.slice(0, -1)) x = x[s] ??= {}; x[p.at(-1)] = v; };
function item(o, parent = null) {
  const i = { flags: {}, system: { quantity: { value: 1 } }, ...o, parent };
  i.toObject = () => JSON.parse(JSON.stringify({ _id: i.id, name: i.name, type: i.type, system: i.system, flags: i.flags }));
  i.update = async (u) => { for (const [k, v] of Object.entries(u)) { if (k.includes("-=")) delete i.flags.world[k.split("-=")[1]]; else setPath(i, k, v); } };
  i.delete = async () => { const at = parent.items.indexOf(i); if (at >= 0) parent.items.splice(at, 1); };
  i.getFlag = (s, k) => i.flags?.[s]?.[k];
  return i;
}
const money = (id, name, v, q) => ({ id, name, type: "money", system: { coinValue: { value: v }, quantity: { value: q } } });
function actor(o) {
  const a = { type: "npc", flags: {}, system: { characteristics: { fel: { value: 30 } } }, owners: [], ...o };
  a.documentName = "Actor";
  a.items = new Coll(...(o.items ?? []).map((x) => item(x, a)));
  a.getFlag = (s, k) => a.flags?.[s]?.[k];
  a.testUserPermission = (u) => a.owners.includes(u.id);
  a.update = async (u) => { for (const [k, v] of Object.entries(u)) setPath(a, k, v); for (const f of HOOKS.updateActor ?? []) f(a, { flags: { world: { malusSales: true } } }); };
  a.updateEmbeddedDocuments = async (t, ups) => { for (const u of ups) { const i = a.items.get(u._id); for (const [k, v] of Object.entries(u)) if (k !== "_id") { if (k === "system") i.system = v; else setPath(i, k, v); } } };
  a.createEmbeddedDocuments = async (t, list) => { for (const d of list) a.items.push(item({ ...d, id: d._id }, a)); };
  return a;
}
function journal(name) {
  const j = { name, flags: {} };
  j.getFlag = (s, k) => j.flags?.[s]?.[k];
  j.update = async (u) => { for (const [k, v] of Object.entries(u)) setPath(j, k, JSON.parse(JSON.stringify(v))); };
  return j;
}
const ENTRIES = [
  { _id: "i1", name: "Crossbow", type: "weapon", system: { price: { gc: 7 }, availability: { value: "scarce" }, encumbrance: { value: 2 }, quantity: { value: 1 }, qualities: { value: [{ name: "damaging" }] }, flaws: { value: [{ name: "reload", value: 2 }] } } },
  { _id: "i2", name: "Bolt", type: "ammunition", system: { price: { ss: 5 }, availability: { value: "common" }, encumbrance: { value: 0 }, quantity: { value: 12 } } },
  { _id: "i3", name: "Rope, 10 yards", type: "trapping", system: { price: { ss: 1 }, availability: { value: "common" }, encumbrance: { value: 1 }, quantity: { value: 1 }, qualities: { value: [] }, flaws: { value: [] } } },
  { _id: "i4", name: "Hochland Long Rifle", type: "weapon", system: { price: { gc: 100 }, availability: { value: "exotic" }, encumbrance: { value: 3 }, quantity: { value: 1 } } },
  { _id: "i5", name: "Crossbow Pistol", type: "weapon", system: { price: { gc: 6 }, availability: { value: "scarce" }, encumbrance: { value: 0 }, quantity: { value: 1 } } },
  { _id: "s1", name: "Charm", type: "skill", system: {} },
];
async function world({ me = "uG", creditOk = true, hooklessCard = false } = {}) {
  const opts = { hooklessCard };
  HOOKS = {}; CHAT = []; ROLLS = []; POSTED = []; PAYS = []; SAID = []; CREDITS = [];
  const users = new Coll(
    { id: "uG", name: "Gamemaster", isGM: true, active: true }, { id: "uC", name: "Claude", isGM: true, active: true },
    { id: "uS", name: "Sable", isGM: false, active: true }, { id: "uR", name: "Riki", isGM: false, active: false });
  const coins = () => [money("m1", "Gold Crown", 240, 1), money("m2", "Silver Shilling", 12, 3), money("m3", "Brass Penny", 1, 4)];
  const miri = actor({ id: "aM", name: "Miri Starling", type: "character", owners: ["uS"],
    items: [...coins(), { id: "w1", name: "Crossbow", type: "weapon", system: { quantity: { value: 1 } } }, { id: "w2", name: "Bolt", type: "ammunition", system: { quantity: { value: 12 } } },
      { id: "h1", name: "Haggle", type: "skill", system: { total: { value: 45 } } }, { id: "t1", name: "Dealmaker", type: "talent", system: {} }] });
  const lam = actor({ id: "aL", name: "Lambert Georgroch", type: "character", owners: ["uR"], items: coins() });
  const otto = actor({ id: "aO", name: "Otto the Porter", type: "npc", items: coins() });
  const broke = actor({ id: "aB", name: "Brother Nobody", type: "character", owners: [], items: coins() });
  users.get("uS").character = miri;
  const J = new Coll(journal("DM Helper"), journal("DM Helper (Sandbox)"));
  const pack = { collection: "wfrp4e-core.trappings", documentName: "Item", metadata: { packageName: "wfrp4e-core", packageType: "module", label: "Trappings" },
    getIndex: async () => ENTRIES, getDocument: async (id) => { const e = ENTRIES.find((x) => x._id === id); return { toObject: () => JSON.parse(JSON.stringify(e)) }; } };
  const other = { collection: "foreign.items", documentName: "Item", metadata: { packageName: "someone-else" }, getIndex: async () => [{ _id: "x", name: "Crossbow", type: "weapon", system: { price: { gc: 1 } } }] };
  const packs = Object.assign([pack, other], { get: (id) => [pack, other].find((p) => p.collection === id) });
  globalThis.game = {
    user: users.get(me), users, actors: new Coll(miri, lam, otto, broke), journal: J, packs, messages: { contents: [] },
    modules: { get: (id) => (id === "wfrp4e-core" ? { title: "WFRP4e - Core Rulebook" } : null) },
    world: { id: "w" }, settings: { get: () => "", register: () => {} }, i18n: { localize: (s) => s }, scenes: { active: null },
    wfrp4e: { config: { itemQualities: { fine: "Fine", durable: "Durable" }, itemFlaws: { shoddy: "Shoddy" }, weaponQualities: { damaging: "Damaging" }, weaponFlaws: { reload: "Reload" } },
      market: { creditCommand: (amount, a, opts) => {
        CREDITS.push([amount, a.name, opts]);
        const m = /(\d+)gc(\d+)ss(\d+)bp/.exec(amount);
        const inv = a.items.filter((i) => i.type === "money").map((i) => i.toObject());
        if (!creditOk) return inv;
        for (const x of inv) x.system.quantity.value += Number(m[x.system.coinValue.value === 240 ? 1 : x.system.coinValue.value === 12 ? 2 : 3]);
        return inv;
      } } },
  };
  globalThis.Hooks = { on: (h, f) => { (HOOKS[h] ??= []).push(f); return f; }, off: (h, f) => { HOOKS[h] = (HOOKS[h] ?? []).filter((x) => x !== f); } };
  globalThis.ChatMessage = { create: async (m) => { CHAT.push(m); return m; } };
  // the system's item card as WFRP4e 10.1.2 makes it: public, no speaker, and its ChatMessage.create neither awaited
  // nor returned, so the preCreate hooks run after the model's create has resolved; the module's own hook dresses it
  const itemModel = { create: async (item, q) => {
    const msg = { type: "item", speaker: {}, whisper: [], flavor: "", flags: {}, system: { itemData: item.data, postQuantity: q },
      updateSource(u) { for (const [k, v] of Object.entries(u)) this[k] = k === "flags" ? { ...this.flags, ...v } : v; },
      delete: async () => { game.messages.contents.splice(game.messages.contents.indexOf(msg), 1); msg.deleted = true; } };
    POSTED.push({ data: item.data, q, msg });
    setTimeout(() => {
      if (!opts.hooklessCard) for (const f of HOOKS.preCreateChatMessage ?? []) f(msg, {}, {}, me);
      game.messages.contents.push(msg);
    }, 20);
  } };
  globalThis.CONFIG = { ChatMessage: { dataModels: { pay: { createPayMessage: (amt, o, extra) => PAYS.push({ amt, ...o, ...extra }) }, item: itemModel } } };
  globalThis.Item = { implementation: class { constructor(d) { this.data = d; } async postItem(q, merge) { assert.fail("postItem is not used: it puts its second argument into the item"); } } };
  globalThis.Roll = class { constructor(f) { this.f = f; } async evaluate() { this.total = /^\d+$/.test(this.f) ? Number(this.f) : 3; ROLLS.push(this.f); return this; }
    async toMessage(d, o) { CHAT.push({ roll: this.f, total: this.total, ...d, ...o }); } };
  globalThis.DMHelperWatch = { say: (line, mode) => SAID.push([line, mode]) };
  globalThis.fetch = async () => ({ ok: false });      // no market.json here: the listed prices (market.test.mjs has the marks)
  delete globalThis.MalusShop;
  const S = await import(MOD("shop.js") + `?v=${Math.random()}`);
  S.initShop();
  return { S, miri, lam, otto, broke, users, J };
}
const purse = (a) => a.items.filter((i) => i.type === "money").reduce((s, i) => s + i.system.quantity.value * i.system.coinValue.value, 0);
const ctx = (o = {}) => ({ today: 100, dateText: "10 Brauzeit 2512", placeName: "Ubersreik", placeSize: "town", ...o });

test("find: the owned packs only, an exact name, several, none, a better one by its Qualities", async () => {
  const { S } = await world();
  const one = await S.act("campaign", { op: "find", item: "crossbow" }, ctx());
  assert.equal(one, "Crossbow: 7 GC, Scarce, Enc 2; Damaging; Reload 2 (Core Rulebook)", "an exact name wins over Crossbow Pistol, and the foreign pack is not read");
  const many = await S.act("campaign", { op: "find", item: "cross" }, ctx());
  assert.match(many, /^2 items answer to "cross":\n- Crossbow: 7 GC/);
  assert.match(many, /- Crossbow Pistol: 6 GC, Scarce/);
  assert.match(await S.act("campaign", { op: "find", item: "lute" }, ctx()), /^No "lute" in the owned books' item lists \(\d+ items searched\)\. Never give it a listed thing's price/);
  const fine = await S.act("campaign", { op: "find", item: "Rope", qualities: 1 }, ctx());
  assert.match(fine, /Rope, 10 yards: 1\/-, Common, Enc 1 \(Core Rulebook\)\n  With 1 Item Quality: 2\/-, Scarce \(Core p\. 292\)\./);
});

test("stock: an open roll as The market, the book's chance, the stock die; the roll stands the same day, a week in a town", async () => {
  const { S, J } = await world();
  S.S ?? null;
  globalThis.MalusShop.S.forced = [34];
  const r = await S.act("campaign", { op: "stock", item: "Crossbow" }, ctx());
  assert.match(r, /^Crossbow, Scarce, in a town: 60%, rolled 34\. In stock: 3\. Then offer \{to, items: \[\{item: "Crossbow"\}\]\} \(haggle first if the player wants to\)\.$/);
  assert.deepEqual(CHAT.map((c) => [c.roll, c.speaker.alias, c.rollMode]), [["34", "The market", "publicroll"], ["1d10", "The market", "publicroll"]], "the d100 and the town's 1d10, in the open");
  const again = await S.act("campaign", { op: "stock", item: "Crossbow" }, ctx({ today: 106 }));
  assert.match(again, /rolled 34\. In stock: 3\..*\(Rolled on 10 Brauzeit 2512: that roll stands for Ubersreik; Core p\. 291\.\)$/);
  assert.equal(CHAT.length, 2, "no second roll");
  globalThis.MalusShop.S.forced = [95];
  const week = await S.act("campaign", { op: "stock", item: "Crossbow", mod: 10, why: "Miri spent the day asking" }, ctx({ today: 107 }));
  assert.match(week, /^Crossbow, Scarce, in a town: 60% \+10 \(Miri spent the day asking\) = 70%, rolled 95\. Not in stock\. They may try again next week/);
  assert.equal(J.getName("DM Helper").flags.world.malusShop.stock.length, 1, "one record for the item in the place");
  assert.match(await S.act("campaign", { op: "stock", item: "Crossbow", mod: 15 }, ctx({ today: 200 })), /\+10 or \+20/);
  assert.match(await S.act("campaign", { op: "stock", item: "Crossbow" }, ctx({ placeSize: null })), /needs size needed: village, town or city \("Ubersreik" has no size on record\)/);
  assert.match(await S.act("campaign", { op: "stock", item: "Bolt", size: "village" }, ctx()), /^Bolt, Common: in stock in a village, no roll \(Core p\. 290\)\. In stock: 2\./);
  assert.match(await S.act("campaign", { op: "stock", item: "Hochland Long Rifle", size: "city" }, ctx()), /not in stock in a city: only if you say so, or by commission/);
  assert.equal(J.getName("DM Helper (Sandbox)").flags.world?.malusShop, undefined, "the sandbox's journal is untouched");
});

test("offer: the system's item card, its price set and marked, whispered to the buyer; refusals", async () => {
  const { S } = await world();
  const r = await S.act("campaign", { op: "offer", to: "Miri", items: [{ item: "Crossbow" }, { item: "Bolt", qty: 2 }], off: 10 }, ctx());
  assert.match(r, /^Miri's card: Crossbow for 6 GC 6\/- \(7 GC less 10%\)\.\nMiri's card: Bolt \(24\) for 9\/- \(10\/- less 10%\)\.\nWhispered to Sable\. Pay is the player's own press/);
  assert.equal(POSTED.length, 2);
  const [c, b] = POSTED;
  assert.deepEqual(c.data.system.price, { gc: 6, ss: 6, bp: 0 });
  assert.equal(c.q, 1, "one purchase a card");
  assert.ok(c.msg.whisper.includes("uS"), "whispered on the message itself");
  assert.equal(c.msg.speaker.alias, "The market");
  assert.equal(c.msg.flavor, "For Miri");
  assert.equal(c.msg.flags.world.malusOfferCard.buyer, "aM");
  assert.equal(c.data.flags.world.malusOfferCard, undefined, "nothing of the message's lands in the item");
  assert.deepEqual(HOOKS.preCreateChatMessage, [], "the one-off hook is gone again");
  assert.equal(c.data.flags.world.malusOffer.buyer, "aM");
  assert.equal(b.data.system.quantity.value, 24, "two bundles of the listed 12");
  assert.deepEqual(b.data.system.price, { gc: 0, ss: 9, bp: 0 });
  const fine = await S.act("campaign", { op: "offer", to: "Miri", items: [{ item: "Rope", qualities: ["fine"] }] }, ctx());
  assert.match(fine, /Rope, 10 yards for 2\/-, 1 Item Quality\./);
  assert.deepEqual(POSTED[2].data.system.qualities.value, [{ name: "fine", value: null }]);
  assert.match(await S.act("campaign", { op: "offer", to: "Miri", items: [{ item: "Rope", qualities: ["gilded"] }] }, ctx()), /"gilded" is no Item Quality or Flaw/);
  assert.match(await S.act("campaign", { op: "offer", to: "Miri", items: [{ item: "Crossbow" }], off: 30 }, ctx()), /up to 20%/);
  assert.match(await S.act("campaign", { op: "offer", to: "Lambert", items: [{ item: "Crossbow" }] }, ctx()), /^No player of Lambert Georgroch is in the game, so no card was posted/);
  assert.match(await S.act("campaign", { op: "offer", to: "Otto", items: [{ item: "Crossbow" }] }, ctx()), /needs to: a PC of the campaign/);
  assert.match(await S.act("campaign", { op: "offer", to: "Miri", items: [{ item: "Crossbow", price: "5 GC" }] }, ctx()), /Crossbow for 5 GC\./);
  assert.equal(POSTED.length, 4);
});

test("a card the system still posts to everyone is taken back, and nothing is offered", async () => {
  const { S } = await world({ hooklessCard: true });
  assert.match(await S.act("campaign", { op: "offer", to: "Miri", items: [{ item: "Crossbow" }] }, ctx()), /came out to everyone, so it was taken back; nothing was offered/);
  assert.ok(POSTED[0].msg.deleted);
  assert.equal(game.messages.contents.length, 0);
});

test("Pay lands: the bought item carries the mark; the table GM's window tells the DM once and takes the mark off", async () => {
  const { S, miri } = await world();
  await S.act("campaign", { op: "offer", to: "Miri", items: [{ item: "Crossbow" }], off: 10 }, ctx());
  const mark = POSTED[0].data.flags.world.malusOffer;
  const got = item({ id: "new", name: "Crossbow", type: "weapon", flags: { world: { malusOffer: mark } } }, miri);
  for (const f of HOOKS.createItem) await f(got);
  await new Promise((r) => setTimeout(r, 5));
  assert.deepEqual(SAID, [["Miri paid 6 GC 6/- for Crossbow (their own Pay on the market card).", "campaign"]]);
  assert.equal(got.flags.world.malusOffer, undefined, "the mark is taken off the sheet's item");
  for (const f of HOOKS.createItem) await f(item({ id: "new2", name: "Crossbow", type: "weapon", flags: { world: { malusOffer: mark } } }, miri));
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(SAID.length, 1, "told once");
});

test("not the table's window: no notice", async () => {
  const { S, miri } = await world({ me: "uS" });
  await S.act("campaign", { op: "offer", to: "Miri", items: [{ item: "Crossbow" }] }, ctx());
  for (const f of HOOKS.createItem) await f(item({ id: "n", name: "Crossbow", type: "weapon", flags: { world: { malusOffer: POSTED[0].data.flags.world.malusOffer } } }, miri));
  assert.equal(SAID.length, 0);
});

test("bill: the system's pay card to the PC's window; a Paid by card settles it once", async () => {
  const { S } = await world();
  const r = await S.act("campaign", { op: "bill", to: "Miri", amount: "3ss", for: "a week at the Red Moon" }, ctx());
  assert.match(r, /^Pay card for 3\/- \("a week at the Red Moon"\) whispered to Sable\./);
  assert.equal(PAYS[0].amt, "0gc3ss0bp");
  assert.equal(PAYS[0].player, "Sable");
  assert.equal(S.openBills(), true);
  assert.equal(await S.settle({ user: "uS", bp: 35 }), null, "another amount is not ours");
  assert.deepEqual(await S.settle({ user: "uS", bp: 36 }), { line: "Bill: Miri paid 3/- for a week at the Red Moon.", space: "campaign", for: "a week at the Red Moon" });
  assert.equal(await S.settle({ user: "uS", bp: 36 }), null, "settled once");
  assert.equal(S.openBills(), false);
  assert.match(await S.act("campaign", { op: "bill", to: "Miri", amount: "-3ss", for: "x" }, ctx()), /needs amount/);
  assert.match(await S.act("campaign", { op: "bill", to: "Miri", amount: "3ss" }, ctx()), /needs for/);
});

test("buyer: half the listed price, a step easier per halving, rolled in the open", async () => {
  const { S } = await world();
  globalThis.MalusShop.S.forced = [40];
  const r = await S.act("campaign", { op: "buyer", item: "Hochland Long Rifle", size: "city", asking: "quarter" }, ctx());
  assert.match(r, /^Selling Hochland Long Rifle \(listed 100 GC\): the base is half, 50 GC \(Core p\. 291\); asking 12 GC 10\/-, halved 2 times, makes a buyer Scarce\. A buyer for Hochland Long Rifle, Scarce, in a city: 90%, rolled 40\. A buyer is found\. Then sale/);
  assert.match(await S.act("campaign", { op: "buyer", item: "Hochland Long Rifle", size: "city" }, ctx()), /A buyer for Hochland Long Rifle \(Exotic\): none in a city/);
});

test("buyer with seller: the Flaws on the seller's own piece set the price (a looted one, #102)", async () => {
  const { S, miri } = await world();
  miri.items.get("w1").system.flaws = { value: [{ name: "reload", value: 2 }, { name: "shoddy" }] };
  globalThis.MalusShop.S.forced = [40];
  const r = await S.act("campaign", { op: "buyer", item: "Crossbow", seller: "Miri", size: "city" }, ctx());
  assert.match(r, /^1 Flaw \(Core p\. 292/);
  assert.match(r, /Selling Crossbow \(listed 3 GC 10\/-\): the base is half, 1 GC 15\/-/);
  assert.match(await S.act("campaign", { op: "buyer", item: "Rope", seller: "Miri", size: "city" }, ctx()), /has no "Rope" on the sheet/);
  assert.match(await S.act("campaign", { op: "buyer", item: "Crossbow", seller: "Nobody", size: "city" }, ctx()), /seller: is a PC/);
});

test("sale: the Sell card to the seller; only their press sells: one off the sheet, the coin in, the DM told", async () => {
  const { S, miri } = await world({ me: "uC" });
  const r = await S.act("campaign", { op: "sale", from: "Miri", item: "crossbow", price: "12/-" }, ctx());
  assert.match(r, /^Miri's Sell card: Crossbow for 12\/-, whispered to Sable\./);
  const card = CHAT.at(-1);
  assert.ok(card.whisper.includes("uS"));
  const id = card.flags["malus-narrator"].saleCard.id;
  assert.match(await S.pressSell(miri, id), /^refused: only Miri's own player/, "the Claude login does not press it");
  game.user = game.users.get("uS");
  const before = purse(miri);
  assert.equal(await S.pressSell(miri, id), "ok");
  assert.equal(purse(miri), before + 144);
  assert.equal(miri.items.find((i) => i.name === "Crossbow"), undefined, "the one crossbow is gone");
  assert.equal(miri.flags.world.malusSales[0].stage, "sold");
  assert.equal(await S.pressSell(miri, id), "failed: this sale is closed");
  assert.equal(SAID.length, 0, "the player's window tells nobody");
  game.user = game.users.get("uG");
  for (const f of HOOKS.updateActor) f(miri, { flags: { world: { malusSales: true } } });
  assert.deepEqual(SAID, [["Miri sold Crossbow for 12/- (their own Sell).", "campaign"]]);
  assert.match(await S.act("campaign", { op: "sale", from: "Miri", item: "Lute", price: "1/-" }, ctx()), /has no "Lute" on the sheet/);
  assert.match(await S.act("campaign", { op: "sale", from: "Miri", item: "Bolt" }, ctx()), /needs price/);
});

test("a sale of one of a stack takes one off; the coin failing puts the thing back", async () => {
  const { S, miri } = await world({ me: "uS", creditOk: false });
  miri.items.filter((i) => i.type === "money").forEach((i) => miri.items.splice(miri.items.indexOf(i), 1));
  game.user = game.users.get("uG");
  await S.act("campaign", { op: "sale", from: "Miri", item: "Bolt", price: "1/-" }, ctx());
  const id = CHAT.at(-1).flags["malus-narrator"].saleCard.id;
  game.user = game.users.get("uS");
  assert.match(await S.pressSell(miri, id), /^failed: Miri Starling has no Gold Crown/);
  assert.equal(miri.items.find((i) => i.name === "Bolt").system.quantity.value, 12, "the bolts are back");
});

test("coin: the system's credit, checked by the purse, and a whisper; refusals", async () => {
  const { S, miri, otto, broke } = await world();
  const before = purse(miri);
  assert.equal(await S.coin(miri, 600, "the reeve's bounty"), `ok: Miri's purse 1 GC 3/4 -> 3 GC 13/4`);
  assert.equal(purse(miri), before + 600);
  assert.deepEqual(CREDITS[0], ["2gc10ss0bp", "Miri Starling", { suppressMessage: true }]);
  const w = CHAT.at(-1);
  assert.deepEqual(w.whisper, ["uS"]);
  assert.match(w.content, /\+2 GC 10\/-.*into Miri's purse: the reeve's bounty/);
  assert.match(await S.coin(miri, -5, "x"), /^refused: Coin leaves a sheet by its player's Pay/);
  assert.match(await S.coin(otto, 5, "x"), /^refused: Otto the Porter is no player's character/);
  assert.match(await S.coin(broke, 5, "x"), /^refused: Brother Nobody is no player's character/, "a character nobody plays");
});

test("coin: when the system's credit adds nothing, the sheet's own coin items", async () => {
  const { S, miri } = await world({ creditOk: false });
  const before = purse(miri);
  assert.match(await S.coin(miri, 271, "x"), /^ok: /);
  assert.equal(purse(miri), before + 271);
});

test("haggle: the PC's Haggle and Dealmaker read off the sheet", async () => {
  const { S } = await world();
  assert.match(await S.act("campaign", { op: "haggle", pc: "Miri", sl: 2, vs: 1, trader: "armourer" }, ctx()), /^Miri wins by 1 and has Dealmaker: 20% off \(Core pp\. 135, 291\)\. Offer it with off: 20\. \(Dealmaker: you may put a lower limit/);
  assert.match(await S.act("campaign", { op: "haggle", pc: "Miri", sl: 1, vs: 1, vsSkill: 40 }, ctx()), /^Equal SL; Miri's Haggle 45 beats 40: Miri has Dealmaker/);
  assert.match(await S.act("campaign", { op: "haggle", pc: "Lambert", sl: 0, vs: 2, trader: "the armourer" }, ctx()), /^The armourer wins by 2: the listed price/);
  assert.match(await S.act("campaign", { op: "haggle", pc: "Miri", sl: "" , vs: 1 }, ctx()), /needs sl/);
});

test("the Haggle and Roll Availability buttons: off in a player's window; off an offered card in every window", async () => {
  const { S } = await world();
  const card = () => {
    const kids = [{ dataset: { action: "pay" }, textContent: "Pay" }, { dataset: { action: "haggle" }, textContent: "+" },
      { dataset: { action: "rollAvailability" }, textContent: "Roll Availability" }, { dataset: {}, className: "item-name", textContent: "Crossbow" }];
    for (const k of kids) k.remove = () => kids.splice(kids.indexOf(k), 1);
    return { kids, querySelector: () => null, querySelectorAll: () => [...kids] };
  };
  const a = card();
  assert.equal(S.trimItemCard({ flags: {} }, a, false), 2);
  assert.deepEqual(a.kids.map((k) => k.textContent), ["Pay", "Crossbow"]);
  const b = card();
  assert.equal(S.trimItemCard({ flags: {} }, b, true), 0, "a GM's own posted card keeps them");
  const c = card();
  assert.equal(S.trimItemCard({ flags: { world: { malusOfferCard: { id: "x" } } } }, c, true), 2, "an offered card: in every window");
});

test("Pay on our cards: the buyer's own player only, with the buyer's token selected first; else the click is stopped", async () => {
  const { S, users } = await world({ me: "uS" });
  assert.equal(S.payerOk("aM", { controlled: [], character: "aM" }), true, "a player with their own PC assigned");
  assert.equal(S.payerOk("aCopy", { controlled: [], character: "aM" }), false, "a sandbox copy's player: the campaign PC is assigned");
  assert.equal(S.payerOk("aCopy", { controlled: ["aCopy"], character: "aM" }), true);
  assert.equal(S.payerOk("aM", { controlled: [], character: null, isGM: true }), false, "the Gamemaster window pays from a token only");
  assert.equal(S.payerOk("aM", { controlled: ["aHire"], character: "aM" }), false, "another token selected");
  const card = (flags) => {
    const heard = [];
    const pay = { dataset: { action: "pay" }, textContent: "Pay", addEventListener: (t, fn, o) => heard.push({ t, fn, o }) };
    const hag = { dataset: { action: "haggle" }, textContent: "+", addEventListener: () => assert.fail("haggle is not guarded") };
    return { heard, msg: { flags }, el: { querySelector: () => null, querySelectorAll: () => [pay, hag] } };
  };
  const none = card({});
  assert.equal(S.guardPay(none.msg, none.el), 0, "a card that is not ours is left alone");
  const c = card({ world: { malusOfferCard: { id: "o1", buyer: "aM" } } });
  assert.equal(S.guardPay(c.msg, c.el), 1);
  assert.equal(c.heard[0].o.capture, true);
  const click = () => { const e = { stopped: 0 }; e.preventDefault = () => e.stopped++; e.stopImmediatePropagation = () => e.stopped++; e.stopPropagation = () => e.stopped++; c.heard[0].fn(e); return e.stopped; };
  const warns = [];
  globalThis.ui = { notifications: { warn: (m) => warns.push(m) } };
  const hire = { actor: { id: "aHire" }, isOwner: true };
  const miriTok = { actor: { id: "aM" }, isOwner: true, control() { globalThis.canvas.tokens.controlled = [miriTok]; } };
  globalThis.canvas = { tokens: { controlled: [], placeables: [miriTok] } };
  assert.equal(click(), 0, "Miri's player with nothing selected: her assigned PC pays");
  globalThis.canvas.tokens.controlled = [hire];
  assert.equal(click(), 0, "a hireling selected: Miri's token is selected instead and the click goes through");
  assert.deepEqual(globalThis.canvas.tokens.controlled, [miriTok]);
  globalThis.canvas = { tokens: { controlled: [hire], placeables: [hire] } };
  assert.ok(click() > 0, "her token not on the map and another selected: stopped");
  assert.match(warns.at(-1), /This card is for Miri Starling: select their token on the map/);
  game.user = users.get("uG");
  globalThis.canvas = { tokens: { controlled: [], placeables: [miriTok] } };
  assert.ok(click() > 0, "a Gamemaster window that does not play Miri: stopped (Rule Zero)");
  assert.match(warns.at(-1), /only their own player pays it/);
  assert.deepEqual(globalThis.canvas.tokens.controlled, [], "and it selected nothing");
  const b = card({ world: { malusBill: { id: "b1", bp: 36, actor: "aM" } } });
  assert.equal(S.guardPay(b.msg, b.el), 1, "our bill is guarded too");
  delete globalThis.canvas; delete globalThis.ui;
});

test("a part-way credit is taken back; the paid notice by name only for an item a player's window made", async () => {
  const { S, miri } = await world();
  const before = purse(miri);
  game.wfrp4e.market.creditCommand = () => miri.items.filter((i) => i.type === "money" && i.system.coinValue.value === 12)
    .map((i) => ({ _id: i.id, toObject: () => ({}), id: i.id, system: { quantity: { value: i.system.quantity.value + 1 } } }));
  assert.match(await S.coin(miri, 600, "x"), /^failed: the system's credit gave 1\/-, not 2 GC 10\/-/);
  assert.equal(purse(miri), before, "the purse is as it was");
  await S.act("campaign", { op: "offer", to: "Miri", items: [{ item: "Crossbow" }] }, ctx());
  for (const f of HOOKS.createItem) await f(item({ id: "loot", name: "Crossbow", type: "weapon", flags: {} }, miri), {}, "uG");
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(SAID.length, 0, "a Crossbow a GM window gave is no Pay");
  for (const f of HOOKS.createItem) await f(item({ id: "paid", name: "Crossbow", type: "weapon", flags: {} }, miri), {}, "uS");
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(SAID.length, 1, "Miri's player's own window made it: paid");
});

test("the act's ops line and the sandbox's own journal", async () => {
  const { S, J } = await world();
  assert.match(await S.act("campaign", {}, ctx()), /^shop ops: find/);
  await S.act("sandbox", { op: "bill", to: "Miri", amount: "1/-", for: "x" }, ctx());
  assert.equal(PAYS.length, 0, "Miri is no sandbox copy: refused");
  assert.equal(J.getName("DM Helper (Sandbox)").flags.world?.malusShop, undefined);
});

test("do.js coin: every named PC first, then the coin; a hireling refused; no shop loaded says so", async () => {
  const { S, miri, lam, otto } = await world();
  const shop = globalThis.MalusShop;
  const env = { mode: "campaign", scene: null, actors: game.actors, shop, isPC: (a) => a.owners.length > 0 };
  const run = (args) => D.runLine({ form: "coin", args }, env);
  const m0 = purse(miri), l0 = purse(lam);
  assert.equal(await run({ actors: ["Miri", "Lambert"], bp: 180, reason: "their share" }), "ok: Miri's purse 1 GC 3/4 -> 1 GC 18/4; Lambert's purse 1 GC 3/4 -> 1 GC 18/4");
  assert.equal(purse(miri), m0 + 180);
  assert.equal(purse(lam), l0 + 180);
  const m1 = purse(miri);
  assert.match(await run({ actors: ["Miri", "Otto"], bp: 5, reason: "x" }), /^refused: Otto the Porter is no player's character/);
  assert.equal(purse(miri), m1, "nothing added when one name is refused");
  assert.match(await run({ actors: ["Miri"], bp: -5, reason: "x" }), /^refused: Coin leaves a sheet/);
  assert.match(await run({ actors: ["Nobody Atall"], bp: 5, reason: "x" }), /^failed: no actor "Nobody Atall"/);
  assert.match(await D.runLine({ form: "coin", args: { actors: ["Miri"], bp: 5 } }, { ...env, shop: null }), /^failed: shopping is not loaded/);
});

// ---------------------------------------------------------------- vehicles and fares (driven vehicles #131)
const WAGON = { pack: "wfrp4e-eis.actors", id: "e1", name: "Light Wagon", gc: 75, enc: 30, rarity: "common", from: "Enemy in Shadows Companion" };
function vehicles() {
  const sold = [];
  globalThis.MalusVehicle = { sheetFor: async (n) => (/^(light )?wagon$/i.test(n) ? WAGON : null), forSale: (pc, n) => (/wagon/i.test(n) ? { id: "vW", name: "Miri's Light Wagon", gc: 75 } : null),
    vehiclesOf: () => (sold.length ? [] : [{ id: "vW" }]), sold: async (pc, id) => { sold.push([pc.name, id]); } };
  return sold;
}

test("a wagon: found at its book's price, its stock rolled, offered by a pay card that names its sheet when it is paid", async (t) => {
  t.after(() => { delete globalThis.MalusVehicle; });
  const { S, miri } = await world();
  vehicles();
  assert.match(await S.act("campaign", { op: "find", item: "wagon" }, ctx()), /^Light Wagon: 75 GC, Common, Enc 30 \(Enemy in Shadows Companion\)/);
  globalThis.MalusShop.S.forced = [20];
  assert.match(await S.act("campaign", { op: "stock", item: "Light Wagon", size: "town" }, ctx()), /Light Wagon.*In stock|in stock/i);
  const r = await S.act("campaign", { op: "offer", to: "Miri", items: [{ item: "Light Wagon", price: "70 GC" }] }, ctx());
  assert.match(r, /Miri's pay card: Light Wagon for 70 GC, whispered to Sable/);
  assert.equal(PAYS[0].amt, "70gc0ss0bp");
  assert.match(await S.act("campaign", { op: "offer", to: "Miri", items: [{ item: "Light Wagon", qty: 2 }] }, ctx()), /Light Wagon for 75 GC, 2 of them, a card each, whispered/);
  assert.equal(PAYS.length, 3);
  assert.match(await S.act("campaign", { op: "offer", to: "Miri", items: [{ item: "Light Wagon", qty: 9 }] }, ctx()), /4 at a time at most/);
  const paid = await S.settle({ user: "uS", bp: 70 * 240 });
  assert.deepEqual(paid, { line: "Bill: Miri paid 70 GC for a Light Wagon.", space: "campaign", for: "a Light Wagon", vehicle: { pack: "wfrp4e-eis.actors", id: "e1", name: "Light Wagon" }, actor: miri.id });
});

test("a vehicle sold: the same Sell card; the coin in, then the table's window hands the vehicle over", async (t) => {
  t.after(() => { delete globalThis.MalusVehicle; });
  const { S, miri } = await world();
  const sold = vehicles();
  assert.match(await S.act("campaign", { op: "sale", from: "Miri", item: "her wagon", price: "30 GC" }, ctx()), /^Miri's Sell card: Miri's Light Wagon for 30 GC, whispered to Sable\..*what is on it goes back to Miri/);
  const id = CHAT.at(-1).flags["malus-narrator"].saleCard.id;
  assert.match(CHAT.at(-1).content, /Press Sell and Miri(?:'|&#39;)s Light Wagon is the buyer(?:'|&#39;)s/);
  game.user = game.users.get("uS");
  const before = purse(miri), items = miri.items.length;
  assert.equal(await S.pressSell(miri, id), "ok");
  assert.deepEqual([purse(miri) - before, miri.items.length], [30 * 240, items]);
  game.user = game.users.get("uG");
  for (const f of HOOKS.updateActor) f(miri, { flags: { world: { malusSales: true } } });
  assert.deepEqual(sold, [["Miri Starling", "vW"]]);
  // a second card for it, still open, gives no coin for a vehicle already handed over
  miri.flags.world.malusSales.push({ id: "again", vehicle: "vW", name: "Miri's Light Wagon", bp: 7200, stage: "open", at: Date.now() });
  game.user = game.users.get("uS");
  const now = purse(miri);
  assert.match(await S.pressSell(miri, "again"), /^failed: Miri's Light Wagon is no longer theirs/);
  assert.equal(purse(miri), now);
});

test("a fare: the pay card at the book's price, worked out, not typed", async () => {
  const { S } = await world();
  assert.match(await S.act("campaign", { op: "bill", to: "Miri", fare: { by: "coach", miles: 20 } }, ctx()), /^Pay card for 3\/4 \("20 miles inside a coach"\) whispered to Sable\..*Core p\. 262/);
  assert.equal(PAYS[0].amt, "0gc3ss4bp");
  assert.match(await S.act("campaign", { op: "bill", to: "Miri", fare: { by: "sedan" } }, ctx()), /^bill's fare/);
});
