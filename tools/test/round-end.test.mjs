// Tests for the round end done by code (2026-11-26, issue #75 Build 1, brief project-files/briefs/round-end.md):
// malus-narrator/round-end-engine.js (what is pressed where, what a test window gets, the round mark, the Fear reminder,
// the DM's line) and the Foundry half in round-end.js on a mock of the few globals it reads. Run anywhere with Node 18+:
//   node --test tools/test/
// The real check is dm-kit/build-test/round-end/ in the PC step (WFRP4e 10.1.2 in Foundry).
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MOD = (f) => pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator", f)).href;
const E = await import(MOD("round-end-engine.js"));

// ---------- the cards ----------
const CARD = `
            <h2>Bleeding 2</h2>
            <a class="chat-button" data-action="conditionScript" data-combatant-id="cb1" data-cond-id="bleeding">Apply Bleeding 2</a>`;

test("parseCard: the system's round-end card, its combatant and Condition; nothing else", () => {
  assert.deepEqual(E.parseCard(CARD), { combatantId: "cb1", condId: "bleeding" });
  assert.equal(E.parseCard("<p>Damage Applied : 1</p>"), null, "a pressed card has no button");
  assert.equal(E.parseCard(`<a data-action="applyCondition" data-cond="stunned">Apply Stunned</a>`), null, "an @Condition button");
  assert.equal(E.parseCard(`<a data-action="conditionScript" data-cond-id="bleeding">x</a>`), null, "no combatant");
  assert.equal(E.parseCard(null), null);
  assert.deepEqual(E.CARD_CONDITIONS, ["bleeding", "poisoned", "ablaze"]);
});

test("pressWhere: an NPC's card here; a PC's in the window that plays them, else here", () => {
  assert.equal(E.pressWhere({ pc: false, window: "u2", self: "u1" }), "here");
  assert.equal(E.pressWhere({ pc: true, window: "u2", self: "u1" }), "there", "the player's own window");
  assert.equal(E.pressWhere({ pc: true, window: null, self: "u1" }), "here", "no player in: the losses apply here");
  assert.equal(E.pressWhere({ pc: true, window: "u1", self: "u1" }), "here", "the PC played from this window");
});

// ---------- the test windows ----------
test("testKind: the effect the system names at the end of a window's title", () => {
  const fx = [{ name: "Stunned", kind: "stunned" }, { name: "Fear (Trial source)", kind: "fear" }, { name: "Bleeding", kind: "bleeding" }];
  assert.equal(E.testKind("Endurance Test - Stunned", fx), "stunned");
  assert.equal(E.testKind("Cool Test - Fear (Trial source)", fx), "fear");
  assert.equal(E.testKind("Endurance - bleeding", fx), "bleeding", "case does not matter");
  assert.equal(E.testKind("Endurance Test", fx), null, "no name at its end");
  assert.equal(E.testKind("Dodge - Opposed", fx), null, "a name that is no effect of theirs");
  assert.equal(E.testKind(undefined, fx), null);
});

test("windowAction: an NPC's window rolled, a PC's left to its player, closed unrolled when nobody plays them", () => {
  assert.deepEqual(E.windowAction({ gm: true, pc: false }), { act: "submit" });
  assert.deepEqual(E.windowAction({ gm: true, pc: true, inGame: false, kind: "stunned" }),
    { act: "close", why: "no player of theirs is in the game" });
  assert.deepEqual(E.windowAction({ gm: true, pc: true, inGame: true, theirs: true }), { act: "leave" }, "the PC this GM window plays");
  assert.deepEqual(E.windowAction({ gm: true, pc: true, inGame: true, theirs: false, kind: "stunned" }), { act: "relay" });
  assert.deepEqual(E.windowAction({ gm: true, pc: true, inGame: true, theirs: false, kind: "fear" }), { act: "relay" });
  assert.equal(E.windowAction({ gm: true, pc: true, inGame: true, theirs: false, kind: "bleeding" }).act, "close",
    "a test inside a card cannot be opened again elsewhere");
  assert.deepEqual(E.windowAction({ gm: false, pc: true, owner: true }), { act: "leave" }, "a player's own window keeps its own");
  assert.equal(E.windowAction({ gm: false, pc: true, owner: false }), null, "someone else's: not this window's business");
  assert.equal(E.windowAction({ gm: false, pc: false, owner: true }), null, "a player's window never rolls an NPC's");
});

test("staleWindows: a window still open when a later round ends is closed, one from this round stays", () => {
  assert.deepEqual(E.staleWindows([{ id: "a", round: 2 }, { id: "b", round: 3 }, { id: "c", round: 1 }], 3), ["a", "c"]);
  assert.deepEqual(E.staleWindows([], 3), []);
  assert.deepEqual(E.staleWindows(undefined, 3), []);
});

// ---------- the round mark (bug 8) and the Fear reminder (bug 7) ----------
test("markFix: Blinded and Deafened get the encounter's round when the mark is missing, or wrong as given", () => {
  assert.equal(E.markFix({ conditionId: "deafened", flag: undefined, round: 1 }), 1, "given before any encounter: no mark");
  assert.equal(E.markFix({ conditionId: "deafened", flag: 0, round: 2 }), 2, "stamped by an encounter not started");
  assert.equal(E.markFix({ conditionId: "blinded", flag: 3, round: 5 }), null, "a real mark stays as it is at a start or join");
  assert.equal(E.markFix({ conditionId: "blinded", flag: 0, round: 1, given: true }), 1, "the viewed encounter's round, not this one's");
  assert.equal(E.markFix({ conditionId: "blinded", flag: 4, round: 2, given: true }), 2);
  assert.equal(E.markFix({ conditionId: "blinded", flag: 2, round: 2, given: true }), null, "already right");
  assert.equal(E.markFix({ conditionId: "stunned", flag: undefined, round: 2 }), null, "only Blinded and Deafened count down so");
  assert.equal(E.markFix({ conditionId: "deafened", flag: undefined, round: 0 }), null, "no started encounter");
});

test("isFearReminder: by the system's own alias and text, not by English words", () => {
  const sys = { fearAlias: "Fear", reminderText: "Remember the following characters are afraid:" };
  assert.equal(E.isFearReminder({ alias: "Fear", content: "Remember the following characters are afraid:<br><br><b>Bandit</b><br>" }, sys), true);
  assert.equal(E.isFearReminder({ alias: "Bandit", content: "Remember the following characters are afraid:" }, sys), false);
  assert.equal(E.isFearReminder({ alias: "Fear", content: "Fear Extended Test" }, sys), false, "a real Fear's own card");
  const de = { fearAlias: "Angst", reminderText: "Denkt daran" };
  assert.equal(E.isFearReminder({ alias: "Angst", content: "Denkt daran, wer Angst hat" }, de), true, "another language");
  assert.equal(E.isFearReminder({ alias: "", content: "" }, { fearAlias: "", reminderText: "" }), false, "no translation: never");
});

