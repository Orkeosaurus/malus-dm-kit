// Tests for malus-narrator/template-auto.js (issue #37 gap 3): a hireling template's own choices are answered by dice
// while it applies, and the items it makes are waited for. The mock actor plays the WFRP4e TemplateModel: making the
// template item starts an apply that asks ItemDialog for a skill group and a trappings branch, then makes the items.
// The real check is dm-kit/build-test/small-fixes/ (part "trappings") in the PC step.
import { test } from "node:test";
import assert from "node:assert/strict";
import { pickFrom, autoAnswer, applyTemplate, templateNote } from "../../dm-kit/voice/foundry-module/malus-narrator/template-auto.js";

const seq = (...xs) => { let i = 0; return () => xs[i++ % xs.length]; };

test("pickFrom takes as many as asked, no repeats, never more than there are", () => {
  assert.deepEqual(pickFrom(["a", "b", "c"], 1, seq(0.99)), ["c"]);
  assert.deepEqual(pickFrom(["a", "b", "c"], 2, seq(0, 0)), ["a", "b"]);
  assert.deepEqual(pickFrom(["a"], 3), ["a"]);
  assert.deepEqual(pickFrom([], 1), []);
});

test("autoAnswer answers while held and gives the original back when released, nested holds too", async () => {
  const original = async () => "asked a person";
  const host = { create: original };
  const a = [], b = [];
  const ra = autoAnswer(host, a, seq(0));
  const rb = autoAnswer(host, b, seq(0));
  assert.deepEqual(await host.create([{ name: "Melee (Basic)" }, { name: "Melee (Polearm)" }], 1, { title: "Veteran" }), [{ name: "Melee (Basic)" }]);
  assert.deepEqual(a, ["Veteran: Melee (Basic)"]);
  assert.deepEqual(b, a);
  ra();
  assert.notEqual(host.create, original, "still held by the second");
  rb();
  assert.equal(host.create, original);
  assert.equal(autoAnswer(null, [])(), undefined, "no dialog class: nothing to patch");
});

function mockActor(dialog, { hang = false } = {}) {
  const items = [];
  const item = (name, from) => ({ id: "i" + items.length, name, getFlag: (s, k) => (s === "wfrp4e" && k === "fromTemplate" ? from : undefined) });
  return {
    items: Object.assign(items, {}),
    async createEmbeddedDocuments(type, list, opts = {}) {
      const made = list.map((d) => item(d.name, opts.fromTemplate));
      items.push(...made);
      if (list[0]?.type === "template") {
        const tpl = made[0];
        (async () => {                                     // the system's _onCreate -> apply(), not awaited
          if (hang) await new Promise(() => {});
          const skill = await dialog.create([{ name: "Melee (Basic)" }, { name: "Melee (Polearm)" }], 1, { title: tpl.name });
          const trap = await dialog.create([{ name: "Spear" }, { name: "Halberd" }], 1, { title: tpl.name, text: "Choose" });
          await this.createEmbeddedDocuments("Item", [{ name: "Cool" }, ...skill, { name: "Leather Jack" }, ...trap], { fromTemplate: tpl.id });
        })();
      }
      return made;
    },
  };
}

test("applyTemplate answers the template's dialogs, waits for its items and lets the dialog go", async () => {
  const original = async () => { throw new Error("a dialog nobody answers"); };
  const dialog = { create: original };
  const actor = mockActor(dialog);
  const r = await applyTemplate(actor, { name: "Veteran of Adventures", type: "template" }, { dialog, rnd: seq(0.99), pause: (ms) => new Promise((res) => setImmediate(res)) });
  assert.equal(r.waiting, false);
  assert.deepEqual(r.made, ["Cool", "Melee (Polearm)", "Leather Jack", "Halberd"]);
  assert.deepEqual(r.picks, ["Veteran of Adventures: Melee (Polearm)", "Veteran of Adventures: Choose: Halberd"]);
  assert.equal(dialog.create, original);
  assert.match(templateNote(r), /^, template "Veteran of Adventures" applied \(4 items: Cool, Melee \(Polearm\), Leather Jack, Halberd; picked by dice: /);
});

test("applyTemplate says so when the template makes nothing in time", async () => {
  const dialog = { create: async () => [] };
  const actor = mockActor(dialog, { hang: true });
  const r = await applyTemplate(actor, { name: "Old Salt", type: "template" }, { dialog, wait: 30, pause: (ms) => new Promise((res) => setTimeout(res, 5)) });
  assert.equal(r.waiting, true);
  assert.match(templateNote(r), /template "Old Salt" added but its skills and trappings did not come/);
});
