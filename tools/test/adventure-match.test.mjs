// Tests for the adventure loader's match.mjs and build-change.mjs (adventure loader Build 1; brief
// project-files/briefs/adventure-loader.md, section 2 steps 3 and 5). Made-up index, blocks and cast
// (tools/test/adventure-fixture.mjs). Run anywhere with Node 18+:  node --test tools/test/
import { test } from "node:test";
import assert from "node:assert/strict";
import { matchCast, matchItem } from "../adventure/match.mjs";
import { buildChange, finalName, woundsByFormula, ratingStyle } from "../adventure/build-change.mjs";
import { lint } from "../world-cli/runner.mjs";
import { loadRegistry, makeRules } from "../world-cli/rules.mjs";
import { CAST_IN, FIND, INDEX, METHODS_PASSED, SLUG, TITLE } from "./adventure-fixture.mjs";

const ALIASES = { Sword: "Hand Weapon" };
const registry = loadRegistry();
const rules = makeRules(registry);
const matched = () => matchCast(CAST_IN, FIND, INDEX, { title: TITLE, aliases: ALIASES });
const pack = { slug: SLUG, title: TITLE, loader: "1" };

test("an item is found by its exact name, a grouped skill by its base, a sword by the Core's own word", () => {
  const sk = matchItem(INDEX, "skills", { printed: "Melee (Basic) 51", name: "Melee", spec: "Basic", value: "51" });
  assert.deepEqual([sk.from, sk.total, sk.characteristic, sk.spec], [{ pack: "wfrp4e-core.items", name: "Melee (Basic)" }, 51, "ws", undefined]);
  const lore = matchItem(INDEX, "skills", { printed: "Lore (Made-up Town) 37", name: "Lore", spec: "Made-up Town", value: "37" });
  assert.deepEqual([lore.from.name, lore.name, lore.spec, lore.characteristic, finalName(lore)], ["Lore ()", "Lore", "Made-up Town", "int", "Lore (Made-up Town)"],
    "a specialisation with no entry of its own comes from the Core's blank grouped entry, under its printed name");
  const sw = matchItem(INDEX, "trappings", { printed: "Sword", name: "Sword" }, { aliases: ALIASES });
  assert.equal(sw.from.name, "Hand Weapon");
  assert.match(sw.alias, /Sword is a Hand Weapon/);
  const claws = matchItem(INDEX, "traits", { printed: "Weapon (Claws) +8", name: "Weapon", spec: "Claws", value: "+8" });
  assert.deepEqual([claws.from.name, claws.spec, claws.label, finalName(claws)], ["Weapon", "+8", "Claws", "Weapon (Claws)"]);
  const ranged = matchItem(INDEX, "traits", { printed: "Ranged +6 (20)", name: "Ranged", spec: "20", value: "+6" });
  assert.deepEqual([ranged.from.name, ranged.name, ranged.spec, finalName(ranged)], ["Ranged (Range)", "Ranged", "+6", "Ranged (20)"],
    "a trait the Core keeps under one placeholder name, named as the bestiaries name theirs");
});

test("a labelled trait is the base's own of its kind, renamed, and each base item is claimed once", () => {
  const blk = { ...FIND.blocks[0], line: 200, end_line: 205, lists: { traits: [
    { printed: "Weapon (Claws) +8", name: "Weapon", spec: "Claws", value: "+8" }, { printed: "Weapon (Tail) +6", name: "Weapon", spec: "Tail", value: "+6" }] } };
  const rec = { name: "Made-up Clawed", card: null, count: 1, block: { lines: [200, 205], page: 9 }, actor: { how: "book block", base: { name: "Human" } }, folder: `Adventures/${TITLE}` };
  const { cast } = matchCast([rec], { blocks: [blk] }, INDEX, { title: TITLE });
  const [claws, tail] = cast[0].actor.items;
  assert.deepEqual([claws.onBase, claws.baseItem, tail.onBase], [true, "Weapon", undefined]);
  const { change, problems } = buildChange({ pack, cast, index: INDEX, methods: METHODS_PASSED, date: "2026-11-23" });
  assert.deepEqual(problems, []);
  const up = change.steps.find((s) => s.note === "Weapon (Claws) +8");
  assert.deepEqual([up.command, up.params.itemId.$id["actor.item"], up.params.patch.name], ["actor.item.update", "Weapon", "Weapon (Claws)"]);
  const imp = change.steps.find((s) => s.note === "Weapon (Tail) +6");
  assert.deepEqual([imp.command, imp.params.patch.name], ["actor.item.import-from-compendium", "Weapon (Tail)"]);
  assert.ok(!change.steps.some((s) => s.remove && /^trait Weapon:/.test(s.note)), "the base's Weapon is kept: the claws update it");
});

