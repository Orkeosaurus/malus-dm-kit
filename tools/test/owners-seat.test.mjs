// Tests for the owner's seat (issue #168, brief project-files/briefs/one-window-player.md): a player login that is one of
// the table's own does the owner's things while no person's Gamemaster window is in (party.js ownSeat, ownerHere; owner.js).
// The bridge's side: dm-kit/panel/test_owners.py. In Foundry: dm-kit/build-test/owners-seat/.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const M = path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator");
const load = (f) => import(pathToFileURL(path.join(M, f)).href);

// ---------------------------------------------------------------- one Foundry page, whose login the test changes
class Users extends Array {
  static get [Symbol.species]() { return Array; }
  get(id) { return this.find((u) => u.id === id); }
  get activeGM() { return this.find((u) => u.active && u.isGM) ?? null; }
}
const pcs = { id: "pc1", name: "Berta Smith", type: "character", owners: ["owner"] };
const actor = (a) => ({ ...a, getFlag: () => undefined, testUserPermission: (u) => a.owners.includes(u.id) });
const sockets = [], sent = [], hooks = {};
globalThis.Hooks = { on: (h, fn) => (hooks[h] ??= []).push(fn), once: (h, fn) => (hooks[h] ??= []).push(fn), callAll() {} };
let randoms = 0;
globalThis.foundry = { utils: { randomID: () => `r${++randoms}` } };
globalThis.game = {
  users: new Users(
    { id: "gm", name: "Gamemaster", isGM: true, active: false },
    { id: "cl", name: "Claude", isGM: true, active: true },
    { id: "owner", name: "The Owner", isGM: false, active: true },
    { id: "p1", name: "A Player", isGM: false, active: true },
    { id: "far", name: "Another", isGM: false, active: true }),
  actors: new Users(actor(pcs), actor({ id: "pc2", name: "Anna", type: "character", owners: ["p1"] })),
  settings: { get: (mod, key) => (key === "gmPlays" ? "Berta" : undefined) },
  socket: { on: (ch, fn) => sockets.push(fn), emit: (ch, msg, opts) => sent.push({ from: game.user.id, msg: structuredClone(msg), opts }) },
};
const U = (id) => game.users.get(id);
const sit = (id) => { game.user = U(id); };
sit("owner");
const P = await load("party.js"), O = await load("owner.js");
const settled = async () => { for (let i = 0; i < 20; i++) await null; };
const every = globalThis.setInterval;
globalThis.setInterval = (...a) => every(...a).unref();   // a page's own look every few seconds holds no test open
// what one window sent, heard by the window the test sits at now
async function hear({ from, msg }) { for (const fn of sockets) fn(structuredClone(msg), from); await settled(); }
beforeEach(() => { sent.length = 0; U("gm").active = false; U("cl").active = true; P.ownersAre([]); sit("owner"); });

// ---------------------------------------------------------------- who
test("the owner's seat: a player of the PC played from the Gamemaster login, or a login the bridge lists; never a GM login", () => {
  assert.deepEqual(["gm", "cl", "owner", "p1", "far"].filter((id) => P.ownSeat(U(id))), ["owner"]);
  P.ownersAre(["far", "gm"]);
  assert.deepEqual(["gm", "cl", "owner", "p1", "far"].filter((id) => P.ownSeat(U(id))), ["owner", "far"]);
  assert.equal(P.ownSeat(null), false);
});

test("the owner is here once: at a person's Gamemaster window, else at the owner's seat, never at the hidden login", () => {
  const here = () => ["gm", "cl", "owner", "p1"].filter((id) => P.ownerHere(U(id)));
  assert.deepEqual(here(), ["gm", "owner"], "the Gamemaster login counts wherever it sits; it is not in now");
  U("gm").active = true;
  assert.deepEqual(here(), ["gm"], "with that window in, the seat has nothing: nothing shows twice");
});

test("one rule, one place: no other file of the module works out the owner's seat for itself", () => {
  for (const f of fs.readdirSync(M).filter((x) => x.endsWith(".js") && x !== "party.js")) {
    const code = fs.readFileSync(path.join(M, f), "utf8").split("\n").filter((l) => !l.trim().startsWith("//"));
    const line = code.find((l) => /playersOf\(\s*gmPC\(\)\s*\)|gate\.owners/.test(l));
    assert.equal(line, undefined, `${f} works it out itself; import ownSeat or ownerHere from ./party.js: ${line}`);
  }
});

