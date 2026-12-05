// Tests for weapon ranges on the map (issue #81, brief project-files/briefs/weapon-ranges.md, "How to check it
// worked", checks 1 to 4): the engine (malus-narrator/ranges-engine.js) against copies of the WFRP4e 10.1.2 code it
// follows, and the module's Foundry side (ranges.js) on a mocked Foundry. Run anywhere with Node 18+:
//   node --test tools/test/*.test.mjs
// The real check is the PC step (dm-kit/build-test/ranges/test-ranges.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MOD = path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator");
const E = await import(pathToFileURL(path.join(MOD, "ranges-engine.js")).href);

// ---------- copies of the system's code (systems/wfrp4e/wfrp4e.js 10.1.2) ----------
// WeaponModel#computeRangeBands (about line 37155), 4e: config.difficultyModifiers[config.rangeModifiers[band]]
const MODS = { pb: 40, short: 20, normal: 0, long: -10, extreme: -30 };
function systemBands(range, { whip = false } = {}) {
  const b = {
    pb: { range: [0, Math.ceil(range / 10)], modifier: MODS.pb, label: "Point Blank" },
    short: { range: [Math.ceil(range / 10) + 1, Math.ceil(range / 2)], modifier: MODS.short, label: "Short Range" },
    normal: { range: [Math.ceil(range / 2) + 1, range], modifier: MODS.normal, label: "Normal" },
    long: { range: [range + 1, range * 2], modifier: MODS.long, label: "Long Range" },
    extreme: { range: [range * 2 + 1, range * 3], modifier: MODS.extreme, label: "Extreme" },
  };
  if (whip) for (const k of Object.keys(b)) b[k].modifier = 0;   // entangling with no ammunition
  return b;
}
// WeaponDialog#_computeRangeModifiers (about line 21460): what the dialog adds for a distance
function dialogAdds(bands, distance, engaged) {
  let currentBand;
  for (const band in bands) {
    if (distance >= bands[band].range[0] && distance <= bands[band].range[1]) { currentBand = band; break; }
  }
  if (engaged) return Math.min(0, bands[currentBand]?.modifier || 0);
  return bands[currentBand]?.modifier || 0;
}
const fixed = (range, o) => E.closeGaps(systemBands(range, o));

// ---------- check 1: the system's bands become five meeting bands ----------
test("check 1: Range 24 gives five bands that meet, with the system's edges, penalties and plain labels", () => {
  const s = E.rangeSpec(fixed(24), { units: "yd", itemName: "Shortbow" });
  assert.equal(s.kind, "increments");
  assert.deepEqual(s.bands.map((b) => [b.min, b.max, b.penalty]), [[0, 3, 40], [3, 12, 20], [12, 24, 0], [24, 48, -10], [48, 72, -30]]);
  assert.deepEqual(s.bands.map((b) => b.label), ["Point Blank · 3 yd · +40", "Short · 12 yd · +20", "24 yd", "Long · 48 yd · –10", "Extreme · 72 yd · –30"]);
  assert.equal(s.itemName, "Shortbow");
  for (let i = 1; i < s.bands.length; i++) assert.equal(s.bands[i].min, s.bands[i - 1].max, "each band starts where the last ends");
  assert.ok(s.bands.every((b) => b.max > b.min), "Range Finder needs max > min");
});

test("check 1: Range 100, a thrown weapon at SB 3 x 2 (6) and Range 1", () => {
  assert.deepEqual(E.rangeSpec(fixed(100)).bands.map((b) => b.max), [10, 50, 100, 200, 300]);
  assert.deepEqual(E.rangeSpec(fixed(6)).bands.map((b) => [b.min, b.max]), [[0, 1], [1, 3], [3, 6], [6, 12], [12, 18]]);
  // Range 1: the system's Short [2, 1] and Normal [2, 1] can never be picked; they are left out
  const one = E.rangeSpec(fixed(1));
  assert.deepEqual(one.bands.map((b) => [b.band, b.min, b.max]), [["pb", 0, 1], ["long", 1, 2], ["extreme", 2, 3]]);
});

test("check 1: a melee weapon, a spell or a trapping has no bands: the none spec, no button", () => {
  for (const bands of [undefined, null, {}, { pb: { range: [0, 1] } }]) {
    const s = E.rangeSpec(bands, { itemName: "Hand Weapon" });
    assert.equal(s.kind, "none");
    assert.equal(s.note, null);
    assert.deepEqual(s.bands, []);
  }
});

test("an Engaged shooter's bands show no bonus (the system adds only penalties)", () => {
  const s = E.rangeSpec(fixed(24), { engaged: true });
  assert.deepEqual(s.bands.map((b) => b.penalty), [0, 0, 0, -10, -30]);
  assert.equal(s.bands[0].label, "Point Blank · 3 yd");
});

