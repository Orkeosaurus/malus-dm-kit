// Tests for prices that move (issue #215, brief project-files/briefs/moving-prices.md) in Foundry's half: the DM Helper's
// `market`, `downtime event`, `adventure finish` and `pass` (dm-helper.js run as an async function on a small mock), and the
// shop's own answers and cards at a marked price, with the real market.js, shop.js and market.json and a stand-in for the
// travel maps. Run: node --test tools/test/*.test.mjs. The real check: dm-kit/build-test/moving-prices/.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MOD = (f) => pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator", f)).href;
const CODE = readFileSync(path.join(ROOT, "dm-kit/foundry/dm-helper.js"), "utf8");
const DATA = JSON.parse(readFileSync(path.join(ROOT, "dm-kit/foundry/market.json"), "utf8"));
const TOWNS = JSON.parse(readFileSync(path.join(ROOT, "dm-kit/foundry/towns.json"), "utf8"));
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
const DAY = 86400, HOUR = 3600, clone = (v) => (v === undefined ? undefined : structuredClone(v));
const setPath = (o, k, v) => { const p = k.split("."); let x = o; for (const s of p.slice(0, -1)) x = x[s] ??= {}; x[p.at(-1)] = v; };
globalThis.DMHelperUpkeep ??= {};
globalThis.MalusLights ??= {};
globalThis.Hooks = { on: () => 1, off() {}, once() {} };
(await import(MOD("market.js"))).initMarket();
const S = await import(MOD("shop.js"));
S.initShop();
const { macroResult } = await import(MOD("do.js"));
class Coll extends Array { get(id) { return this.find((x) => x.id === id); } getName(n) { return this.find((x) => x.name === n); } }

const thing = (id, name, price, rarity = "common", type = "trapping") => ({ _id: id, name, type, system: { price, availability: { value: rarity }, encumbrance: { value: 0 }, quantity: { value: 1 }, qualities: { value: [] }, flaws: { value: [] } } });
const ENTRIES = [thing("i1", "Rations, 1 day", { ss: 2 }), thing("i2", "Room, private/night", { ss: 10 }), thing("i3", "Sword", { gc: 1 }, "common", "weapon"),
  thing("i4", "Spyglass", { gc: 10 }, "exotic"), thing("i5", "Pistol", { gc: 8 }, "rare", "weapon")];
// miles on a flat map; Nearby is 20 miles from Ubersreik, Farther 21
const PLACES = { Ubersreik: [0, 0], Nearby: [20, 0], Farther: [21, 0], Altdorf: [200, 0], Bogenhafen: [0, 90], Kemperbad: [300, 0], Ostdorf: [400, 0] };

