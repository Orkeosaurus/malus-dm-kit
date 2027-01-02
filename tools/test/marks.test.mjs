// Battlefields that remember (issue #189): the Foundry half (malus-narrator/marks.js) on a small mocked Foundry: what a
// fight's end lays, what time does when the place is looked at again, the bodies Reanimate may raise, the DM's word, and
// that a player character's body is never touched. The rules and words alone: marks-engine.test.mjs.
// Run: node --test tools/test/*.test.mjs. The real check is the PC step (dm-kit/build-test/marks/test-marks.mjs).
import test from "node:test";
import assert from "node:assert/strict";

const DAY = 86400, MOD = "malus-narrator", SPLATS = "monks-bloodsplats";
let N = 0;
const HOOKS = {};
const fire = (h, ...a) => { for (const f of HOOKS[h] ?? []) f(...a); };
class Coll extends Array { get(id) { return this.find((x) => x.id === id); } getName(n) { return this.find((x) => x.name === n); } }
function setPath(o, path, v) {
  const ps = path.split("."), last = ps.pop();
  let c = o;
  for (const p of ps) c = c[p] ??= {};
  if (last.startsWith("-=")) delete c[last.slice(2)]; else c[last] = v;
}
function actor(o = {}) {
  const a = { id: `a${++N}`, type: "creature", name: o.name ?? "Orc", documentName: "Actor", conds: new Set(o.conds ?? []), items: (o.traits ?? []).map((name) => ({ type: "trait", name, system: {} })),
    system: { status: { wounds: { value: o.wounds ?? 12 } }, details: { species: { value: o.species ?? "" } } }, flags: { world: { ...(o.world ?? {}) } }, ...o.more };
  a.hasCondition = (id) => a.conds.has(id);
  a.getFlag = (s, k) => a.flags?.[s]?.[k];
  return a;
}
function world({ sm = {} } = {}) {
  const scene = { id: "s1", name: "The ford", grid: { size: 100, distance: 2 }, tokens: new Coll(), tiles: new Coll(), flags: { world: { sceneMaker: sm }, [MOD]: {} }, away: [] };
  scene.update = async (u) => { for (const [k, v] of Object.entries(u)) setPath(scene, k, v); };
  scene.deleteEmbeddedDocuments = async (type, ids) => { for (const id of ids) { const t = scene.tiles.get(id); if (t) scene.tiles.splice(scene.tiles.indexOf(t), 1); } };
  scene.updateEmbeddedDocuments = async (type, ups) => { for (const u of ups) { const t = scene.tiles.get(u._id); for (const [k, v] of Object.entries(u)) if (k !== "_id") setPath(t, k, v); } };
  const token = (name, x, y, a, o = {}) => { const t = { id: `t${++N}`, name, x, y, width: 1, height: 1, hidden: false, parent: scene, actor: a, actorId: a.id, texture: { src: `${name}.webp` }, flags: {}, ...o };
    t.update = async (u) => { for (const [k, v] of Object.entries(u)) setPath(t, k, v); }; scene.tokens.push(t); return t; };
  const combat = { id: "c1", started: true, round: 2, scene, combatants: [], flags: {} };
  const join = (...ts) => { for (const t of ts) combat.combatants.push({ tokenId: t.id, token: t }); };
  globalThis.game = { time: { worldTime: 1000 * DAY, calendar: { days: {} } }, scenes: Object.assign(new Coll(scene), { active: scene }), combats: new Coll(combat), macros: new Coll(), modules: { get: (id) => (id === SPLATS ? { active: true } : undefined) } };
  return { scene, token, combat, join };
}
globalThis.Hooks = { on: (h, f) => { (HOOKS[h] ??= []).push(f); } };
globalThis.MalusFight = { tableGM: () => true };
globalThis.MalusNPC = { isGone: (t) => !!t.gone, putAway: async (t, o) => { t.hidden = true; t.gone = true; t.parent.away.push([t.name, o.way]); } };
const M = await import("../../dm-kit/voice/foundry-module/malus-narrator/marks.js");
const API = M.initMarks();
M.S.exists = async () => true;
M.S.lay = async (scene, { tiles }) => ({ ids: tiles.map((t) => { const id = `tile${++N}`; scene.tiles.push({ id, x: t.x, y: t.y, width: t.width, height: t.height, alpha: t.alpha, texture: { src: t.src, tint: t.tint ?? "#ffffff" }, flags: { [MOD]: { mark: t.mark } } }); return id; }) });
const calm = async () => { await M.S.chain; await new Promise((r) => setTimeout(r, 5)); await M.S.chain; };
const list = (scene) => M.dataOf(scene).list;
const kinds = (scene) => list(scene).map((m) => `${m.kind}:${m.stage}`).sort();
const pass = (days) => { game.time.worldTime += days * DAY; };
const end = async (w) => { game.combats.splice(0); fire("deleteCombat", w.combat); await calm(); };

