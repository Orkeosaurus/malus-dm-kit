// Tests for malus-narrator/disease-start.js (issue #49, #61 bug 9): a disease whose incubation is "Instant" takes
// hold at once instead of failing the system's incubation roll.
// Node 18+:  node --test tools/test/
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const hooks = {};
globalThis.Hooks = { on: (n, f) => { hooks[n] = f; }, once: (n, f) => { hooks[n] = f; } };
const D = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/disease-start.js")).href);

// Foundry's Roll as far as the system's start() uses it: dice and numbers roll, a word throws (as "Instant" does).
const DICE = /^\s*\d*d?\d+(\s*[-+*/]\s*\d*d?\d+)*\s*$/i;
class FakeRoll {
  constructor(formula) { this.formula = String(formula ?? ""); }
  static validate(f) { return DICE.test(String(f ?? "")); }
  async roll() {
    if (!DICE.test(this.formula)) throw new Error(`Unresolved StringTerm ${this.formula} requested for evaluation`);
    const m = this.formula.match(/^\s*(\d*)d(\d+)\s*$/i);
    this.total = m ? Math.max(1, Number(m[1] || 1)) * Number(m[2]) : Number(this.formula);   // max roll: fixed for the test
    return this;
  }
  toMessage(data, opts) { sent.push({ roll: this.formula, total: this.total, alias: data.speaker.alias, rollMode: opts?.rollMode }); }
}
let sent = [];
const ERROR = "Error ocurred when rolling for disease incubation or duration.";

// The WFRP4e 10.1.2 DiseaseModel's start() and the parts of it the fix touches, as written in the system
// (src/model/item/disease.js:72-82, 165-192, 206-243), with its error message in English.
function makeModel() {
  return class DiseaseModel {
    constructor(name, incubation, duration, active = false) {
      this.incubation = { value: incubation, unit: "days" };
      this.duration = { value: duration, unit: "days", active };
      this.updates = [];
      const model = this;
      this.parent = {
        name, actor: { name: "Gundrik (Tutorial)" },
        async update(u) {
          model.updates.push(u);
          for (const [k, v] of Object.entries(u)) {
            const [, part, field] = k.split(".");
            model[part][field] = v;
          }
        },
      };
    }
    async _onCreate() { if (!this.duration.active) await this.start("incubation"); }
    async start(type) {
      try {
        const roll = await new FakeRoll(this[type].value, this.parent).roll({ allowInteractive: false });
        const update = { [`system.${type}.value`]: roll.total };
        if (type == "duration") update["system.duration.active"] = true;
        await this.parent.update(update);
        const messageData = this.getMessageData();
        messageData.speaker.alias += " " + type;
        roll.toMessage(messageData, { rollMode: "gmroll" });
      } catch (e) {
        sent.push({ chat: this.getMessageData(ERROR) });
      }
    }
    async decrement() {
      if (!this.duration.active && isNaN(this.incubation.value)) return await this.start("incubation");
      return null;
    }
    getMessageData(content = "") { return { content, speaker: { alias: this.parent.name }, flavor: this.parent.actor.name }; }
  };
}

function table() {
  sent = [];
  globalThis.Roll = FakeRoll;
  globalThis.ChatMessage = { create: async (m) => { sent.push({ chat: m }); } };
  globalThis.game = { users: [{ id: "gm1", name: "Gamemaster", isGM: true, active: true }, { id: "p1", name: "A Player", isGM: false, active: true }], actors: [], settings: { get: () => "" } };
  globalThis.foundry = { utils: { mergeObject: (a, b) => Object.assign(a, b) } };
}

test("isInstant: the book's word for no incubation, in each spelling the owned modules use", () => {
  for (const w of ["Instant", "Instantaneous", " instant ", "INSTANT", "Immediate"]) assert.equal(D.isInstant(w), true, w);
  for (const w of ["1d10", "", "0", "Special", null, undefined, 3]) assert.equal(D.isInstant(w), false, String(w));
});

test("instantPlan: dice incubation is the system's; Instant with dice duration rolls that; Instant with none holds", () => {
  const v = FakeRoll.validate;
  assert.equal(D.instantPlan("1d10", "1d10", v), "system");
  assert.equal(D.instantPlan("", "1d10", v), "system");
  assert.equal(D.instantPlan("Instant", "1d10", v), "roll");          // Blood Rot (Core p. 186)
  assert.equal(D.instantPlan("Instantaneous", "2d10", v), "roll");    // Pneumonia (Enemy in Shadows)
  assert.equal(D.instantPlan("Instant", "5", v), "roll");             // a fixed number is still the system's to set
  assert.equal(D.instantPlan("Instant", "", v), "hold");              // Sea Sickness: no duration in the item
  assert.equal(D.instantPlan("Instant", "Until ashore", v), "hold");  // words: the item's text says when it ends
  assert.equal(D.instantPlan("Instant", "d", () => true), "hold", "a duration with no number is never rolled");
});

test("startPlan: a duration start that is no dice is held too, for any disease; everything else is the system's", () => {
  const v = FakeRoll.validate;
  assert.equal(D.startPlan("duration", "1d10", "1d10", v), "system");
  assert.equal(D.startPlan("duration", 0, "7", v), "system", "a number already rolled is the system's to set again");
  assert.equal(D.startPlan("duration", "1d10", "", v), "hold");
  assert.equal(D.startPlan("duration", "Instant", "Until ashore", v), "hold");
  assert.equal(D.startPlan("incubation", "1d10", "", v), "system", "a dice incubation is rolled as ever");
  assert.equal(D.startPlan("something", "Instant", "1d10", v), "system");
  assert.equal(D.durationRolls("1d10 days", v), false, "words around the dice: not rolled, the note shows the text");
});

