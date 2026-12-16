// The DM Helper's `loot` action, the Foundry half (issue #102; brief project-files/briefs/loot-condition.md):
// malus-narrator/loot.js on a mocked Foundry: a fallen foe's weapons and armour rolled once on the owner's row with the
// book's Flaws written into the item, the refusals, carried:, damage:, tainted:, the book's own sheets never rolled, the
// purse, the pile, check. Run: node --test tools/test/loot.test.mjs. The real check is the PC step (dm-kit/build-test/loot/).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const ROWS = JSON.parse(readFileSync(path.join(ROOT, "dm-kit/foundry/loot-rows.json"), "utf8"));
const L = await import("../../dm-kit/voice/foundry-module/malus-narrator/loot.js");

class Coll extends Array { get(id) { return this.find((x) => x.id === id); } getName(n) { return this.find((x) => x.name === n); } }
const setPath = (o, k, v) => { const p = k.split("."); let x = o; for (const s of p.slice(0, -1)) x = x[s] ??= {}; x[p.at(-1)] = v; };
const clone = (o) => JSON.parse(JSON.stringify(o));
let nextId = 1;
function item(o, parent) {
  const i = { flags: {}, system: {}, ...clone(o), id: o.id ?? `it${nextId++}`, parent };
  i.getFlag = (s, k) => i.flags?.[s]?.[k];
  i.update = async (u) => { for (const [k, v] of Object.entries(u)) setPath(i, k, clone(v)); };
  i.toObject = () => clone({ _id: i.id, name: i.name, type: i.type, system: i.system, flags: i.flags });
  return i;
}
function actor(o) {
  const a = { type: "npc", flags: {}, system: { status: { wounds: { value: 0 } }, details: { species: { value: "" }, status: { value: "" } } }, statuses: new Set(), ...o };
  a.items = new Coll(...(o.items ?? []).map((x) => item(x, a)));
  a.getFlag = (s, k) => a.flags?.[s]?.[k];
  a.update = async (u) => { for (const [k, v] of Object.entries(u)) setPath(a, k, clone(v)); };
  a.updateEmbeddedDocuments = async (t, ups) => { for (const u of ups) { const i = a.items.get(u._id); for (const [k, v] of Object.entries(u)) if (k !== "_id") setPath(i, k, v); } };
  a.createEmbeddedDocuments = async (t, list) => list.map((d) => { const i = item({ ...d, id: undefined }, a); a.items.push(i); return i; });
  return a;
}
const token = (id, name, act, o = {}) => ({ id, name, actorId: act.id, actor: act, flags: {}, getFlag(s, k) { return this.flags?.[s]?.[k]; }, ...o });
const SPEAR = { name: "Spear", type: "weapon", system: { damage: { value: "+SB+4" }, qualities: { value: [{ name: "impale" }] }, flaws: { value: [] }, damageToItem: { value: 0, shield: 0 } } };
const SHIELD = { name: "Shield", type: "weapon", system: { damage: { value: "+SB+2" }, qualities: { value: [{ name: "shield", value: 2 }] }, flaws: { value: [{ name: "undamaging" }] }, damageToItem: { value: 0, shield: 0 } } };
const JERKIN = { name: "Leather Jerkin", type: "armour", system: { AP: { body: 1 }, APdamage: { body: 0 }, qualities: { value: [] }, flaws: { value: [] } } };
const ENTRIES = [
  { _id: "e1", ...SPEAR, system: { ...SPEAR.system, price: { ss: 15 }, availability: { value: "common" } } },
  { _id: "e2", ...JERKIN, system: { ...JERKIN.system, price: { ss: 12 }, availability: { value: "common" } } },
  { _id: "e3", name: "Rope", type: "trapping", system: { price: { ss: 1 } } },
];
const MONEY = [
  { _id: "m1", name: "Gold Crown", type: "money", system: { coinValue: { value: 240 }, quantity: { value: 1 } } },
  { _id: "m2", name: "Silver Shilling", type: "money", system: { coinValue: { value: 12 }, quantity: { value: 1 } } },
  { _id: "m3", name: "Brass Penny", type: "money", system: { coinValue: { value: 1 }, quantity: { value: 1 } } },
];
const pack = (collection, entries) => ({ collection, documentName: "Item", metadata: { packageName: "wfrp4e-core", packageType: "module", label: collection },
  getIndex: async () => entries, getDocument: async (id) => { const e = entries.find((x) => x._id === id); return { toObject: () => clone(e) }; } });

