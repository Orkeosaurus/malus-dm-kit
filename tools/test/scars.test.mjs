// Tests for scars that show (issue #181): the Foundry half (malus-narrator/scars.js), the two buttons on the mutation's
// card (fallen.js) and the sandbox's reset (dm-kit/foundry/sandbox.js matchReal), on a mocked Foundry: a wound owes a
// picture and changes none, the swap on the sheet and on every map, its undo, a wound undone, a hidden mutation told to
// no one but the DM, and a copy's tokens after the reset. The words and the choice of picture are scars-engine.test.mjs.
// Run: node --test tools/test/*.test.mjs. The real check is the PC step (dm-kit/build-test/scars/test-scars.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MOD = (f) => pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator", f)).href;
const clone = (o) => (o == null ? o : JSON.parse(JSON.stringify(o)));
const tick = (ms = 25) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------- a small Foundry
class Coll extends Array { get(id) { return this.find((x) => x.id === id); } getName(n) { return this.find((x) => x.name === n); } get contents() { return [...this]; } }
let HOOKS, CHAT, SAID, FILES, N = 0;
const fire = (h, ...a) => { for (const f of HOOKS[h] ?? []) f(...a); };
// a change is made in one window and heard in all: what acts on it is the table's (the Gamemaster's)
const heard = (h, ...a) => { const me = game.user.id; as("uG"); fire(h, ...a); as(me); };
function expand(o) {
  const out = {};
  for (const [k, v] of Object.entries(o)) { const ps = k.split("."), last = ps.pop(); let c = out; for (const p of ps) c = c[p] ??= {}; c[last] = v; }
  return out;
}
function merge(into, from) {
  for (const [k, v] of Object.entries(from)) {
    if (v && typeof v === "object" && !Array.isArray(v) && into[k] && typeof into[k] === "object" && !Array.isArray(into[k])) merge(into[k], v);
    else into[k] = clone(v);
  }
}
class Doc {
  constructor(kind, o, parent = null) { Object.assign(this, clone(o)); this.documentName = kind; this.parent = parent; this.flags = { world: {}, ...clone(o.flags ?? {}) }; }
  getFlag(s, k) { return this.flags?.[s]?.[k]; }
  async update(u, o = {}) { const ch = expand(u); delete ch._id; merge(this, ch); heard(`update${this.documentName}`, this, ch, o, game.user.id); }
}
function item(a, o) {
  const i = new Doc("Item", { id: `i${++N}`, system: {}, ...o }, a);
  i.delete = async () => { a.items.splice(a.items.indexOf(i), 1); fire("deleteItem", i); };
  return i;
}
function actor(o) {
  const a = new Doc("Actor", { type: "character", img: `${o.id}.webp`, prototypeToken: { actorLink: true, texture: { src: `${o.id}-token.webp` } }, system: { details: { species: { value: "Human" } } }, ...o, items: undefined });
  a.items = new Coll();
  for (const d of o.items ?? []) a.items.push(item(a, d));
  a.testUserPermission = (u) => a.owner === u.id;
  a.add = async (d) => { const i = item(a, d); a.items.push(i); fire("createItem", i); await tick(); return i; };
  a.toObject = () => clone({ name: a.name, type: a.type, img: a.img, prototypeToken: a.prototypeToken, system: a.system, flags: a.flags, owner: a.owner, items: a.items.map((i) => ({ name: i.name, type: i.type, system: i.system, flags: i.flags })) });
  a.delete = async () => { game.actors.splice(game.actors.indexOf(a), 1); };
  game.actors.push(a);
  return a;
}
function scene(name, tokens, flags = {}) {
  const s = new Doc("Scene", { id: `s${++N}`, name, flags: { world: flags } });
  s.tokens = new Coll();
  for (const [a, img, look] of tokens) s.tokens.push(new Doc("Token", { id: `t${++N}`, name: a.name, actorId: a.id, texture: { src: img ?? a.prototypeToken.texture.src }, flags: { world: look ? { malusLook: look } : {} } }, s));
  s.updateEmbeddedDocuments = async (kind, ups, o) => { assert.equal(kind, "Token"); for (const { _id, ...u } of ups) await s.tokens.get(_id).update(u, o); };
  game.scenes.push(s);
  return s;
}
// a page with just enough of an element for the card: its text, and the buttons written in it
globalThis.document = undefined;
function page() {
  const el = (tag) => ({ tag, style: {}, dataset: {}, kids: [], html: "", hidden: false,
    set innerHTML(h) { this.html = h; this.kids = []; this.buttons = [...h.matchAll(/<button [^>]*?data-malus-(mutation|shows)="(\w+)"([^>]*)>([^<]*)</g)].map((m) => ({ dataset: { [`malus${m[1] === "shows" ? "Shows" : "Mutation"}`]: m[2] }, disabled: /disabled/.test(m[3]), label: m[4], kind: m[1], addEventListener(ev, f) { this.click = () => f({ preventDefault() {} }); } })); },
    get innerHTML() { return this.html + this.kids.map((k) => k.innerHTML).join(""); },
    buttons: [], querySelector: () => null, querySelectorAll(q) { return this.buttons.filter((b) => q.includes(b.kind)); }, append(k) { this.kids.push(k); }, appendChild(k) { this.kids.push(k); } });
  return { createElement: el, head: el("head"), body: el("body"), getElementById: () => null };
}

