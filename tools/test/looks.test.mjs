// Tests for token looks (token art for known characters, Build 1, 2026-11-20; brief
// project-files/briefs/token-art-known.md): the look engine (malus-narrator/looks-engine.js) on made-up cards and
// tokens, the module's meet, disguise and sweep (looks.js) on a mocked Foundry, and the real picture list
// (dm-kit/foundry/token-pictures.json). Run anywhere with Node 18+:  node --test tools/test/*.test.mjs
// The real check is the PC step (dm-kit/build-test/token-looks/).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MOD = path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator");
const E = await import(pathToFileURL(path.join(MOD, "looks-engine.js")).href);
const clone = (o) => (o == null ? o : JSON.parse(JSON.stringify(o)));

const LIST = {
  unknown: "unknown", generic: ["^icons/", "mystery-man"],
  pictures: [
    { key: "unknown", token: "t/unknown.webp" },
    { key: "human", token: "t/human.webp", species: "human", plain: true },
    { key: "villager", token: "t/villager.webp", portrait: "t/popout/villager.webp", trades: ["villager", "peasant"], species: "human", plain: true },
    { key: "townswoman", token: "t/townswoman.webp", trades: ["townswoman"], species: "human", sex: "female", plain: true },
    { key: "innkeeper", token: "t/innkeeper.webp", portrait: "t/popout/innkeeper.webp", trades: ["innkeeper", "landlord"], species: "human" },
    { key: "pedlar", token: "t/pedlar.webp", trades: ["pedlar", "peddler"], species: "human" },
    { key: "smith-a", token: "t/smith-a.webp", trades: ["smith", "blacksmith"], species: "human" },
    { key: "smith-b", token: "t/smith-b.webp", trades: ["smith", "blacksmith"], species: "human" },
    { key: "cultist", token: "t/cultist.webp", trades: ["cultist"], species: "human" },
    { key: "merchant", token: "t/merchant.webp", trades: ["merchant"], species: "human" },
    { key: "dwarf", token: "t/dwarf.webp", species: "dwarf", plain: true },
    { key: "watchman", token: "t/watchman.webp", trades: ["watchman", "guard"], species: "human" },
    { key: "hood", token: "t/hood.webp", trades: ["outlaw", "bandit"], species: "human", masked: true },
    { key: "mask-man", token: "t/mask-man.webp", trades: ["thief"], species: "human", sex: "male", masked: true },
  ],
  // named book people (Build 2): matched by the actor's name and the picture it wears
  named: [
    { actor: "Josef Quartjin", module: "m-eis", token: "m/eis/josef.webp" },
    { actor: "Arwin (Guard)", module: "m-eis", token: "m/eis/guards3.webp", seen_as: "Guard" },
    { actor: "Gorfang, Chief Of The Red Fangs", module: "m-tribes", token: "m/tribes/gorfang.webp", seen_as: "Orc", like: "t/orc.webp" },
    { actor: "The Oblast Beast", module: "m-zoo", token: "m/zoo/chimera.webp", seen_as: "Chimera" },
  ],
};
const SIL = "systems/wfrp4e/tokens/unknown.png";
const masked = (img) => L.byPath.get(img)?.masked === true;
const L = E.index(LIST);
const card = (slug, o = {}) => ({ slug, name: o.name ?? slug, aliases: [], met: false, seen_as: "", seen_token: "", token: "", actor: "", ...o });
const human = (o = {}) => ({ id: o.id ?? "t1", name: "Human", img: "t/human.webp", displayName: 0, isPC: false, actorId: "aHuman", actorName: "Human",
  actorLink: false, protoImg: "t/human.webp", species: "Human", sex: null, flag: null, ...o });

// ---------- the engine ----------
test("a stranger gets its description and plain picture", () => {
  const l = E.tokenLook(human({ flag: { card: "rolf", as: "Hooded man" } }), card("rolf", { name: "Rolf Brandt" }), L);
  assert.equal(l.state, "stranger");
  assert.equal(l.name, "Hooded man");
  assert.equal(l.img, "t/human.webp");              // the Core Human's own picture is a plain one
  assert.equal(l.displayName, E.HOVER);
});

test("a stranger's name is never the real one: seen_as, else 'Stranger'", () => {
  assert.equal(E.tokenLook(human({ name: "Rolf Brandt", flag: { card: "rolf" } }), card("rolf", { name: "Rolf Brandt", seen_as: "Tall man" }), L).name, "Tall man");
  assert.equal(E.tokenLook(human({ name: "Rolf Brandt", flag: { card: "rolf" } }), card("rolf", { name: "Rolf Brandt" }), L).name, "Stranger");
});

test("an actor whose own picture is a silhouette (the real Core Human) gives a stranger a plain picture, by the words' sex", () => {
  const sil = (o) => human({ img: "systems/wfrp4e/tokens/unknown.png", protoImg: "systems/wfrp4e/tokens/unknown.png", sex: "Varies", ...o });
  const L2 = E.index({ ...LIST, generic: ["^icons/", "mystery-man", "^systems/wfrp4e/"],
    pictures: [...LIST.pictures, { key: "labourer", token: "t/labourer.webp", trades: ["labourer"], species: "human", sex: "male", plain: true }] });
  for (const id of ["a", "b", "c", "d", "e", "f"]) {
    const man = E.tokenLook(sil({ id, flag: { as: "Hooded man" } }), null, L2);
    assert.ok(!["systems/wfrp4e/tokens/unknown.png", "t/unknown.webp", "t/townswoman.webp"].includes(man.img), man.img);
    assert.equal(L2.byPath.get(man.img)?.plain, true);
    const woman = E.tokenLook(sil({ id, flag: { as: "Old woman" } }), null, L2);
    assert.ok(!["systems/wfrp4e/tokens/unknown.png", "t/unknown.webp", "t/labourer.webp"].includes(woman.img), woman.img);
  }
  const hid = E.tokenLook(sil({ flag: { as: "Cloaked figure", face: "hidden" } }), null, L2).img;
  assert.equal(L2.byPath.get(hid)?.masked, true, hid);
});

test("a card not loaded yet: the stranger wears the same picture as with the card (seeded by the tied card)", () => {
  const sil = (o) => human({ img: "systems/wfrp4e/tokens/unknown.png", protoImg: "systems/wfrp4e/tokens/unknown.png", sex: "Varies", ...o });
  const L2 = E.index({ ...LIST, generic: ["^icons/", "mystery-man", "^systems/wfrp4e/"] });
  for (const slug of ["smith", "anna", "zz-looks-test-smith", "b", "c"]) {
    const tok = sil({ id: `id-${slug}`, flag: { card: slug, as: "Smith" } });
    assert.equal(E.tokenLook(tok, null, L2).img, E.tokenLook(tok, card(slug, { seen_as: "Smith" }), L2).img, slug);
  }
});

test("a player's own picture is never picked for an NPC while another fits", () => {
  const pc = { id: "pc", name: "Gundrik", img: "t/smith-a.webp", isPC: true };
  const cs = { a: card("a", { met: true, seen_as: "the smith" }), b: card("b", { met: true, seen_as: "the smith" }) };
  const toks = [pc, human({ id: "ta", flag: { card: "a" } }), human({ id: "tb", flag: { card: "b" } })];
  const imgs = E.planScene(toks, cs, L).rows.map((r) => r.look.img);
  assert.ok(!imgs.includes("t/smith-a.webp"), imgs.join());
  const far = E.planScene([human({ id: "ta", flag: { card: "a" } })], cs, L, { shun: new Set(["t/smith-a.webp", "t/smith-b.webp"]) });
  assert.equal(L.byPath.get(far.rows[0].look.img)?.plain, true, "both smiths are players' pictures: a plain one instead");
});