function world({ piles = true } = {}) {
  const goblin = actor({ id: "aG", name: "Goblin", system: { status: { wounds: { value: 0 } }, details: { species: { value: "Goblin" }, status: {} } },
    items: [SPEAR, SHIELD, JERKIN] });
  const living = actor({ id: "aL", name: "Goblin", system: { status: { wounds: { value: 7 } }, details: { species: { value: "Goblin" } } }, items: [SPEAR] });
  const bear = actor({ id: "aB", name: "Bear", items: [{ name: "Weapon", type: "trait" }, { name: "Bite", type: "trait" }, { name: "Bestial", type: "trait" }] });
  const orc = actor({ id: "aO", name: "Orc", system: { status: { wounds: { value: 0 } }, details: { species: { value: "Orc" }, status: {} } },
    items: [{ name: "Weapon", type: "trait" }, { name: "Armour", type: "trait" }] });
  const bandit = actor({ id: "aD", name: "Human", system: { status: { wounds: { value: 0 } }, details: { species: { value: "Human" }, status: { value: "Brass 2" } } }, items: [] });
  const rich = actor({ id: "aR", name: "Merchant", system: { status: { wounds: { value: 0 } }, details: { species: { value: "Human" }, status: { value: "Silver 3" } } },
    items: [{ ...MONEY[1], id: "mm", system: { coinValue: { value: 12 }, quantity: { value: 4 } } }] });
  const book = actor({ id: "aK", name: "Cultist", flags: { world: { adventure: "night-of-blood" } }, system: { status: { wounds: { value: 0 } }, details: { status: { value: "Brass 1" } } }, items: [SPEAR] });
  const named = actor({ id: "aN", name: "Grunni", prototypeToken: { texture: { src: "modules/wfrp4e-eis/tokens/grunni.webp" } }, items: [SPEAR] });
  const pc = actor({ id: "aP", name: "Miri Starling", type: "character", items: [SPEAR] });
  const hire = actor({ id: "aH", name: "Else Porter", folder: { name: "Hirelings" }, items: [SPEAR] });
  const pile = new Set();
  const scene = { name: "The Ditch", tokens: new Coll(
    token("t1", "Goblin 2", goblin), token("t2", "Goblin 3", living), token("t3", "Bear", bear), token("t4", "Bandit 1", bandit),
    token("t5", "Merchant", rich), token("t6", "Cultist 1", book), token("t7", "Dwarf", named), token("t8", "Miri", pc), token("t9", "Porter", hire),
    token("t10", "Twin", bandit), token("t11", "Twin", bandit), token("t12", "Orc 1", orc)) };
  const packs = Object.assign([pack("wfrp4e-core.items", ENTRIES), pack("wfrp4e-core.money", MONEY)], { get(id) { return this.find((p) => p.collection === id); } });
  globalThis.game = { world: { id: "malus" }, actors: new Coll(goblin, living, bear, orc, bandit, rich, book, named, pc, hire), packs, items: new Coll(),
    modules: { get: () => ({ title: "WFRP4e - Core Rulebook" }) }, i18n: { localize: (s) => s }, wfrp4e: { config: {} },
    itempiles: piles ? { API: { isValidItemPile: (t) => pile.has(t.id), turnTokensIntoItemPiles: async (list, o) => { for (const t of list) { pile.add(t.id); t.pileOpts = o; } } } } : undefined };
  const rolled = [];
  const W = { scene, goblin, bear, orc, bandit, rich, book, named, pile, rolled, bridge: [] };
  W.ctx = (dice = [], more = {}) => {
    const q = [...dice];
    return {
      sandbox: true, scene, rows: ROWS,
      pictures: { named: [{ actor: "Grunni", module: "wfrp4e-eis", token: "modules/wfrp4e-eis/tokens/grunni.webp" }] },
      roll: async (f) => { rolled.push(f); if (!q.length) throw new Error(`no die left for ${f}`); return q.shift(); },
      bridgeJSON: async (p) => { W.bridge.push(p); return more.bridge?.(p) ?? { packs: [] }; },
      isHireling: (x) => x?.folder?.name === "Hirelings",
      ...more,
    };
  };
  return W;
}
const flawsOn = (a, name) => a.items.getName(name).system.flaws.value.map((f) => f.name);