const worn = (s) => Array.from(s.tokens, (t) => t.texture.src);
const as = (id) => { game.user = game.users.get(id); for (const u of game.users) u.isSelf = u === game.user; };
async function world() {
  HOOKS = {}; CHAT = []; SAID = []; FILES = new Set(["new.webp", "new-token.webp", "two.webp", "two-token.webp"]);
  const users = new Coll({ id: "uG", name: "Gamemaster", isGM: true, active: true, isSelf: true }, { id: "uA", name: "PA", isGM: false, active: true }, { id: "uB", name: "PB", isGM: false, active: true });
  globalThis.game = { user: users[0], users: Object.assign(users, { activeGM: users[0] }), actors: new Coll(), scenes: new Coll(), journal: new Coll(), folders: new Coll(), combats: new Coll(), messages: { contents: [] },
    settings: { get: () => "", register() {} }, socket: { on() {}, emit() {} }, i18n: { localize: (s) => s }, time: { worldTime: 0 } };
  globalThis.Hooks = { on: (h, f) => { (HOOKS[h] ??= []).push(f); }, once() {} };
  globalThis.ui = { notifications: { warn: (m) => CHAT.push({ warn: m }) } };
  globalThis.ChatMessage = { create: async (d) => { CHAT.push(d); return { id: "m1" }; } };
  globalThis.DMHelperWatch = { say: (line, mode) => SAID.push([mode, line]) };
  globalThis.fetch = async (src) => ({ ok: FILES.has(src) });
  delete globalThis.MalusScars; delete globalThis.MalusFallen;
  const ada = actor({ id: "aA", name: "Ada Quick", owner: "uA" }), bo = actor({ id: "aB", name: "Bo Slow", owner: "uB" });
  const yard = scene("Yard", [[ada], [bo]]), road = scene("Road", [[ada, "ada-riding.webp"], [bo], [ada]]);
  game.scenes.active = yard;
  const T = await import(`${MOD("table.js")}`);
  if (T.scriptsIn) await T.scriptsIn();
  const S = await import(`${MOD("scars.js")}?w=${++N}`), F = await import(`${MOD("fallen.js")}?w=${N}`);
  S.initScars();
  globalThis.MalusScars.settleMs = 1;
  globalThis.document = page();
  F.initFallen();
  return { ada, bo, yard, road, S, F, X: globalThis.MalusScars, pics: () => [...game.scenes].map(worn) };
}
const EYE = { name: "Amputated Eye", type: "injury", system: { location: { key: "lEye", value: "Left Eye" } } };
const BEFORE = [["aA-token.webp", "aB-token.webp"], ["ada-riding.webp", "aB-token.webp", "aA-token.webp"]];
const AFTER = [["new-token.webp", "aB-token.webp"], ["new-token.webp", "aB-token.webp", "new-token.webp"]];