test("a hidden face gets a masked picture, never a question mark (Dustin, 2026-11-21)", () => {
  const a = E.tokenLook(human({ flag: { card: "rolf", as: "Hooded man", face: "hidden" } }), card("rolf"), L);
  assert.ok(masked(a.img), a.img);
  const b = E.tokenLook(human({ flag: { card: "rolf" } }), card("rolf", { seen_token: "unknown" }), L);
  assert.ok(masked(b.img), b.img);
  assert.deepEqual(b.bad, [], "\"unknown\" means a hidden face, not a missing picture");
  const w = E.tokenLook(human({ flag: { card: "anna", as: "Hooded woman", face: "hidden" } }), card("anna"), L);
  assert.equal(w.img, "t/hood.webp", "a woman never gets the masked man");
  // a dwarf has no masked picture: a plain dwarf one, still no question mark
  assert.equal(E.tokenLook(human({ species: "Dwarf", flag: { card: "d", face: "hidden" } }), card("d"), L).img, "t/dwarf.webp");
});

test("no question mark at all: the list's silhouette is dropped, a silhouette path resolves to nothing, a known person never wears one", () => {
  assert.equal(L.byKey.get("unknown"), undefined);
  assert.equal(E.resolve(L, "unknown"), null);
  assert.equal(E.resolve(L, SIL), null);
  assert.equal(E.resolve(L, "icons/svg/mystery-man.svg"), null);
  const k = E.tokenLook(human({ flag: { card: "m" } }), card("m", { met: true, token: SIL, seen_as: "Smith" }), L);
  assert.ok(!E.isBlank(L, k.img) && k.img, k.img);
  const u = E.tokenLook(human({ flag: { card: "m" } }), card("m", { met: true, token: "unknown" }), L);
  assert.ok(!E.isBlank(L, u.img) && u.img, u.img);
});

test("a uniform the eye can tell: seen_token or the cast picture", () => {
  assert.equal(E.tokenLook(human({ flag: { card: "w" } }), card("w", { seen_token: "watchman" }), L).img, "t/watchman.webp");
  assert.equal(E.tokenLook(human({ flag: { as: "Guard", picture: "watchman" } }), null, L).img, "t/watchman.webp");
});

test("met: true gives the card's name and token:", () => {
  const l = E.tokenLook(human({ flag: { card: "wilma", as: "Pedlar woman" } }), card("wilma", { name: "Wilma Rook", met: true, token: "pedlar" }), L);
  assert.deepEqual([l.state, l.name, l.img, l.how], ["known", "Wilma Rook", "t/pedlar.webp", "given"]);
});

test("a card with no token: gets the same pick every time, never the picture it wore as a stranger", () => {
  const c = card("udo-brenner", { name: "Udo Brenner", met: true, seen_as: "Smith" });
  const a = E.tokenLook(human({ flag: { card: "udo-brenner" } }), c, L);
  for (let i = 0; i < 5; i++) assert.equal(E.tokenLook(human({ id: `x${i}`, flag: { card: "udo-brenner" } }), c, L).img, a.img);
  assert.ok(["t/smith-a.webp", "t/smith-b.webp"].includes(a.img));
  // a plain villager by sight: the known pick avoids the picture worn as a stranger
  const v = card("vera", { name: "Vera", met: true, seen_as: "villager", seen_token: "villager" });
  assert.notEqual(E.tokenLook(human({ flag: { card: "vera" } }), v, L).img, "t/villager.webp");
});

test("role: cult agent never yields the cultist picture", () => {
  const c = { ...card("hans", { name: "Hans", met: true, seen_as: "Merchant" }), role: "cult agent" };
  const l = E.tokenLook(human({ flag: { card: "hans" } }), c, L);
  assert.equal(l.img, "t/merchant.webp");
  const c2 = { ...card("ivo", { name: "Ivo", met: true }), role: "cultist" };
  assert.notEqual(E.tokenLook(human({ flag: { card: "ivo" } }), c2, L).img, "t/cultist.webp");
});

test("a book person's own art is used when known and never when a stranger", () => {
  const book = { id: "b1", name: "Josef", img: "modules/book/tokens/josef.webp", isPC: false, actorId: "aJosef", actorName: "Josef",
    actorLink: false, protoImg: "modules/book/tokens/josef.webp", species: "Human", flag: { card: "josef" } };
  const s = E.tokenLook(book, card("josef", { name: "Josef", seen_as: "Fat merchant" }), L);
  assert.equal(s.name, "Fat merchant");
  assert.notEqual(s.img, "modules/book/tokens/josef.webp");
  assert.ok(L.byPath.get(s.img)?.plain, "a plain picture for the species");
  const k = E.tokenLook(book, card("josef", { name: "Josef", met: true, seen_as: "Fat merchant" }), L);
  assert.deepEqual([k.name, k.img, k.how], ["Josef", "modules/book/tokens/josef.webp", "own"]);
});

test("two known smiths on one map get different pictures when two fit", () => {
  const cards = new Map([["anna-s", card("anna-s", { name: "Anna", met: true, seen_as: "Smith" })], ["bert-s", card("bert-s", { name: "Bert", met: true, seen_as: "Smith" })]]);
  const p = E.planScene([human({ id: "a", flag: { card: "anna-s" } }), human({ id: "b", flag: { card: "bert-s" } })], cards, L);
  const imgs = p.rows.map((r) => r.look.img);
  assert.equal(new Set(imgs).size, 2);
  assert.ok(imgs.every((x) => /smith/.test(x)));
});

test("a known person's pick avoids a PC's picture on the map when another fits", () => {
  const cards = new Map([["anna-s", card("anna-s", { name: "Anna", met: true, seen_as: "Smith" })]]);
  const alone = E.planScene([human({ id: "a", flag: { card: "anna-s" } })], cards, L).rows[0].look.img;
  const pc = { id: "pc", name: "Gundrik", img: alone, isPC: true };
  const withPc = E.planScene([pc, human({ id: "a", flag: { card: "anna-s" } })], cards, L).rows;
  assert.equal(withPc.length, 1, "the PC's token is not in the plan");
  assert.notEqual(withPc[0].look.img, alone);
});

test("disguise: a met person in disguise shows the description; meet (no disguise) shows them again", () => {
  const c = card("wilma", { name: "Wilma Rook", met: true, token: "pedlar" });
  const d = E.tokenLook(human({ flag: { card: "wilma", disguise: { as: "Pilgrim", face: "hidden" } } }), c, L);
  assert.deepEqual([d.state, d.name], ["stranger", "Pilgrim"]);
  assert.ok(masked(d.img), d.img);
  const m = E.tokenLook(human({ flag: { card: "wilma", known: true, disguise: null } }), c, L);
  assert.deepEqual([m.state, m.name], ["known", "Wilma Rook"]);
});

test("a false name: the card's name changes and the look follows; the old name is nowhere", () => {
  const tok = human({ flag: { card: "rolf", known: true, name: "Hans", seen: { name: "Hans", token: "" } } });
  assert.equal(E.tokenLook(tok, card("rolf", { name: "Hans", met: true }), L).name, "Hans");
  const after = E.tokenLook(tok, card("rolf", { name: "Rolf Brandt", met: true }), L);
  assert.equal(after.name, "Rolf Brandt");
  assert.ok(!JSON.stringify(after).includes("Hans"));
});

test("meet's name wins until the card changes after it", () => {
  const tok = human({ flag: { card: "rolf", known: true, name: "Rolf Brandt", seen: { name: "Hans", token: "" } } });
  assert.equal(E.tokenLook(tok, card("rolf", { name: "Hans", met: true }), L).name, "Rolf Brandt");
  assert.equal(E.tokenLook(tok, card("rolf", { name: "Rolf the Fence", met: true }), L).name, "Rolf the Fence");
});

test("meet's picture wins until the card's token: changes after it", () => {
  const tok = human({ flag: { card: "m", known: true, shown: "innkeeper", seen: { name: "M", token: "" } } });
  assert.equal(E.tokenLook(tok, card("m", { name: "M", met: true }), L).img, "t/innkeeper.webp");
  assert.equal(E.tokenLook(tok, card("m", { name: "M", met: true, token: "merchant" }), L).img, "t/merchant.webp");
});

test("meet, then a card still at met: false: the token stays known", () => {
  const l = E.tokenLook(human({ flag: { card: "rolf", known: true } }), card("rolf", { name: "Rolf", met: false }), L);
  assert.equal(l.state, "known");
  assert.equal(E.tokenLook(human({ flag: { card: "rolf", known: false } }), card("rolf", { name: "Rolf", met: false }), L).state, "stranger");
});

