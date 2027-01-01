// Tests for slow mail through the DM Helper itself (issue #183; brief project-files/briefs/slow-mail.md): dm-helper.js runs as
// an async function on a small Foundry mock, with the real mail.js, a stand-in for the travel maps and a bridge that keeps
// papers as handouts.py does. Nothing reaches Foundry; the real check is the PC step.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const CODE = readFileSync(path.join(ROOT, "dm-kit/foundry/dm-helper.js"), "utf8");
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
const DAY = 86400, HOUR = 3600;
globalThis.DMHelperUpkeep ??= {};
globalThis.MalusLights ??= {};
(await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/mail.js")).href)).initMail();
const { macroResult } = await import(pathToFileURL(path.join(ROOT, "dm-kit/voice/foundry-module/malus-narrator/do.js")).href);

// one table: both spaces' journals, the clock, the maps (a world of straight miles), the bridge's papers
function table({ active = "campaign" } = {}) {
  const PLACES = { Altdorf: [0, 0], Weissbruck: [90, 0], Bogenhafen: [0, 50] };
  const spots = { Miri: [90, 0], Gundrik: [90, 0] };
  const papers = {
    campaign: { "letter-miri-1": { title: "Letter to Otto", text: "Come at once.\n\nnothing changed here. M.", by: "Miri", holder: "Miri", gone: null, prepared: false },
      "otto-answer": { title: "An answer", text: "I cannot.", by: null, holder: null, gone: null, prepared: true } },
    tutorial: { "letter-miri-1": { title: "Another table's", text: "x", by: "Miri", holder: "Miri", gone: null, prepared: false } },
  };
  const foundry = { utils: { deepClone: (v) => (v === undefined ? undefined : structuredClone(v)) } };
  const journalOf = (name) => {
    const flags = {};
    return { name, flags, pages: [], getFlag: (s, k) => foundry.utils.deepClone(flags[k]), setFlag: async (s, k, v) => { flags[k] = foundry.utils.deepClone(v); },
      update: async (u) => { for (const [k, v] of Object.entries(u)) flags[k.replace(/^flags\.world\./, "")] = foundry.utils.deepClone(v); } };
  };
  const journals = { "DM Helper": journalOf("DM Helper"), "DM Helper (Sandbox)": journalOf("DM Helper (Sandbox)") };
  const posts = [], chats = [], notices = [], handed = [];           // handed: the paper journals, as handouts.js flags them
  const time = { worldTime: 10 * DAY + 8 * HOUR, advance: async (s) => { time.worldTime += s; } };
  const scene = { name: "The map", getFlag: (s, k) => (k === "tutorial" ? w.active === "sandbox" : undefined) };
  const game = { user: { isGM: true }, time, scenes: { active: scene, filter: () => [], get: () => null, find: () => null },
    journal: { getName: (n) => journals[n] ?? null, find: (fn) => handed.map((f) => ({ getFlag: () => f })).find(fn) ?? null }, actors: Object.assign([], { contents: [] }), users: [], combats: [],
    tables: { getName: () => null }, packs: { get: () => null }, settings: { get: () => null } };
  const fetch = async (url, opts) => {
    const body = opts?.body ? JSON.parse(opts.body) : null;
    const answer = (r) => ({ ok: true, json: async () => r });
    if (!String(url).endsWith("/handout-mail")) return answer({ ok: true });
    posts.push(body);
    if (w.bridgeDown) throw new Error("down");
    const p = papers[body.mode][body.id];
    if (!p) return answer({ ok: false, why: `there is no paper "${body.id}"` });
    if (body.op === "sent" && !p.prepared && !p.gone) Object.assign(p, { holder: null, gone: `sent to ${body.to} in ${body.at}` });
    return answer({ ok: true, ...p, ...(body.op === "opened" ? { broken: p.prepared } : {}) });
  };
  globalThis.MalusTravel = { party: () => Object.keys(spots).map((n) => ({ name: `${n} Somebody` })), loadChain: async () => ({ maps: [], mpp: 1 }),
    geo: { milesBetween: (m, mpp, a, b) => ({ miles: Math.hypot(a[0] - b[0], a[1] - b[1]) }) },
    resolvePoint: async (space, at) => (PLACES[at] ? { name: at, w: PLACES[at] } : { error: `no place called "${at}" is pinned or printed on the travel maps` }),
    whereIs: async (space, who) => { const s = spots[who === "party" ? "Miri" : who]; return s ? { w: s, name: Object.keys(PLACES).find((k) => PLACES[k].join() === s.join()) ?? null, words: "on the road" } : null; } };
  const chat = { create: async (d) => { chats.push(d); } };
  const w = { active, handed, journals, papers, posts, chats, notices, spots, time, bridgeDown: false,
    run: (args) => new AsyncFunction("args", "scope", "game", "foundry", "fetch", "JournalEntry", "ui", "CONFIG", "Hooks", "ChatMessage", CODE)(
      args, {}, game, foundry, fetch, { create: async (d) => { notices.push(d); return journals["DM Helper"]; } },
      { notifications: { info: (t) => notices.push(t), warn: (t) => notices.push(t) } }, {}, { on() {}, once() {} }, chat),
    mail: (o) => w.run({ action: "mail", ...o }), pass: (days) => w.run({ action: "pass", days }) };
  return w;
}
const SEND = { op: "send", paper: "letter-miri-1", to: "Otto Weiss", at: "Altdorf", by: "post" };

test("a player's letter: sent, passed, and its words come to the DM on the day", async () => {
  const w = table();
  const out = await w.mail(SEND);
  assert.match(out, /^Sent: m1 "Letter to Otto", Miri to Otto Weiss in Altdorf, by the post: 3 days \(90 miles, .*36 miles a day\)\. It arrives on /);
  assert.equal(w.papers.campaign["letter-miri-1"].gone, "sent to Otto Weiss in Altdorf", "it has left the PC's hands");
  assert.doesNotMatch(await w.pass(2), /Mail/);
  const came = await w.pass(3);
  assert.match(came, /Mail \(the DM's alone\): m1 "Letter to Otto" from Miri reaches Otto Weiss in Altdorf on /);
  assert.match(came, /the player's own.*"Come at once\. \/ nothing changed here\. M\."/);
  assert.match(came, /> Do: DM Helper mail \{"op":"answer","id":"m1","paper":"<id>"\}/);
  assert.doesNotMatch(await w.pass(5), /Mail/, "once");
});

test("the answer comes back days later with a broken seal, and the DM hands it over", async () => {
  const w = table();
  await w.mail(SEND);
  assert.match(await w.mail({ op: "answer", id: "m1", paper: "otto-answer" }), /^Refused: m1 has not reached Otto Weiss/);
  await w.pass(3);
  assert.match(await w.mail({ op: "answer", id: "m1", paper: "otto-answer" }), /^Sent: m2 "An answer", Otto Weiss to Miri in Weissbruck, by the post: 3 days/);
  assert.equal(w.papers.campaign["otto-answer"].holder, null, "no PC holds it while it travels");
  assert.match(await w.mail({ op: "opened", id: "m2", by: "a spy", why: "paid to", changed: "the day" }), /^m2 "An answer" was opened by a spy \(paid to\); changed: the day\. The paper will show a broken seal\. Change its words in handouts\/otto-answer\.json/);
  const came = await w.pass(3);
  assert.match(came, /m2 "An answer" from Otto Weiss for Miri reaches Weissbruck .*When it is put in their hand: > Handout for Miri: otto-answer\. It was opened by a spy .*: its seal is broken/);
  assert.doesNotMatch(came, /I cannot/, "the DM wrote it, and hands it over themselves");
});

test("the party has moved on: it waits, and the DM hears when they are there again", async () => {
  const w = table();
  await w.mail({ ...SEND, paper: "otto-answer", to: "Miri", at: "Weissbruck", from: "Altdorf", sender: "Otto Weiss" });
  w.spots.Miri = [0, 50];
  assert.match(await w.pass(4), /m1 .* for Miri reaches Weissbruck .*they are not there: it waits for them in Weissbruck/);
  assert.match(await w.mail({ op: "list" }), /waiting there for Miri since/);
  assert.doesNotMatch(await w.pass(4), /Mail/);
  w.spots.Miri = [90, 1];
  assert.match(await w.pass(1), /m1 .* has waited in Weissbruck for Miri since .*they are there now\. When it is put in their hand: > Handout for Miri: otto-answer/);
});

test("late and lost reach nobody but the DM", async () => {
  const w = table();
  await w.mail(SEND);
  const held = JSON.stringify(w.papers);
  assert.match(await w.mail({ op: "late", id: "m1", days: 2, why: "a flood" }), /^m1 .*comes 2 days late \(a flood\): now on/);
  assert.doesNotMatch(await w.pass(4), /Mail/);
  assert.match(await w.mail({ op: "lost", id: "m1", why: "robbed" }), /^m1 .*is lost \(robbed\)/);
  assert.doesNotMatch(await w.pass(40), /Mail/);
  assert.match(await w.mail({ op: "list" }), /LOST \(robbed\).*2 days late \(a flood\)/);
  assert.equal(JSON.stringify(w.papers), held, "the player's paper says nothing of it");
  assert.deepEqual([w.chats, w.notices], [[], []], "no chat line, no notice, no journal");
});

test("the campaign and the sandbox each have their own mail", async () => {
  const w = table();
  await w.mail(SEND);
  assert.match(await w.mail({ ...SEND, space: "sandbox" }), /^Refused: the world clock is the campaign's right now/);
  w.active = "sandbox";
  assert.match(await w.mail({ op: "list", space: "sandbox" }), /No letter is on the way/);
  assert.match(await w.mail({ ...SEND, space: "sandbox" }), /^Sent: m1 "Another table's"/);
  assert.equal(w.papers.tutorial["letter-miri-1"].gone, "sent to Otto Weiss in Altdorf");
  assert.deepEqual([w.journals["DM Helper"].flags.dmHelperMail.list.length, w.journals["DM Helper (Sandbox)"].flags.dmHelperMail.list.length], [1, 1]);
  assert.match(await w.run({ action: "pass", days: 9, space: "sandbox" }), /Another table's/);
  assert.equal(w.journals["DM Helper"].flags.dmHelperMail.list[0].state, "way", "the campaign's own clock did not move");
});

test("what a send refuses, with nothing changed", async () => {
  const w = table();
  const no = async (o, re) => { const out = await w.mail({ ...SEND, ...o }); assert.match(out, /^Refused: /); assert.match(out, re); assert.match(out, /Nothing was changed\.$/); };
  await no({ paper: "nope" }, /no paper "nope"/);
  await no({ at: "Marienburg" }, /no place called "Marienburg"/);
  await no({ by: "pigeon" }, /by is the way it goes/);
  await no({ to: "Gundrik" }, /PCs pass papers to each other/);
  await no({ paper: "otto-answer", to: "Miri" }, /who writes it/);
  await no({ paper: "otto-answer", to: "Miri", sender: "Otto" }, /where does Otto send it from/);
  await no({ paper: "letter-miri-1", to: "Miri", sender: "Otto", from: "Altdorf" }, /the party has "Letter to Otto" already/);
  Object.assign(w.papers.campaign["letter-miri-1"], { by: "Gundrik", holder: "Gundrik" });
  w.spots.Gundrik = null;
  await no({}, /where Gundrik is is not set/);
  w.bridgeDown = true;
  await no({}, /did not answer/);
  assert.equal(w.journals["DM Helper"].flags.dmHelperMail, undefined);
  assert.match(await table().mail({ ...SEND, to: "Gundrik Weiss" }), /^Sent: .* to Gundrik Weiss in Altdorf/, "a namesake is no PC");
});

test("a place the maps do not have takes the DM's miles or days; a road through other towns is longer", async () => {
  const w = table();
  assert.match(await w.mail({ ...SEND, at: "Marienburg", days: 9, why: "down the river" }), /in Marienburg, by the post: 9 days \(down the river\)/);
  const v = table();
  assert.match(await v.mail({ ...SEND, via: ["Bogenhafen"] }), /153 miles/);
  const m = table();
  assert.match(await m.mail({ ...SEND, at: "Marienburg", miles: 200 }), /6 days \(200 miles/);
});

test("a hand on the calendar brings the letters too", async () => {
  const w = table();
  await w.mail(SEND);
  w.journals["DM Helper"].flags.dmHelperTime = { lastDay: 10 };
  w.time.worldTime += 4 * DAY;
  assert.match(await w.run({ action: "tick" }), /reaches Otto Weiss in Altdorf/);
  assert.match(await w.mail({ op: "clear" }), /^Cleared 1 letter/);
});

test("the calendar moved back loses no letter that came the same moment", async () => {
  const w = table();
  await w.mail({ ...SEND, paper: "otto-answer", to: "Miri", at: "Weissbruck", from: "Altdorf", sender: "Otto Weiss" });
  w.spots.Miri = [0, 50];
  await w.pass(4);
  w.spots.Miri = [90, 0];
  w.journals["DM Helper"].flags.dmHelperTime = { lastDay: 14 };
  w.time.worldTime -= DAY;
  const out = await w.run({ action: "tick" });
  assert.match(out, /^Time moved back to /);
  assert.match(out, /has waited in Weissbruck for Miri/);
});

test("a letter handed over before code said it came is not told of again, in its own space alone", async () => {
  const to = { ...SEND, paper: "otto-answer", to: "Miri", at: "Weissbruck", from: "Altdorf", sender: "Otto Weiss" };
  const w = table();
  await w.mail(to);
  w.handed.push({ id: "otto-answer" });
  assert.match(await w.mail({ op: "list" }), /No letter is on the way/);
  assert.doesNotMatch(await w.pass(4), /Mail/);
  for (const other of [{ id: "sandbox-otto-answer" }, { id: "otto-answer", gone: "burned" }]) {
    const v = table();
    await v.mail(to);
    v.handed.push(other);
    assert.match(await v.pass(4), /reaches Weissbruck/);
  }
});

test("a letter another PC sends leaves from where that PC is", async () => {
  const w = table();
  w.papers.campaign["letter-miri-1"].holder = "Gundrik";
  w.spots.Gundrik = [0, 50];
  const out = await w.mail(SEND);
  assert.match(out, /Miri to Otto Weiss .*\(50 miles/);
  assert.match(out, /the paper has left Gundrik's hands/);
});

test("where the PC is is not known: the DM is told so", async () => {
  const w = table();
  await w.mail({ ...SEND, paper: "otto-answer", to: "Miri", at: "The old lodge", miles: 20, from: "Altdorf", sender: "Otto Weiss" });
  assert.match(await w.pass(4), /reaches The old lodge .*Code does not know whether they are there/);
});

test("a player's letter changed on the way: the reader has it changed, the writer's paper stays", async () => {
  const w = table();
  await w.mail(SEND);
  await w.mail({ op: "opened", id: "m1", by: "a spy", why: "paid to", changed: "the day" });
  const came = await w.pass(4);
  assert.match(came, /"Come at once/);
  assert.match(came, /Otto Weiss reads it as changed: play that, and leave the paper as it was written/);
});

test("two mail actions at once lose no letter", async () => {
  const w = table();
  await Promise.all([w.mail(SEND), w.mail({ ...SEND, paper: "otto-answer", to: "Miri", at: "Weissbruck", from: "Altdorf", sender: "Otto Weiss" })]);
  assert.equal(w.journals["DM Helper"].flags.dmHelperMail.list.length, 2);
});

test("a Do line tells the DM the day it comes, and a title with odd words is no failure", () => {
  assert.match(macroResult('Sent: m1 "What she needs", Miri to Otto: 3 days', "mail", "send"), /^ok: Sent: m1/);
  assert.match(macroResult("Refused: there is no paper. Nothing was changed.", "mail", "send"), /^failed: Refused/);
});
