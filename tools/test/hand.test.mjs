// Tests for the table hand's Foundry side (2026-11-21, brief project-files/briefs/haiku-small-jobs.md, issue #34):
// malus-narrator/hand.js (the chores the bridge's table hand asks for, and who the players can see on their map)
// and chat-kind.js (which table-chat posts no person typed). Run anywhere with Node 18+:  node --test tools/test/
// Foundry is a mock with only what these files touch; the real check is dm-kit/build-test/table-hand/ in the PC step.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MOD = (f) => pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator", f)).href;
const hand = await import(MOD("hand.js"));
const { machinePost } = await import(MOD("chat-kind.js"));

const HOVER = 30, ALWAYS = 50, OWNER = 20, NONE = 0;
const tok = (id, name, { hidden = false, displayName = ALWAYS, actorId = null } = {}) => ({ id, name, hidden, displayName, actorId });
const scene = (name, tokens, { sandbox = false } = {}) => ({ id: name, name, tokens, getFlag: (s, k) => (s === "world" && k === "tutorial" ? sandbox : undefined) });
const PCS = new Set(["pc1"]);
const isPC = (t) => PCS.has(t.actorId);

// ---------- chat-kind.js ----------
test("machinePost: a made-up speaker, a system card or a module's message type is machine; people typing are not", () => {
  const author = { name: "Sable" };
  const world = { systemId: "wfrp4e", isName: (n) => ["Miri Starling", "Hooded man", "Otto"].includes(n) };
  assert.equal(machinePost({ speaker: { alias: "Today's Weather" }, content: "Rain." }, { name: "Gamemaster" }, world), true, "Simple Weather's card");
  assert.equal(machinePost({ speaker: { alias: "Sable" }, content: "lol" }, author, world), false, "typed as themselves");
  assert.equal(machinePost({ speaker: {}, content: "lol" }, author, world), false, "no alias");
  assert.equal(machinePost({ speaker: { alias: "Miri Starling", actor: "a1" } }, author, world), false, "typed as their character");
  assert.equal(machinePost({ speaker: { alias: "Hooded man", token: "t1" } }, { name: "Gamemaster" }, world), false, "the GM speaking as a token");
  assert.equal(machinePost({ speaker: { alias: "Otto" } }, { name: "Gamemaster" }, world), false, "an alias that is an actor's name");
  assert.equal(machinePost({ speaker: { alias: "Miri Starling", actor: "a1" }, flags: { wfrp4e: { testData: {} } } }, author, world), true, "a WFRP4e result card");
  assert.equal(machinePost({ speaker: { alias: "Sable" }, flags: { wfrp4e: {} } }, author, world), false, "an empty system flag is no card");
  assert.equal(machinePost({ speaker: { alias: "Sable" }, type: "base" }, author, world), false, "Foundry's plain message type");
  assert.equal(machinePost({ speaker: { alias: "Sable" }, type: "opposed" }, author, world), true, "a system message type");
  assert.equal(machinePost({ speaker: { alias: "Otto" }, content: "<p>Oops!</p>", flags: { "malus-narrator": { machine: true } } }, { name: "Gamemaster" }, world), true,
    "this module's own post under a token's name (fights by code)");
  assert.equal(machinePost({ speaker: { alias: "Miri Starling", actor: "a1" }, content: "<table><tr><td>T</td></tr></table> At their feet", flags: { "malus-narrator": { by: "code" } } }, author, world), true,
    "a scatter table rolled in the player's window, under their character's name (#173)");
  assert.equal(machinePost({ speaker: { alias: "Miri Starling", actor: "a1" }, content: "At their feet!", flags: { "malus-narrator": { by: "typed" } } }, author, world), false, "the same words typed");
  // the system's notice at every missed shot: no flag of the system's own, the shooter as its speaker (#186)
  const notice = { speaker: { alias: "Miri Starling", actor: "a1", token: "t1" }, content: "Test Failed: Automatically lose opposed tests", flags: { "dice-so-nice": { linkedTo: "m1" }, "malus-narrator": { by: "code" } } };
  assert.equal(machinePost(notice, author, world), true, "a player's missed shot");
  assert.equal(machinePost(notice, { name: "Gamemaster" }, world), true, "an NPC's");
  assert.equal(machinePost(null, author, world), false);
  assert.equal(machinePost({ speaker: { alias: "Today's Weather" } }, null, world), false, "no author: counted as typed");
});