test("a PC's token passed in comes back unchanged, whatever its name", () => {
  const pc = { id: "p", name: "Rolf Brandt", img: "pc.webp", isPC: true, flag: { card: "rolf" } };
  assert.equal(E.tokenLook(pc, card("rolf", { met: true }), L), null);
  assert.equal(E.tieFor(pc, new Map([["rolf", card("rolf", { name: "Rolf Brandt" })]]), { auto: true }), null);
  assert.equal(E.planScene([pc], new Map([["rolf", card("rolf", { name: "Rolf Brandt" })]]), L, { auto: true }).rows.length, 0);
});

test("ties: own actor, a token named as a card, two cards that fit (nothing guessed)", () => {
  const cards = new Map([["marta", card("marta", { name: "Marta Holz", actor: "Marta Holz", aliases: ["Marta"] })], ["udo", card("udo", { name: "Udo" })]]);
  const own = human({ actorName: "Marta Holz", actorLink: true, name: "Marta Holz" });
  assert.deepEqual(E.tieFor(own, cards, { auto: true }), { slug: "marta", how: "actor" });
  assert.equal(E.tieFor(own, cards, { auto: false }), null, "no auto-tie before the sweep");
  assert.deepEqual(E.tieFor(human({ name: "udo" }), cards, { auto: true }), { slug: "udo", how: "name" });
  assert.deepEqual(E.tieFor(human({ name: "Marta" }), cards, { auto: true, aliases: true }), { slug: "marta", how: "alias" });
  assert.equal(E.tieFor(human({ name: "Marta" }), cards, { auto: true, aliases: false }), null);
  const two = new Map([["a", card("a", { name: "Greta" })], ["b", card("b", { name: "Greta" })]]);
  assert.equal(E.tieFor(human({ name: "Greta" }), two, { auto: true }).how, "ambiguous");
  assert.equal(E.tieFor(human({ name: "Bandit 2" }), cards, { auto: true }), null, "a nameless foe stays plain");
  assert.equal(E.tieFor(human({ name: "Udo", flag: { untied: true } }), cards, { auto: true }), null);
  // several unlinked tokens of one actor are not "its own actor"
  assert.equal(E.tieFor(human({ actorName: "Marta Holz", name: "x" }), cards, { auto: true, actorCount: 3 }), null);
});

test("a plan writes the tie and the old look once, and nothing when nothing differs", () => {
  const cards = new Map([["marta", card("marta", { name: "Marta Holz", actor: "Marta Holz", met: true, token: "innkeeper" })]]);
  const t = human({ actorName: "Marta Holz", actorLink: true, name: "Marta Holz" });
  const r = E.planScene([t], cards, L, { auto: true }).rows[0];
  assert.equal(r.change.img, "t/innkeeper.webp");
  assert.deepEqual(r.change.flag, { card: "marta", auto: true, was: { name: "Marta Holz", img: "t/human.webp", displayName: 0 } });
  const dressed = { ...t, img: "t/innkeeper.webp", displayName: E.HOVER, flag: { card: "marta", auto: true, was: r.change.flag.was } };
  assert.equal(E.planScene([dressed], cards, L, { auto: true }).rows[0].change, null);
});

test("species and sex: a dwarf gets a dwarf picture, a woman a woman's", () => {
  const d = E.tokenLook(human({ species: "Dwarf", protoImg: "modules/x/own-dwarf.webp", flag: { card: "d" } }), card("d", { seen_as: "Dwarf" }), L);
  assert.equal(d.img, "t/dwarf.webp");
  const w = E.pick(L, { text: "old woman", species: "Human", seed: "x", plainOnly: true });
  assert.ok(!w.sex || w.sex === "female");
  assert.equal(E.sexOfWords("Hooded man"), "male");
  assert.equal(E.sexOfWords("fishwife"), "female");
  assert.equal(E.sexOfWords("Innkeeper"), null);
});

test("the journal picture is the known one, the bigger version when there is one", () => {
  assert.equal(E.cardPicture(card("m", { met: true, token: "innkeeper" }), L).portrait, "t/popout/innkeeper.webp");
  assert.equal(E.cardPicture(card("m", { met: false, token: "innkeeper" }), L), null);
  assert.equal(E.cardPicture(card("m", { met: true, token: "worlds/malus/assets/characters/m.webp" }), L).portrait, "worlds/malus/assets/characters/m.webp");
});

test("faces lists what fits a want", () => {
  const f = E.faces(L, { want: "dwarf smith", species: "Human" });
  assert.ok(f.trade);
  assert.deepEqual(f.keys, ["smith-a", "smith-b"]);
});

// ---------- people nobody has carded: no question marks (Dustin, 2026-11-21) ----------
const sil = (o = {}) => human({ img: SIL, protoImg: SIL, sex: "Varies", actorType: "npc", ...o });

test("a crowd in silhouettes gets plain pictures, each a different one, names and ties untouched", () => {
  // the test list has three plain human pictures: three in a crowd wear three, a fourth wears one of them again
  const toks = [1, 2, 3, 4].map((i) => sil({ id: `c${i}`, name: `Market crowd ${i}` }));
  const rows = E.planScene(toks, new Map(), L).rows;
  assert.equal(rows.length, 4);
  assert.ok(rows.every((r) => r.how === "plain" && r.slug === null && r.change.img && !r.change.name && !r.change.flag && r.change.displayName == null));
  assert.ok(rows.every((r) => L.byPath.get(r.change.img)?.plain), rows.map((r) => r.change.img).join());
  assert.equal(new Set(rows.slice(0, 3).map((r) => r.change.img)).size, 3, "no doubles while another fits");
  assert.deepEqual(rows[0].change.plain, { was: { img: SIL } });
  // once dressed, nothing more to do
  const dressed = toks.map((t, i) => ({ ...t, img: rows[i].change.img }));
  assert.equal(E.planScene(dressed, new Map(), L).rows.length, 0);
});

test("a label that names a trade picks by it; the words' sex counts; a lone stranger cast with as gets one too", () => {
  assert.equal(E.plainLook(sil({ name: "Bandit 2" }), L).img, "t/hood.webp");
  assert.equal(E.plainLook(sil({ name: "Watchman" }), L).img, "t/watchman.webp");
  const man = E.plainLook(sil({ id: "h", name: "Hooded man" }), L);
  assert.ok(man && !E.isBlank(L, man.img) && L.byPath.get(man.img)?.sex !== "female", man?.img);
  const old = E.plainLook(sil({ id: "o", name: "Old woman" }), L);
  assert.ok(old && L.byPath.get(old.img)?.sex !== "male", old?.img);
});

test("a hireling (own linked actor) wears the same picture on every map, by its sex", () => {
  const erm = (id) => sil({ id, name: "Ermenrich Vanweiss", actorId: "aErm", actorName: "Ermenrich Vanweiss", actorLink: true, sex: "Male" });
  const a = E.planScene([erm("t1"), sil({ id: "t0", name: "Crowd" })], new Map(), L).rows.find((r) => r.id === "t1");
  const b = E.planScene([erm("t9")], new Map(), L).rows[0];
  assert.equal(a.change.img, b.change.img);
  assert.equal(a.look.linked, true);
  assert.notEqual(L.byPath.get(a.change.img)?.sex, "female");
});

test("beasts, monsters, PCs and anyone already wearing a real picture are left alone", () => {
  assert.equal(E.plainLook(sil({ name: "Wolf", species: "Wolf", actorType: "creature" }), L), null, "no picture of its kind: left as it is");
  assert.equal(E.plainLook(sil({ species: "", actorType: "creature" }), L), null);
  assert.ok(E.plainLook(sil({ species: "", actorType: "npc" }), L), "an NPC with no species is taken for a human");
  assert.ok(E.plainLook(sil({ species: "Human", actorType: "creature" }), L), "a bestiary Human is a person");
  assert.equal(E.plainLook(sil({ isPC: true }), L), null);
  assert.equal(E.plainLook(human(), L), null);
  assert.ok(E.plainLook(sil({ img: "icons/svg/mystery-man.svg" }), L), "Foundry's mystery man is a silhouette too");
});

