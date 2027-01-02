// Tests for a stand-in's hands in malus-narrator/practice.js (practice players, issue #100 Build 1), against Foundry
// mocks: each action does what a player's own click or line would, and a window keeps only what Foundry shows it.
// Build 4: a newcomer presses what it sees, opens its sheet, and reads the tutorial's Tips box.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const M = path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator");
const typed = [], clicked = [];
const me = { id: "bo", name: "Bo", isGM: false, getFlag: (s, k) => (k === "practice" ? true : undefined) };
globalThis.game = { user: me, users: { get: () => me, find: () => null, filter: () => [], some: () => false },
  actors: { get: () => null, filter: () => [], find: () => null, some: () => false }, messages: { contents: [] },
  settings: { get: () => "" }, socket: { on() {}, emit() {} } };
globalThis.Hooks = { on() {}, once() {}, callAll() {} };
globalThis.canvas = { scene: null, tokens: { placeables: [] } };
globalThis.ui = { chat: { processMessage: async (l) => { typed.push(l); } } };
// a "Roll ..." button's click brings this login's own roll into the chat, as the system's does (rolls: false, it does not)
let rolls = true;
const button = (label) => ({ textContent: label, offsetParent: {}, click: () => { clicked.push(label); if (rolls && /^Roll\b/.test(label)) game.messages.contents.push({ author: me }); } });
let buttons = [];
let cardMsgs = [];                                  // chat messages with their own buttons (a price card's Pay)
let popups = [];                                    // a popup's buttons (the tutorial's pick)
let endBtn = null;                                  // the fight banner's End my turn
globalThis.document = { querySelectorAll: (sel) => (/chat-message/.test(sel) ? cardMsgs : /preset/.test(sel) ? buttons
  : /malus-pick/.test(sel) ? popups : []), querySelector: (sel) => (/mc-end/.test(sel) ? endBtn : null) };
const paper = (name, text, can) => ({ name, testUserPermission: () => can, sheet: { render() {} },
  pages: [{ testUserPermission: () => can, text: { content: text } }] });
game.journal = { filter: (f) => [paper("The burgomeister's notice", "<p>Reward: 5 shillings.</p>", true), paper("GM secrets", "x", false)].filter(f) };
const { _test: T } = await import(pathToFileURL(path.join(M, "practice.js")).href);

test("text actions are typed into the chat as a player types them", async () => {
  typed.length = 0;
  assert.equal(await T.act({ say: "Hold the line!" }), "said");
  assert.equal(await T.act({ me: "spits" }), "done");
  assert.equal(await T.act({ whisper: "I keep the ring" }), "whispered to the GM");
  assert.equal(await T.act({ rules: "how far can I run?" }), "asked the rules clerk");
  assert.deepEqual(typed, ["Hold the line!", "/me spits", "/w gm I keep the ring", "/rules how far can I run?"]);
});

test("a roll and a defence click the gold buttons waiting for this login, and nothing when none fits", async () => {
  clicked.length = 0;
  buttons = [button("Roll Dodge"), button("Defend with Melee (Basic)"), button("Hit him, take it now")];
  assert.equal(await T.act({ roll: "" }), "rolled: Roll Dodge");
  assert.equal(await T.act({ defend: "Melee (Basic)" }), "chose: Defend with Melee (Basic)");
  assert.equal(await T.act({ hit: "take" }), "chose: Hit him, take it now");
  assert.deepEqual(clicked, ["Roll Dodge", "Defend with Melee (Basic)", "Hit him, take it now"]);
  buttons = [];
  assert.match(await T.act({ defend: "Dodge" }), /^refused/);
  assert.match(await T.act({ roll: "Dodge" }), /^refused/, "no character, so no roll from the sheet");
});