// ---------- check 2: the engine adds what the dialog adds, at every tenth of a yard ----------
test("check 2: at every tenth of a yard the engine's modifier is the dialog's, Engaged or not, whip or not", () => {
  for (const range of [1, 6, 24, 100]) {
    for (const whip of [false, true]) {
      const bands = fixed(range, { whip });
      for (const engaged of [false, true]) {
        for (let t = 0; t <= range * 3 * 10 + 25; t++) {
          const d = t / 10;
          const shot = E.shotAt(bands, d, { engaged });
          assert.equal(shot.modifier, dialogAdds(bands, d, engaged), `range ${range} whip ${whip} engaged ${engaged} at ${d}`);
          assert.equal(shot.outOfReach, d > range * 3, `out of reach at ${d}`);
          // the tag Range Finder draws (first band whose max it does not pass) is the same band
          const spec = E.rangeSpec(bands, { engaged });
          const i = spec.bands.findIndex((b, k) => d <= b.max && (k === 0 ? d >= b.min : d > b.min));
          if (d > range * 3) assert.equal(i, -1);
          else assert.equal(spec.bands[i].penalty, shot.modifier, `tag at ${d} for range ${range}`);
        }
      }
    }
  }
});

test("check 2: past Extreme the engine says out of reach, and the warning says so plainly", () => {
  const s = E.shotAt(fixed(24), 80);
  assert.deepEqual(s, { band: null, modifier: 0, outOfReach: true, reach: 72 });
  assert.equal(E.warningText({ target: "Bandit", weapon: "Short Bow", distance: 80, reach: 72 }),
    "Bandit is 80 yd away. Your Short Bow reaches 72 yd at most: the shot cannot reach.");
  assert.equal(E.shotAt(fixed(24), 72).outOfReach, false, "on the edge is still in reach");
});

// ---------- check 3: the fix ----------
test("check 3: the system's own bands leave holes (the bug), the fixed ones none", () => {
  const raw = systemBands(24);
  for (const d of [3.5, 12.4, 24.5, 48.5]) assert.equal(E.bandAt(raw, d), null, `the gap is real at ${d}`);
  const f = fixed(24);
  assert.deepEqual([3.5, 12.4, 24.5, 48.5].map((d) => E.shotAt(f, d).modifier), [20, 0, -10, -30]);
  for (let t = 0; t <= 720; t++) assert.notEqual(E.bandAt(f, t / 10), null, `no hole at ${t / 10}`);
});

test("check 3: an edge distance keeps the nearer band; a fraction above it the next; twice changes nothing", () => {
  const f = fixed(24);
  assert.deepEqual([3, 12, 24, 48, 72].map((d) => E.bandAt(f, d)), ["pb", "short", "normal", "long", "extreme"]);
  assert.deepEqual([3.01, 12.01, 24.01, 48.01].map((d) => E.bandAt(f, d)), ["short", "normal", "long", "extreme"]);
  const again = E.closeGaps(structuredClone(f));
  assert.deepEqual(again, f);
  assert.equal(f.pb.range[0], 0);
  assert.equal(E.closeGaps(undefined), undefined, "no bands (a melee weapon): nothing to do");
});

// ---------- check 4: yards only ----------
test("check 4: a scene in miles, or with no units, gives no rings and the note", () => {
  for (const units of ["mi", "miles", "", "ft"]) {
    const s = E.rangeSpec(fixed(24), { units });
    assert.equal(s.kind, "none");
    assert.equal(s.note, "Ranges show on maps measured in yards");
  }
  for (const units of ["yd", "yds", "Yards", "yard"]) assert.equal(E.rangeSpec(fixed(24), { units }).kind, "increments");
});

test("the list label, numbers and the grid's diagonal rule", () => {
  assert.equal(E.listLabel(E.rangeSpec(fixed(24))), "24 yd (72 max)");
  assert.equal(E.listLabel(E.rangeSpec(fixed(24), { units: "mi" })), "Ranges show on maps measured in yards");
  assert.equal(E.fmtMod(-10), "–10");
  assert.equal(E.fmtMod(40), "+40");
  assert.equal(E.fmtYards(24.04), "24");
  assert.equal(E.fmtYards(24.46), "24.5");
  // ALTERNATING_1 (WFRP4e's default, #83): 3 across and 3 down is 3 + floor(3/2) = 4 squares
  assert.equal(E.cellDistance({ i: 0, j: 0 }, { i: 3, j: 3 }, 2, 4), 8);
  assert.equal(E.cellDistance({ i: 0, j: 0 }, { i: 0, j: 5 }, 2, 4), 10);
  assert.equal(E.cellDistance({ i: 0, j: 0 }, { i: 2, j: 2 }, 2, 0), 4);
});