// ---------- creatures never wear a person's picture (Dustin, 2026-11-26: "daemons were using a normal human token") ----------
const daemon = (o = {}) => ({ id: o.id ?? "d1", name: "Pink Horror", img: "m/eis/pink-horror.webp", displayName: 0, isPC: false, actorId: "aHorror",
  actorName: "Horror (Night of Blood)", actorLink: false, actorType: "creature", protoImg: "m/eis/pink-horror.webp", species: "Daemon", sex: null, flag: null, ...o });

test("a daemon tied as a stranger keeps its own picture: no plain one, no masked one", () => {
  for (const flag of [{ as: "Daemons" }, { as: "Shape in the smoke", face: "hidden" }, { card: "horror" }]) {
    const l = E.tokenLook(daemon({ flag }), flag.card ? card("horror", { name: "The Horror" }) : null, L);
    assert.equal(l.state, "stranger");
    assert.equal(l.img, "m/eis/pink-horror.webp", JSON.stringify(flag));
  }
  // its silhouette actor (a Zoo creature wearing unknown.png) never gets a person either
  const s = E.tokenLook(daemon({ img: SIL, protoImg: SIL, species: "???", flag: { as: "Thing in the dark" } }), null, L);
  assert.ok(!L.byPath.has(s.img), s.img);
});

test("a known daemon with a card and no token: its own picture, never a picked person", () => {
  const l = E.tokenLook(daemon({ flag: { card: "horror", known: true } }), card("horror", { name: "The Horror", met: true }), L);
  assert.equal(l.state, "known");
  assert.equal(l.img, "m/eis/pink-horror.webp");
  assert.equal(l.how, "own");
  const plan = E.planScene([daemon({ flag: { card: "horror" } })], new Map([["horror", card("horror", { met: true })]]), L);
  assert.ok(plan.rows.every((r) => !r.change?.img || !L.byPath.has(r.change.img)));
});

test("an enemy creature in a silhouette wears its kind's picture, never a person's (2026-12-11: goblins wore question marks)", () => {
  const G = E.index({ ...LIST, kinds: { goblin: "t/goblin.webp" } });
  for (const name of ["Forest Goblin 1", "Goblin archer", "Orc 3"]) {
    const l = E.plainLook(sil({ name, species: name.startsWith("Orc") ? "Orc" : "Goblin", actorType: "creature" }), G);
    assert.equal(l?.img, name.startsWith("Orc") ? "t/orc.webp" : "t/goblin.webp", name);
  }
  // its actor's own real picture comes first
  assert.equal(E.plainLook(sil({ name: "Goblin 1", species: "Goblin", actorType: "creature", protoImg: "m/core/goblin-own.webp" }), G).img, "m/core/goblin-own.webp");
  // and the scene plan dresses it
  const rows = E.planScene([sil({ id: "g1", name: "Forest Goblin 1", species: "Goblin", actorType: "creature" })], new Map(), G).rows;
  assert.equal(rows.length, 1);
  assert.equal(rows[0].change.img, "t/goblin.webp");
});

test("a Core Human cast as a creature (\"Orc\", \"Daemon\") gets its kind's picture or nothing; a cultist or mutant is still a person", () => {
  assert.equal(E.isCreature(sil({ name: "Orc 2" })), true);
  assert.equal(E.plainLook(sil({ name: "Orc 2" }), L).img, "t/orc.webp");
  assert.equal(E.plainLook(sil({ name: "Daemon 1" }), L), null);
  assert.equal(E.plainLook(E.index({ ...LIST, kinds: { daemon: "t/daemon.webp" } }) && sil({ name: "Daemon 1" }), E.index({ ...LIST, kinds: { daemon: "t/daemon.webp" } })).img, "t/daemon.webp");
  for (const name of ["Chaos cultist 2", "Mutant 1", "Torch bearer", "Bandit 3", "Gorse cutter"]) {
    assert.equal(E.isCreature(sil({ name })), false, name);
    assert.ok(L.byPath.has(E.plainLook(sil({ name }), L).img), name);
  }
  // one this sync dressed in a person's picture before the fix gets its kind's picture on the next pass
  const old = E.planScene([sil({ id: "o1", name: "Orc 1", img: "t/villager.webp", plain: true, plainWas: { img: SIL } })], new Map(), L).rows;
  assert.equal(old.length, 1);
  assert.deepEqual(old[0].change, { img: "t/orc.webp" });
  assert.equal(E.isCreature(daemon()), true);
  assert.equal(E.isCreature(human()), false);
});

test("no cards (bridge down): only the silhouettes are dressed, tied tokens are left as they are", () => {
  const tied = sil({ id: "k", name: "Hooded man", flag: { card: "rolf", as: "Hooded man" } });
  const rows = E.planScene([tied, sil({ id: "c", name: "Crowd" })], null, L).rows;
  assert.deepEqual(rows.map((r) => [r.id, r.how]), [["c", "plain"]]);
});

test("a carded stranger and a plain crowd on one map: the crowd keeps off the stranger's picture while another fits", () => {
  const cards = new Map([["v", card("v", { seen_as: "villager", seen_token: "villager" })]]);
  const rows = E.planScene([human({ id: "v1", flag: { card: "v" } }), sil({ id: "c1", name: "Crowd" }), sil({ id: "c2", name: "Crowd" })], cards, L).rows;
  const plain = rows.filter((r) => r.how === "plain").map((r) => r.change.img);
  assert.equal(plain.length, 2);
  assert.ok(!plain.includes("t/villager.webp"), plain.join());
});

test("a card's own person in a silhouette ties to the card even before the sweep, and wears the card's picture (PC step 2026-11-24)", () => {
  // the sandbox inn: Marta's linked token wore the question mark with no tie; the sync gave her a stranger's plain picture
  const cards = new Map([["marta-holz", card("marta-holz", { name: "Marta Holz", met: true, token: "innkeeper", actor: "Marta Holz", seen_as: "Innkeeper" })]]);
  const marta = sil({ id: "m", name: "Marta Holz", actorId: "aMarta", actorName: "Marta Holz", actorLink: true, sex: "Female" });
  const [row] = E.planScene([marta], cards, L).rows;                     // no auto: the space has not been swept
  assert.equal(row.slug, "marta-holz");
  assert.notEqual(row.how, "plain");
  assert.equal(row.change.img, "t/innkeeper.webp");
  assert.equal(row.change.flag.card, "marta-holz");
  // by name too (a token of the Core Human named as the card)
  const [byName] = E.planScene([sil({ id: "n", name: "Marta Holz" })], cards, L).rows;
  assert.equal(byName.slug, "marta-holz");
});

test("a card's own person already given a plain picture (bridge down, or before this fix) ties too; one in a real picture waits for the sweep", () => {
  const cards = new Map([["marta-holz", card("marta-holz", { name: "Marta Holz", met: true, token: "innkeeper", actor: "Marta Holz" })]]);
  const base = { id: "m", name: "Marta Holz", actorId: "aMarta", actorName: "Marta Holz", actorLink: true, sex: "Female" };
  // the bridge was down: she got a plain picture
  const down = E.planScene([sil(base)], null, L).rows;
  assert.deepEqual(down.map((r) => r.how), ["plain"]);
  // the bridge is back: she wears it, flagged as a plain picture of the sync's: tied, the card's picture
  const plainNow = human({ ...base, img: down[0].change.img, protoImg: SIL, plain: true });
  const [row] = E.planScene([plainNow], cards, L).rows;
  assert.equal(row.slug, "marta-holz");
  assert.equal(row.change.img, "t/innkeeper.webp");
  // in a real picture nobody gave her: left as it is until the sweep (as before)
  assert.equal(E.planScene([human({ ...base, img: "t/villager.webp" })], cards, L).rows.length, 0);
  // an uncarded person in a plain picture of the sync's: nothing to do
  assert.equal(E.planScene([human({ id: "c", name: "Crowd", img: "t/villager.webp", plain: true })], cards, L).rows.length, 0);
});

// ---------- named book people (Build 2) ----------
const josef = (o = {}) => ({ id: o.id ?? "j1", name: "Josef Quartjin", img: "m/eis/josef.webp", displayName: 0, isPC: false, actorId: "aJosef",
  actorName: "Josef Quartjin", actorLink: false, protoImg: "m/eis/josef.webp", species: "Human", sex: "Male", actorType: "npc", flag: null, ...o });