function table({ at = "Ubersreik", scene = "The map", status = { tier: "s", standing: 4 }, online = true } = {}) {
  const journalOf = (name) => {
    const j = { name, flags: {}, pages: new Coll() };
    j.getFlag = (s, k) => clone(j.flags?.[s]?.[k]);
    j.setFlag = async (s, k, v) => setPath(j.flags, `${s}.${k}`, clone(v));
    j.update = async (u) => { for (const [k, v] of Object.entries(u)) setPath(j, k, clone(v)); };
    return j;
  };
  const journals = new Coll(journalOf("DM Helper"), journalOf("DM Helper (Sandbox)"));
  const users = new Coll({ id: "uG", name: "Gamemaster", isGM: true, active: true }, { id: "uS", name: "Sable", isGM: false, active: online });
  const pc = (id, name) => ({ id, name, type: "character", documentName: "Actor", items: new Coll(), flags: {}, hasPlayerOwner: true, getFlag: () => undefined,
    system: { details: { status: { ...status } } }, testUserPermission: (u) => u.id === "uS" });
  const actors = new Coll(pc("aM", "Miri Starling"), pc("aG", "Gundrik Gimlisnev"));
  users.get("uS").character = actors[0];
  const spots = { party: at };
  const cards = [], pays = [], time = { worldTime: 100 * DAY + 8 * HOUR, advance: async (s) => { time.worldTime += s; } };
  const sc = { id: "s1", name: scene, tokens: [], walls: [], getFlag: () => undefined };
  const pack = { collection: "wfrp4e-core.items", documentName: "Item", metadata: { packageName: "wfrp4e-core" }, getIndex: async () => ENTRIES,
    getDocument: async (id) => { const e = ENTRIES.find((x) => x._id === id); return { toObject: () => clone(e) }; } };
  const game = { user: users[0], users, actors, journal: Object.assign(journals, { contents: journals }), time, world: { id: "w" }, scenes: { active: sc, filter: () => [], get: () => sc, find: () => null },
    packs: Object.assign([pack], { get: () => pack }), messages: { contents: [] }, combats: [], modules: { get: () => ({ title: "WFRP4e - Core Rulebook" }) }, i18n: { localize: (x) => x },
    tables: { getName: () => null }, settings: { get: () => null },
    wfrp4e: { config: {}, tables: { findTable: async () => ({ results: [{ range: [1, 100], text: "Something befalls you" }] }) } } };
  const pack1 = { slug: "mill", title: "The Mill", parts: [{ n: 1, file: "parts/01.md", loaded: true }], scenes: [], clocks: [] };
  const fetch = async (url) => (/market\.json/.test(url) ? { ok: true, json: async () => DATA } : /towns\.json/.test(url) ? { ok: true, json: async () => TOWNS } : /adventures/.test(url) ? { ok: true, json: async () => ({ ok: true, packs: [pack1], state: {} }) }
    : { ok: false, status: 404, json: async () => null, text: async () => "" });
  const foundry = { utils: { deepClone: clone } };
  const itemModel = { create: async (it) => {
    const m = { type: "item", whisper: [], flags: {}, system: { itemData: it.data }, updateSource(u) { Object.assign(this, u); }, delete: async () => {} };
    for (const f of hooks) f(m);
    game.messages.contents.push(m); cards.push(m);
  } };
  const hooks = new Set();
  Object.assign(globalThis, { game, fetch, foundry, canvas: null,
    Hooks: { on: (h, f) => { if (h === "preCreateChatMessage") hooks.add(f); return f; }, off: (h, f) => hooks.delete(f), once() {} },
    CONFIG: { ChatMessage: { dataModels: { item: itemModel, pay: { createPayMessage: (amt, o, extra) => pays.push({ amt, ...o, ...extra }) } } } },
    Item: { implementation: class { constructor(d) { this.data = d; } } }, ChatMessage: { create: async () => {} },
    Roll: class { constructor(f) { this.f = f; } async evaluate() { this.total = Number(this.f) || 3; return this; } async toMessage() {} },
    MalusTravel: { party: () => [], loadChain: async () => ({ maps: [], mpp: 1 }), geo: { milesBetween: (m, mpp, a, b) => ({ miles: Math.hypot(a[0] - b[0], a[1] - b[1]) }) },
      resolvePoint: async (space, p) => (p === "Mill" ? { error: '"Mill" could be: Mill (Reikland); Mill (Nordland)' } : PLACES[p] ? { name: p, w: PLACES[p] } : { error: `no place called "${p}"` }),
      whereIs: async (space, who) => { const n = spots[who] ?? spots.party; return n ? { w: PLACES[n] ?? [500, 500], name: PLACES[n] ? n : null, words: "" } : null; } } });
  globalThis.MalusShop.S.forced = [];
  const w = { journals, time, cards, pays, spots, game, store: (n = "DM Helper") => journals.getName(n).flags.world ?? {},
    run: (args) => new AsyncFunction("args", "scope", "game", "foundry", "fetch", "JournalEntry", "ui", "CONFIG", "Hooks", "ChatMessage", CODE)(args, {}, game, foundry, fetch,
      { create: async () => journals[0] }, { notifications: { info() {}, warn() {} } }, globalThis.CONFIG, globalThis.Hooks, globalThis.ChatMessage),
    market: (o) => w.run({ action: "market", ...o }), shop: (o) => w.run({ action: "shop", ...o }), pass: (days) => w.run({ action: "pass", days }),
    // what a paid card does to the store, as shop.js's settle and onItem do
    pay: () => { for (const k of ["offers", "bills"]) for (const x of journals[0].flags.world.malusShop[k]) x.paid ||= 1; } };
  return w;
}
const offer = (w, item, more = {}) => w.shop({ op: "offer", to: "Miri", items: [{ item }], ...more });