// ---------- hand.js: who the players see ----------
test("visibleNPCs: only tokens the players can see and read the name of, never a player's token", () => {
  const s = scene("Inn", [
    tok("t1", "Hooded man"), tok("t2", " Innkeeper ", { displayName: HOVER }), tok("t3", "Rolf Brandt", { hidden: true }),
    tok("t4", "Guard", { displayName: OWNER }), tok("t5", "Thief", { displayName: NONE }), tok("t6", "Miri Starling", { actorId: "pc1" }),
    tok("t7", "  "), tok("t8", "Hooded man")]);
  assert.deepEqual(hand.visibleNPCs(s, isPC), [{ id: "t1", name: "Hooded man" }, { id: "t2", name: "Innkeeper" }, { id: "t8", name: "Hooded man" }]);
  assert.deepEqual(hand.visibleNPCs(null, isPC), []);
});

test("playersScene: the scene most players look at, else the active one; a GM's view doesn't count", () => {
  const a = scene("A", []), b = scene("B", []);
  const scenes = { get: (id) => ({ A: a, B: b })[id], active: a };
  const users = [{ active: true, isGM: false, viewedScene: "B" }, { active: true, isGM: false, viewedScene: "B" },
    { active: true, isGM: true, viewedScene: "A" }, { active: false, isGM: false, viewedScene: "A" }];
  assert.equal(hand.playersScene(users, scenes), b);
  assert.equal(hand.playersScene([], scenes), a);
  assert.equal(hand.playersScene([{ active: true, isGM: false, viewedScene: "gone" }], scenes), a);
});

test("tokenFor: the id the helper saw if it still has that name, else the one token of the name; two is none", () => {
  const s = scene("Inn", [tok("t1", "Hooded man"), tok("t2", "Innkeeper"), tok("t3", "Guard"), tok("t4", "Guard")]);
  assert.equal(hand.tokenFor(s, { who: "Hooded man", id: "t1" }, isPC)?.id, "t1");
  assert.equal(hand.tokenFor(s, { who: "hooded MAN" }, isPC)?.id, "t1", "any case");
  assert.equal(hand.tokenFor(s, { who: "Innkeeper", id: "t1" }, isPC)?.id, "t2", "the id now has another name: by name");
  assert.equal(hand.tokenFor(s, { who: "Guard", id: "t4" }, isPC)?.id, "t4", "two of the name, but the id says which");
  assert.equal(hand.tokenFor(s, { who: "Guard" }, isPC), null, "two of the name and no id");
  assert.equal(hand.tokenFor(s, { who: "Rolf" }, isPC), null);
});

// ---------- hand.js: the chores ----------
function env({ sc = scene("Inn", [tok("t1", "Hooded man"), tok("t2", "Rolf")]), macros = {}, soundscape } = {}) {
  const calls = [];
  const macro = (name) => (macros[name] ? { execute: async (scope) => { calls.push([name, scope.args]); return macros[name](scope.args); } } : null);
  return { e: { scene: sc, isPlayerToken: isPC, macro, soundscape }, calls };
}

test("a score chore runs the YouTube Music macro with by: hand, or the soundscape when there is no macro", async () => {
  let { e, calls } = env({ macros: { "YouTube Music": () => "layer 1: story music \"dread\" (the helper)" } });
  assert.match(await hand.runChore({ kind: "score", args: { cue: "dread" } }, e), /the helper/);
  assert.deepEqual(calls, [["YouTube Music", { action: "score", cue: "dread", by: "hand" }]]);
  await hand.runChore({ kind: "score", args: { foe: "goblins" } }, e);
  await hand.runChore({ kind: "score", args: { end: true } }, e);
  assert.deepEqual(calls.slice(1).map((c) => c[1]), [{ action: "score", foe: "goblins", by: "hand" }, { action: "score", end: true, by: "hand" }]);
  assert.equal(await hand.runChore({ kind: "score", args: {} }, e), "skipped: the chore names no music");
  assert.equal(calls.length, 3);

  const seen = [];
  ({ e } = env({ soundscape: { handle: async (m) => { seen.push(m); return "ok"; } } }));
  assert.equal(await hand.runChore({ kind: "score", args: { cue: "sorrow" } }, e), "ok");
  assert.deepEqual(seen, [{ op: "score", cue: "sorrow", by: "hand" }]);
  ({ e } = env());
  assert.equal(await hand.runChore({ kind: "score", args: { cue: "x" } }, e), "skipped: no YouTube Music macro and no soundscape in this window");
});

