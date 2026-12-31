// Tests for the look of each spell and prayer (2026-12-30, issue #180, brief project-files/briefs/spell-looks.md):
// malus-narrator/spell-looks.js, the table and its look-ups, and what effects.js makes of it (planMagic, build).
// Run anywhere with Node 18+:  node --test tools/test/spell-looks.test.mjs
// spell-list.json: every spell and prayer in Dustin's modules, by name, with what picks its look and no book text or numbers.
// spell-clips.json: how many seconds each animation runs, measured from the pack's own files.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MOD = (f) => pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator", f)).href;
const L = await import(MOD("spell-looks.js"));
const E = await import(MOD("effects.js"));
const D = await import(MOD("effects-data.js"));
const V = await import(pathToFileURL(path.join(ROOT, "dm-kit/build-test/effects-video/shots.mjs")).href);
const json = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, "tools/test", f), "utf8"));
const LIST = json("spell-list.json"), SECONDS = json("spell-clips.json").seconds;
const KEYS = new Set(fs.readFileSync(path.join(ROOT, "project-files/briefs/effects-jb2a-free-keys.txt"), "utf8").split(/\r?\n/).filter(Boolean));

const every = [
  ...Object.entries(L.SETS).flatMap(([lore, set]) => Object.entries(set).map(([kind, pieces]) => [`${lore} ${kind}`, pieces])),
  ...Object.entries(L.SPELLS),
  ...Object.entries(L.GODS).map(([g, x]) => [`a prayer to ${g}`, [...x.light, ...x.hit]]),
];
const spell = (o = {}) => ({ name: "Some New Spell", cn: 3, range: "20 yards", target: "1", ...o });

// ---------- the table ----------
test("every animation is in the free pack's list; one that flies has its lengths for Sequencer to pick from", () => {
  for (const [who, pieces] of [...every, ["a miscast", Object.values(L.MISCASTS)]]) for (const x of pieces) {
    const lengths = ["05ft", "15ft", "30ft", "60ft", "90ft"].filter((n) => KEYS.has(`${x.file}.${n}`));
    assert.ok(KEYS.has(x.file) || (x.on === "shot" && lengths.length >= 4), `${who}: ${x.file}`);
  }
  for (const [k, l] of Object.entries(L.MORE_LORES)) for (const f of [l.circle, l.cast]) if (f) assert.ok(KEYS.has(f), `${k}: ${f}`);
  for (const f of L.lookFiles()) assert.ok(D.databaseNames().includes(f), `the probe asks Sequencer about ${f}`);
});

test("no look is longer than about four seconds, and no clip is asked to run longer than it is", () => {
  for (const [who, pieces] of every) for (const x of pieces) {
    const own = SECONDS[x.file];
    assert.ok(own, `${x.file} has a length in spell-clips.json`);
    const natural = (own * 1000) / (x.rate ?? 1);
    assert.ok(!x.ms || x.ms <= natural + 50, `${who}: ${x.file} runs ${Math.round(natural)} ms, asked for ${x.ms}`);
    const end = (x.after ?? L.AFTER) + (x.ms ?? natural);
    assert.ok(end <= L.LONGEST, `${who}: ${x.file} ends at ${Math.round(end)} ms`);
  }
});

test("each Wind has all seven kinds, each its own; the smaller lores have the five that matter", () => {
  for (const w of ["fire", "heavens", "metal", "beasts", "life", "light", "death", "shadow"]) {
    assert.deepEqual(Object.keys(L.SETS[w]).sort(), ["area", "bless", "curse", "missile", "self", "touch", "ward"], w);
    const looks = Object.values(L.SETS[w]).map((x) => JSON.stringify(x));
    assert.equal(new Set(looks).size, looks.length, `${w}: two kinds alike`);
  }
  for (const [k, set] of Object.entries(L.SETS)) {
    for (const kind of ["missile", "ward", "bless", "curse", "area"]) assert.ok(set[kind]?.length, `${k} ${kind}`);
    assert.ok(D.LORES[k], `${k} is a key of LORES`);
    assert.ok(set.missile.some((x) => x.on === "shot"), `${k}: a missile flies`);
  }
  for (const kind of ["missile", "ward", "self", "touch", "curse", "bless", "area"]) {
    const eight = ["fire", "heavens", "metal", "beasts", "life", "light", "death", "shadow"].map((w) => JSON.stringify(L.SETS[w][kind]));
    assert.equal(new Set(eight).size, 8, `a ${kind} looks different in each Wind`);
  }
});