test("a mark where the party stands: the shop asks it, says both prices, and the buyer reads why", async () => {
  const w = table();
  assert.match(await w.market({ op: "list" }), /^No price has moved/);
  assert.match(await offer(w, "Rations, 1 day"), /^Miri's card: Rations, 1 day for 2\/-\.\n/);
  const set = await w.market({ op: "mark", kind: "crop" });
  assert.match(set, /^Prices in Ubersreik and 20 miles around it: food, drink, rations and inn meals, double, until the next adventure ends \(Core p\. 193\)\./);
  assert.match(await offer(w, "Rations, 1 day"), /^Miri's card: Rations, 1 day for 4\/- \(listed 2\/-: the harvest failed here\)\.\n/);
  assert.equal(w.cards[1].flavor, "For Miri. The price is up: the harvest failed here.");
  assert.deepEqual(w.cards[1].system.itemData.system.price, { gc: 0, ss: 4, bp: 0 });
  assert.match(await offer(w, "Room, private/night"), /for 10\/-\./, "a room stays");
  assert.match(await offer(w, "Sword"), /for 1 GC\./, "a harvest moves no sword");
  assert.match(await w.shop({ op: "find", item: "Rations, 1 day" }), /: 2\/-, Common.*\n  Here now 4\/-, listed 2\/-: the harvest failed here\./);
  assert.doesNotMatch(await w.shop({ op: "find", item: "Sword" }), /Here now/);
  assert.match(await w.market({ op: "list" }), /^Prices that have moved:\n- Ubersreik: food.*double \(a failed harvest; the buyers read "the harvest failed here"\), until the next adventure ends\.$/);
  assert.equal(w.store("DM Helper (Sandbox)").malusMarket, undefined, "the other space's prices are its own");
});

test("the order: list price, Flaws and Qualities, the mark, then the haggle; an exact price is left alone", async () => {
  const w = table();
  await w.market({ op: "mark", kind: "fair" });
  game.wfrp4e.config = { itemQualities: { fine: "Fine" }, itemFlaws: { ugly: "Ugly" } };
  assert.match(await offer(w, "Sword", { items: [{ item: "Sword", flaws: ["ugly"] }], off: 10 }), /Sword for 18\/- \(1 GC less 10%; listed 10\/-: the fair is on\), 1 Flaw\./);
  assert.match(await offer(w, "Sword", { items: [{ item: "Sword", price: "25/-" }] }), /Sword for 1 GC 5\/- \(the price you gave; listed 1 GC, and the price mark was not used: 2 GC, the fair is on\)\./);
  assert.equal(w.cards[1].flavor, "For Miri");
});

test("the higher of two marks, and a pedlar's ten in the hundred", async () => {
  const w = table();
  await w.market({ op: "mark", kind: "weather" });
  assert.match(await offer(w, "Rations, 1 day", { trader: "a pedlar" }), /for 2\/5 \(listed 2\/-: foul weather here\)/);
  assert.match(await offer(w, "Sword", { trader: "pedlar" }), /for 1 GC 2\/- \(listed 1 GC: a pedlar's price\)/);
  await w.market({ op: "mark", kind: "crop" });
  assert.match(await offer(w, "Rations, 1 day"), /for 4\/- \(listed 2\/-: the harvest failed here\)/);
  await w.market({ op: "mark", kind: "fair" });
  assert.match(await offer(w, "Rations, 1 day"), /for 4\/-/, "never above double");
});

test("20 miles in, 21 out; a place off the maps by its name; an unclear name asks", async () => {
  const w = table();
  await w.market({ op: "mark", kind: "crop", place: "Ubersreik" });
  w.spots.party = "Nearby";
  assert.match(await offer(w, "Rations, 1 day"), /for 4\/-/);
  w.spots.party = "Farther";
  assert.match(await offer(w, "Rations, 1 day"), /for 2\/-\./);
  assert.match(await offer(w, "Rations, 1 day", { place: "Ubersreik" }), /for 4\/-/, "the place the DM names wins");
  w.spots.party = "Ubersreik";
  assert.match(await offer(w, "Rations, 1 day", { place: "The Red Moon" }), /for 4\/-/, "a tavern the maps don't know stands in the town they are in");
  assert.match(await w.market({ op: "clear", place: "The Red Moon" }), /^Refused: no price has moved in "The Red Moon"/, "but it is not the town");
  assert.match(readFileSync(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/travel.js"), "utf8"), /" could be: \$\{/, "travel.js's words for an unclear name, which market.js reads");
  const off = table({ at: null, scene: "Gotheim" });
  assert.match(await off.market({ op: "mark", kind: "crop", place: "Gotheim" }), /\("Gotheim" is not on the travel maps: it holds by that name alone\.\)/);
  assert.match(await offer(off, "Rations, 1 day"), /for 4\/-/);
  assert.match(await off.market({ op: "mark", kind: "crop" }), /^Refused: market mark needs place: .*Nothing was changed\.$/, "no town, and the map has no place record");
  assert.match(await off.market({ op: "mark", kind: "crop", place: "Mill" }), /^Refused: "Mill" could be: .*Nothing was changed\.$/);
  off.journals[0].pages.push({ id: "p1", name: "Gotheim", getFlag: () => ({ name: "Gotheim", size: "village" }) });
  assert.match(await off.market({ op: "mark", kind: "weather" }), /^Prices in Gotheim /, "the map's place record");
});

test("a shortage of the DM's own: what it needs, above double refused, and the line to log", async () => {
  const w = table();
  assert.match(await w.market({ op: "mark", kind: "dear", what: "goods", by: 150, why: "the road is cut" }), /^Refused: by is 10 to 100 per cent/);
  assert.match(await w.market({ op: "mark", kind: "dear", what: "goods", by: 50 }), /^Refused: dear needs what/);
  assert.equal(w.store().malusMarket, undefined, "a refused mark is no mark");
  assert.match(await w.market({ op: "mark", kind: "dear", what: "goods", by: 50, why: "the road is cut", days: 3 }), /log it: \[note ruling\] Ubersreik: goods 50% dearer, the road is cut\.$/);
  assert.match(await offer(w, "Sword"), /for 1 GC 10\/- \(listed 1 GC: the road is cut\)/);
  const came = await w.pass(3);
  assert.match(came, /Prices: the shortage in Ubersreik \("the road is cut"\) ended on .*: the listed prices hold again\./);
  assert.match(await offer(w, "Sword"), /for 1 GC\./);
});

test("a fair ends by the calendar, by a pass and by a hand on it", async () => {
  const w = table();
  await w.market({ op: "mark", kind: "fair", days: 2 });
  assert.doesNotMatch(await w.pass(1), /Prices:/);
  assert.match(await offer(w, "Sword"), /for 2 GC /);
  assert.match(await w.pass(1), /Prices: the fair in Ubersreik/);
  assert.match(await offer(w, "Sword"), /for 1 GC\./);
  assert.doesNotMatch(await w.pass(1), /Prices:/, "told once");
  await w.market({ op: "mark", kind: "fair" });
  w.time.worldTime += 4 * DAY;
  assert.match(await offer(w, "Sword"), /for 1 GC\./, "over by the calendar before anyone said so");
  assert.match(await w.run({ action: "tick" }), /Prices: the fair in Ubersreik/);
});

test("the Events table: the harvest and the weather by their numbers, once, at the named town or where the party is", async () => {
  const w = table(), event = (roll, o = {}) => w.run({ action: "downtime", op: "event", roll, ...o });
  for (const n of [40, 45, 48, 53]) assert.doesNotMatch(await event(n), /Prices|dear/, String(n));
  const fifty = await event(50);
  assert.match(fifty, /^Events \(Core pp\. 192-194\), the player's roll 50: Something befalls you\nPrices in Ubersreik and 20 miles around it: food.*double, until the next adventure ends/);
  assert.match(fifty, /\nUse an NPC who already has a card/);
  assert.match(await event(50), /\nThat price mark stands already, once\. Prices in Ubersreik/);
  assert.match(await event(41, { place: "Altdorf" }), /Prices in Altdorf .* 20% more/);
  assert.deepEqual(w.store().malusMarket.marks.map((m) => [m.kind, m.place]), [["crop", "Ubersreik"], ["weather", "Altdorf"]]);
  w.spots.party = null;
  assert.match(await event(52), /\nA failed harvest makes food dear where it happened \(code does not know the place\): market \{op: "mark", kind: "crop", place: "<the town>"\}/);
});

test("an adventure that finishes ends the harvest and the weather, not the fair", async () => {
  const w = table();
  await w.run({ action: "adventure", op: "start", slug: "mill" });
  await w.market({ op: "mark", kind: "crop" }); await w.market({ op: "mark", kind: "fair" });
  assert.match(await w.run({ action: "adventure", op: "finish", slug: "mill" }), /^The Mill finished on .*\nFood is at its listed price again in Ubersreik/s);
  assert.deepEqual(w.store().malusMarket.marks.map((m) => m.kind), ["fair"]);
});

test("over and clear; the lines the DM may write", async () => {
  const w = table();
  await w.market({ op: "mark", kind: "crop" }); await w.market({ op: "mark", kind: "fair" }); await w.market({ op: "mark", kind: "weather", place: "Altdorf" });
  assert.match(await w.market({ op: "over" }), /^Food is at its listed price again in Ubersreik, Altdorf \(a failed harvest, foul weather/);
  assert.deepEqual(w.store().malusMarket.marks.map((m) => m.kind), ["fair"]);
  const none = await w.market({ op: "over" });
  assert.match(none, /^No harvest or weather mark was on/);
  assert.match(macroResult(none, "market", "over"), /^ok: /);
  assert.match(await w.market({ op: "clear" }), /^Refused: market clear needs place/);
  assert.match(await w.market({ op: "clear", place: "Ubersreik", kind: "crop" }), /^Refused: no price has moved in "Ubersreik" by crop/);
  assert.match(await w.market({ op: "clear", place: "ubersreik" }), /^Cleared in Ubersreik: a fair\./);
  assert.match(macroResult(await w.market({ op: "mark", kind: "crop", place: "Mill" }), "market", "mark"), /^failed: Refused: /);
  assert.match(macroResult(await w.market({ op: "mark", kind: "crop", why: "no rain since spring: nothing changed" }), "market", "mark"), /^ok: Prices in Ubersreik/);
  assert.match(await w.market({ op: "sell" }), /^market ops: /);
});

// ---------- the three bills ----------
test("an inn's bill: one card, the mark on food and drink, and both prices for the DM", async () => {
  const w = table();
  await w.market({ op: "mark", kind: "crop" });
  const r = await w.shop({ op: "bill", to: "Miri", inn: { room: "private", nights: 2, meals: 4 } });
  assert.match(r, /^Pay card for 1 GC 8\/- \("2 nights in a private room, 4 meals"\) whispered to Sable\./);
  assert.match(r, /2 nights in a private room 1 GC; 4 meals 8\/-, listed 4\/- \(the harvest failed here\) \(Core p\. 302\)/);
  assert.equal(w.pays[0].amt, "1gc8ss0bp");
  assert.equal(w.pays[0].flavor, "For: 2 nights in a private room, 4 meals. Food and drink are dear: the harvest failed here.");
  assert.match(await w.shop({ op: "bill", to: "Miri", inn: { room: "private", nights: 2 } }), /2 nights in a private room 1 GC \(Core p\. 302\)/);
  assert.equal(w.pays[1].flavor, "For: 2 nights in a private room.");
  assert.match(await w.shop({ op: "bill", to: "Miri", inn: { room: "attic" } }), /^bill's inn: room is/);
});

test("the week's keep: what Miri paid for a bed, food and drink comes off it; all covered posts no card", async () => {
  const w = table();                                                   // Silver 4: 2/- a day, 14/- a week
  assert.match(await w.shop({ op: "bill", to: "Gundrik", keep: 7 }), /^No player of Gundrik|^Pay card for 14\/-/);
  await w.shop({ op: "bill", to: "Miri", inn: { room: "common", nights: 7 } });                          // 5/10
  await w.shop({ op: "bill", to: "Miri", amount: "1/2", for: "ales for the table" });
  await w.shop({ op: "bill", to: "Miri", amount: "5 GC", for: "a healer's fee" });
  await offer(w, "Rations, 1 day");                                                                       // 2/-
  w.pay();
  await offer(w, "Rations, 1 day");                                                                       // not paid
  await w.pass(7);
  const r = await w.shop({ op: "bill", to: "Miri", keep: 7 });
  assert.match(r, /^Pay card for 5\/- \("7 days' keep"\) whispered to Sable\./);
  assert.match(r, /Miri: 7 days' keep at Silver 4 \(half the Status a day, Core p\. 289\): 14\/-\. Paid for rooms, food and drink in that time: 9\/-\. Not counted until it is paid: Rations, 1 day \(2\/-\)\./);
  assert.equal(w.pays.at(-1).flavor, "For: 7 days' keep in town, less 9/- you paid for rooms, food and drink");
  assert.match(await w.shop({ op: "bill", to: "Miri", keep: 7 }), /^Miri's keep is worked out up to today already/);
  // the next week: the keep itself is no food bill, nothing is counted twice, and the rations paid late come off now
  w.pay();
  await w.shop({ op: "bill", to: "Miri", inn: { room: "private", nights: 7, meals: "2 a day" } });
  w.pay();
  w.spots.party = null;                                                // nobody knows where they are: the DM counts by hand
  await w.pass(7);
  const n = w.pays.length, all = await w.shop({ op: "bill", to: "Miri", keep: 7 });
  assert.match(all, /: 14\/-\. Paid for rooms, food and drink in that time: 4 GC 6\/-\. Nothing is left to ask, so no card was posted/);
  assert.equal(w.pays.length, n);
  await w.pass(3);
  assert.match(await w.shop({ op: "bill", to: "Miri", keep: 7 }), /^Pay card for 6\/- \("3 days' keep"\).*3 days' keep since it was last worked out/s);
  assert.match(await w.shop({ op: "bill", to: "Miri", keep: "a week" }), /^bill's keep: the days to count/);
});

test("a week in town: `pass` itself says what the keep comes to, and counts one that is paid for already", async () => {
  const w = table();                                                   // Silver 4: 14/- a week
  await w.shop({ op: "bill", to: "Miri", inn: { room: "private", nights: 7 } });                          // 3 GC 10/-
  w.pay();
  assert.doesNotMatch(await w.pass(6), /Keep: Miri/, "no week yet");
  const paid = await w.pass(1), n = w.pays.length;
  assert.match(paid, /Keep: Miri's 7 days in Ubersreik come to 14\/-, all of it covered by the rooms, food and drink already paid for\. It is counted: send no bill, and tell the player in a word that nothing more is owed\./);
  assert.equal(w.pays.length, n, "code posts nothing");
  assert.match(await w.shop({ op: "bill", to: "Miri", keep: 7 }), /^Miri's keep is worked out up to today already/);
  // the next: part of it paid; the DM sends the bill, and until then it is named again
  await w.shop({ op: "bill", to: "Miri", inn: { meals: 4 } });                                            // 4/-
  w.pay();
  const left = await w.pass(8);
  assert.match(left, /Keep: Miri owes 12\/- for 8 days in Ubersreik \(16\/-, less 4\/- paid for rooms, food and drink\)\. Send the bill with your answer: \{action: "shop", op: "bill", to: "Miri", keep: 8\}/);
  assert.match(await w.pass(1), /Keep: Miri owes 14\/- for 9 days/);
  assert.match(await w.shop({ op: "bill", to: "Miri", keep: 9 }), /^Pay card for 14\/- /);
  assert.doesNotMatch(await w.pass(1), /Keep: Miri/);
});

test("the days on the road, in the wild and with the player away are no week in town", async () => {
  const w = table();
  await w.pass(5);
  w.spots.party = "Nearby";
  assert.doesNotMatch(await w.pass(6), /Keep:/, "another town: its own days");
  await w.journals[0].setFlag("world", "dmHelperFood", { on: true });
  assert.doesNotMatch(await w.pass(9), /Keep:/, "food is counted: they are where none is sold");
  await w.journals[0].setFlag("world", "dmHelperFood", { on: false });
  assert.doesNotMatch(await w.pass(6), /Keep:/, "the stay begins anew");
  assert.match(await w.pass(1), /Keep: Miri owes 14\/- for 7 days in Nearby \(14\/-\)\./);
  const off = table({ online: false });
  assert.doesNotMatch(await off.pass(7), /Keep:/, "nobody there to pay");
  const lost = table({ at: null });
  assert.doesNotMatch(await lost.pass(7), /Keep:/, "no town that code knows");
});

test("a hand on the calendar says it too", async () => {
  const w = table();
  await w.pass(1);
  w.time.worldTime += 6 * DAY;
  assert.match(await w.run({ action: "tick" }), /Keep: Miri owes 14\/- for 7 days in Ubersreik/);
});

test("a room bought as an item counts too; a card paid after the count comes off the next one", async () => {
  const w = table();
  await offer(w, "Room, private/night", { items: [{ item: "Room, private/night", qty: 1 }] });            // 10/-
  w.pay();
  await w.shop({ op: "bill", to: "Miri", inn: { meals: 3 } });                                            // 3/-, left unpaid
  await w.shop({ op: "bill", to: "Miri", amount: "10/-", for: "a fine for the brawl at the tavern" });
  await w.pass(7);
  const one = await w.shop({ op: "bill", to: "Miri", keep: 7 });
  assert.match(one, /^Pay card for 4\/- .*Paid for rooms, food and drink in that time: 10\/-\. Not counted until it is paid: 3 meals \(3\/-\)\./s);
  w.pay();
  await w.pass(7);
  assert.match(await w.shop({ op: "bill", to: "Miri", keep: 7 }), /^Pay card for 11\/- .*in that time: 3\/-\./s);
  await w.pass(7);
  assert.match(await w.shop({ op: "bill", to: "Miri", keep: 7 }), /^Pay card for 14\/- /, "once");
  assert.match(await w.shop({ op: "bill", to: "Miri", keep: 7, inn: { meals: 1 } }), /^bill is for one thing at a time \(inn, keep\)/);
});

test("a keep whose card could not be posted is asked again", async () => {
  const w = table({ online: false });
  game.users.get("uS").active = false;
  const r = await w.shop({ op: "bill", to: "Miri", keep: 7 });
  assert.match(r, /^No player of Miri Starling is in the game/);
  assert.equal(w.store().malusShop, undefined);
});

test("a journey's tolls: one card that lists its parts; Middenheim's own gate", async () => {
  const w = table();
  const r = await w.shop({ op: "bill", to: "Miri", tolls: { miles: 60, people: 3, towns: 1 } });
  assert.match(r, /^Pay card for 3\/- \("tolls for 3 people"\)/);
  assert.equal(w.pays[0].flavor, "For: tolls for 3 people: 2 gates on 60 miles of road, 6 legs at 2d: 2/-; the town's gate, 6 legs at 2d: 1/-");
  assert.match(await w.shop({ op: "bill", to: "Miri", tolls: { miles: 0, people: 1, animals: 1, towns: "Middenheim" } }), /^Pay card for 6\/- /);
  assert.match(r, /\(A gate with a price of its own, Middenheim, is asked when towns names it\.\)$/);
  assert.match(await w.shop({ op: "bill", to: "Miri", tolls: { miles: 10, people: 1 } }), /^bill's tolls: no gate/);
});

test("Altdorf: an Exotic thing on 10, a fail may be tried the next day, one failed roll a day again at double", async () => {
  const w = table({ at: "Altdorf", scene: "The Drunken Hart" }), F = globalThis.MalusShop.S;
  const stock = (item, o = {}) => w.shop({ op: "stock", item, size: "city", ...o });
  F.forced = [11];
  assert.match(await stock("Spyglass"), /Exotic, in a city: 10%, rolled 11\. Not in stock\. They may try again tomorrow \(Altdorf's own rule: Enemy in Shadows/);
  assert.match(await stock("Spyglass"), /that roll stands/);
  F.forced = [7];
  assert.match(await stock("Spyglass", { double: true }), /rolled 7\. In stock: as many as you rule\. At double the price \(Enemy in Shadows.*\): the offer charges it\./);
  assert.match(await offer(w, "Spyglass"), /Spyglass for 20 GC \(listed 10 GC: hard to find, so double\)/);
  assert.equal(w.cards[0].flavor, "For Miri. The price is up: hard to find, so double.");
  F.forced = [90];
  await stock("Pistol");
  assert.match(await stock("Pistol", { double: true }), /^Only one failed roll a day .* in Altdorf .*: today's was Spyglass/);
  await w.pass(1);
  assert.match(await stock("Pistol", { double: true }), /^double rolls a failed stock again on the day it failed/);
  F.forced = [40];
  assert.match(await stock("Pistol"), /rolled 40\. In stock/, "the next day, a fresh roll");
  assert.match(await offer(w, "Pistol"), /Pistol for 8 GC\./, "at its own price");
  const u = table();
  F.forced = [99];
  await u.shop({ op: "stock", item: "Pistol", size: "city" });
  assert.match(await u.shop({ op: "stock", item: "Pistol", size: "city", double: true }), /^double is a town's own rule/);
  assert.match(await u.shop({ op: "stock", item: "Spyglass", size: "city" }), /not in stock in a city: only if you say so/);
});

// ---------- a town's money card (Build 2) ----------
const said = () => { const lines = []; globalThis.DMHelperWatch = { say: (line, mode) => { lines.push([mode, line]); return "queued"; } }; return lines; };

test("market town: a listed town's card with what is dear there now, to the DM alone", async () => {
  const w = table({ at: "Kemperbad" });
  const r = await w.market({ op: "town" });
  assert.match(r, /^Town card, Kemperbad \(you alone\): a town of 9,600, prosperous\. .*\[Death on the Reik Companion p\. 76\]\nShow it in the scene and answer questions from it; never read it out\. Wealth changes no shop price\.$/);
  assert.doesNotMatch(r, /Dear now/);
  await w.market({ op: "mark", kind: "crop" });
  assert.match(await w.market({ op: "town", name: "kemperbad" }), /Ferry\. Dear now: food, double, the harvest failed here\./);
  assert.doesNotMatch(await w.market({ op: "town", name: "Altdorf" }), /Dear now/, "a harvest 100 miles off is not Altdorf's");
  assert.match(await w.market({ op: "town", name: "Middenheim" }), /a shilling a leg/, "a town the travel maps don't know has its card all the same");
  assert.equal(w.cards.length, 0, "no card is posted: the answer is the DM's own");
});

test("a town no book lists: asked once, made up once and kept; a listed town is refused", async () => {
  const w = table({ at: "Ostdorf" });
  assert.match(await w.market({ op: "town" }), /^Town card: "Ostdorf" is in no gazetteer you own\. .*market \{op: "town", name: "Ostdorf", size: .*\(No sea port is listed: the system's trade data holds none\.\)$/);
  assert.match(await w.market({ op: "town", name: "Ostdorf", size: "village" }), /^Refused: a town you make up needs name, size .*Nothing was changed\.$/);
  const made = await w.market({ op: "town", name: "Ostdorf", size: "village", wealth: 2, makes: "grain, wool", ruler: "Baron Ott" });
  assert.match(made, /^Kept\. Town card, Ostdorf \(you alone\): a village, average, made up by you\. Makes grain and wool\. Ruled by Baron Ott\. \[made up at this table\]\nThe shop takes Ostdorf for a village from now on\./);
  assert.equal(w.store().malusMarket.towns.length, 1);
  assert.match(await w.market({ op: "town", name: "ostdorf" }), /^Town card, Ostdorf .*made up by you/, "kept");
  assert.match(await w.market({ op: "town", name: "Ostdorf", size: "town", wealth: 4, makes: "wine" }), /^Refused: Ostdorf was made up before and is kept/);
  assert.match(await w.market({ op: "town", name: "Ostdorf", size: "town", wealth: 4, makes: "wine", again: true }), /^Kept\. Town card, Ostdorf \(you alone\): a town, prosperous/);
  assert.equal(w.store().malusMarket.towns.length, 1, "replaced, not doubled");
  assert.match(await w.market({ op: "town", name: "Bögenhafen", size: "city", wealth: 5, makes: "gold" }), /^Refused: Bögenhafen is a listed town \(Death on the Reik Companion p\. 77\): its card stands as the book has it/);
  await w.market({ op: "mark", kind: "fair" });
  assert.equal(w.store().malusMarket.towns.length, 1, "a price mark keeps the towns");
  assert.equal(w.store().malusMarket.marks.length, 1);
  assert.equal(w.store("DM Helper (Sandbox)").malusMarket, undefined, "the sandbox has its own");
});

test("a listed or made-up town gives the place its size, so stock needs none", async () => {
  const w = table({ at: "Kemperbad", scene: "The Drunken Hart" });
  globalThis.MalusShop.S.forced = [99];
  assert.match(await w.shop({ op: "stock", item: "Pistol" }), /in a town: /, "where the party stands");
  assert.match(await w.shop({ op: "stock", item: "Pistol", place: "Altdorf" }), /in a city: /, "the place the DM names");
  assert.match(await w.shop({ op: "stock", item: "Spyglass", size: "village" }), /in a village: /, "a size the DM gives wins");
  w.spots.party = "Farther";
  assert.match(await w.shop({ op: "stock", item: "Sword" }), /^Refused: size needed|size needed: village, town or city/, "no town, no size");
  await w.market({ op: "town", name: "Farther", size: "hamlet", wealth: 1, makes: "nothing" });
  assert.match(await w.shop({ op: "stock", item: "Sword" }), /in a village/, "a hamlet counts as a village");
});

test("a drop that ends at a town: its card to the DM once a stay, an unlisted place asked about once, nothing to a player", async () => {
  const w = table(), lines = said(), drop = (place, actorId = "aM", space = "campaign") => globalThis.MalusMarket.dropped(space, { place, actorId });
  globalThis.MalusPartyMap = { loadData: async () => ({ never: ["^the\\s", "(wald|gebirge)$", "\\b(river|forest)\\b"] }) };
  assert.match(await drop("Kemperbad"), /^Town card, Kemperbad \(you alone\): .* never read it out\. Wealth changes no shop price\.$/);
  assert.equal(await drop("Kemperbad"), null, "the same PC moved within the town");
  assert.equal(await drop("Kemperbad", "aG"), null, "the second PC's drop in the same town");
  assert.equal(await drop(null), null, "one of them takes the road");
  assert.equal(await drop("kemperbad"), null, "and comes back while the other is still there");
  assert.equal(await drop(null), null);
  assert.equal(await drop(null, "aG"), null, "both gone");
  assert.match(await drop("kemperbad", "aG"), /^Town card, Kemperbad/, "back again is a new stay");
  assert.match(await drop("Hexendorf"), /^Town card: "Hexendorf" is in no gazetteer you own/);
  assert.match(await drop("Ubersreik"), /^Town card, Ubersreik/);
  assert.equal(await drop("Hexendorf"), null, "asked once, ever");
  for (const n of ["The Grey Mountains", "Reikwald", "River Teufel"]) assert.equal(await drop(n), null, `${n} is no settlement`);
  await w.market({ op: "town", name: "Hexendorf", size: "hamlet", wealth: 1, makes: "timber" });
  assert.match(await drop("Hexendorf"), /^Town card, Hexendorf \(you alone\): a hamlet, poor, made up by you/);
  assert.deepEqual(lines.map(([mode]) => mode), ["campaign", "campaign", "campaign", "campaign", "campaign"]);
  assert.match(await drop("Altdorf", "aM", "sandbox"), /^Town card, Altdorf/);
  assert.equal(lines.at(-1)[0], "tutorial", "the sandbox's DM gets its own");
  assert.equal(w.cards.length + w.pays.length, 0, "nothing is posted to the table");
  delete globalThis.DMHelperWatch; delete globalThis.MalusPartyMap;
});

test("a card's marks are its own town's, and a mark that has run out is not on it", async () => {
  const w = table({ at: "Altdorf" });
  const j = w.journals[0];
  j.createEmbeddedDocuments = async (type, docs) => { for (const d of docs) j.pages.push({ ...clone(d), getFlag: (sc, k) => clone(d.flags?.[sc]?.[k]), update: async () => {} }); };
  await w.market({ op: "mark", kind: "fair", days: 2 });
  assert.match(await w.market({ op: "town" }), /^Town card, Altdorf .*Dear now: all goods, double, the fair is on/);
  assert.doesNotMatch(await w.run({ action: "place", name: "Autler", extra: -99 }), /Dear now/, "a town the maps don't know, asked about from Altdorf");
  assert.match(await w.run({ action: "place", name: "Autler" }), /^Autler \(village\), as rolled before:[^]*Town card, Autler/);
  assert.doesNotMatch(await w.run({ action: "place", name: "Autler" }), /Dear now/);
  w.time.worldTime += 3 * DAY;                        // the calendar moved by a hand that told nobody: the fair's mark still stands in the store
  await w.market({ op: "list" });
  assert.doesNotMatch(await globalThis.MalusMarket.dropped("campaign", { place: "Altdorf", actorId: "aM" }), /Dear now/);
});

test("the book's size wins over a place record's", async () => {
  const w = table({ at: "Altdorf", scene: "The Drunken Hart" }), j = w.journals[0];
  j.pages.push({ name: "The Drunken Hart", getFlag: () => ({ name: "The Drunken Hart", size: "hamlet", hirelings: [] }), update: async () => {} });
  globalThis.MalusShop.S.forced = [99];
  assert.match(await w.shop({ op: "stock", item: "Pistol" }), /in a city: /);
});

test("a sea port is read from the system's trade data when it holds one", async () => {
  const w = table({ at: "Ubersreik" });
  w.game.wfrp4e.trade = { gazetteers: { maritime: [{ name: "Marienburg", size: 4, w: 5, produces: ["trade", "fish"], surplus: ["fish +10"], demand: [], isTrade: true }] }, tradeData: { maritime: { cargoTypes: { fish: "Fish" } } } };
  assert.match(await w.market({ op: "town", name: "Marienburg" }), /^Town card, Marienburg \(you alone\): a city, the richest there is\. Makes fish; a trade city\. Has fish to spare\. \[Sea of Claws, by the system's trade data\]/);
  assert.match(await w.market({ op: "town", name: "Marienburg", size: "city", wealth: 5, makes: "fish" }), /^Refused: Marienburg is a listed town/);
  assert.doesNotMatch(await w.market({ op: "town", name: "Nowhere" }), /No sea port is listed/);
});

test("the place answer carries a listed town's card and takes its size; an inn in a city is no city", async () => {
  const w = table({ at: "Altdorf" });
  const j = w.journals[0];
  j.createEmbeddedDocuments = async (type, docs) => { for (const d of docs) j.pages.push({ ...clone(d), getFlag: (sc, k) => clone(d.flags?.[sc]?.[k]), update: async () => {} }); };
  const r = await w.run({ action: "place", name: "Kemperbad", extra: -99 });
  assert.match(r, /^Kemperbad \(town\): 0 for hire\nnobody for hire\nTown card, Kemperbad \(you alone\): a town of 9,600/);
  assert.match(await w.run({ action: "place", name: "Kemperbad" }), /^Kemperbad \(town\), as rolled before:\nnobody for hire\nTown card, Kemperbad/);
  assert.match(await w.run({ action: "place", name: "The Drunken Hart", extra: -99 }), /^The Drunken Hart \(village\): 0 for hire\nnobody for hire$/);
});