// ---------- the Foundry side on a mocked Foundry ----------
function mockFoundry() {
  const hooks = { once: {}, on: {} };
  const settings = new Map();
  const notes = [];
  globalThis.Hooks = {
    once: (n, f) => { (hooks.once[n] ??= []).push(f); },
    on: (n, f) => { (hooks.on[n] ??= []).push(f); },
  };
  class WeaponModel { constructor(range) { this.range = range; } computeRangeBands() { return systemBands(this.range); } }
  class Actor {
    constructor(o) { Object.assign(this, o); }
    async setupWeapon(weapon, context) { return { weapon, context }; }
  }
  globalThis.CONFIG = { Item: { dataModels: { weapon: WeaponModel } }, Actor: { documentClass: Actor } };
  globalThis.ui = { notifications: { warn: (t) => notes.push(t) } };
  const grid = { isSquare: true, diagonals: 4, size: 100, distance: 2,
    getOffset: ({ x, y }) => ({ i: Math.floor(y / 100), j: Math.floor(x / 100) }),
    measurePath: ([a, b]) => ({ distance: E.cellDistance({ i: Math.floor(a.y / 100), j: Math.floor(a.x / 100) }, { i: Math.floor(b.y / 100), j: Math.floor(b.x / 100) }, 2, 4) }) };
  globalThis.canvas = { grid, scene: { grid: { units: "yd" } } };
  const modules = new Map([["range-finder", { active: true, version: "1.0.3" }]]);
  globalThis.game = {
    user: { targets: new Set() },
    modules: { get: (id) => modules.get(id) },
    settings: {
      register: (m, k, o) => settings.set(`${m}.${k}`, o.default),
      get: (m, k) => settings.get(`${m}.${k}`),
      set: async (m, k, v) => { settings.set(`${m}.${k}`, v); return v; },
    },
  };
  return { hooks, settings, notes, WeaponModel, Actor, modules };
}
const tokenAt = (name, i, j) => ({ name, center: { x: j * 100 + 50, y: i * 100 + 50 }, document: { name } });
const weapon = (range, name = "Short Bow", actor) => ({ type: "weapon", name, uuid: `Actor.a.Item.${name}`, actor, system: { range: { bands: fixed(range) } } });

const M = mockFoundry();
const R = await import(pathToFileURL(path.join(MOD, "ranges.js")).href + "?mock");

test("at init the band wrap goes on once and closes the gaps; the warning wraps setupWeapon once", async () => {
  for (const f of M.hooks.once.init) f();
  for (const f of M.hooks.once.init) f();   // a second run wraps nothing twice
  const bands = new M.WeaponModel(24).computeRangeBands();
  assert.deepEqual(bands.short.range, [3, 12]);
  assert.equal(new M.WeaponModel(24).computeRangeBands().long.range[0], 24);
  assert.equal(R.health().gapFix, true);
  assert.equal(M.settings.get("malus-narrator.rangesLookSet"), false);
  // a system with no computeRangeBands: said, not thrown
  assert.equal(R.wrapBands({ Item: { dataModels: { weapon: class {} } } }), false);
  assert.match(R.health().gapFixWhy, /system changed/);
  R.wrapBands();   // back on for the tests below
});

test("Range Finder's hook registers our adapter for wfrp4e", () => {
  const got = [];
  for (const f of M.hooks.once["rangeFinder.registerAdapters"]) f({ registerAdapter: (id, a) => got.push([id, a]) });
  assert.equal(got.length, 1);
  assert.equal(got[0][0], "wfrp4e");
  assert.equal(got[0][1].id, "malus-wfrp4e");
  assert.equal(R.health().adapter, true);
});

test("specFor: a bow gets its bands; Engaged drops the bonuses; a melee weapon none; a scene in miles the note", () => {
  const actor = { statuses: new Set() };
  const bow = weapon(24, "Short Bow", actor);
  const s = R.adapter.specFor({ actor, token: tokenAt("Miri", 5, 5), item: bow });
  assert.equal(s.bands.length, 5);
  assert.equal(s.bands[0].penalty, 40);
  actor.statuses.add("engaged");
  assert.equal(R.adapter.specFor({ actor, item: bow }).bands[0].penalty, 0);
  assert.equal(R.adapter.specFor({ actor, item: { type: "weapon", name: "Sword", system: { range: {} } } }).kind, "none");
  assert.equal(R.adapter.specFor({ actor, item: bow, units: "mi" }).note, "Ranges show on maps measured in yards");
});