test("wait, open and an unknown action", async () => {
  assert.equal(await T.act({ wait: 30 }), "waited");
  assert.match(await T.act({ open: "letter" }), /^refused/);
  assert.match(await T.act({ open: "GM secrets" }), /^refused/, "a paper this login may not read is no paper to it");
  assert.equal(await T.act({ open: "notice" }), 'opened "The burgomeister\'s notice": Reward: 5 shillings.');
  assert.match(await T.act({ fly: true }), /^refused: unknown/);
  assert.equal(await T.act(null), "nothing");
});

test("a window keeps only messages Foundry shows it, marked as its own, private or a roll", () => {
  T.take();
  T.keepSeen({ visible: true, speaker: { alias: "DM" }, content: "<p>The goblin lunges.</p>", whisper: [], author: { id: "gm" } });
  T.keepSeen({ visible: false, speaker: { alias: "DM" }, content: "secret for Ansel", whisper: ["an"], author: { id: "gm" } });
  T.keepSeen({ visible: true, speaker: { alias: "DM" }, content: "Only you see the pin.", whisper: ["bo"], author: { id: "gm" } });
  T.keepSeen({ visible: true, speaker: { alias: "Miri" }, content: "We go!", whisper: [], author: { id: "bo" } });
  assert.deepEqual(T.take(), ["DM: The goblin lunges.", "(private to you) DM: Only you see the pin.", "(you) Miri: We go!"]);
  assert.deepEqual(T.take(), []);
});

test("the wall: a campaign paper never gives a practice login access; a sandbox copy may", () => {
  const was = game.users;
  const bo = { id: "bo", name: "Bo", getFlag: (s, k) => (k === "practice" ? true : undefined) };
  const sable = { id: "s", name: "Sable", getFlag: () => undefined };
  game.users = { filter: (f) => [bo, sable].filter(f), get: (id) => [bo, sable].find((u) => u.id === id) };
  try {
    const paper = { getFlag: () => undefined };
    const a = { ownership: { s: 2, bo: 2, default: 0 } };
    assert.deepEqual(T.wallStrip(paper, a), ["bo"]);
    assert.deepEqual(a.ownership, { s: 2, bo: 0, default: 0 });
    const b = { "ownership.bo": 3, "ownership.s": 2 };
    assert.deepEqual(T.wallStrip(paper, b), ["bo"]);
    assert.equal(b["ownership.bo"], 0);
    const copy = { getFlag: (s, k) => (k === "tutorialCopy" ? true : undefined) };
    const c = { "ownership.bo": 3 };
    assert.deepEqual(T.wallStrip(copy, c), []);
    assert.equal(c["ownership.bo"], 3);
    const page = { getFlag: () => undefined, parent: { getFlag: (s, k) => (k === "sandbox" ? true : undefined) } };
    assert.deepEqual(T.wallStrip(page, { ownership: { bo: 2 } }), [], "a sandbox journal's page may be theirs");
  } finally { game.users = was; }
});

test("a button on a card in the chat (Pay) is pressed by answer; a disabled one and a roll preset's are not", async () => {
  clicked.length = 0;
  const b = (label, o = {}) => ({ ...button(label), disabled: false, closest: () => null, ...o });
  cardMsgs = [{ querySelectorAll: () => [b("Pay"), b("Sell", { disabled: true }), b("Roll Haggle", { closest: () => ({}) })] }];
  assert.equal(await T.act({ answer: "pay" }), "pressed Pay");
  assert.match(await T.act({ answer: "Sell" }), /^refused/);
  assert.match(await T.act({ answer: "Roll Haggle" }), /^refused/);
  assert.deepEqual(clicked, ["Pay"]);
  cardMsgs = [];
});