test("no two hand-picked spells look alike, and each is a spell the books have", () => {
  const seen = new Map();
  for (const [name, pieces] of Object.entries(L.SPELLS)) {
    const k = JSON.stringify(pieces);
    assert.ok(!seen.has(k), `${name} looks like ${seen.get(k)}`);
    seen.set(k, name);
  }
  const books = new Set(LIST.spells.map((s) => L.plain(s.name).replace(/^the /, "")));
  for (const name of [...Object.keys(L.SPELLS), ...L.CURSES, ...L.HELPS]) assert.ok(books.has(L.plain(name).replace(/^the /, "")), name);
  assert.ok(Object.keys(L.SPELLS).length >= 60);
});

test("every spell in his modules finds a look, and every one-god prayer its god's", () => {
  for (const s of LIST.spells) {
    const lore = E.loreKey(E.castLore(s.lore, []));
    assert.ok(L.SETS[lore], `${s.name}: ${s.lore} -> ${lore}`);
    const got = L.spellLook(lore, s);
    assert.ok(got.pieces?.length, s.name);
  }
  const lores = new Set(LIST.spells.map((s) => s.lore).filter((x) => x && !/any|,/i.test(x)));
  for (const l of lores) assert.notEqual(E.loreKey(l), "dark", `${l} has a look of its own`);
  for (const p of LIST.prayers) if (p.god && !p.god.includes(",")) assert.ok(L.GODS[L.godOf(p.god)], `${p.name}: ${p.god}`);
});

// ---------- the look-ups ----------
test("kindOf: from the spell's own data; a curse by the list, or by the Test its effect gives", () => {
  const k = (o) => L.kindOf(spell(o));
  assert.equal(k({ missile: true, area: true }), "missile", "a missile that takes in an area still flies");
  assert.equal(k({ area: true }), "area");
  assert.equal(k({ range: "You", target: "You" }), "self");
  assert.equal(k({ name: "Armour of Something", target: "You" }), "ward");
  assert.equal(k({ range: "Touch" }), "touch");
  assert.equal(k({}), "bless");
  assert.equal(k({ resisted: true }), "curse");
  assert.equal(k({ name: "Curse of Fate" }), "curse");
  assert.equal(k({ name: "Entangle (Life)" }), "curse", "a copy for one Lore");
  assert.equal(k({ name: "Flaming Hearts", area: true }), "bless", "an area that helps the people in it");
  assert.equal(k({ name: "Create Familiar", range: "", target: "" }), "self", "a ritual shows on the one who works it");
  assert.equal(k({ name: "Hex of Mine", range: "", target: "", resisted: true }), "curse");
  assert.equal(L.spellLook("undivided", spell({ name: "Slave to Darkness", range: "Touch" })).pieces, L.SETS.undivided.curse, "a curse by touch, in a lore with no touch of its own");
  for (const n of L.HELPS) assert.ok(LIST.spells.some((s) => s.area && L.kindOf(s) === "bless" && L.plain(s.name) === L.plain(n)), n);
});

test("castLore: the spell's own lore; for an Arcane one, a channelling or a ritual of any or several Lores, the caster's", () => {
  const fire = [{ name: "Arcane Magic (Fire)" }];
  assert.equal(E.castLore("death", fire), "death");
  for (const v of ["", null, "Any", "Any Lore", "Any Lore of the Eight Winds", "Any Dark Lore", "Death, Life, Shadows, Hedgecraft, Witchcraft"]) assert.equal(E.castLore(v, fire), "fire", String(v));
  assert.deepEqual([E.castLore("Any Lore", []), E.castLore("Any Dark Lore", [])], ["", D.LORE_DEFAULT]);
});

test("spellLook: a well-known spell by its name however it is written, any other by its Wind and kind, bigger with its Casting Number", () => {
  for (const n of ["T'Essla's Arc", "T’Essla’s Arc", "t'essla's arc"]) assert.equal(L.spellLook("heavens", spell({ name: n })).pieces, L.SPELLS["T'Essla's Arc"], n);
  assert.equal(L.spellLook("light", spell({ name: "Phâ’s Protection" })).by, "name");
  assert.equal(L.spellLook("big waaagh", spell({ name: "Foot of Gork" })).by, "name");
  assert.equal(L.spellLook("fire", spell({ name: "Dome (Fire)" })).pieces, L.SPELLS.Dome);
  assert.deepEqual([L.spellLook("fire", spell({ missile: true })).by, L.spellLook("fire", spell({ missile: true })).pieces], ["missile", L.SETS.fire.missile]);
  assert.equal(L.spellLook("nurgle", spell({ range: "Touch" })).pieces, L.SETS.nurgle.bless, "a kind a small lore has not got falls to its neighbour");
  assert.deepEqual([0, 1, 4, 5, 8, 9, 12, 13, 90].map(L.sizeOf), [0.8, 1, 1, 1.2, 1.2, 1.45, 1.45, 1.7, 1.7]);
  assert.equal(L.spellLook("fire", null).pieces, L.SETS.fire.touch, "a card that says nothing of the spell");
});

