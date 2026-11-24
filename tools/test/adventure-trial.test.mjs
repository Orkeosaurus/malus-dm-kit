// The stat block trial's plan and verdict (tools/adventure/trial.mjs), without Foundry: the files it writes lint
// clean and hold what the brief asks; a read-back that matches passes; a hang, a dialog or a wrong number is caught;
// the suggested methods follow what worked. Every name is made up but the Core entries the trial picks by name.
import { test } from "node:test";
import assert from "node:assert/strict";
import { TRIAL_INDEX, TRIAL_PROBE } from "./adventure-fixture.mjs";
import { differs, judge, trialChanges, withProbe, NUMBERS, SHEETS } from "../adventure/trial.mjs";
import { lint } from "../world-cli/runner.mjs";
import { loadRegistry, makeRules } from "../world-cli/rules.mjs";
import { finalName, readJson } from "../adventure/pack.mjs";

const registry = loadRegistry();
const rules = makeRules(registry);
const DAY = "2026-11-23";
const methods = withProbe(readJson(new URL("../adventure/methods.json", import.meta.url)), TRIAL_PROBE);
const plan = () => trialChanges({ index: JSON.parse(JSON.stringify(TRIAL_INDEX)), methods, day: DAY, aliases: { Sword: "Hand Weapon" } });

// the sheet each file would leave, as the page's read-back gives it
function sheetFrom(e, { drop = [] } = {}) {
  const items = [["Dodge", "skill", "", 0]].map(([name, type, spec, adv]) => ({ name, type, spec, adv, qty: 0, effects: 0 }));
  for (const r of e.items) {
    if (r.skip || drop.includes(r.printed)) continue;
    const w = e.methods.items;
    const way = r.onBase ? w.onBase : r.from && r.asks ? w.asks : r.from ? w.found : r.make ? w.plain : null;
    if (!way || way === "hand") continue;
    const name = finalName(r);
    const adv = r.kind === "skill" && r.total !== undefined ? r.total - e.numbers[r.characteristic] : r.kind === "talent" ? (r.times ?? 0) : 0;
    items.push({ name, type: r.type ?? "trapping", spec: r.kind === "trait" ? String(r.spec ?? "") : "", adv, qty: r.qty ?? 0, effects: r.effects ?? 0 });
  }
  return { name: e.sheet, folder: "Ladder", binned: false, numbers: { ...e.numbers }, items, autoCalc: /^Trial sheet C/.test(e.sheet) ? { "system.settings.autoCalc.wounds": false } : {} };
}
function world(p, { hang = {}, drop = {}, windows = [] } = {}) {
  const runs = {}, sheets = [];
  for (const { name, change } of p.files.filter((f) => /trial-[a-d]-/.test(f.name))) {
    const k = name.match(/trial-([a-d])-/)[1];
    const e = p.expected[k];
    const hung = hang[k];
    const all = change.steps.map((s) => ({ id: s.id, kind: s.command ? "command" : s.remove ? "remove" : "read", note: s.note,
      status: hung && s.note === hung ? "failed" : "done", ...(hung && s.note === hung ? { error: { code: "DAEMON_UNAVAILABLE", message: "Timed out waiting for daemon response" } } : {}) }));
    const stopAt = all.findIndex((s) => s.status === "failed");
    const steps = stopAt < 0 ? all : all.slice(0, stopAt + 1);              // a run stops at its first failed step
    runs[name] = { ok: !hung, stoppedAt: hung ? steps.find((s) => s.status === "failed").id : null, steps, checks: hung ? [] : [{ n: 1, ok: true }] };
    sheets.push(sheetFrom(e, { drop: [...(drop[k] ?? []), ...(hung ? [hung] : [])] }));
  }
  return { runs, readback: { sheets, windows: [{ kind: "Sidebar", title: "" }, ...windows] } };
}