test("the owner's presses are listened for in every window from the start, before the parts that take them", () => {
  const src = fs.readFileSync(path.join(M, "narrator.js"), "utf8");
  assert.ok(src.indexOf('import("./owner.js")).initOwner()') > 0 && src.indexOf("initOwner()") < src.indexOf("initPanel()"));
});

// ---------------------------------------------------------------- what the owner presses
const did = [];
O.ownerAct("light", (m, user) => { did.push([m.on, user.id, game.user.id]); return { ok: true, said: "lit" }; });
O.ownerAct("breaks", () => { throw new Error("no lamp"); });
O.initOwner();
await hear({ from: "cl", msg: { malusTable: { op: "in", known: [] } } });   // the hidden login's window has said it is in (table.js)

test("a press from the owner's seat is done in the table's window, and its answer comes back to that seat alone", async () => {
  did.length = 0;
  const answer = O.ownerDo("light", { on: true });
  const press = sent.at(-1);
  assert.equal(press.msg.malusPress?.key, "ownerAsk", "it waits for a loading window as every press does (table.js)");
  assert.equal(did.length, 0, "nothing is done at the seat itself");
  sit("cl");
  await hear(press);
  assert.deepEqual(did, [[true, "owner", "cl"]]);
  const reply = sent.find((x) => x.msg.ownerAnswer);
  assert.deepEqual(reply.opts, { recipients: ["owner"] });
  sit("owner");
  await hear(sent.find((x) => x.msg.malusTook)); await hear(reply);
  assert.deepEqual(await answer, { ok: true, said: "lit" });
});

test("a player who is not the owner is refused at their own window, and by the table when they send it all the same", async () => {
  did.length = 0;
  sit("p1");
  assert.equal((await O.ownerDo("light", { on: true })).ok, false);
  assert.equal(sent.length, 0, "it never leaves");
  sit("cl");
  for (const claims of ["p1", "owner"]) {   // the message says whose it is; the socket knows whose it is
    await hear({ from: "p1", msg: { malusPress: { id: `f-${claims}`, from: claims, key: "ownerAsk", m: { id: "x", act: "light", m: { on: true } } } } });
  }
  assert.deepEqual(did, []);
  const no = sent.filter((x) => x.msg.ownerAnswer);
  assert.ok(no.length === 2 && no.every((x) => x.msg.ownerAnswer.answer.ok === false && x.opts.recipients[0] === "p1"));
});

test("the Gamemaster window does it itself, as before; the hidden login never presses", async () => {
  did.length = 0; U("gm").active = true;
  sit("gm");
  assert.equal((await O.ownerDo("light", { on: false })).said, "lit");
  assert.deepEqual(did, [[false, "gm", "gm"]]);
  assert.equal(sent.length, 0);
  sit("cl");
  assert.equal((await O.ownerDo("light", { on: false })).ok, false);
});

test("a press that fails, or that nobody knows, comes back in words", async () => {
  for (const [act, words] of [["breaks", /no lamp/], ["nothing", /does not know/]]) {
    sit("cl");
    sent.length = 0;
    await hear({ from: "owner", msg: { malusPress: { id: `e-${act}`, from: "owner", key: "ownerAsk", m: { id: act, act, m: {} } } } });
    const a = sent.find((x) => x.msg.ownerAnswer).msg.ownerAnswer;
    assert.equal(a.answer.ok, false);
    assert.match(a.answer.error, words);
  }
});

test("a second press of the same thing while the first is on its way is not sent again", async () => {
  const first = O.ownerDo("light", { on: 1 }), n = sent.filter((x) => x.msg.malusPress).length;
  const second = await O.ownerDo("light", { on: 1 });
  assert.equal(second.ok, false);
  assert.match(second.error, /on its way/);
  assert.equal(second.told, undefined, "nobody has said so yet: the button does");
  assert.equal(sent.filter((x) => x.msg.malusPress).length, n);
  sit("cl"); await hear(sent.find((x) => x.msg.malusPress));
  const reply = sent.find((x) => x.msg.ownerAnswer);
  sit("owner"); await hear(sent.find((x) => x.msg.malusTook)); await hear(reply);
  assert.equal((await first).ok, true);
});