// a fight with two dead Orcs, a dead wolf, a live one, a dead PC, a Critical Wound and a fire
async function fought(o = {}) {
  M.S.notes.clear();
  const w = world(o);
  w.orc1 = w.token("Orc 1", 400, 400, actor({ wounds: 0, conds: ["dead"] }));
  w.orc2 = w.token("Orc 2", 600, 400, actor({ wounds: 0 }));
  w.wolf = w.token("Wolf", 800, 400, actor({ name: "Wolf", wounds: 0, traits: ["Bestial", "Bite (+6)"] }));
  w.alive = w.token("Orc 3", 900, 900, actor({ wounds: 5 }));
  w.out = w.token("Orc 4", 1000, 900, actor({ wounds: 0, conds: ["unconscious"] }));
  w.pc = w.token("Gundrik", 200, 200, actor({ name: "Gundrik", wounds: 0, conds: ["dead"], more: { type: "character" } }));
  w.join(w.orc1, w.orc2, w.wolf, w.alive, w.out, w.pc);
  fire("createItem", { type: "critical", parent: w.orc1.actor });
  fire("createItem", { type: "critical", parent: w.orc1.actor });          // a second on the same square: one pool
  fire("createItem", { type: "critical", parent: w.pc.actor });            // a PC bleeds too; the blood is not the body
  fire("createActiveEffect", { statuses: new Set(["ablaze"]), parent: w.alive.actor });
  fire("malusBlast", { sceneId: w.scene.id, x: 1500, y: 1500, rating: 3 });
  await end(w);
  return w;
}

test("a fight's end lays blood and scorch as Tiles and records each dead NPC; the dead tokens stay while it is fresh", async () => {
  const w = await fought();
  assert.deepEqual(kinds(w.scene), ["blood:wet", "blood:wet", "body:fresh", "body:fresh", "body:fresh", "scorch:black", "scorch:black"]);
  assert.equal(w.scene.tiles.length, 4, "no Tile for a body while its token lies there");
  assert.ok(w.scene.tiles.every((t) => t.flags[MOD].mark.id));
  assert.deepEqual(list(w.scene).filter((m) => m.kind === "body").map((m) => m.name), ["Orc 1", "Orc 2", "Wolf"], "never the PC, the living or the unconscious");
  assert.ok(!w.orc1.hidden && !w.pc.hidden);
  assert.equal(list(w.scene).find((m) => m.kind === "scorch" && m.r === 3).x, 1500);
  assert.deepEqual(w.scene.flags[MOD].bodies, [], "fresh: Reanimate raises the tokens themselves");
  const said = await API.returned(w.scene);
  assert.match(said, /less than a day ago; it looks fresh\): three bodies where they fell \(Orc 1, Orc 2 and Wolf\), fresh blood in two places and two scorch marks\./);
});

test("the round counter's end lays nothing, and nothing is noted with no fight on", async () => {
  const w = world();
  const orc = w.token("Orc", 400, 400, actor({ wounds: 0, conds: ["dead"] }));
  w.join(orc);
  const { isCounter, SCOPE } = await import("../../dm-kit/voice/foundry-module/malus-narrator/rounds-engine.js");
  w.combat.flags = { [SCOPE]: { counter: { why: "a chase" } } };
  assert.ok(isCounter(w.combat));
  await end(w);
  assert.equal(list(w.scene).length, 0);
  game.combats.splice(0);
  fire("createItem", { type: "critical", parent: orc.actor });
  assert.equal(M.S.notes.size, 0);
});

test("two days on in the wild: the dead are put away, not deleted, and lie as marks a Reanimate can raise as Zombies", async () => {
  const w = await fought();
  pass(2);
  const said = await API.returned(w.scene);
  assert.deepEqual(kinds(w.scene), ["blood:dried", "blood:dried", "body:torn", "body:torn", "body:torn", "scorch:black", "scorch:black"]);
  assert.deepEqual(w.scene.away.map((x) => x[0]), ["Orc 1", "Orc 2", "Wolf"]);
  assert.ok(w.orc1.hidden && w.scene.tokens.includes(w.orc1), "hidden, still in the world");
  assert.ok(!w.pc.hidden, "a player character's body is never touched");
  assert.deepEqual(w.scene.flags[MOD].bodies.map((b) => [b.kind, b.n, b.x, b.mark]), [["flesh", 1, 450, true], ["flesh", 1, 650, true], ["flesh", 1, 850, true]]);
  assert.equal(w.scene.tiles.length, 7);
  assert.equal(w.scene.tiles.filter((t) => /art\/body\.svg$/.test(t.texture.src)).length, 2, "each Orc lies as a body, not as its portrait; the Wolf keeps its own picture, darkened");
  assert.match(said, /two days ago; it looks days old\): three bodies, torn by animals, dried blood in two places and two scorch marks\./);
  assert.match(said, /Code took three dead tokens off the map and laid what is left in its place/);
  assert.equal(await API.returned(w.scene).then((s) => /Code took/.test(s)), false, "a second look changes nothing");
});