test("a fallen goblin: sound, one Flaw, two Flaws; the Flaws written into the item; the row named; a pile", async () => {
  const W = world();
  const out = await L.action({ from: "Goblin 2" }, W.ctx([20, 60, 55, 95, 10, 30, 75]));
  assert.match(out, /^Goblin 2 \(greenskins: species Goblin\): /);
  assert.match(out, /Spear, sound \(rolled 20\)/);
  assert.match(out, /Shield, Shoddy \(crude, scavenged, chipped; rolled 60, 55\)/);
  assert.match(out, /Leather Jerkin, Unreliable and Ugly \(crude, scavenged, chipped; rolled 95, 10, 30, 75\)/);
  assert.match(out, /No purse: greenskins carry none/);
  assert.match(out, /The body is a pile now/);
  assert.deepEqual(flawsOn(W.goblin, "Spear"), []);
  assert.deepEqual(flawsOn(W.goblin, "Shield"), ["undamaging", "shoddy"], "the weapon's own Flaw stays, the book Flaw is added");
  assert.deepEqual(flawsOn(W.goblin, "Leather Jerkin"), ["unreliable", "ugly"]);
  assert.equal(W.goblin.items.getName("Shield").flags.world.malusLoot.row, "greenskin");
  assert.ok(W.pile.has("t1"));
  assert.equal(W.scene.tokens.get("t1").pileOpts.pileSettings.deleteWhenEmpty, false, "a pile is never deleted when emptied");
  // once: a second search rolls nothing and answers what was found
  W.rolled.length = 0;
  const again = await L.action({ from: "Goblin 2" }, W.ctx([]));
  assert.equal(W.rolled.length, 0);
  assert.match(again, /searched before/);
  assert.match(again, /Shield, Shoddy/);
  assert.match(again, /The body is a pile already/);
  assert.deepEqual(flawsOn(W.goblin, "Shield"), ["undamaging", "shoddy"], "no second Flaw");
});

test("refused: a living token, a PC, a hireling, no such token, two of one name", async () => {
  const W = world();
  assert.match(await L.action({ from: "Goblin 3" }, W.ctx()), /refused, still standing/);
  assert.match(await L.action({ from: "Miri" }, W.ctx()), /refused, a player's character/);
  assert.match(await L.action({ from: "Porter" }, W.ctx()), /refused, a hireling/);
  assert.match(await L.action({ from: "Nobody" }, W.ctx()), /no token of that name/);
  assert.match(await L.action({ from: "Twin" }, W.ctx()), /2 tokens are called that/);
  assert.match(await L.action({}, W.ctx()), /loot needs from/);
  assert.match(await L.action({ from: ["Goblin 2", "Bear"], carried: ["Spear"] }, W.ctx()), /one body at a time/);
  assert.equal(W.rolled.length, 0);
});

test("a Weapon trait and no weapon: nothing rolled until carried: names it; a made-up name refused; a beast carried nothing", async () => {
  const W = world();
  const first = await L.action({ from: "Orc 1", pile: false }, W.ctx());
  assert.match(first, /carried no weapon or armour/);
  assert.match(first, /Not rolled: the Weapon trait and no weapon item/);
  assert.equal(W.rolled.length, 0);
  assert.match(await L.action({ from: "Orc 1", carried: ["Vorpal Blade"] }, W.ctx()), /refused, "Vorpal Blade" is no weapon or armour/);
  assert.match(await L.action({ from: "Orc 1", carried: ["Rope"] }, W.ctx()), /refused, "Rope" is no weapon or armour/);
  assert.equal(W.orc.items.filter((i) => i.type === "weapon").length, 0, "nothing added by a refused call");
  const out = await L.action({ from: "Orc 1", carried: ["Spear"], pile: false }, W.ctx([50, 60]));
  assert.match(out, /Spear, Shoddy \(crude, scavenged, chipped; rolled 50, 60\)/);
  assert.equal(W.orc.items.getName("Spear").type, "weapon");
  // a beast (the Bestial trait): claws and teeth are the creature, nothing to name
  const bear = await L.action({ from: "Bear", pile: false }, W.ctx());
  assert.match(bear, /^Bear \(ordinary: [^)]*\): carried nothing: claws and teeth are the creature\./);
  assert.doesNotMatch(bear, /Not rolled/);
  assert.match(await L.action({ from: "Bear", check: true }, W.ctx()), /It carried nothing: claws and teeth are the creature\./);
  assert.equal(W.rolled.length, 2);
});