test("namedOf: a named book person by the actor's name and the picture it wears; a lookalike world actor or a PC is not", () => {
  assert.equal(E.namedOf(L, josef())?.actor, "Josef Quartjin");
  assert.equal(E.namedOf(L, josef({ protoImg: "t/human.webp" })), null, "same name, another picture: someone the DM made");
  assert.equal(E.namedOf(L, josef({ isPC: true })), null);
  assert.equal(E.namedOf(L, human()), null);
  assert.equal(E.namedName({ actor: "Arwin (Guard)" }), "Arwin");
  assert.ok(E.givesAway({ actor: "Josef Quartjin" }, "Josef"));
  assert.ok(E.givesAway({ actor: "Josef Quartjin" }, "Old Quartjin 2"));
  assert.ok(!E.givesAway({ actor: "Josef Quartjin" }, "Boatman"));
  assert.ok(!E.givesAway({ actor: "Gorfang, Chief Of The Red Fangs" }, "Orc chief"), "the book's title words alone do not");
});

test("a named book person with no card wears a stranger's name and plain picture; the DM's own label stays", () => {
  const rows = E.planScene([josef(), josef({ id: "j2", name: "Boatman" })], new Map(), L).rows;
  const [a, b] = rows;
  assert.deepEqual([a.how, a.change.name, a.look.named], ["named", "Stranger", "Josef Quartjin"]);
  assert.ok(L.byPath.get(a.change.img)?.plain, `a plain picture, not his own: ${a.change.img}`);
  assert.equal(a.change.displayName, E.HOVER);
  assert.deepEqual(a.change.plain, { was: { img: "m/eis/josef.webp", name: "Josef Quartjin", displayName: 0 }, named: "Josef Quartjin" });
  assert.equal(b.change.name, undefined, "the DM's label does not give him away: kept");
  assert.notEqual(a.change.img, b.change.img, "two strangers on one map keep off each other's picture while another fits");
});

test("a named person's book label is what the eye can tell; a creature gets its kind or keeps its picture", () => {
  const arwin = josef({ id: "a1", name: "Arwin (Guard)", actorName: "Arwin (Guard)", img: "m/eis/guards3.webp", protoImg: "m/eis/guards3.webp" });
  const gorfang = josef({ id: "g1", name: "Gorfang, Chief Of The Red Fangs", actorName: "Gorfang, Chief Of The Red Fangs", img: "m/tribes/gorfang.webp",
    protoImg: "m/tribes/gorfang.webp", species: "Orc", actorType: "creature" });
  const beast = josef({ id: "b1", name: "The Oblast Beast", actorName: "The Oblast Beast", img: "m/zoo/chimera.webp", protoImg: "m/zoo/chimera.webp",
    species: "Chimera", actorType: "creature" });
  const by = Object.fromEntries(E.planScene([arwin, gorfang, beast], new Map(), L).rows.map((r) => [r.id, r.change]));
  assert.deepEqual([by.a1.name, by.a1.img], ["Guard", "t/watchman.webp"]);
  assert.deepEqual([by.g1.name, by.g1.img], ["Orc", "t/orc.webp"]);
  assert.equal(by.b1.name, "Chimera");
  assert.equal(by.b1.img, undefined, "a beast keeps its own picture");
});

test("a named person the sync dressed already is left alone, and the row still stands for the DM's line", () => {
  const done = josef({ name: "Stranger", img: "t/villager.webp", plain: true, plainNamed: "Josef Quartjin", plainWas: { img: "m/eis/josef.webp", name: "Josef Quartjin" } });
  const [row] = E.planScene([done], new Map(), L).rows;
  assert.deepEqual([row.how, row.change, row.look.named], ["named", null, "Josef Quartjin"]);
  // an older plain row (no plainNamed: a silhouette the no-question-mark sync dressed) is dressed as a named person now
  const [old] = E.planScene([josef({ plain: true })], new Map(), L).rows;
  assert.equal(old.change.name, "Stranger");
});

test("a named person with a card ties to it before any sweep: the card's stranger look, then the known look with their own art", () => {
  const unmet = new Map([["josef", card("josef", { name: "Josef Quartjin", actor: "Josef Quartjin", seen_as: "Boatman" })]]);
  const [row] = E.planScene([josef()], unmet, L).rows;
  assert.deepEqual([row.slug, row.look.state, row.change.name], ["josef", "stranger", "Boatman"]);
  assert.notEqual(row.change.img, "m/eis/josef.webp");
  const done = josef({ name: "Stranger", img: "t/villager.webp", plain: true, plainNamed: "Josef Quartjin", plainWas: { img: "m/eis/josef.webp", name: "Josef Quartjin", displayName: 0 } });
  const met = new Map([["josef", card("josef", { name: "Josef Quartjin", actor: "Josef Quartjin", met: true })]]);
  const [k] = E.planScene([done], met, L).rows;
  assert.deepEqual([k.look.state, k.change.name, k.change.img], ["known", "Josef Quartjin", "m/eis/josef.webp"]);
  assert.deepEqual(k.change.flag.was, { name: "Josef Quartjin", img: "m/eis/josef.webp", displayName: 0 }, "the old look is the book's, not the stranger's");
});

test("a named person met with no card and no name given shows their own name and art (not \"Stranger\")", () => {
  const l = E.tokenLook(josef({ name: "Stranger", flag: { known: true, as: "Stranger" } }), null, L);
  assert.deepEqual([l.state, l.name, l.img], ["known", "Josef Quartjin", "m/eis/josef.webp"]);
  const a = E.tokenLook(josef({ name: "Guard", actorName: "Arwin (Guard)", protoImg: "m/eis/guards3.webp", flag: { known: true } }), null, L);
  assert.equal(a.name, "Arwin");
});