test("the trial writes four files and a tidy one that lint clean, from Core entries it read by name", () => {
  const p = plan();
  assert.deepEqual(p.files.map((f) => f.name), ["a-import", "b-data", "c-wounds", "d-asks", "tidy"].map((w) => `${DAY}-adventure-loader-trial-${w}.json`));
  for (const { name, change } of p.files) assert.deepEqual(lint(change, { registry, rules, fileName: name }).errors, [], name);
  assert.deepEqual(p.picked, { baseTrait: "Weapon", baseSkill: "Melee (Basic)", grouped: "Lore (Reikland)", talent: "Very Strong", weapon: "Dagger", trait: "Armour", asks: "Acute Sense",
    blank: 'Lore (Trial Ladder), from "Lore ()"', plain: "Trial tally stick" });
  const [a, b, c, d] = p.files.slice(0, 4).map((f) => f.change);
  for (const ch of [a, b, c, d]) {
    assert.equal(ch.steps[0].params.data.name, "Adventure loader trial");
    assert.equal(ch.steps[2].params.patch.flags.world.sandbox, true);
    assert.equal(ch.check[0].params.actorId.$id.in, "Ladder");
  }
  assert.ok(a.steps.some((s) => s.command === "actor.item.import-from-compendium" && s.note === "Very Strong"));
  assert.ok(!b.steps.some((s) => s.command === "actor.item.import-from-compendium"));
  const vs = b.steps.find((s) => s.command === "actor.item.create" && s.note === "Very Strong");
  assert.deepEqual(vs.params.data.effects, { $from: `${vs.id}-src.entry.effects` });
  const lore = b.steps.find((s) => s.command === "actor.item.create" && s.note === `Lore (Reikland) ${NUMBERS.int + 10}`);
  assert.equal(lore.params.data.effects, undefined, "an entry with no effects gets none");
  // a specialisation with no entry of its own is made from the blank grouped one, under the printed name
  const blank = a.steps.find((s) => s.note === `Lore (Trial Ladder) ${NUMBERS.int + 8}`);
  assert.deepEqual([blank.command, blank.params.entryId.$id.compendium, blank.params.patch.name], ["actor.item.import-from-compendium", "Lore ()", "Lore (Trial Ladder)"]);
  assert.equal(b.steps.find((s) => s.command === "actor.item.create" && s.note === `Lore (Trial Ladder) ${NUMBERS.int + 8}`).params.data.name, "Lore (Trial Ladder)");
  // the base's own rated trait the block does not print goes; Weapon, printed, is updated, never imported again
  assert.ok(a.steps.some((s) => s.remove && s.note === "trait Ranged (50): the base's, not in the book's block"));
  assert.ok(a.steps.some((s) => s.command === "actor.item.update" && s.note === "Weapon +9"));
  assert.equal(a.steps[2].params.patch.system.characteristics.s.initial, 37 - 5, "Very Strong's +5 comes off the initial");
  assert.equal(c.steps[2].params.patch.system.settings.autoCalc.wounds, false);
  assert.equal(c.steps[2].params.patch.flags.autoCalcWounds, undefined);
  assert.equal(c.steps[2].params.patch.system.status.wounds.max, p.expected.c.numbers.w);
  assert.equal(p.expected.c.numbers.w, p.expected.a.numbers.w + 3);
  assert.ok(d.steps.some((s) => s.command === "actor.item.create" && s.note === "Acute Sense"));
  assert.equal(a.check[0].expect.equals["prepared.system.characteristics.ws.value"], 35);
});

test("the trial's files hold made-up numbers, never the base's own, so they go in world-changes/ like any change file", () => {
  const p = plan();
  const human = TRIAL_INDEX.packs["wfrp4e-core.bestiary"].entries.find((e) => e.n === "Human");
  for (const { name, change } of p.files) {
    const text = JSON.stringify(change);
    for (const [k, v] of Object.entries(human.ch)) assert.ok(!text.includes(`"initial":${v},`), `${name}: the Human's ${k} ${v}`);
    assert.ok(!text.includes('"+5"') && !text.includes('"+4"'), `${name}: the Human's own trait ratings`);
  }
  assert.equal(p.expected.a.numbers.ws, NUMBERS.ws);
  // the PC step's check makes the plan again from the same inputs and finds the committed files the same
  const committed = Object.fromEntries(plan().files.map((f) => [f.name, f.change]));
  assert.deepEqual(differs(p, (n) => committed[n]), []);
  committed[p.files[1].name].steps.pop();
  assert.deepEqual(differs(p, (n) => committed[n] ?? null), [p.files[1].name]);
});

test("a read-back that matches every sheet passes, and the methods say import", () => {
  const p = plan();
  const { runs, readback } = world(p);
  const v = judge({ expected: p.expected, readback, runs, probe: TRIAL_PROBE, methods, day: DAY });
  assert.equal(v.passed, true, v.results.map((r) => `${r.verdict} ${r.what}: ${r.text}`).join("\n"));
  assert.deepEqual(v.methods.items, { onBase: "update", found: "import", asks: "data", plain: "data" });
  assert.deepEqual(v.methods.byKind, {});
  assert.equal(v.methods.trial.date, DAY);
});

test("the talent with an effect runs last, so a hang there keeps no other item from being tried", () => {
  const p = plan();
  const a = p.files[0].change.steps.filter((s) => s.command?.startsWith("actor.item.") && s.note);
  assert.equal(a.at(-1).note, "Very Strong");
});

test("a talent that hangs when imported but goes on from data: talents by data, and the trial still passes", () => {
  const p = plan();
  const { runs, readback } = world(p, { hang: { a: "Very Strong", d: "Acute Sense" } });
  const v = judge({ expected: p.expected, readback, runs, probe: TRIAL_PROBE, methods, day: DAY });
  assert.equal(v.passed, true, v.results.map((r) => `${r.verdict} ${r.what}: ${r.text}`).join("\n"));
  assert.deepEqual(v.methods.byKind, { talent: "data" });
  assert.equal(v.methods.items.found, "import");
  assert.equal(v.methods.items.asks, "hand", "the asking talent hung, so it is a gap that needs a hand");
  assert.equal(v.results.find((r) => r.what === "sheet D").verdict, "FINDING");
});

