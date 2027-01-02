// Tests for Do lines' Foundry side (2026-11-25, brief project-files/briefs/do-lines.md, Build 1, issue #56):
// malus-narrator/do.js (the DM's small changes, made by code) and hand.js's "do" and "state" chores. Run anywhere with
// Node 18+:  node --test tools/test/
// Foundry is a mock with only what these files touch; the real check is dm-kit/build-test/do-lines/ in the PC step.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MOD = (f) => pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator", f)).href;
const D = await import(MOD("do.js"));
const hand = await import(MOD("hand.js"));

// ---------- a small Foundry ----------
const EFFECTS = ["bleeding", "stunned", "prone", "fatigued", "surprised", "unconscious", "blinded", "dead"]
  .map((id) => ({ id, name: id[0].toUpperCase() + id.slice(1) }));
const NUMBERED = new Set(["bleeding", "stunned", "fatigued", "blinded"]);
function actor(name, { type = "npc", sandbox = false, status = {}, experience = null } = {}) {
  const a = {
    id: `A-${name}`, name, type, conditions: {}, updates: [],
    system: { status: { corruption: { value: 0, max: 6 }, ...status }, details: experience ? { experience } : {} },
    getFlag: (s, k) => (s === "world" && (k === "tutorialCopy" || k === "sandbox") ? sandbox : undefined),
    hasCondition(id) {
      const v = this.conditions[id];
      return v ? { isNumberedCondition: NUMBERED.has(id), conditionValue: v } : undefined;
    },
    async addCondition(id, value = 1) { this.conditions[id] = NUMBERED.has(id) ? (this.conditions[id] ?? 0) + value : 1; },
    async removeCondition(id, value = 1) {
      const left = (this.conditions[id] ?? 0) - value;
      if (left > 0 && NUMBERED.has(id)) this.conditions[id] = left; else delete this.conditions[id];
    },
    async update(data, options = {}) {
      this.updates.push({ data, options });
      for (const [k, v] of Object.entries(data)) {
        const parts = k.split(".").slice(1);           // "system.status.fortune.value" -> into this.system
        let o = this.system;
        for (const p of parts.slice(0, -1)) o = o[p] ??= {};
        o[parts.at(-1)] = v;
      }
    },
  };
  return a;
}
const token = (id, name, act, { hidden = false } = {}) => ({ id, name, actor: act, hidden });
function wall(id, label, ds = 0) {
  return { id, door: 1, ds, updates: [], getFlag: (s, k) => (s === "world" && k === "dmHelperName" ? label : undefined),
    async update(d) { this.updates.push(d); Object.assign(this, d); } };
}
function light(id, hidden = false) { return { id, hidden, updates: [], async update(d) { this.updates.push(d); Object.assign(this, d); } }; }
function world({ sandbox = true } = {}) {
  const miri = actor("Miri Starling (Tutorial)", { type: "character", sandbox: true, status: { fortune: { value: 2 }, fate: { value: 3 },
    resolve: { value: 1 }, resilience: { value: 2 }, corruption: { value: 5, max: 6 } }, experience: { total: 100, spent: 40, log: [{ amount: 100 }] } });
  const realMiri = actor("Miri Starling", { type: "character", status: { fortune: { value: 2 } }, experience: { total: 0, spent: 0, log: [] } });
  const bandit1 = actor("Bandit", { sandbox }), bandit2 = actor("Bandit", { sandbox }), keeper = actor("Innkeeper", { sandbox });
  const otto = actor("Otto", { sandbox: !sandbox });       // the other space's NPC
  const tokens = [token("t1", "Bandit 1", bandit1), token("t2", "Bandit 2", bandit2), token("t3", "Innkeeper", keeper),
    token("t9", "Miri Starling (Tutorial)", miri)];
  const scene = { id: "S1", name: "Old Toll Inn", tokens, walls: [wall("w1", "cellar hatch"), wall("w2", null, 1), { id: "w3", door: 0 }],
    lights: [light("L1"), light("L2", true)], getFlag: (s, k) => (s === "world" && k === "tutorial" ? sandbox : undefined) };
  const camp = { id: "S2", name: "Altdorf docks", tokens: [], walls: [], lights: [], getFlag: () => undefined };
  const calls = [];
  const macros = {};
  for (const name of ["Scene Maker", "DM Helper", "DM Tools", "YouTube Music"]) {
    macros[name] = { async execute({ args }) { calls.push({ macro: name, args }); return macros[name].answer?.(args) ?? "done"; } };
  }
  macros["Scene Maker"].answer = (a) => (a.action === "reveal" ? `${a.hidden ? "Hidden" : "Revealed"} on "Old Toll Inn": Bandit 2` : "done");
  const scenes = [scene, camp];
  scenes.get = (id) => scenes.find((s) => s.id === id);
  const env = { scene, mode: sandbox ? "tutorial" : "campaign", macro: (n) => macros[n], isPlayerToken: (t) => t.actor?.type === "character",
    actors: [miri, realMiri, bandit1, bandit2, keeper, otto], effects: () => EFFECTS, scenes };
  return { env, scene, camp, calls, macros, miri, realMiri, bandit2, keeper };
}
const run = (w, form, args, extra = {}) => D.runLine({ form, args, ...extra }, w.env);

// ---------- pure parts ----------
test("normName and pick: case, the, bold and quotes ignored; one, none and several", () => {
  assert.equal(D.normName('the **"Bandit 2"**'), "bandit 2");
  const things = [{ id: "t1", name: "Bandit 1" }, { id: "t2", name: "Bandit 2" }, { id: "t3", name: "Hooded man" }];
  assert.equal(D.pick(things, "bandit 2", "token", "").hit.id, "t2");
  assert.equal(D.pick(things, "t1", "token", "").hit.id, "t1", "by id");
  assert.equal(D.pick(things, "Hooded", "token", "").hit.id, "t3", "the one name that starts with it");
  assert.match(D.pick(things, "Bandit", "token", ' on "Inn"').error, /^2 tokens answer to "Bandit" on "Inn": Bandit 1 \(t1\), Bandit 2 \(t2\)/);
  const hers = [{ id: "p", name: "Miri Starling" }, { id: "h", name: "Miri's Riding Horse" }];
  assert.equal(D.pick(hers, "Miri", "actor", "").hit.id, "p", "her horse does not answer to her name");
  assert.equal(D.pick(hers, "Miri's", "actor", "").hit.id, "h");
  assert.match(D.pick(things, "Bandti 2", "token", "").error, /^no token "Bandti 2"/);
});