// ---------- the module (looks.js) on a mocked Foundry ----------
class Coll extends Array {
  get(id) { return this.find((x) => x.id === id); }
  get size() { return this.length; }
  get contents() { return [...this]; }
}
function setPath(o, k, v) {
  const parts = k.split(".");
  let cur = o;
  for (let i = 0; i < parts.length - 1; i++) cur = (cur[parts[i]] ??= {});
  const last = parts[parts.length - 1];
  if (last.startsWith("-=")) delete cur[last.slice(2)]; else cur[last] = clone(v);
}
class Tok {
  constructor(scene, o) { Object.assign(this, { id: o.id, name: o.name, texture: { src: o.img }, displayName: o.displayName ?? 0, actorId: o.actorId ?? null,
    actorLink: !!o.actorLink, flags: { world: clone(o.flags ?? {}) } }); this.parent = scene; }
  getFlag(s, k) { return this.flags[s]?.[k]; }
}
class Scene {
  constructor(id, name, toks = [], sandbox = false) { this.id = id; this.name = name; this.sandbox = sandbox; this.tokens = new Coll(); for (const t of toks) this.tokens.push(new Tok(this, t)); this.updates = 0; }
  getFlag(s, k) { return s === "world" && k === "tutorial" ? this.sandbox : undefined; }
  async updateEmbeddedDocuments(type, ups) {
    this.updates++;
    for (const u of ups) { const t = this.tokens.get(u._id); for (const [k, v] of Object.entries(u)) if (k !== "_id") setPath(t, k, v); }
  }
}
let CARDS = [], BRIDGE_UP = true;
const POSTS = [];
const actorUpdate = function (up) { this.updates = (this.updates ?? 0) + 1; for (const [k, v] of Object.entries(up)) setPath(this, k, v); return this; };
async function setup(scenes, cards, { live = false, bridge = true } = {}) {
  BRIDGE_UP = bridge;
  CARDS = cards;
  const journals = { "DM Helper": { flags: { world: live ? { malusLooksLive: { at: 1 } } : {} } }, "DM Helper (Sandbox)": { flags: { world: {} } } };
  for (const j of Object.values(journals)) {
    j.getFlag = (s, k) => j.flags[s]?.[k];
    j.setFlag = async (s, k, v) => { j.flags[s][k] = v; };
    j.unsetFlag = async (s, k) => { delete j.flags[s][k]; };
  }
  globalThis.foundry = { utils: { deepClone: clone } };
  globalThis.Hooks = { on() {} };
  globalThis.game = {
    world: { id: "malus" }, user: { isGM: true, name: "Claude", isSelf: true },
    users: Object.assign([], { activeGM: { isSelf: true } }),
    scenes: Object.assign(scenes, { active: scenes[0] }),
    journal: { getName: (n) => journals[n] ?? null },
    actors: new Coll(...[
      { id: "aHuman", name: "Human", type: "npc", hasPlayerOwner: false, prototypeToken: { texture: { src: "t/human.webp" } }, system: { details: { species: { value: "Human" }, gender: { value: "" } } }, getFlag() {} },
      { id: "aMarta", name: "Marta Holz", type: "npc", hasPlayerOwner: false, prototypeToken: { texture: { src: "t/human.webp" } }, system: { details: { species: { value: "Human" }, gender: { value: "Female" } } }, getFlag() {} },
      { id: "aPC", name: "Gundrik", type: "character", hasPlayerOwner: true, prototypeToken: { texture: { src: "pc.webp" } }, system: { details: {} }, getFlag() {} },
      { id: "aSil", name: "Human", type: "npc", hasPlayerOwner: false, img: SIL, prototypeToken: { texture: { src: SIL } }, system: { details: { species: { value: "Human" }, gender: { value: "Varies" } } }, getFlag() {}, update: actorUpdate },
      { id: "aErm", name: "Ermenrich Vanweiss", type: "npc", hasPlayerOwner: false, img: SIL, prototypeToken: { actorLink: true, texture: { src: SIL } }, system: { details: { species: { value: "Human" }, gender: { value: "Male" } } }, getFlag() {}, update: actorUpdate },
      { id: "aJosef", name: "Josef Quartjin", type: "npc", hasPlayerOwner: false, img: "m/eis/josef-big.webp", prototypeToken: { texture: { src: "m/eis/josef.webp" } }, system: { details: { species: { value: "Human" }, gender: { value: "Male" } } }, getFlag() {}, update: actorUpdate },
      { id: "aWolf", name: "Wolf", type: "creature", hasPlayerOwner: false, img: SIL, prototypeToken: { texture: { src: SIL } }, system: { details: { species: { value: "Wolf" } } }, getFlag() {}, update: actorUpdate },
    ]),
  };
  POSTS.length = 0;
  globalThis.fetch = async (url, opt) => {
    if (opt?.method === "POST") POSTS.push({ url: String(url), body: JSON.parse(opt.body ?? "{}") });
    if (String(url).includes("token-pictures.json")) return { ok: true, json: async () => LIST };
    if (String(url).includes("/looks?")) { if (!BRIDGE_UP) throw new TypeError("fetch failed"); return { ok: true, json: async () => ({ rev: "r", cards: CARDS }) }; }
    return { ok: true, json: async () => ({}) };
  };
  const M = await import(pathToFileURL(path.join(MOD, "looks.js")).href + `?n=${Math.random()}`);
  await M.dressScene(scenes[0], { dry: true });     // loads the list and the cards
  return M;
}

test("meet by a name two tokens answer to changes nothing and lists both", async () => {
  const inn = new Scene("s1", "Inn", [{ id: "i1", name: "Innkeeper", img: "t/human.webp", actorId: "aHuman" }, { id: "i2", name: "Innkeeper", img: "t/human.webp", actorId: "aHuman" }]);
  const M = await setup([inn], []);
  const r = await M.meet("campaign", inn, { who: "Innkeeper", name: "Otto", picture: "innkeeper" });
  assert.match(r, /2 tokens answer to "Innkeeper", nothing changed/);
  assert.match(r, /\[i1\]/); assert.match(r, /\[i2\]/);
  assert.equal(inn.updates, 0);
  assert.deepEqual([...inn.tokens].map((t) => t.name), ["Innkeeper", "Innkeeper"]);
});

test("meet: name and picture change at once, the card lines are said, the same person on another map follows", async () => {
  const inn = new Scene("s1", "Inn", [{ id: "h1", name: "Hooded man", img: "t/human.webp", actorId: "aHuman", flags: { malusLook: { card: "klaus", as: "Hooded man" } } },
    { id: "pc1", name: "Gundrik", img: "pc.webp", actorId: "aPC" }]);
  const road = new Scene("s2", "Road", [{ id: "h2", name: "Hooded man", img: "t/human.webp", actorId: "aHuman", flags: { malusLook: { card: "klaus", as: "Hooded man" } } }]);
  const M = await setup([inn, road], [card("klaus", { name: "Klaus Becker", met: false })]);
  const r = await M.meet("campaign", inn, { who: "Hooded man", picture: "pedlar" });
  const t = inn.tokens.get("h1");
  assert.deepEqual([t.name, t.texture.src, t.displayName], ["Klaus Becker", "t/pedlar.webp", E.HOVER]);
  assert.equal(road.tokens.get("h2").name, "Klaus Becker");
  assert.match(r, /Known now on "Inn": "Hooded man" -> "Klaus Becker" \(picture pedlar\)/);
  assert.match(r, /npcs\\klaus\.md must say: met: true, token: pedlar, seen_as: Hooded man \(not yet: met, token, seen_as\)/);
  assert.deepEqual([inn.tokens.get("pc1").name, inn.tokens.get("pc1").texture.src], ["Gundrik", "pc.webp"], "the PC untouched");
  // disguise, then meet again
  const d = await M.disguise("campaign", inn, { who: "Klaus Becker", as: "Pilgrim", face: "hidden" });
  assert.match(d, /now shows as "Pilgrim"/);
  assert.equal(t.name, "Pilgrim");
  assert.ok(masked(t.texture.src), t.texture.src);
  await M.meet("campaign", inn, { who: "Pilgrim" });
  assert.equal(t.name, "Klaus Becker");
  // taken back
  const back = await M.meet("campaign", inn, { who: "Klaus Becker", known: false });
  assert.match(back, /Taken back/);
  assert.equal(t.name, "Hooded man");
});

test("meet refuses a picture that is not in the list", async () => {
  const inn = new Scene("s1", "Inn", [{ id: "h1", name: "Hooded man", img: "t/human.webp", actorId: "aHuman" }]);
  const M = await setup([inn], []);
  assert.match(await M.meet("campaign", inn, { who: "Hooded man", picture: "pedlr" }), /no picture "pedlr"/);
  assert.equal(inn.updates, 0);
});

test("meet with no card says which card to make", async () => {
  const inn = new Scene("s1", "Inn", [{ id: "h1", name: "Hooded man", img: "t/human.webp", actorId: "aHuman" }]);
  const M = await setup([inn], []);
  const r = await M.meet("campaign", inn, { who: "Hooded man", name: "Greta Holm", picture: "townswoman" });
  assert.equal(inn.tokens.get("h1").name, "Greta Holm");
  assert.match(r, /No card yet: make npcs\\greta-holm\.md with name: Greta Holm, met: true, token: townswoman, seen_as: Hooded man/);
});

test("the sweep: a dry run changes nothing; then ties own actors, keeps the old looks, and undo puts them back", async () => {
  const hub = new Scene("s1", "Hub", [{ id: "m1", name: "Marta Holz", img: "t/human.webp", actorId: "aMarta", actorLink: true },
    { id: "g1", name: "Greta", img: "t/human.webp", actorId: "aHuman" }, { id: "x1", name: "Crowd", img: "t/human.webp", actorId: "aHuman" }]);
  const M = await setup([hub], [card("marta-holz", { name: "Marta Holz", actor: "Marta Holz", met: true, token: "innkeeper" }),
    card("g1c", { name: "Greta" }), card("g2c", { name: "Greta" })]);
  const dry = await M.sweep("campaign", { dry: true });
  assert.match(dry, /dry run/);
  assert.match(dry, /Could not decide \(1\): "Greta" \[g1\]/);
  assert.equal(hub.updates, 0);
  const real = await M.sweep("campaign", {});
  assert.match(real, /Tied \(1\): Marta Holz on "Hub" -> card marta-holz \(its own actor\)/);
  const m = hub.tokens.get("m1");
  assert.equal(m.texture.src, "t/innkeeper.webp");
  assert.equal(m.flags.world.malusLook.sweep, true);
  assert.equal(hub.tokens.get("x1").flags.world.malusLook, undefined, "a crowd stays plain");
  assert.ok(M.isLive("campaign"));
  const undo = await M.sweep("campaign", { undo: true });
  assert.match(undo, /1 token\(s\) back/);
  assert.deepEqual([m.name, m.texture.src, m.displayName, m.flags.world.malusLook], ["Marta Holz", "t/human.webp", 0, undefined]);
  assert.ok(!M.isLive("campaign"));
});