test("godOf: the one god a prayer names; of several, the caster's own from their Bless or Invoke", () => {
  assert.equal(L.godOf("Sigmar"), "sigmar");
  assert.equal(L.godOf("Spider-god"), "spider god");
  const many = "Manann, Morr, Sigmar, Ulric";
  assert.equal(L.godOf(many), "", "several, and no talent to say which");
  assert.equal(L.godOf(many, [{ name: "Bless (Ulric)" }]), "ulric");
  assert.equal(L.godOf(many, [{ name: "Holy Visions" }, { name: "Invoke (Morr)" }]), "morr");
  assert.equal(L.godOf("", [{ name: "Bless (Shallya)" }]), "shallya");
  assert.equal(L.godOf("Taal", [{ name: "Bless (Rhya)" }]), "taal");
  assert.equal(L.godOf("Grungni", [{ name: "Bless (Sigmar)" }]), "", "a god with no look of its own is not taken for the caster's");
});

test("colourOf: a turn round the wheel, the shortest way; a piece that takes the Wind's hue; white and grey Winds lose the colour", () => {
  const F = D.FILTERS;
  assert.equal(L.colourOf({}, "fire", F), undefined);
  assert.deepEqual(L.colourOf({ hue: 205 }, "death", F), { hue: -155 });
  assert.deepEqual(L.colourOf({ wind: 210 }, "fire", F), { hue: 165 });
  assert.deepEqual(L.colourOf({ wind: 210 }, "life", F), { hue: -100 });
  assert.equal(L.colourOf({ wind: 210 }, "heavens", F), undefined, "blue already");
  assert.equal(L.colourOf({ wind: 210 }, "light", F), F.white);
  assert.deepEqual(L.colourOf({ hue: 65, filter: { brightness: 0.7 } }, "necromancy", F), { hue: 65, brightness: 0.7 });
  for (const k of Object.keys(L.SETS)) assert.ok(L.HUES[k] !== undefined, `${k} has a hue`);
});

// ---------- what a cast plays ----------
const facts = (o = {}) => ({ key: "m1", kind: "cast", sceneId: "s1", caster: { tokenId: "C", hidden: false }, actorId: "a1", lore: "fire",
  cast: true, miscast: "", prayed: false, wrath: false, targets: [{ tokenId: "T1" }, { tokenId: "T2" }], ...o });
const parts = (plan) => plan.map((x) => x.part);

test("planMagic: a missile flies to each target, then marks it; the circle comes first and grows with the Casting Number", () => {
  const p = E.planMagic(facts({ spell: spell({ missile: true, cn: 10 }) }));
  assert.deepEqual(parts(p), ["circle", "shot", "shot", "hit", "hit"]);
  assert.deepEqual([p[1].from, p[1].to, p[2].to, p[1].delay], ["caster", "target:0", "target:1", L.AFTER]);
  assert.equal(p[0].scale, D.PIECES.circle.scale * 1.45);
  assert.equal(p[3].scale, 1.2 * 1.45);
  assert.equal(p[1].scale, undefined, "a flight is as long as the way it goes");
  assert.equal(E.planMagic(facts({ lore: "petty", spell: spell({ cn: 0 }) }))[0].scale, 1.2, "a cantrip is small: 1.5 by 0.8");
});