// ---------------------------------------------------------------- a wound
test("a lost eye is owed: it stands on the character, no picture changes, and only its own player sees the line", async () => {
  const w = await world();
  await w.ada.add({ name: "Ruined Eye", type: "critical" });
  await w.ada.add(EYE);
  const [scar] = w.X.stateOf(w.ada).scars;
  assert.deepEqual([scar.what, scar.part, scar.side, scar.cause], ["lost", "eye", "left", "Ruined Eye"]);
  assert.equal(w.ada.img, "aA.webp");
  assert.deepEqual(w.pics(), BEFORE);
  assert.match(w.X.list(), /^Ada Quick \[campaign\]: OWED: left eye \(Ruined Eye\); wears the first picture\.$/);
  as("uA"); assert.match(w.X.strip(), /^Lost: left eye\./);
  as("uB"); assert.equal(w.X.strip(), null);
  assert.deepEqual(CHAT, [], "nobody is told in chat");
});

test("a broken arm and a lost finger leave no mark on the character", async () => {
  const w = await world();
  await w.ada.add({ name: "Broken Arm (Major)", type: "injury", system: { location: { key: "lArm" } } });
  await w.ada.add({ name: "Amputated Finger", type: "injury", system: { location: { key: "lHand" } } });
  assert.equal(w.X.stateOf(w.ada), null);
  assert.equal(w.X.list(), "Nobody has a scar that shows.");
});

test("a wound on someone who is no player's character is not owed by itself", async () => {
  const w = await world(), vil = actor({ id: "aV", name: "Rolf Brandt", type: "npc" });
  await vil.add(EYE);
  assert.equal(w.X.stateOf(vil), null);
});

// ---------------------------------------------------------------- the swap
test("the new pictures go on everywhere in one go, on maps nobody looks at too, and come off the same way", async () => {
  const w = await world();
  await w.ada.add(EYE);
  assert.match(await w.X.wear("Ada", "new.webp", "new-token.webp"), /^ok: Ada Quick wears the new pictures: the sheet, its prototype token and 3 tokens on the maps\.$/);
  assert.deepEqual([w.ada.img, w.ada.prototypeToken.texture.src], ["new.webp", "new-token.webp"]);
  assert.deepEqual(w.pics(), AFTER);
  as("uA"); assert.equal(w.X.strip(), null, "the picture is there: the line is gone");
  as("uG");
  assert.match(w.X.list(), /nothing owed; in the picture: left eye; wears picture 1 of 1/);
  assert.match(await w.X.undo("Ada"), /^ok: Ada Quick wears their first picture again/);
  assert.deepEqual([w.ada.img, w.ada.prototypeToken.texture.src], ["aA.webp", "aA-token.webp"]);
  assert.deepEqual(w.pics(), BEFORE, "the token that had a picture of its own has that one back");
  assert.match(w.X.list(), /OWED: left eye/);
  assert.match(await w.X.undo("Ada"), /^nothing to undo/);
});

test("a wound undone puts the kept picture back by itself", async () => {
  const w = await world();
  const eye = await w.ada.add(EYE);
  await w.X.wear("Ada", "new.webp", "new-token.webp");
  await eye.delete();
  await tick();
  assert.equal(w.ada.img, "aA.webp");
  assert.deepEqual(w.pics(), BEFORE);
  assert.match(w.X.list(), /^Ada Quick \[campaign\]: nothing owed; wears the first picture\.$/);
});