test("damage: adds the DM's points, kept and named as the book names it", async () => {
  const W = world();
  W.goblin.items.getName("Spear").system.damageToItem.value = 1;
  assert.match(await L.action({ from: "Goblin 2", damage: { Shield: 1, "Leather Jerkin": 1 } }, W.ctx()), /is armour: say where/);
  assert.match(await L.action({ from: "Goblin 2", damage: { Spear: { body: 1 } } }, W.ctx()), /is no armour/);
  const out = await L.action({ from: "Goblin 2", damage: { Spear: 3, "Leather Jerkin": { body: 1 } }, pile: false }, W.ctx([10, 10, 10]));
  assert.match(out, /Spear, sound \(rolled 10\); 4 Damage lost in the fight \(Core p\. 296\): it counts as an Improvised Weapon/);
  assert.match(out, /Leather Jerkin, sound \(rolled 10\); 1 AP lost at the body in the fight: useless there/);
  assert.match(await L.action({ from: "Goblin 2", damage: { Spear: 1 } }, W.ctx()), /searched already/);
  // a piece carried: names takes damage: in the same call, once it is on the body
  assert.match(await L.action({ from: "Orc 1", carried: ["Leather Jerkin"], damage: { "Leather Jerkin": 1 } }, W.ctx()), /is armour: say where/);
  assert.equal(W.orc.items.filter((i) => i.type === "armour").length, 0, "nothing added by a refused call");
  const orc = await L.action({ from: "Orc 1", carried: ["Spear", "Leather Jerkin"], damage: { Spear: 2, "Leather Jerkin": { body: 1 } }, pile: false }, W.ctx([10, 10]));
  assert.match(orc, /Spear, sound \(rolled 10\); 2 Damage lost in the fight/);
  assert.match(orc, /Leather Jerkin, sound \(rolled 10\); 1 AP lost at the body in the fight: useless there/);
  assert.equal(W.orc.items.getName("Spear").system.damageToItem.value, 2);
});

test("owner: chaos with god: nurgle: the Chaos odds and rust words, never Bulky", async () => {
  const W = world();
  const out = await L.action({ from: "Goblin 2", owner: "chaos", god: "nurgle", pile: false }, W.ctx([46, 95, 86, 99, 40, 30]));
  assert.match(out, /\(Chaos followers: owner: on the call\)/);
  assert.match(out, /Spear, Ugly \(rusted, rotten; rolled 46, 95\)/);
  assert.match(out, /Shield, Ugly and Unreliable \(rusted, rotten; rolled 86, 99, 40\)/);
  for (const i of W.goblin.items) assert.ok(!(i.system.flaws?.value ?? []).some((f) => f.name === "bulky"));
});

test("a second search names the row the first one rolled on, not the one the sheet would pick now", async () => {
  const W = world();
  await L.action({ from: "Goblin 2", owner: "chaos", god: "nurgle", pile: false }, W.ctx([46, 95, 86, 99, 40, 30]));
  const again = await L.action({ from: "Goblin 2", pile: false }, W.ctx([]));
  assert.match(again, /\(Chaos followers: owner: on the call\), searched before/);
  assert.doesNotMatch(again, /greenskins/);
});