test("cellMeasure measures from the square the shooter's centre is in; distance is centre to centre", () => {
  const actor = { statuses: new Set() };
  const s = R.adapter.specFor({ actor, token: tokenAt("Miri", 5, 5), item: weapon(24, "Bow", actor) });
  const m = R.adapter.cellMeasure(s, 2);
  assert.equal(m({ i: 0, j: 0 }, { i: 5, j: 9 }), 8, "from (5,5), not from the origin square given");
  assert.equal(m.bandSensitive(), false);
  assert.equal(R.adapter.distance(tokenAt("a", 0, 0), tokenAt("b", 0, 12)), 24);
});

test("the sheet row: only an owner gets a button, on an item of that actor; the list holds every weapon with bands", () => {
  const row = R.adapter.rows[0];
  assert.deepEqual(row.hooks, ["renderStandardWFRP4eActorSheet"]);
  const bow = weapon(24, "Bow"), sword = { type: "weapon", name: "Sword", uuid: "x.Sword", system: { range: {} } };
  const actor = { isOwner: true, items: [bow, sword] };
  const el = { dataset: { uuid: bow.uuid }, querySelector: () => null };
  assert.equal(row.resolve(el, { actor }).item, bow);
  assert.equal(row.resolve(el, { actor: { ...actor, isOwner: false } }), null, "not their character: no button");
  assert.deepEqual(R.adapter.listItems(actor).map((e) => e.item.name), ["Bow"]);
  assert.equal(R.adapter.rangeLabel(R.adapter.specFor({ actor, item: bow })), "24 yd (72 max)");
});

test("check 13 (mocked): an attack past Extreme warns the shooter once and still rolls; in reach, nothing", async () => {
  M.notes.length = 0;
  const shooter = tokenAt("Miri", 0, 0);
  const actor = new M.Actor({ statuses: new Set(), getActiveTokens: () => [shooter] });
  const bow = weapon(24, "Short Bow", actor);
  const far = tokenAt("Bandit", 0, 40);          // 80 yd
  const r = await actor.setupWeapon(bow, { targets: [far] });
  assert.equal(r.weapon, bow, "the roll goes through");
  assert.deepEqual(M.notes, ["Bandit is 80 yd away. Your Short Bow reaches 72 yd at most: the shot cannot reach."]);
  await actor.setupWeapon(bow, { targets: [tokenAt("Bandit", 0, 30)] });   // 60 yd: Extreme, in reach
  game.user.targets = new Set([far]);
  await actor.setupWeapon(bow, {});                                           // the player's own target
  await actor.setupWeapon(bow, { skipTargets: true });                        // a defence: no target read
  assert.equal(M.notes.length, 2);
  game.user.targets = new Set();
});

test("the weapon dialog gets the same line at the top of its form", () => {
  const shooter = tokenAt("Miri", 0, 0);
  const actor = { statuses: new Set(), getActiveTokens: () => [shooter] };
  const added = [];
  const form = { prepend: (p) => added.push(p) };
  const root = { querySelector: (sel) => (sel === "form" ? form : null), ownerDocument: { createElement: () => ({ style: {} }) } };
  Object.setPrototypeOf(root, (globalThis.HTMLElement ??= class {}).prototype);
  R.onDialogRender({ actor, weapon: weapon(24, "Short Bow", actor), data: { targets: [tokenAt("Bandit", 0, 40)] } }, root);
  assert.equal(added.length, 1);
  assert.equal(added[0].className, "malus-range-warn");
  assert.match(added[0].textContent, /cannot reach/);
});

test("check 15 (mocked): the first load sets outline only and remembers; a later pick is kept", async () => {
  assert.equal(await R.setLookOnce(), "outline set");
  assert.equal(M.settings.get("range-finder.bandStyle"), "outline");
  await game.settings.set("range-finder", "bandStyle", "fill");
  assert.equal(await R.setLookOnce(), "set before");
  assert.equal(M.settings.get("range-finder.bandStyle"), "fill");
  M.modules.get("range-finder").active = false;
  assert.equal(await R.setLookOnce(), "Range Finder is off");
});

test("an Engaged status put on or taken off marks the actor once, by the user who did it, so the tags follow", () => {
  const ups = [];
  const actor = { documentName: "Actor", statuses: new Set(["engaged"]), update: async (u) => { ups.push(u); } };
  const eff = { statuses: new Set(["engaged"]), parent: actor };
  game.user.id = "me";
  assert.equal(R.onEngagedEffect(eff, {}, "me"), true);
  assert.deepEqual(ups, [{ "flags.malus-narrator.rangesEngaged": true }]);
  assert.equal(R.onEngagedEffect(eff, {}, "someone else"), false, "another user's change: their window marks it");
  assert.equal(R.onEngagedEffect({ statuses: new Set(["prone"]), parent: actor }, {}, "me"), false);
  assert.equal(ups.length, 1);
  assert.ok(M.hooks.on.createActiveEffect.includes(R.onEngagedEffect) && M.hooks.on.deleteActiveEffect.includes(R.onEngagedEffect));
});