test("the table's window goes away in the middle of a press it took: the button says so and is free again (#168)", async () => {
  const gone = (id, on) => { for (const fn of hooks.userConnected ?? []) fn(U(id), on); };
  const first = O.ownerDo("light", { on: 2 }, { what: "your lamp" });
  let done = null; first.then((a) => (done = a));
  gone("cl", false); await settled();
  assert.equal(done, null, "not taken yet: it waits for the next table by itself (table.js)");
  const press = sent.find((x) => x.msg.malusPress);
  await hear({ from: "cl", msg: { malusTook: { id: press.msg.malusPress.id, to: "owner" } } });
  gone("p1", false); await settled();
  assert.equal(done, null, "another player leaving is nothing to it");
  gone("cl", false); await settled();
  assert.equal(done?.ok, false);
  assert.match(done.error, /went away in the middle of your lamp.*Look/);
  assert.equal(done.told, undefined);
  gone("cl", true);
  await hear({ from: "cl", msg: { malusTable: { op: "in", known: [] } } });   // it is back
  sent.length = 0;
  const again = O.ownerDo("light", { on: 2 });
  assert.ok(sent.some((x) => x.msg.malusPress), "and the button works again");
  await hear({ from: "cl", msg: { ownerAnswer: { id: sent.find((x) => x.msg.malusPress).msg.malusPress.m.id, to: "owner", answer: { ok: true } } } });
  assert.equal((await again).ok, true);
  await hear({ from: "cl", msg: { malusTook: { id: sent.find((x) => x.msg.malusPress).msg.malusPress.id, to: "owner" } } });
});

// ---------------------------------------------------------------- the ready check, the quiz, the practice night, the tutorial
// Each starts from the owner's seat through the table's window, with the owner's name and the seat's own mode.
const calls = [];
globalThis.fetch = async (url, opts) => { calls.push([String(url).replace("http://127.0.0.1:30777", ""), opts?.body ? JSON.parse(opts.body) : undefined]); return { ok: true, json: async () => ({ ok: true, state: "idle" }) }; };
const notes = [];
globalThis.ui = { notifications: { info: (t) => notes.push(t), warn: (t) => notes.push(t), error: (t) => notes.push(t) } };
const R = await load("ready.js"), T = await load("tastes.js"), Panel = await load("panel.js");
R.registerReadyOwner?.(); T.registerTastesOwner?.(); Panel.registerPanelOwner?.();
// the seat presses, the table does it, the answer goes back
async function through(run) {
  calls.length = 0; sent.length = 0;
  globalThis.canvas = { scene: { getFlag: (s, k) => k === "tutorial" } };   // the seat looks at a sandbox map
  const p = run();
  await settled();
  const press = sent.find((x) => x.msg.malusPress);
  const atSeat = calls.length;
  sit("cl");
  globalThis.canvas = { scene: { getFlag: () => false } };                   // the hidden window at a campaign map
  if (press) await hear(press);
  await new Promise((r) => setTimeout(r, 5));
  const back = sent.filter((x) => x.msg.malusTook || x.msg.ownerAnswer);
  sit("owner");
  for (const b of back) await hear(b);
  return { answer: await p, atSeat, calls: [...calls] };
}

test("a ready check, its Start anyway and the tastes quiz from the owner's seat: done by the table, in the seat's own mode", async () => {
  let r = await through(() => R.startReady("the session starts"));
  assert.equal(r.atSeat, 0);
  assert.deepEqual(r.calls, [["/ready", { op: "start", reason: "the session starts", by: "The Owner", mode: "tutorial" }]]);
  r = await through(() => R.startAnyway());
  assert.deepEqual(r.calls, [["/ready", { op: "anyway", by: "The Owner", mode: "tutorial" }]]);
  r = await through(() => T.startQuiz("check"));
  assert.deepEqual(r.calls, [["/tastes", { op: "start", kind: "check", by: "The Owner", mode: "tutorial" }]]);
});

test("another player starts neither, and is told whose it is", async () => {
  sit("p1"); calls.length = 0; sent.length = 0; notes.length = 0;
  await R.startReady("x"); await T.startQuiz("quiz");
  assert.equal(calls.length + sent.length, 0);
  assert.equal(notes.length, 2);
});

test("a ready check's view: Start anyway is the owner's, at whichever login they are now", () => {
  const ready = { id: "r", open: true, reason: "", expected: [{ id: "owner", name: "The Owner" }], answers: {} };
  assert.equal(R.viewFor(ready, { id: "owner", name: "The Owner", plays: true, owner: true }).canStart, true);
  assert.equal(R.viewFor(ready, { id: "owner", name: "The Owner", plays: true, owner: false }).canStart, false);
  assert.equal(R.viewFor(ready, { id: "cl", name: "Claude", isGM: true, owner: false }), null);
});

