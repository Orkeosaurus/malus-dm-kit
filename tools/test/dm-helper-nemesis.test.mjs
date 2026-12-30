// Tests for nemesis traits for Orc and Goblin leaders (issue #98 Build 1; brief project-files/briefs/nemesis-traits.md):
// the rules (malus-narrator/nemesis-engine.js), the DM Helper's `nemesis` action (nemesis.js) and the helper's own hooks
// (offstage add with nemesis:, a tied clock's step, pass, status, table). dm-helper.js is a macro body: it runs here as
// an async function on a small Foundry mock (one journal, the world clock, three trait tables that share their result
// ids as the world's do, set dice) and a fake bridge at fetch. ChatMessage.create throws: nothing may reach chat.
// Run anywhere with Node 18+:  node --test tools/test/   The real check is dm-kit/build-test/nemesis/ in the PC step.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import * as E from "../../dm-kit/voice/foundry-module/malus-narrator/nemesis-engine.js";
import { initNemesis } from "../../dm-kit/voice/foundry-module/malus-narrator/nemesis.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const CODE = readFileSync(path.join(ROOT, "dm-kit/foundry/dm-helper.js"), "utf8");
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
const DAY = 86400;

const NAMES = {
  cunning: ["Unimaginative", "Preferred Enemy", "Bodyguard", "Fortifier", "Vassals", "Council", "Scapegoats", "Sly"],
  brutality: ["Thuggish", "Sadistic", "Challenger", "Raider", "Besieger", "Pillager", "Boaster", "Horror"],
  ambition: ["Waaagh!", "Consolidation", "Alliance", "Revenge", "Complacency", "Independence", "Legacy", "Blasphemy"],
};
const IDS = ["r1", "r2", "r3", "r4", "r5", "r6", "r7", "r8"];            // the same eight ids in all three, as in the world
function traitTable(col, id) {
  const results = NAMES[col].map((n, i) => ({ id: IDS[i], range: i === 0 ? [1, 3] : [i + 3, i + 3], name: "",
    description: `<p><${i % 2 ? "b" : "strong"}>${n}:</${i % 2 ? "b" : "strong"}> the book's words for ${n}, with a speling slip.</p>` }));
  return { id, name: `Orc and Goblin Nemesis Traits — ${col[0].toUpperCase()}${col.slice(1)}`, formula: "1d10", folder: null, _stats: {},
    flags: { wfrp4e: { key: "orc-goblin-nemesis-traits", column: col } }, results: { contents: results } };
}
const ANIMOSITY = { id: "tAni", name: "Orc and Goblin Animosity", formula: "1d6", folder: null, _stats: {}, flags: { wfrp4e: { key: "orc-goblin-animosity" } },
  results: { contents: ["Jibes", "Brawl", "Bullying", "Scapegoat", "Mutiny", "Fight"].map((n, i) => ({ id: `a${i}`, range: [i + 1, i + 1], name: "", description: `<p><strong>${n}.</strong> words</p>` })) } };

