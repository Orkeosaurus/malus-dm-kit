// What a line typed in Foundry's chat is (issue #25 Build 2, brief project-files/briefs/dm-in-chat.md, "Build 2: players
// type in chat"): a plain line is the character speaking or acting, /me an action, (brackets) and /ooc table talk,
// /begin and /new the panel's buttons; anything else is left to Foundry and the other commands. And the line the DM
// gets for a character's line. The module: dm-kit/voice/foundry-module/malus-narrator/chat-route.js.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const R = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/chat-route.js")).href);

const PC = { pc: "Gundrik Gimlisnev" };

test("a plain line from a login that plays a character is that character speaking or acting", () => {
  assert.deepEqual(R.route("  I knock on the door.  ", PC), { kind: "say", text: "I knock on the door." });
  assert.deepEqual(R.route("\"Papers? What papers?\"\nI step back.", PC), { kind: "say", text: "\"Papers? What papers?\"\nI step back." });
});

test("/me and /emote are an action, told with the character's first name", () => {
  assert.deepEqual(R.route("/me knocks on the door", PC), { kind: "act", text: "knocks on the door" });
  assert.deepEqual(R.route("/emote spits", PC), { kind: "act", text: "spits" });
  assert.deepEqual(R.route("/em shrugs", PC), { kind: "act", text: "shrugs" });
  assert.deepEqual(R.route("/ic \"Stand aside.\"", PC), { kind: "say", text: "\"Stand aside.\"" });
  assert.equal(R.route("/me", PC), null);
  assert.equal(R.route("/meow", PC), null);                     // another command, not /me
});

test("a line wholly in brackets is table talk; one that only starts with a bracket is not", () => {
  assert.deepEqual(R.route("(brb, coffee)", PC), { kind: "ooc", text: "brb, coffee" });
  assert.deepEqual(R.route("((is Dodge an action?))", PC), { kind: "ooc", text: "is Dodge an action?" });
  assert.deepEqual(R.route("(I think) we should go", PC), { kind: "say", text: "(I think) we should go" });
  assert.deepEqual(R.route("(one) and (two)", PC), { kind: "say", text: "(one) and (two)" });
});

test("/begin and /new are the panel's buttons, for anyone", () => {
  assert.deepEqual(R.route("/begin", PC), { kind: "begin" });
  assert.deepEqual(R.route("/New", {}), { kind: "new" });
  assert.equal(R.route("/beginner", PC), null);
});

test("Foundry and the other commands keep the rest: /ooc, /w, /roll, /rules, /look, empty lines", () => {
  for (const s of ["/ooc is Dodge an action?", "/w gm I palm the coin", "/whisper Sable hi", "/r 1d10", "/roll 2d6",
    "/rules how far can I run", "/look", "/map", "/bug the door", "/ready back", "", "   "]) assert.equal(R.route(s, PC), null, s);
});

test("a login with no character in play: a plain line and /me stay Foundry's (table talk, as before)", () => {
  assert.equal(R.route("lol", {}), null);
  assert.equal(R.route("/me waves", { pc: "" }), null);
  assert.deepEqual(R.route("(brb)", {}), { kind: "ooc", text: "brb" });   // brackets mean table talk for everyone
});

test("the DM's line names the character and the player, the action, and a language other than the common tongue", () => {
  assert.equal(R.asLine({ who: "Gundrik Gimlisnev (Tutorial)", player: "Dustin (Player)", text: "I knock." }),
    "[As Gundrik Gimlisnev, played by Dustin (Player)] I knock.");
  assert.equal(R.asLine({ who: "Gundrik Gimlisnev", player: "Gamemaster", gm: true, text: "I knock." }),
    "[As Gundrik Gimlisnev] I knock.");
  assert.equal(R.asLine({ who: "Miri Starling", player: "Sable", text: "vaults the fence", act: true }),
    "[As Miri Starling, played by Sable] Miri vaults the fence");
  assert.equal(R.asLine({ who: "Gundrik Gimlisnev", player: "Dustin (Player)", text: "Grobi!", language: "Khazalid" }),
    "[As Gundrik Gimlisnev, played by Dustin (Player), in Khazalid] Grobi!");
  assert.equal(R.asLine({ who: "Miri Starling", player: "Sable", text: "climbs.", act: true }), "[As Miri Starling, played by Sable] Miri climbs.");
});