test("castLook: a carded person is made in the believed look; a crowd is not a carded person", async () => {
  const inn = new Scene("s1", "Inn", []);
  const M = await setup([inn], [card("rolf", { name: "Rolf Brandt", aliases: ["Rolf"], seen_as: "Hooded man" })]);
  const human = game.actors.get("aHuman");
  const a = await M.castLook("campaign", { name: "Human", label: "Rolf Brandt" }, human);
  assert.deepEqual([a.slug, a.state, a.name], ["rolf", "stranger", "Hooded man"]);
  assert.equal(a.flag.as, null, "the real name is never kept as the description");
  const b = await M.castLook("campaign", { name: "Human", card: "rolf", as: "Cloaked figure", face: "hidden" }, human);
  assert.equal(b.name, "Cloaked figure");
  assert.ok(masked(b.img), b.img);
  assert.equal(await M.castLook("campaign", { name: "Human", label: "Market crowd" }, human), null);
  assert.equal(await M.castLook("campaign", { name: "Gundrik", card: "rolf" }, game.actors.get("aPC")), null);
});

test("castLook sees a card written a moment ago: the book person arrives as a stranger, not by name", async () => {
  const inn = new Scene("s1", "Inn", []);
  const M = await setup([inn], []);                 // the cards were just loaded, with no Rolf
  CARDS = [card("rolf", { name: "Rolf Brandt", seen_as: "Hooded man" })];
  const a = await M.castLook("campaign", { name: "Rolf Brandt" }, game.actors.get("aHuman"));
  assert.deepEqual([a?.slug, a?.state, a?.name], ["rolf", "stranger", "Hooded man"]);
});

test("dressing a map sees a card newer than the cache: the tied token gets its description", async () => {
  const inn = new Scene("s1", "Inn", [{ id: "k1", name: "Stranger", img: "t/human.webp", actorId: "aHuman", flags: { malusLook: { card: "anna" } } }]);
  const M = await setup([inn], []);
  CARDS = [card("anna", { name: "Anna Weber", seen_as: "Fishwife" })];
  await M.dressScene(inn, {});
  assert.equal(inn.tokens.get("k1").name, "Fishwife");
});

test("the journal picture is the one the known token wears on the map", async () => {
  // a smith whose free pick is smith-a, on a map where Otto already wears smith-a: on the map she gets smith-b
  const slug = ["anna", "b", "c", "d", "e", "f", "g", "h"].find((x) => E.cardPicture(card(x, { met: true, seen_as: "Smith" }), L)?.key === "smith-a");
  assert.ok(slug);
  const inn = new Scene("s1", "Inn", [{ id: "k1", name: "Smith", img: "t/human.webp", actorId: "aHuman", flags: { malusLook: { card: slug } } },
    { id: "o1", name: "Otto", img: "t/human.webp", actorId: "aHuman", flags: { malusLook: { card: "otto" } } }]);
  const M = await setup([inn], [card(slug, { name: "Anna Weber", met: true, seen_as: "Smith" }), card("otto", { name: "Otto", met: true, token: "smith-a" })]);
  await M.tick();
  const t = inn.tokens.get("k1");
  assert.deepEqual([t.name, t.texture.src], ["Anna Weber", "t/smith-b.webp"]);
  assert.equal(M.journalPicture("campaign", "Anna Weber"), "t/smith-b.webp");
});

test("the sync with the bridge down: a crowd and a hireling in silhouettes get pictures, a tied token is left alone, the hireling's actor too", async () => {
  const sq = new Scene("s1", "Square", [{ id: "c1", name: "Market crowd 1", img: SIL, actorId: "aSil" }, { id: "c2", name: "Market crowd 2", img: SIL, actorId: "aSil" },
    { id: "e1", name: "Ermenrich Vanweiss", img: SIL, actorId: "aErm", actorLink: true },
    { id: "w1", name: "Wolf", img: SIL, actorId: "aWolf" },
    { id: "k1", name: "Hooded man", img: SIL, actorId: "aSil", flags: { malusLook: { card: "rolf", as: "Hooded man" } } },
    { id: "pc1", name: "Gundrik", img: "pc.webp", actorId: "aPC" }]);
  const M = await setup([sq], [], { bridge: false });
  await M.tick();
  const t = (id) => sq.tokens.get(id);
  assert.ok(!E.isBlank(L, t("c1").texture.src) && !E.isBlank(L, t("c2").texture.src));
  assert.notEqual(t("c1").texture.src, t("c2").texture.src);
  assert.deepEqual([t("c1").name, t("c2").name], ["Market crowd 1", "Market crowd 2"], "names left as they are");
  assert.equal(t("c1").flags.world.malusLook, undefined, "a crowd is tied to nobody");
  assert.equal(t("c1").flags.world.malusPlain.was.img, SIL, "the old picture is kept");
  assert.equal(t("w1").texture.src, SIL, "a beast is never given a person's picture");
  assert.equal(t("k1").texture.src, SIL, "a tied token waits for the bridge (its card decides)");
  assert.deepEqual([t("pc1").name, t("pc1").texture.src], ["Gundrik", "pc.webp"]);
  const erm = game.actors.get("aErm");
  assert.equal(erm.prototypeToken.texture.src, t("e1").texture.src, "the hireling's own actor wears it too");
  assert.ok(!E.isBlank(L, erm.img), erm.img);
  assert.equal(game.actors.get("aSil").updates ?? 0, 0, "the shared Core Human actor is not changed");
  await M.tick();
  assert.equal(sq.updates, 1, "nothing more to write the second time");
});

test("the sync before any sweep: a card's own person in the plain picture the bridge-down sync gave her is tied and wears the card's picture", async () => {
  const marta = { slug: "marta-holz", name: "Marta Holz", aliases: [], met: true, seen_as: "Innkeeper", seen_token: "", token: "innkeeper", actor: "Marta Holz" };
  const inn = new Scene("s1", "Inn", [{ id: "m1", name: "Marta Holz", img: SIL, actorId: "aMarta", actorLink: true },
    { id: "c1", name: "Drinker", img: SIL, actorId: "aSil" }]);
  const M = await setup([inn], [marta], { bridge: false });               // not live: the space has not been swept
  await M.tick();
  const t = (id) => inn.tokens.get(id);
  assert.ok(t("m1").flags.world.malusPlain, "the bridge down: a plain picture, as for anyone");
  BRIDGE_UP = true;
  await M.tick();
  assert.equal(t("m1").texture.src, "t/innkeeper.webp", "the bridge back: her card's picture");
  assert.equal(t("m1").flags.world.malusLook.card, "marta-holz");
  assert.equal(t("c1").flags.world.malusLook, undefined, "the uncarded drinker stays nobody's");
  assert.ok(!E.isBlank(L, t("c1").texture.src));
});

test("nudge asks the table GM's sync to run now, over the module's socket", async () => {
  const M = await setup([new Scene("s1", "Inn", [])], []);
  const sent = [];
  game.socket = { emit: (ch, m) => sent.push([ch, m]) };
  assert.equal(M.nudge(), true);
  assert.deepEqual(sent, [["module.malus-narrator", { malusLooks: { op: "tick" } }]]);
});