test("never rolled: a book adventure's sheet, a named book NPC, a book card, a piece with an Item Quality, asis", async () => {
  const W = world();
  const book = await L.action({ from: "Cultist 1", pile: false }, W.ctx());
  assert.match(book, /Cultist 1 \(a book adventure's sheet \(night-of-blood\)\): Spear, as written/);
  assert.match(book, /No purse: a book adventure's sheet \(night-of-blood\), and its sheet lists none/);
  const named = await L.action({ from: "Dwarf", pile: false }, W.ctx());
  assert.match(named, /\(a named book NPC \(wfrp4e-eis\)\): Spear, as written/);
  W.goblin.items.getName("Spear").system.qualities.value.push({ name: "fine" });
  W.scene.tokens.get("t1").flags.world = { malusLook: { card: "gob-boss" } };
  const card = await L.action({ from: "Goblin 2", pile: false }, W.ctx([], { bridge: (p) => (p.startsWith("/quirks") ? { exists: true, source: "Tribes and Tribulations p. 41", improvised: false } : { packs: [] }) }));
  assert.match(card, /a book NPC's card \(gob-boss: Tribes and Tribulations p\. 41\)/);
  assert.equal(W.rolled.length, 0);
  const W2 = world();
  W2.goblin.items.getName("Spear").system.qualities.value.push({ name: "fine" });
  const fine = await L.action({ from: "Goblin 2", pile: false }, W2.ctx([20, 20]));
  assert.match(fine, /Spear, as written \(Fine on the sheet\)/);
  assert.equal(W2.rolled.length, 2, "the other two pieces are rolled");
  const W3 = world();
  assert.match(await L.action({ from: "Goblin 2", asis: true, pile: false }, W3.ctx()), /\(asis: as written\): Spear, as written/);
  assert.equal(W3.rolled.length, 0);
});

test("a module adventure's own sheet is found by its compendium source and the loaded packs", async () => {
  const W = world();
  W.goblin._stats = { compendiumSource: "Compendium.wfrp4e-eis.actors.Actor.abc" };
  const out = await L.action({ from: "Goblin 2", pile: false }, W.ctx([], { bridge: () => ({ packs: [{ slug: "enemy-in-shadows", title: "Enemy in Shadows", kind: "module", module: "wfrp4e-eis" }] }) }));
  assert.match(out, /a book adventure's sheet \(Enemy in Shadows\)/);
  assert.ok(W.bridge.includes("/adventures?mode=campaign"));
});

test("tainted: the DM's word, a flag no player sees, the reminder", async () => {
  const W = world();
  assert.match(await L.action({ from: "Goblin 2", tainted: ["Amulet"] }, W.ctx()), /nothing called "Amulet"/);
  const out = await L.action({ from: "Goblin 2", tainted: ["Spear"], pile: false }, W.ctx([1, 1, 1]));
  assert.match(out, /Tainted by your word: Spear; touching it is a Minor exposure \(Core p\. 182\)/);
  assert.equal(W.goblin.items.getName("Spear").flags.world.malusLoot.tainted, true);
  assert.deepEqual(W.goblin.items.getName("Spear").flags.world.malusLoot.flaws, [], "the roll is kept beside it");
});

test("the purse: Brass by dice as pennies, money on the sheet kept, coin: given, coin: false, once", async () => {
  const W = world();
  const out = await L.action({ from: "Bandit 1", pile: false }, W.ctx([14]));
  assert.match(out, /\(ordinary: Status Brass 2\)/);
  assert.match(out, /Purse: 14 brass pennies \(Brass 2\)\./);
  assert.deepEqual(W.rolled, ["4d10"]);
  const pennies = W.bandit.items.find((i) => i.type === "money");
  assert.equal(pennies.name, "Brass Penny");
  assert.equal(pennies.system.quantity.value, 14);
  W.rolled.length = 0;
  assert.match(await L.action({ from: "Bandit 1", pile: false }, W.ctx()), /Purse: 14 brass pennies/);
  assert.equal(W.rolled.length, 0, "the purse is settled once");
  assert.match(await L.action({ from: "Merchant", pile: false }, W.ctx()), /Purse: 4\/- on the sheet, as written/);
  const W2 = world();
  assert.match(await L.action({ from: "Bandit 1", coin: "8ss 4bp", pile: false }, W2.ctx()), /Purse by your word: 8 silver shillings and 4 brass pennies/);
  assert.deepEqual([...W2.bandit.items].filter((i) => i.type === "money").map((i) => [i.name, i.system.quantity.value]), [["Silver Shilling", 8], ["Brass Penny", 4]]);
  const W3 = world();
  assert.match(await L.action({ from: "Bandit 1", coin: false, pile: false }, W3.ctx()), /No purse rolled \(coin: false\)/);
  assert.equal(W3.rolled.length, 0);
  assert.match(await L.action({ from: "Bandit 1", coin: "lots" }, world().ctx()), /reads as no money/);
});

test("check: says what would happen, rolls and changes nothing", async () => {
  const W = world();
  const out = await L.action({ from: "Goblin 2", check: true }, W.ctx());
  assert.match(out, /a check \(nothing rolled, nothing changed\): row greenskins \(species Goblin\)\. Would roll: Spear, Shield, Leather Jerkin/);
  assert.match((await L.action({ from: "Bandit 1", check: true }, W.ctx())), /Purse: would roll 4d10 bp \(Brass 2\)/);
  assert.equal(W.rolled.length, 0);
  assert.equal(W.pile.size, 0);
  assert.ok(!W.goblin.items.some((i) => i.flags.world));
});

test("no Item Piles: the answer says so and nothing breaks", async () => {
  const W = world({ piles: false });
  assert.match(await L.action({ from: "Goblin 2" }, W.ctx([1, 1, 1])), /No pile: Item Piles is not running/);
});