test("a meet chore runs Scene Maker meet on the token's id, in the chore's space; it skips what it can't be sure of", async () => {
  const { e, calls } = env({ macros: { "Scene Maker": (a) => `Hooded man is now ${a.name}` } });
  assert.equal(await hand.runChore({ kind: "meet", mode: "campaign", args: { who: "Hooded man", id: "t1", name: " Rolf " } }, e), "Hooded man is now Rolf");
  assert.deepEqual(calls, [["Scene Maker", { action: "meet", who: "t1", name: "Rolf", space: "campaign" }]]);
  assert.equal(await hand.runChore({ kind: "meet", mode: "campaign", args: { who: "Rolf", name: "Rolf" } }, e), `skipped: "Rolf" already shows that name`);
  assert.equal(await hand.runChore({ kind: "meet", mode: "campaign", args: { who: "Innkeeper", name: "Otto" } }, e), `skipped: no single readable NPC token "Innkeeper" on "Inn"`);
  assert.equal(await hand.runChore({ kind: "meet", mode: "tutorial", args: { who: "Hooded man", name: "Rolf" } }, e),
    "skipped: the players' map is not in this chore's space now", "a sandbox chore on a campaign map");
  assert.equal(calls.length, 1);

  const s = env({ sc: scene("Sandbox inn", [tok("t9", "Hooded man")], { sandbox: true }), macros: { "Scene Maker": () => "done" } });
  assert.equal(await hand.runChore({ kind: "meet", mode: "tutorial", args: { who: "Hooded man", name: "Rolf" } }, s.e), "done");
  assert.deepEqual(s.calls[0][1], { action: "meet", who: "t9", name: "Rolf", space: "sandbox" });
  assert.equal(await hand.runChore({ kind: "meet", mode: "campaign", args: { who: "Hooded man", name: "Rolf" } }, s.e),
    "skipped: the players' map is not in this chore's space now");

  const n = env();
  assert.equal(await hand.runChore({ kind: "meet", mode: "campaign", args: { who: "Hooded man", name: "Rolf" } }, n.e), "skipped: no Scene Maker macro");
  assert.equal(await hand.runChore({ kind: "meet", args: { who: "Hooded man", name: "Rolf" } }, { ...n.e, scene: null }),
    "skipped: the players' map is not in this chore's space now");
  assert.equal(await hand.runChore({ kind: "dance", args: {} }, n.e), `skipped: no such chore "dance"`);
});

// ---------- the gatekeeper's requests and "Table help" posts (issue #35, brief haiku-gatekeeper.md) ----------
const macroLog = () => {
  const calls = [];
  const answers = { score: (a) => (a.next ? "no score music is playing" : a.want ? `layer 1: "${a.want}" music, 9 tracks shuffled; now "Jig". The score is held` : a.hold === false ? "the score is back on" : "?"),
    next: () => "layer 1: Reel of the Dead", volume: (a) => `layer 1 volume ${a.value}`, stop: () => "stopped layer 1" };
  return { calls, macro: (n) => (n === "YouTube Music" ? { execute: async ({ args }) => { calls.push(args); return answers[args.action]?.(args) ?? "?"; } } : null) };
};
const actor = (name, sys = {}, money = []) => ({ name, system: { status: { wounds: { value: 9, max: 14 }, fortune: { value: 2 }, fate: { value: 3 }, ...sys } },
  items: money.map(([n, q]) => ({ type: "money", name: n, system: { quantity: { value: q } } })) });

test("helpCard: a small out-of-character line under the asker's name, escaped", () => {
  const c = hand.helpCard("Hover over it & press <T>.", "Dana");
  assert.match(c, /class="malus-help"/);
  assert.match(c, /Dana/);
  assert.match(c, /&amp; press &lt;T&gt;/);
});

test("a post chore posts the answer from Table help, flagged so nothing forwards it", async () => {
  const posted = [];
  const r = await hand.runChore({ kind: "post", mode: "tutorial", args: { text: "Press T.", to: "Dana" } }, { post: async (m) => posted.push(m) });
  assert.equal(r, "posted");
  assert.equal(posted[0].speaker.alias, "Table help");
  assert.deepEqual(posted[0].flags.world, { malusDM: true, kind: "help" });
  assert.equal((await hand.runChore({ kind: "post", args: { text: "" } }, { post: async () => {} })).startsWith("failed"), true);
});

