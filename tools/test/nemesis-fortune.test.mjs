// Nemesis traits #98 Build 2: a leader's Fortune (nemesis-engine.js the rules, nemesis.js the "> Do: luck" line) on a
// small Foundry. The system's own reroll and addSL are stand-ins here: the PC step proves them.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import * as E from "../../dm-kit/voice/foundry-module/malus-narrator/nemesis-engine.js";
import * as N from "../../dm-kit/voice/foundry-module/malus-narrator/nemesis.js";

const leader = (o = {}) => ({ id: "n1", name: "Grukk", aliases: ["Red Fang boyz"], card: "grukk", actor: "", status: "alive", luck: 2,
  traits: { cunning: [{ name: "Sly" }], brutality: [{ name: "Raider" }], ambition: [{ name: "Waaagh!" }] }, ...o });

test("Fortune is his Luck a session: spent, refused at none, full again in a new session", () => {
  const r = leader();
  assert.equal(E.fortuneLeft(r, "s1"), 2);
  assert.deepEqual(E.spendFortune(r, "s1", "reroll"), { left: 1 });
  assert.deepEqual(E.spendFortune(r, "s1", "sl"), { left: 0 });
  assert.match(E.spendFortune(r, "s1", "act").error, /no Fortune left this session \(Luck 2\)/);
  assert.equal(E.fortuneLeft(r, "s2"), 2);                       // a new session: nothing to reset
  E.spendFortune(r, "s2", "act");
  E.unspendFortune(r, "s2");
  assert.equal(E.fortuneLeft(r, "s2"), 2);
  assert.equal(E.fortuneLeft(leader({ status: "dead" }), "s1"), 0);
  assert.match(E.spendFortune(r, "s2", "fly").error, /reroll, sl or act/);
  assert.match(E.turnLine(leader({ spent: { session: "s1", n: 1 } }), "s1"), /Luck 2: Fortune left this session 1 of 2/);
  assert.equal(E.turnLine(leader({ luck: 0 }), "s1").endsWith("Luck 0."), true);
});

test("which Test may take a spend", () => {
  assert.match(E.spendRefusal("reroll", null), /no roll of his in the chat/);
  assert.match(E.spendRefusal("reroll", { failed: false }), /for a failed Test/);
  assert.equal(E.spendRefusal("sl", { failed: false }), "");
  assert.equal(E.spendRefusal("reroll", { failed: true }), "");
  assert.match(E.spendRefusal("reroll", { failed: true, usedReroll: true }), /rerolled with Fortune already/);
  assert.match(E.spendRefusal("sl", { usedSL: true }), /\+1 SL from Fortune already/);
  assert.match(E.spendRefusal("sl", { landed: true }), /has landed: the dice stand/);
  assert.equal(E.spendRefusal("act", null), "");
});