test("holdLine: says what happened and shows the duration's text", () => {
  assert.equal(D.holdLine("Sea Sickness", "Instant", ""),
    "Sea Sickness takes hold at once (its incubation is Instant). Its duration is no dice roll: the disease's own text says when it ends.");
  assert.equal(D.holdLine("Marsh Ague", "1d10", "Until dry"),
    "Marsh Ague is now active. Its duration is no dice roll (\"Until dry\"): the disease's own text says when it ends.");
});

test("without the fix: Blood Rot made on an actor posts the system's error and never starts (the #49 report)", async () => {
  table();
  const M = makeModel();
  const rot = new M("Blood Rot", "Instant", "1d10");
  await rot._onCreate();
  assert.deepEqual(sent.map((s) => s.chat?.content), [ERROR]);
  assert.equal(rot.duration.active, false);
  sent = [];
  await rot.decrement();   // a click on the sheet tries the same roll again
  assert.deepEqual(sent.map((s) => s.chat?.content), [ERROR]);
});

test("with the fix: Blood Rot takes hold at once and its duration is rolled to the GMs, no error", async () => {
  table();
  const M = makeModel();
  assert.equal(D.wrapStart(M), true);
  const rot = new M("Blood Rot", "Instant", "1d10");
  await rot._onCreate();
  assert.equal(sent.filter((s) => s.chat?.content === ERROR).length, 0, "no error message");
  assert.equal(rot.duration.active, true, "active: its symptoms apply");
  assert.equal(rot.duration.value, 10, "its duration rolled (the fake rolls the maximum)");
  assert.equal(rot.incubation.value, "Instant", "the incubation keeps the book's word");
  assert.deepEqual(sent, [{ roll: "1d10", total: 10, alias: "Blood Rot duration", rollMode: "gmroll" }]);
});

test("with the fix: a disease already stuck at 'Instant' starts on the next click of its counter", async () => {
  table();
  const M = makeModel();
  const stuck = new M("Scurvy", "Instant", "1d10");   // made before the fix
  D.wrapStart(M);
  await stuck.decrement();
  assert.equal(stuck.duration.active, true);
  assert.equal(stuck.duration.value, 10);
  assert.equal(sent.filter((s) => s.chat?.content === ERROR).length, 0);
});

test("with the fix: an Instant disease with no dice duration is made active and the GMs are told, no roll", async () => {
  table();
  const M = makeModel();
  D.wrapStart(M);
  const sick = new M("Sea Sickness", "Instant", "");
  await sick._onCreate();
  assert.deepEqual(sick.updates, [{ "system.duration.active": true }]);
  assert.equal(sick.duration.value, "", "the duration is left as the item has it");
  assert.equal(sent.length, 1);
  const m = sent[0].chat;
  assert.deepEqual(m.whisper, ["gm1"], "whispered to the GMs");
  assert.equal(m.speaker.alias, "Sea Sickness");
  assert.equal(m.flavor, "Gundrik (Tutorial)");
  assert.match(m.content, /takes hold at once/);
  assert.match(m.content, /no dice roll/);
});

test("with the fix: a dice incubation that runs out onto a duration in words starts held, no error", async () => {
  table();
  const M = makeModel();
  D.wrapStart(M);
  const ague = new M("Marsh Ague", 0, "Until dry");   // its incubation counted down to 0: the system starts the duration
  await ague.start("duration");
  assert.equal(ague.duration.active, true);
  assert.equal(sent.filter((s) => s.chat?.content === ERROR).length, 0);
  assert.match(sent[0].chat.content, /^Marsh Ague is now active\./);
});

test("with the fix: every other disease and every duration roll is the system's, unchanged", async () => {
  table();
  const M = makeModel();
  D.wrapStart(M);
  const flu = new M("Minor Infection", "1d10", "1d10");
  await flu._onCreate();
  assert.equal(flu.duration.active, false, "dice incubation: the system rolls it, not active yet");
  assert.equal(flu.incubation.value, 10);
  assert.deepEqual(sent, [{ roll: "1d10", total: 10, alias: "Minor Infection incubation", rollMode: "gmroll" }]);
  sent = [];
  const lingering = new M("Blood Rot", 0, "1d10", true);   // the system's own Lingering route (disease.js:288-289)
  await lingering._onCreate();
  assert.equal(sent.length, 0, "already active: nothing is rolled at creation, as before");
  await lingering.start("duration");
  assert.deepEqual(sent, [{ roll: "1d10", total: 10, alias: "Blood Rot duration", rollMode: "gmroll" }]);
});

test("wrapStart: once only, and nothing without the system's model", () => {
  table();
  const M = makeModel();
  assert.equal(D.wrapStart(M), true);
  const once = M.prototype.start;
  assert.equal(D.wrapStart(M), false);
  assert.equal(M.prototype.start, once, "not wrapped twice");
  assert.equal(D.wrapStart(undefined), false);
  assert.equal(D.wrapStart(class {}), false);
});

test("the setup hook wraps the system's disease model in every window", () => {
  table();
  const M = makeModel();
  globalThis.CONFIG = { Item: { dataModels: { disease: M } } };
  hooks.setup();
  assert.equal(M.prototype.start.malusInstant, true);
  assert.equal(globalThis.MalusDiseaseStart.wrapped(), true);
});