test("a post chore with whisper ids goes to those logins alone (the roll desk's unasked roll, issue #54)", async () => {
  const posted = [];
  await hand.runChore({ kind: "post", mode: "tutorial", args: { text: "The DM didn't ask for that roll.", to: "Sable", whisper: ["uA"] } },
    { post: async (m) => posted.push(m) });
  assert.deepEqual(posted[0].whisper, ["uA"]);
  await hand.runChore({ kind: "post", mode: "tutorial", args: { text: "Press T.", to: "Dana" } }, { post: async (m) => posted.push(m) });
  assert.equal("whisper" in posted[1], false, "a post with no ids is for the whole table, as before");
});

test("music requests: next falls back to the plain skip, volume stays between 10 and 60, want, fit and stop", async () => {
  const posted = [];
  const run = async (request, arg = "", vol = 30) => {
    const m = macroLog();
    const env = { macro: m.macro, volume: () => vol, post: async (x) => posted.push(x), user: () => ({ id: "uD", isGM: true }), owner: () => true };
    const r = await hand.runChore({ kind: "request", mode: "tutorial", args: { request, arg, user_id: "uD", who: "Dana", owner: "login" } }, env);
    return { r, calls: m.calls };
  };
  let x = await run("music next");
  assert.deepEqual(x.calls.map((c) => c.action), ["score", "next"]);
  assert.match(x.r, /Skipped\. Now playing "Reel of the Dead"/);
  x = await run("music louder", "", 30);
  assert.deepEqual(x.calls[0], { action: "volume", value: 40, layer: 1 });
  x = await run("music louder", "", 55);
  assert.equal(x.calls[0].value, 60);
  x = await run("music louder", "", 100);
  assert.equal(x.calls.length, 0, "already louder than the helper may set it");
  assert.match(x.r, /60/);
  x = await run("music quieter", "", 100);
  assert.equal(x.calls[0].value, 60);
  x = await run("music quieter", "", 15);
  assert.equal(x.calls[0].value, 10);
  x = await run("music quieter", "", 10);
  assert.equal(x.calls.length, 0);
  x = await run("music want", "tavern");
  assert.deepEqual(x.calls[0], { action: "score", want: "tavern" });
  assert.match(x.r, /Jig/);
  x = await run("music fit");
  assert.deepEqual(x.calls[0], { action: "score", fit: true });
  x = await run("music stop");
  assert.deepEqual(x.calls[0], { action: "stop", layer: 1 });
  assert.ok(posted.length >= 8 && posted.every((p) => p.speaker.alias === "Table help"));
});