test("macroResult: the macros' failures, plain answers, and the id an add gives", () => {
  for (const bad of ["GM only", "FAILED: the cue", "no account a9", "No tokens matching x on \"Inn\".", "meet: no NPC token \"x\"",
    "meet: 2 tokens answer to \"Bandit\"", "accounts add needs text (written as the party knows it)", "name-door needs name",
    "kind must be one of debt, promise", "watch ops: add | list", "actions: narrate, date", "Foundry Tube module is not active",
    "DM Helper error: boom", "reveal: no scene", "Hiding x\nRefused: the world clock is the campaign's right now"]) {
    assert.match(D.macroResult(bad, "x", null), /^failed: /, bad);
  }
  assert.equal(D.macroResult("title card shown", "card", null), "ok");
  assert.equal(D.macroResult("", "card", null), "ok");
  assert.equal(D.macroResult("Added a7 12 shillings owed to Otto; Otto; 12 SS. Shown on the \"Party ledger\" page.", "accounts", "add"),
    "ok: accounts added as a7");
  assert.equal(D.macroResult('added w3 "cellar" [armed, once]: door "cellar hatch" opens\nPlayers can\'t see it.', "watch", "add"),
    "ok: watch added as w3");
  assert.equal(D.macroResult("Closed a7 ...", "accounts", "close"), "ok");
  assert.equal(D.macroResult("no score music is playing", "score", null, { end: true }), "ok", "ending a score that is not playing");
  assert.match(D.macroResult("no score music is playing", "score", null, { next: true }), /^failed: /);
  assert.equal(D.macroResult("held: the score is switched off, so the helper names no music", "score", null), "ok", "a hold is not a failure");
  for (const bad of ['meet: "Miri Starling" is a player\'s token; those are never changed.',
    'meet: no picture "x" in the list, nothing changed. faces {want: "<trade>"} lists them']) {
    assert.match(D.macroResult(bad, "meet", null), /^failed: /, bad);
  }
  const met = 'Known now on "Inn": "Hooded man" -> "Rolf Brandt" (picture townsman-3).';
  assert.equal(D.macroResult(met + "\nCard npcs/rolf-brandt.md must say: met: true, token: townsman-3, seen_as: Hooded man (not yet: met, token).",
    "meet", null), "ok: Card npcs/rolf-brandt.md must say: met: true, token: townsman-3, seen_as: Hooded man (not yet: met, token).");
  assert.equal(D.macroResult(met + "\nCard npcs/rolf-brandt.md must say: met: true, token: townsman-3 (it does).", "meet", null), "ok",
    "a card that already says it needs no word");
  assert.match(D.macroResult(met + "\nNo card yet: make npcs/rolf-brandt.md with name: Rolf Brandt, met: true, token: townsman-3.", "meet", null),
    /^ok: No card yet: make npcs\/rolf-brandt\.md/);
});

test("conditionFor and xpUpdate", () => {
  assert.equal(D.conditionFor(EFFECTS, "Bleeding").id, "bleeding");
  assert.equal(D.conditionFor(EFFECTS, "STUNNED").id, "stunned");
  assert.equal(D.conditionFor(EFFECTS, "Bleed"), null);
  const up = D.xpUpdate({ total: 100, spent: 40, log: [{ amount: 100 }] }, 50, "the session");
  assert.deepEqual(Object.keys(up).sort(), ["system.details.experience.log", "system.details.experience.total"]);
  assert.equal(up["system.details.experience.total"], 150);
  assert.deepEqual(up["system.details.experience.log"].at(-1), { amount: 50, reason: "the session", spent: 40, total: 150, type: "total" });
  assert.equal(up["system.details.experience.log"].length, 2);
});

// ---------- each form ----------
test("condition: on with levels, stacking, off; a PC may be given one; a bad name lists the tokens", async () => {
  const w = world();
  assert.equal(await run(w, "condition", { token: "Bandit 2", condition: "Bleeding", value: 2, off: false }), "ok");
  assert.equal(w.bandit2.conditions.bleeding, 2);
  assert.equal(await run(w, "condition", { token: "the bandit 2", condition: "bleeding", value: 1, off: false }), "ok");
  assert.equal(w.bandit2.conditions.bleeding, 3, "Conditions stack, as the system adds them");
  assert.equal(await run(w, "condition", { token: "Bandit 2", condition: "Bleeding", value: 1, off: true }), "ok");
  assert.equal(w.bandit2.conditions.bleeding, undefined, "off takes every level");
  assert.match(await run(w, "condition", { token: "Bandit 2", condition: "Prone", value: 1, off: true }), /^ok: Bandit 2 did not have prone/);
  assert.equal(await run(w, "condition", { token: "Miri Starling (Tutorial)", condition: "Fatigued", value: 1, off: false }), "ok");
  assert.equal(w.miri.conditions.fatigued, 1, "a rule may give a PC a Condition");
  const r = await run(w, "condition", { token: "Bandti 2", condition: "Prone", value: 1, off: false });
  assert.match(r, /^failed: no token "Bandti 2" on "Old Toll Inn" \(NPC tokens: Bandit 1, Bandit 2, Innkeeper\)$/);
  assert.match(await run(w, "condition", { token: "Bandit", condition: "Prone", value: 1, off: false }), /^failed: 2 tokens answer to "Bandit"/);
  assert.match(await run(w, "condition", { token: "Bandit 2", condition: "Grumpy", value: 1, off: false }), /^failed: "Grumpy" is not a Condition/);
});