test("an attack card's Dual Wield, a link on the system's card, is a button too, and the roll window it opens is sent (#122)", async () => {
  T.cardWait(600);
  let sent = 0;
  const win = { bypass() {}, rendered: true, actor: null, form: { requestSubmit: () => { sent++; } } };
  const link = (label, action) => ({ ...button(label), tagName: "A", dataset: { action }, closest: () => null });
  globalThis.foundry = { applications: { instances: new Map() } };
  const dual = { ...link("Dual Wield", "dualWield"), click: () => { clicked.push("Dual Wield"); foundry.applications.instances.set("w", win); } };
  cardMsgs = [{ querySelectorAll: () => [link("Apply Bleeding 2", "conditionScript"), dual] }];
  clicked.length = 0;
  assert.equal(await T.act({ answer: "dual wield" }), "pressed Dual Wield, and sent the roll window it opened");
  assert.equal(sent, 1);
  assert.match(await T.act({ answer: "Apply Bleeding 2" }), /^refused/, "the system's other card links are not offered");
  assert.equal(await T.act({ press: "Dual Wield" }), "pressed Dual Wield", "a window that stood open before is another roll's");
  assert.deepEqual([clicked, sent], [["Dual Wield", "Dual Wield"], 1]);
  delete globalThis.foundry; cardMsgs = []; T.cardWait(1500);
});

test("the second strike is offered on its own player's card only (#204)", async () => {
  const link = (label) => ({ ...button(label), tagName: "A", dataset: {}, closest: () => null });
  const card = (id) => ({ dataset: { messageId: id }, querySelectorAll: () => [link("Dual Wield"), { ...button("Pay"), disabled: false, closest: () => null }] });
  const was = game.messages;
  game.messages = { contents: [], get: (id) => ({ mine: { author: me, speaker: {} }, theirs: { author: { id: "an" }, speaker: {} } })[id] };
  T.cardWait(250); clicked.length = 0;
  cardMsgs = [card("theirs")];
  assert.match(await T.act({ answer: "Dual Wield" }), /^refused/);
  assert.equal(await T.act({ answer: "Pay" }), "pressed Pay", "its other buttons are for whoever sees them");
  cardMsgs = [card("mine")];
  assert.equal(await T.act({ answer: "Dual Wield" }), "pressed Dual Wield");
  assert.deepEqual(clicked, ["Pay", "Dual Wield"]);
  // the result's card speaks for the one who was struck: the striker is in its test (the third practice night)
  const wasPC = me.character, lambert = { id: "pc-l", name: "Lambert" };
  const result = (striker) => ({ author: { id: "gm" }, speaker: { actor: "goblin" }, system: { opposedTest: { attackerTest: { actor: { id: striker } } } } });
  me.character = lambert; clicked.length = 0;
  game.messages = { contents: [], get: (id) => ({ ours: result("pc-l"), bos: { ...result("pc-g"), speaker: { actor: "pc-l" } } })[id] };
  cardMsgs = [card("bos")];
  assert.match(await T.act({ answer: "Dual Wield" }), /^refused/, "one who was struck has no second strike");
  cardMsgs = [card("ours")];
  assert.equal(await T.act({ answer: "Dual Wield" }), "pressed Dual Wield");
  me.character = wasPC;
  cardMsgs = []; T.cardWait(1500); game.messages = was;
});