test("planMagic: an area once, in the middle of those it takes in; a spell on oneself at the caster; a blessing on nobody named, on the caster", () => {
  const a = E.planMagic(facts({ spell: spell({ area: true, cn: 6 }) }));
  assert.deepEqual(parts(a), ["circle", "area"]);
  assert.deepEqual(a[1].at, { mid: ["target:0", "target:1"] });
  const alone = E.planMagic(facts({ targets: [], spell: spell({ area: true }) }));
  assert.deepEqual(parts(alone), ["circle"], "nobody named: where it lies is not known (#178 Build 3 will say)");
  const round = E.planMagic(facts({ targets: [], spell: spell({ area: true, range: "You" }) }));
  assert.deepEqual(round.at(-1).at, { mid: ["caster"] }, "an area round the caster");
  const me = E.planMagic(facts({ targets: [{ tokenId: "C" }], spell: spell({ target: "You" }) }));
  assert.ok(me.every((x) => x.at === "caster"));
  const small = E.planMagic(facts({ lore: "undivided", spell: spell({ target: "You" }) }));
  assert.ok(small.every((x) => x.at === "caster"), "a small lore's blessing stands in for its own: still at the caster, not at whoever is targeted");
  const ritual = E.planMagic(facts({ targets: [], spell: spell({ name: "Invocate Daemon", range: "", target: "" }) }));
  assert.ok(ritual.length > 1 && ritual.every((x) => x.at === "caster"), "a ritual shows more than its circle");
  assert.ok(!parts(E.planMagic(facts({ targets: [{ tokenId: "C" }], spell: spell({ missile: true }) }))).includes("shot"), "nothing flies from the caster to the caster");
  const b = E.planMagic(facts({ targets: [], spell: spell() }));
  assert.equal(b[1].at, "caster");
  assert.deepEqual(parts(E.planMagic(facts({ targets: [], spell: spell({ name: "Curse of Fate" }) }))), ["circle"], "a curse on nobody named marks nobody");
});

test("planMagic: nothing at a hidden token, in the middle of an area either; a hidden caster nothing", () => {
  const T = [{ tokenId: "T1", hidden: true }, { tokenId: "T2" }];
  assert.deepEqual(E.planMagic(facts({ targets: T, spell: spell({ missile: true }) })).map((x) => x.to ?? x.at), ["caster", "target:1", "target:1"]);
  assert.deepEqual(E.planMagic(facts({ targets: T, spell: spell({ area: true }) }))[1].at, { mid: ["target:1"] });
  assert.deepEqual(parts(E.planMagic(facts({ targets: [T[0]], spell: spell({ area: true }) }))), ["circle"]);
  assert.deepEqual(E.planMagic(facts({ caster: { tokenId: "C", hidden: true }, spell: spell({ missile: true }) })), []);
});

test("planMagic: an Arcane spell of the hand-picked is turned to its caster's Wind; what flies back flies from the target", () => {
  const dome = (lore) => E.planMagic(facts({ lore, targets: [], spell: spell({ name: "Dome", area: true, range: "You" }) }))[1].filter;
  assert.deepEqual(dome("life"), { hue: 110 - 185 });
  assert.equal(dome("shadow"), D.FILTERS.grey);
  const back = E.planMagic(facts({ lore: "death", targets: [{ tokenId: "T1" }], spell: spell({ name: "Steal Life", missile: true }) })).find((x) => x.part === "shot");
  assert.deepEqual([back.from, back.to], ["target:0", "caster"]);
});

test("planMagic: a miscast in its Wind's colour, after the spell when it was cast as well", () => {
  const m = E.planMagic(facts({ cast: false, miscast: "major", targets: [] }));
  assert.deepEqual(parts(m), ["crackle", "blast"]);
  assert.deepEqual([m[0].delay, m[0].filter], [0, { hue: 165 }]);
  assert.equal(E.planMagic(facts({ lore: "heavens", cast: false, miscast: "minor", targets: [] }))[0].filter, undefined);
  const both = E.planMagic(facts({ miscast: "minor", spell: spell({ missile: true }) }));
  assert.ok(both.at(-1).part === "crackle" && both.at(-1).delay >= 1500);
});

test("planMagic: a prayer has its god's light and mark; a god with none of its own the gold light", () => {
  const pray = (god) => E.planMagic(facts({ kind: "prayer", lore: null, cast: false, prayed: true, god, targets: [{ tokenId: "T1" }] }));
  const s = pray("sigmar");
  assert.deepEqual(parts(s), ["light", "light", "hit"]);
  assert.equal(s[0].file, L.GODS.sigmar.light[0].file);
  assert.equal(s[2].file, L.GODS.sigmar.hit[0].file);
  assert.deepEqual(pray("").map((x) => x.file), [D.PRAYER.light, D.PRAYER.hit]);
  assert.notDeepEqual(pray("ulric"), pray("morr"));
});