// ---------- the rules code adds ----------
test("shakeOff: a passed Endurance Test takes 1 + SL Poisoned or Stunned off; a fail none", () => {
  assert.equal(E.shakeOff({ succeeded: true, sl: 0 }), 1);
  assert.equal(E.shakeOff({ succeeded: true, sl: "+2" }), 3);
  assert.equal(E.shakeOff({ succeeded: false, sl: -3 }), 0);
});

test("loseAllAdvantage: a Condition gained, or Wounds lost, in a fight loses it all (Core p. 164)", () => {
  assert.equal(E.loseAllAdvantage({ adv: 2, gained: ["prone"] }), true);
  assert.equal(E.loseAllAdvantage({ adv: 2, gained: ["dead"] }), false, "not one of the book's twelve");
  assert.equal(E.loseAllAdvantage({ adv: 2, woundsBefore: 10, woundsAfter: 9 }), true);
  assert.equal(E.loseAllAdvantage({ adv: 2, woundsBefore: 9, woundsAfter: 10 }), false, "healed");
  assert.equal(E.loseAllAdvantage({ adv: 0, gained: ["stunned"] }), false, "nothing to lose");
  assert.equal(E.BOOK_CONDITIONS.length, 12);
});

// ---------- the DM's line ----------
const W = (wounds, conds = {}) => ({ wounds, conds });
test("factsLine: who lost what to which Condition, the tests rolled, what came off, who may test, what was not rolled", () => {
  const line = E.factsLine({
    round: 3, labels: { bleeding: "Bleeding", ablaze: "Ablaze", stunned: "Stunned", fatigued: "Fatigued", broken: "Broken" },
    people: [
      { name: "Bandit", before: W(5, { bleeding: 1, ablaze: 1 }), after: W(0, { bleeding: 1, ablaze: 1, unconscious: true, prone: true }),
        losses: [{ cond: "bleeding", n: 1 }, { cond: "ablaze", n: 4 }] },
      { name: "Mutant", before: W(9, { stunned: 3 }), after: W(9, { fatigued: true }),
        tests: [{ title: "Endurance Test - Stunned", roll: 31, target: 45, sl: 2, ok: true }] },
      { name: "Miri", before: W(8, { poisoned: 1 }), after: W(7, { poisoned: 1 }), losses: [{ cond: "poisoned", n: 1 }],
        open: ["an Endurance roll for Poisoned"] },
      { name: "Thug", before: W(6, { broken: 2 }), after: W(6, { broken: 2 }) },
      { name: "Lambert", before: W(7, { stunned: 1 }), after: W(7, { stunned: 1 }),
        notRolled: [{ what: "Endurance Test - Stunned", why: "no player of theirs is in the game" }] },
      { name: "Quiet", before: W(4, {}), after: W(4, {}) },
    ],
  });
  assert.equal(line, "[Round end, from the DM Helper: round 3 over. "
    + "Bandit lost 1 Wound to Bleeding and 4 to Ablaze (0 left, Unconscious); now Prone. "
    + "Mutant rolled Endurance Test - Stunned (31 against 45, +2 SL, passed); now Fatigued; Stunned 3 -> 0. "
    + "Miri lost 1 Wound to Poisoned (7 left); has an Endurance roll for Poisoned open. "
    + "May test: Thug (Broken 2, Cool, not if Engaged). "
    + "Not rolled: Lambert's Endurance Test - Stunned (no player of theirs is in the game). "
    + "Already done by code: don't apply any of it again.]");
  assert.equal(E.urgent([{ before: W(5, {}), after: W(0, { unconscious: true }) }]), true);
});

test("factsLine: nothing happened, no line; a death; a card nobody pressed; Blinded counted down", () => {
  assert.equal(E.factsLine({ round: 1, people: [{ name: "Quiet", before: W(4), after: W(4) }] }), null);
  assert.equal(E.factsLine({ round: 1, people: [] }), null);
  const dead = E.factsLine({ round: 2, people: [{ name: "Thug", before: W(0, { bleeding: 2, unconscious: true }),
    after: W(0, { bleeding: 2, unconscious: true, dead: true }), losses: [{ cond: "bleeding", n: 0 }] }] });
  assert.match(dead, /Thug lost 0 Wounds to Bleeding \(0 left, dead\)\./);
  const people = [{ name: "Wolf", before: W(5, { bleeding: 1, blinded: 1 }), after: W(5, { bleeding: 1 }),
    notPressed: [{ cond: "bleeding", why: "nobody pressed it in 15 seconds" }] }];
  assert.equal(E.factsLine({ round: 4, people }), "[Round end, from the DM Helper: round 4 over. Wolf Blinded 1 -> 0. "
    + "Not pressed: Wolf's Bleeding card (nobody pressed it in 15 seconds). Already done by code: don't apply any of it again.]");
  assert.equal(E.urgent(people), false);
  assert.equal(E.urgent([{ before: W(0, { unconscious: true }), after: W(0, { unconscious: true, dead: true }) }]), true, "died");
});

test("factsLine: a Broken fighter who is Engaged is offered no rally test, and the line says why once (#85, Core p. 168)", () => {
  const B = (engaged) => ({ wounds: 5, conds: { broken: 2 }, ...(engaged === undefined ? {} : { engaged }) });
  const line = E.factsLine({ round: 2, labels: { broken: "Broken" }, people: [
    { name: "Thug", before: B(true), after: B(true) },
    { name: "Cutpurse", before: B(false), after: B(false) },
    { name: "Lookout", before: B(), after: B() },
  ] });
  assert.equal(line, "[Round end, from the DM Helper: round 2 over. May test: Cutpurse (Broken 2, Cool) and Lookout (Broken 2, Cool, not if Engaged). "
    + "Thug is Broken and Engaged: no rally test (Core p. 168). Already done by code: don't apply any of it again.]");
  assert.equal(E.loseAllAdvantage({ adv: 3, gained: ["engaged"] }), false, "the Engaged status is no Condition: no Advantage lost");
});