test("between two runs the window that runs the fights lets its open blows go, and says how many (#204)", async () => {
  const heard = [], sent = [], was = { user: game.user, users: game.users, socket: game.socket, settings: game.settings };
  const claude = { id: "c", name: "Claude", isGM: true }, gm = { id: "gm", name: "Gamemaster", isGM: true };
  const { initPractice } = await import(pathToFileURL(path.join(M, "practice.js")).href);
  globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
  const users = { get: (id) => ({ c: claude, gm })[id], find: () => null, filter: () => [], some: () => false };
  const enter = (user) => { heard.length = 0; Object.assign(game, { user, users, socket: { on: (_c, fn) => heard.push(fn), emit: (_c, m) => sent.push(m) } }); initPractice(); return globalThis.MalusPractice; };
  let runs = true, calls = [];
  globalThis.MalusFight = { tableGM: () => runs, letAllGo: async (mode) => { calls.push(mode); return 2; } };
  try {
    enter(gm);
    for (const fn of heard) await fn({ practiceClear: true, from: "c" });
    assert.deepEqual([calls, sent], [["tutorial"], [{ practiceCleared: 2, to: "c" }]]);
    for (const fn of heard) await fn({ practiceClear: true, from: "gm" });
    assert.equal(calls.length, 1, "only the hidden login asks");
    runs = false; sent.length = 0;
    const api = enter(claude);
    api.clear();
    assert.deepEqual([sent, api.cleared()], [[{ practiceClear: true, from: "c" }], null]);
    for (const fn of heard) await fn({ practiceCleared: 2, to: "c" });
    assert.equal(api.cleared(), 2);
    runs = true; sent.length = 0;                      // the hidden login is the table itself: no message reaches the window that sends it
    api.clear();
    await new Promise((r) => setTimeout(r, 10));
    assert.deepEqual([sent, api.cleared()], [[], 2]);
  } finally { Object.assign(game, was); delete globalThis.MalusFight; delete globalThis.localStorage; }
});

test("a roll button that rolls nothing is not called rolled, and the system's roll window left open is sent (#136)", async () => {
  T.rollWait(600);
  rolls = false; clicked.length = 0;
  buttons = [button("Roll Fear Extended Test (Troll), Fear 1: Troll")];
  assert.match(await T.act({ roll: "Fear Extended Test (Troll)" }), /^pressed "Roll Fear Extended Test \(Troll\), Fear 1: Troll", and no roll came of it:/);
  let sent = 0;
  const win = { bypass() {}, rendered: true, actor: null, form: { requestSubmit: () => { sent++; game.messages.contents.push({ author: me }); } } };
  globalThis.foundry = { applications: { instances: new Map([["w", win]]) } };
  assert.equal(await T.act({ roll: "Fear" }), "rolled: Roll Fear Extended Test (Troll), Fear 1: Troll");
  assert.equal(sent, 1, "its Roll was pressed once");
  game.messages.contents.push({ author: { id: "someone else" } });
  win.form.requestSubmit = () => { sent++; };
  assert.match(await T.act({ press: "Roll Fear" }), /no roll came of it \(its roll window was sent and rolled nothing\)/, "another login's message is no roll of mine");
  delete globalThis.foundry; rolls = true; buttons = []; T.rollWait(5000);
});

test("press: a button by its words, a roll's first, then a popup's, a card's, then End my turn", async () => {
  clicked.length = 0;
  buttons = [button("Roll Perception, Average")];
  popups = [button("Take this character")];
  cardMsgs = [{ querySelectorAll: () => [{ ...button("Pay"), disabled: false, closest: () => null }] }];
  endBtn = { ...button("End my turn"), disabled: false };
  assert.equal(await T.act({ press: "Roll Perception" }), "rolled: Roll Perception, Average");
  assert.equal(await T.act({ press: "take this character" }), "pressed Take this character");
  assert.equal(await T.act({ press: "Pay" }), "pressed Pay");
  assert.equal(await T.act({ press: "End my turn" }), "pressed End my turn");
  assert.match(await T.act({ press: "Fly away" }), /^refused: you see no button/);
  assert.deepEqual(clicked, ["Roll Perception, Average", "Take this character", "Pay", "End my turn"]);
  buttons = []; popups = []; cardMsgs = []; endBtn = null;
});