function world({ dice = [], cards = {}, actors = [], bridge = true } = {}) {
  const flags = {};
  const journal = {
    name: "DM Helper", pages: [],
    getFlag: (scope, key) => foundry.utils.deepClone(flags[key]),
    async update(u) {
      for (const [k, v] of Object.entries(u)) {
        const parts = k.replace(/^flags\.world\./, "").split(".");
        let o = flags;
        for (const p of parts.slice(0, -1)) o = (o[p] ??= {});
        o[parts.at(-1)] = foundry.utils.deepClone(v);
      }
    },
  };
  const tables = [traitTable("cunning", "tCun"), traitTable("brutality", "tBru"), traitTable("ambition", "tAmb"), ANIMOSITY];
  const list = xs => Object.assign([...xs], { contents: xs, get: id => xs.find(x => x.id === id), getName: n => xs.find(x => x.name === n) ?? null, filter: f => xs.filter(f) });
  const posts = [], rolled = [];
  const time = { worldTime: 10 * DAY + 8 * 3600 };
  const game = {
    user: { isGM: true }, time,
    scenes: { active: null, filter: () => [], get: () => null, find: () => null },
    journal: { getName: n => (n === "DM Helper" ? journal : null) },
    actors: list(actors), users: [], combats: [], tables: list(tables),
    packs: Object.assign([], { get: () => null, filter: () => [] }), settings: { get: () => null },
  };
  const foundry = { utils: { deepClone: v => (v === undefined ? undefined : structuredClone(v)) } };
  class Roll {
    constructor(f) { this.f = f; }
    async evaluate() { if (!dice.length) throw new Error(`no die set for ${this.f}`); this.total = dice.shift(); return this; }
  }
  const fetch = async (url, opts) => {
    if (!bridge) throw new Error("connection refused");
    const json = body => ({ ok: true, json: async () => body });
    if (opts?.method === "POST") {
      const body = JSON.parse(opts.body);
      if (url.endsWith("/rolled")) { rolled.push(body); const m = /npcs\\([a-z0-9-]+)\.md rolled: (\w+)/.exec(body.answer); cards[m[1]] = { value: m[2] }; return json({ ok: true, said: `code set npcs\\${m[1]}.md: rolled: ${m[2]} and its Rolled line (Nemesis traits (Tribes))` }); }
      posts.push({ url, body });
      return json({ ok: true });
    }
    const m = /\/rolled\?mode=(\w+)&card=([a-z0-9-]+)/.exec(url);
    if (m) return json({ ok: true, exists: m[2] in cards, value: cards[m[2]]?.value ?? "", lines: [] });
    return json({ packs: [], state: {} });
  };
  const ChatMessage = { create: () => { throw new Error("nothing may go to chat"); } };
  const run = args => new AsyncFunction("args", "scope", "game", "foundry", "fetch", "JournalEntry", "ui", "CONFIG", "Hooks", "Roll", "ChatMessage", CODE)(
    args, {}, game, foundry, fetch, { create: async () => journal }, { notifications: { info() {}, warn() {} } }, {}, { on() {}, once() {} }, Roll, ChatMessage);
  globalThis.DMHelperUpkeep ??= {};    // the module's other helpers are not loaded here
  globalThis.MalusLights ??= {};
  globalThis.MalusFood ??= {};
  globalThis.MalusWorld ??= {};
  globalThis.MalusQuirks ??= {};
  initNemesis();
  const nem = (op, more = {}) => run({ action: "nemesis", op, ...more });
  return { run, nem, flags, posts, rolled, time, dice, cards, recs: () => flags.dmHelperNemeses ?? [] };
}
const STEPS3 = [{ text: "Sends runners to the hill tribes", trace: "fresh runner tracks" }, { text: "Holds a moot", trace: "a trampled ring" }, { text: "Marches", trace: "smoke" }];
const clockArgs = (more = {}) => ({ action: "offstage", op: "add", nemesis: "Grukk", name: "Grukk", goal: "A Waaagh!", source: "made up", pace: "manual", steps: STEPS3, ...more });

// ---------- the rules, pure ----------
test("the three tables are found by key and column, by name as the fallback, and a result is keyed by table and id", () => {
  const shape = t => ({ id: t.id, name: t.name, key: t.flags.wfrp4e.key, column: t.flags.wfrp4e.column ?? "", results: t.results.contents.map(r => ({ id: r.id, lo: r.range[0], hi: r.range[1], html: r.description })) });
  const all = ["cunning", "brutality", "ambition"].map((c, i) => shape(traitTable(c, `t${i}`)));
  const got = E.findTables([shape(ANIMOSITY), ...all]);
  assert.deepEqual([got.cunning.id, got.brutality.id, got.ambition.id, got.animosity.id, got.missing], ["t0", "t1", "t2", "tAni", []]);
  const byName = E.findTables(all.map(t => ({ ...t, key: "", column: "" })));
  assert.deepEqual([byName.cunning.id, byName.brutality.id, byName.ambition.id], ["t0", "t1", "t2"]);
  assert.deepEqual(E.findTables(all.slice(0, 2)).missing, ["Ambition"]);
  const c = E.traitsOf(got.cunning), b = E.traitsOf(got.brutality);
  assert.equal(c[7].result, b[7].result);                       // the shared id
  assert.notEqual(`${c[7].table}.${c[7].result}`, `${b[7].table}.${b[7].result}`);
  assert.deepEqual([c[7].name, b[7].name], ["Sly", "Horror"]);
});