test("lateLine: a player's round-end roll that came after the round's line", () => {
  const p = [{ name: "Miri", before: W(7, { poisoned: 2 }), after: W(7, { fatigued: true }),
    tests: [{ title: "Endurance Test - Poisoned", roll: 12, target: 40, sl: 2, ok: true }] }];
  assert.equal(E.lateLine({ round: 3, people: p, labels: { poisoned: "Poisoned", fatigued: "Fatigued" } }),
    "[Round end, from the DM Helper, after round 3: Miri rolled Endurance Test - Poisoned (12 against 40, +2 SL, passed); "
    + "now Fatigued; Poisoned 2 -> 0. Already done by code: don't apply any of it again.]");
  assert.equal(E.lateLine({ round: 3, people: [{ name: "X", before: W(1), after: W(1) }] }), null);
  assert.equal(E.lateLine({ round: 3, people: [{ name: "X", before: W(1, { broken: 1 }), after: W(1, { broken: 1 }) }] }), null,
    "the May test reminder is the round's own line");
  assert.match(E.lateLine({ round: 3, people: [{ name: "Miri", before: W(1), after: W(1),
    notRolled: [{ what: "Endurance Test - Poisoned", why: "the window was still open when the next round ended" }] }] }),
  /Not rolled: Miri's Endurance Test - Poisoned \(the window was still open when the next round ended\)\./);
});

test("raised: the Conditions that came on or went up between two looks at a fighter", () => {
  assert.deepEqual(E.raised({ bleeding: 1 }, { bleeding: 2, prone: true }), ["bleeding", "prone"]);
  assert.deepEqual(E.raised({ bleeding: 2, prone: true }, { bleeding: 1 }), [], "going down or off is no gain");
  assert.deepEqual(E.raised(undefined, { stunned: 1 }), ["stunned"]);
  assert.deepEqual(E.raised({ fatigued: 1 }, { fatigued: 1 }), []);
});

test("condsOf: a snapshot's Conditions", () => {
  assert.deepEqual(E.condsOf([{ id: "bleeding", value: 2, numbered: true }, { id: "prone", numbered: false }]), { bleeding: 2, prone: true });
});

test("without: a blow's harm taken out of a look at a fighter (#211)", () => {
  const was = { wounds: 7, conds: { bleeding: 1, surprised: true } }, now = { wounds: 0, conds: { bleeding: 3, prone: true, unconscious: true } };
  assert.deepEqual(E.without({ name: "Goblin", wounds: 0, conds: { bleeding: 2, prone: true, unconscious: true, stunned: 1 } }, was, now),
    { name: "Goblin", wounds: 7, conds: { stunned: 1, surprised: true } });
  assert.deepEqual(E.without({ wounds: 4, conds: { bleeding: 3 } }, { wounds: 6, conds: {} }, { wounds: 4, conds: { bleeding: 2 } }), { wounds: 6, conds: { bleeding: 1 } });
});

test("namesEffect: a round end's window names an effect on the actor; one opened from a sheet does not", () => {
  const fx = [{ name: "Stunned", kind: "stunned" }, { name: "Fear (Wolves)", kind: "fear" }];
  assert.equal(E.namesEffect("Endurance Test - Stunned", fx), true);
  assert.equal(E.namesEffect("Cool Test - fear (wolves)", fx), true, "the case does not matter");
  assert.equal(E.namesEffect("Dodge Test", fx), false);
  assert.equal(E.namesEffect("Weapon Test - Hand Weapon", fx), false, "a suffix that is no effect of theirs");
  assert.equal(E.namesEffect("Endurance Test - Poisoned", fx), false, "an effect they do not have");
  assert.equal(E.namesEffect("", fx), false);
  assert.equal(E.namesEffect("Endurance Test - Stunned", []), false);
});

// ================================================================ the Foundry half (round-end.js) on a mock
// One mock world, swapped per test (the module reads globalThis.game when it runs); the module's hooks are set once.
const RE = await import(MOD("round-end.js"));
const TK = await import(MOD("taken.js"));
Object.assign(RE.T, { quiet: 80, ask: 150, press: 400, settle: 5, late: 5 });
const hooks = new Map(), called = [];
globalThis.Hooks = { on: (n, f) => { if (!hooks.has(n)) hooks.set(n, []); hooks.get(n).push(f); return 1; }, off() {}, callAll: (n, ...a) => { called.push([n, ...a]); } };
const fire = (n, ...a) => (hooks.get(n) ?? []).map((f) => f(...a));
globalThis.MouseEvent ??= class { constructor(type) { this.type = type; } };
const tick = (ms = 5) => new Promise((r) => setTimeout(r, ms));
async function until(fn, ms = 2000) { const end = Date.now() + ms; while (Date.now() < end) { if (fn()) return true; await tick(10); } return !!fn(); }
const coll = (arr) => Object.assign([...arr], { get(id) { return this.find((x) => x.id === id); }, contents: arr });
const L10N = { "NAME.Endurance": "Endurance", "CHAT.Fear": "Fear", "CHAT.FearReminder": "Remember the Fear Test for" };

function user(id, name, { gm = false, active = true, character = null } = {}) {
  return { id, name, isGM: gm, active, character, get isSelf() { return globalThis.game.user.id === this.id; } };
}
function effect(conditionId, value = 1, extra = {}) {
  return { name: conditionId.replace(/^./, (c) => c.toUpperCase()), conditionId, conditionValue: value, isCondition: true,
    isNumberedCondition: typeof value === "number", flags: {}, statuses: new Set([conditionId]), ...extra };
}
function actor(id, name, { type = "npc", wounds = 10, owners = [], conds = [], test = null } = {}) {
  const a = {
    id, uuid: `Actor.${id}`, name, type, documentName: "Actor", effects: [], items: coll([]),
    system: { status: { wounds: { value: wounds }, advantage: { value: 0 } } },
    testUserPermission: (u) => owners.includes(u.id), getFlag: () => undefined,
    get isOwner() { return globalThis.game.user.isGM || owners.includes(globalThis.game.user.id); },
    hasCondition: (c) => a.effects.find((e) => e.conditionId === c) ?? null,
    removed: [], skills: [],
    async removeCondition(c, n = 1) {
      a.removed.push([c, n]);
      const e = a.hasCondition(c);
      if (!e) return;
      e.conditionValue -= n;
      if (e.conditionValue <= 0) a.effects.splice(a.effects.indexOf(e), 1);
    },
    async setupSkill(name, opts) { a.skills.push([name, opts]); return test; },
  };
  for (const c of conds) a.effects.push({ ...c, parent: a });
  return a;
}
const onSockets = [];  // the module's socket listeners (set once, at init; Foundry keeps every one, as here)
function setWorld({ me, users, actors, combat }) {
  const sent = [];
  const us = coll(users);
  us.activeGM = users.find((u) => u.id === "claude" && u.active) ?? users.find((u) => u.isGM && u.active) ?? null;
  globalThis.game = {
    user: users.find((u) => u.id === me), users: us, actors: coll(actors), combats: coll(combat ? [combat] : []), combat,
    messages: coll([]), scenes: { active: null, get: () => null },
    settings: { get: () => "" }, i18n: { localize: (k) => L10N[k] ?? k },
    wfrp4e: { config: { conditions: { bleeding: "Bleeding", poisoned: "Poisoned", stunned: "Stunned", ablaze: "Ablaze", prone: "Prone",
      unconscious: "Unconscious", fatigued: "Fatigued", blinded: "Blinded" } } },
    socket: { emit: (ch, m) => { if (m.roundEnd) sent.push(m.roundEnd); }, on: (ch, f) => { onSockets.push(f); } },
  };
  return { sent, socket: (m) => onSockets.forEach((f) => f({ roundEnd: m })) };
}
const posted = [];
globalThis.fetch = async (url, o) => { posted.push({ url, body: JSON.parse(o.body) }); return { json: async () => ({}) }; };
const CLAUDE = () => user("claude", "Claude", { gm: true }), GM = () => user("gm", "Gamemaster", { gm: true });
function encounter(id, cbs, round = 1) {
  return { id, round, started: true, previous: { round }, scene: null, combatants: coll(cbs.map(([cid, a]) => ({ id: cid, name: a.name, actor: a }))) };
}
// the round moves on, as the tracker does: every window sees updateCombat
function nextRound(c) { c.previous = { round: c.round }; c.round += 1; fire("updateCombat", c, { round: c.round }); }
// a card as the system posts it, whose button takes what the Condition costs
function card(cbId, condId, onPress) {
  class Msg { static actions = { conditionScript: async (ev, target) => { Msg.pressed.push(target.dataset); await onPress?.(); } }; static pressed = []; }
  const m = new Msg();
  Object.assign(m, { id: `m-${cbId}-${condId}`, content: `<a data-action="conditionScript" data-combatant-id="${cbId}" data-cond-id="${condId}">Apply</a>` });
  return m;
}
let inited = false;
function init() { if (!inited) { RE.initRoundEnd(); inited = true; } }
const lineFor = (combatId) => posted.find((p) => p.url.endsWith("/round-end") && globalThis.MalusRoundEnd.lines.some((l) => l.combatId === combatId && l.text === p.body.text));

test("the pass: an NPC's Bleeding card pressed by code, its loss in one line that rides on the DM's next prompt", async () => {
  const bandit = actor("b1", "Bandit", { wounds: 8, conds: [effect("bleeding", 1)] });
  const c = encounter("c1", [["cb1", bandit]]);
  setWorld({ me: "claude", users: [CLAUDE(), GM()], actors: [bandit], combat: c });
  init();
  nextRound(c);
  const m = card("cb1", "bleeding", () => { bandit.system.status.wounds.value -= 1; });
  fire("createChatMessage", m);
  assert.ok(await until(() => lineFor("c1")), "a line went to the bridge");
  assert.deepEqual(m.constructor.pressed, [{ action: "conditionScript", combatantId: "cb1", condId: "bleeding" }], "pressed once, as its button");
  const p = lineFor("c1");
  assert.equal(p.body.now, false, "no turn of its own");
  assert.equal(p.body.mode, "campaign");
  assert.match(p.body.text, /^\[Round end, from the DM Helper: round 1 over\. Bandit lost 1 Wound to Bleeding \(7 left\)\./);
});

test("the pass: someone falls Unconscious, the DM hears at once; a card nobody can press is said", async () => {
  const bandit = actor("b2", "Bandit", { wounds: 1, conds: [effect("bleeding", 1)] });
  const c = encounter("c2", [["cb2", bandit]], 3);
  setWorld({ me: "claude", users: [CLAUDE(), GM()], actors: [bandit], combat: c });
  init();
  nextRound(c);
  fire("createChatMessage", card("cb2", "bleeding", () => { bandit.system.status.wounds.value = 0; bandit.effects.push(effect("unconscious", true)); }));
  assert.ok(await until(() => lineFor("c2")));
  const p = lineFor("c2");
  assert.equal(p.body.now, true, "someone fell: a turn at once");
  assert.match(p.body.text, /Bandit lost 1 Wound to Bleeding \(0 left, Unconscious\)/);
});

test("the pass: the next Round's first blow is no Round's end, in this window or the table's (#211)", async () => {
  for (const [id, here] of [["c2b", true], ["c2c", false]]) {
    const goblin = actor(`g-${id}`, "Goblin", { wounds: 8, conds: [effect("bleeding", 1)] }), other = actor(`o-${id}`, "Ork", { wounds: 9 });
    const c = encounter(id, [["cg", goblin], ["co", other]], 1);
    const w = setWorld({ me: "claude", users: [CLAUDE(), GM()], actors: [goblin, other], combat: c });
    init();
    nextRound(c);
    fire("createChatMessage", card("cg", "bleeding", () => { goblin.system.status.wounds.value -= 1; }));
    await until(() => goblin.system.status.wounds.value === 7);
    let over;
    if (here) { over = globalThis.MalusRoundEnd.harmed([goblin, other]); globalThis.MalusRoundEnd.harmed([goblin])(); }   // one within the other counts once
    else w.socket({ report: true, kind: "harm", combatId: id, actorUuid: goblin.uuid, key: "k1" });
    goblin.system.status.wounds.value = 0;
    goblin.effects.push(effect("unconscious", true), effect("prone", true));
    if (here) over(); else setTimeout(() => w.socket({ report: true, kind: "harm", combatId: id, actorUuid: goblin.uuid, key: "k1",
      was: { wounds: 7, conds: { bleeding: 1 } }, now: { wounds: 0, conds: { bleeding: 1, unconscious: true, prone: true } } }), 200);   // (the pass waits for it)
    assert.ok(await until(() => lineFor(id)), id);
    assert.match(lineFor(id).body.text, /round 1 over\. Goblin lost 1 Wound to Bleeding \(7 left\)\. Already done/);
    assert.equal(lineFor(id).body.now, false, "nobody fell at the Round's end");
  }
});

test("the pass: a Poisoned NPC's Endurance Test rolled in the open, 1 + SL off on a pass (Core p. 169)", async () => {
  const t = { succeeded: true, result: { roll: 21, target: 45, SL: 2 }, context: { title: "Endurance - Poisoned" }, async roll() {} };
  const mutant = actor("n3", "Mutant", { wounds: 12, conds: [effect("poisoned", 4)], test: t });
  const c = encounter("c3", [["cb3", mutant]]);
  setWorld({ me: "claude", users: [CLAUDE(), GM()], actors: [mutant], combat: c });
  init();
  nextRound(c);
  fire("createChatMessage", card("cb3", "poisoned", () => { mutant.system.status.wounds.value -= 1; }));
  assert.ok(await until(() => lineFor("c3")));
  assert.equal(mutant.skills[0][0], "Endurance");
  assert.equal(mutant.skills[0][1].skipDialog, true, "an NPC's: no window");
  assert.equal(mutant.skills[0][1].fields.rollMode, "publicroll", "open dice");
  assert.deepEqual(mutant.removed, [["poisoned", 3]]);
  assert.match(lineFor("c3").body.text, /Mutant lost 1 Wound to Poisoned \(11 left\); rolled Endurance - Poisoned \(21 against 45, \+2 SL, passed\); Poisoned 4 -> 1\./);
});

test("the pass: a PC's card goes to the window that plays them; no answer in time, it is pressed here", async () => {
  const miri = actor("p4", "Miri", { type: "character", wounds: 9, owners: ["p1"], conds: [effect("bleeding", 1)] });
  const c = encounter("c4", [["cb4", miri]]);
  const w = setWorld({ me: "claude", users: [CLAUDE(), GM(), user("p1", "Sable")], actors: [miri], combat: c });
  init();
  nextRound(c);
  const m = card("cb4", "bleeding", () => { miri.system.status.wounds.value -= 1; });
  fire("createChatMessage", m);
  assert.ok(await until(() => w.sent.some((x) => x.kind === "press")));
  const ask = w.sent.find((x) => x.kind === "press");
  assert.equal(ask.to, "p1", "asked in the player's own window");
  assert.ok(await until(() => lineFor("c4")));
  assert.equal(m.constructor.pressed.length, 1, "nobody answered: pressed here, once");
  assert.match(lineFor("c4").body.text, /Miri lost 1 Wound to Bleeding \(8 left\)/);
});

test("the pass: a PC's card pressed in the player's window is not pressed again here", async () => {
  const miri = actor("p5", "Miri", { type: "character", wounds: 9, owners: ["p1"], conds: [effect("bleeding", 1)] });
  const c = encounter("c5", [["cb5", miri]]);
  const w = setWorld({ me: "claude", users: [CLAUDE(), GM(), user("p1", "Sable")], actors: [miri], combat: c });
  init();
  nextRound(c);
  const m = card("cb5", "bleeding");
  fire("createChatMessage", m);
  assert.ok(await until(() => w.sent.some((x) => x.kind === "press")));
  const ask = w.sent.find((x) => x.kind === "press");
  miri.system.status.wounds.value -= 1;   // the player's window pressed it
  w.socket({ kind: "reply", id: ask.id, to: "claude", taken: true });
  w.socket({ kind: "reply", id: ask.id, to: "claude", done: true });
  assert.ok(await until(() => lineFor("c5")));
  assert.equal(m.constructor.pressed.length, 0, "not pressed twice");
  assert.match(lineFor("c5").body.text, /Miri lost 1 Wound to Bleeding \(8 left\)/);
});

// a test window as the library opens it: its Roll button submits, a close resolves only with resolveClose
function dialog(a, title) {
  const d = { actor: a, title, options: {}, fields: {}, rendered: true, submitted: 0, closed: 0, resolved: [], bypass() {},
    form: { requestSubmit: () => { d.submitted++; } }, async close() { d.closed++; d.rendered = false; } };
  d.resolve = (x) => { d.resolved.push(x); };
  return d;
}
test("test windows in a GM window: an NPC's rolled as it stands, once; a PC with no player in closed unrolled, said", async () => {
  const npc = actor("n6", "Bandit", { conds: [effect("stunned", 1)] });
  const pc = actor("p6", "Miri", { type: "character", owners: ["p1"], conds: [effect("stunned", 1)] });
  const c = encounter("c6", [["cb6a", npc], ["cb6b", pc]]);
  setWorld({ me: "claude", users: [CLAUDE(), GM(), user("p1", "Sable", { active: false })], actors: [npc, pc], combat: c });
  init();
  nextRound(c);
  const d1 = dialog(npc, "Endurance Test - Stunned");
  fire("renderApplicationV2", d1);
  fire("renderApplicationV2", d1);
  await tick(20);
  assert.equal(d1.submitted, 1, "rolled once, as its Roll button does");
  assert.equal(d1.fields.rollMode, "publicroll", "in the open");
  assert.equal(TK.take(d1), false, "taken: fight.js's crit watcher leaves it alone");
  const d2 = dialog(pc, "Endurance Test - Stunned");
  fire("renderApplicationV2", d2);
  await tick(20);
  assert.equal(d2.submitted, 0, "a PC's test is never rolled by code (Rule Zero)");
  assert.equal(d2.options.resolveClose, true);
  assert.equal(d2.closed, 1);
  assert.deepEqual(d2.resolved, [undefined], "its script is answered with nothing, so the round end goes on");
  assert.ok(await until(() => lineFor("c6")));
  assert.match(lineFor("c6").body.text, /Not rolled: Miri's Endurance Test - Stunned \(no player of theirs is in the game\)\./);
  const other = dialog(actor("x", "Someone"), "Endurance Test - Stunned");
  fire("renderApplicationV2", other);
  await tick(20);
  assert.equal(other.submitted + other.closed, 0, "not a combatant of an encounter whose round just ended: left alone");
});

test("test windows: a PC's Stunned test opened in the hidden login is closed there and opened again in the player's window", async () => {
  const pc = actor("p7", "Miri", { type: "character", owners: ["p1"], conds: [effect("stunned", 1)] });
  const c = encounter("c7", [["cb7", pc]]);
  const w = setWorld({ me: "claude", users: [CLAUDE(), GM(), user("p1", "Sable")], actors: [pc], combat: c });
  init();
  nextRound(c);
  const d = dialog(pc, "Endurance Test - Stunned");
  fire("renderApplicationV2", d);
  assert.ok(await until(() => w.sent.some((x) => x.kind === "test")));
  const ask = w.sent.find((x) => x.kind === "test");
  assert.deepEqual([ask.to, ask.test, ask.actorUuid], ["p1", "stunned", "Actor.p7"]);
  assert.equal(d.closed, 1, "closed unrolled here");
  w.socket({ kind: "reply", id: ask.id, to: "claude", taken: true });
  assert.ok(await until(() => lineFor("c7")));
  assert.match(lineFor("c7").body.text, /Miri has an Endurance Test - Stunned roll open\./);
});

test("test windows in a player's window: its own PC's left to the player, rolled or closed; an NPC's none of its business", async () => {
  const npc = actor("n8", "Bandit", { conds: [effect("stunned", 1)] });
  const pc = actor("p8", "Miri", { type: "character", owners: ["p1"], conds: [effect("stunned", 1)] });
  const c = encounter("c8", [["cb8a", npc], ["cb8b", pc]]);
  const w = setWorld({ me: "p1", users: [CLAUDE(), GM(), user("p1", "Sable")], actors: [npc, pc], combat: c });
  init();
  nextRound(c);
  const dn = dialog(npc, "Endurance Test - Stunned");
  fire("renderApplicationV2", dn);
  await tick(20);
  assert.equal(dn.submitted + dn.closed, 0);
  assert.equal(TK.taken(dn), false);
  const d = dialog(pc, "Endurance Test - Stunned");
  fire("renderApplicationV2", d);
  await tick(20);
  assert.equal(d.submitted + d.closed, 0, "the player's to roll");
  assert.equal(d.options.resolveClose, true, "closing it is their no, and the round end goes on");
  d.resolve({ rolled: true });
  const t = { actor: pc, result: { roll: 30, target: 40, SL: 1 }, succeeded: true, context: { title: "Endurance Test - Stunned" } };
  assert.equal(RE.isRoundEndTest(t), true, "panel.js sends it to nobody: the round's line tells the DM");
  fire("wfrp4e:rollTest", t);
  const rep = w.sent.find((x) => x.report && x.kind === "test");
  assert.ok(rep, "the result goes to the pass in the active GM's window");
  assert.deepEqual(rep.test, { title: "Endurance Test - Stunned", roll: 30, target: 40, sl: 1, ok: true });
  assert.equal(RE.isRoundEndTest({ actor: pc }), false, "the next roll is an ordinary one");
  const d2 = dialog(pc, "Endurance Test - Stunned");
  fire("renderApplicationV2", d2);
  d2.resolve(undefined);   // the player closed it
  assert.ok(w.sent.some((x) => x.report && x.kind === "notRolled" && x.why === "its player closed it"));
});

test("a player's round-end window still open when the next round ends is closed as did not try", async () => {
  const pc = actor("p9", "Miri", { type: "character", owners: ["p1"], conds: [effect("stunned", 1)] });
  const c = encounter("c9", [["cb9", pc]]);
  const w = setWorld({ me: "p1", users: [CLAUDE(), GM(), user("p1", "Sable")], actors: [pc], combat: c });
  init();
  nextRound(c);
  const d = dialog(pc, "Endurance Test - Stunned");
  fire("renderApplicationV2", d);
  await tick(10);
  nextRound(c);
  assert.ok(await until(() => d.closed === 1));
  assert.deepEqual(d.resolved, [undefined]);
  assert.ok(await until(() => w.sent.some((x) => x.report && x.kind === "notRolled" && /next round ended/.test(x.why))), "said, with why");
  assert.equal(w.sent.filter((x) => x.report && x.kind === "notRolled").length, 1, "not said again as the player's close");
});

test("the pass's end reaches every window: the hook here, and the word to the others, who call it there (#178)", async () => {
  const bandit = actor("b11", "Bandit"), c = encounter("c11", [["cb11", bandit]], 2);
  const w = setWorld({ me: "claude", users: [CLAUDE(), GM()], actors: [bandit], combat: c }), ends = () => called.filter(([n, x]) => n === "malusRoundEnd" && x.combatId === "c11");
  init();
  nextRound(c);
  assert.ok(await until(() => ends().length === 1), "the window that ran the pass");
  const word = w.sent.find((m) => m.kind === "passEnd");
  assert.deepEqual([word.told.combatId, word.told.round], ["c11", 2]);
  const t = setWorld({ me: "gm", users: [CLAUDE(), GM()], actors: [bandit], combat: c });   // the table's window: not the active GM
  t.socket(word);
  assert.equal(ends().length, 2);
  assert.deepEqual(ends()[1], ends()[0]);
  assert.ok(!t.sent.some((m) => m.kind === "passEnd"), "and it goes no further");
});

test("the system's Fear reminder is dropped before it is made; other messages are not", () => {
  setWorld({ me: "gm", users: [CLAUDE(), GM()], actors: [], combat: null });
  init();
  assert.deepEqual(fire("preCreateChatMessage", { content: "Remember the Fear Test for Bandit", speaker: { alias: "Fear" } }), [false]);
  assert.deepEqual(fire("preCreateChatMessage", { content: "Remember the Fear Test for Bandit", speaker: { alias: "Gundrik" } }), [undefined]);
});

test("the round mark: Blinded given in a started encounter gets that encounter's round", async () => {
  const a = actor("n10", "Bandit");
  const c = encounter("c10", [["cb10", a]], 4);
  setWorld({ me: "claude", users: [CLAUDE(), GM()], actors: [a], combat: c });
  init();
  const got = [];
  const e = { ...effect("blinded", true), flags: { wfrp4e: { roundReceived: 2 } }, parent: a, update: async (d) => got.push(d) };
  fire("createActiveEffect", e);
  await tick(10);
  assert.deepEqual(got, [{ "flags.wfrp4e.roundReceived": 4 }]);
  const e2 = { ...effect("prone", true), parent: a, update: async (d) => got.push(d) };
  fire("createActiveEffect", e2);
  await tick(10);
  assert.equal(got.length, 1, "Prone has no mark");
});

test("a test someone opens from a sheet in the armed seconds is theirs: left alone in every window, its roll no round end's", async () => {
  const npc = actor("n10", "Bandit", { conds: [effect("stunned", 1)] });
  const away = actor("p10", "Lambert", { type: "character", owners: ["p2"], conds: [effect("stunned", 1)] });
  const c = encounter("c10", [["cb10a", npc], ["cb10b", away]]);
  setWorld({ me: "claude", users: [CLAUDE(), GM(), user("p2", "Riki", { active: false })], actors: [npc, away], combat: c });
  init();
  nextRound(c);
  for (const d of [dialog(npc, "Dodge Test"), dialog(away, "Weapon Test - Hand Weapon")]) {
    fire("renderApplicationV2", d);
    await tick(20);
    assert.equal(d.submitted + d.closed, 0, `${d.title}: not rolled, not closed`);
    assert.equal(d.options.resolveClose, undefined);
    assert.equal(TK.taken(d), false, "fight.js may still have it");
  }
  const pc = actor("p11", "Miri", { type: "character", owners: ["p1"], conds: [effect("stunned", 1)] });
  const c2 = encounter("c11", [["cb11", pc]]);
  const w = setWorld({ me: "p1", users: [CLAUDE(), GM(), user("p1", "Sable")], actors: [pc], combat: c2 });
  nextRound(c2);
  const d = dialog(pc, "Dodge Test");
  fire("renderApplicationV2", d);
  await tick(20);
  assert.equal(d.options.resolveClose, undefined, "not tracked as the round end's");
  d.resolve({ rolled: true });
  const t = { actor: pc, result: { roll: 12, target: 40, SL: 2 }, succeeded: true, context: { title: "Dodge Test" } };
  fire("wfrp4e:rollTest", t);
  assert.equal(RE.isRoundEndTest(t), false, "panel.js forwards it as an ordinary roll");
  assert.equal(w.sent.filter((x) => x.report && x.kind === "test").length, 0);
});

test("a test window a card's press opens is the round end's, whatever its title; the next one is not", async () => {
  const bandit = actor("b12", "Bandit", { wounds: 0, conds: [effect("bleeding", 1)] });
  const c = encounter("c12", [["cb12", bandit]]);
  setWorld({ me: "claude", users: [CLAUDE(), GM()], actors: [bandit], combat: c });
  init();
  nextRound(c);
  const d = dialog(bandit, "Endurance Test");
  const m = card("cb12", "bleeding", async () => { fire("renderApplicationV2", d); await tick(10); });
  fire("createChatMessage", m);
  assert.ok(await until(() => d.submitted === 1), "the press's own test is rolled in the open");
  assert.equal(d.fields.rollMode, "publicroll");
  assert.ok(await until(() => m.constructor.pressed.length === 1));
  await tick(10);
  const later = dialog(bandit, "Endurance Test");
  fire("renderApplicationV2", later);
  await tick(20);
  assert.equal(later.submitted + later.closed, 0, "the press is over: a later window with no effect's name is someone's own");
});

test("a test opened again in the player's window is the round end's; once it has gone, the player's next one is theirs", async () => {
  const pc = actor("p13", "Miri", { type: "character", owners: ["p1"], conds: [effect("stunned", 1)] });
  const c = encounter("c13", [["cb13", pc]]);
  const w = setWorld({ me: "p1", users: [CLAUDE(), GM(), user("p1", "Sable")], actors: [pc], combat: c });
  init();
  nextRound(c);
  const d = dialog(pc, "Endurance Test");   // as if the system dropped the appended title
  pc.setupSkill = async (name, opts) => {
    pc.skills.push([name, opts]);
    fire("renderApplicationV2", d);
    await tick(10);
    d.resolve({ rolled: true });
    return { roll: async () => {}, succeeded: false, result: { SL: -1 } };
  };
  globalThis.fromUuidSync = (u) => globalThis.game.actors.find((x) => x.uuid === u) ?? null;
  w.socket({ kind: "test", id: "q13", to: "p1", from: "claude", test: "stunned", actorUuid: pc.uuid,
    where: { combatId: "c13", round: 1, actorUuid: pc.uuid, name: "Miri", title: "Endurance Test - Stunned" } });
  assert.ok(await until(() => pc.skills.length === 1), "opened here, in the window that plays Miri");
  assert.deepEqual([pc.skills[0][0], pc.skills[0][1].appendTitle], ["Endurance", " - Stunned"]);
  assert.ok(await until(() => d.options.resolveClose === true), "tracked: the player's to roll or close");
  assert.ok(w.sent.some((x) => x.kind === "reply" && x.id === "q13" && x.taken), "the pass hears it was taken");
  await tick(20);
  const own = dialog(pc, "Endurance Test");
  fire("renderApplicationV2", own);
  await tick(20);
  assert.equal(own.options.resolveClose, undefined, "the next window with no effect's name is the player's own");
});

test("ping: every window answers with the build of round-end.js it runs, and whether it is the active GM", async () => {
  const w = setWorld({ me: "claude", users: [CLAUDE(), GM(), user("p1", "Sable")], actors: [], combat: null });
  init();
  const p = globalThis.MalusRoundEnd.ping(60);
  const q = w.sent.find((x) => x.kind === "ping");
  assert.ok(q, "asked over the socket");
  w.socket({ kind: "pong", id: q.id, to: "claude", user: "Gamemaster", build: "round-end old", activeGM: false });
  w.socket({ kind: "pong", id: q.id, to: "someone-else", user: "Nobody", build: "x", activeGM: false });
  assert.deepEqual(await p, [{ user: "Claude", build: RE.BUILD, activeGM: true }, { user: "Gamemaster", build: "round-end old", activeGM: false }]);
  w.socket({ kind: "ping", id: "z", from: "gm" });
  assert.deepEqual(w.sent.find((x) => x.kind === "pong"), { kind: "pong", id: "z", to: "gm", user: "Claude", build: RE.BUILD, activeGM: true });
});

test("patchSystem: a round-end script that throws no longer stops the round end; a window closed unrolled gives its script a test that rolled nothing", async () => {
  setWorld({ me: "claude", users: [CLAUDE(), GM()], actors: [], combat: null });
  init();
  // the library's actor, as far as these two methods go
  class Actor { constructor(uuid, name) { this.uuid = uuid; this.name = name; this.scripts = {}; this.next = undefined; }
    runScripts(trigger) { return (this.scripts[trigger] ?? []).map((f) => f()); }
    async _setupTest() { return this.next; } }
  assert.equal(RE.patchSystem(Actor.prototype), true);
  const run = Actor.prototype.runScripts;
  assert.equal(RE.patchSystem(Actor.prototype), true);
  assert.equal(Actor.prototype.runScripts, run, "patched once only");
  const a = new Actor("Actor.z1", "Frightened Bandit");
  // WFRP4e 10.1.2's Fear script: setupExtendedTest gives back nothing, and the script calls .roll() on it
  a.scripts.endRound = [async () => { const test = undefined; await test.roll(); }, async () => "rolled"];
  a.scripts.startTurn = [async () => { throw new Error("not ours"); }];
  assert.deepEqual(await Promise.all(a.runScripts("endRound")), [undefined, "rolled"], "the round end goes on to the cards");
  assert.ok(globalThis.MalusRoundEnd.failed.some((f) => /^Frightened Bandit: .*roll/.test(f.what)), "noted");
  await assert.rejects(Promise.all(a.runScripts("startTurn")), /not ours/, "other triggers are left as they are");
  assert.equal(await a._setupTest(), undefined, "a window someone else closed: nothing, as the system has it");
  await RE.closeUnrolled(dialog(a, "Endurance Test - Stunned"));
  const t = await a._setupTest();
  assert.equal(t.notRolled, true);
  assert.deepEqual([t.succeeded, t.failed, t.result.SL], [false, false, 0], "neither passed nor failed: Stunned stays, nobody is knocked out");
  assert.equal(await t.roll(), t, "its roll rolls nothing");
  assert.equal(await a._setupTest(), undefined, "the mark is used once");
  a.next = { real: true };
  assert.deepEqual(await a._setupTest(), { real: true }, "a real test goes through untouched");
});

test("the player's own close of a round-end window gives its script a test that rolled nothing too", async () => {
  const pc = actor("p14", "Miri", { type: "character", owners: ["p1"], conds: [effect("stunned", 1)] });
  const c = encounter("c14", [["cb14", pc]]);
  setWorld({ me: "p1", users: [CLAUDE(), GM(), user("p1", "Sable")], actors: [pc], combat: c });
  init();
  class Actor { async _setupTest() { return undefined; } }
  RE.patchSystem(Actor.prototype);
  const proxy = Object.assign(new Actor(), { uuid: pc.uuid });
  nextRound(c);
  const d = dialog(pc, "Endurance Test - Stunned");
  fire("renderApplicationV2", d);
  await tick(20);
  assert.equal(d.options.resolveClose, true, "left to the player");
  d.resolve(undefined);   // the player closed it
  assert.equal((await proxy._setupTest()).notRolled, true);
});

test("factsLine: a Resolve spend that ended is said in its person's line (#99 Build 2)", () => {
  const line = E.factsLine({ round: 4, people: [
    { name: "Miri", before: W(9), after: W(9), ended: ["is no longer immune to Psychology (the Resolve spend ended): a creature that still causes Fear or Terror is yours to start by a line"] },
    { name: "Bandit", before: W(4), after: W(4), ended: [] }] });
  assert.equal(line, "[Round end, from the DM Helper: round 4 over. Miri is no longer immune to Psychology (the Resolve spend ended): " +
    "a creature that still causes Fear or Terror is yours to start by a line. Already done by code: don't apply any of it again.]");
});

test("the pass ends a Resolve spend's mark at the right round: Critical Wound penalties at the next round's start, immunity with its end (#99 Build 2)", async () => {
  const pc = actor("p9", "Miri", { type: "character", wounds: 9 });
  const fx = (id, disabled) => ({ id, disabled, async update(d) { Object.assign(this, d); } });
  const crit = { id: "i1", type: "critical", name: "Broken Arm", effects: coll([fx("ce1", true)]) };
  const fear = { id: "i2", type: "extendedTest", name: "Fear (Troll)", flags: { wfrp4e: { fear: true, fearName: "Troll" } }, effects: coll([fx("fe1", true)]) };
  pc.items = coll([crit, fear]);
  const mark = (id, use, until, off) => {
    const e = { id, name: use, parent: pc, flags: { "malus-narrator": { resolveMark: { use, until, off } } },
      async update(u) { for (const [k, v] of Object.entries(u)) if (k.endsWith(".combatId")) e.flags["malus-narrator"].resolveMark.combatId = v; },
      async delete() { pc.effects.splice(pc.effects.indexOf(e), 1); } };
    return e;
  };
  // spent in round 1: penalties ignored to the start of round 2, immune to the end of round 2
  pc.effects.push(mark("m1", "crit", 1, [{ itemId: "i1", effectId: "ce1", name: "Broken Arm" }]),
    mark("m2", "psych", 2, [{ itemId: "i2", effectId: "fe1", name: "Troll" }]));
  const c = encounter("c9", [["cb9", pc]], 1);
  setWorld({ me: "claude", users: [CLAUDE(), GM()], actors: [pc], combat: c });
  init();
  nextRound(c);
  assert.ok(await until(() => lineFor("c9")), "round 1's line went");
  assert.equal(crit.effects.get("ce1").disabled, false, "the wound's penalty is back");
  assert.equal(fear.effects.get("fe1").disabled, true, "the Fear stays held off through round 2");
  assert.deepEqual(pc.effects.map((e) => e.id), ["m2"]);
  assert.equal(pc.effects[0].flags["malus-narrator"].resolveMark.combatId, "c9", "a mark spent before any encounter counts by this one now");
  assert.match(lineFor("c9").body.text, /round 1 over\. Miri has Critical Wound penalties again \(the Resolve spend ended\)\./);
  posted.length = 0;
  globalThis.MalusRoundEnd.lines.length = 0;
  nextRound(c);
  assert.ok(await until(() => lineFor("c9")), "round 2's line went");
  assert.equal(fear.effects.get("fe1").disabled, false, "the Fear is back after round 2's end");
  assert.deepEqual(pc.effects, []);
  assert.match(lineFor("c9").body.text, /round 2 over\. Miri is no longer immune to Psychology \(the Resolve spend ended\): the Fear of Troll is back; /);
});

// ---------- #85 Build 2: outnumbered at the Round's end, Swarm and Unstable (Core pp. 164, 342, 343)
test("factsLine: the outnumbered who lost their point, a Swarm's Wound and Unstable's Wounds are named", () => {
  const W2 = (wounds) => ({ wounds, conds: {} });
  const line = E.factsLine({ round: 3, people: [
    { name: "Ada", before: W2(9), after: W2(8), losses: [{ cond: "swarm", n: 1 }], outnumbered: { ratio: 2 } },
    { name: "Ghost", before: W2(4), after: W2(0), losses: [{ cond: "unstable", n: 4 }], also: ["is at 0 Wounds: Unstable destroys it (Core p. 343), yours to tell"] },
    { name: "Bruno", before: W2(7), after: W2(7), outnumbered: { ratio: 3 } },
    { name: "Carl", before: W2(7), after: W2(7) },
  ] });
  assert.equal(line, "[Round end, from the DM Helper: round 3 over. "
    + "Ada lost 1 Wound to the Swarm on them (Core p. 342) (8 left); ended the Round outnumbered 2 to 1: -1 Advantage. "
    + "Ghost lost 4 Wounds to Unstable (Core p. 343) (0 left); is at 0 Wounds: Unstable destroys it (Core p. 343), yours to tell. "
    + "Bruno ended the Round outnumbered 3 to 1: -1 Advantage. Already done by code: don't apply any of it again.]");
});

// ---------- #123: Surprised ends at the end of each Round (Core p. 169); the system does not take it off
test("the pass takes Surprised off everyone on the tracker, an NPC's and a PC's, and the line says so (#123)", async () => {
  const sleeper = actor("s1", "Sleeper", { wounds: 8, conds: [effect("surprised", true)] });
  const miri = actor("s2", "Miri", { type: "character", wounds: 9, owners: ["p1"], conds: [effect("surprised", true), effect("prone", true)] });
  const guard = actor("s3", "Guard", { wounds: 10 });
  const c = encounter("c123", [["cb1", sleeper], ["cb2", miri], ["cb3", guard]], 1);
  setWorld({ me: "claude", users: [CLAUDE(), GM(), user("p1", "Sable")], actors: [sleeper, miri, guard], combat: c });
  init();
  nextRound(c);
  assert.ok(await until(() => lineFor("c123")), "a line went, though nothing else happened");
  assert.equal(sleeper.hasCondition("surprised"), null, "the NPC's Surprise is over");
  assert.equal(miri.hasCondition("surprised"), null, "the PC's too: the book's rule, no choice of theirs");
  assert.ok(miri.hasCondition("prone"), "only Surprised comes off");
  assert.deepEqual(guard.removed, [], "nobody else is touched");
  const text = lineFor("c123").body.text;
  assert.match(text, /round 1 over\. Sleeper no longer Surprised\. Miri no longer Surprised\./);
  assert.doesNotMatch(text, /Guard/);
});

test("the pass: a Surprised that will not come off is said in the line, the DM's to remove (#123)", async () => {
  const stuck = actor("s4", "Statue", { wounds: 5, conds: [effect("surprised", true)] });
  stuck.removeCondition = async () => { throw new Error("locked"); };
  const c = encounter("c124", [["cb4", stuck]], 2);
  setWorld({ me: "claude", users: [CLAUDE(), GM()], actors: [stuck], combat: c });
  init();
  nextRound(c);
  assert.ok(await until(() => lineFor("c124")));
  assert.match(lineFor("c124").body.text, /round 2 over\. Statue is still Surprised: code could not take it off \(locked\), yours to remove\./);
});

// #232: a Bleeding test left open from an earlier fight knocked out a character who bled no more
test("a round-end window whose Condition has come off is shut unrolled; one whose Condition is still there stays", async () => {
  const pc = actor("p15", "Miri", { type: "character", owners: ["p1"], conds: [effect("stunned", 1)] });
  const c = encounter("c15", [["cb15", pc]]);
  setWorld({ me: "p1", users: [CLAUDE(), GM(), user("p1", "Sable")], actors: [pc], combat: c });
  init();
  nextRound(c);
  const d = dialog(pc, "Endurance Test - Stunned");
  d.rendered = true;
  let shut = 0;
  d.close = async () => { shut++; d.rendered = false; };
  fire("renderApplicationV2", d);
  await tick(20);
  const e = { parent: pc, conditionId: "stunned", name: "Stunned" };
  pc.hasCondition = () => true;
  fire("deleteActiveEffect", e);
  await tick(20);
  assert.equal(shut, 0, "one of several came off");
  pc.hasCondition = () => false;
  fire("deleteActiveEffect", { ...e, conditionId: "bleeding", name: "Bleeding" });
  await tick(20);
  assert.equal(shut, 0, "another Condition");
  fire("deleteActiveEffect", e);
  await tick(20);
  assert.equal(shut, 1);
});