test("a wound undone in the same moment as the swap ends on the right picture", async () => {
  const w = await world();
  const eye = await w.ada.add(EYE);
  const on = w.X.wear("Ada", "new.webp", "new-token.webp");
  await eye.delete();
  assert.match(await on, /^refused: nothing on Ada Quick's sheet shows/);
  await tick();
  assert.equal(w.ada.img, "aA.webp");
  assert.deepEqual(w.pics(), BEFORE);
});

test("refused, with nothing changed: a picture that is not there, one picture, a player's window, nobody by that name", async () => {
  const w = await world();
  await w.ada.add(EYE);
  assert.match(await w.X.wear("Ada", "new.webp", "gone.webp"), /^failed: there is no picture at gone\.webp\. Nothing was changed/);
  assert.match(await w.X.wear("Ada", "new.webp"), /^failed: two pictures are needed/);
  assert.match(await w.X.wear("Zed", "new.webp", "new-token.webp"), /^failed: nobody is called "Zed"/);
  assert.match(await w.X.wear("Ada Nobody", "new.webp", "new-token.webp"), /^failed: nobody is called "Ada Nobody"/, "a whole name is never somebody else's");
  as("uA");
  assert.match(await w.X.wear("Ada", "new.webp", "new-token.webp"), /^refused: only a Gamemaster login/);
  assert.match(await w.X.undo("Ada"), /^refused/);
  assert.equal(w.ada.img, "aA.webp");
  assert.deepEqual(w.pics(), BEFORE);
});

test("a recurring NPC by hand: tokens in the sheet's own picture follow, a stranger's picture stays; a shared sheet is refused", async () => {
  const w = await world(), vil = actor({ id: "aV", name: "Rolf Brandt", type: "npc" });
  const inn = scene("Inn", [[vil], [vil, "silhouette.webp", { card: "rolf" }], [vil, null, { known: true, shown: "aV-token.webp" }]]);
  assert.match(await w.X.wear("Rolf Brandt", "new.webp", "new-token.webp"), /^ok: .* 2 tokens on the maps\. If they have an NPC card/);
  assert.deepEqual(worn(inn), ["new-token.webp", "silhouette.webp", "new-token.webp"]);
  assert.equal(inn.tokens[2].flags.world.malusLook.shown, "new-token.webp", "a face everyone knows is known with its new picture");
  assert.match(await w.X.undo("Rolf Brandt"), /^ok/);
  assert.deepEqual(worn(inn), ["aV-token.webp", "silhouette.webp", "aV-token.webp"]);
  actor({ id: "aT", name: "Bandit", type: "npc", prototypeToken: { actorLink: false, texture: { src: "b.webp" } } });
  assert.match(await w.X.wear("Bandit", "new.webp", "new-token.webp"), /^refused: Bandit is a shared sheet/);
});

test("the prompt reads the sheet, and a side said by hand is kept", async () => {
  const w = await world();
  w.ada.system.details = { species: { value: "Dwarf" }, haircolour: { value: "red" } };
  w.ada.items.push(item(w.ada, { name: "Messenger", type: "career", system: { current: { value: true }, careergroup: { value: "Runner" } } }),
    item(w.ada, { name: "Dagger", type: "weapon", system: { equipped: { value: true } } }), item(w.ada, { name: "Lute", type: "trapping", system: {} }));
  await w.ada.add({ name: "Amputated Eye", type: "injury", system: { location: { key: "head", value: "Head" } } });
  assert.match(await w.X.prompt("Ada"), /^ASK FIRST: which eye did Ada lose/);
  const p = await w.X.prompt("Ada", { side: "right" });
  assert.match(p, /right eye is lost/);
  assert.match(p, /Dwarf, Messenger \(Runner\), red hair\. Carried or worn: Dagger\./);
  assert.doesNotMatch(p, /Lute|undefined/);
  assert.match(w.X.list(), /OWED: right eye/);
});

// ---------------------------------------------------------------- a mutation
const FUR = { name: "Fur", type: "mutation", system: { mutationType: { value: "physical" } }, flags: { world: { mutation: "physical", mutationCard: "c1" } } };
const card = (a) => ({ flags: { "malus-narrator": { mutationCard: { actor: a.id, card: "c1" } } } });
function drawn(a) { const el = document.createElement("div"); fire("renderChatMessageHTML", card(a), el); return el; }
const shows = (el) => el.kids.flatMap((k) => k.buttons ?? []);

test("the card asks only the mutation's own player whether it shows; nobody else's window has a word of it", async () => {
  const w = await world();
  w.ada.flags.world.mutationCard = { id: "c1", stage: "taken", result: { name: "Fur" }, split: { kind: "physical" } };
  await w.ada.add(FUR);
  assert.equal(w.X.stateOf(w.ada), null, "nothing is owed before the player has said");
  as("uB"); assert.deepEqual(drawn(w.ada).kids, []);
  const other = drawn(w.ada).innerHTML;
  as("uG"); assert.deepEqual(drawn(w.ada).kids, []);
  as("uA");
  assert.deepEqual(shows(drawn(w.ada)).map((b) => b.label), ["It shows", "I hide it"]);
  await shows(drawn(w.ada))[1].click();
  as("uB"); assert.equal(drawn(w.ada).innerHTML, other, "hidden: the card reads the same to everyone else");
});

test("hidden: no scar, the DM is told and nobody else; shown later: a scar is owed; hidden again: the old picture is back", async () => {
  const w = await world();
  await w.ada.add(FUR);
  CHAT.length = 0; SAID.length = 0;
  const say = async (on) => { as("uA"); const r = w.F.show(w.ada, "c1", on); as("uG"); assert.match(await r, /^ok/); await tick(); };
  await say(false);
  assert.equal(w.X.stateOf(w.ada), null);
  assert.equal(SAID.length, 1);
  assert.match(SAID[0][1], /hides Fur/);
  assert.equal(SAID[0][0], "campaign");
  assert.deepEqual(CHAT, [], "no chat line and no whisper");
  await say(true);
  assert.match(w.X.list(), /OWED: Fur/);
  assert.match(SAID[1][1], /lets Fur show/);
  await w.X.wear("Ada", "new.webp", "new-token.webp");
  await say(false);
  assert.equal(w.ada.img, "aA.webp");
  assert.deepEqual(w.pics(), BEFORE);
  assert.deepEqual(CHAT, []);
});

test("only its own player says it, only of the body, and only while it is on the sheet", async () => {
  const w = await world();
  const fur = await w.ada.add(FUR);
  as("uB"); assert.match(await w.F.show(w.ada, "c1", true), /^refused/);
  as("uG"); assert.match(await w.F.show(w.ada, "c1", true), /^refused/);
  as("uA"); assert.match(await w.F.show(w.ada, "c2", true), /^failed/);
  await fur.delete();
  assert.match(await w.F.show(w.ada, "c1", true), /^failed/);
  w.ada.items.push(item(w.ada, { ...FUR, name: "Beast Within", flags: { world: { mutation: "mental", mutationCard: "c1" } } }));
  assert.deepEqual(drawn(w.ada).kids, []);
});

test("a mutation that came without a card is asked about under its player's own warning", async () => {
  const w = await world();
  await w.ada.add({ name: "Horns", type: "mutation", system: { mutationType: { value: "physical" } } });
  await tick(700);
  const m = CHAT.find((c) => c.flags?.["malus-narrator"]?.mutationShows);
  assert.deepEqual(m.whisper, ["uA"]);
  const draws = () => { const el = document.createElement("div"); fire("renderChatMessageHTML", m, el); return shows(el); };
  as("uB"); assert.deepEqual(draws(), []);
  as("uA"); await draws()[0].click();
  as("uG"); await tick();
  assert.match(w.X.list(), /OWED: Horns/);
});

test("a token put back from an older record of the map gets the picture worn now; another actor's is left alone", async () => {
  const w = await world();
  await w.ada.add(EYE);
  await w.X.wear("Ada", "new.webp", "new-token.webp");
  const again = scene("Yard again", [[w.ada, "aA-token.webp"], [w.ada, "a-disguise.webp"], [w.bo]]);
  fire("createScene", again);
  await tick();
  assert.deepEqual(worn(again), ["new-token.webp", "a-disguise.webp", "aB-token.webp"]);
});

// ---------------------------------------------------------------- the sandbox's reset
const SRC = readFileSync(path.join(ROOT, "dm-kit/foundry/sandbox.js"), "utf8");
function matchReal() {
  const cut = SRC.slice(SRC.indexOf("async function makeCopy"), SRC.indexOf("// ---------- the date ----------"));
  assert.match(cut, /async function matchReal/, "matchReal is where the test expects it in sandbox.js");
  const Actor = { create: async (d) => actor({ ...d, id: d._id }) };
  return new Function("foundry", "Actor", "folder", "firstWord", "realOf", `${cut}\nreturn matchReal;`)({ utils: { randomID: () => `r${++N}` } }, Actor,
    async () => ({ id: "f" }), (s) => String(s).split(" ")[0], (c) => game.actors.get(c.getFlag("world", "tutorialOf")));
}
async function copyOf(w, real) {
  const copy = actor({ ...real.toObject(), id: "aC", name: "Ada (Tutorial)", flags: { world: { ...clone(real.flags.world), tutorialCopy: true, tutorialOf: real.id, sandbox: true } } });
  return { copy, hub: scene("Hub", [[copy], [copy, "own.webp"], [w.bo]], { tutorial: true }), lane: scene("Lane", [[copy]], { tutorial: true }) };
}

test("the sandbox's reset takes the copy's new pictures off everywhere, and never touches the real character", async () => {
  const w = await world(), { copy, hub, lane } = await copyOf(w, w.ada);
  await copy.add(EYE);
  assert.match(await w.X.wear("Ada (Tutorial)", "new.webp", "new-token.webp"), /^ok: .* 3 tokens/);
  assert.deepEqual([w.ada.img, w.X.stateOf(w.ada)], ["aA.webp", null]);
  assert.deepEqual(w.pics().slice(0, 2), BEFORE, "the real character's tokens");
  assert.equal(await matchReal()(copy), "Ada's copy matches the real sheet again");
  const now = game.actors.get("aC");
  assert.deepEqual([now.img, now.prototypeToken.texture.src, w.X.stateOf(now)], ["aA.webp", "aA-token.webp", null]);
  assert.deepEqual([hub, lane].map(worn), [["aA-token.webp", "own.webp", "aB-token.webp"], ["aA-token.webp"]]);
  assert.deepEqual(w.pics().slice(0, 2), BEFORE);
});

test("a copy of a scarred character keeps the real one's scar at the reset, and loses only its own", async () => {
  const w = await world();
  await w.ada.add(EYE);
  await w.X.wear("Ada", "new.webp", "new-token.webp");
  const { copy, hub } = await copyOf(w, w.ada);
  await copy.add({ name: "Amputated Ear", type: "injury", system: { location: { key: "rEar" } } });
  assert.match(w.X.list(), /Ada \(Tutorial\) \[sandbox\]: OWED: right ear; in the picture: left eye/, "the copy's items have ids of their own");
  await w.X.wear("Ada (Tutorial)", "two.webp", "two-token.webp");
  assert.equal(hub.tokens[0].texture.src, "two-token.webp");
  await matchReal()(copy);
  assert.equal(game.actors.get("aC").img, "new.webp");
  assert.equal(hub.tokens[0].texture.src, "new-token.webp");
  assert.equal(w.ada.img, "new.webp");
});

test("the real character drawn anew since the copy was made: the reset gives the copy's tokens the new picture too", async () => {
  const w = await world(), { copy, hub, lane } = await copyOf(w, w.ada);
  await w.ada.add(EYE);
  await w.X.wear("Ada", "new.webp", "new-token.webp");
  await matchReal()(copy);
  assert.deepEqual([hub, lane].map(worn), [["new-token.webp", "own.webp", "aB-token.webp"], ["new-token.webp"]]);
});

test("a wound in the moment before the reset does not land on the copy made after it", async () => {
  const w = await world(), { copy } = await copyOf(w, w.ada);
  globalThis.MalusScars.settleMs = 40;
  await copy.add(EYE);                                 // still waiting to settle
  await matchReal()(copy);
  await tick(80);
  assert.equal(w.X.stateOf(game.actors.get("aC")), null);
  assert.equal(w.X.stateOf(copy), null);
});