test("a trait's name is the bold part, whatever the rest says", () => {
  assert.equal(E.traitName("<p><b>Preferred Enemy:</b> He hates one foe abuv all.</p>"), "Preferred Enemy");
  assert.equal(E.traitName("<p><strong>Waaagh!:</strong> more</p>"), "Waaagh!");
  assert.equal(E.traitName("<p><strong>Jibes.</strong> words</p>"), "Jibes");
  assert.equal(E.traitName("Sly: no bold here"), "Sly");
  assert.equal(E.traitName(""), "");
});

test("a week free of Animosity is the calendar's week from the day of the act, and a new act starts it again", () => {
  const r = { name: "G", status: "alive", calmLog: [] };
  assert.deepEqual(E.brutal(r, "burned the mill", 100, 8), { again: false, until: 107 });
  assert.ok(E.calm(r, 107) && !E.calm(r, 108));
  assert.deepEqual(E.brutal(r, "ate the miller", 103, 8), { again: true, until: 110 });
  assert.deepEqual(E.calmEnds([r], 110, 111).map(x => x.d), [111]);
  assert.deepEqual(E.calmEnds([r], 111, 120), []);
  assert.match(E.brutal(r, "", 1, 8).error, /needs what/);
});

// ---------- make ----------
test("make rolls one trait a column with Foundry's dice, keeps the rolls, and nothing goes to chat", async () => {
  const w = world({ dice: [10, 6, 2] });
  const out = await w.nem("make", { name: "Grukk", aliases: ["the Broken Tooth"] });
  assert.match(out, /Nemesis made: Grukk \(n1\)\. The GM's secret: nothing went to chat/);
  assert.match(out, /Cunning: Sly\. Brutality: Raider\. Ambition: Waaagh!\./);
  assert.match(out, /Rolled, 1d10 a column: Cunning 10, Brutality 6, Ambition 2\./);
  assert.match(out, /an asset for Sly: nemesis \{op: "asset", name: "Grukk", trait: "Sly"/);
  assert.match(out, /his Ambition's clock \(Waaagh!\): offstage \{op: "add", nemesis: "Grukk"/);
  assert.match(out, /his card: write npcs\\grukk\.md, then nemesis \{op: "card"/);
  assert.match(out, /Luck 0 of 2 \(no sheet tied/);
  const r = w.recs()[0];
  assert.deepEqual(r.traits.cunning, [{ name: "Sly", note: "", table: "tCun", result: "r8", roll: 10, how: "rolled" }]);
  assert.equal(r.traits.brutality[0].table, "tBru");
  assert.equal(r.status, "alive");
  assert.equal(w.posts.at(-1).url.endsWith("/nemeses"), true);
  assert.deepEqual(w.posts.at(-1).body.list.map(x => [x.name, x.aliases, x.card]), [["Grukk", ["the Broken Tooth"], ""]]);
  assert.match(w.posts.at(-1).body.list[0].line, /Grukk, a nemesis \(Tribes; the GM's secret\): Cunning Sly; Brutality Raider; Ambition Waaagh!\. Luck 0 of 2\. The party knows none of his traits\./);
});

test("rolls: 2 gives two different traits a column: a die that repeats is rolled again", async () => {
  const w = world({ dice: [1, 2, 3, 10, 5, 5, 6, 9, 9, 9, 4] });
  const out = await w.nem("make", { name: "Warlord Azhag", rolls: 2 });
  assert.match(out, /Cunning: Unimaginative, Sly\. Brutality: Challenger, Raider\. Ambition: Legacy, Consolidation\./);
  assert.equal(w.dice.length, 0);
  for (const col of E.COLUMNS) assert.equal(new Set(w.recs()[0].traits[col].map(t => t.name)).size, 2);
  assert.match(await w.nem("make", { name: "X", rolls: 3 }), /Refused: rolls is 1, or 2 for a Warlord/);
});

test("a book's own list is stored as given and nothing is rolled; a wrong name is refused with the column's traits", async () => {
  const w = world({ dice: [] });
  const gorfang = { cunning: ["Preferred Enemy (Dwarfs)", "Fortifier"], brutality: ["Sadistic", "Besieger", "Horror"], ambition: ["Complacency", "Revenge"] };
  const out = await w.nem("make", { name: "Gorfang Rotgut", source: "Tribes and Tribulations, Orc and Goblin Nemeses", traits: gorfang });
  assert.match(out, /Cunning: Preferred Enemy \(Dwarfs\), Fortifier\. Brutality: Sadistic, Besieger, Horror\. Ambition: Complacency, Revenge\./);
  assert.match(out, /All from the book's own list: nothing was rolled\./);
  assert.deepEqual(w.recs()[0].traits.cunning[0], { name: "Preferred Enemy", note: "Dwarfs", table: "tCun", result: "r2", roll: null, how: "book" });
  const bad = await w.nem("make", { name: "Other", traits: { cunning: ["Clever"] } });
  assert.match(bad, /Refused: "Clever" is no Cunning trait\. The Cunning column has: Unimaginative, Preferred Enemy, .*Sly\./);
  assert.match(await w.nem("make", { name: "Other", traits: { greed: ["x"] } }), /"greed" is none of them/);
  assert.equal(w.recs().length, 1);
});

test("a column the book is silent on is rolled", async () => {
  const w = world({ dice: [7, 8] });
  await w.nem("make", { name: "Skarsnik", traits: { cunning: ["Sly"] } });
  assert.deepEqual(w.recs()[0].traits.brutality.map(t => [t.name, t.how]), [["Besieger", "rolled"]]);
  assert.deepEqual(w.recs()[0].traits.ambition.map(t => t.name), ["Independence"]);
});

test("a second make for a name or an alias he has is refused", async () => {
  const w = world({ dice: [10, 6, 2] });
  await w.nem("make", { name: "Grukk", aliases: ["the Broken Tooth"] });
  assert.match(await w.nem("make", { name: "grukk" }), /Refused: "grukk" is already Grukk's/);
  assert.match(await w.nem("make", { name: "Morg", aliases: ["The Broken Tooth"] }), /already Grukk's/);
  assert.equal(w.recs().length, 1);
});

test("a card that holds another roll is refused, a missing card too; a free card gets the marker and its line", async () => {
  const w = world({ dice: [10, 6, 2], cards: { otto: { value: "character" }, grukk: { value: "" } } });
  assert.match(await w.nem("make", { name: "Otto", card: "otto" }), /Refused: that card already says rolled: character/);
  assert.match(await w.nem("make", { name: "Nobody", card: "nobody" }), /Refused: there is no card npcs\\nobody\.md yet/);
  assert.equal(w.dice.length, 3);                                 // nothing was rolled for either
  const out = await w.nem("make", { name: "Grukk", card: "grukk" });
  assert.match(out, /Code set npcs\\grukk\.md: rolled: nemesis and its Rolled line/);
  assert.deepEqual(w.rolled, [{ mode: "campaign", answer: "Card npcs\\grukk.md rolled: nemesis; lines: Nemesis traits (Tribes): Cunning Sly; Brutality Raider; Ambition Waaagh!" }]);
  assert.doesNotMatch(out, /his card: write/);
});

test("in the sandbox every line names the sandbox's own card folder, never the campaign's (bug hunt 12-28)", async () => {
  const w = world({ dice: [10, 6, 2, 10, 6, 2], cards: { grukk: { value: "" } } });
  const made = await w.nem("make", { name: "Snagga", space: "sandbox" });
  assert.match(made, /his card: write sandbox\\npcs\\snagga\.md, then nemesis \{op: "card"/);
  await w.nem("make", { name: "Grukk", card: "grukk", space: "sandbox" });
  const got = await w.nem("get", { name: "Grukk", space: "sandbox" });
  assert.match(got, / Card: sandbox\\npcs\\grukk\.md\./);
  assert.match(await w.nem("get", { name: "Snagga", space: "sandbox" }), /his card: write sandbox\\npcs\\snagga\.md/);
  const gone = await w.nem("forget", { name: "Grukk", space: "sandbox", confirm: true });
  assert.match(gone, /His card sandbox\\npcs\\grukk\.md keeps/);
  for (const out of [made, got, gone]) assert.doesNotMatch(out.replaceAll("sandbox\\npcs\\", ""), /npcs\\/);
});

test("with the bridge down a make with a card rolls nothing; without a card it is made and says the bridge has no copy", async () => {
  const w = world({ dice: [10, 6, 2], bridge: false });
  assert.match(await w.nem("make", { name: "Grukk", card: "grukk" }), /Refused: the card could not be read/);
  assert.equal(w.recs().length, 0);
  assert.match(await w.nem("make", { name: "Grukk" }), /Nemesis made: Grukk[\s\S]*The bridge did not take the change/);
});

test("an actor that is not there is refused; a tied sheet sets the Luck's maximum", async () => {
  const boss = { id: "a1", name: "Orc Boss", type: "creature", system: { characteristics: { fel: { bonus: 3 } } }, getFlag: () => null };
  const w = world({ dice: [10, 6, 2], actors: [boss] });
  assert.match(await w.nem("make", { name: "Grukk", actor: "Troll King" }), /Refused: there is no actor "Troll King"/);
  assert.match(await w.nem("make", { name: "Grukk", actor: "Orc Boss" }), /Luck 0 of 3; he has no Fate/);
});

// ---------- the asset, the list ----------
test("asset notes it, and list then has nothing still to do for that trait; Unimaginative asks for none", async () => {
  const w = world({ dice: [10, 6, 2, 1, 6, 2] });
  await w.nem("make", { name: "Grukk" });
  assert.match(await w.nem("asset", { name: "Grukk", trait: "Sly", asset: "a spy among the muleteers" }), /asset needs source/);
  assert.match(await w.nem("asset", { name: "Grukk", trait: "Raider", asset: "x", source: "y" }), /no Cunning trait "Raider"/);
  const out = await w.nem("asset", { name: "Grukk", trait: "sly", asset: "a spy among the muleteers", source: "Core p. 311, Human" });
  assert.match(out, /Grukk's asset for Sly: a spy among the muleteers \(Core p\. 311, Human\)\./);
  const list = await w.nem("list");
  assert.match(list, /- Grukk \(n1\); Cunning Sly; Brutality Raider; Ambition Waaagh!; Luck 0 of 2\. Still to do: his Ambition's clock \(Waaagh!\), his card\./);
  assert.doesNotMatch(list, /an asset for/);
  await w.nem("make", { name: "Dull" });
  assert.doesNotMatch(await w.nem("list"), /an asset for Unimaginative/);
  assert.match(await w.nem("asset", { name: "Dull", trait: "Unimaginative" }), /Unimaginative brings no asset/);
  assert.match(await w.nem("asset", { name: "Dull", trait: "Unimaginative", asset: "a tower", source: "no numbers" }), /^Refused: Unimaginative brings no asset/);
});

// ---------- the Ambition's clock and Luck ----------
test("a tied clock's step gives Luck and stops at the maximum; the line says so", async () => {
  const w = world({ dice: [10, 6, 2] });
  await w.nem("make", { name: "Grukk" });
  const added = await w.run(clockArgs());
  assert.match(added, /added c1[\s\S]*This is Grukk's Ambition: each step reached gives him one level of Luck/);
  assert.equal(w.flags.dmHelperClocks[0].nemesis, "n1");
  assert.equal(w.recs()[0].clock, "c1");
  assert.doesNotMatch(await w.nem("list"), /Ambition's clock/);
  const one = await w.run({ action: "offstage", op: "advance", id: "c1" });
  assert.match(one, /step 1 of 3 .*Trace: fresh runner tracks\. A step towards his Ambition: Grukk's Luck now 1 of 2 /);
  const rest = await w.run({ action: "offstage", op: "advance", id: "c1", by: 2 });
  assert.match(rest, /step 2 of 3[^\n]*Luck now 2 of 2[^\n]*\n[^\n]*step 3 of 3[^\n]*Grukk's Luck stays at 2 of 2, its maximum \(Core p\. 140\)\. This was its last step/);
  assert.equal(w.recs()[0].luck, 2);
  assert.deepEqual(w.recs()[0].luckLog.map(l => l.step), [1, 2]);
  assert.match(w.posts.at(-1).body.list[0].line, /Luck 2 of 2 \(2 Fortune a session, spent in the open; 2 left\)/);
});

test("the day engine gives the Luck too (pass), and an untied clock gives none", async () => {
  const w = world({ dice: [10, 6, 2] });
  await w.nem("make", { name: "Grukk" });
  await w.run(clockArgs({ pace: "every", every: 1 }));
  await w.run({ action: "offstage", op: "add", name: "The cult", goal: "g", source: "made up", pace: "every", every: 1, steps: STEPS3 });
  w.time.worldTime += DAY;
  const out = await w.run({ action: "tick" });
  assert.match(out, /Offstage "Grukk" \(c1\): step 1 of 3[^\n]*Luck now 1 of 2/);
  assert.match(out, /Offstage "The cult" \(c2\): step 1 of 3[^\n]*Trace: fresh runner tracks$/m);
  assert.equal(w.recs()[0].luck, 1);
});

test("an Ambition has three or four steps, one clock, and a living leader", async () => {
  const w = world({ dice: [10, 6, 2] });
  await w.nem("make", { name: "Grukk" });
  const five = [...STEPS3, { text: "d", trace: "t" }, { text: "e", trace: "t" }];
  assert.match(await w.run(clockArgs({ steps: five })), /Refused: an Ambition's clock has 3 or 4 steps.*this one has 5/);
  assert.match(await w.run(clockArgs({ steps: STEPS3.slice(0, 2) })), /this one has 2/);
  assert.match(await w.run(clockArgs({ steps: undefined, size: 4 })), /size alone will not do/);
  assert.match(await w.run(clockArgs({ nemesis: "Nobody" })), /Refused: no nemesis "Nobody"/);
  assert.equal((w.flags.dmHelperClocks ?? []).length, 0);
  await w.run(clockArgs({ steps: [...STEPS3, { text: "d", trace: "t" }] }));
  assert.match(await w.run(clockArgs()), /Refused: Grukk's Ambition already runs as c1/);
  assert.match(await w.run({ action: "offstage", op: "edit", id: "c1", steps: five }), /Refused: this is a nemesis's Ambition: it keeps 3 or 4 steps/);
  assert.equal(w.flags.dmHelperClocks[0].steps.length, 4);
});

test("luck set is for the odd case and is refused above the maximum", async () => {
  const w = world({ dice: [10, 6, 2] });
  await w.nem("make", { name: "Grukk" });
  assert.match(await w.nem("luck", { name: "Grukk", set: 3 }), /Refused: Grukk's Luck stops at 2/);
  assert.match(await w.nem("luck", { name: "Grukk", set: 1 }), /Luck set to 1 of 2/);
});

// ---------- the week free of Animosity ----------
test("brutal gives 8 days on an 8-day week; the Animosity table carries the line only while it runs; pass says when it ends", async () => {
  const w = world({ dice: [10, 6, 2, 3, 3, 3, 3] });
  await w.nem("make", { name: "Grukk", aliases: ["the Broken Tooth"] });
  assert.doesNotMatch(await w.run({ action: "table", name: "Orc and Goblin Animosity" }), /free of Animosity/);
  const out = await w.nem("brutal", { name: "Grukk", what: "fed the shaman to the squigs before the whole camp" });
  assert.match(out, /Grukk's forces are free of Animosity until the end of day 17: a week of 8 days from today \(Tribes/);
  const drawn = await w.run({ action: "table", name: "Orc and Goblin Animosity" });
  assert.match(drawn, /^Grukk's forces \(the Broken Tooth\) are free of Animosity until the end of day 17 .*do not roll it for them\./);
  assert.match(drawn, /Orc and Goblin Animosity \(1d6, rolled 3\): Bullying/);
  assert.equal(E.statusLine(w.recs(), 10), "Nemeses: Grukk (Luck 0; no Animosity until day 17)");   // status adds this line: names and numbers, no trait
  w.time.worldTime += 3 * DAY;
  assert.match(await w.nem("brutal", { name: "Grukk", what: "again" }), /until the end of day 20.*started again by this act/);
  w.time.worldTime += 7 * DAY;                                    // day 20: the last free day
  assert.doesNotMatch(await w.run({ action: "tick" }), /squabble/);
  assert.match(await w.run({ action: "table", name: "Orc and Goblin Animosity" }), /free of Animosity/);
  w.time.worldTime += DAY;
  assert.match(await w.run({ action: "tick" }), /Nemesis Grukk: his week free of Animosity ended day 20\. His forces can squabble again/);
  assert.doesNotMatch(await w.run({ action: "table", name: "Orc and Goblin Animosity" }), /free of Animosity/);
  assert.doesNotMatch(w.posts.at(-1).body.list[0].line, /Animosity/);
});

// ---------- known, get, end, forget ----------
test("known marks what the party learned; get reads each trait's words from the world's table", async () => {
  const w = world({ dice: [10, 6, 2] });
  await w.nem("make", { name: "Grukk" });
  assert.match(await w.nem("known", { name: "Grukk", trait: "Raider" }), /the party has learned Grukk is Raider/);
  assert.match(await w.nem("known", { name: "Grukk", trait: "Horror" }), /has no trait "Horror"/);
  const full = await w.nem("get", { name: "Grukk" });
  assert.match(full, /Cunning \(rolled 10\): Sly: the book's words for Sly/);
  assert.match(full, /Brutality \(rolled 6\): Raider: the book's words for Raider/);
  assert.match(full, /The party knows: Raider\./);
  assert.match(w.posts.at(-1).body.list[0].line, /The party knows: Raider\./);
  assert.match(await w.nem("known", { name: "Grukk", trait: "Raider", off: true }), /Taken back/);
});

test("end keeps the record, pauses his clock and takes him out of status and the bridge's copy; he gets no Luck after", async () => {
  const w = world({ dice: [10, 6, 2] });
  await w.nem("make", { name: "Grukk" });
  await w.run(clockArgs());
  assert.match(await w.nem("end", { name: "Grukk", status: "alive" }), /end needs status: "dead" or "gone"/);
  const out = await w.nem("end", { name: "Grukk", status: "dead", why: "cut down at the ford" });
  assert.match(out, /Grukk is dead \(cut down at the ford\)\. His record is kept, and his Ambition's clock c1 is paused\. He has no Fate/);
  assert.equal(w.flags.dmHelperClocks[0].paused, true);
  assert.equal(w.recs()[0].status, "dead");
  assert.deepEqual(w.posts.at(-1).body.list, []);
  assert.equal(E.statusLine(w.recs(), 10), "");
  assert.match(await w.run({ action: "offstage", op: "advance", id: "c1" }), /\(Grukk is dead: no Luck\.\)/);
  assert.match(await w.nem("brutal", { name: "Grukk", what: "x" }), /Grukk is dead/);
  assert.match(await w.nem("make", { name: "Grukk" }), /A successor needs his own name/);
});

test("forget and clear take records away and leave the clocks, tied to nobody", async () => {
  const w = world({ dice: [10, 6, 2, 4, 4, 4] });
  await w.nem("make", { name: "Grukk" });
  await w.run(clockArgs());
  await w.nem("make", { name: "Morg" });
  assert.match(await w.nem("forget", { name: "Grukk" }), /forgot Grukk \(n1\): the record is gone; his clock stays, tied to nobody/);
  assert.equal(w.flags.dmHelperClocks[0].nemesis, undefined);
  assert.match(await w.nem("clear"), /cleared 1 nemesis record\(s\)/);
  assert.deepEqual(w.recs(), []);
  assert.match(await w.nem("list"), /No nemesis yet/);
});

test("the turn sheet's line and whose token it is", () => {
  const r = { name: "Grukk", actor: "Orc Boss", status: "alive", luck: 1, traits: { cunning: [{ name: "Sly" }], brutality: [{ name: "Raider" }], ambition: [{ name: "Waaagh!" }] } };
  assert.equal(E.forToken([r], ["Scarred Orc"], { actor: "orc boss" }), r);          // a linked token of his sheet
  assert.equal(E.forToken([r], ["Scarred Orc", "orc boss"]), null);                 // an unlinked token of a shared sheet
  assert.equal(E.forToken([{ ...r, card: "grukk" }], ["Scarred Orc"], { card: "Grukk" })?.name, "Grukk");
  assert.equal(E.forToken([r], ["Grukk"]), r);
  assert.equal(E.forToken([r], ["Orc"]), null);
  assert.equal(E.forToken([{ ...r, status: "dead" }], ["Grukk"]), null);
  assert.equal(E.turnLine(r, "s1"), 'Nemesis (Tribes): Cunning Sly; Brutality Raider; Ambition Waaagh!. Luck 1: Fortune left this session 1 of 1 ("> Do: luck Grukk, reroll | sl | act", as he would, in the open).');
});