test("the practice night's asks carry nothing but what the button may ask", async () => {
  const { calls: c } = await through(() => O.ownerDo("practice", { start: true, only: ["x"], cap: 900, owners: {} }));
  assert.deepEqual(c, [["/practice", { start: true }]]);
  assert.deepEqual((await through(() => O.ownerDo("practice", { stop: true }))).calls, [["/practice", { stop: true, why: "stopped by the Practice night button" }]]);
  assert.deepEqual((await through(() => O.ownerDo("practice", { op: "end" }))).calls, [["/practice", { op: "status" }]]);
});

test("the tutorial starts and ends in the table's window, through the Sandbox setup macro; the seat hears no more than it may", async () => {
  const ran = [];
  let says = "Tutorial started.\nA Kept Place is ready.";
  game.macros = { getName: (n) => (n === "Sandbox setup" ? { execute: async ({ args }) => { ran.push([args, game.user.id]); return says; } } : null) };
  let r = await through(() => O.ownerDo("tutorial", { op: "start" }));
  assert.deepEqual(ran, [[{ action: "tutorial", op: "start" }, "cl"]]);
  assert.deepEqual(r.answer, { ok: true });
  says = "Refused: a fight is on in the sandbox. End it first, then tutorial start.\nA Kept Place.";
  r = await through(() => O.ownerDo("tutorial", { op: "start" }));
  assert.deepEqual(r.answer, { ok: false, error: "Refused: a fight is on in the sandbox. End it first, then tutorial start." });
  says = "WARNING: A Kept Place has no map";
  r = await through(() => O.ownerDo("tutorial", { op: "end" }));
  assert.equal(r.answer.ok, false);
  assert.ok(!/Kept/.test(JSON.stringify(r.answer)), "a line that may name the kept story stays at the Gamemaster logins");
  await through(() => O.ownerDo("tutorial", { op: "claim" }));
  assert.equal(ran.length, 3, "start and end only");
});

test("the seat's one line on the strip: the machine's last line for half an hour, and how many were kept", () => {
  const { seatLine } = Panel;
  assert.equal(seatLine({ kept: 0, last: null }, 5000), "");
  assert.equal(seatLine({ kept: 0, last: { text: "Fresh conversation at 21:04", t: 4000 } }, 5000), "Fresh conversation at 21:04.");
  assert.equal(seatLine({ kept: 2, last: { text: "Old.", t: 100 } }, 5000), "2 notes for the Gamemaster, kept from you because they may spoil.");
});