test("sheet: no character is refused; a character's page is opened and read in short", async () => {
  assert.equal(await T.act({ sheet: true }), "refused: you have no character");
  let opened = 0;
  const hero = { id: "h", name: "Hero", type: "character", getFlag: () => undefined, statuses: new Set(["prone"]),
    system: { status: { wounds: { value: 9, max: 11 }, fortune: { value: 2 }, fate: { value: 1 }, resolve: { value: 1 }, advantage: { value: 0 } } },
    itemTypes: { weapon: [{ name: "Hand Weapon", system: { equipped: { value: true } } }], skill: [{ name: "Dodge", system: { total: { value: 41 } } }] },
    sheet: { render: () => { opened += 1; }, close() {} } };
  const st = globalThis.setTimeout;
  globalThis.setTimeout = () => 0;                  // the sheet closes after 8 s in Foundry: no timer left in the test
  me.character = hero;
  try {
    const r = await T.act({ sheet: true });
    assert.match(r, /^opened your sheet: Hero: Wounds 9\/11, Fortune 2, Fate 1/);
    assert.match(r, /Conditions: prone\. Weapons: Hand Weapon\. Best skills: Dodge 41\./);
    assert.equal(opened, 1);
  } finally { me.character = undefined; globalThis.setTimeout = st; }
});

test("an empty pistol: the reload test's own window is sent, and a click that brings none is refused in words, never hung", async () => {
  const gun = { name: "Pistol", system: { equipped: { value: true }, attackType: "ranged", loading: true, loaded: { value: false } } };
  const chat = [], windows = new Map();
  let opens = true, fired = 0, asked = 0;
  const hero = { id: "h", name: "Hero", type: "character", flags: {}, getFlag: () => undefined, itemTypes: { weapon: [gun] }, clearOpposed: async () => {},
    setupWeapon: (w) => {                         // as the system does: an empty weapon opens its reload test and waits for that window
      if (w.system.loaded.value) return { roll: async () => { fired++; } };
      asked++;
      if (opens) windows.set("w", { bypass() {}, rendered: true, actor: hero, element: { requestSubmit: () => { windows.delete("w"); chat.push({ author: me }); } } });
      return new Promise(() => {});
    } };
  const was = { combats: game.combats, messages: game.messages, foundry: globalThis.foundry, placeables: canvas.tokens.placeables };
  me.character = hero;
  canvas.tokens.placeables = [];
  game.messages = { contents: chat, get: () => null };
  game.combats = [{ started: true, round: 2, turn: 0, flags: {}, getFlag: () => undefined, combatant: { actorId: "h", actor: hero, tokenId: "t-h" } }];
  globalThis.foundry = { ...(was.foundry ?? {}), applications: { instances: windows } };
  T.rollWait(1000);
  try {
    assert.match(await T.act({ roll: "attack with Pistol", unasked: true }), /^your Pistol is empty, so you rolled its reload test/);
    opens = false;
    assert.match(await T.act({ roll: "attack with Pistol", unasked: true }), /^refused: your Pistol is empty/);
    gun.system.loaded.value = true;
    assert.equal(await T.act({ roll: "attack with Pistol", unasked: true }), "rolled an attack with Pistol from the sheet");
    assert.deepEqual([asked, fired, chat.length], [2, 1, 1]);
  } finally {
    T.rollWait(5000);
    me.character = undefined;
    game.combats = was.combats; game.messages = was.messages; globalThis.foundry = was.foundry; canvas.tokens.placeables = was.placeables;
  }
});