test("four weeks and a year: bones, the wolf's a heap; then a few scattered bones nobody can raise", async () => {
  const w = await fought();
  pass(28);
  const said = await API.returned(w.scene);
  assert.deepEqual(kinds(w.scene), ["body:bones", "body:bones", "body:bones", "scorch:faded", "scorch:faded"]);
  assert.match(said, /the bones of three, picked clean and two faded scorch marks\. Gone since: the blood\./);
  assert.deepEqual(w.scene.flags[MOD].bodies.map((b) => b.kind), ["bones", "bones", "bones"]);
  const pics = w.scene.tiles.map((t) => t.texture.src);
  assert.equal(pics.filter((p) => /Skeleton_Humanoid/.test(p)).length, 2);
  assert.equal(pics.filter((p) => /Bones_Yellowed_Arranged/.test(p)).length, 1);
  assert.equal(w.scene.tiles.length, 5, "the blood's Tiles are lifted");
  pass(380);
  const later = await API.returned(w.scene);
  assert.deepEqual(kinds(w.scene), ["body:little", "body:little", "body:little"]);
  assert.deepEqual(w.scene.flags[MOD].bodies, []);
  assert.match(later, /about one year ago; it looks years old\): a few scattered bones in three places\./);
  pass(4000);
  assert.match(await API.returned(w.scene), /^Nothing is left of the fight/);
  assert.equal(w.scene.flags[MOD].marks, undefined, "the record is gone with the last mark");
  assert.equal(w.scene.tiles.length, 0);
});

test("a town has cleaned up in a day: the dead taken away, a stain for a week", async () => {
  const w = await fought({ sm: { peopled: true } });
  pass(2);
  const said = await API.returned(w.scene);
  assert.deepEqual(kinds(w.scene), ["blood:stain", "blood:stain", "scorch:faded", "scorch:faded"]);
  assert.match(said, /Somebody has cleaned up: three bodies are gone\./);
  assert.ok(w.orc1.hidden && w.scene.away[0][1] === "taken away after the fight");
  assert.deepEqual(w.scene.flags[MOD].bodies, []);
  pass(6);
  await API.returned(w.scene);
  assert.equal(list(w.scene).length, 0);
});

test("a body raised, healed or taken off the map meanwhile leaves no mark; summon.js's own bodies are left alone", async () => {
  const w = await fought();
  w.scene.flags[MOD].bodies = [{ id: "said1", n: 4, kind: "bones", x: 1, y: 1 }];
  w.orc1.hidden = true;                                  // raised from the dead: summon.js laid it away
  w.orc2.actor.system.status.wounds.value = 6;           // it was not dead after all
  pass(2);
  await API.returned(w.scene);
  assert.deepEqual(list(w.scene).filter((m) => m.kind === "body").map((m) => m.name), ["Wolf"]);
  assert.ok(!w.orc2.hidden);
  assert.deepEqual(w.scene.flags[MOD].bodies.map((b) => b.id).includes("said1"), true);
  // the wolf's remains are raised from the list (summon.js takes its entry off): the mark and its Tile go
  const wolf = list(w.scene).find((m) => m.name === "Wolf");
  w.scene.flags[MOD].bodies = w.scene.flags[MOD].bodies.filter((b) => b.id !== wolf.id);
  await API.returned(w.scene);
  assert.equal(list(w.scene).some((m) => m.kind === "body"), false);
  assert.equal(w.scene.tiles.some((t) => t.flags[MOD].mark.id === wolf.id), false);
  assert.deepEqual(w.scene.flags[MOD].bodies.map((b) => b.id), ["said1"]);
});