test("the question a hung step leaves open is World CLI's known finding, not a fail", () => {
  const p = plan();
  const w = world(p, { hang: { d: "Acute Sense" }, windows: [{ kind: "DialogV2", title: "Acute Sense" }] });
  const v = judge({ expected: p.expected, ...w, probe: TRIAL_PROBE, methods, day: DAY });
  assert.equal(v.passed, true, v.results.map((r) => `${r.verdict} ${r.what}: ${r.text}`).join("\n"));
  assert.equal(v.results.find((r) => r.what === "no question left open").verdict, "FINDING");
  assert.equal(v.methods.items.asks, "hand");
});

test("a question left open, a wrong number or Wounds still summed by the sheet fails the trial", () => {
  const p = plan();
  let w = world(p, { windows: [{ kind: "DialogV2", title: "Add Basic Skills?" }] });
  let v = judge({ expected: p.expected, ...w, probe: TRIAL_PROBE, methods, day: DAY });
  assert.equal(v.passed, false);
  assert.equal(v.methods.trial, null);
  assert.match(v.results.find((r) => r.what === "no question left open").text, /Add Basic Skills/);
  w = world(p);
  w.readback.sheets.find((s) => s.name === SHEETS.a).numbers.s = 42;
  w.readback.sheets.find((s) => s.name === SHEETS.b).numbers.s = 42;
  v = judge({ expected: p.expected, ...w, probe: TRIAL_PROBE, methods, day: DAY });
  assert.equal(v.passed, false);
  assert.match(v.results.find((r) => r.what === "sheet A").text, /S 42 not 37/);
  w = world(p);
  w.readback.sheets.find((s) => s.name === SHEETS.c).autoCalc = { "system.settings.autoCalc.wounds": true };
  v = judge({ expected: p.expected, ...w, probe: TRIAL_PROBE, methods, day: DAY });
  assert.equal(v.passed, false);
});

test("a base item left on, or an item that came without its effect, is wrong", () => {
  const p = plan();
  const w = world(p);
  const a = w.readback.sheets.find((s) => s.name === SHEETS.a);
  a.items.push({ name: "Leather Jack", type: "armour", spec: "", adv: 0, qty: 0, effects: 0 });
  a.items.find((i) => i.name === "Very Strong").effects = 0;
  const v = judge({ expected: p.expected, ...w, probe: TRIAL_PROBE, methods, day: DAY });
  const text = v.results.find((r) => r.what === "sheet A").text;
  assert.match(text, /left on: Leather Jack/);
  assert.match(text, /Very Strong" came without its effect/);
  assert.deepEqual(v.methods.byKind, { talent: "data" }, "A's talent came wrong and B's right: talents go by data");
});

test("the tidy file bins every trial sheet, and lints clean", () => {
  const tidy = plan().files.at(-1);
  assert.deepEqual(tidy.change.steps.map((s) => s.bin.actor), [SHEETS.a, SHEETS.b, SHEETS.c, SHEETS.d]);
  assert.ok(tidy.change.steps.every((s) => s.bin.in === "Ladder"));
  assert.deepEqual(lint(tidy.change, { registry, rules, fileName: tidy.name }).errors, []);
});

test("a probe's switch is taken only where it saw a yes/no: round 1's leftover flag at null leaves methods.json's", () => {
  const base = readJson(new URL("../adventure/methods.json", import.meta.url));
  const round1 = { ...TRIAL_PROBE, woundsSwitch: "flags.autoCalcWounds" };
  assert.equal(withProbe(base, round1).wounds.autoCalc, "system.settings.autoCalc.wounds");
  assert.equal(withProbe({ ...base, wounds: { autoCalc: "x.y" } }, TRIAL_PROBE).wounds.autoCalc, "system.settings.autoCalc.wounds");
});

test("a second round has its own file names and sheet names, so no step is skipped and each tidy finds its own", () => {
  const p = trialChanges({ index: JSON.parse(JSON.stringify(TRIAL_INDEX)), methods, day: `${DAY}-r2`, aliases: {} });
  assert.deepEqual(p.files.map((f) => f.name), ["a-import", "b-data", "c-wounds", "d-asks", "tidy"].map((w) => `${DAY}-r2-adventure-loader-trial-${w}.json`));
  for (const { name, change } of p.files) assert.deepEqual(lint(change, { registry, rules, fileName: name }).errors, [], name);
  assert.equal(p.expected.a.sheet, "Trial sheet A r2 (import)");
  assert.deepEqual(p.files.at(-1).change.check.map((c) => c.params.name), Object.values(p.expected).map((e) => `(bin) ${e.sheet}`));
  const { runs, readback } = world(p);
  const v = judge({ expected: p.expected, readback, runs, probe: TRIAL_PROBE, methods, day: `${DAY}-r2` });
  assert.equal(v.passed, true, v.results.map((r) => `${r.verdict} ${r.what}: ${r.text}`).join("\n"));
  assert.equal(v.methods.trial.date, DAY);
});