test("#110 follow-up: an attack from the sheet on its own turn is the weapon's roll at the foe named; else the skill", async () => {
  const rolled = [], targeted = [];
  let cleared = 0;
  const blade = { name: "Hand Weapon", system: { equipped: { value: true }, attackType: "melee" } };
  const bow = { name: "Shortbow", system: { equipped: { value: true }, attackType: "ranged" } };
  const hero = { id: "h", name: "Hero", type: "character", flags: {}, getFlag: () => undefined,
    itemTypes: { weapon: [blade, bow] },
    clearOpposed: async () => { cleared++; delete hero.flags.oppose; },
    setupWeapon: async (w, o) => ({ roll: async () => rolled.push(["weapon", w.name, !!o?.skipDialog, !!hero.flags.oppose]) }),
    setupSkill: async (n, o) => ({ roll: async () => rolled.push(["skill", n, !!o?.skipDialog]) }) };
  const tok = (name, id, actor) => ({ id, name, visible: true, document: { hidden: false, actorId: actor?.id }, actor,
    setTarget: (on, o) => targeted.push([name, on, !!o?.releaseOthers]) });
  const mine = tok("Hero", "t-h", hero), gob = tok("Goblin 1", "t-g", { id: "g" });
  const fightOn = (who) => [{ started: true, round: 2, turn: 0, flags: {}, getFlag: () => undefined,
    combatant: { actorId: who.id, actor: who, tokenId: who === hero ? "t-h" : "t-x" } }];
  const open = { id: "h1", type: "handler", system: { opposedData: {} } };
  const was = { combats: game.combats, placeables: canvas.tokens.placeables, messages: game.messages, setTargets: canvas.tokens.setTargets,
    wfrp4e: game.wfrp4e, foundry: globalThis.foundry, Item: globalThis.Item };
  me.character = hero;
  canvas.tokens.placeables = [mine, gob];
  game.messages = { contents: [open], get: (id) => (id === "h1" ? open : null) };
  canvas.tokens.setTargets = (ids, o) => targeted.push(["release", ids.length, o?.mode]);
  try {
    game.combats = fightOn(hero);                 // its own turn: night 2354's words roll the Hand Weapon at Goblin 1
    assert.equal(await T.act({ roll: "Melee (Basic) attack on Goblin 1 with Hand Weapon", unasked: true }),
      "rolled an attack with Hand Weapon at Goblin 1 from the sheet");
    assert.deepEqual(rolled.at(-1), ["weapon", "Hand Weapon", true, false]);
    assert.deepEqual(targeted.at(-1), ["Goblin 1", true, true]);
    // a foe not in sight: the old target is let go, so the roll is at no target (#88 B2 keeps it on the one foe)
    assert.equal(await T.act({ roll: "shoot the troll", unasked: true }), 'rolled an attack with Shortbow from the sheet (no "troll" in sight)');
    assert.deepEqual(rolled.at(-1), ["weapon", "Shortbow", true, false]);
    assert.deepEqual(targeted.at(-1), ["release", 0, "replace"]);
    // a stale oppose flag (a finished test's) is no defence: it is cleared before the weapon's roll
    hero.flags.oppose = { opposeMessageId: "gone" };
    assert.equal(await T.act({ roll: "attack Goblin 1", unasked: true }), "rolled an attack with Hand Weapon at Goblin 1 from the sheet");
    assert.deepEqual(rolled.at(-1), ["weapon", "Hand Weapon", true, false]);
    assert.equal(cleared, 1);
    // an attack on Hero waits for its defence (an open handler): the skill, the system's defence
    hero.flags.oppose = { opposeMessageId: "h1" };
    assert.equal(await T.act({ roll: "Melee (Basic)", unasked: true }), "rolled Melee (Basic) from the sheet");
    assert.deepEqual(rolled.at(-1), ["skill", "Melee (Basic)", true]);
    delete hero.flags.oppose;
    assert.equal(await T.act({ roll: "Perception", unasked: true }), "rolled Perception from the sheet");
    assert.deepEqual(rolled.at(-1), ["skill", "Perception", true]);
    // a weapon not equipped is not rolled: a shot with only the blade in hand stays the skill
    bow.system.equipped.value = false;
    assert.equal(await T.act({ roll: "Ranged (Bow)", unasked: true }), "rolled Ranged (Bow) from the sheet");
    bow.system.equipped.value = true;
    // bare hands (night 2354's Lambert, no weapon): the system's Unarmed item, made for the roll and not put on the sheet
    game.wfrp4e = { config: { systemItems: { unarmed: { name: "Unarmed", type: "weapon", system: {} } } } };
    globalThis.foundry = { ...(was.foundry ?? {}), utils: { ...(was.foundry?.utils ?? {}), deepClone: structuredClone } };
    globalThis.Item = { implementation: class { constructor(src, o) { Object.assign(this, src); this.parent = o?.parent; } } };
    hero.itemTypes.weapon = [];
    assert.equal(await T.act({ roll: "Melee (Brawling) attack on Goblin 1", unasked: true }), "rolled an attack with Unarmed at Goblin 1 from the sheet");
    assert.deepEqual(rolled.at(-1), ["weapon", "Unarmed", true, false]);
    assert.equal(hero.itemTypes.weapon.length, 0);
    hero.itemTypes.weapon = [blade, bow];
    game.combats = fightOn({ id: "g" });          // a foe's turn: never an attack of its own, the skill as ever
    assert.equal(await T.act({ roll: "Melee (Basic) attack on Goblin 1", unasked: true }), "rolled Melee (Basic) attack on Goblin 1 from the sheet");
    assert.deepEqual(rolled.at(-1)[0], "skill");
    game.combats = [];                            // no fight
    await T.act({ roll: "attack Goblin 1", unasked: true });
    assert.deepEqual(rolled.at(-1)[0], "skill");
  } finally {
    me.character = undefined; game.combats = was.combats; canvas.tokens.placeables = was.placeables;
    game.messages = was.messages; canvas.tokens.setTargets = was.setTargets;
    game.wfrp4e = was.wfrp4e; globalThis.foundry = was.foundry; globalThis.Item = was.Item;
  }
});