test("the DM's word wins: keep, age, clean, clear, place, a broken door", async () => {
  const w = await fought();
  const act = (a) => API.action({ sceneId: w.scene.id, ...a });
  assert.match(await act({ op: "keep", why: "the watch has sealed it" }), /^Kept:/);
  pass(30);
  assert.match(await API.returned(w.scene), /three bodies where they fell.*You said they stay as they are \(the watch has sealed it\)/);
  assert.ok(!w.orc1.hidden);
  assert.match(await act({ op: "door", point: { x: 300, y: 300 }, name: "the cellar door", opened: true }), /Marked: a door broken at the cellar door; it stands open\./);
  assert.match(await act({ op: "door", point: { x: 310, y: 300 } }), /already/);
  assert.match(await act({ op: "age" }), /the bones of three/);
  assert.match(await act({ op: "list" }), /under the sky.*read off the map/s);
  assert.match(await act({ op: "place", people: true }), /A place with people.*your word/s);
  assert.deepEqual(kinds(w.scene), ["door:splinters"], "people have cleared the dead; the door broke today");

  const v = await fought();
  assert.match(await API.action({ sceneId: v.scene.id, op: "clean", why: "the innkeeper" }), /Cleaned up on "The ford": the dead and the wreckage are gone, the stains are left \(the innkeeper\)\. 3 dead tokens put away, not deleted\./);
  assert.deepEqual(kinds(v.scene), ["blood:stain", "blood:stain", "scorch:faded", "scorch:faded"]);
  assert.ok(!v.pc.hidden);
  assert.match(await API.action({ sceneId: v.scene.id, op: "clear" }), /^Cleared:/);
  assert.equal(v.scene.tiles.length, 0);
  assert.equal(v.scene.flags[MOD].marks, undefined);
  assert.match(await API.action({ sceneId: v.scene.id, op: "list" }), /Nothing of a fight lies/);
  assert.match(await API.action({ sceneId: v.scene.id, op: "what" }), /op is list/);
});

test("a map is never fuller than 30 marks: the oldest blood goes first, with its Tile", async () => {
  const w = world();
  const orcs = Array.from({ length: 34 }, (_, i) => w.token(`Orc ${i}`, 100 + i * 200, 100, actor({ wounds: 3 })));
  w.join(...orcs);
  for (const t of orcs) fire("createItem", { type: "critical", parent: t.actor });
  await end(w);
  assert.equal(list(w.scene).length, 30);
  assert.equal(w.scene.tiles.length, 30);
});

test("a picture this PC does not have: the mark and its words stay, nothing is drawn", async () => {
  M.S.exists = async () => false;
  try {
    const w = await fought();
    assert.equal(w.scene.tiles.length, 0);
    assert.match(await API.returned(w.scene), /fresh blood in two places/);
  } finally { M.S.exists = async () => true; }
});

test("remains a Reanimate raised do not come back with the next fight's end or the DM's next word", async () => {
  const w = await fought();
  pass(2);
  await API.returned(w.scene);
  const wolf = list(w.scene).find((m) => m.name === "Wolf");
  w.scene.flags[MOD].bodies = w.scene.flags[MOD].bodies.filter((b) => b.id !== wolf.id);   // summon.js raised it
  assert.match(await API.action({ sceneId: w.scene.id, op: "keep", why: "a test" }), /^Kept/);
  assert.equal(w.scene.flags[MOD].bodies.some((b) => b.id === wolf.id), false);
  assert.equal(list(w.scene).some((m) => m.id === wolf.id), false);
  assert.equal(w.scene.tiles.some((t) => t.flags[MOD].mark.id === wolf.id), false);
  const orc = list(w.scene).find((m) => m.name === "Orc 1");
  w.scene.flags[MOD].bodies = w.scene.flags[MOD].bodies.filter((b) => b.id !== orc.id);
  game.combats.push(w.combat);
  w.combat.combatants = [];
  await end(w);
  assert.equal(list(w.scene).some((m) => m.id === orc.id), false);
  assert.deepEqual(w.scene.flags[MOD].bodies.map((b) => b.where), ["Orc 2"]);
});

test("a body put away wears no fresh bloodsplat over its bones in a Gamemaster's window (#212); one brought back wears its own again", async () => {
  const w = await fought(), kind = (t) => t.flags[SPLATS]?.["bloodsplat-type"];
  w.wolf.flags[SPLATS] = { "bloodsplat-type": "claw", "bloodsplat-index": 3 };     // a kind somebody picked on the token's own sheet
  assert.equal(kind(w.orc1), undefined, "fresh: the splat is what shows the dead");
  pass(2); await API.returned(w.scene);
  assert.ok(w.orc1.hidden && w.orc2.hidden && w.wolf.hidden);
  assert.deepEqual([w.orc1, w.orc2, w.wolf].map(kind), ["none", "none", "none"]);
  assert.ok(!w.alive.flags[SPLATS] && !w.pc.flags[SPLATS], "nobody else's is touched");
  for (const t of [w.orc1, w.wolf]) { t.hidden = false; fire("updateToken", t, { hidden: false }); }
  fire("updateToken", w.alive, { hidden: false });
  await calm();
  assert.deepEqual([w.orc1, w.orc2, w.wolf].map(kind), [undefined, "none", "claw"]);
  assert.equal(w.orc1.flags[MOD].splat, undefined, "and our note of it is gone");
  assert.ok(!w.alive.flags[SPLATS]);
});