// ---------------------------------------------------------------- the panel's four buttons
test("the panel draws each owner's button hidden, once, and shows it where the owner is now", () => {
  const src = fs.readFileSync(path.join(M, "panel.js"), "utf8");
  for (const b of ["readybtn", "tonebtn", "practicebtn", "tutbtn"]) {
    assert.equal(src.split(`<button class="mdm-${b}" hidden`).length, 2, b);
    assert.match(src, new RegExp(`set\\("${b}", here`));
  }
  assert.equal((src.match(/isGM && game\.user\.name !== "Claude" \? `<button/g) ?? []).length, 0, "none is a Gamemaster window's alone");
});

// ---------------------------------------------------------------- the XP card and the Tone: the bridge itself, from one login at a time
// a page's few elements, enough for the card
function fakePage() {
  const el = () => ({ hidden: false, innerHTML: "", innerText: "", style: {}, dataset: {}, isConnected: true, addEventListener() {}, remove() { this.isConnected = false; }, after() {}, appendChild() {}, querySelector: () => null });
  globalThis.document = { createElement: el, head: el(), body: el(), querySelector: () => null, addEventListener() {} };
}
const XP = { open: true, id: "p1", rev: 4, since: "21:00", session_mark: "s1", gate: "ask", rows: [{ id: "r1", pc: "Berta", kind: "xp", amount: 50, reason: "the session" }] };
const bridge = () => { calls.length = 0; globalThis.fetch = async (url, opts) => {
  const p = String(url).replace("http://127.0.0.1:30777", "");
  calls.push([p, opts?.body ? JSON.parse(opts.body) : undefined]);
  return { ok: true, json: async () => (p.startsWith("/awards?mode=campaign") ? XP : p === "/awards" ? { ok: true, rows: [], open: false } : p.startsWith("/tone?") ? { ok: true, tone: null } : { ok: true, tone: { text: "Grim" } }) };
}; };

test("the XP card opens on the owner's seat, its approval goes to the bridge with the login's id, and it goes when a Gamemaster window opens", async () => {
  const A = await load("awards.js");
  fakePage(); bridge();
  A.initAwards({ every: () => {} });
  await A.poll();
  assert.ok(globalThis.MalusAwards.view()?.rows.length === 1, "it shows on the seat");
  await globalThis.MalusAwards.act("approve");
  const sentUp = calls.find(([p]) => p === "/awards")[1];
  assert.equal(sentUp.user_id, "owner"); assert.equal(sentUp.op, "approve"); assert.equal("gm" in sentUp, false, "what the window says of itself counts for nothing, so it is not sent");
  assert.equal(sent.filter((x) => x.msg.malusApi || x.msg.malusPress).length, 0, "never over the relay, never by way of the table");
  await A.poll();
  globalThis.MalusAwards.open("campaign");
  assert.ok(globalThis.MalusAwards.view());
  U("gm").active = true;
  calls.length = 0;
  await A.poll();
  assert.equal(globalThis.MalusAwards.view(), null, "that window has the card now");
  assert.equal(calls.length, 0);
  assert.equal(globalThis.MalusAwards.open("campaign"), false);
});

test("another player and the hidden login never read the proposal", async () => {
  const A = await load("awards.js");
  bridge();
  for (const id of ["p1", "cl"]) { sit(id); await A.poll(); assert.equal(calls.length, 0, id); assert.equal(A.canSeeCard(game.user), false); }
});

test("the Tone from the owner's seat: read and set at the bridge, with the login's id", async () => {
  const Tone = await load("tone.js");
  bridge();
  const D = { wait: async (o) => o.buttons.find((b) => b.action === "set").callback({}, { form: { elements: { tone: { value: "Grim" } } } }) };
  const deps = { api: async (p, body) => (await fetch(p, body && { body: JSON.stringify(body) })).json(), mode: () => "campaign", D, notify: { info() {}, warn() {} } };
  await Tone.toneDialog({ ...deps, user: U("owner") });
  assert.deepEqual(calls.at(-1), ["/tone", { text: "Grim", user: "The Owner", user_id: "owner" }]);
  U("gm").active = true; calls.length = 0;
  assert.equal(await Tone.toneDialog({ ...deps, user: U("owner") }), null);
  assert.equal(calls.length, 0, "with a Gamemaster window in it is that window's");
});

// ---------------------------------------------------------------- the tutorial: the characters handed out, the host's tips
test("the tutorial's hand-out: a player's pick is asked of the table's window, the hidden login's too, and goes to who sent it", async () => {
  const Pick = await load("pick.js");
  const ran = [];
  game.macros = { getName: (n) => (n === "Sandbox setup" ? { execute: async ({ args }) => { ran.push([args.op, args.user, args.actor]); return "A Player plays Otto."; } } : null) };
  Pick.initPick();
  sit("p1");
  const answer = Pick.pickFor("play1");
  const press = sent.at(-1);
  assert.equal(press.msg.malusPress?.key, "malusTutorial", "no Gamemaster window is in, and it still goes to the table");
  sit("cl");
  await hear(press);
  assert.deepEqual(ran, [["claim", "p1", "play1"]]);
  const reply = sent.find((x) => x.msg.malusTutorial?.answer), took = sent.find((x) => x.msg.malusTook);
  await hear({ from: "far", msg: { malusPress: { id: "f1", from: "p1", key: "malusTutorial", m: { claim: "play2", user: "p1", id: "x" } } } });
  assert.deepEqual(ran.at(-1), ["claim", "far", "play2"], "never for the login the message names");
  await hear({ from: "gm", msg: { malusTutorial: { answer: "said", id: "y", to: "p1" } } });
  assert.equal(ran.length, 2, "an answer is no claim");
  sit("p1");
  await hear(took); await hear(reply);
  assert.equal(await answer, "A Player plays Otto.");
});

test("the tutorial's tips: the host's reach the owner's seat while no Gamemaster window is in, and the hidden login marks what the whole table saw", async () => {
  const told = [], store = new Map();
  const T = { lessons: [{ id: "steer", tip: "t1", track: "host", per: "table", signal: { kind: "host", what: "begin" } }, { id: "doors", tip: "t2", per: "table", signal: { kind: "door" } }] };
  const TIPS = { tips: [{ id: "t1", title: "Steer", text: "a", page: "p" }, { id: "t2", title: "Doors", text: "b", page: "p" }] };
  let tips = { started: 5, seen: { steer: { "*": { at: 6 } } } };
  const was = { actors: game.actors, settings: game.settings };
  const copy = { ...actor({ id: "play1", name: "Otto", type: "character", owners: [] }), getFlag: (s, k) => ({ tutorialPlay: true }[k]) };
  game.actors = new Users(...was.actors, copy);
  game.world = { id: "w" };
  game.settings = { register() {}, get: (mod, key) => (key === "tutorialTips" ? tips : was.settings.get(mod, key)), set: async (m, k, v) => { tips = v; } };
  globalThis.canvas = { scene: { id: "s1", getFlag: () => true, tokens: { size: 1 } } };
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  globalThis.document = undefined;
  globalThis.fetch = async (url, o) => { if (o?.method === "POST") told.push(JSON.parse(o.body)); return { ok: true, json: async () => (/tips\.json/.test(url) ? TIPS : /tutorial\.json/.test(url) ? T : { ok: true, run: null }) }; };
  const every = globalThis.setInterval;
  try {
    const Tips = await load("tips.js");
    sit("cl");
    globalThis.setInterval = () => 0;
    await Tips.initTips();
    assert.deepEqual(globalThis.MalusTips.viewFor("owner"), ["t1"]);
    assert.deepEqual(globalThis.MalusTips.viewFor("p1"), []);
    assert.equal(globalThis.MalusTips.view().shown, false, "never on the hidden login");
    U("gm").active = true;
    assert.deepEqual(globalThis.MalusTips.viewFor("owner"), [], "that window has them now");
    U("gm").active = false;
    assert.deepEqual(globalThis.MalusTips.fire({ kind: "door" }), [{ id: "doors", who: "*" }], "a door opened, seen by the table's window");
    assert.deepEqual(globalThis.MalusTips.fire({ kind: "host", what: "begin" }), [], "it hosts nothing");
  } finally { Object.assign(game, was); globalThis.setInterval = every; }
});

// ---------------------------------------------------------------- code's own whispers to "GM" (gm-lines.js)
test("a health line is whispered to the Gamemaster logins and the owner's seat, a story line to the Gamemaster logins alone", async () => {
  const L = await load("gm-lines.js");
  const by = (who) => Object.keys(L.GM_LINES).find((k) => L.GM_LINES[k].who === who);
  assert.deepEqual(L.gmReaders(by("health"), game.users), ["gm", "cl", "owner"]);
  assert.deepEqual(L.gmReaders(by("story"), game.users), ["gm", "cl"]);
  assert.deepEqual(L.gmReaders("nobody sorted this one", game.users), ["gm", "cl"], "unsorted counts as story");
  U("gm").active = true;
  assert.deepEqual(L.gmReaders(by("health"), game.users), ["gm", "cl"], "it is read in that window now, not twice");
});

test("of a story line the seat reads only that there is one, and of another player's private words not even that", async () => {
  const L = await load("gm-lines.js"), posts = [];
  globalThis.ChatMessage = { create: async (m) => { posts.push(m); } };
  await L.tellSeat("disease-start");
  assert.deepEqual(posts.map((m) => [m.whisper, m.content]), [[["owner"], "<p>1 note for the Gamemaster, kept from you because it may spoil.</p>"]]);
  await L.tellSeat("whispers"); await L.tellSeat("effects");
  U("gm").active = true;
  await L.tellSeat("disease-start");
  assert.equal(posts.length, 1);
});

test("every whisper to \"GM\" is sorted: no file asks for the Gamemaster logins itself, and each key it asks by has its entry", async () => {
  const L = await load("gm-lines.js"), used = new Set();
  for (const f of fs.readdirSync(M).filter((x) => x.endsWith(".js"))) {
    const code = fs.readFileSync(path.join(M, f), "utf8").split("\n").filter((l) => !l.trim().startsWith("//"));
    if (f !== "gm-lines.js") for (const l of code)
      assert.doesNotMatch(l, /getWhisperRecipients\(\s*["'`](?:GM|gamemaster)|\bisGM\)\s*\.map\(\(?(\w+)\)? => \1\.id\)/i, `${f}: say whose eyes it is for in gm-lines.js, and take the logins from gmReaders(): ${l.trim()}`);
    for (const [, key] of code.join("\n").matchAll(/gmReaders\("([^"]+)"/g)) { assert.ok(L.GM_LINES[key], `${f}: "${key}" has no entry in gm-lines.js`); used.add(key); }
  }
  assert.deepEqual([...used].sort(), Object.keys(L.GM_LINES).sort());
  for (const [k, l] of Object.entries(L.GM_LINES)) assert.ok(["health", "story"].includes(l.who) && l.what, k);
});