test("every shot of the video (each kind, hand-picked spell, god and miscast), as the game plans and builds it: over in time, each area round a caster or on somebody", () => {
  const tok = (id, x) => ({ id, center: { x, y: 0 }, w: 100, h: 100 });
  const list = V.shots(E, D, L).filter((s) => s.look);
  assert.ok(list.length > 200);
  for (const s of list) {
    for (const p of s.plan) {
      const natural = (SECONDS[p.file] * 1000) / (p.rate ?? 1), end = (p.delay ?? 0) + (p.ms ?? natural);
      assert.ok(end <= L.LONGEST || (s.look === "miscast" && end <= 5000), `${s.id}: ${p.file} ends at ${Math.round(end)} ms`);
    }
    const tokens = Object.fromEntries(V.CASTS[s.cast].who.map((w, i) => [w.role, tok(w.role, i * 100)]));
    assert.equal(E.build(s.plan, { Sequence: MockSequence, tokens, users: ["p1"], grid: 100 }).sections.length, s.plan.length, s.id);
  }
  // an area piece lies round the caster only when the spell's range is "You": a hand-picked one needs that, or people to lie on
  for (const s of LIST.spells) {
    const look = L.spellLook(E.loreKey(E.castLore(s.lore, [])), s);
    if (look.by === "name" && s.range === "You") assert.ok(E.planMagic(facts({ lore: s.lore, targets: [], spell: s })).length > 1, `${s.name} shows on the caster with nobody named`);
  }
});

test("magicFacts: the spell's name, number and kind, a prayer's god, from the card; nothing made up when the card has none", () => {
  const card = (cls, item) => ({ id: "m1", type: "test", system: { testData: { preData: { rollClass: cls, item }, result: { castOutcome: "success" }, context: { speaker: {} } } } });
  const item = { _id: "i1", name: "Dart", type: "spell", system: { lore: { value: "petty" }, cn: { value: 0 }, range: { value: "Willpower yards" }, target: { value: "1", aoe: false }, magicMissile: { value: true } } };
  assert.deepEqual(E.magicFacts(card("CastTest", item)).spell, { name: "Dart", cn: 0, range: "Willpower yards", target: "1", area: false, missile: true, resisted: false });
  const resisted = { ...item, effects: [{ system: { transferData: { avoidTest: { value: "script" } } } }] };
  assert.equal(E.magicFacts(card("CastTest", resisted)).spell.resisted, true);
  assert.equal(E.magicFacts(card("CastTest", "i1")).spell, null, "only the item's id: playMagic reads the caster's own");
  assert.equal(E.magicFacts(card("PrayerTest", { name: "Blessing of Battle", type: "prayer", system: { god: { value: "Ulric" } } })).prayer, "Ulric");
});

// ---------- the sequence ----------
class MockSequence {
  constructor() { this.sections = []; }
  effect() { const s = []; this.sections.push(s); const px = new Proxy({}, { get: (_, n) => (...a) => { s.push([n, a]); return px; } }); return px; }
}
const tok = (id, x, y) => ({ id, center: { x, y }, w: 100, h: 100 });
const calls = (s, n) => s.filter(([k]) => k === n).map(([, a]) => a);

test("build: a start time, a speed, a tint, a fall from above; an area in the middle, sized by the grid", () => {
  const tokens = { caster: tok("C", 0, 0), "target:0": tok("T1", 400, 0), "target:1": tok("T2", 600, 200) };
  const seq = E.build([
    { part: "area", file: "x", at: { mid: ["target:0", "target:1"] }, scale: 4, delay: 800, rate: 1.5, tint: "#ff0000", fall: 1200 },
    { part: "area", file: "wall", at: { mid: ["target:0"] }, scale: 3, wide: true },
    { part: "area", file: "gone", at: { mid: ["target:9"] }, scale: 3 },
  ], { Sequence: MockSequence, tokens, users: ["p1"], grid: 100 });
  const [a, w] = seq.sections;
  assert.equal(seq.sections.length, 2, "nobody of the area on the map: left out");
  assert.deepEqual(calls(a, "atLocation"), [[{ x: 500, y: 100 }]]);
  assert.deepEqual([calls(a, "size"), calls(a, "delay"), calls(a, "playbackRate"), calls(a, "tint")], [[[400]], [[800]], [[1.5]], [["#ff0000"]]]);
  assert.equal(calls(a, "scaleIn")[0][1], 1200);
  assert.deepEqual(calls(w, "size"), [[{ width: 300, height: "auto" }]], "a wide picture keeps its shape");
});