test("condition Surprised answers with a fact, which brings the DM its look-up (#124)", async () => {
  const w = world();
  assert.equal(await run(w, "condition", { token: "Miri Starling (Tutorial)", condition: "Surprised", value: 1, off: false }),
    "ok: Miri Starling (Tutorial) is Surprised (Core p. 169)");
  assert.equal(w.miri.conditions.surprised, 1);
  assert.equal(await run(w, "condition", { token: "Bandit 2", condition: "surprised", value: 1, off: false }), "ok: Bandit 2 is Surprised (Core p. 169)");
  assert.equal(await run(w, "condition", { token: "Bandit 2", condition: "Surprised", value: 1, off: false }), "ok: Bandit 2 is Surprised (Core p. 169)",
    "already Surprised: the same fact");
  assert.equal(await run(w, "condition", { token: "Bandit 2", condition: "Surprised", value: 1, off: true }), "ok", "taking it off is a plain ok");
  assert.equal(w.bandit2.conditions.surprised, undefined);
  assert.equal(await run(w, "condition", { token: "Bandit 2", condition: "Prone", value: 1, off: false }), "ok", "other Conditions stay a plain ok");
});

test("hide and show go through the Scene Maker's reveal; a player's token is refused", async () => {
  const w = world();
  assert.equal(await run(w, "hide", { token: "Bandit 2" }), "ok");
  assert.deepEqual(w.calls.at(-1), { macro: "Scene Maker", args: { action: "reveal", who: ["t2"], hidden: true, place: "S1", space: "sandbox" } });
  w.scene.tokens[1].hidden = true;
  const n = w.calls.length;
  assert.equal(await run(w, "hide", { token: "Bandit 2" }), "ok", "already hidden: nothing to do");
  assert.equal(w.calls.length, n);
  assert.equal(await run(w, "show", { token: "Bandit 2" }), "ok");
  assert.equal(w.calls.at(-1).args.hidden, false);
  assert.match(await run(w, "hide", { token: "Miri Starling (Tutorial)" }), /^refused: "Miri Starling \(Tutorial\)" is a player's token/);
  assert.equal(w.calls.length, n + 1, "nothing called for the PC");
});

test("door by label or wall id; light on and off; unknown ones list what is there", async () => {
  const w = world();
  assert.equal(await run(w, "door", { door: "Cellar Hatch", state: "locked" }), "ok");
  assert.deepEqual(w.scene.walls[0].updates, [{ ds: 2 }]);
  assert.equal(await run(w, "door", { door: "w2", state: "open" }), "ok");
  assert.deepEqual(w.scene.walls[1].updates, [], "already open");
  assert.match(await run(w, "door", { door: "front", state: "open" }), /^failed: no door "front" on "Old Toll Inn" \(doors: cellar hatch \(w1\), w2 \(w2\)\)/);
  assert.equal(await run(w, "light", { light: "L1", on: false }), "ok");
  assert.deepEqual(w.scene.lights[0].updates, [{ hidden: true }]);
  assert.equal(await run(w, "light", { light: "L2", on: true }), "ok");
  assert.deepEqual(w.scene.lights[1].updates, [{ hidden: false }]);
  assert.match(await run(w, "light", { light: "L9", on: true }), /^failed: no light "L9".*light ids: L1, L2/);
});

test("sheet: a value, a change, Corruption without the system's roll and with the limit told; an NPC has no Fortune", async () => {
  const w = world();
  assert.equal(await run(w, "sheet", { actor: "Miri Starling (Tutorial)", field: "fortune", value: 3 }), "ok");
  assert.equal(w.miri.system.status.fortune.value, 3);
  assert.equal(await run(w, "sheet", { actor: "miri starling (tutorial)", field: "resolve", by: -1 }), "ok");
  assert.equal(w.miri.system.status.resolve.value, 0);
  assert.equal(await run(w, "sheet", { actor: "Miri Starling (Tutorial)", field: "resolve", by: -1 }), "ok", "never below 0");
  assert.equal(w.miri.system.status.resolve.value, 0);
  w.env.corruption = null;                                   // Corruption's code (#92) not loaded: the old answer
  const r = await run(w, "sheet", { actor: "Miri Starling (Tutorial)", field: "corruption", by: 2 });
  assert.match(r, /^ok: Miri Starling \(Tutorial\)'s Corruption is 7, over the limit of 6: a Challenging \(\+0\) Endurance test/);
  assert.deepEqual(w.miri.updates.at(-1).options, { skipCorruption: true, malusCorruption: true });
  const after = [];
  w.env.corruption = { afterSheet: (actor, before, now) => { after.push([actor.name, before, now]); return "ok: told and opened"; } };
  assert.equal(await run(w, "sheet", { actor: "Miri Starling (Tutorial)", field: "corruption", by: 1 }), "ok: told and opened");
  assert.deepEqual(after, [["Miri Starling (Tutorial)", 7, 8]], "Corruption's code answers: the player told, the limit checked");
  assert.match(await run(w, "sheet", { actor: "Innkeeper", field: "fortune", value: 1 }), /^failed: Innkeeper has no fortune/);
  assert.match(await run(w, "sheet", { actor: "Miri Starling (Tutorial)", field: "wounds", value: 1 }), /^refused: /);
});

test("sin (#93 Build 2b): on the sheet, a PC's told to the table with its reason, an NPC's not; dispel goes to magic by code", async () => {
  const w = world();
  w.miri.system.status.sin = { value: 0 }; w.keeper.system.status.sin = { value: 0 };
  const told = [], asked = [];
  w.env.isPC = (a) => a.type === "character";
  w.env.magic = { sinChanged: (a, was, now, why) => told.push([a.name, was, now, why]), dispelSwitch: (t, on) => { asked.push([t.name, on]); return "ok: set"; } };
  assert.equal(await run(w, "sheet", { actor: "Miri Starling (Tutorial)", field: "sin", by: 2, reason: "broke an oath" }), "ok");
  assert.equal(w.miri.system.status.sin.value, 2);
  assert.equal(await run(w, "sheet", { actor: "Miri Starling (Tutorial)", field: "sin", by: -5 }), "ok", "never below 0");
  assert.equal(await run(w, "sheet", { actor: "Innkeeper", field: "sin", by: 1 }), "ok", "any character: the Wrath may be turned on anyone");
  assert.deepEqual(told, [["Miri Starling (Tutorial)", 0, 2, "broke an oath"], ["Miri Starling (Tutorial)", 2, 0, ""]]);
  w.env.magic.sinChanged = undefined;
  assert.equal(await run(w, "sheet", { actor: "Miri Starling (Tutorial)", field: "sin", value: 1 }), "ok", "magic not loaded: the sheet still changes");
  assert.equal(await run(w, "dispel", { who: w.keeper.name, on: false }), "ok: set");
  assert.deepEqual(asked, [["Innkeeper", false]]);
  assert.match(await run(w, "dispel", { who: "Nobody", on: false }), /^failed: no token/);
  w.env.magic = null;
  assert.match(await run(w, "dispel", { who: "Innkeeper", on: true }), /^failed: magic by code is not loaded/);
});

test("area (#178): the line goes to magic's areas with the players' map; not loaded says so", async () => {
  const w = world(), asked = [];
  w.env.magic = { area: async (a, o) => { asked.push([a.op, a.who, !!o.scene]); return "ok: it is over"; } };
  assert.equal(await run(w, "area", { op: "end", who: "Cult Magus" }), "ok: it is over");
  assert.deepEqual(asked, [["end", "Cult Magus", true]]);
  w.env.magic = null;
  assert.match(await run(w, "area", { op: "end", who: "Cult Magus" }), /^failed: magic by code is not loaded/);
});

test("drink (#182): a token on the players' map first, a sheet with no token next; one name wrong and nobody drinks", async () => {
  const w = world(), asked = [];
  w.env.drunk = { line: (a, o) => { asked.push([a.what ?? a.op, o.actors.map((x) => x.name)]); return "ok: owed"; } };
  assert.equal(await run(w, "drink", { who: ["Miri", "Innkeeper"], what: "ale", strength: null }), "ok: owed");
  assert.deepEqual(asked, [["ale", [w.miri.name, w.keeper.name]]]);
  assert.match(await run(w, "drink", { who: ["Miri", "Nobody"], what: "ale" }), /^failed: no actor/);
  assert.match(await run(w, "drink", { who: [], what: "ale" }), /^failed: the line names nobody/);
  assert.equal(asked.length, 1, "nothing was poured for either");
  assert.equal(await run(w, "drink", { who: ["Miri"], op: "sober" }), "ok: owed");
  w.env.drunk = null;
  assert.match(await run(w, "drink", { who: ["Miri"], what: "ale" }), /^failed: drinking is not loaded/);
});

test("corruption (#92): the line goes to Corruption's code with the players' scene and the space; not loaded says so", async () => {
  const w = world();
  const asked = [];
  w.env.corruption = { line: (a, o) => { asked.push([a, o.scene?.name, o.space]); return "ok: Corruption tests open for Miri"; } };
  const a = { strength: "minor", skill: "endurance", who: "everyone", source: "the shard" };
  assert.equal(await run(w, "corruption", a), "ok: Corruption tests open for Miri");
  assert.deepEqual(asked, [[a, "Old Toll Inn", w.env.mode === "tutorial" ? "sandbox" : "campaign"]]);
  w.env.corruption = null;
  assert.match(await run(w, "corruption", a), /^failed: Corruption is not loaded/);
});

test("mutate and fall (#82): the card and the handover are fallen.js's; the line's space and names are checked here", async () => {
  const w = world();
  const asked = [];
  w.env.fallen = {
    line: (actor, a) => { asked.push(["line", actor.name, a]); return "ok: the card is up"; },
    fall: (actor, o) => { asked.push(["fall", actor.name, o]); return "refused: Miri Starling (Tutorial) is not falling"; },
  };
  assert.equal(await run(w, "mutate", { actor: "Miri Starling (Tutorial)", other: true, kind: "mind", choice: null }), "ok: the card is up");
  assert.equal(await run(w, "fall", { actor: "Miri Starling (Tutorial)" }), "refused: Miri Starling (Tutorial) is not falling");
  assert.deepEqual(asked, [["line", "Miri Starling (Tutorial)", { other: true, kind: "mind", choice: null }], ["fall", "Miri Starling (Tutorial)", { space: "sandbox" }]]);
  await run(w, "fall", { actor: "Miri Starling" });
  assert.equal(asked.at(-1)[1], "Miri Starling (Tutorial)", "in the sandbox a PC's name means its copy: a sandbox line never touches the real PC");
  assert.match(await run(w, "mutate", { actor: "Nobody" }), /^failed: no actor/);
  w.env.fallen = null;
  assert.match(await run(w, "fall", { actor: "Miri Starling (Tutorial)" }), /^failed: the mutation card is not loaded/);
});

test("grudge: the Book of Grudges gets the actors by name, in the line's own space; an award marks a settled one", async () => {
  const w = world(), asked = [];
  w.env.grudges = { line: (a, o) => { asked.push([a.op, o.actor?.name, o.heir?.name, o.space]); return "ok: x"; }, xpGiven: (a, why) => asked.push([a.name, why]) };
  assert.equal(await run(w, "grudge", { op: "tonight" }), "ok: x");
  assert.equal(await run(w, "grudge", { op: "meet", actor: "Miri", culprit: "Udo" }), "ok: x");
  assert.equal(await run(w, "xp", { actor: "Miri", amount: 25, reason: "a Grudge settled: Udo" }), "ok");
  assert.deepEqual(asked, [["tonight", undefined, undefined, "sandbox"], ["meet", "Miri Starling (Tutorial)", undefined, "sandbox"], ["Miri Starling (Tutorial)", "a Grudge settled: Udo"]]);
  assert.match(await run(w, "grudge", { op: "legacy", actor: "Miri", heir: "Innkeeper" }), /^failed: Innkeeper is no character/);
  assert.match(await run(w, "grudge", { op: "meet", actor: "Zed", culprit: "x" }), /^failed: no actor "Zed"/);
  w.env.grudges = null;
  assert.match(await run(w, "grudge", { op: "tonight" }), /^failed: the Book of Grudges is not loaded/);
});

test("sound (#174): beds.js takes the DM's words as they are; not loaded fails", async () => {
  const w = world();
  const asked = [];
  w.env.beds = { line: (what) => { asked.push(what); return what === "kazoo" ? 'failed: no sound "kazoo"' : "ok"; } };
  assert.equal(await run(w, "sound", { what: "wolf howl" }), "ok");
  assert.match(await run(w, "sound", { what: "kazoo" }), /^failed: no sound/);
  assert.deepEqual(asked, ["wolf howl", "kazoo"]);
  w.env.beds = null;
  assert.match(await run(w, "sound", { what: "wood" }), /^failed: background sounds are not loaded/);
});

test("influence (#93): magic.js sets or clears Malignant Influence on the players' map; not loaded fails", async () => {
  const w = world();
  const asked = [];
  w.env.magic = { influence: (on, why, o) => { asked.push([on, why, o === undefined]); return on ? "ok: Malignant Influence is on" : "ok: no Malignant Influence"; } };
  assert.equal(await run(w, "influence", { on: true, why: "a warpstone shard" }), "ok: Malignant Influence is on");
  assert.equal(await run(w, "influence", { on: false }), "ok: no Malignant Influence");
  assert.deepEqual(asked, [[true, "a warpstone shard", true], [false, "", true]]);
  w.env.magic = null;
  assert.match(await run(w, "influence", { on: true }), /^failed: magic by code is not loaded/);
});

test("casting, praying, interrupt, vent (#93 Build 2a): magic-pc.js gets the token, or the map for here; not loaded fails", async () => {
  const w = world();
  const asked = [];
  w.env.magic = { standing: (a, o) => { asked.push(["standing", a.kind, a.here ? "here" : o.token.name, o.scene === w.env.scene]); return "ok: set"; },
    interrupt: (t, why) => { asked.push(["interrupt", t.name, why]); return "ok: owed"; }, vent: (t) => { asked.push(["vent", t.name]); return "ok: gone"; } };
  const tok = [...w.env.scene.tokens][0].name;
  assert.equal(await run(w, "casting", { kind: "casting", who: tok, tens: -10 }), "ok: set");
  assert.equal(await run(w, "praying", { kind: "praying", here: true, sl: -1 }), "ok: set");
  assert.equal(await run(w, "interrupt", { who: tok, why: "the roof" }), "ok: owed");
  assert.equal(await run(w, "vent", { who: tok }), "ok: gone");
  assert.deepEqual(asked, [["standing", "casting", tok, true], ["standing", "praying", "here", true], ["interrupt", tok, "the roof"], ["vent", tok]]);
  assert.match(await run(w, "vent", { who: "Nobody" }), /^failed: no token/);
  w.env.magic = null;
  assert.match(await run(w, "casting", { kind: "casting", who: tok, tens: -10 }), /^failed: magic by code is not loaded/);
});

test("owed drop (#90, #93 Build 2a): the owed tests, and a player's cast still to be applied", async () => {
  const w = world(), who = "Miri Starling (Tutorial)";
  let casts = [], said = "ok: Miri owed no such test";
  w.env.tests = { line: async () => said };
  w.env.magic = { dropCasts: async (a, spell) => (a.name === who && spell === "Dart" ? casts : []), owedCasts: (a) => (a.name === who ? casts : []) };
  assert.equal(await run(w, "owed", { op: "drop", actor: who }), said, "no cast owed: the test engine's own answer");
  casts = ["Dart"];
  assert.equal(await run(w, "owed", { op: "drop", actor: who }), "ok: Miri owed no such test. Cast and not yet applied: Dart (name it on the line to let it go).",
    "a bare line is about their tests: the cast stays the player's");
  assert.equal(await run(w, "owed", { op: "drop", actor: who, test: "Dart" }), "ok: Dart: cast and not applied, let go.");
  assert.equal(await run(w, "owed", { op: "drop", actor: who, test: "Cool" }), said);
  said = "ok: dropped Miri's Cool for Fear 2 (the troll)";
  assert.equal(await run(w, "owed", { op: "drop", actor: who }), said);
  w.env.magic = null;
  assert.equal(await run(w, "owed", { op: "drop", actor: who }), said);
});

test("options (#99): the PC's player is shown the full note by options.js; deadly passes on; a bad name fails", async () => {
  const w = world();
  const asked = [];
  w.env.options = { mark: (actor, o) => { asked.push([actor.name, o.deadly]); return "ok: Miri's player is shown the full note (Fortune 2)"; } };
  assert.equal(await run(w, "options", { actor: "Miri Starling (Tutorial)", deadly: false }), "ok: Miri's player is shown the full note (Fortune 2)");
  assert.equal(await run(w, "options", { actor: "Miri Starling (Tutorial)", deadly: true }), "ok: Miri's player is shown the full note (Fortune 2)");
  assert.deepEqual(asked, [["Miri Starling (Tutorial)", false], ["Miri Starling (Tutorial)", true]]);
  assert.match(await run(w, "options", { actor: "Nobody" }), /^failed: no actor/);
  w.env.options = null;
  assert.match(await run(w, "options", { actor: "Miri Starling (Tutorial)" }), /^failed: the options note is not loaded/);
});

test("hitch and unhitch go to the vehicles' code, with the map (#131)", async () => {
  const w = world(), asked = [];
  w.env.vehicle = { line: async (form, a, o) => { asked.push([form, a, !!o.scene, typeof o.pick]); return "ok: in harness"; } };
  assert.equal(await run(w, "hitch", { animal: "Nag", vehicle: "Coach" }), "ok: in harness");
  assert.equal(await run(w, "unhitch", { animal: "Nag" }), "ok: in harness");
  assert.deepEqual(asked, [["hitch", { animal: "Nag", vehicle: "Coach" }, true, "function"], ["unhitch", { animal: "Nag" }, true, "function"]]);
  w.env.vehicle.wreck = { line: async (form, a, o) => `ok: ${form} ${a.vehicle}, ${!!o.scene}, ${typeof o.pick}` };
  assert.equal(await run(w, "inhand", { vehicle: "Coach" }), "ok: inhand Coach, true, function", "a runaway in hand again, by the DM's own test (Build 2)");
  assert.equal(await run(w, "crash", { vehicle: "Coach" }), "ok: crash Coach, true, function", "or striking something, by the DM's word");
  w.env.vehicle = null;
  for (const form of ["inhand", "crash"]) assert.match(await run(w, form, { vehicle: "Coach" }), /^failed: vehicles are not loaded/);
  assert.match(await run(w, "hitch", { animal: "Nag", vehicle: "Coach" }), /^failed: vehicles are not loaded/);
  w.env.scene = null;
  assert.match(await run(w, "unhitch", { animal: "Nag" }), /^failed: no map is up/);
});

test("xp: one update with the total and the log entry", async () => {
  const w = world();
  assert.equal(await run(w, "xp", { actor: "Miri Starling (Tutorial)", amount: 50, reason: "the session" }), "ok");
  assert.equal(w.miri.updates.length, 1);
  const d = w.miri.updates[0].data;
  assert.equal(d["system.details.experience.total"], 150);
  assert.equal(d["system.details.experience.log"].at(-1).reason, "the session");
  assert.match(await run(w, "xp", { actor: "Innkeeper", amount: 50, reason: "x" }), /^failed: Innkeeper has no experience/);
});

test("the space: a line touches only its own space's scene and actors", async () => {
  const w = world();
  assert.equal(await run(w, "sheet", { actor: "Miri Starling", field: "fortune", value: 1 }), "ok", "the PC's plain name is its copy here");
  assert.equal(w.realMiri.updates.length, 0, "never the real PC");
  assert.equal(w.miri.system.status.fortune.value, 1);
  assert.match(await run(w, "sheet", { actor: "Otto", field: "corruption", value: 1 }), /^refused: "Otto" is not a sandbox copy/);
  const c = world({ sandbox: false });                     // a campaign line, the players on a campaign scene
  assert.equal(await run(c, "xp", { actor: "Miri Starling", amount: 10, reason: "x" }), "ok");
  assert.match(await run(c, "xp", { actor: "Miri Starling (Tutorial)", amount: 10, reason: "x" }), /^refused: .*is a sandbox copy/);
  const away = world();                                    // a sandbox line while the players are on a campaign scene
  away.env.scene = away.camp;
  assert.match(await run(away, "hide", { token: "Bandit 2" }), /^failed: the players are on "Altdorf docks", a campaign scene, and this line is the sandbox's/);
  assert.match(await D.runLine({ form: "macro", macro: "DM Helper", action: "accounts", args: { op: "add", text: "x" } }, away.env), /^failed: the players are on/);
  const fx = world();
  assert.match(await D.runLine({ form: "macro", macro: "DM Tools", action: "fx", args: { scene: "Altdorf docks", preset: "rain" } }, fx.env),
    /^refused: "Altdorf docks" is a campaign scene/);
});

test("the macro form: the DM's own arguments, with the space added, and the answer read", async () => {
  const w = world();
  w.macros["DM Helper"].answer = () => "Added a7 12 shillings owed to Otto; Otto; 12 SS.";
  const r = await D.runLine({ form: "macro", macro: "DM Helper", action: "accounts", args: { op: "add", kind: "debt", text: "12 shillings owed to Otto" } }, w.env);
  assert.equal(r, "ok: accounts added as a7");
  assert.deepEqual(w.calls.at(-1), { macro: "DM Helper", args: { op: "add", kind: "debt", text: "12 shillings owed to Otto", action: "accounts", space: "sandbox" } });
  w.macros["DM Tools"].answer = () => "no such journal";
  assert.equal(await D.runLine({ form: "macro", macro: "DM Tools", action: "show", args: { journal: "x" } }, w.env), "failed: no such journal");
  w.macros["YouTube Music"].answer = () => { throw new Error("tube gone"); };
  assert.deepEqual(await D.runLines([{ form: "macro", macro: "YouTube Music", action: "score", args: { cue: "dread" } },
    { form: "light", args: { light: "L1", on: false } }], w.env), ["failed: tube gone", "ok"], "one line's error never stops the next");
  assert.match(await D.runLine({ form: "macro", macro: "Nope", action: "x", args: {} }, w.env), /^failed: no "Nope" macro/);
});

// ---------- hand.js ----------
test("hand.js runs a do chore through do.js and answers the results as a JSON list", async () => {
  const w = world();
  const ans = await hand.runChore({ kind: "do", mode: "tutorial", args: { lines: [
    { n: 1, form: "hide", args: { token: "Bandit 2" }, text: "> Do: hide Bandit 2" },
    { n: 2, form: "hide", args: { token: "Miri Starling (Tutorial)" }, text: "> Do: hide Miri" }], by: "dm" } }, w.env);
  const res = JSON.parse(ans);
  assert.equal(res.length, 2);
  assert.equal(res[0], "ok");
  assert.match(res[1], /^refused: /);
});

test("hand.js's state chore runs the DM Helper's status in the chore's space", async () => {
  const w = world();
  w.macros["DM Helper"].answer = (a) => `status of the ${a.space ?? "campaign"}`;
  assert.equal(await hand.runChore({ kind: "state", mode: "tutorial", args: {} }, w.env), "status of the sandbox");
  assert.deepEqual(w.calls.at(-1).args, { action: "status", space: "sandbox" });
  assert.equal(await hand.runChore({ kind: "state", mode: "campaign", args: {} }, w.env), "status of the campaign");
  assert.deepEqual(w.calls.at(-1).args, { action: "status" });
  assert.equal(await hand.runChore({ kind: "state", mode: "campaign", args: {} }, { ...w.env, macro: () => null }), "failed: no DM Helper macro");
});

// ---------- the DM's "> NPC:" and "> Move:" lines (issue #24, brief npc-state-movement.md sections 2 and 4) ----------
test("engaged lines go to MalusNPC.engagedLine with the tokens' ids; Engaged is never given as a Condition (#85)", async () => {
  const w = world();
  const got = [];
  w.env.npc = { engagedLine: async (args, env) => { got.push({ ...args, scene: env.scene?.name }); return "ok: Engaged now: Bandit 2 with Miri Starling"; } };
  assert.equal(await run(w, "engaged", { a: "Bandit 2", b: "Miri Starling (Tutorial)", off: false }), "ok: Engaged now: Bandit 2 with Miri Starling");
  assert.equal(await run(w, "engaged", { a: "Miri", b: null, off: true }), "ok: Engaged now: Bandit 2 with Miri Starling");
  assert.deepEqual(got, [{ aId: "t2", bId: "t9", off: false, scene: "Old Toll Inn" }, { aId: "t9", bId: null, off: true, scene: "Old Toll Inn" }]);
  assert.match(await run(w, "engaged", { a: "Nobody", b: "Miri", off: false }), /^failed: no token "Nobody"/);
  assert.match(await run(w, "engaged", { a: "Bandit", b: "Miri", off: false }), /^failed: 2 tokens answer to "Bandit"/);
  w.env.npc = {};
  assert.match(await run(w, "engaged", { a: "Bandit 2", b: "Miri", off: false }), /^failed: the Engaged status is not loaded/);
  w.env.effects = () => [...EFFECTS, { id: "engaged", name: "Engaged" }];
  assert.match(await run(w, "condition", { token: "Bandit 2", condition: "Engaged", value: 1, off: false }), /^refused: Engaged is not a Condition to give: .*"> Do: not engaged <A>"/);
  assert.deepEqual(w.bandit2.conditions, {});
});

test("npc and move lines go to MalusNPC.runLine with the players' scene, in the line's own space only", async () => {
  const w = world();
  const got = [];
  w.env.npc = { runLine: async (form, args, env) => { got.push({ form, args, scene: env.scene?.name }); return form === "move" ? "failed: [Move] no way" : "ok"; } };
  assert.deepEqual(await D.runLines([{ form: "npc", args: { text: "> NPC: Bandit 2, doing dicing" } },
    { form: "move", args: { text: "> Move: Bandit 2 to the door" } }], w.env), ["ok", "failed: [Move] no way"]);
  assert.deepEqual(got.map((g) => [g.form, g.args.text, g.scene]),
    [["npc", "> NPC: Bandit 2, doing dicing", "Old Toll Inn"], ["move", "> Move: Bandit 2 to the door", "Old Toll Inn"]]);
  const away = world();
  away.env.npc = w.env.npc;
  away.env.scene = away.camp;
  assert.match(await D.runLine({ form: "npc", args: { text: "> NPC: Bandit 2, doing x" } }, away.env), /^failed: the players are on "Altdorf docks"/);
  const none = world();
  none.env.scene = null;
  none.env.npc = w.env.npc;
  assert.equal(await D.runLine({ form: "move", args: { text: "> Move: Bandit 2 to the door" } }, none.env), "failed: no map is up for the players");
  const old = world();                                     // the NPC module not loaded in this window
  assert.match(await D.runLine({ form: "npc", args: { text: "> NPC: Bandit 2, doing x" } }, { ...old.env, npc: null }), /^failed: the NPC state is not loaded/);
});

test("a do chore's seq is marked as run once its lines are done, so a later line of the same reply can wait on it", async () => {
  const w = world();
  const marked = [];
  globalThis.MalusNPC = { markRan: (s) => marked.push(s), runLine: async () => "ok" };
  try {
    await hand.runChore({ kind: "do", mode: "tutorial", args: { seq: 17, lines: [{ n: 1, form: "npc", args: { text: "> NPC: Bandit 2, doing x" } }] } }, w.env);
    assert.deepEqual(marked, [17]);
    await hand.runChore({ kind: "do", mode: "tutorial", args: { lines: [] } }, w.env);
    assert.deepEqual(marked, [17], "no seq, nothing marked");
  } finally { delete globalThis.MalusNPC; }
});

test("ping: Foundry's map ping on a token, a door or a light; never a hidden token or a shut secret door; one a chore", async () => {
  const w = world();
  w.scene.grid = { size: 100 };
  Object.assign(w.scene.tokens[1], { x: 200, y: 300, width: 1, height: 1 });           // Bandit 2
  w.scene.tokens.push({ id: "t5", name: "Hooded man", hidden: true, x: 0, y: 0 });
  Object.assign(w.scene.walls[0], { c: [100, 100, 300, 100] });                        // cellar hatch
  w.scene.walls.push({ id: "w7", door: 2, ds: 0, c: [0, 0, 0, 200], getFlag: (s, k) => (k === "dmHelperName" ? "bookcase" : undefined) });
  Object.assign(w.scene.lights[0], { x: 640, y: 480 });
  const pings = [];
  w.env.ping = async (scene, point, opts) => { pings.push({ scene: scene.id, point, pull: opts.pull }); return "ok"; };
  assert.equal(await run(w, "ping", { target: "Bandit 2", pull: false }), "ok");
  assert.deepEqual(pings.at(-1), { scene: "S1", point: { x: 250, y: 350 }, pull: false }, "the token's middle");
  assert.equal(await run(w, "ping", { target: "cellar hatch", pull: true }), "ok");
  assert.deepEqual(pings.at(-1), { scene: "S1", point: { x: 200, y: 100 }, pull: true }, "the door's middle, pulled");
  assert.equal(await run(w, "ping", { target: "L1" }), "ok");
  assert.deepEqual(pings.at(-1).point, { x: 640, y: 480 });
  assert.equal(await run(w, "ping", { target: "Miri" }), "ok", "a PC's token may be pointed at");
  assert.match(await run(w, "ping", { target: "Hooded man" }), /^refused: "Hooded man" is hidden/);
  assert.match(await run(w, "ping", { target: "bookcase" }), /^refused: "bookcase" is hidden/, "a shut secret door");
  w.scene.walls.at(-1).ds = 1;
  assert.equal(await run(w, "ping", { target: "bookcase" }), "ok", "an open secret door is no secret");
  const miss = await run(w, "ping", { target: "Bandti 2" });
  assert.match(miss, /^failed: no token, door or light "Bandti 2"/);
  assert.ok(!miss.includes("Hooded man"), "the list of tokens leaves out hidden ones");
  const n = pings.length;
  assert.deepEqual(await D.runLines([{ form: "ping", args: { target: "Bandit 2" } }, { form: "ping", args: { target: "Innkeeper" } }], w.env),
    ["ok", "refused: one ping a reply, so it stays a pointer and not noise"]);
  assert.equal(pings.length, n + 1);
  const away = world(); away.env.scene = away.camp; away.env.ping = w.env.ping;
  assert.match(await D.runLine({ form: "ping", args: { target: "x" } }, away.env), /^failed: the players are on/);
});

test("canvasPing: Foundry's own canvas.ping, only when this window is on the players' map", async () => {
  const got = [];
  const scene = { id: "S1", name: "Old Toll Inn" };
  globalThis.CONFIG = { Canvas: { pings: { types: { PULSE: "pulse", PULL: "chevron" } } } };
  globalThis.canvas = { ready: true, scene, ping: async (p, o) => { got.push({ p, o }); return true; } };
  try {
    assert.equal(await D.canvasPing(scene, { x: 1, y: 2 }, { pull: false }), "ok");
    assert.deepEqual(got.at(-1), { p: { x: 1, y: 2 }, o: { pull: false, style: "pulse" } });
    assert.equal(await D.canvasPing(scene, { x: 1, y: 2 }, { pull: true }), "ok");
    assert.deepEqual(got.at(-1).o, { pull: true, style: "chevron" });
    globalThis.canvas.ping = async () => false;
    assert.match(await D.canvasPing(scene, { x: 1, y: 2 }), /outside the map/);
    globalThis.canvas.scene = { id: "S9", name: "GM Screen" };
    assert.match(await D.canvasPing(scene, { x: 1, y: 2 }), /^failed: the table's Gamemaster window is looking at "GM Screen"/);
    globalThis.canvas.ready = false;
    assert.match(await D.canvasPing(scene, { x: 1, y: 2 }), /no map drawn/);
  } finally { delete globalThis.canvas; delete globalThis.CONFIG; }
});

// ---------- a PC's movement in a fight by a line (issue #115, brief project-files/briefs/combat-move-limit.md) ----------
test("yards: the named token and the line's args go to the move limit, and its answer comes back", async () => {
  const w = world();
  const got = [];
  w.env.moveLimit = { yards: async (td, a) => { got.push([td.name, a]); return "ok: Miri Starling (Tutorial) may move 14 yd more this Round; 14 yd left"; } };
  assert.equal(await run(w, "yards", { token: "Miri Starling (Tutorial)", sprint: -2 }), "ok: Miri Starling (Tutorial) may move 14 yd more this Round; 14 yd left");
  assert.deepEqual(got, [["Miri Starling (Tutorial)", { token: "Miri Starling (Tutorial)", sprint: -2 }]]);
  assert.match(await run(w, "yards", { token: "Nobody", by: 4 }), /^failed: no token "Nobody"/);
  w.env.moveLimit = null;
  assert.match(await run(w, "yards", { token: "Bandit 2", by: 4 }), /^failed: the combat move limit is not loaded/);
});

// ---------- Advantage by a line (issue #86, brief project-files/briefs/advantage-tokens.md) ----------
test("advantage: +1, -1 and a number through the system's setAdvantage; the answer is the fact; refused outside a fight", async () => {
  const w = world();
  const hold = (a, max = 10) => {
    a.system.status.advantage = { value: 0, max };
    a.calls = [];
    a.setAdvantage = async function (v) { this.calls.push(v); this.system.status.advantage.value = Math.min(v, max); };   // the system holds the cap
  };
  hold(w.bandit2); hold(w.miri);
  const fight = { started: true, scene: { id: "S1" }, combatants: [{ tokenId: "t2" }, { tokenId: "t9" }] };
  w.env.combats = [];
  assert.match(await run(w, "advantage", { token: "Bandit 2", by: 1 }), /^refused: Advantage is only held in a fight/);
  w.env.combats = [{ started: true, scene: { id: "S1" }, combatants: [], flags: { "malus-narrator": { counter: { by: "code" } } } }];
  assert.match(await run(w, "advantage", { token: "Bandit 2", by: 1 }), /^refused: Advantage is only held in a fight/, "the round counter is no fight");
  w.env.combats = [{ started: true, scene: { id: "S2" }, combatants: [{ tokenId: "t2" }] }];
  assert.match(await run(w, "advantage", { token: "Bandit 2", by: 1 }), /^refused/, "a fight on another map");
  w.env.combats = [fight];
  assert.match(await run(w, "advantage", { token: "Innkeeper", by: 1 }), /^refused: Innkeeper is not in the fight/);
  assert.equal(await run(w, "advantage", { token: "Bandit 2", by: 1 }), "ok: Bandit 2 has 1");
  assert.equal(await run(w, "advantage", { token: "bandit 2", by: 1 }), "ok: Bandit 2 has 2");
  assert.equal(await run(w, "advantage", { token: "Bandit 2", by: -1 }), "ok: Bandit 2 has 1");
  assert.equal(await run(w, "advantage", { token: "Bandit 2", by: -5 }), "ok: Bandit 2 has 0", "never below 0");
  assert.equal(await run(w, "advantage", { token: "Bandit 2", value: 4 }), "ok: Bandit 2 has 4");
  assert.equal(await run(w, "advantage", { token: "Bandit 2", by: 9 }), "ok: Bandit 2 has 10", "the cap is the system's");
  assert.deepEqual(w.bandit2.calls, [1, 2, 1, 0, 4, 10]);
  assert.equal(await run(w, "advantage", { token: "Bandit 2", value: 10 }), "ok: Bandit 2 has 10");
  assert.equal(w.bandit2.calls.length, 6, "nothing is written when nothing changes");
  // a PC's token too: a point a rule gives a PC (an Assess) is a rule's result
  assert.equal(await run(w, "advantage", { token: "Miri Starling (Tutorial)", by: 1 }), "ok: Miri Starling (Tutorial) has 1");
  assert.match(await run(w, "advantage", { token: "Nobody", by: 1 }), /^failed: no token "Nobody"/);
  // the other space: a campaign line never touches a sandbox scene
  w.env.mode = "campaign";
  assert.match(await run(w, "advantage", { token: "Bandit 2", by: 1 }), /^failed: the players are on/);
  const none = world(); none.env.scene = null;
  assert.match(await run(none, "advantage", { token: "Bandit 2", by: 1 }), /^failed: no map is up/);
});