test("the session's first line names who holds Fortune; the held hit's line starts with the bridge's mark", () => {
  assert.equal(E.fortuneNames([leader(), leader({ id: "n2", name: "Snik", luck: 0 }), leader({ id: "n3", name: "Old Boss", status: "dead" })], "s1"), "Nemeses' Fortune this session: Grukk 2.");
  assert.equal(E.fortuneNames([leader({ luck: 0 })], "s1"), "");
  const line = E.holdLine(leader(), "s1", { attacker: "Miri", token: "Scarred Orc", damage: 9, loc: "head", crit: true, defRoll: 81, defTarget: 45, defSL: -4, atkSL: 2, defFailed: true });
  const mark = /^HOLD_MARK = "([^"]+)"/m.exec(fs.readFileSync(new URL("../../dm-kit/panel/nemeses.py", import.meta.url), "utf8"))[1];
  assert.ok(line.startsWith(mark), "nemeses.py HOLD_MARK and holdLine have drifted apart");
  assert.match(line, /Miri's hit on Scarred Orc \(9 damage to the head, a Critical\) has NOT landed yet/);
  assert.match(E.holdLine(leader(), "s1", { attacker: "Miri", token: "Scarred Orc", damage: 3, ablaze: 3, weapon: "Incendiary", loc: "head", crit: false, defRoll: 81, defTarget: 45, defSL: -4, atkSL: 2, defFailed: true }),
    /Miri's hit on Scarred Orc \(3 Ablaze from the Incendiary, which does no damage of its own\) has NOT landed yet/, "an Incendiary's hit (#121)");
  const fire = { attacker: "Miri", token: "Orc", damage: 3, ablaze: 3, weapon: "Incendiary", loc: "Head", defRoll: 60, defTarget: 45, defSL: -1, atkSL: 2, atkTarget: 50, defFailed: true };
  assert.match(E.holdLine(leader(), "s1", fire), /"> Do: luck Grukk, sl" \(not enough to turn this hit aside\) spends/, "+1 SL takes nothing off an Ablaze");
  assert.match(E.holdLine(leader(), "s1", { ...fire, atkSL: 0, atkTarget: 40, crit: true }), /own, and a Critical to the head\) has NOT.*"> Do: luck Grukk, sl" spends/);
  assert.match(line, /lost his defence \(81 against 45, -4 SL; the attack \+2 SL\) and has 2 Fortune left/);
  assert.match(line, /"> Do: luck Grukk, reroll" or "> Do: luck Grukk, sl"/);
  assert.match(E.holdLine(leader(), "s1", { attacker: "Miri", token: "Orc", damage: 3, loc: "body", defRoll: 30, defTarget: 45, defSL: 1, atkSL: 4, defFailed: false }), /reroll" \(not open: his defence did not fail\)/);
});

// ---------- the line on a small Foundry ----------
function world({ luck = 2, session = "s1", tests = [], fight = true, card = "grukk" } = {}) {
  const flags = { dmHelperNemeses: [leader({ luck })] };
  const journal = { name: "DM Helper", getFlag: (_s, k) => flags[k], update: async (u) => { for (const [k, v] of Object.entries(u)) flags[k.replace("flags.world.", "")] = v; } };
  const td = { id: "t1", name: "Scarred Orc", actorLink: false, actor: { name: "Orc" }, flags: { world: { malusLook: { card } } } };
  const plain = { id: "t2", name: "Orc", actorLink: false, actor: { name: "Orc" }, flags: {} };
  const scene = { id: "sc1", name: "The Camp", tokens: [td, plain], getFlag: () => undefined };
  td.parent = plain.parent = scene;
  const chat = [], calls = [];
  const mk = (o, i) => {
    const t = { failed: o.failed, result: { outcome: o.failed ? "failure" : "success" }, context: { speaker: { token: o.token ?? "t1", scene: "sc1" }, ...(o.context ?? {}) },
      reroll: async () => { if (o.throws) throw new Error("no such thing"); calls.push(["reroll", i]); }, addSL: async (n) => { calls.push(["addSL", i, n]); } };
    return { id: `m${i}`, type: o.type ?? "test", system: { test: t }, speaker: { token: o.token ?? "t1", scene: "sc1" } };
  };
  globalThis.game = {
    journal: { getName: (n) => (n === "DM Helper" ? journal : null) },
    settings: { get: () => ({ id: session }) },
    messages: { contents: tests.map(mk) },
    combats: { find: (fn) => (fight ? [{ started: true, scene: { id: "sc1" }, combatants: [{ tokenId: "t1" }] }].find(fn) : undefined) },
    macros: { getName: () => ({ execute: async (a) => { calls.push(["helper", a.args.action, a.args.op]); } }) },
    scenes: { active: scene },
  };
  globalThis.foundry = { utils: { deepClone: (x) => structuredClone(x) } };
  globalThis.ChatMessage = { create: async (d) => { chat.push(d); } };
  const held = { taken: [], passed: [] };
  const fightApi = (st) => ({ luckFor: () => st, luckTaken: (h) => held.taken.push(h), luckPass: (h) => held.passed.push(h) });
  return { scene, td, flags, chat, calls, held, fightApi, rec: () => flags.dmHelperNemeses[0] };
}

test("luck reroll: his latest failed Test goes again by the system's own reroll, one Fortune fewer, one open chat line", async () => {
  const w = world({ tests: [{ failed: false }, { failed: true, token: "t2" }, { failed: true }, { failed: true, token: "t2" }] });
  const out = await N.luck(w.scene, "Grukk", "reroll", { fight: w.fightApi(null) });
  assert.match(out, /^ok: Grukk spent Fortune \(a reroll\) on his latest Test; 1 left this session/);
  assert.deepEqual(w.calls[0], ["reroll", 2]);                          // his own latest, not the plain Orc's after it
  assert.deepEqual(w.rec().spent, { session: "s1", n: 1 });
  assert.equal(w.chat.length, 1);
  assert.match(w.chat[0].content, /Scarred Orc spends a Fortune point: a reroll\./);   // the name his token shows, never his own
  assert.doesNotMatch(w.chat[0].content, /Grukk|Sly|Raider/);
  assert.equal(w.chat[0].whisper, undefined);
  assert.deepEqual(w.calls.at(-1), ["helper", "nemesis", "list"]);      // the bridge's copy hears
  assert.equal(game.messages.contents[2].system.test.context.fortuneUsedReroll, true);
});

test("luck sl adds +1 SL; by the token's shown name too; a held hit is taken before the dice go again", async () => {
  const w = world({ tests: [{ failed: true }] });
  const out = await N.luck(w.scene, "Scarred Orc", "sl", { fight: w.fightApi({ hid: "h1", landed: false, held: true }) });
  assert.match(out, /^ok: Grukk spent Fortune \(\+1 SL\)/);
  assert.deepEqual(w.calls[0], ["addSL", 0, 1]);
  assert.deepEqual(w.held.taken, ["h1"]);
});

test("refusals spend nothing: none left, a success rerolled, a landed hit, no roll, a stranger, a plain Orc", async () => {
  let w = world({ luck: 0, tests: [{ failed: true }] });
  assert.match(await N.luck(w.scene, "Grukk", "reroll", { fight: w.fightApi(null) }), /^refused: Grukk has no Fortune left this session \(Luck 0\)/);
  w = world({ tests: [{ failed: false }] });
  assert.match(await N.luck(w.scene, "Grukk", "reroll", { fight: w.fightApi(null) }), /^refused: a Fortune reroll is for a failed Test/);
  assert.match(await N.luck(w.scene, "Grukk", "sl", { fight: w.fightApi({ hid: "h1", landed: true, held: false }) }), /^refused: that hit has landed: the dice stand; nothing was spent/);
  assert.equal(w.rec().spent, undefined);
  assert.equal(w.chat.length, 0);
  w = world({ tests: [] });
  assert.match(await N.luck(w.scene, "Grukk", "sl", { fight: w.fightApi(null) }), /^refused: there is no roll of his in the chat/);
  assert.match(await N.luck(w.scene, "Nobody", "sl", { fight: w.fightApi(null) }), /^refused: no nemesis "Nobody" here/);
  assert.match(await N.luck(w.scene, "Orc", "sl", { fight: w.fightApi(null) }), /^refused: no nemesis "Orc" here/);   // a plain Orc of the same sheet
  assert.match(await N.luck(w.scene, "Grukk", "fly", { fight: w.fightApi(null) }), /^failed: luck is/);
});

test("a spend the system cannot carry out comes back, and the held hit lands as rolled", async () => {
  const w = world({ tests: [{ failed: true, throws: true }] });
  const out = await N.luck(w.scene, "Grukk", "reroll", { fight: w.fightApi({ hid: "h1", landed: false, held: true }) });
  assert.match(out, /^failed: the system could not reroll that Test \(no such thing\); nothing was spent/);
  assert.equal(E.fortuneLeft(w.rec(), "s1"), 2);
  assert.deepEqual(w.held.passed, ["h1"]);
  assert.equal(w.chat.length, 0);
});

test("luck act: only in a fight he is in; counted, said in the open", async () => {
  let w = world({ fight: false });
  assert.match(await N.luck(w.scene, "Grukk", "act", {}), /^refused: "act" is for the start of a Round of a fight Grukk is in/);
  w = world({});
  assert.match(await N.luck(w.scene, "Grukk", "act", {}), /^ok: Grukk spent Fortune to choose when he acts this Round \(Core p\. 171\); 1 left this session\. Give him his turn with "> Combat: turn Scarred Orc"/);
  assert.match(w.chat[0].content, /Scarred Orc spends a Fortune point: he chooses when he acts this Round\./);
});

test("fortuneFor: the leader behind a token, with what is left; a plain Orc is nobody", () => {
  const w = world({});
  w.flags.dmHelperNemeses[0].spent = { session: "s1", n: 1 };
  const f = N.fortuneFor(w.td);
  assert.equal(f.name, "Grukk");
  assert.equal(f.left, 1);
  assert.equal(N.fortuneFor(w.scene.tokens[1]), null);
  assert.equal(N.fortuneNames("campaign"), "Nemeses' Fortune this session: Grukk 2.");   // a new session's count
});