test("castPlain and plainFor: new tokens and new hirelings are made with a picture, never a silhouette", async () => {
  const sq = new Scene("s1", "Square", [{ id: "v1", name: "Someone", img: "t/villager.webp", actorId: "aHuman" }]);
  const M = await setup([sq], []);
  const two = await M.castPlain(sq, game.actors.get("aSil"), ["Market crowd 1", "Market crowd 2"]);
  assert.equal(two.length, 2);
  assert.ok(two.every((p) => L.byPath.get(p.img)?.plain && p.img !== "t/villager.webp"), JSON.stringify(two));
  assert.notEqual(two[0].img, two[1].img);
  assert.equal((await M.castPlain(sq, game.actors.get("aSil"), ["Bandit 1"]))[0].key, "hood");
  assert.equal(await M.castPlain(sq, game.actors.get("aHuman"), ["Human"]), null, "an actor with a real picture keeps it");
  assert.equal(await M.castPlain(sq, game.actors.get("aWolf"), ["Wolf"]), null);
  assert.equal(await M.castPlain(sq, game.actors.get("aPC"), ["Gundrik"]), null);
  const erm = await M.castPlain(sq, game.actors.get("aErm"), ["Ermenrich Vanweiss"], { linked: true });
  assert.equal(game.actors.get("aErm").prototypeToken.texture.src, erm[0].img);
  const h = await M.plainFor({ text: "Smith", species: "Human", sex: "male", seed: "Halpern", token: SIL, portrait: SIL });
  assert.ok(/smith/.test(h.token) && h.portrait, JSON.stringify(h));
  assert.equal(await M.plainFor({ text: "Smith", species: "Human", token: "modules/x/own.webp" }), null);
});

test("the sweep counts the silhouettes it would dress and changes nothing on a dry run", async () => {
  const sq = new Scene("s1", "Square", [{ id: "c1", name: "Market crowd 1", img: SIL, actorId: "aSil" }]);
  const M = await setup([sq], []);
  const dry = await M.sweep("campaign", { dry: true });
  assert.match(dry, /Would give 1 uncarded person\(s\) a plain picture/);
  assert.equal(sq.tokens.get("c1").texture.src, SIL);
  assert.doesNotMatch(dry, /Tied \(1\)/);
});

test("the sync: a named book person with no card becomes a stranger and the DM is told; meet {known: true} shows him, the book's look kept", async () => {
  const dock = new Scene("s1", "Dock", [{ id: "j1", name: "Josef Quartjin", img: "m/eis/josef.webp", actorId: "aJosef" }, { id: "pc1", name: "Gundrik", img: "pc.webp", actorId: "aPC" }]);
  const M = await setup([dock], []);
  await M.tick();
  const t = dock.tokens.get("j1");
  assert.equal(t.name, "Stranger");
  assert.ok(L.byPath.get(t.texture.src)?.plain, t.texture.src);
  assert.equal(t.flags.world.malusPlain.named, "Josef Quartjin");
  const rep = POSTS.find((p) => p.url.endsWith("/looks-report"));
  assert.deepEqual(rep?.body.tokens.map((r) => [r.id, r.how, r.named, r.known]), [["j1", "named", "Josef Quartjin", false]]);
  await M.tick();
  assert.equal(dock.updates, 1, "dressed once");
  const said = await M.meet("campaign", dock, { who: "j1", known: true });
  assert.deepEqual([t.name, t.texture.src], ["Josef Quartjin", "m/eis/josef.webp"]);
  assert.match(said, /Known now on "Dock": "Stranger" -> "Josef Quartjin" \(picture their own art\)/);
  assert.match(said, /make npcs\\josef-quartjin\.md/);
  assert.equal(t.flags.world.malusLook.was.name, "Josef Quartjin", "the book's look is the one kept");
  assert.deepEqual([dock.tokens.get("pc1").name, dock.tokens.get("pc1").texture.src], ["Gundrik", "pc.webp"]);
  assert.equal(game.actors.get("aJosef").updates ?? 0, 0, "his actor is left as the book made it");
});

test("castPlain: a named book person is made with a stranger's name and picture; a label of the DM's stays", async () => {
  const dock = new Scene("s1", "Dock", []);
  const M = await setup([dock], []);
  const [p] = await M.castPlain(dock, game.actors.get("aJosef"), ["Josef Quartjin"]);
  assert.deepEqual([p.name, p.named, p.was], ["Stranger", "Josef Quartjin", { img: "m/eis/josef.webp", name: "Josef Quartjin" }]);
  assert.ok(L.byPath.get(p.img)?.plain, p.img);
  const [q] = await M.castPlain(dock, game.actors.get("aJosef"), ["Boatman"]);
  assert.equal(q.name, "Boatman");
});

test("the sweep names the book people it shows as strangers", async () => {
  const dock = new Scene("s1", "Dock", [{ id: "j1", name: "Josef Quartjin", img: "m/eis/josef.webp", actorId: "aJosef" }]);
  const M = await setup([dock], []);
  const dry = await M.sweep("campaign", { dry: true });
  assert.match(dry, /Named book people with no card, shown as strangers \(1\): "Stranger" \[j1\] on "Dock" is Josef Quartjin/);
  assert.equal(dock.tokens.get("j1").name, "Josef Quartjin", "a dry run changes nothing");
});

// ---------- the real picture list ----------
test("token-pictures.json: unique keys, a path and tags on every entry, no named person of a book", () => {
  const file = path.join(ROOT, "dm-kit/foundry/token-pictures.json");
  const list = JSON.parse(readFileSync(file, "utf8"));
  const keys = new Set();
  for (const e of list.pictures) {
    assert.ok(e.key && !keys.has(e.key), `unique key ${e.key}`);
    keys.add(e.key);
    assert.match(e.token, /^modules\/[^/]+\/.+\.(webp|png|jpe?g)$/, `${e.key}: a module path`);
    if (e.portrait) assert.match(e.portrait, /\.(webp|png|jpe?g)$/);
    assert.ok((e.trades?.length ?? 0) > 0 || e.plain, `${e.key}: trades or plain`);
    assert.ok([].concat(e.species ?? []).length > 0, `${e.key}: species`);
    if (e.sex) assert.ok(["male", "female"].includes(e.sex), `${e.key}: sex`);
    if ("masked" in e) assert.equal(e.masked, true, `${e.key}: masked is true or left out`);
  }
  assert.ok(!keys.has(list.unknown), "no picture is called unknown: the word means a hidden face");
  const blank = (list.blank ?? []).map((g) => new RegExp(g, "i"));
  for (const sil of ["systems/wfrp4e/tokens/unknown.png", "modules/wfrp4e-core/tokens/unknown.webp", "icons/svg/mystery-man.svg"])
    assert.ok(blank.some((r) => r.test(sil)), `${sil} is a silhouette`);
  for (const e of list.pictures) assert.ok(!blank.some((r) => r.test(e.token)), `${e.key}: no question mark in the list (Dustin, 2026-11-21)`);
  assert.ok(list.pictures.filter((e) => e.masked && [].concat(e.species).includes("human")).length >= 2, "masked pictures for a hidden face");
  const named = new Set((list.notGeneric ?? []).map((x) => x.token));
  for (const e of list.pictures) assert.ok(!named.has(e.token), `${e.key} is a named person's picture`);
  const Lr = E.index(list);
  assert.ok(Lr.pictures.filter((e) => e.plain && e.species.includes("human")).length >= 2, "plain human pictures to pick from");
  for (const sp of ["dwarf", "elf", "halfling"]) assert.ok(Lr.pictures.some((e) => e.species.includes(sp)), `a picture for ${sp}`);
  // Build 2: the named people of the owned packs
  assert.ok((list.named?.length ?? 0) > 100, "the named people of the owned modules");
  const seen = new Set();
  for (const e of list.named) {
    assert.ok(e.actor && e.module, JSON.stringify(e));
    assert.ok(!seen.has(`${e.module}|${e.actor}`), `${e.actor} listed once`);
    seen.add(`${e.module}|${e.actor}`);
    if (e.token) assert.ok(!blank.some((r) => r.test(e.token)), `${e.actor}: no silhouette as a token to match`);
    if (e.like) assert.match(e.like, /^modules\/[^/]+\/.+\.webp$/);
  }
  const shared = new Set(["modules/wfrp4e-eis/assets/tokens/adolphus-thugs1.webp", "modules/wfrp4e-eis/assets/tokens/adolphus-thugs2.webp", "modules/wfrp4e-eis/assets/tokens/adolphus-thugs3.webp"]);
  const faces = new Set(list.named.map((e) => e.token).filter((t) => t && !shared.has(t)));
  for (const e of list.pictures) assert.ok(!faces.has(e.token), `${e.key} is a named person's own picture`);
  assert.ok(Lr.named.get("josef quartjin"), "a known name from the Enemy in Shadows pack");
  assert.ok(list.tagged?.includes("wfrp4e-core"));
});