test("music from a login that isn't the table's own is refused here too; a failure posts nothing", async () => {
  const m = macroLog();
  const posted = [];
  const env = { macro: m.macro, volume: () => 30, post: async (x) => posted.push(x), user: () => ({ id: "uK", isGM: false }), owner: () => false };
  const r = await hand.runChore({ kind: "request", args: { request: "music next", user_id: "uK", who: "Kim", owner: "login" } }, env);
  assert.match(r, /^failed:/);
  assert.equal(m.calls.length, 0);
  assert.equal(posted.length, 0);
  const cfg = await hand.runChore({ kind: "request", args: { request: "music stop", user_id: "uK", who: "Kim", owner: "config" } }, env);
  assert.match(cfg, /stopped/i, "an owner by the config's id list");
  const none = await hand.runChore({ kind: "request", args: { request: "music stop", user_id: "uD", owner: "login" } },
    { ...env, macro: () => null, owner: () => true });
  assert.match(none, /^failed: no YouTube Music macro/);
  // who may ask comes with the chore (requests.json "who"): "owners" is checked whatever the request's name
  const odd = await hand.runChore({ kind: "request", args: { request: "sheet purse", may: "owners", user_id: "uK", owner: "login" } },
    { ...env, actorFor: () => actor("Ysolde", {}, []) });
  assert.match(odd, /^failed: only the table's own login may ask for "sheet purse"/);
  const own = await hand.runChore({ kind: "request", args: { request: "sheet purse", may: "own", user_id: "uK", owner: "" } },
    { ...env, actorFor: () => actor("Ysolde", {}, []) });
  assert.equal(own, "Ysolde carries no money.", "a player's own sheet needs no owner");
});

test("sheet requests read the asker's own character: purse, Wounds, Fortune and Fate", async () => {
  const posted = [];
  const a = actor("Brakka Stonefist", {}, [["Gold Crown", 2], ["Silver Shilling", 11], ["Brass Penny", 0]]);
  const env = { post: async (x) => posted.push(x), user: () => ({ id: "uD" }), actorFor: () => a };
  const ask = (request) => hand.runChore({ kind: "request", mode: "campaign", args: { request, user_id: "uD", who: "Dana" } }, env);
  assert.equal(await ask("sheet wounds"), "Brakka has 9 of 14 Wounds.");
  assert.equal(await ask("sheet fortune"), "Brakka has 2 Fortune and 3 Fate.");
  assert.equal(await ask("sheet purse"), "Brakka carries 2 Gold Crown, 11 Silver Shilling.");
  assert.match(await hand.runChore({ kind: "request", args: { request: "sheet purse", user_id: "uX" } }, { ...env, actorFor: () => null }), /^failed:/);
  assert.match(await hand.runChore({ kind: "request", args: { request: "sheet hp" } }, env), /^failed: no such request/);
});

test("users: who plays which PC, and the table's own logins (GM logins, the players of the PC played from the GM window)", () => {
  const gmPCActor = { id: "aB", name: "Brakka Stonefist" };
  const users = [{ id: "g", name: "Gamemaster", isGM: true, active: true }, { id: "uD", name: "Dana", isGM: false },
    { id: "uK", name: "Kim", isGM: false, active: true }];
  const career = (name, current) => ({ type: "career", name, system: { current: { value: current } } });
  const ysolde = { id: "aY", name: "Ysolde", system: { details: { species: { value: "High Elf" } } },
    items: [career("Student", false), career("Witch Hunter", true), { type: "trapping", name: "Rope" }, career("Spy", false)] };
  const pcs = { g: gmPCActor, uD: gmPCActor, uK: ysolde };
  const list = hand.userList(users, (u) => pcs[u.id] ?? null, (u) => u === users[1]);
  const none = { species: null, career: null };
  assert.deepEqual(list, [{ id: "g", name: "Gamemaster", pc: "Brakka Stonefist", owner: true, active: true, gm: true, ...none },
    { id: "uD", name: "Dana", pc: "Brakka Stonefist", owner: true, active: false, gm: false, ...none },
    { id: "uK", name: "Kim", pc: "Ysolde", owner: false, active: true, gm: false, species: "High Elf", career: "Witch Hunter" }]);
  // in the sandbox the sheet is the copy's (or the character a guided tutorial's player picked)
  const copy = { name: "Otto", system: { details: { species: { value: "Dwarf" } } }, items: [career("Carter", false)] };
  const [, , kim] = hand.userList(users, (u) => pcs[u.id] ?? null, () => false, (u) => (u.id === "uK" ? copy : null));
  assert.deepEqual([kim.pc, kim.species, kim.career], ["Ysolde", "Dwarf", "Carter"]);
});

// ---------- asking the bridge for chores (#35 PC step, 2026-11-22: a background window's timers ran late) ----------
test("pollDelay: after a held request hand.js asks again at once; an older bridge, a run going or no bridge: later", () => {
  assert.equal(hand.CHORE_WAIT, 25, "the bridge holds the request up to 25 s (table_hand.CHORE_WAIT_MAX)");
  assert.equal(hand.pollDelay({ n: 1, waited: true, ms: 300 }), 0, "a chore came: the next one may already wait");
  assert.equal(hand.pollDelay({ n: 0, waited: true, ms: 25000 }), 0, "the wait ran out: ask again");
  assert.equal(hand.pollDelay({ n: 0, waited: true, ms: 40 }), 2000, "held nothing and answered at once: never a hot loop");
  assert.equal(hand.pollDelay({ n: 0, ms: 30 }), 2000, "a bridge that doesn't hold requests: every 2 s, as before");
  assert.equal(hand.pollDelay({ n: 2, ms: 30 }), 0, "chores from it: ask again at once");
  assert.equal(hand.pollDelay({ busy: true }), 2000, "a run already going");
  assert.equal(hand.pollDelay({ error: "TypeError" }), 5000, "the bridge isn't running");
  assert.equal(hand.pollDelay(null), 5000, "not the table's window");
});