test("two packs with one name: the Core's is taken, and it says so", () => {
  const d = matchItem(INDEX, "trappings", { printed: "Dagger", name: "Dagger" });
  assert.equal(d.from.pack, "wfrp4e-core.items");
  assert.match(d.note, /2 entries named "Dagger"; took wfrp4e-core's/);
});

test("not owned: a trait is a gap, a trapping is made plain, coin is skipped, a question-asker is marked", () => {
  const { cast, report } = matched();
  const brute = cast.find((r) => r.name === "Made-up Brute");
  const by = (p) => brute.actor.items.find((x) => x.printed === p);
  assert.equal(by("Fly 10").from, null);
  assert.equal(by("Fly 10").make, undefined);
  assert.equal(by("Toll box").make, "trapping");
  assert.ok(by("26 Silver Shillings").skip);
  assert.equal(by("Acute Sense (Sight)").asks, true);
  assert.equal(by("Weapon +8").onBase, true);
  assert.deepEqual(report.gaps, [{ cast: "Made-up Brute", kind: "trait", item: "Fly 10" }]);
});

test("unchanged from a bestiary only when every number agrees; otherwise the book's block on that entry", () => {
  const { cast, report } = matched();
  const wolf = cast.find((r) => r.name === "Made-up Wolf").actor;
  assert.deepEqual({ how: wolf.how, from: wolf.from }, { how: "unchanged", from: { pack: "wfrp4e-core.bestiary", name: "Made-up Wolf" } });
  assert.deepEqual(wolf.numbers, FIND.blocks[1].numbers, "an unchanged record keeps the book's printed numbers, for the check");
  const old = cast.find((r) => r.name === "Made-up Old Wolf").actor;
  assert.equal(old.how, "book block");
  assert.match(old.note, /differ from Made-up Wolf's \(ws, t, w\)/);
  assert.equal(old.numbers.w, 14);
  assert.equal(report.unchanged, 1);
  assert.equal(report.toBook, 1);
  assert.equal(cast.find((r) => r.name === "Made-up Ferry Girl").actor, null, "a person with no block keeps no actor");
});

test("a block that is not there is a problem, never a guess", () => {
  const { report } = matchCast([{ ...CAST_IN[0], block: { lines: [90, 95], page: 4 } }], FIND, INDEX, { title: TITLE });
  assert.match(report.problems[0], /no stat block found at lines 90-95/);
});

test("wounds by the Core sum, Hardy and Size included", () => {
  assert.equal(woundsByFormula({ s: 43, t: 38, wp: 36 }), 4 + 6 + 3);
  assert.equal(woundsByFormula({ s: 43, t: 38, wp: 36 }, [{ kind: "talent", name: "Hardy", times: 1 }]), 16);
  assert.equal(woundsByFormula({ s: 50, t: 50, wp: 20 }, [{ kind: "trait", name: "Size", spec: "Large" }]), (5 + 10 + 2) * 2);
});

test("the change file refuses until the stat block trial has passed", () => {
  const { cast } = matched();
  assert.throws(() => buildChange({ pack, cast, index: INDEX, methods: { ...METHODS_PASSED, trial: null }, date: "2026-11-23" }), /stat block trial has not passed/);
});

test("the change file passes the runner's lint and checks every number", () => {
  const { cast } = matched();
  const { change, gaps, problems, file } = buildChange({ pack, cast, index: INDEX, methods: METHODS_PASSED, date: "2026-11-23" });
  assert.deepEqual(problems, []);
  assert.equal(file, "2026-11-23-load-made-up-toll-actors.json");
  const r = lint(change, { registry, rules, fileName: file });
  assert.deepEqual(r.errors, []);
  assert.deepEqual(r.warnings, []);
  assert.equal(change.check.length, 3, "one check per sheet: the brute, the wolf, the old wolf");
  for (const c of change.check) assert.equal(Object.keys(c.expect.equals).length, 12);
  // a gap for the trait nobody owns, a hand for the talent that asks
  assert.deepEqual(gaps.map((g) => [g.kind, g.item]), [["item", "Fly 10"], ["hand", "Acute Sense (Sight)"]]);
});

test("the brute's sheet: the book's numbers less what its talents add, its base's extras taken off", () => {
  const { cast } = matched();
  const { change } = buildChange({ pack, cast, index: INDEX, methods: METHODS_PASSED, date: "2026-11-23" });
  const imp = change.steps.find((s) => s.id === "a-made-up-brute");
  assert.equal(imp.params.patch.name, `Made-up Brute (${TITLE})`);
  assert.equal(imp.params.patch.system.characteristics.s.initial, 43 - 5, "Very Strong adds 5 to S");
  assert.equal(imp.params.patch.system.characteristics.ws.initial, 41);
  assert.equal(imp.params.patch.system.details.move.value, 4);
  assert.equal(imp.params.patch.system.status, undefined, "13 is the Core sum for these numbers: automatic Wounds stay on");
  assert.deepEqual(imp.params.patch.flags.world, { adventure: SLUG, adventureLoader: "1", adventureCast: "Made-up Brute" });
  const notes = change.steps.filter((s) => s.id.startsWith("a-made-up-brute-")).map((s) => s.note ?? s.command);
  assert.ok(change.steps.some((s) => s.remove && /Leather Jack/.test(s.note)), "the base's jerkin goes: the book's block has none");
  assert.ok(!change.steps.some((s) => s.remove && /Hand Weapon/.test(s.note)), "the base's Hand Weapon stays: the book's sword is one");
  assert.ok(change.steps.some((s) => s.command === "actor.item.update" && s.note === "Charm: the base's, not in the book's block"), "a base skill not in the block goes back to no advances");
  const melee = change.steps.find((s) => s.note === "Melee (Basic) 51");
  assert.equal(melee.command, "actor.item.update", "the base already has the skill");
  assert.equal(melee.params.patch.system.advances.value, 10);
  const lore = change.steps.find((s) => s.note === "Lore (Made-up Town) 37");
  assert.equal(lore.command, "actor.item.import-from-compendium");
  assert.equal(lore.params.patch.name, "Lore (Made-up Town)");
  assert.equal(lore.params.patch.system.advances.value, 10);
  const weap = change.steps.find((s) => s.note === "Weapon +8");
  assert.equal(weap.params.patch.system.specification.value, "+4", "the Rating less SB 4, with a plus as the fixture's compendium writes it");
  assert.equal(change.steps.find((s) => s.note === "Dealmaker 2").params.patch.system.advances.value, 2);
  assert.match(change.steps.find((s) => /^Toll box/.test(s.note ?? "")).command, /actor\.item\.create/);
  assert.ok(notes.length > 5);
});

test("Wounds the Core sum does not give are set by hand, with automatic Wounds off", () => {
  const { cast } = matched();
  const { change } = buildChange({ pack, cast, index: INDEX, methods: METHODS_PASSED, date: "2026-11-23" });
  const old = change.steps.find((s) => s.id === "a-made-up-old-wolf");
  assert.deepEqual(old.params.patch.system.status, { wounds: { value: 14, max: 14 } });
  assert.equal(old.params.patch.system.settings.autoCalc.wounds, false);
  const wolf = change.steps.find((s) => s.id === "a-made-up-wolf");
  assert.equal(wolf.params.patch.system, undefined, "an unchanged entry is imported as it is");
});

test("no bestiary's own numbers go in a change file: a creature with no block in the book is checked by being there", () => {
  const { cast } = matched();
  const bare = { name: "Made-up Wolf pack", card: null, count: 2, block: null, actor: { how: "unchanged", from: { pack: "wfrp4e-core.bestiary", name: "Made-up Wolf" } }, folder: `Adventures/${TITLE}` };
  const { change, problems, file } = buildChange({ pack, cast: [...cast, bare], index: INDEX, methods: METHODS_PASSED, date: "2026-11-23" });
  assert.deepEqual(problems, []);
  assert.deepEqual(lint(change, { registry, rules, fileName: file }).errors, []);
  const c = change.check.find((x) => x.note.startsWith("Made-up Wolf pack"));
  assert.deepEqual(c.expect, { exists: "actor.system.characteristics.ws.value" });
  // the index's own numbers for the Human, the base, appear nowhere: only the book's
  const text = JSON.stringify(change);
  for (const k of ["ws", "bs", "t", "i", "fel"]) assert.ok(!text.includes(`"initial":${INDEX.packs["wfrp4e-core.bestiary"].entries[0].ch[k]},`), k);
  assert.ok(!/"\+5"/.test(text), "the Human's own Weapon rating is not written");
});

test("the data way reads the entry and makes the item from it, then sets its value", () => {
  const { cast } = matched();
  const methods = { ...METHODS_PASSED, byKind: { skill: "data" } };
  const { change } = buildChange({ pack, cast, index: INDEX, methods, date: "2026-11-23" });
  const i = change.steps.findIndex((s) => s.note === "Lore (Made-up Town) 37");
  assert.equal(change.steps[i - 1].read, "compendium.get");
  assert.deepEqual(change.steps[i].params.data.system, { $from: `${change.steps[i].id}-src.entry.system` });
  assert.equal(change.steps[i + 1].params.patch.system.advances.value, 10);
  assert.deepEqual(lint(change, { registry, rules, fileName: "2026-11-23-load-made-up-toll-actors.json" }).errors, []);
});

test("rating style is read from the bestiary entries", () => {
  assert.equal(ratingStyle(INDEX, "Bite"), "plus");
  assert.equal(ratingStyle(INDEX, "Armour"), null);
});

test("the committed index holds names only; the details file adds the numbers, and must be from the same run", async () => {
  const { mkdtempSync, writeFileSync } = await import("node:fs");
  const os = await import("node:os");
  const path = await import("node:path");
  const { loadIndex } = await import("../adventure/pack.mjs");
  const d = mkdtempSync(path.join(os.tmpdir(), "adv-index-"));
  const names = { version: 1, made: "2026-11-23T00:00:00Z", packs: { "x.bestiary": { module: "x", type: "Actor", entries: [{ n: "Made-up Wolf", t: "creature" }] } } };
  const details = { version: 1, made: names.made, packs: { "x.bestiary": [{ n: "Made-up Wolf", t: "creature", m: 8, w: 10, ch: { ws: 40 } }] } };
  writeFileSync(path.join(d, "i.json"), JSON.stringify(names));
  writeFileSync(path.join(d, "d.json"), JSON.stringify(details));
  assert.deepEqual(loadIndex(path.join(d, "i.json"), { details: path.join(d, "d.json") }).packs["x.bestiary"].entries[0], { n: "Made-up Wolf", t: "creature", m: 8, w: 10, ch: { ws: 40 } });
  assert.equal(loadIndex(path.join(d, "i.json"), { details: path.join(d, "none.json") }).packs["x.bestiary"].entries[0].ch, undefined);
  assert.throws(() => loadIndex(path.join(d, "i.json"), { details: path.join(d, "none.json"), needDetails: true }), /stage compendium-details\.json/);
  writeFileSync(path.join(d, "d.json"), JSON.stringify({ ...details, made: "2026-11-24T00:00:00Z" }));
  assert.throws(() => loadIndex(path.join(d, "i.json"), { details: path.join(d, "d.json") }), /not from the same run/);
});

test("the trial names its own folders, and the check looks there", () => {
  const { cast } = matched();
  const { change } = buildChange({ pack, cast, index: INDEX, methods: METHODS_PASSED, date: "2026-11-23", folders: ["Adventure loader trial", "Ladder"] });
  assert.deepEqual(change.steps.slice(0, 2).map((s) => s.params.data.name), ["Adventure loader trial", "Ladder"]);
  assert.ok(change.check.every((c) => c.params.actorId.$id.in === "Ladder"));
});

test("the map folder file moves each prepared place into Places/<Title>, and lints clean", async () => {
  const { mapFolderChange } = await import("../adventure/build-change.mjs");
  const prepare = [{ scene: "s01", place: "The Made-up Toll", call: { action: "open", place: "The Made-up Toll", map: "town-street", go: false } },
    { scene: "s03", place: "The Made-up Cellar", call: { action: "make", place: "The Made-up Cellar", kind: "cave", go: false } }];
  const { change, file } = mapFolderChange({ pack, prepare, date: "2026-11-23" });
  assert.equal(file, "2026-11-23-load-made-up-toll-map-folder.json");
  assert.deepEqual(change.steps.filter((s) => s.command === "scene.update").map((s) => s.params.sceneId.$id), [{ scene: "The Made-up Toll" }, { scene: "The Made-up Cellar" }]);
  assert.deepEqual(change.check.map((c) => [c.read, c.params.sceneId.$id, c.expect.equals["scene.name"]]),
    [["scene.get", { scene: "The Made-up Toll", in: TITLE }, "The Made-up Toll"], ["scene.get", { scene: "The Made-up Cellar", in: TITLE }, "The Made-up Cellar"]]);
  assert.equal(change.steps[1].params.data.name, TITLE);
  assert.deepEqual(lint(change, { registry, rules, fileName: file }).errors, []);
  assert.equal(mapFolderChange({ pack, prepare: [], date: "2026-11-23" }), null);
});

test("extra: the book's words for one creature outside its block join its lists and stand over its numbers", () => {
  const rec = { name: "Made-up Long-legged Wolf", card: null, count: 1, block: { lines: [30, 33], page: 2 },
    extra: { lines: [40, 42], page: 2, numbers: { m: 10 }, lists: { traits: [{ printed: "Weapon +7", name: "Weapon", value: "+7" }] } },
    actor: { how: "book block", base: { name: "Made-up Wolf" } }, folder: `Adventures/${TITLE}` };
  const { cast, report } = matchCast([rec], FIND, INDEX, { title: TITLE });
  const a = cast[0].actor;
  assert.deepEqual(report.problems, []);
  assert.equal(a.numbers.m, 10, "the prose's Movement stands over the block's");
  assert.equal(a.numbers.ws, 40, "the rest are the block's");
  const w = a.items.find((x) => x.printed === "Weapon +7");
  assert.deepEqual([w.from?.name, w.spec, w.outside], ["Weapon", "+7", [40, 42]]);
  assert.ok(a.items.find((x) => x.printed === "Bite +6" && !x.outside), "the block's own items stay");
});

test("extra.instead: a slip of print is read as what it is, a thing that is no item is left off with why", () => {
  const rec = { name: "Made-up Misprinted Wolf", card: null, count: 1, block: { lines: [30, 33], page: 2 },
    extra: { lines: [30, 33], page: 2, instead: [
      { list: "traits", printed: "Bite +6", why: "a made-up slip", as: [{ printed: "Weapon (Teeth) +6", name: "Weapon", spec: "Teeth", value: "+6" }, { list: "skills", printed: "Melee (Basic) 41", name: "Melee", spec: "Basic", value: "41" }] },
      { list: "traits", printed: "Not There", why: "nothing to read" }] },
    actor: { how: "book block", base: { name: "Made-up Wolf" } }, folder: `Adventures/${TITLE}` };
  const { cast, report } = matchCast([rec], FIND, INDEX, { title: TITLE });
  const items = cast[0].actor.items;
  assert.ok(!items.some((x) => x.printed === "Bite +6"));
  assert.ok(items.some((x) => x.kind === "trait" && x.printed === "Weapon (Teeth) +6" && x.from) && items.some((x) => x.kind === "skill" && x.total === 41));
  assert.match(report.problems.join(), /"traits Not There", which the block at line \d+ does not have/);
  rec.extra.instead = [{ list: "traits", printed: "Bite +6", why: "a joke, not a trait" }];
  const left = matchCast([rec], FIND, INDEX, { title: TITLE });
  assert.deepEqual(left.report.problems, []);
  assert.deepEqual(left.cast[0].actor.items.find((x) => x.printed === "Bite +6"), { kind: "trait", printed: "Bite +6", from: null, skip: "a joke, not a trait" });
});

test("extra.instead: a long printed item by its first words, a whole list written as sentences by *", () => {
  const go = (instead) => matchCast([{ name: "Made-up Wolf of Words", card: null, count: 1, block: { lines: [30, 33], page: 2 },
    extra: { lines: [30, 33], page: 2, instead }, actor: { how: "book block", base: { name: "Made-up Wolf" } } }], FIND, INDEX, { title: TITLE });
  const short = go([{ list: "traits", printed: "Bi...", why: "made up" }]);
  assert.deepEqual(short.report.problems, []);
  assert.deepEqual(short.cast[0].actor.items.find((x) => x.skip), { kind: "trait", printed: "Bi...", from: null, skip: "made up" });
  const all = go([{ list: "traits", printed: "*", why: "made up", as: [{ printed: "Weapon +7", name: "Weapon", value: "+7" }] }]);
  assert.deepEqual(all.cast[0].actor.items.filter((x) => x.kind === "trait").map((x) => x.printed), ["Weapon +7"]);
  const gone = go([{ list: "traits", printed: "*", why: "all a joke" }]);
  assert.deepEqual(gone.cast[0].actor.items.filter((x) => x.kind === "trait"), [{ kind: "trait", printed: "*", from: null, skip: "all a joke" }]);
  const moved = go([{ list: "traits", printed: "*", why: "made up", as: [{ list: "skills", printed: "Melee (Basic) 41", name: "Melee", spec: "Basic", value: "41" }] }]);
  assert.ok(moved.cast[0].actor.items.some((x) => x.kind === "skill" && x.total === 41) && !moved.cast[0].actor.items.some((x) => x.kind === "trait"));
  assert.match(go([{ list: "spells", printed: "*", why: "none there" }]).report.problems.join(), /"spells \*", which the block/);
});

test("coin is skipped however it is counted", () => {
  for (const printed of ["20 shillings", "1d10 Silver Shillings", "2 GC 17 shillings and 45d", "12 shillings and 32d"]) {
    const rec = { name: "Made-up Payer", card: null, count: 1, block: { lines: [30, 33], page: 2 }, extra: { lines: [30, 33], page: 2, lists: { trappings: [{ printed, name: printed }] } },
      actor: { how: "book block", base: { name: "Made-up Wolf" } } };
    assert.equal(matchCast([rec], FIND, INDEX, { title: TITLE }).cast[0].actor.items.find((x) => x.printed === printed).kind, "money", printed);
  }
});

test("a grouped skill printed bare comes from the blank grouped entry, under its printed name", () => {
  const lore = matchItem(INDEX, "skills", { printed: "Lore 37", name: "Lore", value: "37" });
  assert.deepEqual([lore.from.name, lore.name, finalName(lore)], ["Lore ()", "Lore", "Lore"]);
  const rec = { name: "Made-up Bare", card: null, count: 1, actor: { how: "book block", base: matched().cast.find((r) => r.actor?.base?.name === "Made-up Wolf").actor.base,
    numbers: Object.fromEntries(["m", "ws", "bs", "s", "t", "i", "ag", "dex", "int", "wp", "fel", "w"].map((k) => [k, 30])), items: [lore] } };
  const { change, problems } = buildChange({ pack, cast: [rec], index: INDEX, methods: METHODS_PASSED, date: "2026-11-23" });
  assert.deepEqual(problems, []);
  assert.equal(change.steps.find((s) => s.note === "Lore 37").params.patch.name, "Lore");
});

test("people who share one sheet: it is made and checked once; two sheets of one name that differ are a problem", () => {
  const { cast } = matched();
  const one = { ...cast.find((r) => r.actor?.how === "book block"), actorName: "Made-up Shared (Toll)" };
  const go = (list) => buildChange({ pack, cast: list, index: INDEX, methods: METHODS_PASSED, date: "2026-11-23" });
  const r = go([one, { ...one, name: "Made-up Second" }]);
  assert.deepEqual(r.problems, []);
  assert.equal(r.change.check.length, 1);
  assert.match(go([one, { ...one, name: "Made-up Second", actor: { ...one.actor, numbers: { ...one.actor.numbers, ws: 99 } } }]).problems.join(), /another record's too/);
  // the same sheet in a later part: the first part made it (the order in the cast does not matter), and lines cited apart are no difference
  const long = { ...pack, parts: [{ n: 1 }, { n: 2 }] };
  const two = [{ ...one, name: "Made-up Second", part: 2, actor: { ...one.actor, items: one.actor.items.map((x) => ({ ...x, outside: [1, 2] })) } }, { ...one, part: 1 }];
  const byPart = (part) => buildChange({ pack: long, cast: two, index: INDEX, methods: METHODS_PASSED, date: "2026-11-23", part });
  assert.deepEqual([1, 2].map((n) => [byPart(n).change.check.length, byPart(n).problems]), [[1, []], [0, []]]);
});

test("a counted trait (the Core's \"# Tentacles\") is found and named with the printed count, as the bestiaries name theirs", async () => {
  const { valuePatch } = await import("../adventure/build-change.mjs");
  const index = { packs: {
    "wfrp4e-core.items": { module: "wfrp4e-core", type: "Item", entries: [{ n: "# Tentacles", t: "trait", e: 1 }] },
    "wfrp4e-core.actors": { module: "wfrp4e-core", type: "Actor", entries: [{ n: "Made-up Squid", t: "creature", items: [["2 Tentacles", "trait", "3", 0]] }] },
  } };
  const rec = matchItem(index, "traits", { printed: "2 x Tentacles +6", name: "Tentacles", spec: "2", value: "+6" });
  assert.deepEqual(rec.from, { pack: "wfrp4e-core.items", name: "# Tentacles" });
  assert.equal(rec.name, "2 Tentacles");
  assert.equal(rec.count, 2);
  assert.equal(rec.label, undefined);
  assert.deepEqual(valuePatch(rec, { s: 30 }, { index, problems: [] }), { name: "2 Tentacles", system: { specification: { value: "3" } } });
  const plain = matchItem(index, "traits", { printed: "Tentacles", name: "Tentacles" });
  assert.equal(plain.name, "Tentacles");
  assert.equal(plain.from.name, "# Tentacles");
});

test("a Rating that includes SB (Weapon, Bite, Horns, Tail Attack, # Tentacles) goes on the sheet less SB; others as printed", async () => {
  const { valuePatch } = await import("../adventure/build-change.mjs");
  const problems = [];
  const v = (rec, s = 35) => valuePatch({ kind: "trait", ...rec }, { s }, { index: INDEX, problems })?.system?.specification?.value;
  assert.equal(v({ printed: "Weapon +7", name: "Weapon", from: { name: "Weapon" }, spec: "+7" }, 30), "+4");    // the Core's Hand Weapon: 4 + SB
  assert.equal(v({ printed: "Horns +6", name: "Horns", from: { name: "Horns (Feature)" }, spec: "+6" }), "3");
  assert.equal(v({ printed: "Bite +6", name: "Bite", from: { name: "Bite" }, spec: "+6" }), "+3");            // the fixture's bestiaries write Bite with a plus
  assert.equal(v({ printed: "Weapon +8 (Claws)", name: "Weapon", label: "Claws", from: { name: "Weapon" }, spec: "+8" }, 45), "+4");
  assert.equal(v({ printed: "Ranged +8 (50)", name: "Ranged", label: "50", from: { name: "Ranged (Range)" }, spec: "+8" }), "+8");
  assert.equal(v({ printed: "Armour 2", name: "Armour", from: { name: "Armour" }, spec: "2" }), "2");
  assert.deepEqual(problems, []);
  v({ printed: "Weapon +2", name: "Weapon", from: { name: "Weapon" }, spec: "+2" }, 45);
  assert.match(problems[0], /below SB 4/);
});

test("a trait's range stays beside what it is, a trapping keeps the name it has of its own, a length is the Core's comma", async () => {
  const { valuePatch } = await import("../adventure/build-change.mjs");
  const whip = matchItem(INDEX, "traits", { printed: "Ranged (Whip) +6 (6)", name: "Ranged", spec: "Whip", value: "+6", range: "6" });
  assert.deepEqual([finalName(whip), whip.spec], ["Ranged (Whip) (6)", "+6"]);
  const index = { packs: { "wfrp4e-core.items": { type: "Item", entries: [{ n: "Amulet", t: "trapping" }, { n: "Rope, 10 yards", t: "trapping" }, { n: "Bullet and Powder", t: "ammunition" }] } } };
  const amulet = matchItem(index, "trappings", { printed: "Amulet of the Made-up Toll", name: "Amulet of the Made-up Toll" });
  assert.equal(amulet.from.name, "Amulet");
  assert.deepEqual(valuePatch(amulet, {}, { index, problems: [] }), { name: "Amulet of the Made-up Toll" });
  const rope = matchItem(index, "trappings", { printed: "Rope (10 yards)", name: "Rope", spec: "10 yards" });
  assert.deepEqual([rope.name, valuePatch(rope, {}, { index, problems: [] })], ["Rope, 10 yards", null]);
  const shots = matchItem(index, "trappings", { printed: "12 shots", name: "Bullet and Powder" });
  assert.deepEqual([shots.from.name, shots.qty], ["Bullet and Powder", 12]);
});

test("a skill's total below its characteristic is kept as the book prints it", async () => {
  const { valuePatch } = await import("../adventure/build-change.mjs");
  const problems = [], notes = [];
  const v = (total) => valuePatch({ kind: "skill", name: "Row", printed: `Row ${total}`, characteristic: "s", total }, { s: 52 }, { index: INDEX, problems, notes });
  assert.deepEqual(v(51), { system: { advances: { value: 0 }, modifier: { value: -1 } } });
  assert.deepEqual(v(57), { system: { advances: { value: 5 } } });
  assert.deepEqual(problems, []);
  assert.deepEqual(notes, ['skill "Row 51" is below S 52: see that the page prints it so']);
});

test("a grouped skill printed bare is made ungrouped, so WFRP4e asks nothing; an (Any) needs a hand", async () => {
  const { valuePatch, wayFor } = await import("../adventure/build-change.mjs");
  const index = { packs: { "wfrp4e-core.items": { type: "Item", entries: [{ n: "Sail ()", t: "skill", c: "ag" }, { n: "Lore ( )", t: "skill", c: "int" }] } } };
  const numbers = { ag: 40, int: 30 }, methods = { items: { onBase: "update", found: "data", asks: "hand", plain: "data" } };
  const put = (it) => { const rec = matchItem(index, "skills", it); return [wayFor(rec, methods), valuePatch(rec, numbers, { index, problems: [] })]; };
  assert.deepEqual(put({ printed: "Sail 51", name: "Sail", value: 51 }), ["import", { system: { grouped: { value: "noSpec" }, advances: { value: 11 } }, name: "Sail" }]);
  assert.deepEqual(put({ printed: "Lore (Made-up) 35", name: "Lore", spec: "Made-up", value: 35 }), ["data", { system: { advances: { value: 5 } }, name: "Lore (Made-up)" }]);
  assert.equal(put({ printed: "Lore (Any) 35", name: "Lore", spec: "Any", value: 35 })[0], "hand");
});

test("a base with two items of one name: the book's keeps the first by nth, the rest go from the last; none printed, all go", () => {
  const index = JSON.parse(JSON.stringify(INDEX));
  index.packs["wfrp4e-core.bestiary"].entries.push({ n: "Made-up Gor", t: "creature", m: 4, w: 14, ch: { ws: 45, bs: 30, s: 35, t: 45, i: 30, ag: 35, dex: 25, int: 25, wp: 30, fel: 25 },
    items: [["Armour", "trait", "1", 0], ["Weapon", "trait", "4", 0], ["Armour", "trait", "2", 0], ["Armour", "trait", "3", 0]] });
  const numbers = { m: 4, ws: 45, bs: 30, s: 35, t: 45, i: 30, ag: 35, dex: 25, int: 25, wp: 30, fel: 25, w: 14 };
  const rec = (name, items) => ({ name, count: 1, block: { lines: [1, 2], page: 1 }, folder: `Adventures/${TITLE}`,
    actor: { how: "book block", base: { pack: "wfrp4e-core.bestiary", name: "Made-up Gor" }, numbers, items } });
  const weapon = { kind: "trait", printed: "Weapon +7", name: "Weapon", from: { pack: "wfrp4e-core.items", name: "Weapon" }, type: "trait", spec: "+7", onBase: true };
  const armour = { kind: "trait", printed: "Armour 2", name: "Armour", from: { pack: "wfrp4e-core.items", name: "Armour" }, type: "trait", spec: "2", asks: true, onBase: true };
  const cast = [rec("Made-up Horned One", [weapon, armour]), rec("Made-up Hound", [weapon])];
  const { change } = buildChange({ pack, cast, index, methods: METHODS_PASSED, date: "2026-11-24" });
  const on = (aid) => change.steps.filter((s) => s.id.startsWith(`${aid}-`) && (s.remove || s.command === "actor.item.update"))
    .map((s) => [s.remove ? "remove" : "update", (s.remove?.["actor.item"] ?? s.params.itemId).$id["actor.item"], (s.remove?.["actor.item"] ?? s.params.itemId).$id.nth]);
  assert.deepEqual(on("a-made-up-horned-one"), [["remove", "Armour", 2], ["remove", "Armour", 1], ["update", "Weapon", undefined], ["update", "Armour", 0]]);
  assert.deepEqual(on("a-made-up-hound"), [["remove", "Armour", 2], ["remove", "Armour", 1], ["remove", "Armour", 0], ["update", "Weapon", undefined]]);
  assert.deepEqual(lint(change, { registry, rules, fileName: "2026-11-24-load-made-up-toll-actors.json" }).errors, []);
});

test("a name one pack holds several times, each its own type, is looked up with its type; one the index cannot tell apart is a problem", async () => {
  const { entryRef } = await import("../adventure/build-change.mjs");
  const index = { packs: { "wfrp4e-core.items": { entries: [{ n: "Frenzy", t: "psychology" }, { n: "Frenzy", t: "talent" }, { n: "Frenzy", t: "trait" }, { n: "Bite", t: "trait" }, { n: "Twin", t: "trait" }, { n: "Twin", t: "trait" }] } } };
  const problems = [];
  assert.deepEqual(entryRef(index, "wfrp4e-core.items", "Frenzy", "trait", problems, "X"), { $id: { compendium: "Frenzy", pack: "wfrp4e-core.items", entryType: "trait" } });
  assert.deepEqual(entryRef(index, "wfrp4e-core.items", "Bite", "trait", problems, "X"), { $id: { compendium: "Bite", pack: "wfrp4e-core.items" } }, "one of its name: no type, so a done step keeps its text");
  assert.deepEqual(problems, []);
  entryRef(index, "wfrp4e-core.items", "Twin", "trait", problems, "X");
  assert.match(problems[0], /2 entries of type trait/);
});