test("the Tips box: each tip is seen once a run, and again when a new run starts", () => {
  let run = 1;
  const list = [{ id: "talk", title: "Talking", text: "<p>Type in the <b>chat</b> box.</p>" }];
  T.take();                                         // what earlier tests left
  globalThis.MalusTips = { view: () => ({ list }), state: () => ({ started: run }) };
  try {
    const tip = "TIP (in the Tips box beside your chat): Talking: Type in the chat box.";
    assert.deepEqual(T.take(), [tip]);
    assert.deepEqual(T.take(), []);
    list.push({ id: "roll", title: "Rolling", text: "Press the gold button." });
    assert.deepEqual(T.take(), ["TIP (in the Tips box beside your chat): Rolling: Press the gold button."]);
    run = 2;
    assert.equal(T.take().length, 2);
  } finally { delete globalThis.MalusTips; }
});

test("#138: the defence's own button is reached the ways a stand-in asks for it", async () => {
  const up = () => { clicked.length = 0; buttons = [button("Defend with Dodge (52)"), button("Don't defend")]; };
  for (const a of [{ answer: "Don't defend" }, { answer: "Don\u2019t defend" }, { defend: "Don't defend" }, { defend: "none" }, { defend: "nothing" },
    { hit: "take" }]) {
    up();
    assert.equal(await T.act(a), "chose: Don't defend", JSON.stringify(a));
    assert.deepEqual(clicked, ["Don't defend"]);
  }
  up();
  assert.equal(await T.act({ answer: "Defend with Dodge" }), "chose: Defend with Dodge (52)");
  up(); buttons.push(button("Hit, Body: take it now"));
  assert.equal(await T.act({ hit: "take" }), "chose: Hit, Body: take it now", "a hit that waits comes first");
  up();
  assert.equal(await T.act({ hit: "deflect" }), "refused: no such choice is waiting. Your buttons: Defend with Dodge (52), Don't defend");
  buttons = [];
  assert.match(await T.act({ hit: "take" }), /^refused: no such choice is waiting$/);
  assert.match(await T.act({ answer: "Don't defend" }), /^refused: no such button/);
});

test("#138: End my turn on somebody else's turn says whose the banner shows", async () => {
  const q = document.querySelector;
  endBtn = null;
  document.querySelector = (s) => (/mc-now/.test(s) ? { textContent: " Troll's turn " } : q(s));
  assert.equal(await T.act({ end: true }), "refused: no End my turn button: the fight banner says Troll's turn");
  document.querySelector = q;
  assert.equal(await T.act({ end: true }), "refused: no End my turn button");
});
